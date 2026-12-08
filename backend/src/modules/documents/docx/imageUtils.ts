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

/** Scales an image to fit a max width/height box in EMU (1 cm = 360000 EMU). */
export function fitImageEmu(info: ImageInfo, maxWidthEmu: number, maxHeightEmu: number) {
  const ratio = info.width > 0 && info.height > 0 ? info.height / info.width : 0.75;
  let cx = maxWidthEmu;
  let cy = Math.round(cx * ratio);
  if (cy > maxHeightEmu) {
    cy = maxHeightEmu;
    cx = Math.round(cy / ratio);
  }
  return { cx, cy };
}
