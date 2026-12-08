const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function setParagraphSdtOrTailText(pEl, placeholder, doc) {
  const sdts = pEl.getElementsByTagNameNS(W_NS, 'sdt');
  if (sdts.length > 0) {
    const sdtContent = sdts[0].getElementsByTagNameNS(W_NS, 'sdtContent')[0];
    if (sdtContent) {
      const tNodes = sdtContent.getElementsByTagNameNS(W_NS, 't');
      if (tNodes.length > 0) {
        tNodes[0].textContent = placeholder;
        for (let i = 1; i < tNodes.length; i++) {
          tNodes[i].textContent = '';
        }
        return;
      }
      const r = doc.createElementNS(W_NS, 'w:r');
      const t = doc.createElementNS(W_NS, 'w:t');
      t.textContent = placeholder;
      r.appendChild(t);
      sdtContent.appendChild(r);
      return;
    }
  }
  // Paragraph without SDT: keep label up to ':' and replace value after ':'
  const runs = Array.from(pEl.childNodes).filter(
    (n) => n.nodeType === 1 && n.namespaceURI === W_NS && n.localName === 'r'
  );
  let colonSeen = false;
  let replaced = false;
  for (const r of runs) {
    const tNodes = r.getElementsByTagNameNS(W_NS, 't');
    for (let i = 0; i < tNodes.length; i++) {
      const txt = tNodes[i].textContent || '';
      if (!colonSeen) {
        const colonIdx = txt.indexOf(':');
        if (colonIdx !== -1) {
          colonSeen = true;
          tNodes[i].setAttribute('xml:space', 'preserve');
          tNodes[i].textContent = txt.slice(0, colonIdx + 1) + ' ' + placeholder;
          replaced = true;
        }
      } else {
        tNodes[i].textContent = '';
      }
    }
  }
  if (!replaced && runs.length > 0) {
    const lastT = runs[runs.length - 1].getElementsByTagNameNS(W_NS, 't')[0];
    if (lastT) lastT.textContent = placeholder;
  }
}

async function main() {
  const srcPath = path.resolve(__dirname, '../../JURNAL_PKL.docx');
  const outDir = path.resolve(__dirname, '../templates');
  const outPath = path.join(outDir, 'jurnal_pkl_template.docx');

  if (!fs.existsSync(srcPath)) {
    throw new Error(`Source JURNAL_PKL.docx not found at ${srcPath}`);
  }
  fs.mkdirSync(outDir, { recursive: true });

  const buf = fs.readFileSync(srcPath);
  const zip = await JSZip.loadAsync(buf);

  // 1. Sanitize docProps/core.xml so no personal author name remains
  if (zip.file('docProps/core.xml')) {
    let coreXml = await zip.file('docProps/core.xml').async('string');
    coreXml = coreXml
      .replace(/<dc:creator>[\s\S]*?<\/dc:creator>/g, '<dc:creator>Jurnal PKL Smart</dc:creator>')
      .replace(/<cp:lastModifiedBy>[\s\S]*?<\/cp:lastModifiedBy>/g, '<cp:lastModifiedBy>Jurnal PKL Smart</cp:lastModifiedBy>');
    zip.file('docProps/core.xml', coreXml);
  }

  // 2. Sanitize word/document.xml Form-1 personal sample values into clean placeholders
  const docXml = await zip.file('word/document.xml').async('string');
  const doc = new DOMParser().parseFromString(docXml, 'application/xml');
  const body = doc.getElementsByTagNameNS(W_NS, 'body')[0];
  const children = Array.from(body.childNodes).filter((n) => n.nodeType === 1);

  const form1FieldMap = {
    7: '{{COMPANY_NAME}}',
    8: '{{BUSINESS_FIELD}}',
    9: '{{COMPANY_ADDRESS}}',
    10: '{{COMPANY_PHONE}}',
    11: '{{COMPANY_LEADER}}',
    12: '{{TEACHER_NAME}}',
    13: '{{INSTRUCTOR_NAME}}',
    14: '',
    17: '{{STUDENT_FULL_NAME}}',
    18: '{{STUDENT_NISN}}',
    19: '{{CLASS_AND_PROGRAM}}',
    20: '{{BIRTH_PLACE_DATE}}',
    21: '{{BLOOD_TYPE}}',
    22: '{{SCHOOL_NAME}}',
    23: '{{SCHOOL_ADDRESS}}',
    24: '{{STUDENT_PHONE}}',
    25: '{{PARENT_NAME}}',
    26: '{{PARENT_ADDRESS}}',
    27: '{{PARENT_PHONE}}',
    36: '{{STUDENT_SIGN_NAME}}'
  };

  for (const [idxStr, placeholder] of Object.entries(form1FieldMap)) {
    const idx = Number(idxStr);
    if (children[idx]) {
      setParagraphSdtOrTailText(children[idx], placeholder, doc);
    }
  }

  // Paragraph 32: Keep Pas Foto AlternateContent drawings, replace date text runs with {{SIGN_CITY_DATE}}
  if (children[32]) {
    const p32Runs = Array.from(children[32].childNodes).filter(
      (n) => n.nodeType === 1 && n.namespaceURI === W_NS && n.localName === 'r'
    );
    let dateSet = false;
    for (const r of p32Runs) {
      const hasAlt = r.getElementsByTagName('mc:AlternateContent').length > 0 || r.getElementsByTagName('w:drawing').length > 0;
      if (hasAlt) continue;
      const ts = r.getElementsByTagNameNS(W_NS, 't');
      for (let i = 0; i < ts.length; i++) {
        if (!dateSet) {
          ts[i].textContent = '{{SIGN_CITY_DATE}}';
          dateSet = true;
        } else {
          ts[i].textContent = '';
        }
      }
    }
  }

  // Paragraph 37: NISN line under student signature (preserve sectPr inside pPr!)
  if (children[37]) {
    const p37Runs = Array.from(children[37].childNodes).filter(
      (n) => n.nodeType === 1 && n.namespaceURI === W_NS && n.localName === 'r'
    );
    for (let i = 0; i < p37Runs.length; i++) {
      const ts = p37Runs[i].getElementsByTagNameNS(W_NS, 't');
      if (i === 0 && ts.length > 0) {
        ts[0].setAttribute('xml:space', 'preserve');
        ts[0].textContent = 'NISN. {{STUDENT_SIGN_NISN}}';
      } else {
        for (let j = 0; j < ts.length; j++) ts[j].textContent = '';
      }
    }
  }

  const serialized = new XMLSerializer().serializeToString(doc);
  zip.file('word/document.xml', serialized);

  const outBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(outPath, outBuf);
  console.log(`Sanitized template created at ${outPath} (${outBuf.length} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
