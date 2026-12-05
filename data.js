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
    const padL = 32;
    const padR = 32;
    const width = 560;
    const height = 115;
    const lineY = 72;
    const span = maxVal - minVal;
    const toX = (v) => padL + ((v - minVal) / span) * (width - padL - padR);

    let ticks = [];
    for (let v = minVal; v <= maxVal; v++) {
      const x = toX(v);
      let tickH = 8;
      let strokeW = 1.2;
      let color = '#64748b';
      if (v % step === 0) {
        tickH = 20;
        strokeW = 2.4;
        color = '#1e293b';
        ticks.push(
          `<text x="${x}" y="${lineY + 28}" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="14" font-weight="700" fill="#1e293b">${v}</text>`
        );
      } else if (v % 5 === 0) {
        tickH = 14;
        strokeW = 1.8;
        color = '#334155';
      }
      ticks.push(
        `<line x1="${x}" y1="${lineY - tickH}" x2="${x}" y2="${lineY}" stroke="${color}" stroke-width="${strokeW}"/>`
      );
    }

    const tx = toX(targetVal);
    const arrow = `
      <g>
        <line x1="${tx}" y1="16" x2="${tx}" y2="${lineY - 24}" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
        <polygon points="${tx - 6},${lineY - 26} ${tx + 6},${lineY - 26} ${tx},${lineY - 15}" fill="#dc2626"/>
        <circle cx="${tx}" cy="12" r="9" fill="#dc2626"/>
        <text x="${tx}" y="16" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="11" font-weight="700" fill="#ffffff">?</text>
      </g>
    `;

    return `
      <div class="numberline-wrap">
        <svg class="numberline-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Zahlenstrahl von ${minVal} bis ${maxVal}">
          <line x1="${padL - 10}" y1="${lineY}" x2="${width - padR + 10}" y2="${lineY}" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round"/>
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
      desc: 'Geheimschrift, Stellenwerttafel (H/Z/E), vertauschte Karten & Zerlegung.',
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
      desc: 'Knifflige Rätsel rund um Hunderter, Zehner, Einer und die Tausendertafel.',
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
    }
  ];

  /* ==========================================================================
     1. STECKBRIEFE
     ========================================================================== */

  function genSteckbriefe(forceTricky) {
    const mode = forceTricky
      ? pick(['vertauscht_null', 'geheimschrift', 'zerlegung_null'])
      : pick(['geheimschrift', 'vertauscht', 'vertauscht_null', 'zerlegung', 'zahlwort']);

    if (mode === 'geheimschrift') {
      const h = randInt(1, 7);
      const z = Math.random() < 0.3 ? 0 : randInt(1, 8);
      const e = Math.random() < 0.25 ? 0 : randInt(1, 9);
      const num = h * 100 + z * 10 + e;
      return {
        topicId: 'steckbriefe',
        tag: 'Geheimschrift lesen',
        prompt: 'Welche Zahl ist in Geheimschrift dargestellt? Trage H, Z, E und die Zahl ein.',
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
        tag: 'Stellenwert-Karten sortieren',
        prompt: 'Achtung, die Karten sind durcheinander! Wie heißt die Zahl?',
        hint: 'Sortiere im Kopf immer in der Reihenfolge H – Z – E. Wenn eine Karte fehlt (z. B. kein Zehner oder kein Einer), steht an dieser Stelle eine 0!',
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
        tag: 'Steckbrief: Zahl zerlegen',
        prompt: `Zerlege die Zahl ${num} in Hunderter, Zehner und Einer.`,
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
      tag: 'Steckbrief: Zahlwort lesen',
      prompt: 'Schreibe das Zahlwort als Zahl.',
      hint: 'Höre genau hin: Im Deutschen sprechen wir erst die Hunderter, dann die Einer und dann die Zehner (z. B. einhundert-fünf-und-zwanzig = 125).',
      visualHtml: `
        <div class="steckbrief-frame">
          <div class="steckbrief-word" style="font-size:1.3rem;">${wort}</div>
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
    const mode = forceTricky
      ? pick(['pfeil', 'ordnen_desc'])
      : pick(['pfeil', 'pfeil', 'vergleichen', 'ordnen']);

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
        tag: 'Zahlenstrahl ablesen',
        prompt: 'Auf welche Zahl zeigt der rote Pfeil?',
        hint: `Suche zuerst den Zehnerstrich links vom Pfeil (${baseTen}). Der mittlere Strich ist immer die 5 (${baseTen + 5}). Zähle die Einer-Striche genau ab!`,
        visualHtml: renderNumberLineSVG(minVal, maxVal, target, 10),
        type: 'single_number',
        unit: '',
        expected: target,
        explain: `Der rote Pfeil steht ${stepsFromTen} Striche rechts von ${baseTen} → das ist die Zahl ${target}.`
      };
    }

    if (mode === 'vergleichen') {
      const trickyPairs = [
        [330, 303], [909, 990], [504, 540], [810, 801], [218, 281],
        [487, 487], [594, 601], [704, 704], [397, 379], [620, 616],
        [890, 980], [101, 110], [783, 738], [950, 590]
      ];
      let [a, b] = pick(trickyPairs);
      if (Math.random() < 0.5) [a, b] = [b, a];
      const expected = a < b ? '<' : a > b ? '>' : '=';
      return {
        topicId: 'zahlenstrahl',
        tag: 'Zahlen vergleichen',
        prompt: 'Welches Zeichen gehört in den Kreis: <, > oder =?',
        hint: 'Vergleiche immer von links nach rechts: erst die Hunderter, dann die Zehner, dann die Einer. Das Krokodilmaul (< oder >) öffnet sich immer zur größeren Zahl!',
        visualHtml: '',
        type: 'compare',
        left: a,
        right: b,
        expected,
        explain: `${a} ${expected} ${b}, weil ${
          expected === '=' ? 'beide Zahlen genau gleich groß sind' : `${Math.max(a, b)} größer ist als ${Math.min(a, b)}`
        }.`
      };
    }

    // Ordnen
    const desc = mode === 'ordnen_desc' ? true : Math.random() < 0.5;
    const baseSets = [
      [147, 174, 417, 471, 741],
      [468, 486, 684, 846, 864],
      [307, 337, 703, 730, 773],
      [36, 63, 360, 603, 630],
      [205, 250, 502, 520, 525],
      [189, 198, 819, 891, 918]
    ];
    const sortedAsc = pick(baseSets);
    const expected = desc ? sortedAsc.slice().reverse() : sortedAsc.slice();
    const tiles = shuffle(sortedAsc);

    return {
      topicId: 'zahlenstrahl',
      tag: 'Zahlen ordnen',
      prompt: desc
        ? 'Ordne nach der Größe. Beginne mit der GRÖSSTEN Zahl!'
        : 'Ordne nach der Größe. Beginne mit der KLEINSTEN Zahl!',
      hint: desc
        ? 'Lies genau: Starte diesmal mit der GRÖSSTEN Zahl und werde immer kleiner!'
        : 'Starte mit der KLEINSTEN Zahl und werde immer größer!',
      visualHtml: '',
      type: 'order',
      direction: desc ? 'desc' : 'asc',
      tiles,
      expected,
      explain: `Die richtige Reihenfolge (${desc ? 'größte zuerst' : 'kleinste zuerst'}) ist: ${expected.join(' , ')}.`
    };
  }

  /* ==========================================================================
     3. NACHBARZAHLEN, NACHBARZEHNER, NACHBARHUNDERTER
     ========================================================================== */

  function genNachbarzahlen(forceTricky) {
    const mode = forceTricky ? 'vn_tricky' : pick(['vn', 'vn_tricky', 'nz', 'nh']);

    if (mode === 'vn' || mode === 'vn_tricky') {
      const trickyNums = [899, 509, 400, 700, 201, 799, 600, 300, 900, 599, 710, 940];
      const z = mode === 'vn_tricky' ? pick(trickyNums) : randInt(112, 988);
      return {
        topicId: 'nachbarzahlen',
        tag: 'Vorgänger & Nachfolger',
        prompt: `Finde den Vorgänger (V) und den Nachfolger (N) von ${z}.`,
        hint: 'Vorgänger = 1 weniger (− 1). Nachfolger = 1 mehr (+ 1). Achte besonders auf Zehner- und Hunderterübergänge (z. B. nach 899 kommt 900)!',
        visualHtml: '',
        type: 'neighbors',
        center: z,
        leftLabel: 'Vorgänger (V)',
        rightLabel: 'Nachfolger (N)',
        askCloser: false,
        expected: { left: z - 1, right: z + 1 },
        explain: `Der Vorgänger von ${z} ist ${z - 1}, der Nachfolger ist ${z + 1}.`
      };
    }

    if (mode === 'nz') {
      // Zahl nicht auf 0 oder 5 enden lassen, damit "näherer Zehner" eindeutig ist
      const tens = randInt(12, 97) * 10;
      const e = pick([1, 2, 3, 4, 6, 7, 8, 9]);
      const z = tens + e;
      const left = tens;
      const right = tens + 10;
      const closer = e < 5 ? 'left' : 'right';
      return {
        topicId: 'nachbarzahlen',
        tag: 'Nachbarzehner (NZ)',
        prompt: `Finde beide Nachbarzehner von ${z} und wähle aus, welcher näher liegt.`,
        hint: `Zwischen welchen beiden Zehnerzahlen liegt ${z}? Schau auf die Einerstelle (${e}), um zu sehen, welcher Zehner näher ist.`,
        visualHtml: '',
        type: 'neighbors',
        center: z,
        leftLabel: 'kleinerer NZ',
        rightLabel: 'größerer NZ',
        askCloser: true,
        closerQuestion: 'Welcher Nachbarzehner ist näher?',
        expected: { left, right, closer },
        explain: `${z} liegt zwischen ${left} und ${right}. Näher an ${z} liegt ${closer === 'left' ? left : right}.`
      };
    }

    // Nachbarhunderter (NH)
    const hundreds = randInt(1, 8) * 100;
    let offset = randInt(3, 97);
    if (offset === 50) offset = 42;
    const z = hundreds + offset;
    const left = hundreds;
    const right = hundreds + 100;
    const closer = offset < 50 ? 'left' : 'right';
    return {
      topicId: 'nachbarzahlen',
      tag: 'Nachbarhunderter (NH)',
      prompt: `Finde beide Nachbarhunderter von ${z} und wähle aus, welcher näher liegt.`,
      hint: `Zwischen welchen beiden Hundertern liegt ${z}? Bis 49 ist der kleinere Hunderter näher, ab 51 der größere.`,
      visualHtml: '',
      type: 'neighbors',
      center: z,
      leftLabel: 'kleinerer NH',
      rightLabel: 'größerer NH',
      askCloser: true,
      closerQuestion: 'Welcher Nachbarhunderter ist näher?',
      expected: { left, right, closer },
      explain: `${z} liegt zwischen ${left} und ${right}. Näher an ${z} liegt ${closer === 'left' ? left : right}.`
    };
  }

  /* ==========================================================================
     4. RUNDEN
     ========================================================================== */

  function genRunden(forceTricky) {
    const mode = forceTricky
      ? pick(['zehner_tricky', 'hunderter_tricky'])
      : pick(['zehner', 'zehner_tricky', 'hunderter', 'rueckwaerts']);

    if (mode === 'zehner' || mode === 'zehner_tricky') {
      const tricky = [189, 436, 447, 598, 295, 625, 396, 704, 165, 895, 345];
      const num = mode === 'zehner_tricky' ? pick(tricky) : randInt(111, 989);
      const rounded = Math.round(num / 10) * 10;
      const e = num % 10;
      return {
        topicId: 'runden',
        tag: 'Auf Zehner runden',
        prompt: `Runde die Zahl ${num} auf Zehner.`,
        hint: `Schau auf die Einerstelle (${e}): Bei 0, 1, 2, 3, 4 wird abgerundet. Ab 5 (5, 6, 7, 8, 9) wird aufgerundet!`,
        visualHtml: `
          <div class="compare-stage">
            <div class="compare-num num">${num}</div>
            <div style="font-size:2rem;font-weight:800;color:var(--brand-primary);">≈</div>
            <div class="compare-num num" style="background:var(--bg-accent-soft);color:var(--brand-primary);">?</div>
          </div>
        `,
        type: 'single_number',
        unit: '',
        expected: rounded,
        explain: `Bei ${num} steht an der Einerstelle eine ${e}. Deshalb wird ${e >= 5 ? 'aufgerundet' : 'abgerundet'}: ${num} ≈ ${rounded}.`
      };
    }

    if (mode === 'hunderter' || mode === 'hunderter_tricky') {
      const tricky = [248, 250, 397, 453, 675, 750, 849, 952, 165, 529, 982];
      const num = mode === 'hunderter_tricky' ? pick(tricky) : randInt(105, 949);
      const rounded = Math.round(num / 100) * 100;
      const z = Math.floor((num % 100) / 10);
      return {
        topicId: 'runden',
        tag: 'Auf Hunderter runden',
        prompt: `Runde die Zahl ${num} auf Hunderter.`,
        hint: `Schau auf die Zehnerstelle (${z}): Bei 0, 1, 2, 3, 4 wird abgerundet. Ab 5 (5, 6, 7, 8, 9) wird aufgerundet!`,
        visualHtml: `
          <div class="compare-stage">
            <div class="compare-num num">${num}</div>
            <div style="font-size:2rem;font-weight:800;color:var(--brand-primary);">≈</div>
            <div class="compare-num num" style="background:var(--bg-accent-soft);color:var(--brand-primary);">?</div>
          </div>
        `,
        type: 'single_number',
        unit: '',
        expected: rounded,
        explain: `Bei ${num} steht an der Zehnerstelle eine ${z}. Deshalb wird ${z >= 5 ? 'aufgerundet' : 'abgerundet'}: ${num} ≈ ${rounded}.`
      };
    }

    // Rückwärts-Runden (AH S. 18 #4)
    const targetTen = randInt(22, 88) * 10;
    const correctVal = targetTen + pick([-5, -3, -1, 2, 4]);
    const distractors = [
      targetTen - 6,
      targetTen + 5,
      targetTen + 12
    ];
    const options = shuffle([correctVal, ...distractors]);
    return {
      topicId: 'runden',
      tag: 'Rückwärts-Runden',
      prompt: `Anton hat eine Zahl auf Zehner gerundet und erhält ${targetTen}. Welche Zahl passt?`,
      hint: `Alle Zahlen von ${targetTen - 5} bis ${targetTen + 4} ergeben auf Zehner gerundet ${targetTen}.`,
      visualHtml: '',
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
    const mode = forceTricky
      ? pick(['qs_null', 'rechnen_qs'])
      : pick(['qs_normal', 'qs_null', 'rechnen_qs', 'finde_zahl']);

    if (mode === 'qs_null' || mode === 'qs_normal') {
      const tricky = [102, 407, 205, 850, 1000, 98, 67, 309, 504, 700];
      const num = mode === 'qs_null' ? pick(tricky) : randInt(115, 989);
      const digits = String(num).split('');
      const qs = quersumme(num);
      return {
        topicId: 'quersumme',
        tag: 'Quersumme berechnen',
        prompt: `Berechne die Quersumme (Qs) der Zahl ${num}.`,
        hint: 'Zähle jede einzelne Ziffer der Zahl zusammen! Eine 0 bleibt einfach + 0 (z. B. bei 102 rechnest du 1 + 0 + 2 = 3).',
        visualHtml: `
          <div class="compare-stage">
            <div class="compare-num num">${num}</div>
          </div>
        `,
        type: 'single_number',
        unit: '',
        expected: qs,
        explain: `Quersumme von ${num}: ${digits.join(' + ')} = ${qs}.`
      };
    }

    if (mode === 'rechnen_qs') {
      const tasks = [
        { expr: '58 + 26', res: 84 },
        { expr: '100 − 37', res: 63 },
        { expr: '5 · 3', res: 15 },
        { expr: '7 · 8', res: 56 },
        { expr: '24 + 27', res: 51 },
        { expr: '80 − 36', res: 44 },
        { expr: '9 · 6', res: 54 },
        { expr: '81 − 42', res: 39 },
        { expr: '39 + 36', res: 75 },
        { expr: '100 − 8', res: 92 },
        { expr: '300 + 50 + 7', res: 357 }
      ];
      const t = pick(tasks);
      const qs = quersumme(t.res);
      return {
        topicId: 'quersumme',
        tag: 'Rechnen & Quersumme',
        prompt: `Rechne zuerst die Aufgabe aus und berechne dann die Quersumme des Ergebnisses.`,
        hint: 'Schritt 1: Ergebnis ausrechnen. Schritt 2: Alle Ziffern des Ergebnisses zusammenzählen.',
        visualHtml: `
          <div class="compare-stage">
            <div class="compare-num num">${t.expr}</div>
          </div>
        `,
        type: 'calc_and_qs',
        expected: { res: t.res, qs },
        explain: `${t.expr} = ${t.res}. Die Quersumme von ${t.res} ist ${String(t.res).split('').join(' + ')} = ${qs}.`
      };
    }

    // Passende Zahl zur Quersumme finden
    const targetQs = pick([6, 8, 9, 10, 12, 13, 14, 15, 17]);
    return {
      topicId: 'quersumme',
      tag: 'Zahl zur Quersumme finden',
      prompt: `Schreibe irgendeine Zahl bis 1000 auf, die die Quersumme ${targetQs} hat!`,
      hint: `Überlege dir 2 oder 3 Ziffern, die zusammen ${targetQs} ergeben (z. B. 5 + ${targetQs - 5 > 9 ? '4 + ' + (targetQs - 9) : targetQs - 5} = ${targetQs}).`,
      visualHtml: `
        <div class="compare-stage">
          <div class="compare-num" style="background:var(--bg-amber-soft);color:#92400e;">Qs = ${targetQs}</div>
        </div>
      `,
      type: 'custom_qs',
      targetQs,
      explain: `Jede Zahl zwischen 1 und 1000, deren Ziffernsumme ${targetQs} ist, ist richtig!`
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

  function genZahlenraetsel() {
    const r = pick(RIDDLES);
    return {
      topicId: 'zahlenraetsel',
      tag: 'Zahlenrätsel',
      prompt: 'Löse das Zahlenrätsel! Wie heißt die gesuchte Zahl?',
      hint: r.hint,
      visualHtml: `<div class="story-card">${r.text}</div>`,
      type: 'single_number',
      unit: '',
      expected: r.answer,
      explain: r.explain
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
      text: 'Leonie hat 140 € in ihrer Spardose. Sie wünscht sich eine neue Gitarre. Diese kostet 230 €. Wie viel Euro muss Leonie noch sparen?',
      unit: '€',
      answer: 90,
      hint: 'Rechne von 140 € bis 230 € (z. B. erst + 60 bis 200, dann + 30 bis 230).',
      explain: 'Rechnung: 230 € − 140 € = 90 €. Antwort: Leonie muss noch 90 € sparen.'
    },
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Familie Wagner kauft einen neuen Fahrradanhänger für 365 €. Papa gibt dem Verkäufer 400 €. Wie viel Euro bekommt er zurück?',
      unit: '€',
      answer: 35,
      hint: 'Ergänze von 365 € bis 400 €: erst + 5 bis 370, dann + 30 bis 400.',
      explain: 'Rechnung: 400 € − 365 € = 35 €. Antwort: Papa bekommt 35 € zurück.'
    },
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Emil möchte sich einen Roller kaufen. Dieser kostet 120 €. Emil hat schon die Hälfte gespart und bekommt noch 20 € von Oma. Wie viel Euro fehlen ihm noch?',
      unit: '€',
      answer: 40,
      hint: 'Schritt 1: Die Hälfte von 120 € ist 60 €. Schritt 2: Plus 20 € von Oma = 80 €. Schritt 3: Wie viel fehlt bis 120 €?',
      explain: 'Hälfte von 120 € = 60 €. 60 € + 20 € = 80 €. 120 € − 80 € = 40 € fehlen ihm noch.'
    },
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Theo hat 21 € Taschengeld. Er kauft ein Schnitzmesser für 11 € und Schutzhandschuhe für 9 €. Wie viel Euro hat er übrig?',
      unit: '€',
      answer: 1,
      hint: 'Rechne erst zusammen, wie viel er ausgibt (11 € + 9 €), und ziehe das von 21 € ab.',
      explain: '11 € + 9 € = 20 €. 21 € − 20 € = 1 €. Theo hat noch 1 € übrig.'
    },
    {
      tag: 'Sachaufgabe mit Geld',
      text: 'Ida möchte ein Skateboard für 34 € kaufen. Sie hat 15 € gespart und Opa gibt ihr 17 € dazu. Wie viel Euro fehlen ihr noch?',
      unit: '€',
      answer: 2,
      hint: 'Rechne erst aus, wie viel Geld Ida zusammen hat: 15 € + 17 €.',
      explain: '15 € + 17 € = 32 €. Bis 34 € fehlen noch 2 € (das Geld reicht also knapp nicht).'
    },
    {
      tag: 'Euro & Cent vergleichen',
      text: 'Merle hat in ihrem Sparschwein 934 Cent. Ihr Bruder Fritz hat 8,66 Euro. Wie viel Cent hat Merle mehr als Fritz?',
      unit: 'Cent',
      answer: 68,
      hint: 'Wandle zuerst um: 8,66 Euro = 866 Cent. Rechne dann 934 Cent − 866 Cent.',
      explain: '8,66 € = 866 Cent. 934 − 866 = 68 Cent. Merle hat 68 Cent mehr gespart.'
    },
    {
      tag: 'Sachaufgabe mit Tabelle',
      text: 'Schau in die Tabelle der Wiesenschule: Wie viele Kinder sind insgesamt in den Klassen 3 und 4? (Achtung: 3a, 3b, 4a und 4b!)',
      extraHtml: SCHOOL_TABLE_HTML,
      unit: 'Kinder',
      answer: 66,
      hint: 'Lies in der Zeile „insgesamt“ alle vier Spalten ab: 3a (19), 3b (17), 4a (15) und 4b (15).',
      explain: '19 + 17 + 15 + 15 = 66 Kinder in den Klassen 3 und 4.'
    },
    {
      tag: 'Sachaufgabe mit Tabelle',
      text: 'Schau in die Tabelle der Wiesenschule: Wie viele Jungen sind insgesamt in Klasse 3 (3a und 3b)?',
      extraHtml: SCHOOL_TABLE_HTML,
      unit: 'Jungen',
      answer: 19,
      hint: 'Lies in der Zeile „Jungen“ die Spalten 3a und 3b ab.',
      explain: '13 + 6 = 19 Jungen in Klasse 3.'
    }
  ];

  function genSachaufgaben(forceTricky) {
    const mode = forceTricky
      ? pick(['story', 'div_rest'])
      : pick(['story', 'story', 'geld_zaehlen', 'ergaenzen', 'div_rest']);

    if (mode === 'story') {
      const p = pick(WORD_PROBLEMS);
      return {
        topicId: 'sachaufgaben',
        tag: p.tag,
        prompt: 'Lies die Sachaufgabe genau und berechne die Lösung.',
        hint: p.hint,
        visualHtml: `<div class="story-card">${p.text}${p.extraHtml || ''}</div>`,
        type: 'single_number',
        unit: p.unit,
        expected: p.answer,
        explain: p.explain
      };
    }

    if (mode === 'geld_zaehlen') {
      const sets = [
        { bills: [200, 200, 100, 50], coins: [] },
        { bills: [200, 200, 20, 20, 20], coins: [2, 2, 2, 2] },
        { bills: [200, 100, 50, 20, 10, 5], coins: [2, 1] },
        { bills: [100, 100, 50, 20, 5], coins: [2, 2, 1] },
        { bills: [200, 50, 50, 10, 10], coins: [2, 1, 1] }
      ];
      const s = pick(sets);
      const total =
        s.bills.reduce((a, b) => a + b, 0) + s.coins.reduce((a, b) => a + b, 0);
      const tray = `
        <div class="money-tray">
          ${s.bills.map((b) => `<span class="money-bill bill-${b}">${b} €</span>`).join('')}
          ${s.coins.map((c) => `<span class="money-coin">${c} €</span>`).join('')}
        </div>
      `;
      return {
        topicId: 'sachaufgaben',
        tag: 'Geldbetrag bestimmen',
        prompt: 'Wie viel Euro sind es insgesamt?',
        hint: 'Zähle immer von den großen Scheinen zu den kleinen Münzen!',
        visualHtml: `<div class="story-card">Zähle alle Scheine und Münzen zusammen:${tray}</div>`,
        type: 'single_number',
        unit: '€',
        expected: total,
        explain: `Alle Scheine (${s.bills.join(' + ')}) und Münzen (${s.coins.length ? s.coins.join(' + ') : '0'}) ergeben zusammen ${total} €.`
      };
    }

    if (mode === 'ergaenzen') {
      const pairs = [
        [210, 300], [340, 400], [460, 500], [650, 700], [370, 400],
        [240, 1000], [760, 1000], [740, 1000], [260, 1000], [840, 900]
      ];
      const [start, goal] = pick(pairs);
      const diff = goal - start;
      return {
        topicId: 'sachaufgaben',
        tag: 'Ergänzen mit Euro',
        prompt: `Ergänze bis ${goal} €!`,
        hint: goal === 1000
          ? `Ergänze erst zum nächsten Hunderter (${Math.ceil(start / 100) * 100} €) und dann weiter bis 1000 €.`
          : `Wie viele Zehner fehlen von ${start} € bis ${goal} €?`,
        visualHtml: `
          <div class="compare-stage">
            <div class="compare-num num">${start} € + ? = ${goal} €</div>
          </div>
        `,
        type: 'single_number',
        unit: '€',
        expected: diff,
        explain: `${start} € + ${diff} € = ${goal} €.`
      };
    }

    // Bonus: Dividieren mit Rest (AH S. 9)
    const divisors = [3, 4, 5, 6, 7, 8, 9];
    const div = pick(divisors);
    const q = randInt(2, 9);
    const r = randInt(1, div - 1);
    const dividend = q * div + r;
    return {
      topicId: 'sachaufgaben',
      tag: 'Dividieren mit Rest',
      prompt: `Rechne die Geteiltaufgabe mit Rest aus:`,
      hint: `Überlege mit der ${div}er-Reihe: Wie oft passt die ${div} ganz in die ${dividend}? Was bleibt als Rest übrig?`,
      visualHtml: `
        <div class="compare-stage">
          <div class="compare-num num">${dividend} : ${div}</div>
        </div>
      `,
      type: 'div_rest',
      expected: { q, r },
      explain: `${q} · ${div} = ${q * div}. Bis ${dividend} bleiben ${r} übrig → ${dividend} : ${div} = ${q} R ${r}.`
    };
  }

  /* ==========================================================================
     Öffentliche Factory-Funktionen
     ========================================================================== */

  function generateQuestion(topicId, forceTricky) {
    switch (topicId) {
      case 'steckbriefe':   return genSteckbriefe(forceTricky);
      case 'zahlenstrahl':  return genZahlenstrahl(forceTricky);
      case 'nachbarzahlen': return genNachbarzahlen(forceTricky);
      case 'runden':        return genRunden(forceTricky);
      case 'quersumme':     return genQuersumme(forceTricky);
      case 'zahlenraetsel': return genZahlenraetsel();
      case 'sachaufgaben':  return genSachaufgaben(forceTricky);
      default:              return genSteckbriefe(false);
    }
  }

  function generateSession(modeId) {
    if (modeId === 'probearbeit') {
      // 2 Aufgaben aus jedem der 7 Themen = 14 Aufgaben (realistische Lernzielkontrolle)
      const list = [];
      TOPICS.forEach((t) => {
        list.push(generateQuestion(t.id, false));
        list.push(generateQuestion(t.id, true));
      });
      return list;
    }

    if (modeId === 'stolpersteine') {
      // Gezieltes Training der typischen Fehlerquellen aus dem Arbeitsheft
      const focusOrder = [
        'steckbriefe', 'zahlenstrahl', 'nachbarzahlen', 'runden',
        'quersumme', 'sachaufgaben', 'steckbriefe', 'runden'
      ];
      return focusOrder.map((id) => generateQuestion(id, true));
    }

    // Reguläre Übungsrunde: 8 abwechslungsreiche Aufgaben im gewählten Thema
    const list = [];
    for (let i = 0; i < 8; i++) {
      list.push(generateQuestion(modeId, i % 3 === 2));
    }
    return list;
  }

  global.MatheData = {
    TOPICS,
    quersumme,
    zahlZuWort,
    generateSession
  };
})(window);
