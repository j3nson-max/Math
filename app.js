/* ==========================================================================
   Mathe-Trainer Klasse 3 — App-Logik & Interaktion
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'mathe_trainer_kl3_v1';

  const state = {
    progress: loadProgress(),
    soundOn: true,
    mode: null,          // topicId | 'probearbeit' | 'stolpersteine' | 'wiederholung'
    isExam: false,
    questions: [],
    index: 0,
    attempts: 0,
    checked: false,
    results: [],         // { question, isCorrect, userSummary }
    // Temporärer Eingabe-Zustand für Klick-Aufgaben
    selectedChoice: null,
    selectedCloser: null,
    orderedTiles: []
  };

  /* ---------- Persistenz & Wiederholungskiste ---------- */

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.reviewQueue)) parsed.reviewQueue = [];
        return parsed;
      }
    } catch (_) {}
    return { totalStars: 0, topics: {}, reviewQueue: [] };
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    } catch (_) {}
  }

  function recordTopicResult(topicId, isCorrect) {
    if (!state.progress.topics[topicId]) {
      state.progress.topics[topicId] = { solved: 0, correct: 0 };
    }
    state.progress.topics[topicId].solved += 1;
    if (isCorrect) {
      state.progress.topics[topicId].correct += 1;
      state.progress.totalStars += 1;
    }
    saveProgress();
    updateStarHeader();
  }

  function addToReviewQueue(q) {
    const key = `${q.topicId}:${q.tag}`;
    const exists = state.progress.reviewQueue.some((item) => item.key === key);
    if (!exists) {
      state.progress.reviewQueue.push({
        key,
        topicId: q.topicId,
        tag: q.tag,
        addedAt: Date.now()
      });
      if (state.progress.reviewQueue.length > 16) {
        state.progress.reviewQueue.shift();
      }
      saveProgress();
    }
  }

  function removeFromReviewQueue(q) {
    const key = q.reviewKey || `${q.topicId}:${q.tag}`;
    const before = state.progress.reviewQueue.length;
    state.progress.reviewQueue = state.progress.reviewQueue.filter((item) => item.key !== key);
    if (state.progress.reviewQueue.length !== before) {
      saveProgress();
    }
  }

  /* ---------- Sanfte Sound-Effekte (Web Audio API) ---------- */

  let audioCtx = null;

  function playTone(isSuccess) {
    if (!state.soundOn) return;
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audioCtx = new Ctx();
      }
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      if (isSuccess) {
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.11); // E5
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
      } else {
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.22);
      }
    } catch (_) {}
  }

  /* ---------- DOM-Referenzen ---------- */

  const el = {
    siteHeader: document.getElementById('site-header'),
    viewHome: document.getElementById('view-home'),
    viewPractice: document.getElementById('view-practice'),
    viewSummary: document.getElementById('view-summary'),
    totalStars: document.getElementById('total-stars'),
    soundBtn: document.getElementById('sound-toggle'),
    soundBtnFocus: document.getElementById('sound-toggle-focus'),
    homeBtn: document.getElementById('home-btn'),
    topicGrid: document.getElementById('topic-grid'),
    startExamBtn: document.getElementById('start-exam-btn'),
    startReviewBtn: document.getElementById('start-review-btn'),
    startTrickyBtn: document.getElementById('start-tricky-btn'),
    backHomeBtn: document.getElementById('back-home-btn'),
    stepIndicator: document.getElementById('step-indicator'),
    progressFill: document.getElementById('practice-progress-fill'),
    repeatNote: document.getElementById('repeat-note'),
    questionPrompt: document.getElementById('question-prompt'),
    hintToggleBtn: document.getElementById('hint-toggle-btn'),
    hintBox: document.getElementById('hint-box'),
    questionVisual: document.getElementById('question-visual'),
    answerArea: document.getElementById('answer-area'),
    numpad: document.getElementById('numpad'),
    feedbackBanner: document.getElementById('feedback-banner'),
    checkBtn: document.getElementById('check-btn'),
    nextBtn: document.getElementById('next-btn'),
    summaryStars: document.getElementById('summary-stars'),
    summaryScore: document.getElementById('summary-score'),
    summaryMsg: document.getElementById('summary-msg'),
    reviewList: document.getElementById('review-list'),
    retryBtn: document.getElementById('retry-btn'),
    summaryHomeBtn: document.getElementById('summary-home-btn')
  };

  /* ---------- Ansichts-Wechsel ---------- */

  function showView(name) {
    el.siteHeader.classList.toggle('hidden', name === 'practice');
    el.viewHome.classList.toggle('hidden', name !== 'home');
    el.viewPractice.classList.toggle('hidden', name !== 'practice');
    el.viewSummary.classList.toggle('hidden', name !== 'summary');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateStarHeader() {
    el.totalStars.textContent = String(state.progress.totalStars);
  }

  /* ---------- Startseite rendern ---------- */

  function renderHome() {
    updateStarHeader();

    // Wiederholungskiste anzeigen, wenn gespeicherte Fehler vorhanden sind
    const revCount = state.progress.reviewQueue.length;
    if (el.startReviewBtn) {
      el.startReviewBtn.classList.toggle('hidden', revCount === 0);
      el.startReviewBtn.textContent = `Wiederholen (${revCount})`;
    }

    el.topicGrid.innerHTML = MatheData.TOPICS.map((t) => {
      const stats = state.progress.topics[t.id] || { solved: 0, correct: 0 };
      const hasStars = stats.correct > 0;
      return `
        <button class="topic-card" type="button" data-topic="${t.id}" id="topic-card-${t.id}">
          <div class="topic-card-main">
            <h3 class="topic-title">${t.shortTitle}</h3>
            <p class="topic-desc">${t.desc}</p>
          </div>
          <span class="topic-stat ${hasStars ? 'has-stars' : ''} num">★ ${stats.correct}</span>
        </button>
      `;
    }).join('');

    el.topicGrid.querySelectorAll('.topic-card').forEach((btn) => {
      btn.addEventListener('click', () => startSession(btn.dataset.topic));
    });
  }

  /* ---------- Session starten ---------- */

  function startSession(modeId) {
    state.mode = modeId;
    state.isExam = modeId === 'probearbeit';
    state.questions = MatheData.generateSession(modeId, state.progress.reviewQueue);
    state.index = 0;
    state.results = [];
    showView('practice');
    renderQuestion();
  }

  /* ---------- Aktuelle Aufgabe rendern ---------- */

  function renderQuestion() {
    const q = state.questions[state.index];
    state.checked = false;
    state.attempts = 0;
    state.selectedChoice = null;
    state.selectedCloser = null;
    state.orderedTiles = [];

    const total = state.questions.length;
    el.stepIndicator.textContent = `${state.index + 1} / ${total}`;
    el.progressFill.style.width = `${Math.round((state.index / total) * 100)}%`;

    if (el.repeatNote) {
      el.repeatNote.classList.toggle('hidden', !q.isRepeat);
    }

    el.questionPrompt.textContent = q.prompt;
    el.questionVisual.innerHTML = q.visualHtml || '';

    // Hilfe mit vorgerechnetem Buch-Beispiel
    el.hintBox.classList.add('hidden');
    el.hintBox.innerHTML = `<div><strong>Hilfe:</strong> ${q.hint}</div>${q.exampleHtml || ''}`;
    el.hintToggleBtn.textContent = '? Hilfe';

    // Feedback & Buttons zurücksetzen
    el.feedbackBanner.classList.add('hidden');
    el.feedbackBanner.className = 'feedback-banner hidden';
    el.checkBtn.classList.remove('hidden');
    el.checkBtn.textContent = 'Prüfen';
    el.checkBtn.disabled = false;
    el.nextBtn.classList.add('hidden');
    el.nextBtn.textContent =
      state.index + 1 === total ? 'Auswertung →' : 'Weiter →';

    renderAnswerUI(q);
    setupNumpad();
  }

  /* ---------- Eigenes Ziffernfeld (Tablet & Handy) ---------- */

  function getEnabledInputs() {
    return Array.from(el.answerArea.querySelectorAll('input')).filter((i) => !i.disabled);
  }

  function setActiveInput(inp) {
    el.answerArea.querySelectorAll('input').forEach((i) => i.classList.remove('is-active'));
    state.activeInput = inp || null;
    if (inp && !inp.disabled) {
      inp.classList.add('is-active');
    }
  }

  function lockNumpad(locked) {
    if (!el.numpad) return;
    el.numpad.querySelectorAll('.numpad-key').forEach((btn) => {
      btn.disabled = locked;
    });
    if (locked) {
      el.answerArea.querySelectorAll('input').forEach((i) => i.classList.remove('is-active'));
    }
  }

  function setupNumpad() {
    if (!el.numpad) return;
    const inputs = Array.from(el.answerArea.querySelectorAll('input'));
    if (inputs.length === 0) {
      el.numpad.classList.add('hidden');
      el.numpad.innerHTML = '';
      state.activeInput = null;
      return;
    }

    // Auf Touch-Geräten verhindert inputmode="none" die riesige System-Tastatur;
    // auf PC/Laptop funktioniert die physische Tastatur trotzdem ganz normal!
    inputs.forEach((inp) => {
      inp.setAttribute('inputmode', 'none');
      inp.addEventListener('focus', () => setActiveInput(inp));
      inp.addEventListener('click', () => setActiveInput(inp));
    });

    setActiveInput(inputs[0]);
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      inputs[0].focus();
    }

    const multi = inputs.length > 1;
    const lastKey = multi
      ? { label: '→', action: 'next', aria: 'Nächstes Feld' }
      : { label: 'C', action: 'clear', aria: 'Leeren' };

    const keys = [
      { label: '1', digit: '1' },
      { label: '2', digit: '2' },
      { label: '3', digit: '3' },
      { label: '4', digit: '4' },
      { label: '5', digit: '5' },
      { label: '⌫', action: 'back', aria: 'Löschen' },
      { label: '6', digit: '6' },
      { label: '7', digit: '7' },
      { label: '8', digit: '8' },
      { label: '9', digit: '9' },
      { label: '0', digit: '0' },
      lastKey
    ];

    el.numpad.innerHTML = keys
      .map((k) => {
        const cls = k.action ? 'numpad-key key-action' : 'numpad-key num';
        const attr = k.action ? `data-action="${k.action}"` : `data-digit="${k.digit}"`;
        const aria = k.aria ? `aria-label="${k.aria}"` : '';
        return `<button type="button" class="${cls}" ${attr} ${aria}>${k.label}</button>`;
      })
      .join('');
    el.numpad.classList.remove('hidden');

    el.numpad.querySelectorAll('.numpad-key').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.checked) return;
        const enabled = getEnabledInputs();
        if (enabled.length === 0) return;

        let target = state.activeInput;
        if (!target || target.disabled) {
          target = enabled[0];
          setActiveInput(target);
        }

        if (btn.dataset.digit !== undefined) {
          const singleDigit = ['ans-h', 'ans-z', 'ans-e'].includes(target.id);
          const maxLen = singleDigit ? 1 : 4;
          target.classList.remove('is-wrong');
          if (singleDigit) {
            target.value = btn.dataset.digit;
            const idx = enabled.indexOf(target);
            if (idx >= 0 && idx + 1 < enabled.length) {
              setActiveInput(enabled[idx + 1]);
            }
          } else if (target.value.length < maxLen) {
            target.value += btn.dataset.digit;
          }
          return;
        }

        const act = btn.dataset.action;
        if (act === 'back') {
          target.classList.remove('is-wrong');
          target.value = target.value.slice(0, -1);
        } else if (act === 'clear') {
          target.classList.remove('is-wrong');
          target.value = '';
        } else if (act === 'next') {
          const idx = enabled.indexOf(target);
          const next = enabled[(idx + 1) % enabled.length];
          setActiveInput(next);
        }
      });
    });
  }

  function renderAnswerUI(q) {
    if (q.type === 'single_number' || q.type === 'custom_qs') {
      if (q.inlinePrefix || q.inlineSuffix) {
        el.answerArea.innerHTML = `
          <div class="inline-math-row num">
            ${q.inlinePrefix ? `<span>${q.inlinePrefix}</span>` : ''}
            <input id="ans-main" class="num-input md" type="number" inputmode="numeric" autocomplete="off" placeholder="?" aria-label="Lösung" />
            ${q.inlineSuffix ? `<span>${q.inlineSuffix}</span>` : ''}
          </div>
        `;
      } else {
        el.answerArea.innerHTML = `
          <div class="input-row">
            <input id="ans-main" class="num-input" type="number" inputmode="numeric" autocomplete="off" placeholder="?" aria-label="Lösung" />
            ${q.unit ? `<span>${q.unit}</span>` : ''}
          </div>
        `;
      }
      return;
    }

    if (q.type === 'hze_input') {
      el.answerArea.innerHTML = `
        <div style="display:flex;justify-content:center;">
          <div class="hze-table with-zahl">
            <div class="hze-head">H</div>
            <div class="hze-head">Z</div>
            <div class="hze-head">E</div>
            <div class="hze-head">Zahl</div>
            <div class="hze-cell"><input id="ans-h" class="num-input sm" type="number" inputmode="numeric" min="0" max="9" aria-label="Hunderter" /></div>
            <div class="hze-cell"><input id="ans-z" class="num-input sm" type="number" inputmode="numeric" min="0" max="9" aria-label="Zehner" /></div>
            <div class="hze-cell"><input id="ans-e" class="num-input sm" type="number" inputmode="numeric" min="0" max="9" aria-label="Einer" /></div>
            <div class="hze-cell"><input id="ans-zahl" class="num-input md" type="number" inputmode="numeric" aria-label="Zahl" /></div>
          </div>
        </div>
      `;
      return;
    }

    if (q.type === 'zerlegung') {
      el.answerArea.innerHTML = `
        <div class="inline-math-row num">
          <span>${q.num} =</span>
          <input id="ans-hval" class="num-input md" type="number" inputmode="numeric" placeholder="H" aria-label="Hunderterwert" />
          <span>+</span>
          <input id="ans-zval" class="num-input md" type="number" inputmode="numeric" placeholder="Z" aria-label="Zehnerwert" />
          <span>+</span>
          <input id="ans-eval" class="num-input sm" type="number" inputmode="numeric" placeholder="E" aria-label="Einerwert" />
        </div>
      `;
      return;
    }

    if (q.type === 'compare') {
      el.answerArea.innerHTML = `
        <div class="compare-stage">
          <div class="compare-num num">${q.left}</div>
          <div id="compare-slot" class="compare-slot">?</div>
          <div class="compare-num num">${q.right}</div>
        </div>
        <div class="choice-grid">
          <button type="button" class="choice-btn" data-val="<">&lt;</button>
          <button type="button" class="choice-btn" data-val="=">=</button>
          <button type="button" class="choice-btn" data-val=">">&gt;</button>
        </div>
      `;
      el.answerArea.querySelectorAll('.choice-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state.checked) return;
          state.selectedChoice = btn.dataset.val;
          el.answerArea.querySelectorAll('.choice-btn').forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
          const slot = document.getElementById('compare-slot');
          slot.textContent = btn.dataset.val;
          slot.classList.add('filled');
        });
      });
      return;
    }

    if (q.type === 'multiple_choice') {
      el.answerArea.innerHTML = `
        <div class="choice-grid">
          ${q.options
            .map((opt) => `<button type="button" class="choice-btn num" data-val="${opt}">${opt}</button>`)
            .join('')}
        </div>
      `;
      el.answerArea.querySelectorAll('.choice-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state.checked) return;
          state.selectedChoice = btn.dataset.val;
          el.answerArea.querySelectorAll('.choice-btn').forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });
      return;
    }

    if (q.type === 'order') {
      const isDesc = q.direction === 'desc';
      el.answerArea.innerHTML = `
        <div>
          <span class="order-direction-banner ${isDesc ? 'desc' : 'asc'}">
            ${isDesc ? '↓ Größte Zahl zuerst' : '↑ Kleinste Zahl zuerst'}
          </span>
        </div>
        <div id="order-slots" class="order-slots" aria-label="Deine Reihenfolge">
          <span style="color:var(--ink-soft);font-weight:700;font-size:0.9rem;">Zahlen unten der Reihe nach antippen …</span>
        </div>
        <div id="order-pool" class="choice-grid">
          ${q.tiles
            .map((val, idx) => `<button type="button" class="order-tile num" data-idx="${idx}" data-val="${val}">${val}</button>`)
            .join('')}
        </div>
        <div style="text-align:center;">
          <button type="button" id="order-reset-btn" class="btn btn-quiet">↺ Neu ordnen</button>
        </div>
      `;
      const pool = document.getElementById('order-pool');
      const resetBtn = document.getElementById('order-reset-btn');

      function refreshOrderSlots() {
        const slots = document.getElementById('order-slots');
        if (state.orderedTiles.length === 0) {
          slots.innerHTML =
            '<span style="color:var(--ink-soft);font-weight:700;font-size:0.9rem;">Zahlen unten der Reihe nach antippen …</span>';
        } else {
          slots.innerHTML = state.orderedTiles
            .map(
              (item, pos) =>
                `<button type="button" class="order-tile placed num" data-pos="${pos}" title="Antippen zum Entfernen">${item.val}</button>`
            )
            .join('');
          slots.querySelectorAll('.order-tile.placed').forEach((btn) => {
            btn.addEventListener('click', () => {
              if (state.checked) return;
              const removed = state.orderedTiles.splice(Number(btn.dataset.pos), 1)[0];
              const origBtn = pool.querySelector(`[data-idx="${removed.idx}"]`);
              if (origBtn) origBtn.classList.remove('used');
              refreshOrderSlots();
            });
          });
        }
      }

      pool.querySelectorAll('.order-tile').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state.checked || btn.classList.contains('used')) return;
          btn.classList.add('used');
          state.orderedTiles.push({ idx: btn.dataset.idx, val: Number(btn.dataset.val) });
          refreshOrderSlots();
        });
      });

      resetBtn.addEventListener('click', () => {
        if (state.checked) return;
        state.orderedTiles = [];
        pool.querySelectorAll('.order-tile').forEach((b) => b.classList.remove('used'));
        refreshOrderSlots();
      });
      return;
    }

    if (q.type === 'neighbors') {
      el.answerArea.innerHTML = `
        <div class="book-table">
          <div class="book-table-head">${q.leftLabel}</div>
          <div class="book-table-head">${q.centerLabel || 'Z'}</div>
          <div class="book-table-head">${q.rightLabel}</div>
          <div class="book-table-cell">
            <input id="ans-left" class="num-input md" type="number" inputmode="numeric" placeholder="?" aria-label="${q.leftLabel} links" />
          </div>
          <div class="book-table-cell">
            <span class="book-table-center num">${q.center}</span>
          </div>
          <div class="book-table-cell">
            <input id="ans-right" class="num-input md" type="number" inputmode="numeric" placeholder="?" aria-label="${q.rightLabel} rechts" />
          </div>
        </div>
        ${
          q.askCloser
            ? `
          <div class="closer-picker">
            <p>${q.closerQuestion}</p>
            <div class="choice-grid">
              <button type="button" class="choice-btn" data-closer="left">← links (${q.leftLabel})</button>
              <button type="button" class="choice-btn" data-closer="right">rechts (${q.rightLabel}) →</button>
            </div>
          </div>`
            : ''
        }
      `;
      if (q.askCloser) {
        el.answerArea.querySelectorAll('[data-closer]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (state.checked) return;
            state.selectedCloser = btn.dataset.closer;
            el.answerArea.querySelectorAll('[data-closer]').forEach((b) => b.classList.remove('selected'));
            btn.classList.add('selected');
          });
        });
      }
      return;
    }

    if (q.type === 'calc_and_qs') {
      el.answerArea.innerHTML = `
        <div class="inline-math-row num">
          <span>${q.expr} =</span>
          <input id="ans-res" class="num-input md" type="number" inputmode="numeric" placeholder="?" aria-label="Ergebnis" />
          <span style="margin-left:0.5rem;">Qs:</span>
          <input id="ans-qs" class="num-input sm" type="number" inputmode="numeric" placeholder="?" aria-label="Quersumme" />
        </div>
      `;
      return;
    }

    if (q.type === 'div_rest') {
      el.answerArea.innerHTML = `
        <div class="inline-math-row num">
          <span>${q.expr} =</span>
          <input id="ans-q" class="num-input sm" type="number" inputmode="numeric" placeholder="?" aria-label="Ergebnis" />
          <span>R</span>
          <input id="ans-r" class="num-input sm" type="number" inputmode="numeric" placeholder="?" aria-label="Rest" />
        </div>
      `;
    }
  }

  /* ---------- Antwort prüfen ---------- */

  function numVal(id) {
    const inp = document.getElementById(id);
    if (!inp || inp.value.trim() === '') return null;
    return Number(inp.value.trim());
  }

  function markInput(id, ok, lock) {
    const inp = document.getElementById(id);
    if (!inp) return;
    inp.classList.remove('is-correct', 'is-wrong');
    inp.classList.add(ok ? 'is-correct' : 'is-wrong');
    if (lock || ok) {
      inp.disabled = true;
    } else {
      inp.disabled = false;
      inp.addEventListener(
        'input',
        () => inp.classList.remove('is-wrong'),
        { once: true }
      );
    }
  }

  function checkAnswer() {
    if (state.checked) return;
    const q = state.questions[state.index];
    let isCorrect = false;
    let userSummary = '';
    let incomplete = false;
    let inputData = {};
    const fieldChecks = []; // [{ id, ok }]

    if (q.type === 'single_number') {
      const v = numVal('ans-main');
      if (v === null) incomplete = true;
      else {
        isCorrect = v === q.expected;
        userSummary = `${v}${q.unit ? ' ' + q.unit : ''}`;
        inputData = { val: v };
        fieldChecks.push({ id: 'ans-main', ok: isCorrect });
      }
    } else if (q.type === 'custom_qs') {
      const v = numVal('ans-main');
      if (v === null) incomplete = true;
      else {
        isCorrect = v >= 1 && v <= 1000 && MatheData.quersumme(v) === q.targetQs;
        userSummary = `${v} (Qs = ${MatheData.quersumme(Math.abs(v))})`;
        inputData = { val: v };
        fieldChecks.push({ id: 'ans-main', ok: isCorrect });
      }
    } else if (q.type === 'hze_input') {
      const h = numVal('ans-h');
      const z = numVal('ans-z');
      const e = numVal('ans-e');
      const zahl = numVal('ans-zahl');
      if (h === null || z === null || e === null || zahl === null) incomplete = true;
      else {
        const okH = h === q.expected.h;
        const okZ = z === q.expected.z;
        const okE = e === q.expected.e;
        const okZahl = zahl === q.expected.zahl;
        isCorrect = okH && okZ && okE && okZahl;
        userSummary = `H:${h}, Z:${z}, E:${e} → ${zahl}`;
        inputData = { h, z, e, zahl };
        fieldChecks.push(
          { id: 'ans-h', ok: okH },
          { id: 'ans-z', ok: okZ },
          { id: 'ans-e', ok: okE },
          { id: 'ans-zahl', ok: okZahl }
        );
      }
    } else if (q.type === 'zerlegung') {
      const hVal = numVal('ans-hval');
      const zVal = numVal('ans-zval');
      const eVal = numVal('ans-eval');
      if (hVal === null || zVal === null || eVal === null) incomplete = true;
      else {
        const okH = hVal === q.expected.hVal;
        const okZ = zVal === q.expected.zVal;
        const okE = eVal === q.expected.eVal;
        isCorrect = okH && okZ && okE;
        userSummary = `${hVal} + ${zVal} + ${eVal}`;
        inputData = { hVal, zVal, eVal };
        fieldChecks.push(
          { id: 'ans-hval', ok: okH },
          { id: 'ans-zval', ok: okZ },
          { id: 'ans-eval', ok: okE }
        );
      }
    } else if (q.type === 'compare' || q.type === 'multiple_choice') {
      if (!state.selectedChoice) incomplete = true;
      else {
        isCorrect = state.selectedChoice === q.expected;
        userSummary = state.selectedChoice;
        inputData = { choice: state.selectedChoice };
      }
    } else if (q.type === 'order') {
      if (state.orderedTiles.length < q.expected.length) incomplete = true;
      else {
        const vals = state.orderedTiles.map((t) => t.val);
        isCorrect = vals.every((v, i) => v === q.expected[i]);
        userSummary = vals.join(', ');
        inputData = { vals };
      }
    } else if (q.type === 'neighbors') {
      const l = numVal('ans-left');
      const r = numVal('ans-right');
      if (l === null || r === null || (q.askCloser && !state.selectedCloser)) incomplete = true;
      else {
        const okL = l === q.expected.left;
        const okR = r === q.expected.right;
        const okC = !q.askCloser || state.selectedCloser === q.expected.closer;
        isCorrect = okL && okR && okC;
        userSummary = `${l} | ${q.center} | ${r}`;
        inputData = { left: l, right: r, closer: state.selectedCloser };
        fieldChecks.push(
          { id: 'ans-left', ok: okL },
          { id: 'ans-right', ok: okR }
        );
      }
    } else if (q.type === 'calc_and_qs') {
      const res = numVal('ans-res');
      const qs = numVal('ans-qs');
      if (res === null || qs === null) incomplete = true;
      else {
        const okRes = res === q.expected.res;
        const okQs = qs === q.expected.qs;
        isCorrect = okRes && okQs;
        userSummary = `Ergebnis ${res}, Qs ${qs}`;
        inputData = { res, qs };
        fieldChecks.push(
          { id: 'ans-res', ok: okRes },
          { id: 'ans-qs', ok: okQs }
        );
      }
    } else if (q.type === 'div_rest') {
      const qVal = numVal('ans-q');
      const rVal = numVal('ans-r');
      if (qVal === null || rVal === null) incomplete = true;
      else {
        const okQ = qVal === q.expected.q;
        const okR = rVal === q.expected.r;
        isCorrect = okQ && okR;
        userSummary = `${qVal} R ${rVal}`;
        inputData = { q: qVal, r: rVal };
        fieldChecks.push(
          { id: 'ans-q', ok: okQ },
          { id: 'ans-r', ok: okR }
        );
      }
    }

    if (incomplete) {
      el.feedbackBanner.className = 'feedback-banner retry';
      el.feedbackBanner.innerHTML =
        '<strong>Noch nicht ganz fertig!</strong> Fülle bitte alle Felder aus oder wähle eine Antwort.';
      return;
    }

    state.attempts += 1;

    // 1. Fehler im Übungsmodus → Zweiter Versuch mit gezieltem Diagnose-Hinweis!
    if (!isCorrect && !state.isExam && state.attempts === 1) {
      playTone(false);
      fieldChecks.forEach((f) => markInput(f.id, f.ok, false));
      const hintMsg = MatheData.diagnoseError(q, inputData);
      el.feedbackBanner.className = 'feedback-banner retry';
      el.feedbackBanner.innerHTML = `<strong>Probiere es noch einmal!</strong> ${hintMsg}`;
      el.checkBtn.textContent = 'Nochmal prüfen';

      // Erstes falsches Feld direkt aktivieren
      const firstWrong = fieldChecks.find((f) => !f.ok);
      if (firstWrong) {
        const inp = document.getElementById(firstWrong.id);
        if (inp) {
          setActiveInput(inp);
          if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
            inp.focus();
            inp.select();
          }
        }
      }
      return;
    }

    // Endgültige Auswertung (richtig, Probearbeit oder 2. Versuch)
    fieldChecks.forEach((f) => markInput(f.id, f.ok, true));
    lockNumpad(true);
    if (q.type === 'compare' || q.type === 'multiple_choice') {
      el.answerArea.querySelectorAll('.choice-btn').forEach((btn) => {
        btn.disabled = true;
        if (btn.dataset.val === q.expected) btn.classList.add('is-correct');
        else if (btn.dataset.val === state.selectedChoice && !isCorrect) btn.classList.add('is-wrong');
      });
    }
    if (q.type === 'neighbors' && q.askCloser) {
      const okC = state.selectedCloser === q.expected.closer;
      el.answerArea.querySelectorAll('[data-closer]').forEach((btn) => {
        btn.disabled = true;
        if (btn.dataset.closer === q.expected.closer) btn.classList.add('is-correct');
        else if (btn.dataset.closer === state.selectedCloser && !okC) btn.classList.add('is-wrong');
      });
    }

    state.checked = true;
    state.results.push({ question: q, isCorrect, userSummary });
    recordTopicResult(q.topicId, isCorrect);
    playTone(isCorrect);

    // Wiederholungskiste & Runden-Wiederholung pflegen
    if (!isCorrect) {
      addToReviewQueue(q);
      if (!state.isExam && !q.isRepeat) {
        const retryQ = MatheData.generateSimilarQuestion(q);
        retryQ.isRepeat = true;
        state.questions.push(retryQ);
        el.stepIndicator.textContent = `${state.index + 1} / ${state.questions.length}`;
      }
    } else if (state.attempts === 1) {
      removeFromReviewQueue(q);
    }

    el.feedbackBanner.className = `feedback-banner ${isCorrect ? 'success' : 'error'}`;
    if (isCorrect) {
      const cheers =
        state.attempts === 2
          ? ['Stark! Beim zweiten Versuch geklappt!', 'Genau richtig verbessert!']
          : ['Super gelöst!', 'Genau hingeschaut!', 'Klasse gerechnet!', 'Stark gemacht!'];
      const cheer = cheers[state.index % cheers.length];
      el.feedbackBanner.innerHTML = `<strong>★ ${cheer}</strong> ${q.explain}`;
    } else {
      el.feedbackBanner.innerHTML = `<strong>Hier ist die Lösung:</strong> ${q.explain}`;
    }

    el.nextBtn.textContent =
      state.index + 1 === state.questions.length ? 'Auswertung →' : 'Weiter →';
    el.checkBtn.classList.add('hidden');
    el.nextBtn.classList.remove('hidden');
    el.nextBtn.focus();
  }

  function nextQuestion() {
    if (state.index + 1 < state.questions.length) {
      state.index += 1;
      renderQuestion();
    } else {
      renderSummary();
    }
  }

  /* ---------- Auswertung rendern ---------- */

  function renderSummary() {
    el.progressFill.style.width = '100%';
    const total = state.results.length;
    const correct = state.results.filter((r) => r.isCorrect).length;
    const ratio = total > 0 ? correct / total : 0;

    let starCount = 1;
    let msg = 'Guter Start! Übe die markierten Aufgaben einfach noch einmal.';
    if (ratio >= 0.9) {
      starCount = 3;
      msg = 'Fantastisch! Du bist bestens für die Mathearbeit vorbereitet!';
    } else if (ratio >= 0.7) {
      starCount = 2;
      msg = 'Sehr gut gemacht! Noch ein kleines bisschen Übung und alles sitzt perfekt.';
    }

    el.summaryStars.textContent = '★'.repeat(starCount) + '☆'.repeat(3 - starCount);
    el.summaryScore.textContent = `${correct} von ${total} Aufgaben richtig`;
    el.summaryMsg.textContent = msg;

    el.reviewList.innerHTML = state.results
      .map(
        (r, i) => `
        <div class="review-item ${r.isCorrect ? 'ok' : 'fail'}">
          <div class="review-item-title">
            ${r.isCorrect ? '✓' : '✗'} Aufgabe ${i + 1}: ${r.question.tag}
          </div>
          <div class="review-item-detail">
            Deine Antwort: <strong>${r.userSummary}</strong> · ${r.question.explain}
          </div>
        </div>
      `
      )
      .join('');

    showView('summary');
  }

  /* ---------- Versteckter Elternbereich (5× auf das „3“-Logo tippen) ---------- */

  const parentModal = document.getElementById('parent-modal');
  const parentCancelBtn = document.getElementById('parent-cancel-btn');
  const parentResetBtn = document.getElementById('parent-reset-btn');
  let logoTapCount = 0;
  let logoTapTimer = null;

  function openParentModal() {
    if (parentModal) parentModal.classList.remove('hidden');
  }

  function closeParentModal() {
    if (parentModal) parentModal.classList.add('hidden');
  }

  function resetAllProgress() {
    state.progress = { totalStars: 0, topics: {}, reviewQueue: [] };
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    saveProgress();
    closeParentModal();
    renderHome();
    showView('home');
  }

  if (parentCancelBtn) parentCancelBtn.addEventListener('click', closeParentModal);
  if (parentResetBtn) parentResetBtn.addEventListener('click', resetAllProgress);
  if (parentModal) {
    parentModal.addEventListener('click', (e) => {
      if (e.target === parentModal) closeParentModal();
    });
  }

  /* ---------- Event-Listener ---------- */

  el.homeBtn.addEventListener('click', () => {
    logoTapCount += 1;
    clearTimeout(logoTapTimer);
    if (logoTapCount >= 5) {
      logoTapCount = 0;
      openParentModal();
      return;
    }
    logoTapTimer = setTimeout(() => {
      logoTapCount = 0;
    }, 2500);
    renderHome();
    showView('home');
  });

  el.backHomeBtn.addEventListener('click', () => {
    renderHome();
    showView('home');
  });

  el.summaryHomeBtn.addEventListener('click', () => {
    renderHome();
    showView('home');
  });

  el.startExamBtn.addEventListener('click', () => startSession('probearbeit'));
  if (el.startReviewBtn) {
    el.startReviewBtn.addEventListener('click', () => {
      if (state.progress.reviewQueue.length > 0) startSession('wiederholung');
    });
  }
  el.startTrickyBtn.addEventListener('click', () => startSession('stolpersteine'));
  el.retryBtn.addEventListener('click', () => {
    if (state.mode === 'wiederholung' && state.progress.reviewQueue.length === 0) {
      renderHome();
      showView('home');
    } else {
      startSession(state.mode);
    }
  });

  el.hintToggleBtn.addEventListener('click', () => {
    const isHidden = el.hintBox.classList.toggle('hidden');
    el.hintToggleBtn.textContent = isHidden ? '? Hilfe' : 'Hilfe ausblenden';
  });

  el.checkBtn.addEventListener('click', checkAnswer);
  el.nextBtn.addEventListener('click', nextQuestion);

  function toggleSound() {
    state.soundOn = !state.soundOn;
    const icon = state.soundOn ? '🔊' : '🔇';
    [el.soundBtn, el.soundBtnFocus].forEach((btn) => {
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(state.soundOn));
      btn.textContent = icon;
    });
  }

  el.soundBtn.addEventListener('click', toggleSound);
  if (el.soundBtnFocus) el.soundBtnFocus.addEventListener('click', toggleSound);

  // Enter-Taste für schnelles Arbeiten am PC/Laptop
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (el.viewPractice.classList.contains('hidden')) return;
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    e.preventDefault();
    if (!state.checked) checkAnswer();
    else nextQuestion();
  });

  /* ---------- Service Worker (PWA Offline-Unterstützung) ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  /* ---------- Start ---------- */
  renderHome();
  showView('home');
})();
