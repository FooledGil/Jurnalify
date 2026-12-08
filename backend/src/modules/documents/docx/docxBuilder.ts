import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { DocumentType } from '@prisma/client';
import { env, resolveBackendPath } from '../../../config/env';
import { formatIndonesianDate, formatShortSlashDate } from '../../../utils/dateUtils';
import { fitImageEmu, readImageInfo } from './imageUtils';
import {
  createTextRun,
  descendantsNS,
  descendantsW,
  directChildrenW,
  elementChildren,
  escapeXml,
  NS,
  parseXml,
  removeNode,
  replaceParagraphText,
  serializeXml,
  setCellText,
  setSdtText,
  XNode
} from './xmlHelpers';

export interface DocxIdentityData {
  fullName: string;
  gender?: string | null;
  nisn?: string | null;
  className?: string | null;
  expertiseProgram?: string | null;
  birthPlaceDate?: string | null;
  bloodType?: string | null;
  schoolName?: string | null;
  schoolAddress?: string | null;
  studentPhone?: string | null;
  parentName?: string | null;
  parentAddress?: string | null;
  parentPhone?: string | null;
  companyName?: string | null;
  businessField?: string | null;
  companyAddress?: string | null;
  companyPhone?: string | null;
  companyLeaderName?: string | null;
  instructorName?: string | null;
  teacherName?: string | null;
  city?: string | null;
  pklStartDate?: string | null;
  pklEndDate?: string | null;
  recapInstructorNote?: string | null;
}

export interface DocxAttendanceFormDay {
  date: string;
  shortDate: string; // e.g. 08/12/26
}

export interface DocxAttendanceRecapData {
  present: number;
  sick: number;
  permitted: number;
  absent: number;
  totalWorkdays: number;
  instructorRecapNote?: string | null;
  periodLabel?: string;
}

export interface DocxJournalRowData {
  sequenceNumber: number;
  dayName: string;
  date: string;
  formattedDate: string;
  workUnit: string;
  activityNote: string;
  instructorComment?: string | null;
}

export interface DocxPhotoAttachment {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}

export interface DocxActivityNoteData {
  date: string;
  activityName: string;
  agenda: string;
  implementation: string;
  workProcess: string;
  workResult?: string | null;
  instructorNote?: string | null;
  photos: DocxPhotoAttachment[];
}

export interface BuildDocxPayload {
  type: DocumentType;
  identity: DocxIdentityData;
  yearLabel: string;
  signatureDateLabel?: string;
  attendanceDays?: DocxAttendanceFormDay[];
  attendanceRecap?: DocxAttendanceRecapData;
  journalRows?: DocxJournalRowData[];
  activityNotes?: DocxActivityNoteData[];
}

function cleanVal(val: string | null | undefined, fallback = '-'): string {
  const s = (val ?? '').trim();
  return s.length > 0 ? s : fallback;
}

function replaceTextPlaceholdersInSubtree(
  doc: XNode,
  rootNode: XNode,
  replacements: Record<string, string>
): void {
  // Remove placeholder state & grey font color on Form-1 SDTs
  for (const sdt of descendantsW(rootNode, 'sdt')) {
    const sdtPr = directChildrenW(sdt, 'sdtPr')[0];
    if (sdtPr) {
      for (const plc of directChildrenW(sdtPr, 'showingPlcHdr')) removeNode(plc);
    }
    const content = directChildrenW(sdt, 'sdtContent')[0];
    if (content) {
      for (const rPr of descendantsW(content, 'rPr')) {
        for (const col of directChildrenW(rPr, 'color')) removeNode(col);
      }
    }
  }

  for (const t of descendantsW(rootNode, 't')) {
    let txt: string = t.textContent || '';
    let changed = false;
    for (const [token, value] of Object.entries(replacements)) {
      if (txt.includes(token)) {
        txt = txt.split(token).join(value);
        changed = true;
      }
    }
    if (changed) {
      t.setAttribute('xml:space', 'preserve');
      t.textContent = txt;
    }
  }
}

function updateCityYearParagraph(doc: XNode, p: XNode, city: string | null | undefined, year: string): void {
  const cleanCity = (city ?? '').trim() || '....................';
  replaceParagraphText(doc, p, `${cleanCity}, .................... ${year}`);
}

