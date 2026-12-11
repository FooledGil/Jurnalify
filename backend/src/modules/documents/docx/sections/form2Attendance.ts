import type { DocxAttendanceFormDay, DocxIdentityData } from '../types';
import {
  cleanVal,
  createFontRPr,
  createTextRun,
  directChildrenW,
  elementChildren,
  NS,
  removeNode,
  replaceParagraphText,
  setCellText,
  setParagraphCompactSpacing,
  setSectionMargins,
  setSignatureInstructorParagraph,
  setTableCellMargins,
  updateCityYearParagraph,
  XNode
} from '../xmlHelpers';

function fillForm2HeaderParagraph(doc: XNode, p: XNode, identity: DocxIdentityData): void {
  const pPr = directChildrenW(p, 'pPr')[0];
  for (const child of elementChildren(p)) {
    if (child !== pPr) removeNode(child);
  }
  if (pPr) {
    for (const tabs of directChildrenW(pPr, 'tabs')) removeNode(tabs);
    for (const jc of directChildrenW(pPr, 'jc')) removeNode(jc);
    for (const ind of directChildrenW(pPr, 'ind')) removeNode(ind);

    const ind = doc.createElementNS(NS.w, 'w:ind');
    ind.setAttributeNS(NS.w, 'w:start', '402');
    pPr.appendChild(ind);

    const spacing = directChildrenW(pPr, 'spacing')[0] ?? doc.createElementNS(NS.w, 'w:spacing');
    spacing.setAttributeNS(NS.w, 'w:before', '40');
    spacing.setAttributeNS(NS.w, 'w:after', '40');
    spacing.setAttributeNS(NS.w, 'w:line', '250');
    spacing.setAttributeNS(NS.w, 'w:lineRule', 'auto');
    if (!spacing.parentNode) pPr.appendChild(spacing);

    const jc = doc.createElementNS(NS.w, 'w:jc');
    jc.setAttributeNS(NS.w, 'w:val', 'start');
    pPr.appendChild(jc);
  }

  const rPrTemplate = createFontRPr(doc, { fontName: 'Bookman Old Style', sizeHalfPoints: 20 });
  const lines = [
    `Nama Lengkap: ${cleanVal(identity.fullName)}   |   Kelas: ${cleanVal(identity.className)}`,
    `Nama Dunia Kerja: ${cleanVal(identity.companyName)}   |   Nama Instruktur: ${cleanVal(identity.instructorName, '....................')}`
  ].join('\n');

  p.appendChild(createTextRun(doc, lines, { rPrTemplate, sizeHalfPoints: 20 }));
}

/** Populates Form-2 (Kehadiran Peserta PKL) leaving Paraf columns strictly blank for wet signatures. */
export function fillForm2Section(
  doc: XNode,
  sectionNodes: XNode[],
  identity: DocxIdentityData,
  daysChunk: DocxAttendanceFormDay[],
  yearLabel: string
): void {
  // Slice indices correspond to [38..62]:
  // rel 3 = [41] header info
  // rel 5,7,9,11,13,15,17,19 = [43..57] 8 attendance tables (6 columns each = 48 slots/page)
  // rel 20 = [58] spacer (had inherited dot-leader tab stop!)
  // rel 21 = [59] city/year signature line
  // rel 24 = [62] Instructor SDT
  if (sectionNodes[3]) fillForm2HeaderParagraph(doc, sectionNodes[3], identity);

  const tables = sectionNodes.filter((n) => n.namespaceURI === NS.w && n.localName === 'tbl');
  let dayCursor = 0;

  for (const tbl of tables) {
    setTableCellMargins(doc, tbl, { top: 25, bottom: 25, start: 70, end: 70 });

    const rows = directChildrenW(tbl, 'tr');
    if (rows.length < 2) continue;
    const dateCells = directChildrenW(rows[0], 'tc');
    const parafCells = directChildrenW(rows[1], 'tc');

    // Keep row 0 label centered nicely vertically
    if (dateCells[0]) {
      setCellText(doc, dateCells[0], 'Tanggal', {
        sizeHalfPoints: 18,
        bold: true,
        fontName: 'Bookman Old Style',
        jc: 'center',
        vAlign: 'center'
      });
    }
    if (parafCells[0]) {
      setCellText(doc, parafCells[0], 'Paraf', {
        sizeHalfPoints: 18,
        bold: true,
        fontName: 'Bookman Old Style',
        jc: 'center',
        vAlign: 'center'
      });
    }

    for (let col = 1; col < dateCells.length; col++) {
      const entry = daysChunk[dayCursor++];
      setCellText(doc, dateCells[col], entry ? entry.shortDate : '', {
        sizeHalfPoints: 17,
        fontName: 'Bookman Old Style',
        jc: 'center',
        vAlign: 'center'
      });
      // NEVER auto-fill Paraf column
      if (parafCells[col]) {
        setCellText(doc, parafCells[col], '', { sizeHalfPoints: 17 });
      }
    }
  }

  setParagraphCompactSpacing(doc, sectionNodes[4], {
    before: 20,
    after: 0,
    line: 100,
    lineRule: 'exact'
  });
  if (sectionNodes[20]) {
    replaceParagraphText(doc, sectionNodes[20], '');
    setParagraphCompactSpacing(doc, sectionNodes[20], {
      before: 20,
      after: 0,
      line: 100,
      lineRule: 'exact'
    });
  }
  if (sectionNodes[21]) {
    updateCityYearParagraph(doc, sectionNodes[21], identity.city, yearLabel);
    setParagraphCompactSpacing(doc, sectionNodes[21], {
      before: 60,
      after: 0,
      keepNext: true
    });
  }
  setParagraphCompactSpacing(doc, sectionNodes[22], {
    before: 40,
    after: 0,
    keepNext: true
  });
  setParagraphCompactSpacing(doc, sectionNodes[23], {
    before: 0,
    after: 0,
    line: 420,
    lineRule: 'exact',
    keepNext: true
  });
  if (sectionNodes[24]) {
    setSignatureInstructorParagraph(doc, sectionNodes[24], identity.instructorName);
    setSectionMargins(doc, sectionNodes[24], { top: 620, bottom: 720 });
  }
}
