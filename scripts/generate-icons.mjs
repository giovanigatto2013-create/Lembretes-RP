/**
 * Gera os arquivos oficiais de ícone do Lembretes Rápidos para Windows:
 *  - build/icon.ico   (multi-resolução: 16, 24, 32, 48, 64, 128, 256 px)
 *  - build/icon.png   (512x512 RGBA para Electron Builder / Linux / preview)
 *  - build/icon-256.png (256x256 RGBA)
 *  - build/tray.png   (32x32 RGBA sem fundo, alto contraste para bandeja Windows)
 *  - build/tray-16.png (16x16 RGBA)
 *  - public/icon.svg  (cópia para favicon e preview web)
 *
 * Zero dependências externas — usa apenas Node.js nativo (fs, path, zlib).
 * Usa supersampling 4x com geometria SDF exata do megafone azul.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const BUILD_DIR = path.join(ROOT, 'build');
const PUBLIC_DIR = path.join(ROOT, 'public');

fs.mkdirSync(BUILD_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

// --- CRC32 para chunks PNG ---
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowStride = width * 4 + 1;
  const raw = Buffer.alloc(rowStride * height);
  for (let y = 0; y < height; y++) {
    raw[y * rowStride] = 0; // filter None
    rgba.copy(raw, y * rowStride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- SDF helpers em coordenadas 0..256 ---
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const mx = Math.max(qx, 0);
  const my = Math.max(qy, 0);
  return Math.hypot(mx, my) + Math.min(Math.max(qx, qy), 0) - r;
}
function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}
function sdTrapezoid(px, py, x0, x1, y0Top, y0Bot, y1Top, y1Bot) {
  // Cone horizontal de x0 (estreito) até x1 (largo)
  const tx = clamp((px - x0) / (x1 - x0), 0, 1);
  const topY = y0Top + (y1Top - y0Top) * tx;
  const botY = y0Bot + (y1Bot - y0Bot) * tx;
  const dTop = topY - py;
  const dBot = py - botY;
  const dLeft = x0 - px;
  const dRight = px - x1;
  const inside = Math.max(dTop, dBot, dLeft, dRight);
  if (inside <= 0) return inside;
  const ox = Math.max(dLeft, dRight, 0);
  const oy = Math.max(dTop, dBot, 0);
  return Math.hypot(ox, oy);
}
function sdArc(px, py, cx, cy, radius, halfThickness, maxAngle) {
  const dx = px - cx;
  const dy = py - cy;
  const angle = Math.abs(Math.atan2(dy, dx));
  if (angle <= maxAngle) {
    return Math.abs(Math.hypot(dx, dy) - radius) - halfThickness;
  }
  const ex = cx + Math.cos(maxAngle) * radius;
  const ey = cy + Math.sin(maxAngle) * radius;
  const d1 = Math.hypot(px - ex, py - ey) - halfThickness;
  const d2 = Math.hypot(px - ex, py - (2 * cy - ey)) - halfThickness;
  return Math.min(d1, d2);
}

// Rotação em torno do centro do megafone
const COS_R = Math.cos((17 * Math.PI) / 180);
const SIN_R = Math.sin((17 * Math.PI) / 180);

function blend(dst, r, g, b, a) {
  if (a <= 0) return;
  const srcA = a / 255;
  const dstA = dst[3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) {
    dst[0] = dst[1] = dst[2] = dst[3] = 0;
    return;
  }
  dst[0] = Math.round((r * srcA + dst[0] * dstA * (1 - srcA)) / outA);
  dst[1] = Math.round((g * srcA + dst[1] * dstA * (1 - srcA)) / outA);
  dst[2] = Math.round((b * srcA + dst[2] * dstA * (1 - srcA)) / outA);
  dst[3] = Math.round(outA * 255);
}

function samplePixel(u, v, options) {
  const { withBackground, isSmall } = options;
  const px = u * 256;
  const py = v * 256;
  const out = [0, 0, 0, 0];

  // Fundo branco limpo com cantos arredondados suaves (estilo Windows 11)
  if (withBackground) {
    const bgD = sdRoundRect(px, py, 128, 128, 114, 114, 52);
    if (bgD <= 0) {
      // Leve gradiente azul-branco super limpo
      const grad = v * 0.04;
      blend(out, Math.round(255 - grad * 20), Math.round(255 - grad * 12), 255, 255);
      // Borda sutil azul-acinzentada para contraste em temas claros
      if (bgD > -4.5) {
        blend(out, 219, 234, 254, 210);
      }
    }
  }

  // Escala levemente ajustada quando é ícone de bandeja sem fundo (16/32px)
  const scale = withBackground ? 1.0 : 1.0;
  const sx = 128 + (px - 128) / scale + (withBackground ? 0 : 4);
  const sy = 128 + (py - 128) / scale;

  // Coordenadas locais do megafone rotacionado -17 deg
  const dx = sx - 126;
  const dy = sy - 130;
  const lx = 126 + dx * COS_R - dy * SIN_R;
  const ly = 130 + dx * SIN_R + dy * COS_R;

  // 1. Cabo (handle) azul marinho profundo
  const dHandle = sdSegment(lx, ly, 92, 152, 108, 198) - (isSmall ? 14 : 12.5);
  if (dHandle <= 0) {
    blend(out, 29, 78, 216, 255); // #1D4ED8
  }

  // 2. Tampa traseira (rear cap)
  const dRear = sdRoundRect(lx, ly, 62, 132, 11, 18, 8);
  if (dRear <= 0) {
    blend(out, 59, 130, 246, 255); // #3B82F6
  }

  // 3. Corpo principal (cone) com leve gradiente vertical para volume amigável
  const dCone = sdTrapezoid(lx, ly, 96, 170, 106, 158, 72, 192);
  if (dCone <= 0) {
    const t = clamp((ly - 72) / 120, 0, 1);
    const r = Math.round(59 - t * 22);
    const g = Math.round(130 - t * 31);
    const b = Math.round(246 - t * 11);
    blend(out, r, g, b, 255); // #3B82F6 -> #2563EB
  }

  // 4. Colar / bloco traseiro (navy accent)
  const dCollar = sdRoundRect(lx, ly, 84, 132, 20, 26, 10);
  if (dCollar <= 0) {
    blend(out, 30, 58, 138, 255); // #1E3A8A
  }

  // 5. Domo acústico frontal
  const dDome = Math.hypot(lx - 176, ly - 132) - (isSmall ? 20 : 18);
  if (dDome <= 0 && lx >= 170) {
    blend(out, 59, 130, 246, 255);
  }

  // 6. Aro frontal (front rim)
  const dRim = sdRoundRect(lx, ly, 170, 132, isSmall ? 8.5 : 7.5, 66, 7);
  if (dRim <= 0) {
    blend(out, 30, 58, 138, 255); // #1E3A8A
  }

  // 7. Ondas sonoras (arcos azul céu)
  const wave1 = sdArc(lx, ly, 178, 132, 34, isSmall ? 6.5 : 5, 0.78);
  if (wave1 <= 0) {
    blend(out, 96, 165, 250, 255); // #60A5FA
  }
  const wave2 = sdArc(lx, ly, 178, 132, 54, isSmall ? 6.0 : 4.8, 0.74);
  if (wave2 <= 0) {
    blend(out, 147, 197, 253, withBackground ? 255 : 230); // #93C5FD
  }

  return out;
}

function renderIcon(size, options) {
  const ss = size <= 32 ? 6 : size <= 64 ? 4 : 3;
  const rgba = Buffer.alloc(size * size * 4);
  const invTotal = 1 / (ss * ss);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let pr = 0, pg = 0, pb = 0, pa = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const c = samplePixel(u, v, options);
          const a = c[3] / 255;
          pr += c[0] * a;
          pg += c[1] * a;
          pb += c[2] * a;
          pa += a;
        }
      }
      const idx = (y * size + x) * 4;
      const outA = pa * invTotal;
      if (outA > 0) {
        rgba[idx] = Math.round(pr / pa);
        rgba[idx + 1] = Math.round(pg / pa);
        rgba[idx + 2] = Math.round(pb / pa);
        rgba[idx + 3] = Math.round(clamp(outA * 255, 0, 255));
      }
    }
  }
  return encodePNG(size, size, rgba);
}

// Empacotador real de arquivo Windows .ICO (PNG embutido — padrão Vista/7/10/11)
function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reservado
  header.writeUInt16LE(1, 2); // tipo 1 = ícone
  header.writeUInt16LE(entries.length, 4);

  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + dir.length;

  entries.forEach((entry, i) => {
    const pos = i * 16;
    dir[pos + 0] = entry.size >= 256 ? 0 : entry.size;
    dir[pos + 1] = entry.size >= 256 ? 0 : entry.size;
    dir[pos + 2] = 0; // paleta
    dir[pos + 3] = 0; // reservado
    dir.writeUInt16LE(1, pos + 4); // planos de cor
    dir.writeUInt16LE(32, pos + 6); // 32 bpp
    dir.writeUInt32LE(entry.buffer.length, pos + 8);
    dir.writeUInt32LE(offset, pos + 12);
    offset += entry.buffer.length;
  });

  return Buffer.concat([header, dir, ...entries.map((e) => e.buffer)]);
}

const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoEntries = icoSizes.map((size) => ({
  size,
  buffer: renderIcon(size, { withBackground: true, isSmall: size <= 32 }),
}));

fs.writeFileSync(path.join(BUILD_DIR, 'icon.ico'), buildIco(icoEntries));
fs.writeFileSync(path.join(BUILD_DIR, 'icon-256.png'), icoEntries[icoEntries.length - 1].buffer);
fs.writeFileSync(path.join(BUILD_DIR, 'icon.png'), renderIcon(512, { withBackground: true, isSmall: false }));
fs.writeFileSync(path.join(BUILD_DIR, 'tray.png'), renderIcon(32, { withBackground: false, isSmall: true }));
fs.writeFileSync(path.join(BUILD_DIR, 'tray-16.png'), renderIcon(16, { withBackground: false, isSmall: true }));

// Cópia também para public/ para uso no preview web e na janela Electron
const svgSrc = path.join(BUILD_DIR, 'icon.svg');
if (fs.existsSync(svgSrc)) {
  fs.copyFileSync(svgSrc, path.join(PUBLIC_DIR, 'icon.svg'));
}
fs.copyFileSync(path.join(BUILD_DIR, 'icon.ico'), path.join(PUBLIC_DIR, 'icon.ico'));
fs.copyFileSync(path.join(BUILD_DIR, 'icon-256.png'), path.join(PUBLIC_DIR, 'icon-256.png'));
fs.copyFileSync(path.join(BUILD_DIR, 'tray.png'), path.join(PUBLIC_DIR, 'tray.png'));

console.log('Icones do Lembretes Rapidos gerados com sucesso em build/ e public/.');