function updateFourHeaderSdts(
  doc: XNode,
  p: XNode,
  identity: DocxIdentityData
): void {
  const sdts = descendantsW(p, 'sdt');
  const values = [
    cleanVal(identity.fullName),
    cleanVal(identity.companyName),
    cleanVal(identity.instructorName, '........................................'),
    cleanVal(identity.teacherName, '........................................')
  ];
  sdts.forEach((sdt, idx) => {
    if (idx < values.length) setSdtText(doc, sdt, values[idx]);
  });
}

function fillForm1Section(doc: XNode, nodes: XNode[], payload: BuildDocxPayload): void {
  const { identity } = payload;
  const fullNameWithGender = identity.gender
    ? `${identity.fullName} (${identity.gender})`
    : identity.fullName;
  const classAndProgram =
    [identity.className, identity.expertiseProgram ? `(${identity.expertiseProgram})` : '']
      .filter(Boolean)
      .join(' ') || '-';

  const cityPrefix = (identity.city ?? '').trim();
  const signDateText = payload.signatureDateLabel
    ? `${cityPrefix ? cityPrefix + ', ' : ''}${payload.signatureDateLabel}`
    : `${cityPrefix || '....................'}, .................... ${payload.yearLabel}`;

  const replacements: Record<string, string> = {
    '{{COMPANY_NAME}}': cleanVal(identity.companyName),
    '{{BUSINESS_FIELD}}': cleanVal(identity.businessField),
    '{{COMPANY_ADDRESS}}': cleanVal(identity.companyAddress),
    '{{COMPANY_PHONE}}': cleanVal(identity.companyPhone),
    '{{COMPANY_LEADER}}': cleanVal(identity.companyLeaderName),
    '{{TEACHER_NAME}}': cleanVal(identity.teacherName),
    '{{INSTRUCTOR_NAME}}': cleanVal(identity.instructorName, '-'),
    '{{STUDENT_FULL_NAME}}': fullNameWithGender,
    '{{STUDENT_NISN}}': cleanVal(identity.nisn),
    '{{CLASS_AND_PROGRAM}}': classAndProgram,
    '{{BIRTH_PLACE_DATE}}': cleanVal(identity.birthPlaceDate),
    '{{BLOOD_TYPE}}': cleanVal(identity.bloodType, '-'),
    '{{SCHOOL_NAME}}': cleanVal(identity.schoolName),
    '{{SCHOOL_ADDRESS}}': cleanVal(identity.schoolAddress),
    '{{STUDENT_PHONE}}': cleanVal(identity.studentPhone),
    '{{PARENT_NAME}}': cleanVal(identity.parentName),
    '{{PARENT_ADDRESS}}': cleanVal(identity.parentAddress),
    '{{PARENT_PHONE}}': cleanVal(identity.parentPhone),
    '{{SIGN_CITY_DATE}}': signDateText,
    '{{STUDENT_SIGN_NAME}}': identity.fullName,
    '{{STUDENT_SIGN_NISN}}': cleanVal(identity.nisn, '....................')
  };

  for (const node of nodes) {
    replaceTextPlaceholdersInSubtree(doc, node, replacements);
  }
}

function fillForm2HeaderParagraph(doc: XNode, p: XNode, identity: DocxIdentityData): void {
  const pPr = directChildrenW(p, 'pPr')[0];
  for (const child of elementChildren(p)) {
    if (child !== pPr) removeNode(child);
  }
  const rPrTemplate = doc.createElementNS(NS.w, 'w:rPr');
  const fonts = doc.createElementNS(NS.w, 'w:rFonts');
  fonts.setAttributeNS(NS.w, 'w:ascii', 'Bookman Old Style');
  fonts.setAttributeNS(NS.w, 'w:hAnsi', 'Bookman Old Style');
  rPrTemplate.appendChild(fonts);

  const lines = [
    `Nama Lengkap: ${cleanVal(identity.fullName)}   |   Kelas: ${cleanVal(identity.className)}`,
    `Nama Dunia Kerja: ${cleanVal(identity.companyName)}   |   Nama Instruktur: ${cleanVal(identity.instructorName, '....................')}`
  ].join('\n');

  p.appendChild(createTextRun(doc, lines, { rPrTemplate, sizeHalfPoints: 20 }));
}

