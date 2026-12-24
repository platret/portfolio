// Reads the pixel size of a picture from the file itself. For scripts/check-content.ts and scripts/press.ts.

import { readFileSync } from 'node:fs'

export type Size = { width: number; height: number }

/** Pixel size from a PNG IHDR chunk or a JPEG SOF segment. Null for anything else. */
export function imageSize(file: string): Size | null {
  const data = readFileSync(file)
  if (data.length > 24 && data.readUInt32BE(0) === 0x89504e47) {
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
  }
  if (data.length > 4 && data[0] === 0xff && data[1] === 0xd8) {
    let at = 2
    while (at + 9 < data.length) {
      if (data[at] !== 0xff) {
        at++
        continue
      }
      const marker = data[at + 1]
      // Start-of-frame markers carry the size. 0xC4, 0xC8 and 0xCC are other segments.
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: data.readUInt16BE(at + 7), height: data.readUInt16BE(at + 5) }
      }
      // Markers without a length field.
      if (marker === 0xff || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
        at += marker === 0xff ? 1 : 2
        continue
      }
      at += 2 + data.readUInt16BE(at + 2)
    }
  }
  return null
}
