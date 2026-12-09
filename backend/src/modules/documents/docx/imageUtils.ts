import { escapeXml, NS, parseXml, XNode } from './xmlHelpers';

export interface ImageInfo {
  width: number;
  height: number;
  ext: 'png' | 'jpeg';
}

/** Reads pixel dimensions from PNG/JPEG headers (no external dependency). */
export function readImageInfo(buffer: Buffer, mimeType: string): ImageInfo | null {
  try {
    if (mimeType === 'image/png' && buffer.length > 24) {
      return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), ext: 'png' };
    }
    if (mimeType === 'image/jpeg') {
      let offset = 2;
      while (offset < buffer.length - 9) {
        if (buffer[offset] !== 0xff) {
          offset++;
          continue;
        }
        const marker = buffer[offset + 1];
        const size = buffer.readUInt16BE(offset + 2);
        // SOF0..SOF15 except DHT(C4), JPG(C8), DAC(CC)
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return {
            height: buffer.readUInt16BE(offset + 5),
            width: buffer.readUInt16BE(offset + 7),
            ext: 'jpeg'
          };
        }
        offset += 2 + size;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** Scales an image to fit a max width/height box in EMU (1 cm = 360000 EMU, 1 pt = 12700 EMU). */
export function fitImageEmu(info: ImageInfo, maxWidthEmu: number, maxHeightEmu: number) {
  const ratio = info.width > 0 && info.height > 0 ? info.height / info.width : 0.75;
  let cx = maxWidthEmu;
  let cy = Math.round(cx * ratio);
  if (cy > maxHeightEmu) {
    cy = maxHeightEmu;
    cx = Math.round(cy / ratio);
  }
  return { cx: Math.max(cx, 180000), cy: Math.max(cy, 180000) };
}

/** Builds a clean WordprocessingDrawing inline picture node for embedding into paragraphs/textboxes. */
export function buildInlineDrawingNode(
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
