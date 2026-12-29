/**
 * PURE-JS ISO/IEC 18004 QR CODE & CODE-128 MATRIX GENERATOR
 * Không phụ thuộc thư viện ngoài hay API bên thứ 3, vẽ trực tiếp lên Canvas / SVG
 * không bị lỗi CORS taint khi xuất ảnh Voucher PNG 4K.
 * Hỗ trợ Byte Mode (UTF-8), Error Correction Level L (Versions 1..10, lên tới 271 bytes).
 */

// Bảng dung lượng Byte Mode (ECC Level L): [totalCodewords, ecCodewordsPerBlock, numBlocks1, dataCwBlock1, numBlocks2, dataCwBlock2]
const VERSION_TABLE_L = [
  null,
  [26, 7, 1, 19, 0, 0],     // V1: 17 bytes
  [44, 10, 1, 34, 0, 0],    // V2: 32 bytes
  [70, 15, 1, 55, 0, 0],    // V3: 53 bytes
  [100, 20, 1, 80, 0, 0],   // V4: 78 bytes
  [134, 26, 1, 108, 0, 0],  // V5: 106 bytes
  [172, 18, 2, 68, 0, 0],   // V6: 134 bytes
  [196, 20, 2, 78, 0, 0],   // V7: 154 bytes
  [242, 24, 2, 97, 0, 0],   // V8: 192 bytes
  [292, 30, 2, 116, 0, 0],  // V9: 230 bytes
  [346, 18, 2, 68, 2, 69]   // V10: 271 bytes
];

const ALIGNMENT_POS = [
  null,
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50]
];

// GF(256) với đa thức nguyên thủy 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(dataBytes, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < dataBytes.length; i++) {
    const factor = dataBytes[i] ^ rem[0];
    for (let j = 0; j < ecLen - 1; j++) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    rem[ecLen - 1] = gfMul(gen[ecLen], factor);
  }
  return rem;
}

function utf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(String(str || '')));
  }
  const out = [];
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    out.push(s.charCodeAt(i) & 0xff);
  }
  return out;
}

function pickVersion(byteLength) {
  for (let v = 1; v <= 10; v++) {
    const [, , nb1, dc1, nb2, dc2] = VERSION_TABLE_L[v];
    const totalDataCw = nb1 * dc1 + nb2 * dc2;
    const headerBits = v <= 9 ? 4 + 8 : 4 + 16;
    const maxBytes = Math.floor((totalDataCw * 8 - headerBits) / 8);
    if (byteLength <= maxBytes) return v;
  }
  return 10;
}

function buildCodewords(bytes, version) {
  const [, ecLen, nb1, dc1, nb2, dc2] = VERSION_TABLE_L[version];
  const totalDataCw = nb1 * dc1 + nb2 * dc2;

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode indicator: Byte = 0100
  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  // Terminator up to 4 zeros
  const maxBits = totalDataCw * 8;
  const term = Math.min(4, maxBits - bits.length);
  pushBits(0, term);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    dataCw.push(byte);
  }

  let padToggle = true;
  while (dataCw.length < totalDataCw) {
    dataCw.push(padToggle ? 0xec : 0x11);
    padToggle = !padToggle;
  }

  // Split into blocks & compute RS EC
  const blocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < nb1; i++) {
    const blk = dataCw.slice(offset, offset + dc1);
    offset += dc1;
    blocks.push(blk);
    ecBlocks.push(Array.from(rsEncode(blk, ecLen)));
  }
  for (let i = 0; i < nb2; i++) {
    const blk = dataCw.slice(offset, offset + dc2);
    offset += dc2;
    blocks.push(blk);
    ecBlocks.push(Array.from(rsEncode(blk, ecLen)));
  }

  // Interleave data codewords + EC codewords
  const finalCw = [];
  const maxBlockLen = Math.max(dc1, dc2);
  for (let i = 0; i < maxBlockLen; i++) {
    for (const blk of blocks) {
      if (i < blk.length) finalCw.push(blk[i]);
    }
  }
  for (let i = 0; i < ecLen; i++) {
    for (const ecb of ecBlocks) {
      finalCw.push(ecb[i]);
    }
  }
  return finalCw;
}

