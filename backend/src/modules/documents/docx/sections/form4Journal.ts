import { formatShortSlashDate } from '../../../../utils/dateUtils';
import type { DocxIdentityData, DocxJournalRowData } from '../types';
import {
  cleanVal,
  descendantsW,
  directChildrenW,
  NS,
  removeNode,
  replaceParagraphText,
  setCellText,
  setSdtText,
  setTableCellMargins,
  updateCityYearParagraph,
  updateFourHeaderSdts,
  XNode
} from '../xmlHelpers';

function populateJournalTableRows(
  doc: XNode,
  tbl: XNode,
  rowsData: DocxJournalRowData[],
  allowAppendExtraRows: boolean
): void {
  setTableCellMargins(doc, tbl, { top: 55, bottom: 55, start: 100, end: 100 });

  const trs = directChildrenW(tbl, 'tr');
  if (trs.length < 2) return;

  if (allowAppendExtraRows) {
    let hdrTrPr = directChildrenW(trs[0], 'trPr')[0];
    if (!hdrTrPr) {
      hdrTrPr = doc.createElementNS(NS.w, 'w:trPr');
      trs[0].insertBefore(hdrTrPr, trs[0].firstChild);
    }
    if (directChildrenW(hdrTrPr, 'tblHeader').length === 0) {
      hdrTrPr.appendChild(doc.createElementNS(NS.w, 'w:tblHeader'));
    }
  }

  const templateDataRow = trs[1];

  if (allowAppendExtraRows && rowsData.length > trs.length - 1) {
    const extraNeeded = rowsData.length - (trs.length - 1);
    for (let i = 0; i < extraNeeded; i++) {
      tbl.appendChild(templateDataRow.cloneNode(true));
    }
  }

  const finalTrs = directChildrenW(tbl, 'tr');
  for (let rIdx = 1; rIdx < finalTrs.length; rIdx++) {
    const tr = finalTrs[rIdx];
    let rowTrPr = directChildrenW(tr, 'trPr')[0];
    if (!rowTrPr) {
      rowTrPr = doc.createElementNS(NS.w, 'w:trPr');
      tr.insertBefore(rowTrPr, tr.firstChild);
    }
    if (directChildrenW(rowTrPr, 'cantSplit').length === 0) {
      rowTrPr.appendChild(doc.createElementNS(NS.w, 'w:cantSplit'));
    }

    const rowData = rowsData[rIdx - 1];
    const cells = directChildrenW(tr, 'tc');
    if (cells.length < 4) continue;

    if (rowData) {
      setCellText(doc, cells[0], String(rowData.sequenceNumber), {
        sizeHalfPoints: 18,
        fontName: 'Bookman Old Style',
        jc: 'center',
        vAlign: 'top'
      });
      setCellText(doc, cells[1], `${rowData.dayName},\n${formatShortSlashDate(rowData.date)}`, {
        sizeHalfPoints: 18,
        fontName: 'Bookman Old Style',
        jc: 'center',
        vAlign: 'top'
      });
      setCellText(doc, cells[2], rowData.workUnit, {
        sizeHalfPoints: 18,
        fontName: 'Bookman Old Style',
        jc: 'left',
        vAlign: 'top'
      });
      const catatan = rowData.instructorComment
        ? `${rowData.activityNote}\n[Catatan Instruktur: ${rowData.instructorComment}]`
        : rowData.activityNote;
      setCellText(doc, cells[3], catatan, {
        sizeHalfPoints: 18,
        fontName: 'Bookman Old Style',
        jc: 'left',
        vAlign: 'top'
      });
    } else {
      for (let c = 0; c < 4; c++) {
        setCellText(doc, cells[c], '', { sizeHalfPoints: 18, fontName: 'Bookman Old Style' });
      }
    }
  }
}