function fillForm2Section(
  doc: XNode,
  sectionNodes: XNode[],
  identity: DocxIdentityData,
  daysChunk: DocxAttendanceFormDay[],
  yearLabel: string
): void {
  // Within Form-2 slice [38..62]:
  // relative index 3 = [41] header line
  // tables are at relative indices 5,7,9,11,13,15,17,19
  // relative index 21 = [59] Purwakarta, 20...
  // relative index 24 = [62] Instructor SDT
  if (sectionNodes[3]) fillForm2HeaderParagraph(doc, sectionNodes[3], identity);

  const tables = sectionNodes.filter((n) => n.namespaceURI === NS.w && n.localName === 'tbl');
  let dayCursor = 0;
  for (const tbl of tables) {
    const rows = directChildrenW(tbl, 'tr');
    if (rows.length < 2) continue;
    const dateCells = directChildrenW(rows[0], 'tc');
    const parafCells = directChildrenW(rows[1], 'tc');

    for (let col = 1; col < dateCells.length; col++) {
      const entry = daysChunk[dayCursor++];
      setCellText(doc, dateCells[col], entry ? entry.shortDate : '', { sizeHalfPoints: 18 });
      // NEVER auto-fill Paraf column!
      if (parafCells[col]) {
        setCellText(doc, parafCells[col], '', { sizeHalfPoints: 18 });
      }
    }
  }

  if (sectionNodes[21]) updateCityYearParagraph(doc, sectionNodes[21], identity.city, yearLabel);
  if (sectionNodes[24]) {
    const sdt = descendantsW(sectionNodes[24], 'sdt')[0];
    if (sdt) {
      setSdtText(
        doc,
        sdt,
        cleanVal(identity.instructorName, '........................................')
      );
    }
  }
}

function fillForm3Section(
  doc: XNode,
  sectionNodes: XNode[],
  identity: DocxIdentityData,
  recap: DocxAttendanceRecapData,
  yearLabel: string
): void {
  // Within Form-3 slice [63..86]:
  // rel 2 ([65]): Nama SDT
  // rel 3 ([66]): Kelas, Konsentrasi Keahlian, Nama Dunia Kerja SDTs
  // rel 4 ([67]): 6-row table (5 SDTs inside rows 1..5)
  // rel 7..15 ([70..78]): instructor recap note SDTs
  // rel 18 ([81]): city/year
  // rel 23 ([86]): instructor name SDT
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
    const tableSdts = descendantsW(sectionNodes[4], 'sdt');
    const counts = [
      `${recap.present} hari kerja`,
      `${recap.sick} hari kerja`,
      `${recap.permitted} hari kerja`,
      `${recap.absent} hari kerja`,
      `${recap.totalWorkdays} hari kerja`
    ];
    tableSdts.forEach((s, i) => {
      if (i < counts.length) setSdtText(doc, s, counts[i]);
    });
  }

  const noteLines = (recap.instructorRecapNote || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  for (let idx = 7; idx <= 15; idx++) {
    const p = sectionNodes[idx];
    if (!p) continue;
    const sdt = descendantsW(p, 'sdt')[0];
    const lineIdx = idx - 7;
    if (sdt) {
      setSdtText(doc, sdt, noteLines[lineIdx] || '');
    }
  }

  if (sectionNodes[18]) updateCityYearParagraph(doc, sectionNodes[18], identity.city, yearLabel);
  if (sectionNodes[23]) {
    const sdt = descendantsW(sectionNodes[23], 'sdt')[0];
    if (sdt) {
      setSdtText(
        doc,
        sdt,
        cleanVal(identity.instructorName, '........................................')
      );
    }
  }
}

