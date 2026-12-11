import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import type { DocxIdentityData } from './types';

export const NS = {
  w: 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  wp: 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  pic: 'http://schemas.openxmlformats.org/drawingml/2006/picture',
  wps: 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape',
  w14: 'http://schemas.microsoft.com/office/word/2010/wordml',
  wp14: 'http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing',
  mc: 'http://schemas.openxmlformats.org/markup-compatibility/2006',
  v: 'urn:schemas-microsoft-com:vml'
} as const;

// xmldom exposes DOM-like types; keep a clean alias across helpers.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type XNode = any;

export function parseXml(xml: string): XNode {
  return new DOMParser().parseFromString(xml, 'application/xml');
}

export function serializeXml(doc: XNode): string {
  return new XMLSerializer().serializeToString(doc);
}

export function elementChildren(node: XNode): XNode[] {
  const out: XNode[] = [];
  if (!node || !node.childNodes) return out;
  for (let i = 0; i < node.childNodes.length; i++) {
    const c = node.childNodes[i];
    if (c.nodeType === 1) out.push(c);
  }
  return out;
}

export function directChildrenW(node: XNode, localName: string): XNode[] {
  return elementChildren(node).filter((c) => c.namespaceURI === NS.w && c.localName === localName);
}

export function descendantsW(node: XNode, localName: string): XNode[] {
  const list = node.getElementsByTagNameNS(NS.w, localName);
  const out: XNode[] = [];
  for (let i = 0; i < list.length; i++) out.push(list[i]);
  return out;
}

export function descendantsNS(node: XNode, ns: string, localName: string): XNode[] {
  const list = node.getElementsByTagNameNS(ns, localName);
  const out: XNode[] = [];
  for (let i = 0; i < list.length; i++) out.push(list[i]);
  return out;
}

export function removeNode(node: XNode): void {
  if (node && node.parentNode) node.parentNode.removeChild(node);
}

