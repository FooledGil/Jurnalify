import { formatShortSlashDate } from '../../../../utils/dateUtils';
import type { DocxIdentityData, DocxJournalRowData } from '../types';
import {
  directChildrenW,
  NS,
  removeNode,
  setCellText,
  setParagraphCompactSpacing,
  setSectionMargins,
  setSignatureInstructorParagraph,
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
  setTableCellMargins(doc, tbl, { top: 45, bottom: 45, start: 90, end: 90 });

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
    for (const th of directChildrenW(rowTrPr, 'trHeight')) removeNode(th);
    const trHeight = doc.createElementNS(NS.w, 'w:trHeight');
    trHeight.setAttributeNS(NS.w, 'w:val', '680');
    trHeight.setAttributeNS(NS.w, 'w:hRule', 'atLeast');
    rowTrPr.appendChild(trHeight);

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

      // Col 2 ("Unit Kerja/Pekerjaan", widest column): hold student's unit & work description
      const unit = (rowData.workUnit || '').trim();
      const detail = (rowData.activityNote || '').trim();
      let pekerjaanText = unit;
      if (detail && detail !== '-' && detail.toLowerCase() !== unit.toLowerCase()) {
        pekerjaanText = unit ? `${unit}\n${detail}` : detail;
      }
      setCellText(doc, cells[2], pekerjaanText || '-', {
        sizeHalfPoints: 18,
        fontName: 'Bookman Old Style',
        jc: 'left',
        vAlign: 'top'
      });

      // Col 3 ("Catatan*"): leave strictly blank for supervisor/pembimbing dunia kerja
      setCellText(doc, cells[3], '', {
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
  cityYearParagraph: XNode | undefined,
  instrukturLabelParagraph: XNode | undefined,
  gap1Paragraph: XNode | undefined,
  gap2Paragraph: XNode | undefined,
  instructorParagraph: XNode | undefined,
  identity: DocxIdentityData,
  yearLabel: string
): void {
  if (cityYearParagraph) {
    updateCityYearParagraph(doc, cityYearParagraph, identity.city, yearLabel);
    setParagraphCompactSpacing(doc, cityYearParagraph, {
      before: 80,
      after: 0,
      keepNext: true
    });
  }
  setParagraphCompactSpacing(doc, instrukturLabelParagraph, {
    before: 40,
    after: 0,
    keepNext: true
  });
  setParagraphCompactSpacing(doc, gap1Paragraph, {
    before: 0,
    after: 0,
    line: 200,
    lineRule: 'exact',
    keepNext: true
  });
  setParagraphCompactSpacing(doc, gap2Paragraph, {
    before: 0,
    after: 0,
    line: 200,
    lineRule: 'exact',
    keepNext: true
  });
  if (instructorParagraph) {
    setSignatureInstructorParagraph(doc, instructorParagraph, identity.instructorName);
    setSectionMargins(doc, instructorParagraph, { top: 620, bottom: 680 });
  }
}

/** Populates Form-4 (Jurnal Kegiatan PKL) across 1 or multiple pages without overflowing signatures. */
export function buildForm4Nodes(
  doc: XNode,
  sliceClone: (start: number, endInclusive: number) => XNode[],
  identity: DocxIdentityData,
  entries: DocxJournalRowData[],
  yearLabel: string
): XNode[] {
  if (entries.length <= 8) {
    // [88..93]: [88]=Title, [89]=4-header SDTs, [90]=spacer, [91]=table, [92..93]=footnotes
    const page1Nodes = sliceClone(88, 93);
    if (page1Nodes[1]) updateFourHeaderSdts(doc, page1Nodes[1], identity);
    setParagraphCompactSpacing(doc, page1Nodes[2], {
      before: 0,
      after: 0,
      line: 80,
      lineRule: 'exact'
    });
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

    // [103..108]: 0=Purwakarta, 1=Instruktur Dunia Kerja, 2=gap1, 3=gap2, 4=gap3(dropped), 5=Instructor+sectPr
    const sigTailRaw = sliceClone(103, 108);
    updateForm4SignatureTail(
      doc,
      sigTailRaw[0],
      sigTailRaw[1],
      sigTailRaw[2],
      sigTailRaw[3],
      sigTailRaw[5],
      identity,
      yearLabel
    );
    return [
      ...page1Nodes,
      sigTailRaw[0],
      sigTailRaw[1],
      sigTailRaw[2],
      sigTailRaw[3],
      sigTailRaw[5]
    ];
  }

  const page1Nodes = sliceClone(88, 93);
  if (page1Nodes[1]) updateFourHeaderSdts(doc, page1Nodes[1], identity);
  setParagraphCompactSpacing(doc, page1Nodes[2], {
    before: 0,
    after: 0,
    line: 80,
    lineRule: 'exact'
  });
  const tbl1 = page1Nodes.find((n) => n.localName === 'tbl');
  if (tbl1) populateJournalTableRows(doc, tbl1, entries.slice(0, 8), false);
  setSectionMargins(doc, page1Nodes[page1Nodes.length - 1], { top: 620, bottom: 680 });

  // [94..108] -> rel 0..14: 1=[95], 3=[97], 7=[101], 8=[102], 13=[107] dropped
  const page2Raw = sliceClone(94, 108);
  if (page2Raw[2]) updateFourHeaderSdts(doc, page2Raw[2], identity);
  const tbl2 = page2Raw.find((n) => n.localName === 'tbl');
  if (tbl2) populateJournalTableRows(doc, tbl2, entries.slice(8), true);

  updateForm4SignatureTail(
    doc,
    page2Raw[9],
    page2Raw[10],
    page2Raw[11],
    page2Raw[12],
    page2Raw[14],
    identity,
    yearLabel
  );

  const droppedIndices = new Set([1, 3, 7, 8, 13]);
  const filteredPage2 = page2Raw.filter((_, idx) => !droppedIndices.has(idx));
  return [...page1Nodes, ...filteredPage2];
}
