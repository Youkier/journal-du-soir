// Génère les icônes PNG de la page (sans dépendance) : un croissant de lune clair sur fond sombre.
// Usage : node tools/icones.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const FOND = [0x15, 0x1a, 0x18];
const LUNE = [0xa8, 0xc9, 0xb0];

function crc32(buf) {
  let c; const table = [];
  for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function bloc(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** Couverture (0 à 1) d'un pixel par le croissant, avec suréchantillonnage. */
function couverture(x, y, n, echelle) {
  let dedans = 0; const s = 4;
  for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) {
    const px = (x + (i + 0.5) / s) / n - 0.5; const py = (y + (j + 0.5) / s) / n - 0.5;
    const r = 0.3 * echelle;
    const d1 = Math.hypot(px, py);
    const d2 = Math.hypot(px - 0.14 * echelle, py + 0.1 * echelle);
    if (d1 < r && d2 > r * 0.86) dedans++;
  }
  return dedans / (s * s);
}

function png(n, echelle) {
  const lignes = [];
  for (let y = 0; y < n; y++) {
    const l = Buffer.alloc(1 + n * 3);
    for (let x = 0; x < n; x++) {
      const a = couverture(x, y, n, echelle);
      for (let k = 0; k < 3; k++) l[1 + x * 3 + k] = Math.round(FOND[k] * (1 - a) + LUNE[k] * a);
    }
    lignes.push(l);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', ihdr), bloc('IDAT', deflateSync(Buffer.concat(lignes), { level: 9 })), bloc('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('site/icons', { recursive: true });
writeFileSync('site/icons/icone-192.png', png(192, 1));
writeFileSync('site/icons/icone-512.png', png(512, 1));
writeFileSync('site/icons/icone-512-maskable.png', png(512, 0.75));
writeFileSync('site/icons/icone.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#151A18"/><mask id="m"><rect width="100" height="100" fill="#fff"/><circle cx="64" cy="40" r="25.8" fill="#000"/></mask><circle cx="50" cy="50" r="30" fill="#A8C9B0" mask="url(#m)"/></svg>\n`);
console.log('icônes écrites dans site/icons');
