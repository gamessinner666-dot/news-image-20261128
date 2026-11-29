import fs from 'node:fs';
import path from 'node:path';

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_BYTES = 1_048_576;

function validatePng(buf: Buffer): { width: number; height: number } {
  if (buf.length < 33 || buf.length > MAX_BYTES) {
    throw new Error(`Invalid PNG byte length: ${buf.length}`);
  }
  if (!buf.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error('Missing PNG signature');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let sawIhdr = false;
  let sawIdat = false;
  let sawIend = false;

  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const crcEnd = dataEnd + 4;

    if (crcEnd > buf.length) {
      throw new Error(`Truncated PNG chunk ${type}`);
    }

    if (type === 'IHDR') {
      if (length !== 13) throw new Error(`Invalid IHDR length: ${length}`);
      width = buf.readUInt32BE(dataStart);
      height = buf.readUInt32BE(dataStart + 4);
      sawIhdr = true;
    } else if (type === 'IDAT') {
      sawIdat = true;
    } else if (type === 'IEND') {
      if (length !== 0) throw new Error(`Invalid IEND length: ${length}`);
      sawIend = true;
    }

    offset = crcEnd;
    if (sawIend) break;
  }

  if (!sawIhdr || !sawIdat || !sawIend || offset !== buf.length) {
    throw new Error('Malformed PNG chunk structure');
  }
  if (width !== 1024 || height !== 1024) {
    throw new Error(`Expected 1024x1024 PNG, got ${width}x${height}`);
  }

  return { width, height };
}

function main(): void {
  const srcPath = path.join(import.meta.dirname, 'entry.png');
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  const outPath = path.join(outDir, 'entry.png');

  const data = fs.readFileSync(srcPath);
  const dims = validatePng(data);

  fs.mkdirSync(outDir, { recursive: true });
  const tmpPath = `${outPath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, data, { mode: 0o644 });
  fs.chmodSync(tmpPath, 0o644);
  fs.renameSync(tmpPath, outPath);

  console.log(`Wrote ${outPath} (${dims.width}x${dims.height}, ${data.length} bytes)`);
}

main();
