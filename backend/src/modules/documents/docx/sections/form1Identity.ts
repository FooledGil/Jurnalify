import type { BuildDocxPayload } from '../types';
import {
  cleanVal,
  createTextRun,
  descendantsW,
  directChildrenW,
  elementChildren,
  NS,
  removeNode,
  XNode
} from '../xmlHelpers';

function replaceTextPlaceholdersInSubtree(
  rootNode: XNode,
  replacements: Record<string, string>
): void {
  // Strip placeholder flags and grey colors on Form-1 SDTs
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

function normalizeForm1ListParagraphLeftAlign(doc: XNode, p: XNode, isSectionHeading: boolean): void {
  const pPr = directChildrenW(p, 'pPr')[0];
  if (!pPr) return;

  // Override Heading2's inherited jc="center" so "2. IDENTITAS PESERTA PKL", "a. Nama Lengkap", "b. NISN" align cleanly
  for (const jc of directChildrenW(pPr, 'jc')) removeNode(jc);
  const jcEl = doc.createElementNS(NS.w, 'w:jc');
  jcEl.setAttributeNS(NS.w, 'w:val', 'start');
  pPr.appendChild(jcEl);

  for (const ind of directChildrenW(pPr, 'ind')) removeNode(ind);
  const ind = doc.createElementNS(NS.w, 'w:ind');
  if (isSectionHeading) {
    ind.setAttributeNS(NS.w, 'w:start', '828');
    ind.setAttributeNS(NS.w, 'w:hanging', '426');
  } else {
    ind.setAttributeNS(NS.w, 'w:start', '1109');
    ind.setAttributeNS(NS.w, 'w:hanging', '281');
  }
  pPr.appendChild(ind);

  // Ensure bold 12pt (24 half-pt) matching c..k items
  for (const rPr of directChildrenW(pPr, 'rPr')) removeNode(rPr);
  const pRPr = doc.createElementNS(NS.w, 'w:rPr');
  pRPr.appendChild(doc.createElementNS(NS.w, 'w:b'));
  const pSz = doc.createElementNS(NS.w, 'w:sz');
  pSz.setAttributeNS(NS.w, 'w:val', '24');
  pRPr.appendChild(pSz);
  pPr.appendChild(pRPr);

  for (const r of descendantsW(p, 'r')) {
    let rPr = directChildrenW(r, 'rPr')[0];
    if (!rPr) {
      rPr = doc.createElementNS(NS.w, 'w:rPr');
      r.insertBefore(rPr, r.firstChild);
    }
    if (directChildrenW(rPr, 'b').length === 0) {
      rPr.appendChild(doc.createElementNS(NS.w, 'w:b'));
    }
    if (directChildrenW(rPr, 'sz').length === 0) {
      const sz = doc.createElementNS(NS.w, 'w:sz');
      sz.setAttributeNS(NS.w, 'w:val', '24');
      rPr.appendChild(sz);
    }
  }
}

function tidyPhotoPlaceholderBox(doc: XNode, pWithPhotoBox: XNode): void {
  const contents = descendantsW(pWithPhotoBox, 'txbxContent');
  for (const content of contents) {
    for (const ch of elementChildren(content)) removeNode(ch);
    for (const lineText of ['', 'Pas Foto', 'Peserta PKL', '3 x 4 cm']) {
      const p = doc.createElementNS(NS.w, 'w:p');
      const pPr = doc.createElementNS(NS.w, 'w:pPr');
      const jc = doc.createElementNS(NS.w, 'w:jc');
      jc.setAttributeNS(NS.w, 'w:val', 'center');
      pPr.appendChild(jc);
      const spacing = doc.createElementNS(NS.w, 'w:spacing');
      spacing.setAttributeNS(NS.w, 'w:before', lineText === '' ? '180' : '30');
      spacing.setAttributeNS(NS.w, 'w:after', '20');
      pPr.appendChild(spacing);
      p.appendChild(pPr);
      if (lineText) {
        p.appendChild(createTextRun(doc, lineText, { sizeHalfPoints: 18 }));
      }
      content.appendChild(p);
    }
  }
}

/** Populates Form-1 (Identitas Dunia Kerja & Identitas Peserta PKL) and tidies inherited alignment bugs. */
export function fillForm1Section(doc: XNode, nodes: XNode[], payload: BuildDocxPayload): void {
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

  // Support optional 2nd instructor on newline; strip orphan "2." if single instructor
  const instructorLines = (identity.instructorName ?? '')
    .split(/\r?\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);
  const primaryInstructor = instructorLines[0] || '-';
  const secondaryInstructor = instructorLines[1] || '';

  const replacements: Record<string, string> = {
    '{{COMPANY_NAME}}': cleanVal(identity.companyName),
    '{{BUSINESS_FIELD}}': cleanVal(identity.businessField),
    '{{COMPANY_ADDRESS}}': cleanVal(identity.companyAddress),
    '{{COMPANY_PHONE}}': cleanVal(identity.companyPhone),
    '{{COMPANY_LEADER}}': cleanVal(identity.companyLeaderName),
    '{{TEACHER_NAME}}': cleanVal(identity.teacherName),
    '{{INSTRUCTOR_NAME}}': primaryInstructor,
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
    replaceTextPlaceholdersInSubtree(node, replacements);
  }

  // nodes correspond to original indices [1..37] -> offset = index - 1:
  // rel 13 = [14] orphan "2." instructor list item
  // rel 14 = [15] "2. IDENTITAS PESERTA PKL"
  // rel 16 = [17] "a. Nama Lengkap"
  // rel 17 = [18] "b. NISN"
  // rel 31 = [32] Pas Foto 3x4 box + date
  if (nodes[13]) {
    if (secondaryInstructor) {
      const sdt = descendantsW(nodes[13], 'sdt')[0];
      if (sdt) {
        for (const t of descendantsW(sdt, 't')) {
          t.textContent = secondaryInstructor;
        }
      }
    } else {
      // Remove numbering property & clear runs so no empty "2." dangles on Form-1
      const pPr = directChildrenW(nodes[13], 'pPr')[0];
      if (pPr) {
        for (const numPr of directChildrenW(pPr, 'numPr')) removeNode(numPr);
      }
      for (const r of directChildrenW(nodes[13], 'r')) removeNode(r);
      for (const sdt of directChildrenW(nodes[13], 'sdt')) removeNode(sdt);
    }
  }

  if (nodes[14]) normalizeForm1ListParagraphLeftAlign(doc, nodes[14], true);
  if (nodes[16]) normalizeForm1ListParagraphLeftAlign(doc, nodes[16], false);
  if (nodes[17]) normalizeForm1ListParagraphLeftAlign(doc, nodes[17], false);
  if (nodes[31]) tidyPhotoPlaceholderBox(doc, nodes[31]);
}
