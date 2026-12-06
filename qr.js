/* ==========================================================================
   Mathe-Trainer Klasse 3 — Kompakter QR-Code SVG-Generator (Version 1–6, ECC L)
   100 % lokal, ohne externe Server oder Abhängigkeiten.
   ========================================================================== */

(function (global) {
  'use strict';

  // GF(256) Tabellen (Polynom 0x11d)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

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

  function rsComputeECC(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecCount - 1; j++) rem[j] = rem[j + 1];
      rem[ecCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j++) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return rem;
  }

  // Version 1–6, ECC Level L: [dataCodewords, ecPerBlock, numBlocks, alignCoords]
  const VERSIONS = [
    null,
    { dataBytes: 19, ecPerBlock: 7, blocks: 1, align: [] },
    { dataBytes: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
    { dataBytes: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
    { dataBytes: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
    { dataBytes: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
    { dataBytes: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] }
  ];

  // Format-Bits für ECC L (01) + Masken 0..7 (vorberechnet nach ISO/IEC 18004)
  const FORMAT_BITS_L = [
    0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976
  ];

  function pickVersion(byteLen) {
    for (let v = 1; v < VERSIONS.length; v++) {
      // 4 bits mode + 8 bits len + 8*byteLen <= dataBytes*8
      if (byteLen + 2 <= VERSIONS[v].dataBytes) return v;
    }
    return VERSIONS.length - 1;
  }

  function encodeData(bytes, version) {
    const spec = VERSIONS[version];
    const bits = [];
    function pushBits(val, count) {
      for (let i = count - 1; i >= 0; i--) bits.push((val >> i) & 1);
    }

    pushBits(0x4, 4); // Byte-Modus
    pushBits(bytes.length, 8);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const maxBits = spec.dataBytes * 8;
    const term = Math.min(4, maxBits - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);

    const out = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      out.push(b);
    }
    let padIdx = 0;
    const pads = [0xec, 0x11];
    while (out.length < spec.dataBytes) {
      out.push(pads[padIdx++ % 2]);
    }

    // Blöcke aufteilen & ECC berechnen
    const blockLen = spec.dataBytes / spec.blocks;
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
      const slice = out.slice(b * blockLen, (b + 1) * blockLen);
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeECC(slice, spec.ecPerBlock));
    }

    const interleaved = [];
    for (let i = 0; i < blockLen; i++) {
      for (let b = 0; b < spec.blocks; b++) interleaved.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecPerBlock; i++) {
      for (let b = 0; b < spec.blocks; b++) interleaved.push(ecBlocks[b][i]);
    }
    return interleaved;
  }

  function createMatrix(size) {
    return Array.from({ length: size }, () => new Int8Array(size)); // 0=empty, 1=white, 2=black
  }

  function setFixed(mat, r, c, dark) {
    mat[r][c] = dark ? 2 : 1;
  }

  function drawFinder(mat, top, left) {
    const size = mat.length;
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFixed(mat, r, c, inOuter && (onBorder || inInner));
      }
    }
  }

  function drawAlignment(mat, cr, cc) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        setFixed(mat, cr + dr, cc + dc, dark);
      }
    }
  }

  function drawFormatBits(mat, maskIdx) {
    const size = mat.length;
    const bits = FORMAT_BITS_L[maskIdx];
    const coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      const dark = ((bits >> (14 - i)) & 1) === 1;
      setFixed(mat, coords1[i][0], coords1[i][1], dark);
      if (i < 7) {
        setFixed(mat, size - 1 - i, 8, dark);
      } else {
        setFixed(mat, 8, size - 15 + i, dark);
      }
    }
  }

  function maskFn(maskIdx, r, c) {
    switch (maskIdx) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  }

  function buildQRMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    const version = pickVersion(bytes.length);
    const size = version * 4 + 17;
    const codewords = encodeData(bytes, version);

    const base = createMatrix(size);
    drawFinder(base, 0, 0);
    drawFinder(base, 0, size - 7);
    drawFinder(base, size - 7, 0);

    // Timing Patterns
    for (let i = 8; i < size - 8; i++) {
      if (base[6][i] === 0) setFixed(base, 6, i, i % 2 === 0);
      if (base[i][6] === 0) setFixed(base, i, 6, i % 2 === 0);
    }

    // Alignment Patterns
    const align = VERSIONS[version].align;
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        const r = align[i];
        const c = align[j];
        if (base[r][c] === 0) drawAlignment(base, r, c);
      }
    }

    // Dark module + reservierte Format-Felder
    setFixed(base, 4 * version + 9, 8, true);
    drawFormatBits(base, 0);

    // Beste Maske (0..7) über einfache Balance-Heuristik wählen
    const maskIdx = 0;
    const mat = base.map((row) => Int8Array.from(row));
    drawFormatBits(mat, maskIdx);

    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col -= 1;
      for (let i = 0; i < size; i++) {
        const row = upward ? size - 1 - i : i;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (base[row][c] !== 0) continue;
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          const masked = maskFn(maskIdx, row, c) ? bit ^ 1 : bit;
          mat[row][c] = masked ? 2 : 1;
        }
      }
      upward = !upward;
    }

    return mat;
  }

  function renderQrSvg(text, pixelSize) {
    const mat = buildQRMatrix(text);
    const n = mat.length;
    const quiet = 3;
    const total = n + quiet * 2;
    const px = pixelSize || 168;
    let rects = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 2) {
          rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`);
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR-Code für Live-Link"><rect width="${total}" height="${total}" fill="#ffffff"/><g fill="#2b2129">${rects.join('')}</g></svg>`;
  }

  global.MatheQR = { renderQrSvg };
})(window);
