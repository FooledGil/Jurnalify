import { buildInlineDrawingNode } from './imageUtils';
import type { EmbeddedDocxPhoto } from './types';
import {
  createTextRun,
  descendantsNS,
  descendantsW,
  elementChildren,
  NS,
  removeNode,
  XNode
} from './xmlHelpers';

export interface TextboxLine {
  label?: string;
  text: string;
}

export interface TextboxSetOptions {
  sizeHalfPoints?: number;
  bold?: boolean;
  fontName?: string;
  centerVertically?: boolean;
  lines?: TextboxLine[];
  embedPhotos?: EmbeddedDocxPhoto[];
  minBoxHeightEmu?: number;
}

function appendFormattedParagraph(
  doc: XNode,
  container: XNode,
  line: TextboxLine,
  size: number,
  defaultBold: boolean,
  fontName?: string
): void {
  const p = doc.createElementNS(NS.w, 'w:p');
  const pPr = doc.createElementNS(NS.w, 'w:pPr');
  const spacing = doc.createElementNS(NS.w, 'w:spacing');
  spacing.setAttributeNS(NS.w, 'w:before', line.label ? '60' : '25');
  spacing.setAttributeNS(NS.w, 'w:after', '25');
  spacing.setAttributeNS(NS.w, 'w:line', '260');
  spacing.setAttributeNS(NS.w, 'w:lineRule', 'auto');
  pPr.appendChild(spacing);

  const ind = doc.createElementNS(NS.w, 'w:ind');
  ind.setAttributeNS(NS.w, 'w:start', '140');
  ind.setAttributeNS(NS.w, 'w:end', '140');
  pPr.appendChild(ind);
  p.appendChild(pPr);

  if (line.label) {
    p.appendChild(
      createTextRun(doc, `${line.label}: `, {
        sizeHalfPoints: size,
        bold: true,
        fontName
      })
    );
  }

  if (line.text.trim().length > 0) {
    p.appendChild(
      createTextRun(doc, line.text, {
        sizeHalfPoints: size,
        bold: defaultBold,
        fontName
      })
    );
  }
  container.appendChild(p);
}

function appendPhotoGallery(
  doc: XNode,
  container: XNode,
  photos: EmbeddedDocxPhoto[]
): void {
  if (photos.length === 0) return;

  // Arrange up to 2 photos side-by-side per row inside Box C so layout stays balanced
  for (let i = 0; i < photos.length; i += 2) {
    const rowPhotos = photos.slice(i, i + 2);
    const picP = doc.createElementNS(NS.w, 'w:p');
    const pPr = doc.createElementNS(NS.w, 'w:pPr');
    const jc = doc.createElementNS(NS.w, 'w:jc');
    jc.setAttributeNS(NS.w, 'w:val', 'center');
    pPr.appendChild(jc);
    const spacing = doc.createElementNS(NS.w, 'w:spacing');
    spacing.setAttributeNS(NS.w, 'w:before', '90');
    spacing.setAttributeNS(NS.w, 'w:after', '50');
    pPr.appendChild(spacing);
    picP.appendChild(pPr);

    rowPhotos.forEach((photo, idx) => {
      if (idx > 0) {
        const spacerR = createTextRun(doc, '   ', { sizeHalfPoints: 16 });
        picP.appendChild(spacerR);
      }
      const r = doc.createElementNS(NS.w, 'w:r');
      r.appendChild(
        doc.importNode(
          buildInlineDrawingNode(photo.rId, photo.docPrId, photo.name, photo.cx, photo.cy),
          true
        )
      );
      picP.appendChild(r);
    });

    container.appendChild(picP);
  }
}

function adjustShapeExtentHeight(boxParagraph: XNode, targetCyEmu: number): void {
  // Update anchor & shape extents if content/photos require more height than the default template box
  for (const anchor of descendantsNS(boxParagraph, NS.wp, 'anchor')) {
    const ext = descendantsNS(anchor, NS.wp, 'extent')[0];
    if (ext) {
      const curr = Number(ext.getAttribute('cy') || 0);
      if (targetCyEmu > curr) ext.setAttribute('cy', String(targetCyEmu));
    }
  }
  for (const xfrm of descendantsNS(boxParagraph, NS.a, 'xfrm')) {
    const ext = descendantsNS(xfrm, NS.a, 'ext')[0];
    if (ext) {
      const curr = Number(ext.getAttribute('cy') || 0);
      if (targetCyEmu > curr) ext.setAttribute('cy', String(targetCyEmu));
    }
  }
  // Sync VML fallback rect height in points (1 pt = 12700 EMU)
  const targetPt = (targetCyEmu / 12700).toFixed(1);
  for (const vRect of descendantsNS(boxParagraph, NS.v, 'rect')) {
    const style = vRect.getAttribute('style') || '';
    const match = /height:([\d.]+)pt/.exec(style);
    const currPt = match ? Number(match[1]) : 0;
    if (Number(targetPt) > currPt && match) {
      vRect.setAttribute('style', style.replace(/height:[\d.]+pt/, `height:${targetPt}pt`));
    }
  }
}

