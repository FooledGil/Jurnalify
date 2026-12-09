import { formatIndonesianDate } from '../../../../utils/dateUtils';
import { setForm5TextboxContent, TextboxLine } from '../textboxHelpers';
import type {
  AddImageToPackageFn,
  DocxActivityNoteData,
  DocxIdentityData,
  EmbeddedDocxPhoto
} from '../types';
import {
  cleanVal,
  descendantsNS,
  descendantsW,
  directChildrenW,
  NS,
  replaceParagraphText,
  setSdtText,
  updateCityYearParagraph,
  updateFourHeaderSdts,
  XNode
} from '../xmlHelpers';

function isShapeParagraph(node: XNode): boolean {
  return (
    descendantsNS(node, NS.wps, 'wsp').length > 0 ||
    descendantsW(node, 'txbxContent').length > 0
  );
}

function findNextShapeAfterHeading(
  sectionNodes: XNode[],
  headingPattern: RegExp,
  fixHeadingText?: string
): XNode | null {
  for (let i = 0; i < sectionNodes.length; i++) {
    const node = sectionNodes[i];
    // Skip any node that already holds a shape (e.g. [111] header/FORM-5 badge)
    if (isShapeParagraph(node)) continue;
    const rawText = (node.textContent || '').trim();
    if (headingPattern.test(rawText)) {
      if (fixHeadingText) {
        replaceParagraphText(node.ownerDocument, node, fixHeadingText, {
          bold: true,
          sizeHalfPoints: 22
        });
      }
      for (let j = i + 1; j < sectionNodes.length; j++) {
        if (isShapeParagraph(sectionNodes[j])) {
          return sectionNodes[j];
        }
      }
    }
  }
  return null;
}

/**
 * Populates a Form-5 (Catatan Kegiatan PKL) page.
 * Strictly maps:
 *  - A. Nama Kegiatan       -> Box A (judul kegiatan)
 *  - B. Agenda Kegiatan     -> Box B (tanggal & jadwal agenda)
 *  - C. Pelaksanaan Kegiatan -> Box C (pelaksanaan, proses kerja, hasil, DAN seluruh foto kegiatan)
 *  - D. Catatan Instruktur  -> Box D (kosong bersih tanpa placeholder "(Jika ada)" jika belum diisi)
 */
