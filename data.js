/* ==========================================================================
   Mathe-Trainer Klasse 3 — Aufgabengeneratoren & Inhalte (2. Lernzielkontrolle)
   Abgestimmt auf Mathebuch S. 13–22, 30 & Arbeitsheft S. 2, 9, 11–19, 27
   ========================================================================== */

(function (global) {
  'use strict';

  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  let currentDifficulty = 'normal'; // 'easy' | 'normal' | 'hard'
  function setDifficulty(level) {
    if (level === 'easy' || level === 'normal' || level === 'hard') {
      currentDifficulty = level;
    }
  }
  function getDifficulty() {
    return currentDifficulty;
  }

  function quersumme(n) {
    return String(n)
      .split('')
      .reduce((acc, d) => acc + Number(d), 0);
  }

  function zahlZuWort(n) {
    if (n === 0) return 'null';
    if (n === 1000) return 'eintausend';
    const ones = ['', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
    const onesPrefix = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
    const teens = [
      'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn',
      'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'
    ];
    const tens = [
      '', 'zehn', 'zwanzig', 'dreißig', 'vierzig',
      'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'
    ];

    const h = Math.floor(n / 100);
    const rest = n % 100;
    const z = Math.floor(rest / 10);
    const e = rest % 10;

    let out = '';
    if (h > 0) {
      out += onesPrefix[h] + 'hundert';
    }
    if (rest > 0) {
      if (rest < 10) {
        out += ones[rest];
      } else if (rest < 20) {
        out += teens[rest - 10];
      } else if (e === 0) {
        out += tens[z];
      } else {
        out += onesPrefix[e] + 'und' + tens[z];
      }
    }
    return out;
  }

  /* ---------- SVG-Helfer ---------- */

  function renderGeheimschriftSVG(n) {
    const h = Math.floor(n / 100);
    const z = Math.floor((n % 100) / 10);
    const e = n % 10;

    const sqSize = 36;
    const sqGap = 8;
    const hWidth = h > 0 ? h * (sqSize + sqGap) + 8 : 0;
    const zWidth = z > 0 ? 44 : 0;
    const eWidth = e > 0 ? 44 : 0;
    const totalW = Math.max(120, hWidth + zWidth + eWidth + 24);
    const totalH = 66;

    let parts = [];
    let x = 12;

    // Hunderter: rote Quadrate
    for (let i = 0; i < h; i++) {
      parts.push(
        `<rect x="${x}" y="15" width="${sqSize}" height="${sqSize}" rx="3" fill="#fff5f5" stroke="#dc2626" stroke-width="2.4"/>`
      );
      x += sqSize + sqGap;
    }

    if (h > 0 && (z > 0 || e > 0)) x += 8;

    // Zehner: rote Striche (waagerecht wie im Mathebuch S. 14/15)
    if (z > 0) {
      const startY = Math.max(10, 33 - (z * 5) / 2);
      for (let i = 0; i < z; i++) {
        const y = startY + i * 5.2;
        parts.push(
          `<line x1="${x}" y1="${y}" x2="${x + 32}" y2="${y}" stroke="#dc2626" stroke-width="2.4" stroke-linecap="round"/>`
        );
      }
      x += 44;
    }

    // Einer: rote Punkte (in 5er-Reihen)
    if (e > 0) {
      for (let i = 0; i < e; i++) {
        const col = i % 5;
        const row = Math.floor(i / 5);
        const cx = x + col * 8;
        const cy = 24 + row * 12;
        parts.push(`<circle cx="${cx}" cy="${cy}" r="2.7" fill="#dc2626"/>`);
      }
    }

    return `
      <div class="geheimschrift-box">
        <svg viewBox="0 0 ${totalW} ${totalH}" width="${Math.min(460, totalW * 1.15)}" height="76" role="img" aria-label="Geheimschrift">
          ${parts.join('')}
        </svg>
        <div class="geheimschrift-legend">
          <span>□ = 100 (H)</span>
          <span>— = 10 (Z)</span>
          <span>• = 1 (E)</span>
        </div>
      </div>
    `;
  }

  function renderNumberLineSVG(minVal, maxVal, targetVal, showLabelStep) {
    const step = showLabelStep || 10;
    const padL = 28;
    const padR = 28;
    const width = 420;
    const height = 132;
    const lineY = 84;
    const span = maxVal - minVal;
    const toX = (v) => padL + ((v - minVal) / span) * (width - padL - padR);

    let ticks = [];
    for (let v = minVal; v <= maxVal; v++) {
      const x = toX(v);
      const isTarget = v === targetVal;
      const isTen = v % step === 0;
      const isFive = !isTen && v % 5 === 0;

      let tickH = 11;
      let strokeW = 1.8;
      let color = '#9c8fa3';

      if (isTen) {
        tickH = 27;
        strokeW = 4.6;
        color = '#2b2330';
        ticks.push(
          `<text x="${x}" y="${lineY + 32}" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="16" font-weight="700" fill="#2b2330">${v}</text>`
        );
      } else if (isFive) {
        tickH = 19;
        strokeW = 3.2;
        color = '#6b5e72';
      }

      if (isTarget) {
        color = '#dc2626';
        strokeW = Math.max(strokeW, 3.2);
      }

      ticks.push(
        `<line x1="${x}" y1="${lineY - tickH}" x2="${x}" y2="${lineY}" stroke="${color}" stroke-width="${strokeW}" stroke-linecap="round"/>`
      );
    }

    const tx = toX(targetVal);
    const arrow = `
      <g>
        <line x1="${tx}" y1="22" x2="${tx}" y2="${lineY - 26}" stroke="#dc2626" stroke-width="3.6" stroke-linecap="round"/>
        <polygon points="${tx - 7},${lineY - 29} ${tx + 7},${lineY - 29} ${tx},${lineY - 17}" fill="#dc2626"/>
        <circle cx="${tx}" cy="15" r="11" fill="#dc2626"/>
        <text x="${tx}" y="20" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="13" font-weight="700" fill="#ffffff">?</text>
        <circle cx="${tx}" cy="${lineY}" r="4.2" fill="#dc2626"/>
      </g>
    `;

    return `
      <div class="numberline-wrap">
        <svg class="numberline-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Zahlenstrahl von ${minVal} bis ${maxVal}">
          <line x1="${padL - 10}" y1="${lineY}" x2="${width - padR + 10}" y2="${lineY}" stroke="#2b2330" stroke-width="3.2" stroke-linecap="round"/>
          ${ticks.join('')}
          ${arrow}
        </svg>
      </div>
    `;
  }

  /* ---------- Themen-Definitionen ---------- */

  const TOPICS = [
    {
      id: 'steckbriefe',
      title: 'Steckbriefe & Stellenwerte',
      shortTitle: 'Steckbriefe',
      pages: 'Buch S. 13–15, 30 · AH S. 11–13',
      desc: 'Tausenderfeld, Geheimschrift, Stellenwerttafel (H/Z/E), vertauschte Karten & Zerlegung.',
      badge: 'HZE',
      badgeBg: '#e0f2fe',
      badgeColor: '#0369a1'
    },
    {
      id: 'zahlenstrahl',
      title: 'Zahlen auf dem Zahlenstrahl',
      shortTitle: 'Zahlenstrahl',
      pages: 'Buch S. 18, 30 · AH S. 16, 27',
      desc: 'Rote Pfeile ablesen, Zahlen vergleichen (<, >, =) und der Größe nach ordnen.',
      badge: '↔',
      badgeBg: '#dcfce7',
      badgeColor: '#15803d'
    },
    {
      id: 'nachbarzahlen',
      title: 'Nachbarzahlen, -zehner & -hunderter',
      shortTitle: 'Nachbarzahlen',
      pages: 'Buch S. 19, 30 · AH S. 17, 27',
      desc: 'Vorgänger, Nachfolger, Nachbarzehner (NZ) und Nachbarhunderter (NH).',
      badge: 'V·N',
      badgeBg: '#fef3c7',
      badgeColor: '#b45309'
    },
    {
      id: 'runden',
      title: 'Runden auf Zehner & Hunderter',
      shortTitle: 'Runden',
      pages: 'Buch S. 20, 30 · AH S. 18',
      desc: 'Ab 5 wird aufgerundet! Runden mit ≈ und passende Zahlen finden.',
      badge: '≈',
      badgeBg: '#fae8ff',
      badgeColor: '#86198f'
    },
    {
      id: 'quersumme',
      title: 'Quersumme (Qs)',
      shortTitle: 'Quersumme',
      pages: 'Buch S. 21, 30 · AH S. 19',
      desc: 'Ziffern zusammenzählen, Ergebnisse prüfen und passende Zahlen finden.',
      badge: 'Qs',
      badgeBg: '#ffedd5',
      badgeColor: '#c2410c'
    },
    {
      id: 'zahlenraetsel',
      title: 'Zahlenrätsel & Tausendertafel',
      shortTitle: 'Zahlenrätsel',
      pages: 'Buch S. 16 · AH S. 14',
      desc: 'Verdeckte Felder auf der Tausendertafel ablesen und knifflige Zahlenrätsel lösen.',
      badge: '?',
      badgeBg: '#e0e7ff',
      badgeColor: '#3730a3'
    },
    {
      id: 'sachaufgaben',
      title: 'Sachaufgaben & Geld',
      shortTitle: 'Sachaufgaben',
      pages: 'Buch S. 22, 30 · AH S. 2, 9',
      desc: 'Mit Euro & Cent rechnen, Tabellen lesen, ergänzen und Dividieren mit Rest.',
      badge: '€',
      badgeBg: '#ccfbf1',
      badgeColor: '#0f766e'
    },
    {
      id: 'einmaleins',
      title: 'Einmaleinstrainer',
      shortTitle: 'Einmaleins',
      pages: 'AH S. 27',
      desc: 'Kleines Einmaleins (·) und Einsdurcheins (:) – auch mit 0, 1 und 10.',
      badge: '· :',
      badgeBg: '#fce7f3',
      badgeColor: '#be185d'
    }
  ];

  /* ==========================================================================
     1. STECKBRIEFE
     ========================================================================== */

  function renderBuendelSVG(n) {
    const h = Math.floor(n / 100);
    const z = Math.floor((n % 100) / 10);
    const e = n % 10;

    const pSize = 36;
    const pGap = 7;
    const hW = h > 0 ? h * (pSize + pGap) + 10 : 0;
    const zW = z > 0 ? z * 10 + 14 : 0;
    const eW = e > 0 ? Math.ceil(e / 3) * 14 + 10 : 0;
    const totalW = Math.max(140, hW + zW + eW + 24);
    const totalH = 68;
    let parts = [];
    let x = 12;

    // Hunderterplatten (Holz-Optik mit 4x4 Raster)
    for (let i = 0; i < h; i++) {
      parts.push(`<rect x="${x}" y="15" width="${pSize}" height="${pSize}" rx="3" fill="#f3dfc1" stroke="#9a6b39" stroke-width="1.8"/>`);
      for (let g = 1; g <= 3; g++) {
        const d = (pSize / 4) * g;
        parts.push(`<line x1="${x + d}" y1="15" x2="${x + d}" y2="${15 + pSize}" stroke="#c69c6d" stroke-width="0.9"/>`);
        parts.push(`<line x1="${x}" y1="${15 + d}" x2="${x + pSize}" y2="${15 + d}" stroke="#c69c6d" stroke-width="0.9"/>`);
      }
      x += pSize + pGap;
    }
    if (h > 0 && (z > 0 || e > 0)) x += 10;

    // Zehnerstangen
    for (let i = 0; i < z; i++) {
      parts.push(`<rect x="${x}" y="14" width="6.5" height="38" rx="1.5" fill="#e8c896" stroke="#9a6b39" stroke-width="1.3"/>`);
      x += 10;
    }
    if (z > 0 && e > 0) x += 10;

    // Einerwürfel
    for (let i = 0; i < e; i++) {
      const col = Math.floor(i / 3);
      const row = i % 3;
      const cx = x + col * 13;
      const cy = 18 + row * 13;
      parts.push(`<rect x="${cx}" y="${cy}" width="9" height="9" rx="1.5" fill="#f3dfc1" stroke="#9a6b39" stroke-width="1.4"/>`);
    }

    return `
      <div class="geheimschrift-box">
        <svg viewBox="0 0 ${totalW} ${totalH}" width="${Math.min(480, totalW * 1.15)}" height="82" role="img" aria-label="Bündel-Darstellung">
          ${parts.join('')}
        </svg>
        <div class="geheimschrift-legend">
          <span>Platte = 100 (H)</span>
          <span>Stange = 10 (Z)</span>
          <span>Würfel = 1 (E)</span>
        </div>
      </div>
    `;
  }

  function renderTausenderfeldSVG(n) {
    const h = Math.floor(n / 100);
    const z = Math.floor((n % 100) / 10);
    const e = n % 10;

    const hasPartial = z > 0 || e > 0;
    const totalBlocks = Math.min(7, Math.max(4, h + (hasPartial ? 2 : 1)));
    const dotStep = 6;
    const halfGap = 3;
    const pad = 5;
    const blockSize = pad * 2 + 9 * dotStep + halfGap; // 67
    const blockGap = 7;
    const marginX = 10;
    const marginY = 8;
    const totalW = marginX * 2 + totalBlocks * blockSize + (totalBlocks - 1) * blockGap;
    const totalH = marginY * 2 + blockSize;

    const parts = [];
    // Leichter hellgrauer Hintergrundstreifen wie im Buch
    parts.push(`<rect x="2" y="2" width="${totalW - 4}" height="${totalH - 4}" rx="6" fill="#eceff3"/>`);

    function colEdge(bx, c) {
      if (c <= 0) return bx;
      if (c >= 10) return bx + blockSize;
      return bx + pad - 2.5 + c * dotStep + (c > 5 ? halfGap : c === 5 ? halfGap / 2 : 0);
    }
    function rowEdge(by, r) {
      if (r <= 0) return by;
      if (r >= 10) return by + blockSize;
      return by + pad - 2.5 + r * dotStep + (r > 5 ? halfGap : r === 5 ? halfGap / 2 : 0);
    }

    for (let b = 0; b < totalBlocks; b++) {
      const bx = marginX + b * (blockSize + blockGap);
      const by = marginY;
      // Weißes 100er-Feld + 5er-Hilfskreuz
      parts.push(`<rect x="${bx}" y="${by}" width="${blockSize}" height="${blockSize}" rx="2" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>`);
      const midX = bx + blockSize / 2;
      const midY = by + blockSize / 2;
      parts.push(`<line x1="${midX}" y1="${by + 1}" x2="${midX}" y2="${by + blockSize - 1}" stroke="#e2e8f0" stroke-width="0.9"/>`);
      parts.push(`<line x1="${bx + 1}" y1="${midY}" x2="${bx + blockSize - 1}" y2="${midY}" stroke="#e2e8f0" stroke-width="0.9"/>`);

      // 10 x 10 Punkte
      for (let r = 0; r < 10; r++) {
        const cy = by + pad + r * dotStep + (r >= 5 ? halfGap : 0);
        for (let c = 0; c < 10; c++) {
          const cx = bx + pad + c * dotStep + (c >= 5 ? halfGap : 0);
          const visible = b < h || (b === h && (r < z || (r === z && c < e)));
          const fill = visible ? '#d63636' : '#8a8580';
          parts.push(`<circle cx="${cx}" cy="${cy}" r="2.05" fill="${fill}"${visible ? '' : ' opacity="0.6"'}/>`);
        }
      }

      // Grauer Abdeckwinkel wie im Buch S. 14 / AH S. 12
      if (b === h && hasPartial) {
        const yTop = rowEdge(by, z);
        const yBot = rowEdge(by, z + 1);
        const xCut = colEdge(bx, e);
        if (e > 0) {
          parts.push(`<rect x="${xCut}" y="${yTop}" width="${bx + blockSize - xCut}" height="${yBot - yTop}" fill="rgba(71, 85, 105, 0.48)"/>`);
          if (z + 1 < 10) {
            parts.push(`<rect x="${bx}" y="${yBot}" width="${blockSize}" height="${by + blockSize - yBot}" fill="rgba(71, 85, 105, 0.48)"/>`);
          }
          // Klare Stufenlinie des Abdeckwinkels
          parts.push(`<polyline points="${bx},${by + blockSize} ${bx},${yBot} ${xCut},${yBot} ${xCut},${yTop} ${bx + blockSize},${yTop}" fill="none" stroke="#475569" stroke-width="1.3"/>`);
        } else {
          parts.push(`<rect x="${bx}" y="${yTop}" width="${blockSize}" height="${by + blockSize - yTop}" fill="rgba(71, 85, 105, 0.48)"/>`);
          parts.push(`<line x1="${bx}" y1="${yTop}" x2="${bx + blockSize}" y2="${yTop}" stroke="#475569" stroke-width="1.3"/>`);
        }
      } else if (b > h || (b === h && !hasPartial)) {
        parts.push(`<rect x="${bx}" y="${by}" width="${blockSize}" height="${blockSize}" rx="2" fill="rgba(71, 85, 105, 0.48)" stroke="#475569" stroke-width="1"/>`);
      }
    }

    return `
      <div class="tausenderfeld-box">
        <svg viewBox="0 0 ${totalW} ${totalH}" role="img" aria-label="Ausschnitt aus dem Tausenderfeld">
          ${parts.join('')}
        </svg>
        <div class="geheimschrift-legend">
          <span>1 volles Feld = 100 (H)</span>
          <span>1 volle Reihe = 10 (Z)</span>
          <span>1 Punkt = 1 (E)</span>
        </div>
      </div>
    `;
  }

  function genSteckbriefe(forceTricky) {
    const isEasy = currentDifficulty === 'easy';
    const mode = isEasy
      ? pick(['tausenderfeld', 'buendeln', 'geheimschrift', 'vertauscht', 'zerlegung', 'zahlwort'])
      : forceTricky
        ? pick(['vertauscht_null', 'geheimschrift', 'tausenderfeld', 'buendeln', 'zerlegung_null'])
        : pick(['tausenderfeld', 'buendeln', 'geheimschrift', 'vertauscht', 'vertauscht_null', 'zerlegung', 'zahlwort']);

    if (mode === 'tausenderfeld') {
      const h = isEasy ? randInt(1, 4) : randInt(1, 5);
      const zeroP = isEasy ? 0 : currentDifficulty === 'hard' ? 0.35 : 0.22;
      const z = Math.random() < zeroP ? 0 : randInt(1, isEasy ? 7 : 9);
      const e = Math.random() < zeroP ? 0 : randInt(1, isEasy ? 8 : 9);
      const num = h * 100 + z * 10 + e;
      return {
        topicId: 'steckbriefe',
        tag: 'Tausenderfeld',
        prompt: 'Welche Zahl ist am Tausenderfeld dargestellt? Trage sie in die Stellenwerttafel ein.',
        hint: 'Zähle zuerst die vollen roten Hunderterfelder (H), dann die vollen Zehnerreihen (Z) und zuletzt die einzelnen roten Punkte (E).',
        visualHtml: renderTausenderfeldSVG(num),
        type: 'hze_input',
        expected: { h, z, e, zahl: num },
        explain: `Es sind ${h} volle Hunderterfelder, ${z} volle Zehnerreihen und ${e} einzelne Punkte → ${num}.`
      };
    }

    if (mode === 'buendeln') {
      const h = randInt(1, 6);
      const z = Math.random() < 0.25 ? 0 : randInt(1, 8);
      const e = Math.random() < 0.2 ? 0 : randInt(1, 9);
      const num = h * 100 + z * 10 + e;
      return {
        topicId: 'steckbriefe',
        tag: 'Bündeln',
        prompt: 'Welche Zahl ist dargestellt? Trage sie in die Stellenwerttafel ein.',
        hint: 'Zähle zuerst die Hunderterplatten, dann die Zehnerstangen und dann die Einerwürfel. Fehlt etwas, schreibe eine 0!',
        visualHtml: renderBuendelSVG(num),
        type: 'hze_input',
        expected: { h, z, e, zahl: num },
        explain: `Es sind ${h} Hunderterplatten, ${z} Zehnerstangen und ${e} Einerwürfel → ${num}.`
      };
    }

    if (mode === 'geheimschrift') {
      const h = randInt(1, 9);
      const z = Math.random() < 0.25 ? 0 : randInt(1, 9);
      const e = Math.random() < 0.2 ? 0 : randInt(1, 9);
      const num = h * 100 + z * 10 + e;
      return {
        topicId: 'steckbriefe',
        tag: 'Stellenwerttafel',
        prompt: 'Trage die Zahl in die Stellenwerttafel ein.',
        hint: 'Zähle zuerst die roten Quadrate (Hunderter), dann die roten Striche (Zehner) und dann die Punkte (Einer). Fehlt etwas, schreibe eine 0!',
        visualHtml: renderGeheimschriftSVG(num),
        type: 'hze_input',
        expected: { h, z, e, zahl: num },
        explain: `Es sind ${h} Hunderter (□), ${z} Zehner (—) und ${e} Einer (•). Zusammen ergibt das ${num}.`
      };
    }

    if (mode === 'vertauscht_null' || mode === 'vertauscht') {
      const missingZero = mode === 'vertauscht_null';
      const h = randInt(1, 9);
      let z = randInt(1, 9);
      let e = randInt(1, 9);
      let cards = [];

      if (missingZero) {
        if (Math.random() < 0.5) {
          // Z fehlt -> z = 0 (z. B. H=2, E=8 -> 208)
          z = 0;
          cards = shuffle([
            { label: 'H', val: h },
            { label: 'E', val: e }
          ]);
        } else {
          // E fehlt -> e = 0 (z. B. Z=8, H=2 -> 280)
          e = 0;
          cards = shuffle([
            { label: 'H', val: h },
            { label: 'Z', val: z }
          ]);
        }
      } else {
        cards = shuffle([
          { label: 'H', val: h },
          { label: 'Z', val: z },
          { label: 'E', val: e }
        ]);
      }

      const num = h * 100 + z * 10 + e;
      const cardsHtml = `
        <div class="shuffled-cards">
          ${cards
            .map(
              (c) => `
            <div class="place-card">
              <div class="place-card-label">${c.label}</div>
              <div class="place-card-val num">${c.val}</div>
            </div>`
            )
            .join('')}
        </div>
      `;

      return {
        topicId: 'steckbriefe',
        tag: 'Wie heißt die Zahl?',
        prompt: 'Wie heißt die Zahl?',
        hint: 'Achte auf die richtige Reihenfolge: H – Z – E. Wenn eine Karte fehlt (z. B. kein Zehner oder kein Einer), steht an dieser Stelle eine 0!',
        visualHtml: cardsHtml,
        type: 'single_number',
        unit: '',
        expected: num,
        explain: `Sortiert nach H – Z – E: ${h} Hunderter, ${z} Zehner und ${e} Einer → ${num}.${
          missingZero ? ' Wichtig: Die fehlende Stelle bekommt eine 0!' : ''
        }`
      };
    }

    if (mode === 'zerlegung' || mode === 'zerlegung_null') {
      const h = randInt(1, 9);
      const z = mode === 'zerlegung_null' ? 0 : randInt(1, 9);
      const e = randInt(1, 9);
      const num = h * 100 + z * 10 + e;
      return {
        topicId: 'steckbriefe',
        tag: 'Zahl zerlegen',
        prompt: 'Zerlege die Zahl.',
        hint: 'Beispiel: 237 = 200 + 30 + 7. Wenn bei den Zehnern eine 0 steht, schreibe 0.',
        visualHtml: `
          <div class="steckbrief-frame">
            <div class="steckbrief-number-badge num">${num}</div>
            <div class="steckbrief-word">${zahlZuWort(num)}</div>
          </div>
        `,
        type: 'zerlegung',
        num,
        expected: { hVal: h * 100, zVal: z * 10, eVal: e },
        explain: `${num} = ${h * 100} + ${z * 10} + ${e}.`
      };
    }

    // Zahlwort -> Zahl
    const h = randInt(1, 9);
    const z = Math.random() < 0.35 ? 0 : randInt(1, 9);
    const e = Math.random() < 0.2 ? 0 : randInt(1, 9);
    const num = h * 100 + z * 10 + e;
    const wort = zahlZuWort(num);
    return {
      topicId: 'steckbriefe',
      tag: 'Steckbrief',
      prompt: 'Vervollständige den Steckbrief. Wie heißt die Zahl?',
      hint: 'Lies genau: Erst die Hunderter, dann die Einer und dann die Zehner (z. B. einhundertfünfundzwanzig = 125).',
      visualHtml: `
        <div class="steckbrief-frame">
          <div class="steckbrief-word" style="font-size:1.3rem;color:var(--ink);">${wort}</div>
        </div>
      `,
      type: 'single_number',
      unit: '',
      expected: num,
      explain: `„${wort}“ hat ${h} Hunderter, ${z} Zehner und ${e} Einer → ${num}.`
    };
  }

  /* ==========================================================================
     2. ZAHLENSTRAHL
     ========================================================================== */

  function genZahlenstrahl(forceTricky) {
    const isEasy = currentDifficulty === 'easy';
    const mode = isEasy
      ? pick(['pfeil', 'pfeil', 'schritte', 'vergleichen', 'ordnen'])
      : forceTricky
        ? pick(['pfeil', 'ordnen_desc', 'schritte'])
        : pick(['pfeil', 'pfeil', 'schritte', 'vergleichen', 'ordnen']);

    if (mode === 'schritte') {
      const stepType = isEasy
        ? pick([
            { name: 'Einerschritten', delta: 1 },
            { name: 'Zehnerschritten', delta: 10 },
            { name: 'Hunderterschritten', delta: 100 }
          ])
        : pick([
            { name: 'Einerschritten', delta: 1 },
            { name: 'Fünferschritten', delta: 5 },
            { name: 'Zehnerschritten', delta: 10 },
            { name: 'Fünfzigerschritten', delta: 50 },
            { name: 'Hunderterschritten', delta: 100 }
          ]);
      const back = Math.random() < 0.45;
      const d = back ? -stepType.delta : stepType.delta;
      let start;
      if (stepType.delta === 1) {
        start = back ? randInt(110, 990) : randInt(105, 985);
      } else if (stepType.delta === 5) {
        start = back ? randInt(25, 195) * 5 : randInt(20, 190) * 5;
      } else if (stepType.delta === 10) {
        start = back ? randInt(150, 980) : randInt(110, 940);
      } else if (stepType.delta === 50) {
        start = back ? randInt(250, 990) : randInt(50, 790);
      } else {
        start = back ? randInt(505, 995) : randInt(15, 595);
      }
      const seq = [start, start + d, start + 2 * d, start + 3 * d];
      return {
        topicId: 'zahlenstrahl',
        tag: 'In Schritten zählen',
        prompt: `Zähle in ${stepType.name} ${back ? 'rückwärts' : 'vorwärts'}. Welche Zahl fehlt?`,
        hint: `Immer ${back ? '−' : '+'} ${stepType.delta} rechnen!`,
        visualHtml: '',
        type: 'single_number',
        inlinePrefix: `${seq[0]}, ${seq[1]},`,
        inlineSuffix: `, ${seq[3]}`,
        unit: '',
        expected: seq[2],
        explain: `In ${stepType.name} (${back ? '−' : '+'} ${stepType.delta}): ${seq.join(', ')}.`
      };
    }

    if (mode === 'pfeil') {
      const startTen = randInt(10, 95) * 10;
      const minVal = startTen;
      const maxVal = startTen + 20;
      let target = randInt(minVal + 1, maxVal - 1);
      if (target % 10 === 0) target += pick([-2, -1, 1, 2]);
      const baseTen = Math.floor(target / 10) * 10;
      const stepsFromTen = target - baseTen;

      return {
        topicId: 'zahlenstrahl',
        tag: 'Zahlenstrahl',
        prompt: 'Auf welche Zahl zeigt der rote Pfeil?',
        hint: `Suche zuerst den Zehnerstrich links vom Pfeil (${baseTen}). Der mittlere Strich ist immer die 5 (${baseTen + 5}). Zähle die Einer-Striche genau ab!`,
        visualHtml: renderNumberLineSVG(minVal, maxVal, target, 10),
        type: 'single_number',
        unit: '',
        expected: target,
        explain: `Der rote Pfeil steht ${stepsFromTen} Striche rechts von ${baseTen} → ${target}.`
      };
    }

    if (mode === 'vergleichen') {
      let a, b;
      const variant = pick(['swap_ze', 'swap_hz', 'close', 'equal']);
      if (variant === 'swap_ze') {
        const h = randInt(1, 9);
        const z = randInt(1, 9);
        let e = randInt(0, 9);
        if (e === z) e = (z + 3) % 10;
        a = h * 100 + z * 10 + e;
        b = h * 100 + e * 10 + z;
      } else if (variant === 'swap_hz') {
        const h = randInt(1, 9);
        let z = randInt(1, 9);
        if (z === h) z = (h % 9) + 1;
        const e = randInt(0, 9);
        a = h * 100 + z * 10 + e;
        b = z * 100 + h * 10 + e;
      } else if (variant === 'equal') {
        a = randInt(105, 995);
        b = a;
      } else {
        a = randInt(110, 980);
        b = a + pick([-10, -8, -4, -1, 1, 4, 8, 10]);
      }
      if (Math.random() < 0.5) [a, b] = [b, a];
      const expected = a < b ? '<' : a > b ? '>' : '=';
      return {
        topicId: 'zahlenstrahl',
        tag: 'Zahlen vergleichen',
        prompt: '<, > oder =?',
        hint: 'Vergleiche immer von links nach rechts: erst die Hunderter, dann die Zehner, dann die Einer.',
        visualHtml: '',
        type: 'compare',
        left: a,
        right: b,
        expected,
        explain: `${a} ${expected} ${b}, weil ${
          expected === '=' ? 'beide Zahlen gleich groß sind' : `${Math.max(a, b)} größer ist als ${Math.min(a, b)}`
        }.`
      };
    }

    // Ordnen (inkl. gemischter 2-/3-stelliger Zahlen mit 0 wie im AH S. 16 #4b)
    const desc = mode === 'ordnen_desc' ? true : Math.random() < 0.5;
    let pool;
    if (Math.random() < 0.28) {
      const [a, b] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 2);
      pool = [
        a * 10 + b,
        b * 10 + a,
        a * 100 + b,
        a * 100 + b * 10,
        b * 100 + a,
        b * 100 + a * 10
      ];
    } else {
      const [d1, d2, d3] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
      pool = [
        d1 * 100 + d2 * 10 + d3,
        d1 * 100 + d3 * 10 + d2,
        d2 * 100 + d1 * 10 + d3,
        d2 * 100 + d3 * 10 + d1,
        d3 * 100 + d1 * 10 + d2,
        d3 * 100 + d2 * 10 + d1
      ];
    }
    const sortedAsc = shuffle(pool).slice(0, 5).sort((x, y) => x - y);
    const expected = desc ? sortedAsc.slice().reverse() : sortedAsc.slice();
    const tiles = shuffle(sortedAsc);

    return {
      topicId: 'zahlenstrahl',
      tag: 'Ordne nach der Größe',
      prompt: desc
        ? 'Ordne nach der Größe. Beginne mit der größten Zahl.'
        : 'Ordne nach der Größe. Beginne mit der kleinsten Zahl.',
      hint: desc
        ? 'Beginne mit der größten Zahl und werde immer kleiner.'
        : 'Beginne mit der kleinsten Zahl und werde immer größer.',
      visualHtml: '',
      type: 'order',
      direction: desc ? 'desc' : 'asc',
      tiles,
      expected,
      explain: `Richtige Reihenfolge (${desc ? 'größte zuerst' : 'kleinste zuerst'}): ${expected.join(', ')}.`
    };
  }

  /* ==========================================================================
     3. NACHBARZAHLEN, NACHBARZEHNER, NACHBARHUNDERTER
     ========================================================================== */

  function genNachbarzahlen(forceTricky) {
    const isEasy = currentDifficulty === 'easy';
    const mode = isEasy
      ? pick(['vn', 'nz', 'nh'])
      : forceTricky
        ? pick(['vn_tricky', 'vn_reverse'])
        : pick(['vn', 'vn_tricky', 'vn_reverse', 'nz', 'nh']);

    if (mode === 'vn_reverse') {
      const z = randInt(105, 995);
      const giveLeft = Math.random() < 0.5;
      if (giveLeft) {
        return {
          topicId: 'nachbarzahlen',
          tag: 'Vorgänger und Nachfolger',
          prompt: 'Ergänze die fehlenden Zahlen in der Tabelle.',
          hint: `Der Vorgänger (V) ist ${z - 1}. Zähle + 1 für Z und noch einmal + 1 für N.`,
          visualHtml: '',
          type: 'neighbors',
          givenPos: 'left',
          left: z - 1,
          leftLabel: 'V',
          centerLabel: 'Z',
          rightLabel: 'N',
          askCloser: false,
          expected: { center: z, right: z + 1 },
          explain: `V = ${z - 1} → Z = ${z}, N = ${z + 1}.`
        };
      }
      return {
        topicId: 'nachbarzahlen',
        tag: 'Vorgänger und Nachfolger',
        prompt: 'Ergänze die fehlenden Zahlen in der Tabelle.',
        hint: `Der Nachfolger (N) ist ${z + 1}. Zähle − 1 für Z und noch einmal − 1 für V.`,
        visualHtml: '',
        type: 'neighbors',
        givenPos: 'right',
        right: z + 1,
        leftLabel: 'V',
        centerLabel: 'Z',
        rightLabel: 'N',
        askCloser: false,
        expected: { left: z - 1, center: z },
        explain: `N = ${z + 1} → Z = ${z}, V = ${z - 1}.`
      };
    }

    if (mode === 'vn' || mode === 'vn_tricky') {
      let z;
      if (mode === 'vn_tricky') {
        const kind = pick(['h_exact', 'h_minus1', 'h_plus1', 'z_exact', 'z_minus1', 'z_plus1']);
        if (kind === 'h_exact') z = randInt(2, 9) * 100;
        else if (kind === 'h_minus1') z = randInt(2, 9) * 100 - 1;
        else if (kind === 'h_plus1') z = randInt(1, 9) * 100 + 1;
        else if (kind === 'z_exact') z = randInt(11, 98) * 10;
        else if (kind === 'z_minus1') z = randInt(11, 99) * 10 - 1;
        else z = randInt(11, 98) * 10 + 1;
      } else {
        z = randInt(102, 998);
      }
      return {
        topicId: 'nachbarzahlen',
        tag: 'Vorgänger und Nachfolger',
        prompt: 'Notiere Vorgänger (V) und Nachfolger (N).',
        hint: 'Vorgänger = 1 weniger (− 1). Nachfolger = 1 mehr (+ 1). Achte auf Zehner- und Hunderterübergänge (z. B. 899 → 900)!',
        visualHtml: '',
        type: 'neighbors',
        givenPos: 'center',
        center: z,
        leftLabel: 'V',
        centerLabel: 'Z',
        rightLabel: 'N',
        askCloser: false,
        expected: { left: z - 1, right: z + 1 },
        explain: `Vorgänger von ${z} ist ${z - 1}, Nachfolger ist ${z + 1}.`
      };
    }

    if (mode === 'nz') {
      if (Math.random() < 0.2) {
        // Glatte Zehnerzahl in der Mitte (Buch S. 19 #7: 720 -> 710 / 730)
        const z = randInt(12, 98) * 10;
        const left = z - 10;
        const right = z + 10;
        return {
          topicId: 'nachbarzahlen',
          tag: 'Nachbarzehner (NZ)',
          prompt: 'Notiere die beiden Nachbarzehner (NZ).',
          hint: `${z} ist selbst eine Zehnerzahl! Gehe einen Zehner zurück (− 10) und einen Zehner vor (+ 10).`,
          visualHtml: '',
          type: 'neighbors',
          givenPos: 'center',
          center: z,
          leftLabel: 'NZ',
          centerLabel: 'Z',
          rightLabel: 'NZ',
          askCloser: false,
          expected: { left, right },
          explain: `Die Nachbarzehner von ${z} sind ${left} (− 10) und ${right} (+ 10).`
        };
      }
      const tens = randInt(11, 98) * 10;
      const e = pick([1, 2, 3, 4, 6, 7, 8, 9]);
      const z = tens + e;
      const left = tens;
      const right = tens + 10;
      const closer = e < 5 ? 'left' : 'right';
      return {
        topicId: 'nachbarzahlen',
        tag: 'Nachbarzehner (NZ)',
        prompt: 'Notiere die Nachbarzehner (NZ). Welcher Zehner ist am nächsten?',
        hint: `${z} liegt zwischen ${left} und ${right}. Schau auf die Einerstelle (${e}), um zu sehen, welcher Zehner näher liegt.`,
        visualHtml: '',
        type: 'neighbors',
        givenPos: 'center',
        center: z,
        leftLabel: 'NZ',
        centerLabel: 'Z',
        rightLabel: 'NZ',
        askCloser: true,
        closerQuestion: 'Welcher Zehner ist am nächsten?',
        expected: { left, right, closer },
        explain: `${z} liegt zwischen ${left} und ${right}. ${closer === 'left' ? left : right} ist näher an ${z}.`
      };
    }

    // Nachbarhunderter (NH)
    if (Math.random() < 0.2) {
      // Glatte Hunderterzahl in der Mitte (AH S. 27 #3: 700 -> 600 / 800)
      const z = randInt(2, 9) * 100;
      const left = z - 100;
      const right = z + 100;
      return {
        topicId: 'nachbarzahlen',
        tag: 'Nachbarhunderter (NH)',
        prompt: 'Notiere die beiden Nachbarhunderter (NH).',
        hint: `${z} ist selbst eine Hunderterzahl! Gehe einen Hunderter zurück (− 100) und einen Hunderter vor (+ 100).`,
        visualHtml: '',
        type: 'neighbors',
        givenPos: 'center',
        center: z,
        leftLabel: 'NH',
        centerLabel: 'Z',
        rightLabel: 'NH',
        askCloser: false,
        expected: { left, right },
        explain: `Die Nachbarhunderter von ${z} sind ${left} (− 100) und ${right} (+ 100).`
      };
    }
    const hundreds = randInt(1, 8) * 100;
    let offset = randInt(1, 99);
    if (offset === 50) offset = pick([42, 48, 52, 58]);
    const z = hundreds + offset;
    const left = hundreds;
    const right = hundreds + 100;
    const closer = offset < 50 ? 'left' : 'right';
    return {
      topicId: 'nachbarzahlen',
      tag: 'Nachbarhunderter (NH)',
      prompt: 'Notiere die Nachbarhunderter (NH). Welcher Hunderter ist am nächsten?',
      hint: `${z} liegt zwischen ${left} und ${right}. Bis 49 ist der kleinere Hunderter näher, ab 51 der größere.`,
      visualHtml: '',
      type: 'neighbors',
      givenPos: 'center',
      center: z,
      leftLabel: 'NH',
      centerLabel: 'Z',
      rightLabel: 'NH',
      askCloser: true,
      closerQuestion: 'Welcher Hunderter ist am nächsten?',
      expected: { left, right, closer },
      explain: `${z} liegt zwischen ${left} und ${right}. ${closer === 'left' ? left : right} ist näher an ${z}.`
    };
  }

  /* ==========================================================================
     4. RUNDEN
     ========================================================================== */

  function genRunden(forceTricky) {
    const isEasy = currentDifficulty === 'easy';
    const mode = isEasy
      ? pick(['zehner', 'hunderter', 'rueckwaerts'])
      : forceTricky
        ? pick(['zehner_tricky', 'hunderter_tricky'])
        : pick(['zehner', 'zehner_tricky', 'hunderter', 'rueckwaerts']);

    if (mode === 'zehner' || mode === 'zehner_tricky') {
      const num = isEasy
        ? randInt(11, 88) * 10 + pick([1, 2, 3, 4, 6, 7, 8, 9])
        : mode === 'zehner_tricky'
          ? randInt(11, 98) * 10 + pick([4, 5, 8, 9])
          : randInt(101, 994);
      const rounded = Math.round(num / 10) * 10;
      const e = num % 10;
      return {
        topicId: 'runden',
        tag: 'Runde auf Zehner',
        prompt: 'Runde auf Zehner.',
        hint: `Ab 5 wird aufgerundet! Schau auf die Einerstelle (${e}): bei 0–4 abrunden, bei 5–9 aufrunden.`,
        visualHtml: '',
        type: 'single_number',
        inlinePrefix: `${num} ≈`,
        unit: '',
        expected: rounded,
        explain: `Bei ${num} steht an der Einerstelle eine ${e} → ${e >= 5 ? 'aufrunden' : 'abrunden'}: ${num} ≈ ${rounded}.`
      };
    }

    if (mode === 'hunderter' || mode === 'hunderter_tricky') {
      const num = mode === 'hunderter_tricky'
        ? randInt(1, 9) * 100 + pick([45, 48, 49, 50, 51, 52, 55, 82, 95, 97])
        : randInt(101, 994);
      const rounded = Math.round(num / 100) * 100;
      const z = Math.floor((num % 100) / 10);
      return {
        topicId: 'runden',
        tag: 'Runde auf Hunderter',
        prompt: 'Runde auf Hunderter.',
        hint: `Ab 5 wird aufgerundet! Schau auf die Zehnerstelle (${z}): bei 0–4 abrunden, bei 5–9 aufrunden.`,
        visualHtml: '',
        type: 'single_number',
        inlinePrefix: `${num} ≈`,
        unit: '',
        expected: rounded,
        explain: `Bei ${num} steht an der Zehnerstelle eine ${z} → ${z >= 5 ? 'aufrunden' : 'abrunden'}: ${num} ≈ ${rounded}.`
      };
    }

    // Rückwärts-Runden (AH S. 18 #4 — auf Zehner oder Hunderter)
    if (Math.random() < 0.45) {
      const targetH = randInt(2, 9) * 100;
      let offset = randInt(-50, 49);
      if (offset === 0) offset = 15;
      const correctVal = targetH + offset;
      const distractors = [
        targetH - randInt(51, 85),
        targetH + randInt(50, 65),
        targetH + randInt(68, 95)
      ];
      const options = shuffle([correctVal, ...distractors]);
      return {
        topicId: 'runden',
        tag: 'Welche Zahl könnte gerundet sein?',
        prompt: 'Welche Zahl könnte Anton gerundet haben?',
        hint: `Alle Zahlen von ${targetH - 50} bis ${targetH + 49} ergeben auf Hunderter gerundet ${targetH}.`,
        visualHtml: `<div style="text-align:center;"><span class="book-chip">gerundet auf Hunderter: ${targetH}</span></div>`,
        type: 'multiple_choice',
        options: options.map(String),
        expected: String(correctVal),
        explain: `${correctVal} ergibt auf Hunderter gerundet ${targetH} (Bereich: ${targetH - 50} bis ${targetH + 49}).`
      };
    }

    const targetTen = randInt(12, 97) * 10;
    const correctVal = targetTen + pick([-5, -4, -3, -2, -1, 1, 2, 3, 4]);
    const distractors = [
      targetTen - randInt(6, 9),
      targetTen + randInt(5, 8),
      targetTen + randInt(10, 15)
    ];
    const options = shuffle([correctVal, ...distractors]);
    return {
      topicId: 'runden',
      tag: 'Welche Zahl könnte gerundet sein?',
      prompt: 'Welche Zahl könnte Anton gerundet haben?',
      hint: `Alle Zahlen von ${targetTen - 5} bis ${targetTen + 4} ergeben auf Zehner gerundet ${targetTen}.`,
      visualHtml: `<div style="text-align:center;"><span class="book-chip">gerundet auf Zehner: ${targetTen}</span></div>`,
      type: 'multiple_choice',
      options: options.map(String),
      expected: String(correctVal),
      explain: `${correctVal} ergibt auf Zehner gerundet ${targetTen} (Bereich: ${targetTen - 5} bis ${targetTen + 4}).`
    };
  }

  /* ==========================================================================
     5. QUERSUMME
     ========================================================================== */

  function genQuersumme(forceTricky) {
    const isEasy = currentDifficulty === 'easy';
    const mode = isEasy
      ? pick(['qs_normal', 'qs_normal', 'rechnen_qs', 'finde_zahl'])
      : forceTricky
        ? pick(['qs_null', 'rechnen_qs'])
        : pick(['qs_normal', 'qs_null', 'rechnen_qs', 'finde_zahl']);

    if (mode === 'qs_null' || mode === 'qs_normal') {
      let num;
      if (mode === 'qs_null') {
        const zeroKind = pick(['z_zero', 'e_zero', 'two_digit', 'hundred']);
        if (zeroKind === 'z_zero') num = randInt(1, 9) * 100 + randInt(1, 9);
        else if (zeroKind === 'e_zero') num = randInt(1, 9) * 100 + randInt(1, 9) * 10;
        else if (zeroKind === 'two_digit') num = randInt(19, 99);
        else num = pick([100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]);
      } else {
        num = randInt(111, 999);
      }
      const digits = String(num).split('');
      const qs = quersumme(num);
      return {
        topicId: 'quersumme',
        tag: 'Quersumme berechnen',
        prompt: 'Berechne die Quersumme der Zahl.',
        hint: 'Zähle alle einzelnen Ziffern zusammen. Eine 0 bleibt + 0 (z. B. bei 102: 1 + 0 + 2 = 3).',
        visualHtml: '',
        type: 'single_number',
        inlinePrefix: `Qs von ${num}:`,
        unit: '',
        expected: qs,
        explain: `Qs von ${num}: ${digits.join(' + ')} = ${qs}.`
      };
    }

    if (mode === 'rechnen_qs') {
      const kind = pick(['add', 'sub', 'mul', 'div', 'hze']);
      let expr, res;
      if (kind === 'add') {
        const a = randInt(15, 65);
        const b = randInt(14, 99 - a);
        expr = `${a} + ${b}`;
        res = a + b;
      } else if (kind === 'sub') {
        const a = pick([80, 90, 100, randInt(55, 99)]);
        const b = randInt(12, a - 11);
        expr = `${a} − ${b}`;
        res = a - b;
      } else if (kind === 'mul') {
        const a = randInt(3, 9);
        const b = randInt(3, 9);
        expr = `${a} · ${b}`;
        res = a * b;
      } else if (kind === 'div') {
        const b = randInt(3, 10);
        res = randInt(2, 9);
        const a = res * b;
        expr = `${a} : ${b}`;
      } else {
        const h = randInt(1, 9) * 100;
        const z = randInt(1, 9) * 10;
        const e = randInt(1, 9);
        expr = `${h} + ${z} + ${e}`;
        res = h + z + e;
      }
      const qs = quersumme(res);
      return {
        topicId: 'quersumme',
        tag: 'Quersumme des Ergebnisses',
        prompt: 'Berechne die Quersumme des Ergebnisses.',
        hint: 'Rechne zuerst die Aufgabe aus und zähle dann alle Ziffern des Ergebnisses zusammen.',
        visualHtml: '',
        type: 'calc_and_qs',
        expr,
        expected: { res, qs },
        explain: `${expr} = ${res}. Qs von ${res}: ${String(res).split('').join(' + ')} = ${qs}.`
      };
    }

    // Passende Zahl zur Quersumme finden (bis Qs 23 wie Buch S. 21 #6)
    const targetQs = randInt(4, 23);
    return {
      topicId: 'quersumme',
      tag: 'Passende Zahl finden',
      prompt: 'Finde eine passende Zahl bis 1 000.',
      hint: `Überlege dir 2 oder 3 Ziffern, die zusammen ${targetQs} ergeben.`,
      visualHtml: `<div style="text-align:center;"><span class="book-chip">Qs ${targetQs}</span></div>`,
      type: 'custom_qs',
      targetQs,
      explain: `Jede Zahl zwischen 1 und 1000 mit der Quersumme ${targetQs} ist richtig.`
    };
  }

  /* ==========================================================================
     6. ZAHLENRÄTSEL & TAUSENDERTAFEL
     ========================================================================== */

  const RIDDLES = [
    {
      text: 'Meine Zahl liegt genau in der Mitte zwischen 700 und 800.',
      answer: 750,
      hint: 'Die Mitte zwischen 0 und 100 ist 50. Was liegt also genau zwischen 700 und 800?',
      explain: 'Genau in der Mitte zwischen 700 und 800 liegt 750.'
    },
    {
      text: 'Meine Zahl liegt zwischen 710 und 728. Der Einer ist 9.',
      answer: 719,
      hint: 'Schreibe dir die Zahlen zwischen 710 und 728 auf, die hinten eine 9 haben.',
      explain: 'Zwischen 710 und 728 endet nur 719 auf 9 (729 ist schon größer als 728).'
    },
    {
      text: 'Meine Zahl liegt zwischen 790 und 800. Zehner und Einer sind gleich.',
      answer: 799,
      hint: 'Alle Zahlen zwischen 790 und 800 haben den Zehner 9. Dann muss der Einer auch 9 sein!',
      explain: 'Zwischen 790 und 800 ist der Zehner 9 → mit gleichem Einer ist es 799.'
    },
    {
      text: 'Meine Zahl liegt genau in der Mitte zwischen 750 und 760.',
      answer: 755,
      hint: 'Welche Zahl steht genau zwischen 50 und 60?',
      explain: 'Genau in der Mitte zwischen 750 und 760 liegt 755.'
    },
    {
      text: 'Bei meiner Zahl ist der Hunderter um 2 größer als der Zehner und der Zehner um 2 größer als der Einer. Der Einer ist 3.',
      answer: 753,
      hint: 'Starte hinten beim Einer (3): Zehner = 3 + 2, Hunderter = Zehner + 2.',
      explain: 'Einer = 3, Zehner = 3 + 2 = 5, Hunderter = 5 + 2 = 7 → 753.'
    },
    {
      text: 'Bei meiner Zahl ist der Hunderter das Doppelte von 4, der Zehner die Hälfte von 6 und der Einer ist um 3 größer als der Zehner.',
      answer: 836,
      hint: 'Rechne Stelle für Stelle: H = 4 · 2, Z = 6 : 2, E = Z + 3.',
      explain: 'H = 8, Z = 3, E = 3 + 3 = 6 → 836.'
    },
    {
      text: 'Die gesuchte Zahl ist um 10 größer als die Hälfte von 1000.',
      answer: 510,
      hint: 'Was ist die Hälfte von 1000? Zähle danach noch 10 dazu!',
      explain: 'Die Hälfte von 1000 ist 500. 500 + 10 = 510.'
    },
    {
      text: 'Die gesuchte Zahl liegt zwischen 410 und 420. Zehner und Einer sind gleich.',
      answer: 411,
      hint: 'Alle Zahlen zwischen 410 und 420 haben den Zehner 1.',
      explain: 'Zehner = 1, Einer = 1 → 411.'
    },
    {
      text: 'Die gesuchte Zahl liegt zwischen 679 und 686 und hat 0 Einer.',
      answer: 680,
      hint: 'Welche Zehnerzahl liegt zwischen 679 und 686?',
      explain: 'Zwischen 679 und 686 liegt nur die Zehnerzahl 680 (mit 0 Einern).'
    },
    {
      text: 'Bei der gesuchten Zahl ist der Einer dreimal so groß wie der Hunderter und um 8 größer als der Zehner. (Tipp: Der Hunderter ist 3.)',
      answer: 319,
      hint: 'H = 3 → E = 3 · 3 = 9. Und E ist um 8 größer als Z, also Z = 9 − 8.',
      explain: 'H = 3, E = 3 · 3 = 9, Z = 9 − 8 = 1 → 319.'
    },
    {
      text: 'Tausendertafel-Rätsel: Welche Zahl steht 3 Felder links von 738?',
      answer: 735,
      hint: 'Ein Feld nach links bedeutet − 1. Drei Felder nach links bedeuten − 3.',
      explain: '738 − 3 = 735.'
    },
    {
      text: 'Tausendertafel-Rätsel: Welche Zahl steht 2 Felder über 763?',
      answer: 743,
      hint: 'Auf der Hunderter-/Tausendertafel bedeutet ein Feld nach oben immer − 10!',
      explain: '2 Felder nach oben = − 20. 763 − 20 = 743.'
    },
    {
      text: 'Tausendertafel-Rätsel: Welche Zahl steht 5 Felder unter 708?',
      answer: 758,
      hint: 'Ein Feld nach unten bedeutet immer + 10. Fünf Felder nach unten = + 50.',
      explain: '708 + 50 = 758.'
    }
  ];

  function renderTausendertafelHTML(baseHundred, targetNum, colorKey) {
    const corners = new Set([
      baseHundred + 1,
      baseHundred + 10,
      baseHundred + 91,
      baseHundred + 100
    ]);
    const cells = [];
    for (let i = 1; i <= 100; i++) {
      const val = baseHundred + i;
      if (val === targetNum) {
        cells.push(`<span class="tafel-cell target c-${colorKey}">?</span>`);
      } else if (corners.has(val)) {
        cells.push(`<span class="tafel-cell corner num">${val}</span>`);
      } else {
        cells.push('<span class="tafel-cell"></span>');
      }
    }
    return `
      <div class="tafel-wrap">
        <div class="tafel-grid" role="img" aria-label="Ausschnitt der Tausendertafel von ${baseHundred + 1} bis ${baseHundred + 100}">
          ${cells.join('')}
        </div>
      </div>
    `;
  }

  function genZahlenraetsel(forceTricky) {
    const isEasy = currentDifficulty === 'easy';
    const mode = isEasy
      ? pick(['tafel_bild', 'tafel_bild', 'mitte', 'bereich_einer', 'gleich_ze', 'tafel'])
      : forceTricky
        ? pick(['tafel_bild', 'tafel_bild', 'tafel', 'hze_kette', 'bereich_null', 'quersumme_raetsel'])
        : pick([
            'tafel_bild', 'tafel_bild', 'curated', 'mitte', 'bereich_einer',
            'gleich_ze', 'tafel', 'hze_kette', 'doppelt_haelfte', 'bereich_null', 'quersumme_raetsel'
          ]);

    if (mode === 'tafel_bild') {
      const baseHundred = Math.random() < 0.85 ? randInt(1, 9) * 100 : 0;
      const forbidden = new Set([1, 10, 91, 100]);
      let offset = randInt(2, 99);
      while (forbidden.has(offset)) offset = randInt(2, 99);
      const ans = baseHundred + offset;
      const row = Math.floor((offset - 1) / 10) + 1; // 1..10
      const col = ((offset - 1) % 10) + 1;           // 1..10
      const colorKey = pick(['red', 'blue', 'green', 'amber']);
      const rowStart = baseHundred + (row - 1) * 10 + 1;
      return {
        topicId: 'zahlenraetsel',
        tag: 'Tausendertafel',
        prompt: 'Welche Zahl ist auf der Tausendertafel verdeckt?',
        hint: `Jede Zeile hat 10 Zahlen (nach unten + 10, nach rechts + 1). Schau zuerst auf die Eckzahlen ${baseHundred + 1} und ${baseHundred + 100}!`,
        visualHtml: renderTausendertafelHTML(baseHundred, ans, colorKey),
        type: 'single_number',
        unit: '',
        tafelBase: baseHundred,
        tafelRow: row,
        tafelCol: col,
        expected: ans,
        explain: `Das Feld liegt in Zeile ${row} (beginnt bei ${rowStart}) und Spalte ${col} → ${ans}.`
      };
    }

    if (mode === 'curated') {
      const r = pick(RIDDLES);
      return {
        topicId: 'zahlenraetsel',
        tag: 'Zahlenrätsel',
        prompt: 'Löse das Zahlenrätsel.',
        hint: r.hint,
        visualHtml: `<div class="story-card">${r.text}</div>`,
        type: 'single_number',
        unit: '',
        expected: r.answer,
        explain: r.explain
      };
    }

    if (mode === 'mitte') {
      const isHundred = Math.random() < 0.5;
      if (isHundred) {
        const a = randInt(1, 8) * 100;
        const b = a + 100;
        const ans = a + 50;
        return {
          topicId: 'zahlenraetsel',
          tag: 'Zahlenrätsel',
          prompt: 'Löse das Zahlenrätsel.',
          hint: `Die Mitte zwischen 0 und 100 ist 50. Was liegt genau zwischen ${a} und ${b}?`,
          visualHtml: `<div class="story-card">Meine Zahl liegt genau in der Mitte zwischen ${a} und ${b}.</div>`,
          type: 'single_number',
          unit: '',
          expected: ans,
          explain: `Genau in der Mitte zwischen ${a} und ${b} liegt ${ans}.`
        };
      }
      const a = randInt(11, 98) * 10;
      const b = a + 10;
      const ans = a + 5;
      return {
        topicId: 'zahlenraetsel',
        tag: 'Zahlenrätsel',
        prompt: 'Löse das Zahlenrätsel.',
        hint: `Die Mitte zwischen 0 und 10 ist 5. Was liegt genau zwischen ${a} und ${b}?`,
        visualHtml: `<div class="story-card">Meine Zahl liegt genau in der Mitte zwischen ${a} und ${b}.</div>`,
        type: 'single_number',
        unit: '',
        expected: ans,
        explain: `Genau in der Mitte zwischen ${a} und ${b} liegt ${ans}.`
      };
    }

    if (mode === 'bereich_einer') {
      const base = randInt(12, 95) * 10;
      const e = randInt(1, 9);
      const ans = base + e;
      const low = base;
      const high = base + 10 + Math.max(0, e - 2);
      return {
        topicId: 'zahlenraetsel',
        tag: 'Zahlenrätsel',
        prompt: 'Löse das Zahlenrätsel.',
        hint: `Suche alle Zahlen zwischen ${low} und ${high}, die hinten die Ziffer ${e} haben.`,
        visualHtml: `<div class="story-card">Meine Zahl liegt zwischen ${low} und ${high}. Der Einer ist ${e}.</div>`,
        type: 'single_number',
        unit: '',
        expected: ans,
        explain: `Zwischen ${low} und ${high} endet nur ${ans} auf ${e}.`
      };
    }

    if (mode === 'gleich_ze') {
      const h = randInt(1, 9);
      const z = randInt(1, 9);
      const low = h * 100 + z * 10;
      const high = low + 10;
      const ans = h * 100 + z * 10 + z;
      return {
        topicId: 'zahlenraetsel',
        tag: 'Zahlenrätsel',
        prompt: 'Löse das Zahlenrätsel.',
        hint: `Alle Zahlen zwischen ${low} und ${high} haben den Zehner ${z}. Dann ist der Einer auch ${z}!`,
        visualHtml: `<div class="story-card">Die gesuchte Zahl liegt zwischen ${low} und ${high}. Zehner und Einer sind gleich.</div>`,
        type: 'single_number',
        unit: '',
        expected: ans,
        explain: `Hunderter = ${h}, Zehner = ${z}, Einer = ${z} → ${ans}.`
      };
    }

    if (mode === 'tafel') {
      const dir = pick(['links', 'rechts', 'ueber', 'unter']);
      if (dir === 'links') {
        const steps = randInt(2, 6);
        const start = randInt(1, 9) * 100 + randInt(1, 8) * 10 + randInt(steps + 1, 9);
        const ans = start - steps;
        return {
          topicId: 'zahlenraetsel',
          tag: 'Zahlenrätsel',
          prompt: 'Löse das Zahlenrätsel.',
          hint: `Ein Feld links auf der Tausendertafel bedeutet − 1, also rechne − ${steps}.`,
          visualHtml: `<div class="story-card">Tausendertafel: Welche Zahl steht ${steps} Felder links von ${start}?</div>`,
          type: 'single_number',
          unit: '',
          expected: ans,
          explain: `${start} − ${steps} = ${ans}.`
        };
      }
      if (dir === 'rechts') {
        const steps = randInt(2, 6);
        const start = randInt(1, 9) * 100 + randInt(1, 8) * 10 + randInt(1, 9 - steps);
        const ans = start + steps;
        return {
          topicId: 'zahlenraetsel',
          tag: 'Zahlenrätsel',
          prompt: 'Löse das Zahlenrätsel.',
          hint: `Ein Feld rechts auf der Tausendertafel bedeutet + 1, also rechne + ${steps}.`,
          visualHtml: `<div class="story-card">Tausendertafel: Welche Zahl steht ${steps} Felder rechts von ${start}?</div>`,
          type: 'single_number',
          unit: '',
          expected: ans,
          explain: `${start} + ${steps} = ${ans}.`
        };
      }
      if (dir === 'ueber') {
        const steps = randInt(1, 5);
        const start = randInt(1, 9) * 100 + randInt(steps, 9) * 10 + randInt(1, 9);
        const ans = start - steps * 10;
        return {
          topicId: 'zahlenraetsel',
          tag: 'Zahlenrätsel',
          prompt: 'Löse das Zahlenrätsel.',
          hint: `Ein Feld nach oben bedeutet − 10, also ${steps} Felder = − ${steps * 10}.`,
          visualHtml: `<div class="story-card">Tausendertafel: Welche Zahl steht ${steps} ${steps === 1 ? 'Feld' : 'Felder'} über ${start}?</div>`,
          type: 'single_number',
          unit: '',
          expected: ans,
          explain: `${start} − ${steps * 10} = ${ans}.`
        };
      }
      const steps = randInt(1, 5);
      const start = randInt(1, 8) * 100 + randInt(0, 9 - steps) * 10 + randInt(1, 9);
      const ans = start + steps * 10;
      return {
        topicId: 'zahlenraetsel',
        tag: 'Zahlenrätsel',
        prompt: 'Löse das Zahlenrätsel.',
        hint: `Ein Feld nach unten bedeutet + 10, also ${steps} Felder = + ${steps * 10}.`,
        visualHtml: `<div class="story-card">Tausendertafel: Welche Zahl steht ${steps} ${steps === 1 ? 'Feld' : 'Felder'} unter ${start}?</div>`,
        type: 'single_number',
        unit: '',
        expected: ans,
        explain: `${start} + ${steps * 10} = ${ans}.`
      };
    }

    if (mode === 'doppelt_haelfte') {
      if (Math.random() < 0.5) {
        const halfBase = pick([200, 400, 600, 800, 1000]);
        const delta = pick([5, 10, 15, 20, 25, 30, 40, 50]);
        const plus = Math.random() < 0.5;
        const half = halfBase / 2;
        const ans = plus ? half + delta : half - delta;
        return {
          topicId: 'zahlenraetsel',
          tag: 'Zahlenrätsel',
          prompt: 'Löse das Zahlenrätsel.',
          hint: `Die Hälfte von ${halfBase} ist ${half}. Rechne danach ${plus ? '+' : '−'} ${delta}.`,
          visualHtml: `<div class="story-card">Die gesuchte Zahl ist um ${delta} ${plus ? 'größer' : 'kleiner'} als die Hälfte von ${halfBase}.</div>`,
          type: 'single_number',
          unit: '',
          expected: ans,
          explain: `Die Hälfte von ${halfBase} ist ${half}. ${half} ${plus ? '+' : '−'} ${delta} = ${ans}.`
        };
      }
      const hBase = randInt(1, 4);
      const h = hBase * 2;
      const zBase = pick([2, 4, 6, 8]);
      const z = zBase / 2;
      const eDiff = randInt(1, 9 - z);
      const e = z + eDiff;
      const ans = h * 100 + z * 10 + e;
      return {
        topicId: 'zahlenraetsel',
        tag: 'Zahlenrätsel',
        prompt: 'Löse das Zahlenrätsel.',
        hint: `Rechne Stelle für Stelle: H = ${hBase} · 2, Z = ${zBase} : 2, E = Z + ${eDiff}.`,
        visualHtml: `<div class="story-card">Bei meiner Zahl ist der Hunderter das Doppelte von ${hBase}, der Zehner die Hälfte von ${zBase} und der Einer ist um ${eDiff} größer als der Zehner.</div>`,
        type: 'single_number',
        unit: '',
        expected: ans,
        explain: `H = ${h}, Z = ${z}, E = ${z} + ${eDiff} = ${e} → ${ans}.`
      };
    }

    if (mode === 'bereich_null') {
      const z = randInt(11, 98) * 10;
      const low = z - randInt(1, 8);
      const high = z + randInt(1, 8);
      return {
        topicId: 'zahlenraetsel',
        tag: 'Zahlenrätsel',
        prompt: 'Löse das Zahlenrätsel.',
        hint: `Welche Zehnerzahl (hinten eine 0) liegt zwischen ${low} und ${high}?`,
        visualHtml: `<div class="story-card">Die gesuchte Zahl liegt zwischen ${low} und ${high} und hat 0 Einer.</div>`,
        type: 'single_number',
        unit: '',
        expected: z,
        explain: `Zwischen ${low} und ${high} liegt genau die Zehnerzahl ${z} (mit 0 Einern).`
      };
    }

    if (mode === 'quersumme_raetsel') {
      // Wie AH S. 14 #3a-b: direkte H/Z/E-Angabe (oft mit 0 Zehnern oder 0 Einern)
      const h = randInt(1, 9);
      const z = Math.random() < 0.4 ? 0 : randInt(1, 9);
      const e = z === 0 ? randInt(1, 9) : Math.random() < 0.35 ? 0 : randInt(1, 9);
      const ans = h * 100 + z * 10 + e;
      return {
        topicId: 'zahlenraetsel',
        tag: 'Zahlenrätsel',
        prompt: 'Löse das Zahlenrätsel.',
        hint: `Setze der Reihe nach zusammen: ${h} Hunderter, ${z} Zehner und ${e} Einer.`,
        visualHtml: `<div class="story-card">Die gesuchte Zahl hat ${h} Hunderter, ${z} Zehner und ${e} Einer.</div>`,
        type: 'single_number',
        unit: '',
        expected: ans,
        explain: `${h} Hunderter, ${z} Zehner und ${e} Einer ergeben ${ans}.`
      };
    }

    // H/Z/E-Kettenrätsel (aufsteigend oder absteigend)
    const step = pick([1, 2, 3]);
    const ascending = Math.random() < 0.5;
    if (ascending) {
      const h = randInt(1, 9 - 2 * step);
      const z = h + step;
      const e = z + step;
      const ans = h * 100 + z * 10 + e;
      return {
        topicId: 'zahlenraetsel',
        tag: 'Zahlenrätsel',
        prompt: 'Löse das Zahlenrätsel.',
        hint: `Starte vorne beim Hunderter (${h}): Zehner = ${h} + ${step}, Einer = Zehner + ${step}.`,
        visualHtml: `<div class="story-card">Bei meiner Zahl ist der Zehner um ${step} größer als der Hunderter und der Einer um ${step} größer als der Zehner. Der Hunderter ist ${h}.</div>`,
        type: 'single_number',
        unit: '',
        expected: ans,
        explain: `H = ${h}, Z = ${z}, E = ${e} → ${ans}.`
      };
    }
    const e = randInt(1, 9 - 2 * step);
    const z = e + step;
    const h = z + step;
    const ans = h * 100 + z * 10 + e;
    return {
      topicId: 'zahlenraetsel',
      tag: 'Zahlenrätsel',
      prompt: 'Löse das Zahlenrätsel.',
      hint: `Starte hinten beim Einer (${e}): Zehner = ${e} + ${step}, Hunderter = Zehner + ${step}.`,
      visualHtml: `<div class="story-card">Bei meiner Zahl ist der Hunderter um ${step} größer als der Zehner und der Zehner um ${step} größer als der Einer. Der Einer ist ${e}.</div>`,
      type: 'single_number',
      unit: '',
      expected: ans,
      explain: `E = ${e}, Z = ${z}, H = ${h} → ${ans}.`
    };
  }

  /* ==========================================================================
     7. SACHAUFGABEN & GELD (inkl. Tabellen & Dividieren mit Rest)
     ========================================================================== */

  const SCHOOL_TABLE_HTML = `
    <div class="school-table-wrap">
      <table class="school-table table-math">
        <thead>
          <tr><th>Wiesenschule</th><th>1a</th><th>1b</th><th>2a</th><th>2b</th><th>3a</th><th>3b</th><th>4a</th><th>4b</th></tr>
        </thead>
        <tbody>
          <tr><td>Mädchen</td><td>9</td><td>12</td><td>10</td><td>8</td><td>6</td><td>11</td><td>7</td><td>4</td></tr>
          <tr><td>Jungen</td><td>9</td><td>6</td><td>11</td><td>12</td><td>13</td><td>6</td><td>8</td><td>11</td></tr>
          <tr><td>insgesamt</td><td>18</td><td>18</td><td>21</td><td>20</td><td>19</td><td>17</td><td>15</td><td>15</td></tr>
        </tbody>
      </table>
    </div>
  `;

  const WORD_PROBLEMS = [
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Leonie hat 140 € in ihrer Spardose. Sie wünscht sich eine neue Gitarre. Diese kostet 230 €. Wie viel Geld muss Leonie noch sparen?',
      unit: '€',
      answer: 90,
      hint: 'Rechne von 140 € bis 230 € (z. B. erst + 60 bis 200, dann + 30 bis 230).',
      explain: 'L: 230 € − 140 € = 90 €. A: Leonie muss noch 90 € sparen.'
    },
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Familie Wagner kauft einen neuen Fahrradanhänger. Der kostet 365 €. Papa gibt dem Verkäufer 400 €. Wie viel Euro bekommt er zurück?',
      unit: '€',
      answer: 35,
      hint: 'Ergänze von 365 € bis 400 €: erst + 5 bis 370, dann + 30 bis 400.',
      explain: 'L: 400 € − 365 € = 35 €. A: Er bekommt 35 € zurück.'
    },
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Emil möchte sich einen Roller kaufen. Dieser kostet 120 €. Emil hat schon die Hälfte gespart und bekommt noch 20 € von Oma. Wie viel Euro fehlen ihm noch?',
      unit: '€',
      answer: 40,
      hint: 'Die Hälfte von 120 € ist 60 €. Plus 20 € von Oma = 80 €. Wie viel fehlt bis 120 €?',
      explain: 'L: 60 € + 20 € = 80 €; 120 € − 80 € = 40 €. A: Ihm fehlen noch 40 €.'
    },
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Theo hat von seinen 21 € Taschengeld ein Schnitzmesser für 11 € und Schutzhandschuhe für 9 € gekauft. Wie viel Geld hat er übrig?',
      unit: '€',
      answer: 1,
      hint: 'Rechne erst zusammen, wie viel er ausgibt (11 € + 9 €), und ziehe das von 21 € ab.',
      explain: 'L: 11 € + 9 € = 20 €; 21 € − 20 € = 1 €. A: Er hat 1 € übrig.'
    },
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Ida möchte sich von ihrem Taschengeld ein neues Skateboard für 34 € kaufen. Sie hat 15 € gespart. Ihr Opa gibt ihr noch 17 € dazu. Wie viel Euro fehlen ihr noch?',
      unit: '€',
      answer: 2,
      hint: 'Rechne erst aus, wie viel Geld Ida zusammen hat: 15 € + 17 €.',
      explain: 'L: 15 € + 17 € = 32 €; 34 € − 32 € = 2 €. A: Ihr fehlen noch 2 €.'
    },
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Merle hat in ihrem Sparschwein 934 Cent. Ihr Bruder Fritz hat 8,66 Euro. Wie viel Cent hat Merle mehr gespart?',
      unit: 'Cent',
      answer: 68,
      hint: 'Wandle zuerst um: 8,66 Euro = 866 Cent. Rechne dann 934 Cent − 866 Cent.',
      explain: 'L: 8,66 € = 866 Cent; 934 − 866 = 68 Cent. A: Merle hat 68 Cent mehr gespart.'
    },
    {
      tag: 'Sachaufgabe mit Tabelle',
      text: 'Wiesenschule: Wie viele Kinder sind insgesamt in den Klassen 3 und 4?',
      extraHtml: SCHOOL_TABLE_HTML,
      unit: 'Kinder',
      answer: 66,
      hint: 'Lies in der Zeile „insgesamt“ alle vier Spalten ab: 3a (19), 3b (17), 4a (15) und 4b (15).',
      explain: 'L: 19 + 17 + 15 + 15 = 66. A: Es sind 66 Kinder.'
    },
    {
      tag: 'Sachaufgabe mit Tabelle',
      text: 'Wiesenschule: Wie viele Jungen sind insgesamt in Klasse 3?',
      extraHtml: SCHOOL_TABLE_HTML,
      unit: 'Jungen',
      answer: 19,
      hint: 'Lies in der Zeile „Jungen“ die Spalten 3a und 3b ab.',
      explain: 'L: 13 + 6 = 19. A: Es sind 19 Jungen.'
    }
  ];

  function genSachaufgaben(forceTricky) {
    const mode = forceTricky
      ? pick(['story', 'story_gen', 'div_rest'])
      : pick(['story', 'story_gen', 'geld_zaehlen', 'ergaenzen', 'div_rest']);

    if (mode === 'story') {
      const p = pick(WORD_PROBLEMS);
      return {
        topicId: 'sachaufgaben',
        tag: p.tag,
        prompt: 'Löse die Sachaufgabe.',
        hint: p.hint,
        visualHtml: `<div class="story-card">${p.text}${p.extraHtml || ''}</div>`,
        type: 'single_number',
        unit: p.unit,
        expected: p.answer,
        explain: p.explain
      };
    }

    if (mode === 'story_gen') {
      const names = ['Mia', 'Ben', 'Lina', 'Noah', 'Emma', 'Paul', 'Hannah', 'Jonas', 'Clara', 'Leo'];
      const items = [
        ['ein Fahrrad', 280, 420],
        ['einen Roller', 120, 210],
        ['eine Gitarre', 160, 260],
        ['ein Skateboard', 45, 95],
        ['einen Schulranzen', 110, 190],
        ['einen Fußball', 30, 70],
        ['Inlineskates', 70, 140]
      ];
      const kind = pick(['sparen', 'rueckgeld', 'einkauf', 'cent_euro', 'haelfte_sparen', 'tabelle_gen']);
      const name = pick(names);

      if (kind === 'sparen') {
        const [item, minP, maxP] = pick(items);
        const price = randInt(Math.floor(minP / 5), Math.floor(maxP / 5)) * 5;
        const saved = randInt(Math.floor(price / 10), Math.floor((price - 15) / 5)) * 5;
        const diff = price - saved;
        return {
          topicId: 'sachaufgaben',
          tag: 'Sachaufgabe mit Geld',
          prompt: 'Löse die Sachaufgabe.',
          hint: `Ergänze von ${saved} € bis ${price} €.`,
          visualHtml: `<div class="story-card">${name} hat ${saved} € gespart und möchte ${item} für ${price} € kaufen. Wie viel Euro muss ${name} noch sparen?</div>`,
          type: 'single_number',
          unit: '€',
          expected: diff,
          explain: `L: ${price} € − ${saved} € = ${diff} €. A: ${name} muss noch ${diff} € sparen.`
        };
      }

      if (kind === 'rueckgeld') {
        const families = ['Familie Becker', 'Familie Klein', 'Familie Weber', 'Familie Meyer', 'Familie Schulz'];
        const paid = pick([100, 200, 300, 400, 500]);
        const cost = paid - randInt(3, 19) * 5;
        const change = paid - cost;
        return {
          topicId: 'sachaufgaben',
          tag: 'Sachaufgabe mit Geld',
          prompt: 'Löse die Sachaufgabe.',
          hint: `Rechne von ${cost} € bis ${paid} €.`,
          visualHtml: `<div class="story-card">${pick(families)} kauft ein Geschenk für ${cost} € und bezahlt mit ${paid} €. Wie viel Euro gibt es zurück?</div>`,
          type: 'single_number',
          unit: '€',
          expected: change,
          explain: `L: ${paid} € − ${cost} € = ${change} €. A: Es gibt ${change} € zurück.`
        };
      }

      if (kind === 'cent_euro') {
        const euroWhole = randInt(3, 8);
        const euroCents = randInt(10, 89);
        const lowerCents = euroWhole * 100 + euroCents;
        const diff = randInt(12, 95);
        const higherCents = lowerCents + diff;
        const euroStr = `${euroWhole},${String(euroCents).padStart(2, '0')}`;
        return {
          topicId: 'sachaufgaben',
          tag: 'Sachaufgabe mit Geld',
          prompt: 'Löse die Sachaufgabe.',
          hint: `Wandle zuerst um: ${euroStr} Euro = ${lowerCents} Cent. Rechne dann ${higherCents} Cent − ${lowerCents} Cent.`,
          visualHtml: `<div class="story-card">${name} hat ${higherCents} Cent im Sparschwein. Im Geldbeutel liegen ${euroStr} Euro. Wie viel Cent sind im Sparschwein mehr?</div>`,
          type: 'single_number',
          unit: 'Cent',
          expected: diff,
          explain: `L: ${euroStr} € = ${lowerCents} Cent; ${higherCents} − ${lowerCents} = ${diff} Cent. A: Es sind ${diff} Cent mehr.`
        };
      }

      if (kind === 'haelfte_sparen') {
        const price = pick([80, 100, 120, 140, 160, 180, 200, 220, 240]);
        const half = price / 2;
        const gift = randInt(2, Math.floor((half - 10) / 5)) * 5;
        const missing = price - (half + gift);
        return {
          topicId: 'sachaufgaben',
          tag: 'Sachaufgabe mit Geld',
          prompt: 'Löse die Sachaufgabe.',
          hint: `Die Hälfte von ${price} € ist ${half} €. Plus ${gift} € von Oma = ${half + gift} €. Wie viel fehlt bis ${price} €?`,
          visualHtml: `<div class="story-card">${name} wünscht sich ein neues Geschenk für ${price} €. Die Hälfte ist schon gespart und von Oma gibt es noch ${gift} € dazu. Wie viel Euro fehlen noch?</div>`,
          type: 'single_number',
          unit: '€',
          expected: missing,
          explain: `L: ${half} € + ${gift} € = ${half + gift} €; ${price} € − ${half + gift} € = ${missing} €. A: Es fehlen noch ${missing} €.`
        };
      }

      if (kind === 'tabelle_gen') {
        const classes = ['1a', '1b', '2a', '2b', '3a', '3b', '4a', '4b'];
        const girls = [9, 12, 10, 8, 6, 11, 7, 4];
        const boys = [9, 6, 11, 12, 13, 6, 8, 11];
        const totals = [18, 18, 21, 20, 19, 17, 15, 15];
        const rowKind = pick([
          { label: 'Mädchen', unit: 'Mädchen', arr: girls },
          { label: 'Jungen', unit: 'Jungen', arr: boys },
          { label: 'insgesamt', unit: 'Kinder', arr: totals }
        ]);
        const idxs = shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 2).sort((a, b) => a - b);
        const c1 = classes[idxs[0]];
        const c2 = classes[idxs[1]];
        const v1 = rowKind.arr[idxs[0]];
        const v2 = rowKind.arr[idxs[1]];
        const sum = v1 + v2;
        const noun = rowKind.label === 'insgesamt' ? 'Kinder' : rowKind.label;
        return {
          topicId: 'sachaufgaben',
          tag: 'Sachaufgabe mit Tabelle',
          prompt: 'Löse die Sachaufgabe.',
          hint: `Lies in der Zeile „${rowKind.label}“ die Spalten ${c1} (${v1}) und ${c2} (${v2}) ab und zähle sie zusammen.`,
          visualHtml: `<div class="story-card">Wiesenschule: Wie viele ${noun} sind zusammen in den Klassen ${c1} und ${c2}?${SCHOOL_TABLE_HTML}</div>`,
          type: 'single_number',
          unit: rowKind.unit,
          expected: sum,
          explain: `L: ${v1} + ${v2} = ${sum}. A: Es sind ${sum} ${rowKind.unit}.`
        };
      }

      const budget = randInt(30, 90);
      const a = randInt(8, Math.floor(budget / 2) - 2);
      const b = randInt(5, Math.floor(budget / 2) - 2);
      const rest = budget - (a + b);
      return {
        topicId: 'sachaufgaben',
        tag: 'Sachaufgabe mit Geld',
        prompt: 'Löse die Sachaufgabe.',
        hint: `Zähle zuerst ${a} € + ${b} € zusammen und ziehe das von ${budget} € ab.`,
        visualHtml: `<div class="story-card">${name} hat ${budget} € dabei und kauft ein Buch für ${a} € und ein Spiel für ${b} €. Wie viel Euro bleiben übrig?</div>`,
        type: 'single_number',
        unit: '€',
        expected: rest,
        explain: `L: ${a} € + ${b} € = ${a + b} €; ${budget} € − ${a + b} € = ${rest} €. A: Es bleiben ${rest} € übrig.`
      };
    }

    if (mode === 'geld_zaehlen') {
      const bills = [];
      const coins = [];
      const n200 = randInt(0, 2);
      const n100 = randInt(0, 2);
      const n50 = randInt(0, 2);
      const n20 = randInt(0, 2);
      const n10 = randInt(0, 2);
      const n5 = randInt(0, 1);
      for (let i = 0; i < n200; i++) bills.push(200);
      for (let i = 0; i < n100; i++) bills.push(100);
      for (let i = 0; i < n50; i++) bills.push(50);
      for (let i = 0; i < n20; i++) bills.push(20);
      for (let i = 0; i < n10; i++) bills.push(10);
      for (let i = 0; i < n5; i++) bills.push(5);
      if (bills.length === 0) bills.push(100, 50);
      const n2 = randInt(0, 3);
      const n1 = randInt(0, 2);
      for (let i = 0; i < n2; i++) coins.push(2);
      for (let i = 0; i < n1; i++) coins.push(1);

      const total =
        bills.reduce((a, b) => a + b, 0) + coins.reduce((a, b) => a + b, 0);
      const tray = `
        <div class="money-tray" style="justify-content:center;margin-top:0;">
          ${bills.map((b) => `<span class="money-bill bill-${b}">${b} €</span>`).join('')}
          ${coins.map((c) => `<span class="money-coin">${c} €</span>`).join('')}
        </div>
      `;
      return {
        topicId: 'sachaufgaben',
        tag: 'Mit Geld rechnen',
        prompt: 'Wie viel Geld ist es?',
        hint: 'Zähle von den großen Scheinen zu den kleinen Münzen.',
        visualHtml: `<div class="story-card">${tray}</div>`,
        type: 'single_number',
        unit: '€',
        expected: total,
        explain: `Alle Scheine (${bills.join(' + ')}) und Münzen (${coins.length ? coins.join(' + ') : '0'}) ergeben ${total} €.`
      };
    }

    if (mode === 'ergaenzen') {
      const toThousand = Math.random() < 0.45;
      let start, goal;
      if (toThousand) {
        goal = 1000;
        start = randInt(11, 95) * 10;
      } else {
        const h = randInt(2, 9);
        goal = h * 100;
        start = (h - 1) * 100 + randInt(1, 9) * 10;
      }
      const diff = goal - start;
      return {
        topicId: 'sachaufgaben',
        tag: 'Ergänzen',
        prompt: 'Ergänze.',
        hint: goal === 1000
          ? `Ergänze erst zum nächsten Hunderter (${Math.ceil(start / 100) * 100} €) und dann weiter bis 1000 €.`
          : `Wie viele Zehner fehlen von ${start} € bis ${goal} €?`,
        visualHtml: '',
        type: 'single_number',
        inlinePrefix: `${start} € +`,
        inlineSuffix: `€ = ${goal} €`,
        unit: '',
        expected: diff,
        explain: `${start} € + ${diff} € = ${goal} €.`
      };
    }

    // Dividieren mit Rest (AH S. 9 #2 — inkl. Aufgaben ohne Rest: R 0)
    const isEasy = currentDifficulty === 'easy';
    const divisors = isEasy ? [2, 3, 4, 5] : currentDifficulty === 'hard' ? [6, 7, 8, 9] : [3, 4, 5, 6, 7, 8, 9];
    const div = pick(divisors);
    const q = isEasy ? randInt(2, 6) : randInt(2, 9);
    const r = Math.random() < (isEasy ? 0.1 : 0.22) ? 0 : randInt(1, div - 1);
    const dividend = q * div + r;
    return {
      topicId: 'sachaufgaben',
      tag: 'Dividieren mit Rest',
      prompt: 'Rechne. Wo bleibt ein Rest?',
      hint: `Überlege mit der ${div}er-Reihe: Wie oft passt die ${div} ganz in die ${dividend}? Bleibt ein Rest übrig (sonst 0)?`,
      visualHtml: '',
      type: 'div_rest',
      expr: `${dividend} : ${div}`,
      expected: { q, r },
      explain:
        r === 0
          ? `${q} · ${div} = ${dividend}. Kein Rest (R 0) → ${dividend} : ${div} = ${q} R 0.`
          : `${q} · ${div} = ${q * div}. Rest ${r} → ${dividend} : ${div} = ${q} R ${r}.`
    };
  }

  /* ==========================================================================
     8. EINMALEINSTRAINER (AH S. 27 #4)
     ========================================================================== */

  function genEinmaleins(forceTricky) {
    const isEasy = currentDifficulty === 'easy';
    const mode = isEasy
      ? pick(['mal_normal', 'geteil_normal'])
      : forceTricky
        ? pick(['mal_spezial', 'geteil_spezial', 'mal_knifflig', 'geteil_knifflig'])
        : pick(['mal_normal', 'mal_normal', 'geteil_normal', 'geteil_normal', 'mal_spezial', 'geteil_spezial']);

    if (mode === 'mal_normal' || mode === 'mal_knifflig') {
      let a, b;
      if (isEasy) {
        a = randInt(2, 9);
        b = pick([2, 3, 4, 5, 10]);
        if (Math.random() < 0.5) { const tmp = a; a = b; b = tmp; }
      } else if (mode === 'mal_knifflig') {
        const pair = pick([
          [6, 7], [7, 6], [6, 8], [8, 6], [6, 9], [9, 6],
          [7, 8], [8, 7], [7, 9], [9, 7], [8, 9], [9, 8],
          [7, 7], [8, 8], [9, 9], [4, 8], [8, 4], [4, 7], [7, 4]
        ]);
        a = pair[0];
        b = pair[1];
      } else {
        a = randInt(2, 9);
        b = randInt(2, 9);
      }
      const ans = a * b;
      return {
        topicId: 'einmaleins',
        tag: 'Einmaleins (·)',
        prompt: 'Rechne im Kopf.',
        hint: `Gehe die ${b}er-Reihe ${a} Schritte hoch (oder nutze die Tauschaufgabe ${b} · ${a}).`,
        visualHtml: '',
        type: 'single_number',
        inlinePrefix: `${a} · ${b} =`,
        unit: '',
        einmaleinsOp: 'mul',
        einmaleinsA: a,
        einmaleinsB: b,
        expected: ans,
        explain: `${a} · ${b} = ${ans}.`
      };
    }

    if (mode === 'mal_spezial') {
      const kind = pick(['null', 'eins', 'zehn']);
      let a, b, hint;
      if (kind === 'null') {
        const other = randInt(1, 10);
        if (Math.random() < 0.5) { a = other; b = 0; } else { a = 0; b = other; }
        hint = 'Merke: Jede Zahl mal 0 ergibt immer 0!';
      } else if (kind === 'eins') {
        const other = randInt(2, 10);
        if (Math.random() < 0.5) { a = 1; b = other; } else { a = other; b = 1; }
        hint = 'Merke: Mal 1 bleibt die Zahl genau gleich!';
      } else {
        const other = randInt(2, 10);
        if (Math.random() < 0.5) { a = other; b = 10; } else { a = 10; b = other; }
        hint = 'Merke: Bei mal 10 hängst du einfach eine 0 hinten an!';
      }
      const ans = a * b;
      return {
        topicId: 'einmaleins',
        tag: 'Einmaleins (·)',
        prompt: 'Rechne im Kopf.',
        hint,
        visualHtml: '',
        type: 'single_number',
        inlinePrefix: `${a} · ${b} =`,
        unit: '',
        einmaleinsOp: 'mul',
        einmaleinsA: a,
        einmaleinsB: b,
        expected: ans,
        explain: `${a} · ${b} = ${ans}.`
      };
    }

    if (mode === 'geteil_spezial') {
      const kind = pick(['null_durch', 'durch_eins', 'durch_sich', 'durch_zehn']);
      let dividend, div, ans, hint;
      if (kind === 'null_durch') {
        div = randInt(2, 10);
        dividend = 0;
        ans = 0;
        hint = `Wenn du 0 an ${div} Kinder verteilst, bekommt jedes Kind 0!`;
      } else if (kind === 'durch_eins') {
        dividend = randInt(2, 10);
        div = 1;
        ans = dividend;
        hint = 'Merke: Geteilt durch 1 verändert die Zahl nicht!';
      } else if (kind === 'durch_sich') {
        dividend = randInt(2, 10);
        div = dividend;
        ans = 1;
        hint = `Wie oft passt die ${div} in die ${dividend}? Genau 1-mal!`;
      } else {
        ans = randInt(2, 10);
        div = 10;
        dividend = ans * 10;
        hint = `Umkehraufgabe: ? · 10 = ${dividend}.`;
      }
      return {
        topicId: 'einmaleins',
        tag: 'Einsdurcheins (:)',
        prompt: 'Rechne im Kopf.',
        hint,
        visualHtml: '',
        type: 'single_number',
        inlinePrefix: `${dividend} : ${div} =`,
        unit: '',
        einmaleinsOp: 'div',
        einmaleinsA: dividend,
        einmaleinsB: div,
        expected: ans,
        explain: `${dividend} : ${div} = ${ans}, denn ${ans} · ${div} = ${dividend}.`
      };
    }

    // geteil_normal oder geteil_knifflig
    let div, q;
    if (isEasy) {
      div = pick([2, 3, 4, 5, 10]);
      q = randInt(2, 9);
    } else if (mode === 'geteil_knifflig') {
      const pair = pick([
        [8, 8], [9, 9], [6, 9], [9, 6], [7, 8], [8, 7],
        [7, 9], [9, 7], [6, 7], [7, 6], [6, 8], [8, 6], [7, 7]
      ]);
      div = pair[0];
      q = pair[1];
    } else {
      div = randInt(2, 9);
      q = randInt(2, 9);
    }
    const dividend = div * q;
    return {
      topicId: 'einmaleins',
      tag: 'Einsdurcheins (:)',
      prompt: 'Rechne im Kopf.',
      hint: `Nutze die Umkehraufgabe: ? · ${div} = ${dividend}.`,
      visualHtml: '',
      type: 'single_number',
      inlinePrefix: `${dividend} : ${div} =`,
      unit: '',
      einmaleinsOp: 'div',
      einmaleinsA: dividend,
      einmaleinsB: div,
      expected: q,
      explain: `${dividend} : ${div} = ${q}, denn ${q} · ${div} = ${dividend}.`
    };
  }

  /* ==========================================================================
     Vorgerechnete Buch-Beispiele (Hilfe wie im Mathebuch)
     ========================================================================== */

  const WORKED_EXAMPLES = {
    'Stellenwerttafel': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">1 □ · 5 — · 2 •</div>
        <div class="ex-mini-table">
          <span class="hd">H</span><span class="hd">Z</span><span class="hd">E</span>
          <span>1</span><span>5</span><span>2</span>
        </div>
        <div style="margin-top:0.25rem;">Zahl: <strong>152</strong></div>
      </div>`,
    'Wie heißt die Zahl?': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">Karten [Z: 8] und [H: 2] → Einer fehlt → <strong>0</strong></div>
        <div class="ex-mini-table">
          <span class="hd">H</span><span class="hd">Z</span><span class="hd">E</span>
          <span>2</span><span>8</span><span>0</span>
        </div>
        <div style="margin-top:0.25rem;">Zahl: <strong>280</strong> · Bei [H: 2] und [E: 8] → <strong>208</strong></div>
      </div>`,
    'Zahl zerlegen': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">237 = 200 + 30 + 7</div>
        <div class="ex-row">708 = 700 + 0 + 8</div>
      </div>`,
    'Steckbrief': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">einhundertfünfundzwanzig → 1 H, 2 Z, 5 E → <strong>125</strong></div>
        <div class="ex-row">siebenhundertacht → 7 H, 0 Z, 8 E → <strong>708</strong></div>
      </div>`,
    'Zahlenstrahl': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div>1. Zehnerstrich links suchen (z. B. <strong>270</strong>)</div>
        <div>2. Der mittelgroße Strich ist die <strong>5</strong> (<strong>275</strong>)</div>
        <div>3. Einer-Striche genau weiterzählen: 276, <strong>277</strong></div>
      </div>`,
    'Zahlen vergleichen': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">330 &gt; 303 &nbsp;(H gleich, aber 3 Z &gt; 0 Z)</div>
        <div class="ex-row">492 &lt; 496 &nbsp;(H und Z gleich, 2 E &lt; 6 E)</div>
      </div>`,
    'Ordne nach der Größe': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div>Kleinste zuerst: <strong>147, 174, 417</strong></div>
        <div>Größte zuerst: <strong>417, 174, 147</strong></div>
      </div>`,
    'Vorgänger und Nachfolger': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-mini-table">
          <span class="hd">V</span><span class="hd">Z</span><span class="hd">N</span>
          <span>716</span><span>717</span><span>718</span>
          <span>899</span><span>900</span><span>901</span>
        </div>
      </div>`,
    'Nachbarzehner (NZ)': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-mini-table">
          <span class="hd">NZ</span><span class="hd">Z</span><span class="hd">NZ</span>
          <span>710</span><span>717</span><span class="hl">720</span>
        </div>
        <div style="margin-top:0.25rem;">720 ist näher an 717 (nur 3 entfernt).</div>
      </div>`,
    'Nachbarhunderter (NH)': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-mini-table">
          <span class="hd">NH</span><span class="hd">Z</span><span class="hd">NH</span>
          <span class="hl">700</span><span>717</span><span>800</span>
        </div>
        <div style="margin-top:0.25rem;">700 ist näher an 717 (nur 17 entfernt).</div>
      </div>`,
    'Runde auf Zehner': `
      <div class="worked-example">
        <div class="worked-example-label">Merkregel &amp; Beispiel aus dem Buch</div>
        <div>Einer <strong>0, 1, 2, 3, 4</strong> → abrunden · <strong>5, 6, 7, 8, 9</strong> → aufrunden</div>
        <div class="ex-row" style="margin-top:0.25rem;">273 ≈ 270 &nbsp;·&nbsp; 278 ≈ 280 &nbsp;·&nbsp; 189 ≈ 190</div>
      </div>`,
    'Runde auf Hunderter': `
      <div class="worked-example">
        <div class="worked-example-label">Merkregel &amp; Beispiel aus dem Buch</div>
        <div>Zehner <strong>0, 1, 2, 3, 4</strong> → abrunden · <strong>5, 6, 7, 8, 9</strong> → aufrunden</div>
        <div class="ex-row" style="margin-top:0.25rem;">248 ≈ 200 &nbsp;·&nbsp; 250 ≈ 300 &nbsp;·&nbsp; 397 ≈ 400</div>
      </div>`,
    'Welche Zahl könnte gerundet sein?': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">gerundet auf Zehner: 380</div>
        <div>Passende Zahlen: <strong>375, 376, 377, 378, 379, 380, 381, 382, 383, 384</strong></div>
      </div>`,
    'Quersumme berechnen': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">437 → 4 + 3 + 7 = <strong>14</strong></div>
        <div class="ex-row">102 → 1 + 0 + 2 = <strong>3</strong> &nbsp;(jede Ziffer einzeln!)</div>
      </div>`,
    'Quersumme des Ergebnisses': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">5 · 3 = 15 → Qs von 15: 1 + 5 = <strong>6</strong></div>
      </div>`,
    'Passende Zahl finden': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">Qs 17 → <strong>89</strong> (8 + 9 = 17) oder <strong>269</strong> (2 + 6 + 9 = 17)</div>
      </div>`,
    'Zahlenrätsel': `
      <div class="worked-example">
        <div class="worked-example-label">Tipp zum Lösen</div>
        <div>Schreibe dir die Stellen <strong>H | Z | E</strong> der Reihe nach auf und streiche Zahlen weg, die nicht passen.</div>
      </div>`,
    'Sachaufgabe mit Geld': `
      <div class="worked-example">
        <div class="worked-example-label">Schritte wie im Buch (F – L – A)</div>
        <div><strong>F:</strong> Was wird gefragt? · <strong>L:</strong> Passende Rechnung aufschreiben · <strong>A:</strong> Ergebnis prüfen</div>
      </div>`,
    'Sachaufgabe mit Tabelle': `
      <div class="worked-example">
        <div class="worked-example-label">Tipp für Tabellen</div>
        <div>Prüfe zuerst die richtige <strong>Zeile</strong> (z. B. Jungen oder insgesamt) und dann alle gefragten <strong>Spalten</strong> (z. B. 3a und 3b).</div>
      </div>`,
    'Mit Geld rechnen': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">200 € + 100 € + 50 € + 2 € = <strong>352 €</strong></div>
      </div>`,
    'Ergänzen': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Buch</div>
        <div class="ex-row">240 € + <strong>60 €</strong> = 300 € → + <strong>700 €</strong> = 1 000 € → zusammen <strong>760 €</strong></div>
      </div>`,
    'Dividieren mit Rest': `
      <div class="worked-example">
        <div class="worked-example-label">Beispiel aus dem Arbeitsheft</div>
        <div class="ex-row">20 : 3 = <strong>6 R 2</strong> &nbsp;(weil 6 · 3 = 18 und 2 übrig bleiben)</div>
      </div>`
  };

  /* ==========================================================================
     Gezielte Fehler-Diagnose (für den 1. Versuch — ohne Lösung zu verraten!)
     ========================================================================== */

  function diagnoseError(q, input) {
    // 1. Vertauschte Stellenwertkarten (z. B. H=2, E=8 -> 28 statt 208)
    if (q.topicId === 'steckbriefe' && q.tag === 'Wie heißt die Zahl?') {
      const expStr = String(q.expected);
      const usrStr = String(input.val);
      if (usrStr.length === 2 && expStr.length === 3 && expStr.includes('0')) {
        if (expStr[1] === '0') {
          return 'Fast! Bei den Zehnern (Z) fehlt eine Karte. Was schreibst du in die Mitte, wenn keine Zehner da sind?';
        }
        return 'Fast! Bei den Einern (E) fehlt eine Karte. Was schreibst du ganz rechts, wenn keine Einer da sind?';
      }
      if (usrStr.split('').sort().join('') === expStr.split('').sort().join('')) {
        return 'Du hast die richtigen Ziffern, aber die Reihenfolge stimmt noch nicht. Sortiere immer: zuerst H, dann Z, dann E!';
      }
      return 'Sortiere die Karten genau in der Reihenfolge H – Z – E. Probier es noch einmal!';
    }

    // 2. Geheimschrift / Stellenwerttafel / Tausenderfeld / Bündeln
    if (q.type === 'hze_input') {
      const labels =
        q.tag === 'Tausenderfeld'
          ? ['Hunderterfeldern', 'Zehnerreihen', 'einzelnen Punkten']
          : q.tag === 'Bündeln'
            ? ['Hunderterplatten', 'Zehnerstangen', 'Einerwürfeln']
            : ['Hunderter (□)', 'Zehner (—)', 'Einer (•)'];
      const wrong = [];
      if (input.h !== q.expected.h) wrong.push(labels[0]);
      if (input.z !== q.expected.z) wrong.push(labels[1]);
      if (input.e !== q.expected.e) wrong.push(labels[2]);
      if (wrong.length === 0 && input.zahl !== q.expected.zahl) {
        return 'H, Z und E stimmen schon! Setze die drei Ziffern jetzt nur noch genau so zur Zahl zusammen.';
      }
      return `Schau noch einmal genau bei: ${wrong.join(' und ')}. Wenn nichts da ist, steht dort eine 0!`;
    }

    // 3. Zerlegung
    if (q.type === 'zerlegung') {
      if (input.hVal < 100 && input.hVal === q.expected.hVal / 100) {
        return 'Achtung: Bei den Hundertern steht der volle Wert (z. B. 200 statt 2) und bei den Zehnern z. B. 30 statt 3!';
      }
      if (input.zVal < 10 && input.zVal > 0 && input.zVal === q.expected.zVal / 10) {
        return 'Fast! Bei den Zehnern gehört die Zehnerzahl hin (z. B. 30 statt 3).';
      }
      return 'Prüfe noch einmal jeden Teil: Hunderter (z. B. 300) + Zehner (z. B. 40 oder 0) + Einer.';
    }

    // 4. Zahlenstrahl Pfeil
    if (q.topicId === 'zahlenstrahl' && q.tag === 'Zahlenstrahl') {
      const diff = Math.abs(input.val - q.expected);
      if (diff <= 2) {
        return 'Ganz nah dran! Zähle die kleinen Einer-Striche ab dem Zehner- oder 5er-Strich noch einmal ganz genau.';
      }
      if (diff === 10) {
        return 'Du bist genau um einen Zehner verrutscht! Schau noch einmal auf die Zehnerzahl links vom roten Pfeil.';
      }
      return 'Suche zuerst den großen Zehnerstrich links vom Pfeil und zähle dann Strich für Strich weiter.';
    }

    // 5. Ordnen (häufiger Fehler im AH: kleinste vs. größte verwechselt!)
    if (q.type === 'order') {
      const reversed = q.expected.slice().reverse();
      if (input.vals.every((v, i) => v === reversed[i])) {
        return q.direction === 'desc'
          ? 'Achtung, genau andersherum! Lies oben noch einmal: Beginne mit der GRÖSSTEN Zahl!'
          : 'Achtung, genau andersherum! Lies oben noch einmal: Beginne mit der KLEINSTEN Zahl!';
      }
      return 'Schau bei jeder Zahl zuerst auf die Hunderter, dann auf die Zehner. Tippe eine Zahl an, um sie zu ändern.';
    }

    // 6. Nachbarzahlen (V/N, NZ, NH)
    if (q.type === 'neighbors') {
      if (input.left === q.expected.right && input.right === q.expected.left) {
        return 'Du hast links und rechts vertauscht! Links steht immer die kleinere Zahl, rechts die größere.';
      }
      if (!q.askCloser && (q.center % 10 === 0 || q.center % 10 === 9)) {
        return 'Achtung beim Zehner- oder Hunderterübergang! Zähle von der mittleren Zahl genau 1 zurück und 1 weiter.';
      }
      if (q.askCloser && input.left === q.expected.left && input.right === q.expected.right) {
        return 'Beide Nachbarn in der Tabelle stimmen schon! Überlege nur noch, welcher der beiden näher an der Zahl liegt.';
      }
      return 'Prüfe noch einmal die markierten Felder in der Tabelle.';
    }

    // 7. Runden
    if (q.topicId === 'runden' && q.type === 'single_number') {
      const isTen = q.tag === 'Runde auf Zehner';
      if (isTen && input.val % 10 !== 0) {
        return 'Beim Runden auf Zehner muss hinten immer eine 0 stehen (eine volle Zehnerzahl)!';
      }
      if (!isTen && input.val % 100 !== 0) {
        return 'Beim Runden auf Hunderter stehen hinten immer zwei Nullen (z. B. 200, 300, 400)!';
      }
      if (isTen) {
        const e = parseInt(q.inlinePrefix, 10) % 10;
        return e >= 5
          ? `Schau auf die Einerstelle (${e}): Ab 5 wird aufgerundet – nicht abgerundet!`
          : `Schau auf die Einerstelle (${e}): Bei 0, 1, 2, 3 oder 4 wird abgerundet!`;
      } else {
        const n = parseInt(q.inlinePrefix, 10);
        const z = Math.floor((n % 100) / 10);
        return z >= 5
          ? `Schau auf die Zehnerstelle (${z}): Ab 5 wird aufgerundet – nicht abgerundet!`
          : `Schau auf die Zehnerstelle (${z}): Bei 0, 1, 2, 3 oder 4 wird abgerundet!`;
      }
    }

    // 8. Quersumme (typischer AH-Fehler: 102 -> 10 + 0 + 2 = 12)
    if (q.topicId === 'quersumme' && q.tag === 'Quersumme berechnen') {
      const numMatch = (q.inlinePrefix || '').match(/\d+/);
      const n = numMatch ? Number(numMatch[0]) : 0;
      if (n >= 100 && String(n)[1] === '0') {
        const mistaken = Number(String(n).slice(0, 2)) + Number(String(n)[2]);
        if (input.val === mistaken) {
          return `Fast! Zähle wirklich jede einzelne Ziffer zusammen (${String(n).split('').join(' + ')}) – nicht ${String(n).slice(0, 2)} + ${String(n)[2]}!`;
        }
      }
      return 'Zähle noch einmal jede einzelne Ziffer der Zahl zusammen. Du schaffst das!';
    }

    if (q.type === 'calc_and_qs') {
      if (input.res === q.expected.res && input.qs !== q.expected.qs) {
        return `Dein Ergebnis (${input.res}) stimmt! Zähle jetzt nur noch die Ziffern von ${input.res} zusammen.`;
      }
      if (input.res !== q.expected.res) {
        return 'Prüfe zuerst noch einmal das Rechenergebnis links, und bilde dann daraus die Quersumme.';
      }
    }

    // 9. Dividieren mit Rest
    if (q.type === 'div_rest') {
      const div = Number(q.expr.split(':')[1].trim());
      if (input.r >= div) {
        return `Der Rest (${input.r}) ist noch zu groß – die ${div} passt noch einmal hinein!`;
      }
      if (input.q === q.expected.q && input.r !== q.expected.r) {
        return `Das Ergebnis (${input.q}) stimmt schon! Rechne ${input.q} · ${div} und schau, wie viel noch übrig bleibt.`;
      }
      return `Überlege mit der ${div}er-Reihe: Wie oft passt die ${div} ganz hinein?`;
    }

    // 10. Tausendertafel (Bild)
    if (q.topicId === 'zahlenraetsel' && q.tag === 'Tausendertafel' && typeof q.tafelBase === 'number') {
      const diff = Math.abs(input.val - q.expected);
      if (diff === 10) {
        return 'Du bist genau eine Zeile verrutscht! Jede Zeile nach unten bedeutet + 10.';
      }
      if (diff <= 2) {
        return 'Ganz nah dran! Zähle die Kästchen in dieser Zeile von links noch einmal ganz genau ab.';
      }
      if (input.val < q.tafelBase + 1 || input.val > q.tafelBase + 100) {
        return `Schau auf die Zahlen in den Ecken: Dieser Ausschnitt geht von ${q.tafelBase + 1} bis ${q.tafelBase + 100}!`;
      }
      return `Zähle zuerst die Zeile von oben (ab ${q.tafelBase + 1}, jede Zeile + 10) und dann die Kästchen nach rechts.`;
    }

    // 11. Einmaleinstrainer
    if (q.topicId === 'einmaleins') {
      if (q.einmaleinsOp === 'mul') {
        if ((q.einmaleinsA === 0 || q.einmaleinsB === 0) && input.val !== 0) {
          return 'Achtung: Jede Zahl mal 0 ergibt immer 0!';
        }
        if (Math.abs(input.val - q.expected) === q.einmaleinsB || Math.abs(input.val - q.expected) === q.einmaleinsA) {
          return 'Ganz nah dran – genau einen Schritt in der Einmaleins-Reihe daneben!';
        }
        return `Gehe die ${q.einmaleinsB}er-Reihe Schritt für Schritt durch oder nutze die Tauschaufgabe ${q.einmaleinsB} · ${q.einmaleinsA}.`;
      }
      if (q.einmaleinsOp === 'div') {
        if (q.einmaleinsA === 0 && input.val !== 0) {
          return `Achtung: 0 geteilt durch ${q.einmaleinsB} ist immer 0!`;
        }
        if (q.einmaleinsA === q.einmaleinsB && input.val !== 1) {
          return `Wie oft passt die ${q.einmaleinsB} in die ${q.einmaleinsA}? Genau 1-mal!`;
        }
        if (q.einmaleinsB === 1 && input.val !== q.einmaleinsA) {
          return `Geteilt durch 1 verändert die Zahl nicht: ${q.einmaleinsA} : 1 = ${q.einmaleinsA}!`;
        }
        return `Nutze die Umkehraufgabe: ? · ${q.einmaleinsB} = ${q.einmaleinsA}.`;
      }
    }

    return q.hint || 'Schau noch einmal genau hin und probiere es ein zweites Mal!';
  }

  /* ==========================================================================
     Öffentliche Factory-Funktionen
     ========================================================================== */

  const BOOK_REFS = {
    'Bündeln': 'Mathebuch S. 13 · Mathe-Arbeitsheft S. 11',
    'Tausenderfeld': 'Mathebuch S. 14 · Mathe-Arbeitsheft S. 12',
    'Stellenwerttafel': 'Mathebuch S. 14 · Mathe-Arbeitsheft S. 12',
    'Wie heißt die Zahl?': 'Mathebuch S. 13 · Mathe-Arbeitsheft S. 11',
    'Zahl zerlegen': 'Mathebuch S. 15 · Mathe-Arbeitsheft S. 13',
    'Steckbrief': 'Mathebuch S. 15, 30 · Mathe-Arbeitsheft S. 13, 27',
    'Zahlenstrahl': 'Mathebuch S. 18, 30 · Mathe-Arbeitsheft S. 16, 27',
    'In Schritten zählen': 'Mathebuch S. 18, 16',
    'Zahlen vergleichen': 'Mathebuch S. 18 · Mathe-Arbeitsheft S. 16',
    'Ordne nach der Größe': 'Mathebuch S. 18 · Mathe-Arbeitsheft S. 16',
    'Vorgänger und Nachfolger': 'Mathebuch S. 19, 30 · Mathe-Arbeitsheft S. 17, 27',
    'Nachbarzehner (NZ)': 'Mathebuch S. 19, 30 · Mathe-Arbeitsheft S. 17, 27',
    'Nachbarhunderter (NH)': 'Mathebuch S. 19, 30 · Mathe-Arbeitsheft S. 17, 27',
    'Runde auf Zehner': 'Mathebuch S. 20, 30 · Mathe-Arbeitsheft S. 18',
    'Runde auf Hunderter': 'Mathebuch S. 20, 30 · Mathe-Arbeitsheft S. 18',
    'Welche Zahl könnte gerundet sein?': 'Mathe-Arbeitsheft S. 18',
    'Quersumme berechnen': 'Mathebuch S. 21, 30 · Mathe-Arbeitsheft S. 19',
    'Quersumme des Ergebnisses': 'Mathebuch S. 21 · Mathe-Arbeitsheft S. 19',
    'Passende Zahl finden': 'Mathebuch S. 21 · Mathe-Arbeitsheft S. 19',
    'Tausendertafel': 'Mathebuch S. 16 · Mathe-Arbeitsheft S. 14',
    'Zahlenrätsel': 'Mathebuch S. 16 · Mathe-Arbeitsheft S. 14',
    'Sachaufgabe mit Geld': 'Mathebuch S. 22, 30',
    'Sachaufgabe mit Tabelle': 'Mathe-Arbeitsheft S. 2',
    'Mit Geld rechnen': 'Mathebuch S. 22',
    'Ergänzen': 'Mathebuch S. 22',
    'Dividieren mit Rest': 'Mathe-Arbeitsheft S. 9',
    'Einmaleins (·)': 'Mathe-Arbeitsheft S. 27',
    'Einsdurcheins (:)': 'Mathe-Arbeitsheft S. 27'
  };

  WORKED_EXAMPLES['Bündeln'] = `
    <div class="worked-example">
      <div class="worked-example-label">Beispiel aus dem Buch</div>
      <div class="ex-row">3 Platten · 4 Stangen · 5 Würfel</div>
      <div class="ex-mini-table">
        <span class="hd">H</span><span class="hd">Z</span><span class="hd">E</span>
        <span>3</span><span>4</span><span>5</span>
      </div>
      <div style="margin-top:0.25rem;">Zahl: <strong>345</strong></div>
    </div>`;

  WORKED_EXAMPLES['Tausenderfeld'] = `
    <div class="worked-example">
      <div class="worked-example-label">Beispiel aus dem Buch (S. 14)</div>
      <div class="ex-row">3 volle 100er-Felder · 4 volle Reihen · 7 Punkte</div>
      <div class="ex-mini-table">
        <span class="hd">H</span><span class="hd">Z</span><span class="hd">E</span>
        <span>3</span><span>4</span><span>7</span>
      </div>
      <div style="margin-top:0.25rem;">Zahl: <strong>347</strong></div>
    </div>`;

  WORKED_EXAMPLES['Tausendertafel'] = `
    <div class="worked-example">
      <div class="worked-example-label">Beispiel aus dem Arbeitsheft (S. 14)</div>
      <div class="ex-row">Tafel 701–800: 2. Zeile, 3. Spalte</div>
      <div class="ex-row">1. Zeile = 701…710 · 2. Zeile = 711, 712, <strong>713</strong></div>
    </div>`;

  WORKED_EXAMPLES['Einmaleins (·)'] = `
    <div class="worked-example">
      <div class="worked-example-label">Beispiele aus dem Arbeitsheft (S. 27)</div>
      <div class="ex-row">5 · 9 = <strong>45</strong> · 4 · 0 = <strong>0</strong> · 1 · 8 = <strong>8</strong></div>
    </div>`;

  WORKED_EXAMPLES['Einsdurcheins (:)'] = `
    <div class="worked-example">
      <div class="worked-example-label">Beispiele aus dem Arbeitsheft (S. 27)</div>
      <div class="ex-row">64 : 8 = <strong>8</strong> (denn 8 · 8 = 64)</div>
      <div class="ex-row">0 : 8 = <strong>0</strong> · 8 : 1 = <strong>8</strong> · 9 : 9 = <strong>1</strong></div>
    </div>`;

  WORKED_EXAMPLES['In Schritten zählen'] = `
    <div class="worked-example">
      <div class="worked-example-label">Beispiel aus dem Buch</div>
      <div class="ex-row">Zehnerschritte (+ 10): 415, 425, <strong>435</strong>, 445</div>
      <div class="ex-row">Hunderterschritte (− 100): 909, 809, <strong>709</strong>, 609</div>
    </div>`;

  function attachExample(q) {
    q.exampleHtml = WORKED_EXAMPLES[q.tag] || '';
    q.ref = BOOK_REFS[q.tag] || '';
    return q;
  }

  function generateQuestion(topicId, forceTricky) {
    let q;
    switch (topicId) {
      case 'steckbriefe':   q = genSteckbriefe(forceTricky); break;
      case 'zahlenstrahl':  q = genZahlenstrahl(forceTricky); break;
      case 'nachbarzahlen': q = genNachbarzahlen(forceTricky); break;
      case 'runden':        q = genRunden(forceTricky); break;
      case 'quersumme':     q = genQuersumme(forceTricky); break;
      case 'zahlenraetsel': q = genZahlenraetsel(forceTricky); break;
      case 'sachaufgaben':  q = genSachaufgaben(forceTricky); break;
      case 'einmaleins':    q = genEinmaleins(forceTricky); break;
      default:              q = genSteckbriefe(false);
    }
    return attachExample(q);
  }

  function questionSignature(q) {
    return [
      q.topicId || '',
      q.tag || '',
      q.inlinePrefix || '',
      q.inlineSuffix || '',
      q.expr || '',
      q.left !== undefined ? q.left : '',
      q.right !== undefined ? q.right : '',
      q.center !== undefined ? q.center : '',
      q.direction || '',
      q.targetQs !== undefined ? q.targetQs : '',
      JSON.stringify(q.expected),
      q.visualHtml || ''
    ].join('|');
  }

  function pickUniqueQuestion(topicId, forceTricky, blocked) {
    let candidate = null;
    for (let i = 0; i < 120; i++) {
      candidate = generateQuestion(topicId, i < 30 ? forceTricky : false);
      const sig = questionSignature(candidate);
      if (!blocked.has(sig)) {
        blocked.add(sig);
        return candidate;
      }
    }
    return candidate;
  }

  function generateSimilarQuestion(orig, excludeSet) {
    const expJson = JSON.stringify(orig.expected);
    for (let i = 0; i < 40; i++) {
      const candidate = generateQuestion(orig.topicId, i % 2 === 0);
      const sig = questionSignature(candidate);
      if (
        candidate.tag === orig.tag &&
        JSON.stringify(candidate.expected) !== expJson &&
        (!excludeSet || !excludeSet.has(sig))
      ) {
        return candidate;
      }
    }
    const blocked = new Set(excludeSet || []);
    return pickUniqueQuestion(orig.topicId, true, blocked);
  }

  function generateReviewSession(reviewItems, excludeSet) {
    const blocked = new Set(excludeSet || []);
    return reviewItems.slice(0, 8).map((item) => {
      const q = generateSimilarQuestion({ topicId: item.topicId, tag: item.tag, expected: null }, blocked);
      blocked.add(questionSignature(q));
      q.reviewKey = item.key;
      return q;
    });
  }

  function generateSession(modeId, reviewItems, excludeSet) {
    const blocked = new Set(excludeSet || []);

    if (modeId === 'wiederholung' && Array.isArray(reviewItems) && reviewItems.length > 0) {
      return generateReviewSession(reviewItems, blocked);
    }

    if (modeId === 'probearbeit') {
      const list = [];
      TOPICS.forEach((t) => {
        if (currentDifficulty === 'easy') {
          list.push(pickUniqueQuestion(t.id, false, blocked));
          list.push(pickUniqueQuestion(t.id, false, blocked));
        } else if (currentDifficulty === 'hard') {
          list.push(pickUniqueQuestion(t.id, true, blocked));
          list.push(pickUniqueQuestion(t.id, true, blocked));
        } else {
          list.push(pickUniqueQuestion(t.id, false, blocked));
          list.push(pickUniqueQuestion(t.id, true, blocked));
        }
      });
      return list;
    }

    const TOPIC_COUNT = 50;
    const list = [];
    for (let i = 0; i < TOPIC_COUNT; i++) {
      const forceTricky =
        currentDifficulty === 'easy'
          ? false
          : currentDifficulty === 'hard'
            ? i % 4 !== 0
            : i % 3 === 2;
      list.push(pickUniqueQuestion(modeId, forceTricky, blocked));
    }
    return list;
  }

  function buildStep2Html(q) {
    if (!q) return '';

    // Runden: entscheidende Ziffer farbig markieren
    if (q.topicId === 'runden' && q.inlinePrefix) {
      const m = String(q.inlinePrefix).match(/(\d+)/);
      if (m) {
        const s = m[1];
        if (q.tag === 'Runde auf Zehner' && s.length >= 2) {
          const e = Number(s[s.length - 1]);
          const marked = `${s.slice(0, -1)}<span class="hint-mark">${s[s.length - 1]}</span>`;
          return `<div class="hint-step2"><strong>Zwischenschritt:</strong> <span class="num">${marked}</span> → Einer ist <strong>${e}</strong> (${e >= 5 ? 'ab 5 → aufrunden' : '0–4 → abrunden'}).</div>`;
        }
        if (q.tag === 'Runde auf Hunderter' && s.length >= 3) {
          const z = Number(s[s.length - 2]);
          const marked = `${s.slice(0, -2)}<span class="hint-mark">${s[s.length - 2]}</span>${s[s.length - 1]}`;
          return `<div class="hint-step2"><strong>Zwischenschritt:</strong> <span class="num">${marked}</span> → Zehner ist <strong>${z}</strong> (${z >= 5 ? 'ab 5 → aufrunden' : '0–4 → abrunden'}).</div>`;
        }
      }
    }

    // Zahlenstrahl: Zehnerstrich + 5er-Strich markieren
    if (q.topicId === 'zahlenstrahl' && q.tag === 'Zahlenstrahl' && typeof q.expected === 'number') {
      const baseTen = Math.floor(q.expected / 10) * 10;
      return `<div class="hint-step2"><strong>Zwischenschritt:</strong> ① Dicker Zehnerstrich links: <strong class="num">${baseTen}</strong> · ② Mittlerer 5er-Strich: <strong class="num">${baseTen + 5}</strong> · ③ Jetzt genau bis zum roten Pfeil weiterzählen.</div>`;
    }

    // Vergleichen & Ordnen
    if (q.type === 'compare' || q.type === 'order') {
      return `<div class="hint-step2"><strong>Zwischenschritt:</strong> Vergleiche immer von links nach rechts: ① zuerst die <strong>Hunderter</strong>, ② bei Gleichstand die <strong>Zehner</strong>, ③ zuletzt die <strong>Einer</strong>.</div>`;
    }

    // Nachbarzahlen
    if (q.type === 'neighbors' && typeof q.center === 'number') {
      const h = Math.floor(q.center / 100) * 100;
      const z = Math.floor((q.center % 100) / 10) * 10;
      const e = q.center % 10;
      return `<div class="hint-step2"><strong>Zwischenschritt:</strong> Zerlege <strong class="num">${q.center}</strong> = <span class="num">${h} + ${z} + ${e}</span>. Schau jetzt, welche Stelle sich bei <strong>${q.leftLabel}</strong> und <strong>${q.rightLabel}</strong> ändert.</div>`;
    }

    // Quersumme berechnen
    if (q.topicId === 'quersumme' && q.tag === 'Quersumme berechnen' && q.inlinePrefix) {
      const m = String(q.inlinePrefix).match(/(\d+)/);
      if (m) {
        const parts = m[1].split('').join(' + ');
        return `<div class="hint-step2"><strong>Zwischenschritt:</strong> Ziffern einzeln addieren: <strong class="num">${parts} = ?</strong></div>`;
      }
    }
    if (q.type === 'calc_and_qs') {
      return `<div class="hint-step2"><strong>Zwischenschritt:</strong> ① Rechne zuerst <strong class="num">${q.expr} = ?</strong> aus. ② Zähle danach alle einzelnen Ziffern deines Ergebnisses zusammen.</div>`;
    }

    // Steckbriefe / Zerlegung
    if (q.type === 'zerlegung' && typeof q.num === 'number') {
      const s = String(q.num);
      return `<div class="hint-step2"><strong>Zwischenschritt:</strong> <span class="num"><span class="hint-mark">${s[0]}</span> Hunderter · <span class="hint-mark">${s[1]}</span> Zehner · <span class="hint-mark">${s[2]}</span> Einer</span> → schreibe die vollen Stellenwerte (z. B. 300 + 40 + 5).</div>`;
    }
    if (q.type === 'hze_input') {
      return `<div class="hint-step2"><strong>Zwischenschritt:</strong> Zähle getrennt: ① erst alle <strong>Hunderter</strong>, ② dann alle <strong>Zehner</strong>, ③ dann alle <strong>Einer</strong>. Wenn eine Sorte fehlt, trage eine <strong>0</strong> ein.</div>`;
    }

    // Dividieren mit Rest
    if (q.type === 'div_rest' && q.expr) {
      const m = String(q.expr).match(/(\d+)\s*:\s*(\d+)/);
      if (m) {
        return `<div class="hint-step2"><strong>Zwischenschritt:</strong> Gehe die <strong>${m[2]}er-Reihe</strong> durch: Welche Zahl aus der ${m[2]}er-Reihe liegt am nächsten unter <strong class="num">${m[1]}</strong>? Der Abstand bis ${m[1]} ist der Rest.</div>`;
      }
    }

    // Tausendertafel (Bild)
    if (q.topicId === 'zahlenraetsel' && q.tag === 'Tausendertafel' && typeof q.tafelBase === 'number') {
      const rowStart = q.tafelBase + (q.tafelRow - 1) * 10 + 1;
      return `<div class="hint-step2"><strong>Zwischenschritt:</strong> ① Zeile <strong>${q.tafelRow}</strong> von oben beginnt mit <strong class="num">${rowStart}</strong>. ② Zähle jetzt bis Spalte <strong>${q.tafelCol}</strong> nach rechts!</div>`;
    }

    // Einmaleinstrainer
    if (q.topicId === 'einmaleins') {
      if (q.einmaleinsOp === 'mul') {
        if (q.einmaleinsA === 0 || q.einmaleinsB === 0) {
          return '<div class="hint-step2"><strong>Zwischenschritt:</strong> Mal <strong>0</strong> ergibt immer <strong>0</strong>!</div>';
        }
        return `<div class="hint-step2"><strong>Zwischenschritt:</strong> Gehe die <strong>${q.einmaleinsB}er-Reihe</strong> genau <strong>${q.einmaleinsA} Schritte</strong> hoch (oder Tauschaufgabe <strong class="num">${q.einmaleinsB} · ${q.einmaleinsA}</strong>).</div>`;
      }
      if (q.einmaleinsOp === 'div') {
        if (q.einmaleinsA === 0) {
          return '<div class="hint-step2"><strong>Zwischenschritt:</strong> <strong>0</strong> geteilt durch jede Zahl ergibt immer <strong>0</strong>!</div>';
        }
        if (q.einmaleinsB === 1) {
          return `<div class="hint-step2"><strong>Zwischenschritt:</strong> Geteilt durch <strong>1</strong> bleibt die Zahl gleich (<strong class="num">${q.einmaleinsA}</strong>).</div>`;
        }
        if (q.einmaleinsA === q.einmaleinsB) {
          return '<div class="hint-step2"><strong>Zwischenschritt:</strong> Eine Zahl geteilt durch sich selbst ergibt immer <strong>1</strong>!</div>';
        }
        return `<div class="hint-step2"><strong>Zwischenschritt (Umkehraufgabe):</strong> Welche Zahl passt? <strong class="num">? · ${q.einmaleinsB} = ${q.einmaleinsA}</strong></div>`;
      }
    }

    // Sachaufgaben & Zahlenrätsel
    if (q.topicId === 'sachaufgaben') {
      return `<div class="hint-step2"><strong>Zwischenschritt (F–L–A):</strong> ① <strong>F</strong>rage genau lesen (welche Einheit?) · ② <strong>L</strong>ösungsrechnung Schritt für Schritt aufschreiben · ③ <strong>A</strong>ntwort kurz im Kopf prüfen.</div>`;
    }

    return '';
  }

  global.MatheData = {
    TOPICS,
    setDifficulty,
    getDifficulty,
    quersumme,
    zahlZuWort,
    questionSignature,
    diagnoseError,
    buildStep2Html,
    generateSimilarQuestion,
    generateSession
  };
})(window);