function populateJournalTableRows(
  doc: XNode,
  tbl: XNode,
  rowsData: DocxJournalRowData[],
  allowAppendExtraRows: boolean
): void {
  const trs = directChildrenW(tbl, 'tr');
  if (trs.length < 2) return;

  // Ensure table header row repeats cleanly if table spans continuation pages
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

  // Ensure enough rows if allowAppendExtraRows is true
  if (allowAppendExtraRows && rowsData.length > trs.length - 1) {
    const extraNeeded = rowsData.length - (trs.length - 1);
    for (let i = 0; i < extraNeeded; i++) {
      const clonedRow = templateDataRow.cloneNode(true);
      tbl.appendChild(clonedRow);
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
      setCellText(doc, cells[0], String(rowData.sequenceNumber), { sizeHalfPoints: 18 });
      setCellText(doc, cells[1], `${rowData.dayName},\n${formatShortSlashDate(rowData.date)}`, {
        sizeHalfPoints: 18
      });
      setCellText(doc, cells[2], rowData.workUnit, { sizeHalfPoints: 18 });
      const catatan = rowData.instructorComment
        ? `${rowData.activityNote}\n[Catatan Instruktur: ${rowData.instructorComment}]`
        : rowData.activityNote;
      setCellText(doc, cells[3], catatan, { sizeHalfPoints: 18 });
    } else {
      setCellText(doc, cells[0], '', { sizeHalfPoints: 18 });
      setCellText(doc, cells[1], '', { sizeHalfPoints: 18 });
      setCellText(doc, cells[2], '', { sizeHalfPoints: 18 });
      setCellText(doc, cells[3], '', { sizeHalfPoints: 18 });
    }
  }
}

function buildInlineDrawingNode(
  doc: XNode,
  rId: string,
  docPrId: number,
  name: string,
  cx: number,
  cy: number
): XNode {
  const xml = `<w:drawing xmlns:w="${NS.w}" xmlns:wp="${NS.wp}" xmlns:a="${NS.a}" xmlns:pic="${NS.pic}" xmlns:r="${NS.r}">
    <wp:inline distT="0" distB="0" distL="0" distR="0">
      <wp:extent cx="${cx}" cy="${cy}"/>
      <wp:effectExtent l="0" t="0" r="0" b="0"/>
      <wp:docPr id="${docPrId}" name="${escapeXml(name)}"/>
      <wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
          <pic:pic>
            <pic:nvPicPr>
              <pic:cNvPr id="${docPrId}" name="${escapeXml(name)}"/>
              <pic:cNvPicPr><a:picLocks noChangeAspect="1" noChangeArrowheads="1"/></pic:cNvPicPr>
            </pic:nvPicPr>
            <pic:blipFill>
              <a:blip r:embed="${rId}"/>
              <a:stretch><a:fillRect/></a:stretch>
            </pic:blipFill>
            <pic:spPr>
              <a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
              <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
            </pic:spPr>
          </pic:pic>
        </a:graphicData>
      </a:graphic>
    </wp:inline>
  </w:drawing>`;
  return parseXml(xml).documentElement;
}