export function cleanVal(val: string | null | undefined, fallback = '-'): string {
  const s = (val ?? '').trim();
  return s.length > 0 ? s : fallback;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function createFontRPr(
  doc: XNode,
  opts: { fontName?: string; sizeHalfPoints?: number; bold?: boolean } = {}
): XNode {
  const rPr = doc.createElementNS(NS.w, 'w:rPr');
  if (opts.fontName) {
    const fonts = doc.createElementNS(NS.w, 'w:rFonts');
    fonts.setAttributeNS(NS.w, 'w:ascii', opts.fontName);
    fonts.setAttributeNS(NS.w, 'w:hAnsi', opts.fontName);
    fonts.setAttributeNS(NS.w, 'w:cs', opts.fontName);
    rPr.appendChild(fonts);
  }
  if (opts.bold) {
    rPr.appendChild(doc.createElementNS(NS.w, 'w:b'));
  }
  if (opts.sizeHalfPoints) {
    const sz = doc.createElementNS(NS.w, 'w:sz');
    sz.setAttributeNS(NS.w, 'w:val', String(opts.sizeHalfPoints));
    const szCs = doc.createElementNS(NS.w, 'w:szCs');
    szCs.setAttributeNS(NS.w, 'w:val', String(opts.sizeHalfPoints));
    rPr.appendChild(sz);
    rPr.appendChild(szCs);
  }
  return rPr;
}

/** Creates a w:r run with optional rPr clone and text supporting multi-line (w:br). */
export function createTextRun(
  doc: XNode,
  text: string,
  opts: {
    rPrTemplate?: XNode | null;
    sizeHalfPoints?: number;
    bold?: boolean;
    fontName?: string;
  } = {}
): XNode {
  const r = doc.createElementNS(NS.w, 'w:r');
  let rPr: XNode;
  if (opts.rPrTemplate) {
    rPr = opts.rPrTemplate.cloneNode(true);
    for (const c of elementChildren(rPr)) {
      if (
        c.localName === 'color' ||
        c.localName === 'i' ||
        c.localName === 'iCs' ||
        c.localName === 'spacing'
      ) {
        rPr.removeChild(c);
      }
    }
  } else {
    rPr = doc.createElementNS(NS.w, 'w:rPr');
  }

  if (opts.fontName) {
    for (const c of elementChildren(rPr)) {
      if (c.localName === 'rFonts') rPr.removeChild(c);
    }
    const fonts = doc.createElementNS(NS.w, 'w:rFonts');
    fonts.setAttributeNS(NS.w, 'w:ascii', opts.fontName);
    fonts.setAttributeNS(NS.w, 'w:hAnsi', opts.fontName);
    rPr.appendChild(fonts);
  }

  if (opts.bold) {
    for (const c of elementChildren(rPr)) {
      if (c.localName === 'b') rPr.removeChild(c);
    }
    rPr.appendChild(doc.createElementNS(NS.w, 'w:b'));
  }

  if (opts.sizeHalfPoints) {
    for (const c of elementChildren(rPr)) {
      if (c.localName === 'sz' || c.localName === 'szCs') rPr.removeChild(c);
    }
    const sz = doc.createElementNS(NS.w, 'w:sz');
    sz.setAttributeNS(NS.w, 'w:val', String(opts.sizeHalfPoints));
    const szCs = doc.createElementNS(NS.w, 'w:szCs');
    szCs.setAttributeNS(NS.w, 'w:val', String(opts.sizeHalfPoints));
    rPr.appendChild(sz);
    rPr.appendChild(szCs);
  }

  r.appendChild(rPr);

  const lines = text.split('\n');
  lines.forEach((line, idx) => {
    if (idx > 0) r.appendChild(doc.createElementNS(NS.w, 'w:br'));
    const t = doc.createElementNS(NS.w, 'w:t');
    t.setAttribute('xml:space', 'preserve');
    t.appendChild(doc.createTextNode(line));
    r.appendChild(t);
  });
  return r;
}

/** Sets the visible text of a content control (w:sdt) and removes placeholder styling. */
export function setSdtText(
  doc: XNode,
  sdt: XNode,
  text: string,
  opts: { sizeHalfPoints?: number; bold?: boolean; fontName?: string } = {}
): void {
  const sdtPr = directChildrenW(sdt, 'sdtPr')[0];
  if (sdtPr) {
    for (const c of directChildrenW(sdtPr, 'showingPlcHdr')) sdtPr.removeChild(c);
  }
  const content = directChildrenW(sdt, 'sdtContent')[0];
  if (!content) return;
  const runs = descendantsW(content, 'r');
  const rPrTemplate =
    runs.length > 0 ? (directChildrenW(runs[runs.length - 1], 'rPr')[0] ?? null) : null;
  const paragraphs = directChildrenW(content, 'p');
  const target = paragraphs.length > 0 ? paragraphs[0] : content;
  for (const r of runs) removeNode(r);
  target.appendChild(
    createTextRun(doc, text, {
      rPrTemplate,
      sizeHalfPoints: opts.sizeHalfPoints,
      bold: opts.bold,
      fontName: opts.fontName
    })
  );
}

/**
 * Replaces ALL runs (including tab-only runs) in a paragraph and strips dot-leader tabs
 * so updated date/signature lines render on a single crisp line without ghost dots.
 */
export function replaceParagraphText(
  doc: XNode,
  p: XNode,
  text: string,
  opts: { sizeHalfPoints?: number; bold?: boolean; fontName?: string } = {}
): void {
  const allRuns = directChildrenW(p, 'r');
  const textRun = allRuns.find((r) => descendantsW(r, 't').length > 0) ?? allRuns[0];
  const rPrTemplate = textRun ? (directChildrenW(textRun, 'rPr')[0] ?? null) : null;

  for (const r of allRuns) removeNode(r);
  for (const sdt of directChildrenW(p, 'sdt')) removeNode(sdt);

  const pPr = directChildrenW(p, 'pPr')[0];
  if (pPr) {
    for (const tabs of directChildrenW(pPr, 'tabs')) removeNode(tabs);
  }

  p.appendChild(
    createTextRun(doc, text, {
      rPrTemplate,
      sizeHalfPoints: opts.sizeHalfPoints,
      bold: opts.bold,
      fontName: opts.fontName
    })
  );
}

export function setTableCellMargins(
  doc: XNode,
  tbl: XNode,
  margins: { top: number; bottom: number; start: number; end: number }
): void {
  let tblPr = directChildrenW(tbl, 'tblPr')[0];
  if (!tblPr) {
    tblPr = doc.createElementNS(NS.w, 'w:tblPr');
    tbl.insertBefore(tblPr, tbl.firstChild);
  }
  for (const existing of directChildrenW(tblPr, 'tblCellMar')) removeNode(existing);

  const tblCellMar = doc.createElementNS(NS.w, 'w:tblCellMar');
  const entries: Array<[string, number]> = [
    ['w:top', margins.top],
    ['w:start', margins.start],
    ['w:bottom', margins.bottom],
    ['w:end', margins.end]
  ];
  for (const [tag, val] of entries) {
    const el = doc.createElementNS(NS.w, tag);
    el.setAttributeNS(NS.w, 'w:w', String(val));
    el.setAttributeNS(NS.w, 'w:type', 'dxa');
    tblCellMar.appendChild(el);
  }
  tblPr.appendChild(tblCellMar);
}

export function setTableCellVAlign(
  doc: XNode,
  tc: XNode,
  align: 'top' | 'center' | 'bottom'
): void {
  let tcPr = directChildrenW(tc, 'tcPr')[0];
  if (!tcPr) {
    tcPr = doc.createElementNS(NS.w, 'w:tcPr');
    tc.insertBefore(tcPr, tc.firstChild);
  }
  for (const existing of directChildrenW(tcPr, 'vAlign')) removeNode(existing);
  const vAlign = doc.createElementNS(NS.w, 'w:vAlign');
  vAlign.setAttributeNS(NS.w, 'w:val', align);
  tcPr.appendChild(vAlign);
}

/** Writes text into a table cell's first paragraph with optional alignment & typography. */
export function setCellText(
  doc: XNode,
  tc: XNode,
  text: string,
  opts: {
    sizeHalfPoints?: number;
    bold?: boolean;
    fontName?: string;
    jc?: 'left' | 'center' | 'right';
    vAlign?: 'top' | 'center' | 'bottom';
  } = {}
): void {
  if (opts.vAlign) {
    setTableCellVAlign(doc, tc, opts.vAlign);
  }
  const ps = directChildrenW(tc, 'p');
  let p = ps[0];
  if (!p) {
    p = doc.createElementNS(NS.w, 'w:p');
    tc.appendChild(p);
  }
  for (const r of directChildrenW(p, 'r')) removeNode(r);
  for (const sdt of directChildrenW(p, 'sdt')) removeNode(sdt);
  for (let i = 1; i < ps.length; i++) removeNode(ps[i]);

  let pPr = directChildrenW(p, 'pPr')[0];
  if (!pPr) {
    pPr = doc.createElementNS(NS.w, 'w:pPr');
    p.insertBefore(pPr, p.firstChild);
  }
  if (opts.jc) {
    for (const jc of directChildrenW(pPr, 'jc')) removeNode(jc);
    const jcEl = doc.createElementNS(NS.w, 'w:jc');
    jcEl.setAttributeNS(NS.w, 'w:val', opts.jc === 'left' ? 'start' : opts.jc);
    pPr.appendChild(jcEl);
  }

  p.appendChild(
    createTextRun(doc, text, {
      sizeHalfPoints: opts.sizeHalfPoints ?? 20,
      bold: opts.bold,
      fontName: opts.fontName
    })
  );
}

export function updateCityYearParagraph(
  doc: XNode,
  p: XNode,
  city: string | null | undefined,
  year: string
): void {
  const cleanCity = (city ?? '').trim() || '....................';
  replaceParagraphText(doc, p, `${cleanCity}, .................... ${year}`, {
    sizeHalfPoints: 22
  });
}

export function setParagraphCompactSpacing(
  doc: XNode,
  p: XNode | undefined,
  opts: {
    before?: number;
    after?: number;
    line?: number;
    lineRule?: 'exact' | 'auto' | 'atLeast';
    keepNext?: boolean;
  } = {}
): void {
  if (!p) return;
  let pPr = directChildrenW(p, 'pPr')[0];
  if (!pPr) {
    pPr = doc.createElementNS(NS.w, 'w:pPr');
    p.insertBefore(pPr, p.firstChild);
  }
  for (const sp of directChildrenW(pPr, 'spacing')) removeNode(sp);
  const sp = doc.createElementNS(NS.w, 'w:spacing');
  if (opts.before !== undefined) sp.setAttributeNS(NS.w, 'w:before', String(opts.before));
  if (opts.after !== undefined) sp.setAttributeNS(NS.w, 'w:after', String(opts.after));
  if (opts.line !== undefined) sp.setAttributeNS(NS.w, 'w:line', String(opts.line));
  if (opts.lineRule) sp.setAttributeNS(NS.w, 'w:lineRule', opts.lineRule);
  pPr.appendChild(sp);

  if (opts.keepNext && directChildrenW(pPr, 'keepNext').length === 0) {
    pPr.appendChild(doc.createElementNS(NS.w, 'w:keepNext'));
  }
}

export function setSectionMargins(
  doc: XNode,
  nodeWithSectPr: XNode | undefined,
  margins: {
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    header?: number;
    footer?: number;
  }
): void {
  if (!nodeWithSectPr) return;
  const sectPr =
    nodeWithSectPr.namespaceURI === NS.w && nodeWithSectPr.localName === 'sectPr'
      ? nodeWithSectPr
      : descendantsW(nodeWithSectPr, 'sectPr')[0];
  if (!sectPr) return;

  let pgMar = directChildrenW(sectPr, 'pgMar')[0];
  if (!pgMar) {
    pgMar = doc.createElementNS(NS.w, 'w:pgMar');
    sectPr.appendChild(pgMar);
  }
  if (margins.top !== undefined) pgMar.setAttributeNS(NS.w, 'w:top', String(margins.top));
  if (margins.bottom !== undefined) pgMar.setAttributeNS(NS.w, 'w:bottom', String(margins.bottom));
  if (margins.left !== undefined) pgMar.setAttributeNS(NS.w, 'w:left', String(margins.left));
  if (margins.right !== undefined) pgMar.setAttributeNS(NS.w, 'w:right', String(margins.right));
  if (margins.header !== undefined) pgMar.setAttributeNS(NS.w, 'w:header', String(margins.header));
  if (margins.footer !== undefined) pgMar.setAttributeNS(NS.w, 'w:footer', String(margins.footer));
}

/**
 * Unwraps `<w:sdt>` controls inside a signature paragraph (including `<w:sectPr>` boundary
 * paragraphs) and writes a plain bold run so LibreOffice/Word keep the name with its section.
 */
export function setSignatureInstructorParagraph(
  doc: XNode,
  p: XNode | undefined,
  instructorName: string | null | undefined
): void {
  if (!p) return;
  for (const sdt of directChildrenW(p, 'sdt')) removeNode(sdt);
  for (const r of directChildrenW(p, 'r')) removeNode(r);
  const pPr = directChildrenW(p, 'pPr')[0];
  if (pPr) {
    for (const tabs of directChildrenW(pPr, 'tabs')) removeNode(tabs);
  }
  p.appendChild(
    createTextRun(doc, cleanVal(instructorName, '........................................'), {
      bold: true,
      fontName: 'Bookman Old Style',
      sizeHalfPoints: 22
    })
  );
}

/**
 * Normalizes the 4-line Form-4 / Form-5 header block (Nama Murid, IDUKA, Instruktur, Pembimbing)
 * so the 4th line's colon aligns identically at the same tab stop as lines 1-3.
 */
export function updateFourHeaderSdts(
  doc: XNode,
  p: XNode,
  identity: DocxIdentityData
): void {
  // Widen colon tab stop to 2880 dxa (2 in) so all 4 labels align straight vertically
  const pPr = directChildrenW(p, 'pPr')[0];
  if (pPr) {
    const tabs = directChildrenW(pPr, 'tabs')[0];
    if (tabs) {
      for (const tab of directChildrenW(tabs, 'tab')) {
        if (tab.getAttribute('w:val') === 'left' || tab.getAttributeNS(NS.w, 'val') === 'left') {
          tab.setAttributeNS(NS.w, 'w:pos', '2880');
        }
      }
    }
  }

  // Replace inline spaces before ':' on line 4 ("Nama Guru Mapel PKL : " / "Nama Pembimbing PKL : ") with <w:tab/>
  for (const r of directChildrenW(p, 'r')) {
    for (const t of directChildrenW(r, 't')) {
      const txt: string = t.textContent || '';
      if (/^Nama\s+(Guru\s+Mapel|Pembimbing)\s+PKL\s*:/i.test(txt)) {
        const labelOnly = txt.replace(/\s*:\s*$/, '');
        t.textContent = labelOnly;
        t.setAttribute('xml:space', 'preserve');
        const tabEl = doc.createElementNS(NS.w, 'w:tab');
        const colonT = doc.createElementNS(NS.w, 'w:t');
        colonT.setAttribute('xml:space', 'preserve');
        colonT.appendChild(doc.createTextNode(': '));
        r.appendChild(tabEl);
        r.appendChild(colonT);
      }
    }
  }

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