export function fillForm5Section(
  doc: XNode,
  sectionNodes: XNode[],
  identity: DocxIdentityData,
  note: DocxActivityNoteData,
  yearLabel: string,
  addImageToPackage: AddImageToPackageFn
): void {
  const headerP = sectionNodes.find((n) => descendantsW(n, 'sdt').length >= 4);
  if (headerP) updateFourHeaderSdts(doc, headerP, identity);

  // Locate each section box explicitly via its heading paragraph so [111] FORM-5 badge is NEVER touched
  const namaBox = findNextShapeAfterHeading(sectionNodes, /^Nama\s+Kegiatan/i);
  const agendaBox = findNextShapeAfterHeading(sectionNodes, /^Agenda\s+Kegiatan/i);
  const pelaksanaanBox = findNextShapeAfterHeading(
    sectionNodes,
    /^Pelak[a]?sanan\s+Kegiatan/i,
    'Pelaksanaan Kegiatan'
  );
  const catatanBox = findNextShapeAfterHeading(sectionNodes, /^Catatan\s+Instruktur/i);

  // Section A: Nama Kegiatan
  if (namaBox) {
    setForm5TextboxContent(doc, namaBox, note.activityName, {
      sizeHalfPoints: 21,
      bold: true,
      centerVertically: true
    });
  }

  // Section B: Agenda Kegiatan
  if (agendaBox) {
    const agendaLines: TextboxLine[] = [
      { label: 'Tanggal', text: formatIndonesianDate(note.date, true) },
      ...(note.agenda || '-')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => ({ text: l }))
    ];
    setForm5TextboxContent(doc, agendaBox, '', {
      sizeHalfPoints: 19,
      lines: agendaLines
    });
  }

  // Section C: Pelaksanaan Kegiatan (Uraian Proses Kerja & Foto Kegiatan)
  if (pelaksanaanBox) {
    const embeddedPhotos: EmbeddedDocxPhoto[] = [];
    for (const photo of note.photos) {
      const added = addImageToPackage(photo.buffer, photo.mimeType, photo.fileName);
      if (added) {
        embeddedPhotos.push(added);
      }
    }

    const boxCLines: TextboxLine[] = [];
    if (note.implementation?.trim()) {
      boxCLines.push({ label: 'Pelaksanaan', text: note.implementation.trim() });
    }
    if (note.workProcess?.trim()) {
      const procLines = note.workProcess
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      if (procLines.length === 1) {
        boxCLines.push({ label: 'Proses Kerja', text: procLines[0] });
      } else if (procLines.length > 1) {
        boxCLines.push({ label: 'Uraian Proses Kerja', text: '' });
        for (const pl of procLines) {
          boxCLines.push({ text: pl });
        }
      }
    }
    if (note.workResult?.trim()) {
      boxCLines.push({ label: 'Hasil Pekerjaan', text: note.workResult.trim() });
    }
    if (embeddedPhotos.length > 0) {
      boxCLines.push({ label: 'Dokumentasi Foto Kegiatan', text: '' });
    }
    if (boxCLines.length === 0) {
      boxCLines.push({ text: '-' });
    }

    setForm5TextboxContent(doc, pelaksanaanBox, '', {
      sizeHalfPoints: 18,
      lines: boxCLines,
      embedPhotos: embeddedPhotos
    });
  }

  // Section D: Catatan Instruktur (clear placeholder "(Jika ada)" completely when empty)
  if (catatanBox) {
    const instrText =
      note.instructorNote && note.instructorNote.trim().length > 0
        ? note.instructorNote.trim()
        : '';
    setForm5TextboxContent(doc, catatanBox, instrText, { sizeHalfPoints: 19 });
  }

  // Signature block: city/year, typo fix "Instruktur Dunia Keraja" -> "Instruktur Dunia Kerja", instructor SDT
  for (let i = 0; i < sectionNodes.length; i++) {
    const n = sectionNodes[i];
    const txt = (n.textContent || '').trim();
    if (/^Purwakarta,/i.test(txt)) {
      if (sectionNodes[i - 1] && !(sectionNodes[i - 1].textContent || '').trim()) {
        replaceParagraphText(doc, sectionNodes[i - 1], '');
      }
      updateCityYearParagraph(doc, n, identity.city, yearLabel);
    } else if (/Instruktur\s+Dunia\s+Keraja/i.test(txt)) {
      replaceParagraphText(doc, n, 'Instruktur Dunia Kerja', {
        sizeHalfPoints: 22
      });
    }
  }

  const lastSdtNode = [...sectionNodes].reverse().find((n) => descendantsW(n, 'sdt').length === 1);
  if (lastSdtNode) {
    const sdt = descendantsW(lastSdtNode, 'sdt')[0];
    if (sdt) {
      setSdtText(
        doc,
        sdt,
        cleanVal(identity.instructorName, '........................................'),
        { bold: true, fontName: 'Bookman Old Style', sizeHalfPoints: 22 }
      );
    }
  }
}

export function buildForm5Nodes(
  doc: XNode,
  sliceClone: (start: number, endInclusive: number) => XNode[],
  templateFinalSectPr: XNode | null,
  identity: DocxIdentityData,
  activityNotes: DocxActivityNoteData[],
  yearLabel: string,
  addImageToPackage: AddImageToPackageFn
): XNode[] {
  const notes: DocxActivityNoteData[] =
    activityNotes.length > 0
      ? activityNotes
      : [
          {
            date: identity.pklStartDate || '2026-12-08',
            activityName: 'Catatan Kegiatan PKL',
            agenda: '-',
            implementation: '-',
            workProcess: '-',
            workResult: null,
            instructorNote: null,
            photos: []
          }
        ];

  const out: XNode[] = [];
  notes.forEach((note, idx) => {
    if (idx === 0) {
      const page1Nodes = sliceClone(109, 130);
      fillForm5Section(doc, page1Nodes, identity, note, yearLabel, addImageToPackage);
      out.push(...page1Nodes);
    } else {
      const contNodes = sliceClone(131, 154);
      if (idx < notes.length - 1 && templateFinalSectPr) {
        const lastCont = contNodes[contNodes.length - 1];
        const pPr = directChildrenW(lastCont, 'pPr')[0] ?? doc.createElementNS(NS.w, 'w:pPr');
        if (!lastCont.firstChild) lastCont.appendChild(pPr);
        pPr.appendChild(templateFinalSectPr.cloneNode(true));
      }
      fillForm5Section(doc, contNodes, identity, note, yearLabel, addImageToPackage);
      out.push(...contNodes);
    }
  });

  return out;
}