function setTextboxParagraphs(
  doc: XNode,
  boxParagraph: XNode,
  text: string,
  options: {
    sizeHalfPoints?: number;
    bold?: boolean;
    embedPhotos?: Array<{ rId: string; name: string; cx: number; cy: number; docPrId: number }>;
  } = {}
): void {
  const contents = descendantsW(boxParagraph, 'txbxContent');
  const size = options.sizeHalfPoints ?? 20;

  if (contents.length > 0) {
    // Update BOTH Choice (wps:txbx) and Fallback (v:textbox) txbxContent nodes!
    for (let cIdx = 0; cIdx < contents.length; cIdx++) {
      const content = contents[cIdx];
      for (const ch of elementChildren(content)) removeNode(ch);

      const lines = (text || '').split('\n');
      for (const line of lines.length > 0 ? lines : ['']) {
        const p = doc.createElementNS(NS.w, 'w:p');
        const pPr = doc.createElementNS(NS.w, 'w:pPr');
        const spacing = doc.createElementNS(NS.w, 'w:spacing');
        spacing.setAttributeNS(NS.w, 'w:before', '40');
        spacing.setAttributeNS(NS.w, 'w:after', '40');
        pPr.appendChild(spacing);
        const ind = doc.createElementNS(NS.w, 'w:ind');
        ind.setAttributeNS(NS.w, 'w:start', '120');
        ind.setAttributeNS(NS.w, 'w:end', '120');
        pPr.appendChild(ind);
        p.appendChild(pPr);

        if (line.trim().length > 0) {
          p.appendChild(createTextRun(doc, line, { sizeHalfPoints: size, bold: options.bold }));
        }
        content.appendChild(p);
      }

      // Embed photos in the first (wps) txbxContent so relationships stay clean
      if (cIdx === 0 && options.embedPhotos && options.embedPhotos.length > 0) {
        for (const photo of options.embedPhotos) {
          const picP = doc.createElementNS(NS.w, 'w:p');
          const pPr = doc.createElementNS(NS.w, 'w:pPr');
          const ind = doc.createElementNS(NS.w, 'w:ind');
          ind.setAttributeNS(NS.w, 'w:start', '120');
          pPr.appendChild(ind);
          const spacing = doc.createElementNS(NS.w, 'w:spacing');
          spacing.setAttributeNS(NS.w, 'w:before', '80');
          spacing.setAttributeNS(NS.w, 'w:after', '40');
          pPr.appendChild(spacing);
          picP.appendChild(pPr);

          const r = doc.createElementNS(NS.w, 'w:r');
          r.appendChild(
            doc.importNode(
              buildInlineDrawingNode(doc, photo.rId, photo.docPrId, photo.name, photo.cx, photo.cy),
              true
            )
          );
          picP.appendChild(r);
          content.appendChild(picP);
        }
      }
    }
    return;
  }

  // Case for Nama Kegiatan [115] & [138], where the template uses a wsp shape without txbx yet
  const wsps = descendantsNS(boxParagraph, NS.wps, 'wsp');
  if (wsps.length > 0) {
    const wsp = wsps[0];
    const bodyPr = descendantsNS(wsp, NS.wps, 'bodyPr')[0] ?? null;
    if (bodyPr) {
      bodyPr.setAttribute('lIns', '91440');
      bodyPr.setAttribute('tIns', '45720');
      bodyPr.setAttribute('rIns', '91440');
      bodyPr.setAttribute('bIns', '45720');
      bodyPr.setAttribute('anchor', 'ctr');
    }
    const txbx = doc.createElementNS(NS.wps, 'wps:txbx');
    const txbxContent = doc.createElementNS(NS.w, 'w:txbxContent');
    const p = doc.createElementNS(NS.w, 'w:p');
    const pPr = doc.createElementNS(NS.w, 'w:pPr');
    const ind = doc.createElementNS(NS.w, 'w:ind');
    ind.setAttributeNS(NS.w, 'w:start', '120');
    pPr.appendChild(ind);
    p.appendChild(pPr);
    p.appendChild(createTextRun(doc, text, { sizeHalfPoints: size, bold: options.bold }));
    txbxContent.appendChild(p);
    txbx.appendChild(txbxContent);
    if (bodyPr) {
      wsp.insertBefore(txbx, bodyPr);
    } else {
      wsp.appendChild(txbx);
    }

    // Remove empty AlternateContent Fallback <w:pict/> or ensure shape has text fallback
    for (const ac of descendantsNS(boxParagraph, 'http://schemas.openxmlformats.org/markup-compatibility/2006', 'AlternateContent')) {
      const fallbacks = elementChildren(ac).filter((n) => n.localName === 'Fallback');
      for (const fb of fallbacks) {
        for (const ch of elementChildren(fb)) removeNode(ch);
      }
    }
  }
}