function updateForm4SignatureTail(
  doc: XNode,
  spacerParagraph: XNode | undefined,
  cityYearParagraph: XNode | undefined,
  instructorParagraph: XNode | undefined,
  identity: DocxIdentityData,
  yearLabel: string
): void {
  if (spacerParagraph) replaceParagraphText(doc, spacerParagraph, '');
  if (cityYearParagraph) updateCityYearParagraph(doc, cityYearParagraph, identity.city, yearLabel);
  if (instructorParagraph) {
    const sdt = descendantsW(instructorParagraph, 'sdt')[0];
    if (sdt) {
      setSdtText(
        doc,
        sdt,
        cleanVal(identity.instructorName, '........................................'),
        { bold: true, fontName: 'Bookman Old Style', sizeHalfPoints: 22 }
      );
    }
  }
}

/** Populates Form-4 (Jurnal Kegiatan PKL) across 1 or multiple pages with clean cell spacing & header colons. */
export function buildForm4Nodes(
  doc: XNode,
  sliceClone: (start: number, endInclusive: number) => XNode[],
  identity: DocxIdentityData,
  entries: DocxJournalRowData[],
  yearLabel: string
): XNode[] {
  if (entries.length <= 8) {
    const page1Nodes = sliceClone(87, 93);
    if (page1Nodes[2]) updateFourHeaderSdts(doc, page1Nodes[2], identity);
    const tbl1 = page1Nodes.find((n) => n.localName === 'tbl');
    if (tbl1) populateJournalTableRows(doc, tbl1, entries, false);

    // Remove intermediate section break on [93] so signature tail attaches on same page
    const endP = page1Nodes[page1Nodes.length - 1];
    if (endP) {
      const pPr = directChildrenW(endP, 'pPr')[0];
      if (pPr) {
        for (const sp of directChildrenW(pPr, 'sectPr')) removeNode(sp);
      }
    }

    const sigTail = sliceClone(101, 108);
    // sigTail rel 1 ([102]) spacer, rel 2 ([103]) city/year, rel 7 ([108]) instructor SDT
    updateForm4SignatureTail(doc, sigTail[1], sigTail[2], sigTail[7], identity, yearLabel);
    return [...page1Nodes, ...sigTail];
  }

  const page1Nodes = sliceClone(87, 93);
  if (page1Nodes[2]) updateFourHeaderSdts(doc, page1Nodes[2], identity);
  const tbl1 = page1Nodes.find((n) => n.localName === 'tbl');
  if (tbl1) populateJournalTableRows(doc, tbl1, entries.slice(0, 8), false);

  const page2Nodes = sliceClone(94, 108);
  if (page2Nodes[2]) updateFourHeaderSdts(doc, page2Nodes[2], identity);
  const tbl2 = page2Nodes.find((n) => n.localName === 'tbl');
  if (tbl2) populateJournalTableRows(doc, tbl2, entries.slice(8), true);

  // Trim excess spacer height on signature tail [105..107] (page2Nodes rel 11..13) so signature fits cleanly on Page 2
  for (const spacerIdx of [11, 12, 13]) {
    const spNode = page2Nodes[spacerIdx];
    if (spNode) {
      const pPr = directChildrenW(spNode, 'pPr')[0];
      if (pPr) {
        const sp = directChildrenW(pPr, 'spacing')[0] ?? doc.createElementNS(NS.w, 'w:spacing');
        sp.setAttributeNS(NS.w, 'w:before', '0');
        sp.setAttributeNS(NS.w, 'w:after', '0');
        sp.setAttributeNS(NS.w, 'w:line', '160');
        sp.setAttributeNS(NS.w, 'w:lineRule', 'exact');
        if (!sp.parentNode) pPr.appendChild(sp);
      }
    }
  }

  // page2Nodes rel 8 ([102]) spacer, rel 9 ([103]) city/year, rel 14 ([108]) instructor SDT
  updateForm4SignatureTail(doc, page2Nodes[8], page2Nodes[9], page2Nodes[14], identity, yearLabel);
  return [...page1Nodes, ...page2Nodes];
}
