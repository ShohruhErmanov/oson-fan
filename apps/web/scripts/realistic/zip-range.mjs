// Extract selected entries from a remote ZIP using HTTP Range requests (no full download).
// usage: node zip-range.mjs <url> <outDir> <comma-separated base names without .obj>   (LIST=1 prints matches only)
import { inflateRawSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [url, outDir, idList] = process.argv.slice(2);
const wanted = new Set(idList.split(',').map((s) => s.trim()).filter(Boolean));
const base = (name) => name.split(/[\\/]/).pop();

const range = async (start, end) => {
  const r = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
  if (r.status !== 206) throw new Error(`range not honoured: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
};

const head = await fetch(url, { method: 'HEAD' });
const size = Number(head.headers.get('content-length'));
const tail = await range(Math.max(0, size - 65558), size - 1);
const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
if (eocd < 0) throw new Error('EOCD not found');
const cdSize = tail.readUInt32LE(eocd + 12);
const cdOff = tail.readUInt32LE(eocd + 16);
const cd = await range(cdOff, cdOff + cdSize - 1);

const entries = [];
for (let p = 0; p < cd.length && cd.readUInt32LE(p) === 0x02014b50; ) {
  const method = cd.readUInt16LE(p + 10);
  const csize = cd.readUInt32LE(p + 20);
  const nlen = cd.readUInt16LE(p + 28);
  const xlen = cd.readUInt16LE(p + 30);
  const clen = cd.readUInt16LE(p + 32);
  const off = cd.readUInt32LE(p + 42);
  const name = cd.subarray(p + 46, p + 46 + nlen).toString('utf8');
  if (wanted.has(base(name).replace(/\.obj$/i, ''))) entries.push({ name, method, csize, off });
  p += 46 + nlen + xlen + clen;
}

if (process.env.LIST) {
  for (const e of entries) console.log(base(e.name), e.csize);
  console.log(`${entries.length} of ${wanted.size} requested names found`);
  process.exit(0);
}

mkdirSync(outDir, { recursive: true });
let total = 0;
for (const e of entries) {
  const lh = await range(e.off, e.off + 29);
  const start = e.off + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
  const data = await range(start, start + e.csize - 1);
  writeFileSync(join(outDir, base(e.name)), e.method === 8 ? inflateRawSync(data) : data);
  total += e.csize;
}
console.log(`${entries.length} of ${wanted.size} requested entries, ${(total / 1e6).toFixed(2)} MB downloaded of ${(size / 1e6).toFixed(1)} MB archive`);
