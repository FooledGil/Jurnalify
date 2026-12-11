import type { BuildDocxPayload } from '../types';
import {
  cleanVal,
  createTextRun,
  descendantsW,
  directChildrenW,
  elementChildren,
  NS,
  removeNode,
  setParagraphCompactSpacing,
  setSectionMargins,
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

/**
 * Populates Form-1 (Identitas Dunia Kerja & Identitas Peserta PKL), tidies inherited alignment bugs,
 * and compacts redundant vertical spacers so long multi-line fields never spill onto a blank Page 2/3.
 */
export function buildForm1Nodes(doc: XNode, nodes: XNode[], payload: BuildDocxPayload): XNode[] {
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

  const removeIndices = new Set<number>([1, 3, 5, 15, 27, 28, 29, 34]);

  // nodes correspond to original indices [1..37] -> offset = index - 1:
  // rel 13 = [14] orphan "2." instructor list item
  // rel 14 = [15] "2. IDENTITAS PESERTA PKL"
  // rel 16..26 = [17..27] student & parent fields
  // rel 30 = [31] spacer before Pas Foto
  // rel 31 = [32] Pas Foto 3x4 box + date
  // rel 35 = [36] student sign name
  // rel 36 = [37] NISN + sectPr
  if (nodes[13]) {
    if (secondaryInstructor) {
      const sdt = descendantsW(nodes[13], 'sdt')[0];
      if (sdt) {
        for (const t of descendantsW(sdt, 't')) {
          t.textContent = secondaryInstructor;
        }
      }
      setParagraphCompactSpacing(doc, nodes[13], { before: 55, after: 0 });
    } else {
      removeIndices.add(13);
    }
  }

  for (let i = 6; i <= 12; i++) {
    setParagraphCompactSpacing(doc, nodes[i], { before: 55, after: 0 });
  }
  if (nodes[14]) {
    normalizeForm1ListParagraphLeftAlign(doc, nodes[14], true);
    setParagraphCompactSpacing(doc, nodes[14], { before: 130, after: 25 });
  }
  if (nodes[16]) normalizeForm1ListParagraphLeftAlign(doc, nodes[16], false);
  if (nodes[17]) normalizeForm1ListParagraphLeftAlign(doc, nodes[17], false);
  for (let i = 16; i <= 26; i++) {
    setParagraphCompactSpacing(doc, nodes[i], { before: 55, after: 0 });
  }

  setParagraphCompactSpacing(doc, nodes[30], {
    before: 240,
    after: 0,
    line: 200,
    lineRule: 'exact'
  });
  if (nodes[31]) {
    tidyPhotoPlaceholderBox(doc, nodes[31]);
    setParagraphCompactSpacing(doc, nodes[31], { before: 0, after: 0, keepNext: true });
  }
  setParagraphCompactSpacing(doc, nodes[32], {
    before: 0,
    after: 0,
    line: 220,
    lineRule: 'exact',
    keepNext: true
  });
  setParagraphCompactSpacing(doc, nodes[33], {
    before: 0,
    after: 0,
    line: 220,
    lineRule: 'exact',
    keepNext: true
  });
  setParagraphCompactSpacing(doc, nodes[35], { before: 0, after: 0, keepNext: true });
  setSectionMargins(doc, nodes[36], { top: 620, bottom: 700 });

  return nodes.filter((_, idx) => !removeIndices.has(idx));
}

export function fillForm1Section(doc: XNode, nodes: XNode[], payload: BuildDocxPayload): void {
  buildForm1Nodes(doc, nodes, payload);
}