function configureBodyPr(wsp: XNode, centerVertically: boolean): void {
  const bodyPr = descendantsNS(wsp, NS.wps, 'bodyPr')[0] ?? null;
  if (!bodyPr) return;
  bodyPr.setAttribute('lIns', '91440');
  bodyPr.setAttribute('tIns', '68580');
  bodyPr.setAttribute('rIns', '91440');
  bodyPr.setAttribute('bIns', '68580');
  bodyPr.setAttribute('anchor', centerVertically ? 'ctr' : 't');

  for (const child of elementChildren(bodyPr)) {
    if (child.localName === 'noAutofit') bodyPr.removeChild(child);
  }
  if (descendantsNS(bodyPr, NS.a, 'spAutoFit').length === 0) {
    bodyPr.appendChild(bodyPr.ownerDocument.createElementNS(NS.a, 'a:spAutoFit'));
  }
}

/**
 * Sets paragraphs and optional embedded activity photos cleanly inside a Form-5 bordered box.
 * Supports both existing <wps:txbx>/<v:textbox> containers and bare <wps:wsp> shapes (Box A).
 */
export function setForm5TextboxContent(
  doc: XNode,
  boxParagraph: XNode,
  plainText: string,
  options: TextboxSetOptions = {}
): void {
  const size = options.sizeHalfPoints ?? 20;
  const bold = Boolean(options.bold);
  const fontName = options.fontName ?? 'Bookman Old Style';
  const lines: TextboxLine[] =
    options.lines && options.lines.length > 0
      ? options.lines
      : (plainText || '').split('\n').map((t) => ({ text: t }));

  // Configure wps:bodyPr padding & auto-fit cleanly
  for (const wsp of descendantsNS(boxParagraph, NS.wps, 'wsp')) {
    configureBodyPr(wsp, Boolean(options.centerVertically));
  }

  // Estimate required box height when photos or longer narratives exist
  if (options.minBoxHeightEmu) {
    adjustShapeExtentHeight(boxParagraph, options.minBoxHeightEmu);
  }
  if (options.embedPhotos && options.embedPhotos.length > 0) {
    const estimatedTextPt = Math.max(40, lines.length * 18);
    const photoRows = Math.ceil(options.embedPhotos.length / 2);
    const maxRowHeightEmu = photoRows * 1050000;
    const totalNeededEmu = Math.round(estimatedTextPt * 12700 + maxRowHeightEmu + 180000);
    adjustShapeExtentHeight(boxParagraph, Math.min(totalNeededEmu, 3200000));
  }

  const contents = descendantsW(boxParagraph, 'txbxContent');
  if (contents.length > 0) {
    for (let cIdx = 0; cIdx < contents.length; cIdx++) {
      const content = contents[cIdx];
      for (const ch of elementChildren(content)) removeNode(ch);

      for (const line of lines.length > 0 ? lines : [{ text: '' }]) {
        appendFormattedParagraph(doc, content, line, size, bold, fontName);
      }

      if (cIdx === 0 && options.embedPhotos && options.embedPhotos.length > 0) {
        appendPhotoGallery(doc, content, options.embedPhotos);
      }
    }
    return;
  }

  // Bare <wps:wsp> without <wps:txbx> yet (Box A: Nama Kegiatan [115] / [138])
  const wsps = descendantsNS(boxParagraph, NS.wps, 'wsp');
  if (wsps.length > 0) {
    const wsp = wsps[0];
    const bodyPr = descendantsNS(wsp, NS.wps, 'bodyPr')[0] ?? null;
    const txbx = doc.createElementNS(NS.wps, 'wps:txbx');
    const txbxContent = doc.createElementNS(NS.w, 'w:txbxContent');

    for (const line of lines.length > 0 ? lines : [{ text: '' }]) {
      appendFormattedParagraph(doc, txbxContent, line, size, bold, fontName);
    }
    if (options.embedPhotos && options.embedPhotos.length > 0) {
      appendPhotoGallery(doc, txbxContent, options.embedPhotos);
    }

    txbx.appendChild(txbxContent);
    if (bodyPr) {
      wsp.insertBefore(txbx, bodyPr);
    } else {
      wsp.appendChild(txbx);
    }

    // Clear empty VML Fallback so LibreOffice uses the crisp <wps:txbx> content
    for (const ac of descendantsNS(boxParagraph, NS.mc, 'AlternateContent')) {
      for (const fb of elementChildren(ac).filter((n) => n.localName === 'Fallback')) {
        for (const ch of elementChildren(fb)) removeNode(ch);
      }
    }
  }
}
