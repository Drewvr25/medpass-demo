/**
 * Minimal, standards-compliant QR Code (ISO/IEC 18004, Byte Mode, EC Level M) SVG generator
 * Supports Version 1 (up to 14 bytes), Version 2 (up to 26 bytes), and Version 3 (up to 42 bytes)
 * — covers all MedPass ID-only signed QR strings (~25-32 bytes).
 */

(function (global) {
  // GF(256) exp/log tables with primitive polynomial 0x11d
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return Array.from(res.slice(data.length));
  }

  // Version specs for EC Level M (single block for V1-V3)
  const SPECS = [
    { version: 1, size: 21, dataCodewords: 16, ecCodewords: 10, maxBytes: 14, align: [] },
    { version: 2, size: 25, dataCodewords: 28, ecCodewords: 16, maxBytes: 26, align: [18] },
    { version: 3, size: 29, dataCodewords: 44, ecCodewords: 26, maxBytes: 42, align: [22] },
    { version: 4, size: 33, dataCodewords: 64, ecCodewords: 36, maxBytes: 62, align: [26] }, // V4-M uses 2 blocks of (32,18)
  ];

  function encodeDataBits(bytes, spec) {
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = spec.dataCodewords * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let cw = 0;
      for (let j = 0; j < 8; j++) cw = (cw << 1) | bits[i + j];
      codewords.push(cw);
    }

    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (codewords.length < spec.dataCodewords) {
      codewords.push(padBytes[padIdx % 2]);
      padIdx++;
    }

    if (spec.version === 4) {
      // V4-M: 2 blocks, 32 data + 18 EC each
      const b1 = codewords.slice(0, 32);
      const b2 = codewords.slice(32, 64);
      const e1 = rsComputeRemainder(b1, 18);
      const e2 = rsComputeRemainder(b2, 18);
      const interleaved = [];
      for (let i = 0; i < 32; i++) interleaved.push(b1[i], b2[i]);
      for (let i = 0; i < 18; i++) interleaved.push(e1[i], e2[i]);
      return interleaved;
    }

    const ec = rsComputeRemainder(codewords, spec.ecCodewords);
    return codewords.concat(ec);
  }

  function placeFinder(grid, isFunc, r0, c0) {
    const size = grid.length;
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        grid[r][c] = isDark ? 1 : 0;
        isFunc[r][c] = true;
      }
    }
  }

  function placeAlignment(grid, isFunc, r0, c0) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        grid[r0 + dr][c0 + dc] = dist === 2 || dist === 0 ? 1 : 0;
        isFunc[r0 + dr][c0 + dc] = true;
      }
    }
  }

  function computeFormatBits(ecLevelBits, mask) {
    const data = (ecLevelBits << 3) | mask;
    let rem = data << 10;
    const poly = 0b10100110111;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data << 10) | rem) ^ 0b101010000010010;
  }

  function drawFormatBits(grid, isFunc, mask) {
    const size = grid.length;
    // EC Level M = 00
    const bits = computeFormatBits(0b00, mask);
    const getBit = (i) => (bits >> i) & 1;

    // Top-left around finder
    for (let i = 0; i <= 5; i++) {
      grid[8][i] = getBit(14 - i);
      isFunc[8][i] = true;
    }
    grid[8][7] = getBit(8);
    isFunc[8][7] = true;
    grid[8][8] = getBit(7);
    isFunc[8][8] = true;
    grid[7][8] = getBit(6);
    isFunc[7][8] = true;
    for (let i = 0; i <= 5; i++) {
      grid[5 - i][8] = getBit(5 - i);
      isFunc[5 - i][8] = true;
    }

    // Bottom-left and top-right
    for (let i = 0; i <= 6; i++) {
      grid[size - 1 - i][8] = getBit(14 - i);
      isFunc[size - 1 - i][8] = true;
    }
    for (let i = 0; i <= 7; i++) {
      grid[8][size - 8 + i] = getBit(7 - i);
      isFunc[8][size - 8 + i] = true;
    }
  }

  function generateQrMatrix(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    const spec = SPECS.find((s) => bytes.length <= s.maxBytes) || SPECS[SPECS.length - 1];
    const size = spec.size;
    const allCodewords = encodeDataBits(bytes.slice(0, spec.maxBytes), spec);

    const grid = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

    // Finder patterns
    placeFinder(grid, isFunc, 0, 0);
    placeFinder(grid, isFunc, 0, size - 7);
    placeFinder(grid, isFunc, size - 7, 0);

    // Alignment pattern
    for (const pos of spec.align) {
      placeAlignment(grid, isFunc, pos, pos);
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0 ? 1 : 0;
      if (!isFunc[6][i]) {
        grid[6][i] = bit;
        isFunc[6][i] = true;
      }
      if (!isFunc[i][6]) {
        grid[i][6] = bit;
        isFunc[i][6] = true;
      }
    }

    // Dark module
    grid[size - 8][8] = 1;
    isFunc[size - 8][8] = true;

    // Reserve format areas before data placement
    const mask = 0; // (r + c) % 2 === 0
    drawFormatBits(grid, isFunc, mask);

    // Place data bits in zig-zag columns from right to left
    const dataBits = [];
    for (const cw of allCodewords) {
      for (let b = 7; b >= 0; b--) dataBits.push((cw >> b) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--; // Skip timing column
      for (let step = 0; step < size; step++) {
        const row = upward ? size - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!isFunc[row][c]) {
            const rawBit = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
            const maskBit = (row + c) % 2 === 0 ? 1 : 0;
            grid[row][c] = rawBit ^ maskBit;
          }
        }
      }
      upward = !upward;
    }

    return grid;
  }

  function renderQrSvg(text, { sizePx = 128, quietZone = 3 } = {}) {
    const matrix = generateQrMatrix(text);
    const n = matrix.length;
    const total = n + quietZone * 2;
    let pathD = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          pathD += `M${c + quietZone},${r + quietZone}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" role="img" aria-label="QR Code for ${text}"><rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${pathD}" fill="#0F172A"/></svg>`;
  }

  global.MedPassQR = { renderQrSvg, generateQrMatrix };
})(typeof window !== 'undefined' ? window : globalThis);