function fillForm5Section(
  doc: XNode,
  sectionNodes: XNode[],
  identity: DocxIdentityData,
  note: DocxActivityNoteData,
  yearLabel: string,
  addImageToPackage: (buffer: Buffer, mimeType: string, fileName: string) => { rId: string; cx: number; cy: number; docPrId: number } | null
): void {
  // Find nodes by offsets relative to either Form-5 page 1 ([109..130]) or page 2 ([131..153])
  const headerP = sectionNodes.find((n) => descendantsW(n, 'sdt').length >= 4);
  if (headerP) updateFourHeaderSdts(doc, headerP, identity);

  // Shape paragraphs in Form-5 appear in order: Nama Kegiatan, Agenda, Pelaksanaan, Catatan Instruktur
  const shapeParagraphs = sectionNodes.filter(
    (n) => descendantsNS(n, NS.wps, 'wsp').length > 0 || descendantsW(n, 'txbxContent').length > 0
  );

  if (shapeParagraphs[0]) {
    setTextboxParagraphs(doc, shapeParagraphs[0], note.activityName, {
      sizeHalfPoints: 22,
      bold: true
    });
  }
  if (shapeParagraphs[1]) {
    const agendaWithDate = `Tanggal: ${formatIndonesianDate(note.date, true)}\n${note.agenda}`;
    setTextboxParagraphs(doc, shapeParagraphs[1], agendaWithDate, { sizeHalfPoints: 19 });
  }
  if (shapeParagraphs[2]) {
    const bodyTextParts = [
      `Pelaksanaan: ${note.implementation}`,
      note.workProcess ? `Proses Kerja:\n${note.workProcess}` : '',
      note.workResult ? `Hasil Pekerjaan: ${note.workResult}` : ''
    ].filter(Boolean);

    const embeddedPhotos: Array<{ rId: string; name: string; cx: number; cy: number; docPrId: number }> = [];
    for (const photo of note.photos) {
      const added = addImageToPackage(photo.buffer, photo.mimeType, photo.fileName);
      if (added) {
        embeddedPhotos.push({ ...added, name: photo.fileName });
      }
    }

    setTextboxParagraphs(doc, shapeParagraphs[2], bodyTextParts.join('\n'), {
      sizeHalfPoints: 18,
      embedPhotos: embeddedPhotos
    });
  }
  if (shapeParagraphs[3]) {
    const instrText =
      note.instructorNote && note.instructorNote.trim().length > 0
        ? note.instructorNote.trim()
        : '(Diisi oleh instruktur dunia kerja)';
    setTextboxParagraphs(doc, shapeParagraphs[3], instrText, { sizeHalfPoints: 19 });
  }

  // City/year and Instructor signature name SDT
  for (const n of sectionNodes) {
    const txt = (n.textContent || '').trim();
    if (txt.startsWith('Purwakarta,')) {
      updateCityYearParagraph(doc, n, identity.city, yearLabel);
    }
  }
  const lastSdtNode = [...sectionNodes].reverse().find((n) => descendantsW(n, 'sdt').length === 1);
  if (lastSdtNode) {
    const sdt = descendantsW(lastSdtNode, 'sdt')[0];
    if (sdt) {
      setSdtText(
        doc,
        sdt,
        cleanVal(identity.instructorName, '........................................')
      );
    }
  }
}

/**
 * Ensures the final section's <w:sectPr> lives directly at the end of <w:body>
 * per ECMA-376 WordprocessingML requirements.
 */
function finalizeBodySections(doc: XNode, body: XNode, nodes: XNode[], fallbackSectPr: XNode | null): void {
  for (const ch of elementChildren(body)) removeNode(ch);

  for (const node of nodes) {
    body.appendChild(node);
  }

  const lastNode = nodes[nodes.length - 1];
  if (lastNode && lastNode.namespaceURI === NS.w && lastNode.localName === 'sectPr') {
    return;
  }

  // Check if the last paragraph carries a <w:sectPr> inside <w:pPr>; move it to <w:body>
  if (lastNode && lastNode.namespaceURI === NS.w && lastNode.localName === 'p') {
    const pPr = directChildrenW(lastNode, 'pPr')[0];
    if (pPr) {
      const sectPr = directChildrenW(pPr, 'sectPr')[0];
      if (sectPr) {
        removeNode(sectPr);
        body.appendChild(sectPr);
        return;
      }
    }
  }

  if (fallbackSectPr) {
    body.appendChild(fallbackSectPr.cloneNode(true));
  }
}

