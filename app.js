/* ==========================================================================
   Mathe-Trainer Klasse 3 — App-Logik & Interaktion
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'mathe_trainer_kl3_v1';

  const state = {
    progress: loadProgress(),
    soundOn: true,
    mode: null,          // topicId | 'probearbeit' | 'wiederholung'
    isExam: false,
    questions: [],
    index: 0,
    attempts: 0,
    streak: 0,
    checked: false,
    results: [],         // { question, isCorrect, userSummary }
    // Temporärer Eingabe-Zustand für Klick-Aufgaben
    selectedChoice: null,
    selectedCloser: null,
    orderedTiles: []
  };

  /* ---------- Smiley-Sammlung & Persistenz ---------- */

  const SMILEY_GOAL = 20;
  const MAX_PER_TOPIC = 5;
  const SMILEY_POOL = [
    '😊', '😄', '😎', '🥳', '🤩',
    '🤓', '😉', '🥰', '😇', '😁',
    '🤗', '😌', '🤠', '😋', '🧐',
    '😍', '😺', '😸', '😜', '🥹'
  ];
  const TOPIC_MEDALS = [
    { min: 5,  icon: '🥉', name: 'Bronze' },
    { min: 10, icon: '🥈', name: 'Silber' },
    { min: 15, icon: '🥇', name: 'Gold' },
    { min: 25, icon: '💎', name: 'Diamant' }
  ];

  function getTopicMedalInfo(correctCount) {
    const c = Number(correctCount) || 0;
    let current = null;
    let next = null;
    for (let i = 0; i < TOPIC_MEDALS.length; i++) {
      if (c >= TOPIC_MEDALS[i].min) current = TOPIC_MEDALS[i];
      else if (!next) next = TOPIC_MEDALS[i];
    }
    return {
      correct: c,
      current,
      next,
      remaining: next ? next.min - c : 0
    };
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.reviewQueue)) parsed.reviewQueue = [];
        if (!Array.isArray(parsed.smileys)) parsed.smileys = [];
        if (!parsed.cycleTopics || typeof parsed.cycleTopics !== 'object') parsed.cycleTopics = {};
        if (typeof parsed.cycleExam !== 'number' || Number.isNaN(parsed.cycleExam)) parsed.cycleExam = 0;
        if (!parsed.topics || typeof parsed.topics !== 'object') parsed.topics = {};
        if (!parsed.mistakes || typeof parsed.mistakes !== 'object') parsed.mistakes = {};
        return parsed;
      }
    } catch (_) {}
    return { smileys: [], cycleTopics: {}, cycleExam: 0, topics: {}, mistakes: {}, reviewQueue: [] };
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    } catch (_) {}
  }

  function getCycleTotal() {
    const ct = state.progress.cycleTopics || {};
    const topicSum = Object.values(ct).reduce((sum, v) => sum + Math.min(MAX_PER_TOPIC, Number(v) || 0), 0);
    const examSum = Number(state.progress.cycleExam) || 0;
    return topicSum + examSum;
  }

  function playSmileyFanfare() {
    if (!state.soundOn) return;
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audioCtx = new Ctx();
      }
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5
      notes.forEach((freq, i) => {
        const start = audioCtx.currentTime + i * 0.09;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.09, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    } catch (_) {}
  }

  function showSmileyReward(emoji, count, customText) {
    const modal = document.getElementById('smiley-modal');
    const emojiEl = document.getElementById('smiley-modal-emoji');
    const textEl = document.getElementById('smiley-modal-text');
    if (!modal) return;
    if (emojiEl) emojiEl.textContent = emoji;
    if (textEl) {
      textEl.textContent =
        customText ||
        (count === 1
          ? 'Stark! Du hast deinen 1. Smiley gesammelt (20 richtige Antworten aus verschiedenen Themen).'
          : `Klasse! Das ist schon dein ${count}. Smiley! Die Zählung startet jetzt für den nächsten.`);
    }
    modal.classList.remove('hidden');
    playSmileyFanfare();
  }

  function recordTopicResult(topicId, isCorrect, tag) {
    if (!state.progress.topics[topicId]) {
      state.progress.topics[topicId] = { solved: 0, correct: 0 };
    }
    const prevCorrect = state.progress.topics[topicId].correct || 0;
    const prevMedal = getTopicMedalInfo(prevCorrect).current;
    let unlockedMedal = null;

    state.progress.topics[topicId].solved += 1;
    if (!isCorrect && tag) {
      if (!state.progress.mistakes || typeof state.progress.mistakes !== 'object') {
        state.progress.mistakes = {};
      }
      state.progress.mistakes[tag] = (Number(state.progress.mistakes[tag]) || 0) + 1;
    }
    if (isCorrect) {
      state.progress.topics[topicId].correct += 1;
      const newMedal = getTopicMedalInfo(state.progress.topics[topicId].correct).current;
      if (newMedal && (!prevMedal || newMedal.min > prevMedal.min)) {
        unlockedMedal = newMedal;
      }

      let counted = false;
      if (state.isExam) {
        // Jede richtige Antwort in der Probearbeit zählt immer zum Smiley (ohne 5er-Limit pro Thema)
        state.progress.cycleExam = (Number(state.progress.cycleExam) || 0) + 1;
        counted = true;
      } else {
        const cur = Math.min(MAX_PER_TOPIC, state.progress.cycleTopics[topicId] || 0);
        if (cur < MAX_PER_TOPIC) {
          state.progress.cycleTopics[topicId] = cur + 1;
          counted = true;
        }
      }

      if (counted && getCycleTotal() >= SMILEY_GOAL) {
        const nextEmoji = SMILEY_POOL[state.progress.smileys.length % SMILEY_POOL.length];
        state.progress.smileys.push(nextEmoji);
        state.progress.cycleTopics = {};
        state.progress.cycleExam = 0;
        saveProgress();
        updateSmileyHeader();
        showSmileyReward(nextEmoji, state.progress.smileys.length);
        return unlockedMedal;
      }
    }
    saveProgress();
    updateSmileyHeader();
    return unlockedMedal;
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
    totalSmileys: document.getElementById('total-smileys'),
    smileyProgressText: document.getElementById('smiley-progress-text'),
    smileyProgressFill: document.getElementById('smiley-progress-fill'),
    smileyShelf: document.getElementById('smiley-shelf'),
    soundBtn: document.getElementById('sound-toggle'),
    soundBtnFocus: document.getElementById('sound-toggle-focus'),
    homeBtn: document.getElementById('home-btn'),
    topicGrid: document.getElementById('topic-grid'),
    startExamBtn: document.getElementById('start-exam-btn'),
    startReviewBtn: document.getElementById('start-review-btn'),
    backHomeBtn: document.getElementById('back-home-btn'),
    stepIndicator: document.getElementById('step-indicator'),
    progressFill: document.getElementById('practice-progress-fill'),
    repeatNote: document.getElementById('repeat-note'),
    questionPrompt: document.getElementById('question-prompt'),
    hintToggleBtn: document.getElementById('hint-toggle-btn'),
    hintBox: document.getElementById('hint-box'),
    questionVisual: document.getElementById('question-visual'),
    answerArea: document.getElementById('answer-area'),
    feedbackBanner: document.getElementById('feedback-banner'),
    checkBtn: document.getElementById('check-btn'),
    nextBtn: document.getElementById('next-btn'),
    summaryStars: document.getElementById('summary-stars'),
    summaryScore: document.getElementById('summary-score'),
    summaryMsg: document.getElementById('summary-msg'),
    reviewList: document.getElementById('review-list'),
    retryBtn: document.getElementById('retry-btn'),
    summaryHomeBtn: document.getElementById('summary-home-btn'),
    viewLive: document.getElementById('view-live')
  };

  /* ---------- Ansichts-Wechsel ---------- */

  if (/AFT|FireTV|SmartTV|Tesla|QtCarBrowser/i.test(navigator.userAgent || '')) {
    document.body.classList.add('allow-landscape');
  }

  function showView(name) {
    document.body.classList.toggle('live-view-active', name === 'live');
    el.siteHeader.classList.toggle('hidden', name === 'practice' || name === 'live');
    el.viewHome.classList.toggle('hidden', name !== 'home');
    el.viewPractice.classList.toggle('hidden', name !== 'practice');
    el.viewSummary.classList.toggle('hidden', name !== 'summary');
    if (el.viewLive) el.viewLive.classList.toggle('hidden', name !== 'live');
    if (name === 'home') broadcastLiveHome();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateSmileyHeader() {
    if (el.totalSmileys) {
      el.totalSmileys.textContent = String((state.progress.smileys || []).length);
    }
  }

  /* ---------- Startseite rendern ---------- */

  function renderHome() {
    updateSmileyHeader();

    // Smiley-Fortschritt & gesammelte Smileys
    const cycleTotal = getCycleTotal();
    if (el.smileyProgressText) {
      el.smileyProgressText.textContent = `${cycleTotal} / ${SMILEY_GOAL}`;
    }
    if (el.smileyProgressFill) {
      el.smileyProgressFill.style.width = `${Math.min(100, Math.round((cycleTotal / SMILEY_GOAL) * 100))}%`;
    }
    if (el.smileyShelf) {
      const list = state.progress.smileys || [];
      if (list.length === 0) {
        el.smileyShelf.innerHTML =
          '<span class="smiley-shelf-hint">Sammle 20 richtige Antworten (max. 5 pro Thema · Probearbeit zählt immer!) für deinen 1. Smiley!</span>';
      } else {
        el.smileyShelf.innerHTML = list
          .map((emoji) => `<span class="smiley-chip" aria-label="Gesammelter Smiley">${emoji}</span>`)
          .join('');
      }
    }

    // Wiederholungskiste anzeigen, wenn gespeicherte Fehler vorhanden sind
    const revCount = state.progress.reviewQueue.length;
    if (el.startReviewBtn) {
      el.startReviewBtn.classList.toggle('hidden', revCount === 0);
      el.startReviewBtn.textContent = `Wiederholen (${revCount})`;
    }

    el.topicGrid.innerHTML = MatheData.TOPICS.map((t) => {
      const cycleCount = Math.min(MAX_PER_TOPIC, (state.progress.cycleTopics || {})[t.id] || 0);
      const isFull = cycleCount >= MAX_PER_TOPIC;
      const cls = isFull ? 'is-full' : cycleCount > 0 ? 'has-stars' : '';
      const badge = isFull ? `${cycleCount}/${MAX_PER_TOPIC} ✓` : `${cycleCount}/${MAX_PER_TOPIC}`;
      const topicCorrect = ((state.progress.topics || {})[t.id] || {}).correct || 0;
      const medal = getTopicMedalInfo(topicCorrect).current;
      const medalHtml = medal
        ? `<span class="topic-medal" title="${medal.name} (${topicCorrect} richtig)">${medal.icon}</span>`
        : '';
      return `
        <button class="topic-card" type="button" data-topic="${t.id}" id="topic-card-${t.id}">
          <div class="topic-card-main">
            <h3 class="topic-title">${t.shortTitle}</h3>
            <p class="topic-desc">${t.desc}</p>
          </div>
          <div class="topic-badges">
            ${medalHtml}
            <span class="topic-stat ${cls} num">${badge}</span>
          </div>
        </button>
      `;
    }).join('');

    el.topicGrid.querySelectorAll('.topic-card').forEach((btn) => {
      btn.addEventListener('click', () => startSession(btn.dataset.topic));
    });
  }

  function updatePracticeMetaRow() {
    const row = document.getElementById('practice-meta-row');
    const goalEl = document.getElementById('practice-medal-goal');
    const streakEl = document.getElementById('practice-streak');
    if (!row || !goalEl) return;

    if (state.isExam || state.mode === 'wiederholung' || !state.mode) {
      row.classList.add('hidden');
      return;
    }

    const topicCorrect = ((state.progress.topics || {})[state.mode] || {}).correct || 0;
    const info = getTopicMedalInfo(topicCorrect);
    if (info.next) {
      const prefix = info.current ? `${info.current.icon} ${info.current.name} · ` : '';
      goalEl.textContent = `${prefix}Noch ${info.remaining} bis ${info.next.name} ${info.next.icon}`;
    } else {
      goalEl.textContent = `💎 Diamant · ${info.correct} richtig`;
    }

    if (streakEl) {
      if (state.streak >= 3) {
        streakEl.textContent = `🔥 ${state.streak} in Folge`;
        streakEl.classList.remove('hidden');
      } else {
        streakEl.classList.add('hidden');
      }
    }
    row.classList.remove('hidden');
  }

  /* ---------- Session starten ---------- */

  const sessionSolved = new Set();

  function startSession(modeId) {
    state.mode = modeId;
    state.isExam = modeId === 'probearbeit';
    state.questions = MatheData.generateSession(modeId, state.progress.reviewQueue, sessionSolved);
    state.index = 0;
    state.streak = 0;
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
    updatePracticeMetaRow();

    if (el.repeatNote) {
      el.repeatNote.classList.toggle('hidden', !q.isRepeat);
    }

    el.questionPrompt.textContent = q.prompt;
    el.questionVisual.innerHTML = q.visualHtml || '';

    const refEl = document.getElementById('question-ref');
    if (refEl) {
      refEl.textContent = q.ref || '';
    }

    // Interaktive 2-Stufen-Hilfe (Schritt 1: Denkanstoß, Schritt 2: markierter Zwischenschritt + Buch-Beispiel)
    el.hintBox.classList.add('hidden');
    const step2Html = MatheData.buildStep2Html ? MatheData.buildStep2Html(q) : '';
    const hasStep2 = Boolean(step2Html || q.exampleHtml);
    el.hintBox.innerHTML = `
      <div><strong>Schritt 1 · Denkanstoß:</strong> ${q.hint}</div>
      ${
        hasStep2
          ? `
        <div class="hint-step2-actions">
          <button type="button" id="hint-step2-btn" class="btn btn-quiet btn-sm">Schritt 2: Zwischenschritt &amp; Beispiel zeigen →</button>
        </div>
        <div id="hint-step2-wrap" class="hidden">
          ${step2Html}
          ${q.exampleHtml || ''}
        </div>`
          : ''
      }
    `;
    const step2Btn = document.getElementById('hint-step2-btn');
    const step2Wrap = document.getElementById('hint-step2-wrap');
    if (step2Btn && step2Wrap) {
      step2Btn.addEventListener('click', () => {
        step2Wrap.classList.remove('hidden');
        step2Btn.classList.add('hidden');
      });
    }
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
    enhanceInputs();
    broadcastLiveQuestion('open', '');

    // Erstes Eingabefeld fokussieren (nur am Desktop mit Maus/Tastatur)
    const firstInput = el.answerArea.querySelector('input');
    if (firstInput && window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      firstInput.focus();
    }
  }

  /* ---------- Eingabe-Komfort & Tastatur-Scroll ---------- */

  let focusedInput = null;
  const clearFieldBtn = document.getElementById('clear-field-btn');

  if (clearFieldBtn) {
    clearFieldBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (focusedInput && !focusedInput.disabled) {
        focusedInput.value = '';
        focusedInput.classList.remove('is-wrong');
        focusedInput.focus();
        scheduleLiveInputBroadcast();
      }
    });
  }

  function isTouchViewport() {
    return (
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      window.innerWidth <= 900
    );
  }

  let kbScrollTimer = null;

  function ensureFocusedInputVisible() {
    if (!focusedInput || !document.body.classList.contains('kb-open')) return;
    const vv = window.visualViewport;
    const visibleTop = vv ? vv.offsetTop + 12 : 12;
    const visibleBottom = vv ? vv.offsetTop + vv.height - 16 : window.innerHeight - 16;

    const rect = focusedInput.getBoundingClientRect();
    if (rect.bottom > visibleBottom) {
      window.scrollBy({ top: rect.bottom - visibleBottom + 10, behavior: 'smooth' });
    } else if (rect.top < visibleTop) {
      window.scrollBy({ top: rect.top - visibleTop - 10, behavior: 'smooth' });
    }
  }

  function updateKbOffset() {
    if (!document.body.classList.contains('kb-open')) {
      document.documentElement.style.setProperty('--kb-offset', '0px');
      document.body.classList.remove('kb-tight');
      return;
    }
    if (window.visualViewport) {
      const vv = window.visualViewport;
      const offset = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
      document.documentElement.style.setProperty('--kb-offset', `${Math.round(offset)}px`);
      document.body.classList.toggle('kb-tight', vv.height < 420);
    } else {
      document.body.classList.toggle('kb-tight', window.innerHeight < 420);
    }
    clearTimeout(kbScrollTimer);
    kbScrollTimer = setTimeout(ensureFocusedInputVisible, 90);
  }

  function setKeyboardOpen(open) {
    document.body.classList.toggle('kb-open', open && isTouchViewport());
    updateKbOffset();
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateKbOffset);
    window.visualViewport.addEventListener('scroll', updateKbOffset);
  }
  window.addEventListener('resize', updateKbOffset);

  function enhanceInputs() {
    setKeyboardOpen(false);
    focusedInput = null;
    const inputs = Array.from(el.answerArea.querySelectorAll('input'));
    if (inputs.length === 0) return;

    inputs.forEach((inp, idx) => {
      const isLast = idx === inputs.length - 1;
      const isSingleDigit = ['ans-h', 'ans-z', 'ans-e'].includes(inp.id);
      inp.setAttribute('enterkeyhint', isLast ? 'done' : 'next');
      // Unterdrückt unnötige Autofill-Leisten (Passwörter/Kreditkarte/Standort) auf Android & iOS
      inp.setAttribute('autocomplete', 'off');
      inp.setAttribute('autocorrect', 'off');
      inp.setAttribute('autocapitalize', 'off');
      inp.setAttribute('spellcheck', 'false');
      inp.setAttribute('data-lpignore', 'true');
      inp.setAttribute('data-1p-ignore', 'true');
      inp.setAttribute('data-form-type', 'other');

      inp.addEventListener('focus', () => {
        focusedInput = inp;
        // Falsches Feld nach 1. Versuch beim Antippen sofort leeren (kein Backspace-Gefummel)
        if (inp.classList.contains('is-wrong')) {
          inp.value = '';
          inp.classList.remove('is-wrong');
          scheduleLiveInputBroadcast();
        }
        if (isTouchViewport()) {
          setKeyboardOpen(true);
          // Zwei Zeitpunkte: nach Tastatur-Start (120ms) und nach evtl. Extra-Leiste (380ms)
          setTimeout(() => {
            updateKbOffset();
            ensureFocusedInputVisible();
          }, 120);
          setTimeout(() => {
            updateKbOffset();
            ensureFocusedInputVisible();
          }, 380);
        }
      });

      inp.addEventListener('blur', () => {
        setTimeout(() => {
          const active = document.activeElement;
          const stillInInput = active && el.answerArea.contains(active) && active.tagName === 'INPUT';
          if (!stillInInput) {
            setKeyboardOpen(false);
          }
        }, 80);
      });

      // Einstellige H/Z/E-Felder: neue Ziffer ersetzt alte & springt direkt weiter
      if (isSingleDigit) {
        inp.addEventListener('input', () => {
          const digits = inp.value.replace(/\D/g, '');
          if (digits.length > 1) {
            inp.value = digits.slice(-1);
          }
          if (inp.value.length === 1) {
            const next = inputs.slice(idx + 1).find((n) => !n.disabled);
            if (next) next.focus();
          }
        });
      }

      // Live-Vorschau beim Eintippen von Zahlen (entprellt) aktualisieren
      inp.addEventListener('input', () => {
        scheduleLiveInputBroadcast();
      });

      // Enter / "Weiter" / "Fertig" auf der Tastatur
      inp.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        e.stopPropagation();
        const next = inputs.slice(idx + 1).find((n) => !n.disabled);
        if (next) {
          next.focus();
        } else {
          inp.blur();
          setKeyboardOpen(false);
          if (!state.checked) checkAnswer();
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
        <div style="display:flex;justify-content:center;width:100%;">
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
      const gp = q.givenPos || 'center';
      const cellLeft =
        gp === 'left'
          ? `<span class="book-table-center num">${q.left}</span>`
          : `<input id="ans-left" class="num-input md" type="number" inputmode="numeric" placeholder="?" aria-label="${q.leftLabel} links" />`;
      const cellCenter =
        gp === 'center'
          ? `<span class="book-table-center num">${q.center}</span>`
          : `<input id="ans-center" class="num-input md" type="number" inputmode="numeric" placeholder="?" aria-label="${q.centerLabel || 'Z'} Mitte" />`;
      const cellRight =
        gp === 'right'
          ? `<span class="book-table-center num">${q.right}</span>`
          : `<input id="ans-right" class="num-input md" type="number" inputmode="numeric" placeholder="?" aria-label="${q.rightLabel} rechts" />`;

      el.answerArea.innerHTML = `
        <div class="book-table">
          <div class="book-table-head">${q.leftLabel}</div>
          <div class="book-table-head">${q.centerLabel || 'Z'}</div>
          <div class="book-table-head">${q.rightLabel}</div>
          <div class="book-table-cell">${cellLeft}</div>
          <div class="book-table-cell">${cellCenter}</div>
          <div class="book-table-cell">${cellRight}</div>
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
      const gp = q.givenPos || 'center';
      if (gp === 'left') {
        const c = numVal('ans-center');
        const r = numVal('ans-right');
        if (c === null || r === null) incomplete = true;
        else {
          const okMid = c === q.expected.center;
          const okR = r === q.expected.right;
          isCorrect = okMid && okR;
          userSummary = `${q.left} | ${c} | ${r}`;
          inputData = { center: c, right: r };
          fieldChecks.push({ id: 'ans-center', ok: okMid }, { id: 'ans-right', ok: okR });
        }
      } else if (gp === 'right') {
        const l = numVal('ans-left');
        const c = numVal('ans-center');
        if (l === null || c === null) incomplete = true;
        else {
          const okL = l === q.expected.left;
          const okMid = c === q.expected.center;
          isCorrect = okL && okMid;
          userSummary = `${l} | ${c} | ${q.right}`;
          inputData = { left: l, center: c };
          fieldChecks.push({ id: 'ans-left', ok: okL }, { id: 'ans-center', ok: okMid });
        }
      } else {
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
          fieldChecks.push({ id: 'ans-left', ok: okL }, { id: 'ans-right', ok: okR });
        }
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
      let rVal = numVal('ans-r');
      // Wenn kein Rest bleibt (R 0), zählt auch ein leeres Rest-Feld als 0
      if (qVal !== null && rVal === null && q.expected.r === 0) {
        rVal = 0;
      }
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

    // Tastatur beim Prüfen schließen, damit Hinweis & Ergebnis komplett sichtbar sind
    if (document.activeElement && document.activeElement.tagName === 'INPUT') {
      document.activeElement.blur();
    }
    setKeyboardOpen(false);

    state.attempts += 1;

    // 1. Fehler im Übungsmodus → Zweiter Versuch mit gezieltem Diagnose-Hinweis!
    if (!isCorrect && !state.isExam && state.attempts === 1) {
      state.streak = 0;
      updatePracticeMetaRow();
      playTone(false);
      fieldChecks.forEach((f) => markInput(f.id, f.ok, false));
      const hintMsg = MatheData.diagnoseError(q, inputData);
      el.feedbackBanner.className = 'feedback-banner retry';
      el.feedbackBanner.innerHTML = `<strong>Probiere es noch einmal!</strong> ${hintMsg}`;
      el.checkBtn.textContent = 'Nochmal prüfen';
      broadcastLiveQuestion('retry', userSummary);

      // Am Desktop direkt fokussieren; auf Touch-Geräten erst Hinweis lesen lassen
      // (beim Antippen leert sich das falsche Feld dann automatisch!)
      if (!isTouchViewport()) {
        const firstWrong = fieldChecks.find((f) => !f.ok);
        if (firstWrong) {
          const inp = document.getElementById(firstWrong.id);
          if (inp) {
            inp.focus();
            inp.select();
          }
        }
      }
      return;
    }

    // Endgültige Auswertung (richtig, Probearbeit oder 2. Versuch)
    fieldChecks.forEach((f) => markInput(f.id, f.ok, true));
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
    state.streak = isCorrect ? state.streak + 1 : 0;
    const unlockedMedal = recordTopicResult(q.topicId, isCorrect, q.tag);
    updatePracticeMetaRow();
    if (unlockedMedal) {
      playSmileyFanfare();
    } else {
      playTone(isCorrect);
    }

    if (isCorrect) {
      sessionSolved.add(MatheData.questionSignature(q));
    }

    // Wiederholungskiste & Runden-Wiederholung pflegen
    if (!isCorrect) {
      addToReviewQueue(q);
      if (!state.isExam && !q.isRepeat) {
        const excludeSet = new Set(sessionSolved);
        state.questions.forEach((sq) => excludeSet.add(MatheData.questionSignature(sq)));
        const retryQ = MatheData.generateSimilarQuestion(q, excludeSet);
        retryQ.isRepeat = true;
        state.questions.push(retryQ);
        el.stepIndicator.textContent = `${state.index + 1} / ${state.questions.length}`;
      }
    } else if (state.attempts === 1) {
      removeFromReviewQueue(q);
    }

    broadcastLiveQuestion(isCorrect ? 'ok' : 'fail', userSummary);

    el.feedbackBanner.className = `feedback-banner ${isCorrect ? 'success' : 'error'}`;
    if (isCorrect) {
      const cheers =
        state.attempts === 2
          ? ['Stark! Beim zweiten Versuch geklappt!', 'Genau richtig verbessert!']
          : ['Super gelöst!', 'Genau hingeschaut!', 'Klasse gerechnet!', 'Stark gemacht!'];
      const cheer = cheers[state.index % cheers.length];
      let medalBannerHtml = '';
      if (unlockedMedal) {
        const tObj = MatheData.TOPICS.find((t) => t.id === q.topicId);
        const tName = tObj ? tObj.shortTitle : 'diesem Thema';
        medalBannerHtml = `<div class="medal-unlock">${unlockedMedal.icon} Stark! <strong>${unlockedMedal.name}</strong> in „${tName}“ freigeschaltet!</div>`;
      }
      el.feedbackBanner.innerHTML = `<strong>★ ${cheer}</strong> ${q.explain}${medalBannerHtml}`;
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

    const perfectExam = state.isExam && total > 0 && correct === total;
    let summaryFace = '😊';
    let msg = 'Guter Start! Übe die markierten Aufgaben einfach noch einmal.';
    if (perfectExam) {
      summaryFace = '🥳';
      msg = 'Wahnsinn! Fehlerfreie Probearbeit – dafür gibt es direkt einen Smiley!';
    } else if (ratio >= 0.9) {
      summaryFace = '🥳';
      msg = 'Fantastisch! Du bist bestens für die Mathearbeit vorbereitet!';
    } else if (ratio >= 0.7) {
      summaryFace = '😎';
      msg = 'Sehr gut gemacht! Noch ein kleines bisschen Übung und alles sitzt perfekt.';
    }

    el.summaryStars.textContent = summaryFace;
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

    if (perfectExam) {
      const nextEmoji = SMILEY_POOL[state.progress.smileys.length % SMILEY_POOL.length];
      state.progress.smileys.push(nextEmoji);
      saveProgress();
      updateSmileyHeader();
      const count = state.progress.smileys.length;
      showSmileyReward(
        nextEmoji,
        count,
        `Wahnsinn! Fehlerfreie Probearbeit (${total} von ${total}) – dafür gibt es direkt deinen ${count}. Smiley!`
      );
    }
  }

  /* ---------- Smiley-Glückwunsch-Modal ---------- */

  const smileyModal = document.getElementById('smiley-modal');
  const smileyModalClose = document.getElementById('smiley-modal-close');
  function closeSmileyModal() {
    if (smileyModal) smileyModal.classList.add('hidden');
  }
  if (smileyModalClose) smileyModalClose.addEventListener('click', closeSmileyModal);
  if (smileyModal) {
    smileyModal.addEventListener('click', (e) => {
      if (e.target === smileyModal) closeSmileyModal();
    });
  }

  /* ---------- Versteckter Elternbereich (5× auf das „3“-Logo tippen) ---------- */

  const parentModal = document.getElementById('parent-modal');
  const parentStatsBox = document.getElementById('parent-stats-box');
  const parentPrintBtn = document.getElementById('parent-print-btn');
  const parentCancelBtn = document.getElementById('parent-cancel-btn');
  const parentResetBtn = document.getElementById('parent-reset-btn');
  const printSheet = document.getElementById('print-sheet');
  let logoTapCount = 0;
  let logoTapTimer = null;

  function renderParentStats() {
    if (!parentStatsBox) return;
    const topics = state.progress.topics || {};
    let totalSolved = 0;
    let totalCorrect = 0;

    const rows = MatheData.TOPICS.map((t) => {
      const rec = topics[t.id] || { solved: 0, correct: 0 };
      totalSolved += rec.solved;
      totalCorrect += rec.correct;
      const pct = rec.solved > 0 ? Math.round((rec.correct / rec.solved) * 100) : null;
      const cls =
        pct === null ? 'muted' : pct >= 85 ? 'good' : pct >= 65 ? 'mid' : 'weak';
      const rightTxt =
        pct === null ? 'noch nicht geübt' : `${rec.correct}/${rec.solved} (${pct} %)`;
      return `
        <div class="pstat-row">
          <div class="pstat-head">
            <span class="pstat-name">${t.shortTitle}</span>
            <span class="pstat-val ${cls} num">${rightTxt}</span>
          </div>
          <div class="pstat-bar">
            <div class="pstat-fill ${cls}" style="width:${pct === null ? 0 : pct}%"></div>
          </div>
        </div>
      `;
    }).join('');

    const mistakes = Object.entries(state.progress.mistakes || {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    const overallPct = totalSolved > 0 ? Math.round((totalCorrect / totalSolved) * 100) : null;
    const smileyCount = (state.progress.smileys || []).length;

    const summaryLine =
      totalSolved > 0
        ? `<div class="pstat-summary">Gesamt: <strong class="num">${totalCorrect} / ${totalSolved} (${overallPct} %)</strong> · Smileys: <strong class="num">${smileyCount}</strong></div>`
        : `<div class="pstat-summary">Noch keine Aufgaben gelöst · Smileys: <strong class="num">${smileyCount}</strong></div>`;

    const mistakeHtml =
      mistakes.length > 0
        ? `
          <div class="pstat-mistakes">
            <div class="pstat-mistakes-title">Häufigste Fehler-Typen:</div>
            <div class="pstat-chips">
              ${mistakes
                .map(([tag, count]) => `<span class="pstat-chip">${tag} <strong>(${count}×)</strong></span>`)
                .join('')}
            </div>
          </div>`
        : '';

    parentStatsBox.innerHTML = `${summaryLine}<div class="pstat-list">${rows}</div>${mistakeHtml}`;
  }

  function buildPrintAnswerSpace(q) {
    if (q.type === 'single_number' || q.type === 'custom_qs') {
      if (q.inlinePrefix || q.inlineSuffix) {
        return `<div class="print-math num">${q.inlinePrefix || ''} <span class="print-blank"></span> ${q.inlineSuffix || ''}</div>`;
      }
      return `<div class="print-math">Antwort: <span class="print-blank"></span> ${q.unit || ''}</div>`;
    }
    if (q.type === 'hze_input') {
      return `
        <table class="print-mini-table">
          <thead><tr><th>H</th><th>Z</th><th>E</th><th>Zahl</th></tr></thead>
          <tbody><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></tbody>
        </table>`;
    }
    if (q.type === 'zerlegung') {
      return `<div class="print-math num">${q.num} = <span class="print-blank sm"></span> + <span class="print-blank sm"></span> + <span class="print-blank sm"></span></div>`;
    }
    if (q.type === 'compare') {
      return `<div class="print-math num">${q.left} <span class="print-circle"></span> ${q.right}</div>`;
    }
    if (q.type === 'multiple_choice') {
      return `<div class="print-choices num">${q.options.map((o) => `<span class="print-choice-box">☐ ${o}</span>`).join('')}</div>`;
    }
    if (q.type === 'order') {
      const dir = q.direction === 'desc' ? 'Größte zuerst' : 'Kleinste zuerst';
      return `
        <div class="print-math num">Zahlen: ${q.tiles.join(' · ')} <span style="font-weight:500;">(${dir})</span></div>
        <div class="print-math">${q.tiles.map(() => '<span class="print-blank sm"></span>').join(' , ')}</div>`;
    }
    if (q.type === 'neighbors') {
      const gp = q.givenPos || 'center';
      const closerLine = q.askCloser
        ? `<div class="print-subline">${q.closerQuestion} <span class="print-blank sm"></span></div>`
        : '';
      const tdL = gp === 'left' ? `<td class="num"><strong>${q.left}</strong></td>` : '<td>&nbsp;</td>';
      const tdC = gp === 'center' ? `<td class="num"><strong>${q.center}</strong></td>` : '<td>&nbsp;</td>';
      const tdR = gp === 'right' ? `<td class="num"><strong>${q.right}</strong></td>` : '<td>&nbsp;</td>';
      return `
        <table class="print-mini-table">
          <thead><tr><th>${q.leftLabel}</th><th>${q.centerLabel || 'Z'}</th><th>${q.rightLabel}</th></tr></thead>
          <tbody><tr>${tdL}${tdC}${tdR}</tr></tbody>
        </table>${closerLine}`;
    }
    if (q.type === 'calc_and_qs') {
      return `<div class="print-math num">${q.expr} = <span class="print-blank sm"></span> &nbsp;&nbsp; Quersumme: <span class="print-blank sm"></span></div>`;
    }
    if (q.type === 'div_rest') {
      return `<div class="print-math num">${q.expr} = <span class="print-blank sm"></span> R <span class="print-blank sm"></span></div>`;
    }
    return '';
  }

  function formatPrintExpected(q) {
    if (q.type === 'hze_input') return `${q.expected.h} H, ${q.expected.z} Z, ${q.expected.e} E → ${q.expected.zahl}`;
    if (q.type === 'zerlegung') return `${q.expected.hVal} + ${q.expected.zVal} + ${q.expected.eVal}`;
    if (q.type === 'order') return q.expected.join(', ');
    if (q.type === 'neighbors') {
      const gp = q.givenPos || 'center';
      if (gp === 'left') return `${q.left} | ${q.expected.center} | ${q.expected.right}`;
      if (gp === 'right') return `${q.expected.left} | ${q.expected.center} | ${q.right}`;
      const c = q.askCloser ? ` (näher: ${q.expected.closer === 'left' ? q.expected.left : q.expected.right})` : '';
      return `${q.expected.left} | ${q.center} | ${q.expected.right}${c}`;
    }
    if (q.type === 'calc_and_qs') return `${q.expected.res} (Qs: ${q.expected.qs})`;
    if (q.type === 'div_rest') return `${q.expected.q} R ${q.expected.r}`;
    if (q.type === 'custom_qs') return `jede Zahl bis 1 000 mit Qs ${q.targetQs}`;
    return `${q.expected}${q.unit ? ' ' + q.unit : ''}`;
  }

  function printProbearbeit() {
    if (!printSheet) return;
    const qs = MatheData.generateSession('probearbeit', [], new Set());
    const today = new Date().toLocaleDateString('de-DE');

    const tasksHtml = qs
      .map(
        (q, i) => `
        <div class="print-task">
          <div class="print-task-head">
            <span class="print-task-num">${i + 1}.</span>
            <span class="print-task-prompt">${q.prompt}</span>
          </div>
          ${q.visualHtml ? `<div class="print-visual">${q.visualHtml}</div>` : ''}
          ${buildPrintAnswerSpace(q)}
        </div>
      `
      )
      .join('');

    const solutionsHtml = qs
      .map(
        (q, i) => `
        <div class="print-sol-row">
          <strong>${i + 1}. ${q.tag}:</strong>
          <span class="num"><strong>${formatPrintExpected(q)}</strong></span>
          <span class="print-sol-explain">(${q.explain})</span>
        </div>
      `
      )
      .join('');

    const isIosStandalone = Boolean(window.navigator && window.navigator.standalone);
    const previewHint = isIosStandalone
      ? 'Hinweis (iPhone Home-Bildschirm): Tippe auf „Teilen / Drucken“ → Drucken oder „In Dateien sichern“.'
      : 'Tipp fürs iPhone: Im Druckdialog die Vorschau mit zwei Fingern aufziehen → Teilen → „In Dateien sichern“ (PDF).';

    printSheet.innerHTML = `
      <div class="print-preview-bar" role="region" aria-label="Druckansicht">
        <div class="print-preview-actions">
          <button type="button" id="print-back-btn" class="btn btn-quiet">← Zurück</button>
          <button type="button" id="print-now-btn" class="btn btn-primary">Drucken / PDF</button>
          <button type="button" id="print-share-btn" class="btn btn-secondary">Teilen</button>
        </div>
        <div class="print-preview-hint">${previewHint}</div>
      </div>
      <div class="print-page">
        <div class="print-header">
          <div>
            <h1>Mathe Klasse 3 — Probearbeit</h1>
            <div class="print-subtitle">2. Lernzielkontrolle · Zahlenraum bis 1 000 · Niveau: ${({ easy: 'Leicht', normal: 'Buch-Niveau', hard: 'Knifflig' })[MatheData.getDifficulty()] || 'Buch-Niveau'}</div>
          </div>
          <div class="print-meta">
            <div>Name: _______________________</div>
            <div>Datum: ${today} &nbsp;·&nbsp; Punkte: ____ / ${qs.length}</div>
          </div>
        </div>
        <div class="print-grid">${tasksHtml}</div>
      </div>
      <div class="print-solutions-page">
        <h2>Lösungsblatt für Eltern (Probearbeit vom ${today})</h2>
        <div class="print-sol-list">${solutionsHtml}</div>
      </div>
    `;

    function exitPrintPreview() {
      document.body.classList.remove('print-preview-mode');
    }

    function exportPrintableHtml() {
      const sheetClone = printSheet.cloneNode(true);
      const bar = sheetClone.querySelector('.print-preview-bar');
      if (bar) bar.remove();
      const cssHref = new URL('styles.css', window.location.href).href;
      const docHtml = `<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mathe Probearbeit (${today})</title><link rel="stylesheet" href="${cssHref}"><style>body{background:#fff;margin:0;padding:12px;}.print-sheet{display:block!important;}</style></head><body><div class="print-sheet">${sheetClone.innerHTML}</div></body></html>`;
      const fileName = `Mathe-Probearbeit-${today.replace(/\./g, '-')}.html`;
      try {
        const file = new File([docHtml], fileName, { type: 'text/html' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ title: `Mathe Probearbeit (${today})`, files: [file] }).catch(() => {});
          return;
        }
      } catch (_) {}
      const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }

    const backBtn = document.getElementById('print-back-btn');
    const nowBtn = document.getElementById('print-now-btn');
    const shareBtn = document.getElementById('print-share-btn');
    if (backBtn) backBtn.addEventListener('click', exitPrintPreview);
    if (nowBtn) {
      nowBtn.addEventListener('click', () => {
        // Synchron im Click-Handler (wichtig für iOS Safari!)
        window.print();
      });
    }
    if (shareBtn) shareBtn.addEventListener('click', exportPrintableHtml);

    closeParentModal();
    document.body.classList.add('print-preview-mode');
    window.scrollTo(0, 0);

    // Synchroner Layout-Flush + direkter Aufruf von window.print() ohne setTimeout
    // (iOS Safari blockiert window.print() innerhalb von setTimeout!)
    void printSheet.offsetHeight;
    if (!isIosStandalone) {
      try {
        window.print();
      } catch (_) {}
    }
  }

  let savedScrollBeforeParent = 0;

  function openParentModal() {
    renderParentStats();
    if (parentModal) {
      savedScrollBeforeParent = window.scrollY || 0;
      document.body.classList.add('parent-modal-open');
      parentModal.classList.remove('hidden');
      window.scrollTo(0, 0);
    }
  }

  function closeParentModal() {
    if (parentModal) parentModal.classList.add('hidden');
    if (document.body.classList.contains('parent-modal-open')) {
      document.body.classList.remove('parent-modal-open');
      window.scrollTo(0, savedScrollBeforeParent);
    }
  }

  function resetAllProgress() {
    sessionSolved.clear();
    state.progress = { smileys: [], cycleTopics: {}, cycleExam: 0, topics: {}, mistakes: {}, reviewQueue: [] };
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    saveProgress();
    closeParentModal();
    renderHome();
    showView('home');
  }

  if (parentPrintBtn) parentPrintBtn.addEventListener('click', printProbearbeit);
  if (parentCancelBtn) parentCancelBtn.addEventListener('click', closeParentModal);
  if (parentResetBtn) parentResetBtn.addEventListener('click', resetAllProgress);
  if (parentModal) {
    parentModal.addEventListener('click', (e) => {
      if (e.target === parentModal) closeParentModal();
    });
  }

  /* ---------- Event-Listener ---------- */

  let logoHoldTimer = null;
  let logoHoldTriggered = false;

  function clearLogoHold() {
    if (logoHoldTimer) {
      clearTimeout(logoHoldTimer);
      logoHoldTimer = null;
    }
  }

  el.homeBtn.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    logoHoldTriggered = false;
    clearLogoHold();
    logoHoldTimer = setTimeout(() => {
      logoHoldTimer = null;
      logoHoldTriggered = true;
      logoTapCount = 0;
      clearTimeout(logoTapTimer);
      openParentModal();
    }, 1500);
  });

  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => {
    el.homeBtn.addEventListener(ev, clearLogoHold);
  });

  el.homeBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  el.homeBtn.addEventListener('click', () => {
    if (logoHoldTriggered) {
      logoHoldTriggered = false;
      return;
    }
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

  const SOUND_KEY = 'mathe_kl3_sound_on';

  function applySoundUi() {
    if (!el.soundBtn) return;
    el.soundBtn.setAttribute('aria-pressed', String(state.soundOn));
    el.soundBtn.textContent = state.soundOn ? '🔊 Töne sind an' : '🔇 Töne sind aus';
  }

  function initSound() {
    try {
      const saved = localStorage.getItem(SOUND_KEY);
      if (saved === '0') state.soundOn = false;
      else if (saved === '1') state.soundOn = true;
    } catch (_) {}
    applySoundUi();
  }

  function toggleSound() {
    state.soundOn = !state.soundOn;
    try {
      localStorage.setItem(SOUND_KEY, state.soundOn ? '1' : '0');
    } catch (_) {}
    applySoundUi();
  }

  initSound();
  if (el.soundBtn) el.soundBtn.addEventListener('click', toggleSound);

  /* ---------- Schwierigkeitsgrad (Elternbereich, global & gespeichert) ---------- */
  const DIFFICULTY_KEY = 'mathe_kl3_difficulty';
  const DIFFICULTY_DESCS = {
    easy: 'Leicht: Glattere Zahlen, weniger 0-Fallen und leichtere 1×1-Reihen – alle Aufgabentypen bleiben gleich.',
    normal: 'Buch-Niveau: Original-Mischung aus Mathebuch & Arbeitsheft. Gilt für Übungen, Probearbeit & Druckblatt.',
    hard: 'Knifflig: Mehr 0-Stellen, Hunderterübergänge, Rückwärts-Tabellen & schwere 1×1-Paare (Prüfungs-Profi).'
  };
  const diffGroup = document.getElementById('difficulty-group');
  const diffDesc = document.getElementById('difficulty-desc');

  function applyDifficulty(level, persist) {
    const clean = level === 'easy' || level === 'hard' ? level : 'normal';
    if (MatheData && MatheData.setDifficulty) {
      MatheData.setDifficulty(clean);
    }
    if (persist) {
      try { localStorage.setItem(DIFFICULTY_KEY, clean); } catch (_) {}
    }
    if (diffGroup) {
      diffGroup.querySelectorAll('.diff-btn').forEach((btn) => {
        const active = btn.dataset.diff === clean;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }
    if (diffDesc) {
      diffDesc.textContent = DIFFICULTY_DESCS[clean] || DIFFICULTY_DESCS.normal;
    }
  }

  (function initDifficulty() {
    let saved = 'normal';
    try {
      const v = localStorage.getItem(DIFFICULTY_KEY);
      if (v === 'easy' || v === 'normal' || v === 'hard') saved = v;
    } catch (_) {}
    applyDifficulty(saved, false);
  })();

  if (diffGroup) {
    diffGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.diff-btn');
      if (!btn || !btn.dataset.diff) return;
      applyDifficulty(btn.dataset.diff, true);
    });
  }

  /* ---------- Großansicht / Tesla-Browser-Modus (A+) ---------- */
  const CAR_MODE_KEY = 'mathe_trainer_car_mode';
  const carBtns = [
    document.getElementById('car-mode-toggle'),
    document.getElementById('car-mode-toggle-focus'),
    document.getElementById('car-mode-toggle-live')
  ].filter(Boolean);

  function applyCarMode(enabled) {
    document.body.classList.toggle('car-mode', enabled);
    carBtns.forEach((btn) => btn.setAttribute('aria-pressed', String(enabled)));
  }

  function initCarMode() {
    let saved = null;
    try {
      saved = localStorage.getItem(CAR_MODE_KEY);
    } catch (_) {}
    const isTesla = /Tesla/i.test(navigator.userAgent || '');
    const enabled = saved !== null ? saved === '1' : isTesla;
    applyCarMode(enabled);
  }

  carBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = !document.body.classList.contains('car-mode');
      applyCarMode(next);
      try {
        localStorage.setItem(CAR_MODE_KEY, next ? '1' : '0');
      } catch (_) {}
    });
  });

  /* ---------- Live-Mitlesen (Tablet ↔ Tesla-Browser via MQTT/WSS) ---------- */
  const LIVE_CODE_KEY = 'mathe_trainer_live_code';
  const LIVE_ACTIVE_KEY = 'mathe_trainer_live_active';
  let liveHost = null;
  let liveViewer = null;

  const syncEl = {
    hostOff: document.getElementById('sync-host-off'),
    hostOn: document.getElementById('sync-host-on'),
    startHostBtn: document.getElementById('sync-start-host-btn'),
    stopHostBtn: document.getElementById('sync-stop-host-btn'),
    copyUrlBtn: document.getElementById('sync-copy-url-btn'),
    codeDisplay: document.getElementById('sync-code-display'),
    hostStatus: document.getElementById('sync-host-status'),
    urlDisplay: document.getElementById('sync-url-display'),
    joinInput: document.getElementById('sync-join-input'),
    joinBtn: document.getElementById('sync-join-btn'),
    exitBtn: document.getElementById('live-exit-btn'),
    refreshBtn: document.getElementById('live-refresh-btn'),
    dot: document.getElementById('live-dot'),
    statusText: document.getElementById('live-status-text'),
    step: document.getElementById('live-step'),
    prompt: document.getElementById('live-prompt'),
    visual: document.getElementById('live-visual'),
    math: document.getElementById('live-math'),
    childStatus: document.getElementById('live-child-status'),
    solutionBox: document.getElementById('live-solution-box'),
    solutionBtn: document.getElementById('live-solution-btn'),
    topicLabel: document.getElementById('live-topic-label'),
    ref: document.getElementById('live-ref')
  };

  function getLiveUrl(code) {
    const base = window.location.origin + window.location.pathname;
    return `${base}?live=${code}`;
  }

  let liveInputTimer = null;
  let lastLiveQuestionKey = '';
  let lastHostStatus = 'open';
  let lastHostSummary = '';

  function currentQuestionKey(q) {
    const step = `${state.index + 1} / ${state.questions.length}`;
    return `${step}|${q.prompt || ''}|${q.explain || ''}`;
  }

  function liveInputVal(id) {
    const inp = document.getElementById(id);
    if (!inp) return '';
    return String(inp.value || '').replace(/[^0-9,.\-]/g, '').slice(0, 8);
  }

  function liveChip(val, placeholder) {
    const ph = placeholder || '?';
    if (val) {
      return `<span class="book-chip" style="border-color:var(--primary);color:var(--primary-dark);">${val}</span>`;
    }
    return `<span class="book-chip">${ph}</span>`;
  }

  function scheduleLiveInputBroadcast() {
    if (!liveHost || state.checked) return;
    if (liveInputTimer) clearTimeout(liveInputTimer);
    liveInputTimer = setTimeout(() => {
      liveInputTimer = null;
      if (!liveHost || state.checked || !state.questions || !state.questions[state.index]) return;
      const q = state.questions[state.index];
      // Winziges Input-Paket (~150 Bytes statt kompletter SVG-Grafik), nicht retained
      liveHost.publish(
        {
          kind: 'input',
          ts: Date.now(),
          qKey: currentQuestionKey(q),
          mathHtml: buildLiveMathHtml(q)
        },
        { retain: false }
      );
    }, 350);
  }

  function buildLiveMathHtml(q) {
    if (q.type === 'single_number' || q.type === 'custom_qs') {
      const val = liveInputVal('ans-main');
      if (q.inlinePrefix || q.inlineSuffix) {
        return `<div class="inline-math-row num">${q.inlinePrefix || ''} ${liveChip(val)} ${q.inlineSuffix || ''}</div>`;
      }
      return `<div class="inline-math-row num">${liveChip(val)}${q.unit ? ` <span>${q.unit}</span>` : ''}</div>`;
    }
    if (q.type === 'hze_input') {
      const h = liveInputVal('ans-h') || '?';
      const z = liveInputVal('ans-z') || '?';
      const e = liveInputVal('ans-e') || '?';
      const zahl = liveInputVal('ans-zahl') || '?';
      return `<div style="display:flex;justify-content:center;width:100%;"><div class="hze-table with-zahl"><div class="hze-head">H</div><div class="hze-head">Z</div><div class="hze-head">E</div><div class="hze-head">Zahl</div><div class="hze-cell"><span class="book-table-center num">${h}</span></div><div class="hze-cell"><span class="book-table-center num">${z}</span></div><div class="hze-cell"><span class="book-table-center num">${e}</span></div><div class="hze-cell"><span class="book-table-center num">${zahl}</span></div></div></div>`;
    }
    if (q.type === 'zerlegung') {
      const hv = liveInputVal('ans-hval');
      const zv = liveInputVal('ans-zval');
      const ev = liveInputVal('ans-eval');
      return `<div class="inline-math-row num">${q.num} = ${liveChip(hv, 'H')} + ${liveChip(zv, 'Z')} + ${liveChip(ev, 'E')}</div>`;
    }
    if (q.type === 'compare') {
      return `<div class="compare-stage"><div class="compare-num num">${q.left}</div><div class="compare-slot">${state.selectedChoice || '?'}</div><div class="compare-num num">${q.right}</div></div>`;
    }
    if (q.type === 'multiple_choice') {
      return `<div class="choice-grid">${q.options.map((o) => `<span class="choice-btn num" style="cursor:default;">${o}</span>`).join('')}</div>`;
    }
    if (q.type === 'order') {
      const dir = q.direction === 'desc' ? '↓ Größte zuerst' : '↑ Kleinste zuerst';
      return `<div style="margin-bottom:0.7rem;"><span class="order-direction-banner ${q.direction}">${dir}</span></div><div class="choice-grid">${q.tiles.map((t) => `<span class="order-tile num" style="cursor:default;">${t}</span>`).join('')}</div>`;
    }
    if (q.type === 'neighbors') {
      const gp = q.givenPos || 'center';
      const lv = gp === 'left' ? q.left : liveInputVal('ans-left') || '?';
      const cv = gp === 'center' ? q.center : liveInputVal('ans-center') || '?';
      const rv = gp === 'right' ? q.right : liveInputVal('ans-right') || '?';
      return `<div class="book-table"><div class="book-table-head">${q.leftLabel}</div><div class="book-table-head">${q.centerLabel || 'Z'}</div><div class="book-table-head">${q.rightLabel}</div><div class="book-table-cell"><span class="book-table-center num">${lv}</span></div><div class="book-table-cell"><span class="book-table-center num">${cv}</span></div><div class="book-table-cell"><span class="book-table-center num">${rv}</span></div></div>`;
    }
    if (q.type === 'calc_and_qs') {
      const res = liveInputVal('ans-res');
      const qs = liveInputVal('ans-qs');
      return `<div class="inline-math-row num">${q.expr} = ${liveChip(res)} &nbsp;·&nbsp; Qs: ${liveChip(qs)}</div>`;
    }
    if (q.type === 'div_rest') {
      const qv = liveInputVal('ans-q');
      const rv = liveInputVal('ans-r');
      return `<div class="inline-math-row num">${q.expr} = ${liveChip(qv)} R ${liveChip(rv)}</div>`;
    }
    return '';
  }

  function broadcastLiveHome() {
    if (liveInputTimer) { clearTimeout(liveInputTimer); liveInputTimer = null; }
    if (!liveHost) return;
    liveHost.publish({ kind: 'home', ts: Date.now() });
  }

  function broadcastLiveQuestion(status, userSummary) {
    if (liveInputTimer) { clearTimeout(liveInputTimer); liveInputTimer = null; }
    if (!liveHost || !state.questions || !state.questions[state.index]) return;
    lastHostStatus = status;
    lastHostSummary = userSummary || '';
    const q = state.questions[state.index];
    const topicObj = MatheData.TOPICS.find((t) => t.id === q.topicId);
    liveHost.publish({
      kind: 'question',
      ts: Date.now(),
      step: `${state.index + 1} / ${state.questions.length}`,
      topicLabel: topicObj ? topicObj.shortTitle : q.tag,
      prompt: q.prompt,
      visualHtml: q.visualHtml || '',
      mathHtml: buildLiveMathHtml(q),
      ref: q.ref || '',
      explain: q.explain || '',
      status,
      userSummary: userSummary || ''
    });
  }

  function broadcastCurrentHostState() {
    if (!el.viewPractice.classList.contains('hidden')) {
      broadcastLiveQuestion(lastHostStatus || (state.checked ? 'ok' : 'open'), lastHostSummary);
    } else {
      broadcastLiveHome();
    }
  }

  function startLiveHost(existingCode) {
    if (!window.MatheSync) return;
    stopLiveHost(false);
    let code = MatheSync.normalizeCode(existingCode);
    if (!code) {
      try { code = MatheSync.normalizeCode(localStorage.getItem(LIVE_CODE_KEY)); } catch (_) {}
    }
    if (!code) code = MatheSync.generateCode();

    try {
      localStorage.setItem(LIVE_CODE_KEY, code);
      localStorage.setItem(LIVE_ACTIVE_KEY, '1');
    } catch (_) {}

    const liveUrl = getLiveUrl(code);
    if (syncEl.hostOff) syncEl.hostOff.classList.add('hidden');
    if (syncEl.hostOn) syncEl.hostOn.classList.remove('hidden');
    if (syncEl.codeDisplay) syncEl.codeDisplay.textContent = MatheSync.formatCode(code);
    if (syncEl.urlDisplay) syncEl.urlDisplay.textContent = liveUrl;
    const qrBox = document.getElementById('sync-qr-box');
    if (qrBox && window.MatheQR) {
      qrBox.innerHTML = MatheQR.renderQrSvg(liveUrl, 160);
    }

    const hostIndHome = document.getElementById('host-live-indicator-home');
    const hostIndFocus = document.getElementById('host-live-indicator-focus');

    function updateHostIndicators(st) {
      const map = { connecting: 'Verbinde …', connected: 'Live verbunden', reconnecting: 'Verbinde neu …', offline: 'Aus' };
      const label = map[st] || st;
      const nice = MatheSync.formatCode(code);
      if (syncEl.hostStatus) {
        const badgeText = syncEl.hostStatus.querySelector('.sync-badge-text');
        const badgeDot = syncEl.hostStatus.querySelector('.live-dot');
        if (badgeText) badgeText.textContent = label;
        else syncEl.hostStatus.textContent = label;
        if (badgeDot) {
          badgeDot.classList.remove('online', 'connecting', 'offline');
          if (st === 'connected') badgeDot.classList.add('online');
          else if (st === 'offline') badgeDot.classList.add('offline');
          else badgeDot.classList.add('connecting');
        }
        syncEl.hostStatus.classList.toggle('ok', st === 'connected');
      }
      [hostIndHome, hostIndFocus].forEach((wrap) => {
        if (!wrap) return;
        const active = st !== 'offline';
        wrap.classList.toggle('hidden', !active);
        wrap.title = st === 'connected' ? `Live-Teilen aktiv · ${nice}` : `Live-Teilen: ${label}`;
        const dot = wrap.querySelector('.live-dot');
        if (dot) {
          dot.classList.remove('online', 'connecting', 'offline');
          if (st === 'connected') dot.classList.add('online');
          else if (st === 'offline') dot.classList.add('offline');
          else dot.classList.add('connecting');
        }
      });
    }

    liveHost = MatheSync.createLiveClient({
      role: 'host',
      code,
      onStatus: updateHostIndicators,
      onRequestState: broadcastCurrentHostState
    });

    broadcastCurrentHostState();
  }

  function stopLiveHost(clearFlag) {
    if (liveInputTimer) { clearTimeout(liveInputTimer); liveInputTimer = null; }
    if (liveHost) {
      liveHost.stop();
      liveHost = null;
    }
    if (clearFlag !== false) {
      try { localStorage.removeItem(LIVE_ACTIVE_KEY); } catch (_) {}
    }
    if (syncEl.hostOff) syncEl.hostOff.classList.remove('hidden');
    if (syncEl.hostOn) syncEl.hostOn.classList.add('hidden');
    ['host-live-indicator-home', 'host-live-indicator-focus'].forEach((id) => {
      const wrap = document.getElementById(id);
      if (wrap) wrap.classList.add('hidden');
    });
  }

  function renderLivePayload(data) {
    if (!data || !syncEl.prompt) return;

    if (data.kind === 'input') {
      if (data.qKey && data.qKey === lastLiveQuestionKey) {
        syncEl.math.innerHTML = data.mathHtml || '';
      } else if (liveViewer && liveViewer.requestState) {
        liveViewer.requestState();
      }
      return;
    }

    if (data.kind === 'home') {
      lastLiveQuestionKey = '';
      if (syncEl.solutionBox) syncEl.solutionBox.classList.add('hidden');
      if (syncEl.solutionBtn) syncEl.solutionBtn.textContent = 'Musterlösung anzeigen';
      syncEl.step.textContent = '';
      syncEl.topicLabel.textContent = '';
      syncEl.prompt.textContent = 'Kind ist auf der Startseite und wählt ein Thema …';
      syncEl.visual.innerHTML = '';
      syncEl.math.innerHTML = '';
      syncEl.ref.textContent = '';
      syncEl.childStatus.classList.add('hidden');
      syncEl.solutionBtn.classList.add('hidden');
      return;
    }

    if (data.kind === 'question') {
      const qKey = `${data.step || ''}|${data.prompt || ''}|${data.explain || ''}`;
      const isNewQuestion = qKey !== lastLiveQuestionKey;
      lastLiveQuestionKey = qKey;

      if (isNewQuestion) {
        if (syncEl.solutionBox) syncEl.solutionBox.classList.add('hidden');
        if (syncEl.solutionBtn) syncEl.solutionBtn.textContent = 'Musterlösung anzeigen';
      }

      syncEl.step.textContent = data.step || '';
      syncEl.topicLabel.textContent = data.topicLabel || '';
      syncEl.prompt.textContent = data.prompt || '';
      syncEl.visual.innerHTML = data.visualHtml || '';
      syncEl.math.innerHTML = data.mathHtml || '';
      syncEl.ref.textContent = data.ref || '';

      if (data.explain) {
        syncEl.solutionBox.innerHTML = `<strong>Musterlösung:</strong> ${data.explain}`;
        syncEl.solutionBtn.classList.remove('hidden');
      } else {
        syncEl.solutionBtn.classList.add('hidden');
      }

      syncEl.childStatus.classList.remove('hidden', 'ok', 'retry', 'fail');
      if (data.status === 'open') {
        syncEl.childStatus.textContent = 'Kind bearbeitet diese Aufgabe …';
      } else if (data.status === 'retry') {
        syncEl.childStatus.classList.add('retry');
        syncEl.childStatus.textContent = `1. Versuch: ${data.userSummary} — probiert es noch einmal`;
      } else if (data.status === 'ok') {
        syncEl.childStatus.classList.add('ok');
        syncEl.childStatus.textContent = `★ Richtig gelöst: ${data.userSummary}`;
      } else if (data.status === 'fail') {
        syncEl.childStatus.classList.add('fail');
        syncEl.childStatus.textContent = `Antwort: ${data.userSummary} — Lösung wurde angezeigt`;
      }
    }
  }

  function startLiveViewer(rawCode) {
    if (!window.MatheSync) return;
    const code = MatheSync.normalizeCode(rawCode);
    if (!code) return;
    if (liveViewer) liveViewer.stop();
    closeParentModal();
    applyCarMode(true);
    showView('live');

    if (syncEl.statusText) syncEl.statusText.textContent = `Verbinde (${MatheSync.formatCode(code)}) …`;
    if (syncEl.prompt) syncEl.prompt.textContent = 'Warte auf Aufgabe …';
    if (syncEl.visual) syncEl.visual.innerHTML = '';
    if (syncEl.math) syncEl.math.innerHTML = '';
    if (syncEl.childStatus) syncEl.childStatus.classList.add('hidden');
    if (syncEl.solutionBtn) syncEl.solutionBtn.classList.add('hidden');
    if (syncEl.solutionBox) syncEl.solutionBox.classList.add('hidden');

    liveViewer = MatheSync.createLiveClient({
      role: 'viewer',
      code,
      onStatus: (st) => {
        if (syncEl.dot) {
          syncEl.dot.classList.remove('online', 'connecting', 'offline');
          if (st === 'connected') syncEl.dot.classList.add('online');
          else if (st === 'host_offline' || st === 'offline') syncEl.dot.classList.add('offline');
          else syncEl.dot.classList.add('connecting');
        }
        if (syncEl.statusText) {
          const nice = MatheSync.formatCode(code);
          if (st === 'connected') syncEl.statusText.textContent = `Live · ${nice}`;
          else if (st === 'waiting_host') syncEl.statusText.textContent = `Warte auf Host · ${nice}`;
          else if (st === 'host_offline') syncEl.statusText.textContent = `Host getrennt · ${nice}`;
          else if (st === 'reconnecting') syncEl.statusText.textContent = `Verbinde neu · ${nice}`;
          else syncEl.statusText.textContent = `Verbinde · ${nice}`;
        }
      },
      onMessage: renderLivePayload
    });
  }

  function stopLiveViewer() {
    if (liveViewer) {
      liveViewer.stop();
      liveViewer = null;
    }
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('live')) {
        url.searchParams.delete('live');
        window.history.replaceState({}, '', url.pathname + url.search);
      }
    } catch (_) {}
    renderHome();
    showView('home');
  }

  if (syncEl.startHostBtn) syncEl.startHostBtn.addEventListener('click', () => startLiveHost());
  if (syncEl.stopHostBtn) syncEl.stopHostBtn.addEventListener('click', () => stopLiveHost(true));
  if (syncEl.copyUrlBtn) {
    syncEl.copyUrlBtn.addEventListener('click', () => {
      if (!liveHost) return;
      const u = getLiveUrl(liveHost.code);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(u).then(() => {
          syncEl.copyUrlBtn.textContent = 'Kopiert ✓';
          setTimeout(() => { syncEl.copyUrlBtn.textContent = 'Link kopieren'; }, 1800);
        }).catch(() => {});
      }
    });
  }
  if (syncEl.joinBtn) {
    syncEl.joinBtn.addEventListener('click', () => {
      const val = syncEl.joinInput ? syncEl.joinInput.value : '';
      if (MatheSync.normalizeCode(val).length >= 3) {
        startLiveViewer(val);
      }
    });
  }
  if (syncEl.exitBtn) syncEl.exitBtn.addEventListener('click', stopLiveViewer);
  if (syncEl.refreshBtn) {
    syncEl.refreshBtn.addEventListener('click', () => {
      if (liveViewer && liveViewer.requestState) {
        liveViewer.requestState();
      }
    });
  }
  if (syncEl.solutionBtn) {
    syncEl.solutionBtn.addEventListener('click', () => {
      const isHidden = syncEl.solutionBox.classList.toggle('hidden');
      syncEl.solutionBtn.textContent = isHidden ? 'Musterlösung anzeigen' : 'Musterlösung ausblenden';
    });
  }

  // Enter-Taste für schnelles Arbeiten am PC/Laptop
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (el.viewPractice.classList.contains('hidden')) return;
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    e.preventDefault();
    if (!state.checked) checkAnswer();
    else nextQuestion();
  });

  /* ---------- Service Worker (PWA Offline + automatische Updates) ---------- */
  if ('serviceWorker' in navigator) {
    let hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              reg.update().catch(() => {});
            }
          });
        })
        .catch(() => {});
    });
  }

  /* ---------- Start ---------- */
  initCarMode();
  renderHome();

  const liveParam = new URLSearchParams(window.location.search).get('live');
  if (liveParam && window.MatheSync) {
    startLiveViewer(liveParam);
  } else {
    showView('home');
    try {
      if (localStorage.getItem(LIVE_ACTIVE_KEY) === '1') {
        startLiveHost();
      }
    } catch (_) {}
  }
})();
