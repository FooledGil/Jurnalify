import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { DocumentType } from '@prisma/client';
import { env, resolveBackendPath } from '../../../config/env';
import { fitImageEmu, readImageInfo } from './imageUtils';
import { buildForm1Nodes } from './sections/form1Identity';
import { fillForm2Section } from './sections/form2Attendance';
import { fillForm3Section } from './sections/form3Recap';
import { buildForm4Nodes } from './sections/form4Journal';
import { buildForm5Nodes } from './sections/form5ActivityNote';
import type { BuildDocxPayload, EmbeddedDocxPhoto } from './types';
import {
  descendantsNS,
  descendantsW,
  directChildrenW,
  elementChildren,
  escapeXml,
  NS,
  parseXml,
  removeNode,
  serializeXml,
  setParagraphCompactSpacing,
  setSectionMargins,
  XNode
} from './xmlHelpers';

export * from './types';

function normalizeCoverNode(doc: XNode, coverP: XNode | undefined): void {
  if (!coverP) return;
  setParagraphCompactSpacing(doc, coverP, {
    before: 0,
    after: 0,
    line: 20,
    lineRule: 'exact'
  });

  const anchor = descendantsNS(coverP, NS.wp, 'anchor')[0];
  if (anchor) {
    anchor.setAttribute('behindDoc', '1');
    const posH = descendantsNS(anchor, NS.wp, 'positionH')[0];
    if (posH) {
      const offH = descendantsNS(posH, NS.wp, 'posOffset')[0];
      if (offH) offH.textContent = '0';
    }
    const posV = descendantsNS(anchor, NS.wp, 'positionV')[0];
    if (posV) {
      const offV = descendantsNS(posV, NS.wp, 'posOffset')[0];
      if (offV) offV.textContent = '0';
    }
    const wpExt = descendantsNS(anchor, NS.wp, 'extent')[0];
    if (wpExt) {
      wpExt.setAttribute('cx', '7772400');
      wpExt.setAttribute('cy', '10050000');
    }
    for (const aExt of descendantsNS(anchor, NS.a, 'ext')) {
      aExt.setAttribute('cx', '7772400');
      aExt.setAttribute('cy', '10050000');
    }
  }

  const sectPr = descendantsW(coverP, 'sectPr')[0];
  if (sectPr) {
    for (const fr of directChildrenW(sectPr, 'footerReference')) {
      removeNode(fr);
    }
  }
  setSectionMargins(doc, coverP, {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    header: 0,
    footer: 0
  });
}

/**
 * Ensures the final section's <w:sectPr> lives directly at the end of <w:body>
 * per ECMA-376 WordprocessingML requirements.
 */
function finalizeBodySections(
  body: XNode,
  nodes: XNode[],
  fallbackSectPr: XNode | null
): void {
  for (const ch of elementChildren(body)) removeNode(ch);
  for (const node of nodes) body.appendChild(node);

  const lastNode = nodes[nodes.length - 1];
  if (lastNode && lastNode.namespaceURI === NS.w && lastNode.localName === 'sectPr') {
    return;
  }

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

  const doc = parseXml(await zip.file('word/document.xml')!.async('string'));
  const relsDoc = parseXml(await zip.file('word/_rels/document.xml.rels')!.async('string'));
  const relsRoot = relsDoc.documentElement;

  let maxRId = 100;
  for (const rel of elementChildren(relsRoot)) {
    const num = Number((rel.getAttribute('Id') || '').replace(/^rId/, ''));
    if (!Number.isNaN(num) && num >= maxRId) maxRId = num + 1;
  }
  let imageCounter = 1;
  let docPrCounter = 500;

  const addImageToPackage = (
    buffer: Buffer,
    mimeType: string,
    fileName: string
  ): EmbeddedDocxPhoto | null => {
    const info = readImageInfo(buffer, mimeType);
    if (!info) return null;
    // Fit cleanly inside Form-5 Section C width (~14.5 cm total, ~6.4 cm per side-by-side slot)
    const { cx, cy } = fitImageEmu(info, 2250000, 1020000);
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

  const outputNodes: XNode[] = [];

  if (payload.type === DocumentType.IDENTITY || payload.type === DocumentType.COMPLETE_BUNDLE) {
    const coverNodes = sliceClone(0, 0);
    normalizeCoverNode(doc, coverNodes[0]);
    const form1Nodes = sliceClone(1, 37);
    const builtForm1Nodes = buildForm1Nodes(doc, form1Nodes, payload);
    outputNodes.push(...coverNodes, ...builtForm1Nodes);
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
    outputNodes.push(
      ...buildForm4Nodes(doc, sliceClone, payload.identity, payload.journalRows ?? [], payload.yearLabel)
    );
  }

  if (payload.type === DocumentType.ACTIVITY_NOTE || payload.type === DocumentType.COMPLETE_BUNDLE) {
    outputNodes.push(
      ...buildForm5Nodes(
        doc,
        sliceClone,
        templateFinalSectPr,
        payload.identity,
        payload.activityNotes ?? [],
        payload.yearLabel,
        addImageToPackage
      )
    );
  }

  finalizeBodySections(body, outputNodes, templateFinalSectPr);

  zip.file('word/document.xml', serializeXml(doc));
  zip.file('word/_rels/document.xml.rels', serializeXml(relsDoc));

  if (zip.file('docProps/core.xml')) {
    let core = await zip.file('docProps/core.xml')!.async('string');
    core = core
      .replace(
        /<dc:title>[\s\S]*?<\/dc:title>/g,
        `<dc:title>${escapeXml(`Jurnal PKL - ${payload.identity.fullName}`)}</dc:title>`
      )
      .replace(/<dc:creator>[\s\S]*?<\/dc:creator>/g, '<dc:creator>Jurnal PKL Smart</dc:creator>');
    zip.file('docProps/core.xml', core);
  }

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