export async function buildOfficialDocx(payload: BuildDocxPayload): Promise<Buffer> {
  const templatePath = resolveBackendPath(env.DOCX_TEMPLATE_PATH);
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Template DOCX tidak ditemukan di ${templatePath}`);
  }

  const templateBuf = await fs.promises.readFile(templatePath);
  const zip = await JSZip.loadAsync(templateBuf);

  const docXmlStr = await zip.file('word/document.xml')!.async('string');
  const relsXmlStr = await zip.file('word/_rels/document.xml.rels')!.async('string');

  const doc = parseXml(docXmlStr);
  const relsDoc = parseXml(relsXmlStr);
  const relsRoot = relsDoc.documentElement;

  let maxRId = 100;
  for (const rel of elementChildren(relsRoot)) {
    const idAttr = rel.getAttribute('Id') || '';
    const num = Number(idAttr.replace(/^rId/, ''));
    if (!Number.isNaN(num) && num >= maxRId) maxRId = num + 1;
  }
  let imageCounter = 1;
  let docPrCounter = 500;

  const addImageToPackage = (buffer: Buffer, mimeType: string, fileName: string) => {
    const info = readImageInfo(buffer, mimeType);
    if (!info) return null;
    const { cx, cy } = fitImageEmu(info, 2800000, 1100000);
    const mediaFile = `media/pkl_photo_${imageCounter++}.${info.ext}`;
    zip.file(`word/${mediaFile}`, buffer);

    const rId = `rId${maxRId++}`;
    const relEl = relsDoc.createElementNS(
      'http://schemas.openxmlformats.org/package/2006/relationships',
      'Relationship'
    );
    relEl.setAttribute('Id', rId);
    relEl.setAttribute(
      'Type',
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'
    );
    relEl.setAttribute('Target', mediaFile);
    relsRoot.appendChild(relEl);

    return { rId, cx, cy, docPrId: docPrCounter++, name: path.basename(fileName) };
  };

  const body = doc.getElementsByTagNameNS(NS.w, 'body')[0];
  const allChildren = elementChildren(body);

  const sliceClone = (start: number, endInclusive: number): XNode[] =>
    allChildren.slice(start, endInclusive + 1).map((n) => n.cloneNode(true));

  const templateFinalSectPr = allChildren[155] ?? null;

  // Build requested section(s)
  const outputNodes: XNode[] = [];

  if (payload.type === DocumentType.IDENTITY || payload.type === DocumentType.COMPLETE_BUNDLE) {
    const coverNodes = sliceClone(0, 0);
    const form1Nodes = sliceClone(1, 37);
    fillForm1Section(doc, form1Nodes, payload);
    outputNodes.push(...coverNodes, ...form1Nodes);
  }

  if (payload.type === DocumentType.ATTENDANCE_FORM || payload.type === DocumentType.COMPLETE_BUNDLE) {
    const days = payload.attendanceDays ?? [];
    const chunkSize = 48;
    const chunks =
      days.length === 0
        ? [[]]
        : Array.from({ length: Math.ceil(days.length / chunkSize) }, (_, i) =>
            days.slice(i * chunkSize, (i + 1) * chunkSize)
          );
    for (const chunk of chunks) {
      const form2Nodes = sliceClone(38, 62);
      fillForm2Section(doc, form2Nodes, payload.identity, chunk, payload.yearLabel);
      outputNodes.push(...form2Nodes);
    }
  }

  if (payload.type === DocumentType.ATTENDANCE_RECAP || payload.type === DocumentType.COMPLETE_BUNDLE) {
    const form3Nodes = sliceClone(63, 86);
    fillForm3Section(
      doc,
      form3Nodes,
      payload.identity,
      payload.attendanceRecap ?? {
        present: 0,
        sick: 0,
        permitted: 0,
        absent: 0,
        totalWorkdays: 0
      },
      payload.yearLabel
    );
    outputNodes.push(...form3Nodes);
  }

  if (payload.type === DocumentType.DAILY_JOURNAL || payload.type === DocumentType.COMPLETE_BUNDLE) {
    const entries = payload.journalRows ?? [];
    // Form-4 Page 1 ([87..93]) holds 8 rows; Form-4 Continuation ([94..108]) holds rows + signature tail
    if (entries.length <= 8) {
      const page1Nodes = sliceClone(87, 93);
      if (page1Nodes[2]) updateFourHeaderSdts(doc, page1Nodes[2], payload.identity);
      const tbl1 = page1Nodes.find((n) => n.localName === 'tbl');
      if (tbl1) populateJournalTableRows(doc, tbl1, entries, false);

      // Remove intermediate sectPr from [93] and append Form-4 signature block [101..108]
      const endP = page1Nodes[page1Nodes.length - 1];
      if (endP) {
        const pPr = directChildrenW(endP, 'pPr')[0];
        if (pPr) {
          for (const sp of directChildrenW(pPr, 'sectPr')) removeNode(sp);
        }
      }

      const sigTail = sliceClone(101, 108);
      if (sigTail[2]) updateCityYearParagraph(doc, sigTail[2], payload.identity.city, payload.yearLabel);
      if (sigTail[7]) {
        const sdt = descendantsW(sigTail[7], 'sdt')[0];
        if (sdt) {
          setSdtText(
            doc,
            sdt,
            cleanVal(payload.identity.instructorName, '........................................')
          );
        }
      }
      outputNodes.push(...page1Nodes, ...sigTail);
    } else {
      // Multi-page Form-4: first 8 rows on Page 1 [87..93], remaining rows on Page 2 [94..108]
      const page1Nodes = sliceClone(87, 93);
      if (page1Nodes[2]) updateFourHeaderSdts(doc, page1Nodes[2], payload.identity);
      const tbl1 = page1Nodes.find((n) => n.localName === 'tbl');
      if (tbl1) populateJournalTableRows(doc, tbl1, entries.slice(0, 8), false);

      const page2Nodes = sliceClone(94, 108);
      if (page2Nodes[2]) updateFourHeaderSdts(doc, page2Nodes[2], payload.identity);
      const tbl2 = page2Nodes.find((n) => n.localName === 'tbl');
      if (tbl2) populateJournalTableRows(doc, tbl2, entries.slice(8), true);
      if (page2Nodes[9]) {
        updateCityYearParagraph(doc, page2Nodes[9], payload.identity.city, payload.yearLabel);
      }
      if (page2Nodes[14]) {
        const sdt = descendantsW(page2Nodes[14], 'sdt')[0];
        if (sdt) {
          setSdtText(
            doc,
            sdt,
            cleanVal(payload.identity.instructorName, '........................................')
          );
        }
      }
      outputNodes.push(...page1Nodes, ...page2Nodes);
    }
  }

  if (payload.type === DocumentType.ACTIVITY_NOTE || payload.type === DocumentType.COMPLETE_BUNDLE) {
    const notes: DocxActivityNoteData[] =
      payload.activityNotes && payload.activityNotes.length > 0
        ? payload.activityNotes
        : [
            {
              date: payload.identity.pklStartDate || '2026-12-08',
              activityName: 'Catatan Kegiatan PKL',
              agenda: '-',
              implementation: '-',
              workProcess: '-',
              workResult: null,
              instructorNote: null,
              photos: []
            }
          ];

    notes.forEach((note, idx) => {
      if (idx === 0) {
        const page1Nodes = sliceClone(109, 130);
        fillForm5Section(
          doc,
          page1Nodes,
          payload.identity,
          note,
          payload.yearLabel,
          addImageToPackage
        );
        outputNodes.push(...page1Nodes);
      } else {
        const contNodes = sliceClone(131, 154);
        // If there will be another note after this one, attach a section break so next note starts on new page
        if (idx < notes.length - 1 && templateFinalSectPr) {
          const lastCont = contNodes[contNodes.length - 1];
          const pPr = directChildrenW(lastCont, 'pPr')[0] ?? doc.createElementNS(NS.w, 'w:pPr');
          if (!lastCont.firstChild) lastCont.appendChild(pPr);
          pPr.appendChild(templateFinalSectPr.cloneNode(true));
        }
        fillForm5Section(
          doc,
          contNodes,
          payload.identity,
          note,
          payload.yearLabel,
          addImageToPackage
        );
        outputNodes.push(...contNodes);
      }
    });
  }

  finalizeBodySections(doc, body, outputNodes, templateFinalSectPr);

  zip.file('word/document.xml', serializeXml(doc));
  zip.file('word/_rels/document.xml.rels', serializeXml(relsDoc));

  // Ensure docProps/core.xml reflects student's document title cleanly
  if (zip.file('docProps/core.xml')) {
    let core = await zip.file('docProps/core.xml')!.async('string');
    core = core
      .replace(/<dc:title>[\s\S]*?<\/dc:title>/g, `<dc:title>${escapeXml(`Jurnal PKL - ${payload.identity.fullName}`)}</dc:title>`)
      .replace(/<dc:creator>[\s\S]*?<\/dc:creator>/g, '<dc:creator>Jurnal PKL Smart</dc:creator>');
    zip.file('docProps/core.xml', core);
  }

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
