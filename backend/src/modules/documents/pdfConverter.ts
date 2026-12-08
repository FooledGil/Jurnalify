import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { env } from '../../config/env';

const execFileAsync = promisify(execFile);

export interface PdfFallbackSummary {
  title: string;
  subtitle?: string;
  lines: string[];
}

/**
 * Converts a generated DOCX buffer into PDF using LibreOffice headless (`soffice`),
 * preserving exact school layout, tables, fonts, borders, and embedded photos.
 */
export async function convertDocxBufferToPdf(
  docxBuffer: Buffer,
  fallbackSummary?: PdfFallbackSummary
): Promise<Buffer> {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'pkl-pdf-'));
  const loProfileDir = path.join(tmpDir, 'lo-profile');
  const inputDocxPath = path.join(tmpDir, 'document.docx');
  const outputPdfPath = path.join(tmpDir, 'document.pdf');

  try {
    await fs.promises.mkdir(loProfileDir, { recursive: true });
    await fs.promises.writeFile(inputDocxPath, docxBuffer);

    await execFileAsync(
      env.LIBREOFFICE_BIN,
      [
        '--headless',
        '--nologo',
        '--nofirststartwizard',
        '--norestore',
        `-env:UserInstallation=file://${loProfileDir}`,
        '--convert-to',
        'pdf',
        '--outdir',
        tmpDir,
        inputDocxPath
      ],
      {
        timeout: 45000,
        maxBuffer: 10 * 1024 * 1024
      }
    );

    if (fs.existsSync(outputPdfPath)) {
      const pdfBytes = await fs.promises.readFile(outputPdfPath);
      if (pdfBytes.length > 100 && pdfBytes.subarray(0, 4).toString('ascii') === '%PDF') {
        return pdfBytes;
      }
    }
    throw new Error('LibreOffice tidak menghasilkan file PDF yang valid');
  } catch (err) {
    // Only use pdf-lib emergency fallback if soffice binary itself is unavailable (ENOENT)
    const isBinaryMissing =
      err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'ENOENT';
    if (isBinaryMissing && fallbackSummary) {
      return renderFallbackPdf(fallbackSummary);
    }
    throw err;
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function renderFallbackPdf(summary: PdfFallbackSummary): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let page = pdfDoc.addPage([595.28, 841.89]); // A4
  let y = 790;
  const margin = 50;

  page.drawText(summary.title, { x: margin, y, size: 14, font: boldFont, color: rgb(0.1, 0.1, 0.2) });
  y -= 20;
  if (summary.subtitle) {
    page.drawText(summary.subtitle, { x: margin, y, size: 10, font, color: rgb(0.3, 0.3, 0.4) });
    y -= 20;
  }

  for (const rawLine of summary.lines) {
    const line = rawLine.slice(0, 95);
    if (y < 60) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = 790;
    }
    page.drawText(line, { x: margin, y, size: 10, font, color: rgb(0.1, 0.1, 0.1) });
    y -= 16;
  }

  return Buffer.from(await pdfDoc.save());
}
