import type { DocxAttendanceRecapData, DocxIdentityData } from '../types';
import {
  cleanVal,
  descendantsW,
  directChildrenW,
  replaceParagraphText,
  setCellText,
  setParagraphCompactSpacing,
  setSdtText,
  setSectionMargins,
  setSignatureInstructorParagraph,
  setTableCellMargins,
  updateCityYearParagraph,
  XNode
} from '../xmlHelpers';

/** Populates Form-3 (Rekapitulasi Kehadiran) and eliminates template typo + duplicate "hari kerja". */
export function fillForm3Section(
  doc: XNode,
  sectionNodes: XNode[],
  identity: DocxIdentityData,
  recap: DocxAttendanceRecapData,
  yearLabel: string
): void {
  // Slice [63..86]:
  // rel 2 ([65]): Nama SDT
  // rel 3 ([66]): Kelas, Konsentrasi Keahlian, Nama Dunia Kerja SDTs
  // rel 4 ([67]): Recap table (Header + 5 data rows)
  // rel 7..15 ([70..78]): Instructor recap note SDTs
  // rel 17 ([80]): Spacer (had inherited dot-leader tab stop!)
  // rel 18 ([81]): City/Year
  // rel 23 ([86]): Instructor name SDT
  if (sectionNodes[2]) {
    const sdt = descendantsW(sectionNodes[2], 'sdt')[0];
    if (sdt) setSdtText(doc, sdt, cleanVal(identity.fullName));
  }
  if (sectionNodes[3]) {
    const sdts = descendantsW(sectionNodes[3], 'sdt');
    const vals = [
      cleanVal(identity.className),
      cleanVal(identity.expertiseProgram),
      cleanVal(identity.companyName)
    ];
    sdts.forEach((s, i) => {
      if (i < vals.length) setSdtText(doc, s, vals[i]);
    });
  }

  if (sectionNodes[4]) {
    const tbl = sectionNodes[4];
    setTableCellMargins(doc, tbl, { top: 80, bottom: 80, start: 100, end: 100 });
    const rows = directChildrenW(tbl, 'tr');

    // Fix typo "Keterngan" -> "Keterangan" in row 0 header col 3
    if (rows[0]) {
      const hdrCells = directChildrenW(rows[0], 'tc');
      if (hdrCells[3]) {
        setCellText(doc, hdrCells[3], 'Keterangan', {
          bold: true,
          sizeHalfPoints: 24,
          fontName: 'Bookman Old Style',
          jc: 'center',
          vAlign: 'center'
        });
      }
    }

    // Rewrite column 2 ("Jumlah") cleanly on rows 1..5 so "hari kerja" NEVER duplicates
    const counts = [
      `${recap.present} hari kerja`,
      `${recap.sick} hari kerja`,
      `${recap.permitted} hari kerja`,
      `${recap.absent} hari kerja`,
      `${recap.totalWorkdays} hari kerja`
    ];
    counts.forEach((label, idx) => {
      const row = rows[idx + 1];
      if (!row) return;
      // Row 5 (JUMLAH) has colSpan=2 on cell 0, so Jumlah cell is cells[1]; rows 1..4 have Jumlah at cells[2]
      const cells = directChildrenW(row, 'tc');
      const countCell = idx === 4 ? cells[1] : cells[2];
      if (countCell) {
        setCellText(doc, countCell, label, {
          sizeHalfPoints: 22,
          bold: idx === 4,
          fontName: 'Bookman Old Style',
          jc: 'center',
          vAlign: 'center'
        });
      }
    });
  }

  // Leave Catatan Pembimbing Dunia Kerja lines strictly blank in DOCX for supervisor handwriting/notes
  for (let idx = 7; idx <= 15; idx++) {
    const p = sectionNodes[idx];
    if (!p) continue;
    replaceParagraphText(doc, p, '', { sizeHalfPoints: 20 });
  }

  if (sectionNodes[17]) replaceParagraphText(doc, sectionNodes[17], '');
  if (sectionNodes[18]) {
    updateCityYearParagraph(doc, sectionNodes[18], identity.city, yearLabel);
    setParagraphCompactSpacing(doc, sectionNodes[18], {
      before: 60,
      after: 0,
      keepNext: true
    });
  }
  setParagraphCompactSpacing(doc, sectionNodes[19], {
    before: 40,
    after: 0,
    keepNext: true
  });
  for (let idx = 20; idx <= 22; idx++) {
    setParagraphCompactSpacing(doc, sectionNodes[idx], {
      before: 0,
      after: 0,
      line: 200,
      lineRule: 'exact',
      keepNext: true
    });
  }
  if (sectionNodes[23]) {
    setSignatureInstructorParagraph(doc, sectionNodes[23], identity.instructorName);
    setSectionMargins(doc, sectionNodes[23], { top: 680, bottom: 720 });
  }
}
