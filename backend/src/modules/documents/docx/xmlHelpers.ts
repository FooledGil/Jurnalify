import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

export const NS = {
  w: 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  wp: 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  pic: 'http://schemas.openxmlformats.org/drawingml/2006/picture',
  wps: 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape',
  w14: 'http://schemas.microsoft.com/office/word/2010/wordml',
  wp14: 'http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing',
  v: 'urn:schemas-microsoft-com:vml'
} as const;

// xmldom exposes DOM-like types; we keep them loosely typed via these aliases.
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

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Creates a w:r run with optional rPr clone and text supporting multi-line (w:br). */
export function createTextRun(
  doc: XNode,
  text: string,
  opts: { rPrTemplate?: XNode | null; sizeHalfPoints?: number; bold?: boolean } = {}
): XNode {
  const r = doc.createElementNS(NS.w, 'w:r');
  let rPr: XNode;
  if (opts.rPrTemplate) {
    rPr = opts.rPrTemplate.cloneNode(true);
    // Strip placeholder grey color / italic so filled values look like normal text
    for (const c of elementChildren(rPr)) {
      if (c.localName === 'color' || c.localName === 'i' || c.localName === 'iCs') rPr.removeChild(c);
    }
  } else {
    rPr = doc.createElementNS(NS.w, 'w:rPr');
  }
  if (opts.bold) rPr.appendChild(doc.createElementNS(NS.w, 'w:b'));
  if (opts.sizeHalfPoints) {
    for (const c of elementChildren(rPr)) {
      if (c.localName === 'sz' || c.localName === 'szCs') rPr.removeChild(c);
    }
    const sz = doc.createElementNS(NS.w, 'w:sz');
    sz.setAttributeNS(NS.w, 'w:val', String(opts.sizeHalfPoints));
    rPr.appendChild(sz);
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

/** Sets the visible text of a content control (w:sdt) and removes placeholder state. */
export function setSdtText(doc: XNode, sdt: XNode, text: string): void {
  const sdtPr = directChildrenW(sdt, 'sdtPr')[0];
  if (sdtPr) {
    for (const c of directChildrenW(sdtPr, 'showingPlcHdr')) sdtPr.removeChild(c);
  }
  const content = directChildrenW(sdt, 'sdtContent')[0];
  if (!content) return;
  const runs = descendantsW(content, 'r');
  const rPrTemplate = runs.length > 0 ? directChildrenW(runs[runs.length - 1], 'rPr')[0] ?? null : null;
  // If sdtContent wraps paragraphs (block-level), write into first paragraph
  const paragraphs = directChildrenW(content, 'p');
  const target = paragraphs.length > 0 ? paragraphs[0] : content;
  for (const r of runs) removeNode(r);
  target.appendChild(createTextRun(doc, text, { rPrTemplate }));
}

/** Replaces all run text in a paragraph with the given text (keeps first run formatting). */
export function replaceParagraphText(doc: XNode, p: XNode, text: string): void {
  const runs = directChildrenW(p, 'r').filter((r) => descendantsW(r, 't').length > 0);
  const rPrTemplate = runs.length > 0 ? directChildrenW(runs[0], 'rPr')[0] ?? null : null;
  for (const r of runs) removeNode(r);
  for (const sdt of directChildrenW(p, 'sdt')) removeNode(sdt);
  p.appendChild(createTextRun(doc, text, { rPrTemplate }));
}

/** Writes text into a table cell's first paragraph. */
export function setCellText(
  doc: XNode,
  tc: XNode,
  text: string,
  opts: { sizeHalfPoints?: number; bold?: boolean } = {}
): void {
  const ps = directChildrenW(tc, 'p');
  let p = ps[0];
  if (!p) {
    p = doc.createElementNS(NS.w, 'w:p');
    tc.appendChild(p);
  }
  for (const r of directChildrenW(p, 'r')) removeNode(r);
  for (let i = 1; i < ps.length; i++) removeNode(ps[i]);
  p.appendChild(createTextRun(doc, text, { sizeHalfPoints: opts.sizeHalfPoints ?? 20, bold: opts.bold }));
}