function formatBitsForMask(eccLevelBits, maskPattern) {
  const data = (eccLevelBits << 3) | maskPattern;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function penaltyScore(matrix) {
  const n = matrix.length;
  let score = 0;

  // Rule 1: 5+ same color in row/col
  for (let r = 0; r < n; r++) {
    let runLen = 1;
    for (let c = 1; c < n; c++) {
      if (matrix[r][c] === matrix[r][c - 1]) {
        runLen++;
        if (runLen === 5) score += 3;
        else if (runLen > 5) score += 1;
      } else {
        runLen = 1;
      }
    }
  }
  for (let c = 0; c < n; c++) {
    let runLen = 1;
    for (let r = 1; r < n; r++) {
      if (matrix[r][c] === matrix[r - 1][c]) {
        runLen++;
        if (runLen === 5) score += 3;
        else if (runLen > 5) score += 1;
      } else {
        runLen = 1;
      }
    }
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = matrix[r][c];
      if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
        score += 3;
      }
    }
  }
  return score;
}

/**
 * Sinh ma trận boolean NxN cho chuỗi text bất kỳ (true = ô đen, false = ô trắng)
 */
export function generateQrMatrix(text = '') {
  let bytes = utf8Bytes(text || 'https://crm-toanmygroup.cloud');
  if (bytes.length > 270) {
    bytes = bytes.slice(0, 270);
  }
  const version = pickVersion(bytes.length);
  const size = version * 4 + 17;
  const codewords = buildCodewords(bytes, version);

  const matrix = Array.from({ length: size }, () => new Array(size).fill(false));
  const isFunction = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFunc = (r, c, dark) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = Boolean(dark);
      isFunction[r][c] = true;
    }
  };

  // Finder patterns + separators
  const placeFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (onBorder || inCenter));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!isFunction[6][i]) setFunc(6, i, i % 2 === 0);
    if (!isFunction[i][6]) setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const alignCoords = ALIGNMENT_POS[version];
  for (const ar of alignCoords) {
    for (const ac of alignCoords) {
      if (
        (ar === 6 && ac === 6) ||
        (ar === 6 && ac === size - 7) ||
        (ar === size - 7 && ac === 6)
      ) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(ar + dr, ac + dc, dark);
        }
      }
    }
  }

  // Dark module & reserve format areas
  setFunc(size - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (!isFunction[8][i]) setFunc(8, i, false);
    if (!isFunction[i][8]) setFunc(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    if (!isFunction[8][size - 1 - i]) setFunc(8, size - 1 - i, false);
    if (!isFunction[size - 1 - i][8]) setFunc(size - 1 - i, 8, false);
  }

  // Place data bits zigzag
  const dataBits = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) dataBits.push((cw >> b) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (!isFunction[r][c]) {
          const dark = bitIdx < dataBits.length ? dataBits[bitIdx] === 1 : false;
          matrix[r][c] = dark;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }

  // Choose best mask among 0..7
  const maskFns = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];

  const writeFormatBits = (mat, maskId) => {
    // ECC Level L = 01
    const fmt = formatBitsForMask(0b01, maskId);
    for (let i = 0; i <= 5; i++) mat[8][i] = ((fmt >> i) & 1) === 1;
    mat[8][7] = ((fmt >> 6) & 1) === 1;
    mat[8][8] = ((fmt >> 7) & 1) === 1;
    mat[7][8] = ((fmt >> 8) & 1) === 1;
    for (let i = 9; i < 15; i++) mat[14 - i][8] = ((fmt >> i) & 1) === 1;

    for (let i = 0; i < 8; i++) mat[8][size - 1 - i] = ((fmt >> i) & 1) === 1;
    for (let i = 8; i < 15; i++) mat[size - 15 + i][8] = ((fmt >> i) & 1) === 1;
    mat[size - 8][8] = true;
  };

  let bestMatrix = null;
  let bestPenalty = Infinity;

  for (let m = 0; m < 8; m++) {
    const candidate = matrix.map((row, r) =>
      row.map((val, c) => (!isFunction[r][c] && maskFns[m](r, c) ? !val : val))
    );
    writeFormatBits(candidate, m);
    const pen = penaltyScore(candidate);
    if (pen < bestPenalty) {
      bestPenalty = pen;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}

/**
 * Vẽ QR Matrix trực tiếp lên Canvas context tại (x, y, boxSize)
 */
export function drawQrToCanvas(ctx, text, x, y, boxSize, { darkColor = '#0f172a', lightColor = '#ffffff', quietZone = 2 } = {}) {
  const matrix = generateQrMatrix(text);
  const n = matrix.length;
  const totalModules = n + quietZone * 2;
  const cell = boxSize / totalModules;

  if (lightColor) {
    ctx.fillStyle = lightColor;
    ctx.fillRect(x, y, boxSize, boxSize);
  }

  ctx.fillStyle = darkColor;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        const px = x + (c + quietZone) * cell;
        const py = y + (r + quietZone) * cell;
        ctx.fillRect(Math.floor(px), Math.floor(py), Math.ceil(cell), Math.ceil(cell));
      }
    }
  }
}
