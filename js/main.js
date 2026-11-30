/* ======================================
   MAIN — Entry Point, Router, UI
   ====================================== */
(() => {
  'use strict';

  /* --- Elemen DOM --- */
  const $ = (id) => document.getElementById(id);
  const app = $('app');

  // Screens
  const screens = {
    splash: $('screen-splash'),
    menu: $('screen-menu'),
    world: $('screen-world'),
    level: $('screen-level'),
    story: $('screen-story'),
    challenge: $('screen-challenge'),
    result: $('screen-result'),
    formula: $('screen-formula'),
    about: $('screen-about'),
    lab: $('screen-lab'),
    speed: $('screen-speed'),
    badges: $('screen-badges'),
    practice: $('screen-practice'),
    quiz: $('screen-quiz'),
    report: $('screen-report')
  };

  // Header
  const headerTitle = $('header-title');
  const headerBack = $('btn-back');
  const headerScore = $('header-score');
  const btnSound = $('btn-sound');

  // State
  let currentScreen = 'splash';
  let selectedWorld = 0;
  let selectedLevel = 0;
  let currentLevelData = null;

  // Challenge state
  let challengeAttempts = 0;
  let challengeHintsUsed = 0;
  let reasoningPassed = false;
  let bossIndex = 0;
  let bossLives = 3;
  let bossCorrect = 0;
  let formulaSlots = [];
  let formulaPieces = [];
  let mcqOrder = [];          // urutan acak opsi MCQ level biasa (indeks asli)
  let bossMcqOrder = [];      // urutan acak opsi MCQ boss untuk soal aktif
  let reasoningOrder = [];    // urutan acak opsi penalaran
  let livesLostInBoss = 0;
  let bossHintsTotal = 0;

  /* --- Utilitas Umum --- */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function shuffledIndices(n) {
    return shuffle([...Array(n).keys()]);
  }
  function vibrate(pattern) {
    try { if (navigator.vibrate && GameAudio.isOn()) navigator.vibrate(pattern); } catch (e) { /* abaikan */ }
  }
  function overlayOpen() {
    return !!document.querySelector('.feedback-overlay, .reflection-overlay, .confirm-overlay');
  }
  function closeAllOverlays() {
    document.querySelectorAll('.feedback-overlay, .reflection-overlay, .confirm-overlay').forEach(o => o.remove());
  }

  /* --- Toast Notifikasi --- */
  function showToast(html, variant = 'info', duration = 2800) {
    let wrap = $('toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'toast-wrap';
      wrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(wrap);
    }
    const t = document.createElement('div');
    t.className = `toast toast-${variant}`;
    t.innerHTML = html;
    wrap.appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 350);
    }, duration);
  }

  /* --- Peringkat Arsitek (berdasarkan total bintang) --- */
  const RANKS = [
    { min: 0, title: 'Murid Magang', icon: '🌱' },
    { min: 10, title: 'Asisten Arsitek', icon: '👷' },
    { min: 25, title: 'Arsitek Muda', icon: '📐' },
    { min: 45, title: 'Arsitek Mahir', icon: '🏗️' },
    { min: 65, title: 'Master Arsitek', icon: '🏆' }
  ];
  function getRank(stars) {
    let idx = 0;
    RANKS.forEach((r, i) => { if (stars >= r.min) idx = i; });
    const cur = RANKS[idx];
    const next = RANKS[idx + 1] || null;
    const pct = next ? Math.round(((stars - cur.min) / (next.min - cur.min)) * 100) : 100;
    return { ...cur, idx, next, pct };
  }
  function renderRankCard(el) {
    if (!el) return;
    const stars = GameEngine.getTotalStars();
    const r = getRank(stars);
    el.innerHTML = `
      <div class="rank-icon">${r.icon}</div>
      <div class="rank-body">
        <div class="rank-label">Peringkat</div>
        <div class="rank-title">${r.title}</div>
        <div class="rank-bar"><div class="rank-bar-fill" style="width:${r.pct}%"></div></div>
        <div class="rank-next">${r.next ? `${r.next.min - stars} ⭐ lagi menuju <b>${r.next.title}</b>` : 'Peringkat tertinggi tercapai! 🎉'}</div>
      </div>`;
  }

  /* --- Sistem Lencana (Achievements) --- */
  const Achievements = (() => {
    const KEY = Profile.key('arsitekCilik_achievements_v1');
    const DEFS = [
      { id: 'first_mission', icon: '🧱', title: 'Batu Pertama', desc: 'Selesaikan misi pertamamu.' },
      { id: 'perfect', icon: '🎯', title: 'Presisi Sempurna', desc: 'Selesaikan misi tanpa salah dan tanpa bantuan.' },
      { id: 'independent', icon: '🦉', title: 'Arsitek Mandiri', desc: 'Selesaikan 5 misi tanpa membuka bantuan.', goal: 5, stat: 'noHint' },
      { id: 'boss_slayer', icon: '👑', title: 'Penakluk Boss', desc: 'Kalahkan satu Boss.' },
      { id: 'boss_flawless', icon: '🛡️', title: 'Tanpa Goresan', desc: 'Kalahkan Boss tanpa kehilangan nyawa.' },
      { id: 'world_master', icon: '🗺️', title: 'Penguasa Wilayah', desc: 'Selesaikan semua misi di satu dunia.' },
      { id: 'star_30', icon: '🌟', title: 'Pengumpul Bintang', desc: 'Kumpulkan 30 bintang.', goal: 30, stat: 'stars' },
      { id: 'all_missions', icon: '🏛️', title: 'Arsitek Agung', desc: 'Selesaikan seluruh 25 misi.', goal: 25, stat: 'missions' },
      { id: 'star_75', icon: '💎', title: 'Mahakarya', desc: 'Raih 75 bintang sempurna.', goal: 75, stat: 'stars' },
      { id: 'speed_10', icon: '⚡', title: 'Refleks Kilat', desc: 'Jawab 10 soal benar di Ujian Kilat.' },
      { id: 'speed_20', icon: '🌩️', title: 'Secepat Petir', desc: 'Jawab 20 soal benar di Ujian Kilat.' },
      { id: 'combo_8', icon: '🔥', title: 'Combo Membara', desc: 'Capai combo x8 di Ujian Kilat.' },
      { id: 'lab_triples', icon: '🔬', title: 'Peneliti Tripel', desc: 'Temukan 3 tripel Pythagoras berbeda di Lab.', goal: 3, stat: 'triples' }
    ];
    let data = { unlocked: {}, noHint: 0, triples: [] };
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) data = Object.assign(data, JSON.parse(raw));
    } catch (e) { /* abaikan */ }
    function save() {
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* abaikan */ }
    }
    function has(id) { return !!data.unlocked[id]; }
    function unlock(id) {
      if (has(id)) return false;
      const def = DEFS.find(d => d.id === id);
      if (!def) return false;
      data.unlocked[id] = new Date().toLocaleDateString('id-ID');
      save();
      setTimeout(() => {
        GameAudio.star();
        showToast(`<span class="toast-icon">${def.icon}</span><div><b>Lencana Baru!</b><br>${def.title}</div>`, 'badge', 3400);
      }, 350);
      return true;
    }
    function statValue(stat) {
      if (stat === 'stars') return GameEngine.getTotalStars();
      if (stat === 'missions') return GameEngine.getTotalCompleted();
      if (stat === 'noHint') return data.noHint;
      if (stat === 'triples') return data.triples.length;
      return 0;
    }
    function checkProgress() {
      const stars = GameEngine.getTotalStars();
      const done = GameEngine.getTotalCompleted();
      if (done >= 1) unlock('first_mission');
      if (stars >= 30) unlock('star_30');
      if (stars >= 75) unlock('star_75');
      if (done >= 25) unlock('all_missions');
      for (let w = 0; w < 5; w++) {
        if (GameEngine.getWorldProgress(w) === 5) { unlock('world_master'); break; }
      }
    }
    function onLevelComplete({ attempts, hints, isBoss, livesLost }) {
      if (hints === 0) {
        data.noHint++;
        save();
        if (data.noHint >= 5) unlock('independent');
      }
      if (attempts === 0 && hints === 0) unlock('perfect');
      if (isBoss) {
        unlock('boss_slayer');
        if (livesLost === 0) unlock('boss_flawless');
      }
      checkProgress();
    }
    function onSpeedEnd(correct, maxCombo) {
      if (correct >= 10) unlock('speed_10');
      if (correct >= 20) unlock('speed_20');
      if (maxCombo >= 8) unlock('combo_8');
    }
    function onTripleFound(key) {
      if (!data.triples.includes(key)) {
        data.triples.push(key);
        save();
        if (data.triples.length >= 3) unlock('lab_triples');
      }
    }
    function reset() {
      data = { unlocked: {}, noHint: 0, triples: [] };
      save();
    }
    function list() {
      return DEFS.map(d => ({
        ...d,
        unlocked: has(d.id),
        date: data.unlocked[d.id] || null,
        progress: d.goal ? Math.min(d.goal, statValue(d.stat)) : null
      }));
    }
    function count() { return Object.keys(data.unlocked).length; }
    return { onLevelComplete, onSpeedEnd, onTripleFound, checkProgress, list, count, total: DEFS.length, reset };
  })();

  /* --- Penguasaan Topik & Riwayat Tes (per profil) --- */
  const Mastery = (() => {
    const KEY = Profile.key('arsitekCilik_mastery_v1');
    let data = { topics: {}, tests: { pre: null, post: null }, log: [] };
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) data = Object.assign(data, JSON.parse(raw));
    } catch (e) { /* abaikan */ }
    function save() {
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* abaikan */ }
    }
    /** Catat satu jawaban (benar/salah) untuk sebuah topik */
    function record(topic, correct, source = 'misi') {
      if (!topic) return;
      const t = data.topics[topic] || (data.topics[topic] = { a: 0, c: 0, recent: [] });
      t.a++;
      if (correct) t.c++;
      t.recent = [...(t.recent || []), correct ? 1 : 0].slice(-10);
      data.log.push({ t: Date.now(), topic, ok: correct ? 1 : 0, src: source });
      if (data.log.length > 600) data.log = data.log.slice(-600);
      save();
    }
    /** Skor penguasaan 0–100 (berbobot pada 10 jawaban terakhir) */
    function score(topic) {
      const t = data.topics[topic];
      if (!t || !t.a) return null;
      const r = t.recent && t.recent.length ? t.recent : null;
      const recent = r ? r.reduce((x, y) => x + y, 0) / r.length : t.c / t.a;
      return Math.round((0.7 * recent + 0.3 * (t.c / t.a)) * 100);
    }
    function level(sc) {
      if (sc === null) return { label: 'Belum dicoba', cls: 'none' };
      if (sc >= 80) return { label: 'Mahir', cls: 'good' };
      if (sc >= 50) return { label: 'Berkembang', cls: 'mid' };
      return { label: 'Perlu Latihan', cls: 'low' };
    }
    function weakest(n = 3) {
      return QB.TOPICS
        .map(t => ({ id: t.id, sc: score(t.id) }))
        .filter(x => x.sc !== null)
        .sort((a, b) => a.sc - b.sc)
        .slice(0, n)
        .filter(x => x.sc < 80)
        .map(x => x.id);
    }
    function saveTest(kind, result) { data.tests[kind] = result; save(); }
    function tests() { return data.tests; }
    function stats(topic) { return data.topics[topic] || { a: 0, c: 0 }; }
    function reset() { data = { topics: {}, tests: { pre: null, post: null }, log: [] }; save(); }
    function exportCSV() {
      const prof = Profile.active();
      const rows = [['Nama', 'Topik', 'Kelompok', 'Dijawab', 'Benar', 'Skor Penguasaan', 'Status']];
      QB.TOPICS.forEach(t => {
        const st = stats(t.id), sc = score(t.id);
        rows.push([prof.name, t.title, t.group, st.a, st.c, sc === null ? '' : sc, level(sc).label]);
      });
      rows.push([]);
      ['pre', 'post'].forEach(k => {
        const r = data.tests[k];
        rows.push([prof.name, k === 'pre' ? 'Tes Awal' : 'Tes Akhir', '', r ? r.total : '', r ? r.correct : '', r ? Math.round((r.correct / r.total) * 100) : '', r ? r.date : 'Belum']);
      });
      rows.push([prof.name, 'Misi Petualangan Selesai', '', 25, GameEngine.getTotalCompleted(), '', `${GameEngine.getTotalStars()} bintang`]);
      return rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    }
    return { record, score, level, weakest, saveTest, tests, stats, reset, exportCSV };
  })();

  /* --- Helper soal: pembahasan, bacakan soal, keypad √ --- */
  function renderSolutionHtml(steps, open = false) {
    if (!steps || !steps.length) return '';
    return `<details class="solution-box"${open ? ' open' : ''}>
      <summary>📖 Pembahasan langkah demi langkah</summary>
      <ol>${steps.map(st => `<li>${st}</li>`).join('')}</ol>
    </details>`;
  }
  function ttsButtonHtml() {
    return 'speechSynthesis' in window ? '<button class="btn-tts" type="button" data-tts>🗣️ Bacakan Soal</button>' : '';
  }
  function bindTTS(scope, text) {
    const btn = scope.querySelector('[data-tts]');
    if (btn) btn.addEventListener('click', () => SpeechHelper.speak(text, btn));
  }
  function answerInputHtml(unit, id = 'input-answer') {
    return `<div class="input-group">
        <input type="text" class="input-answer" id="${id}" inputmode="decimal" placeholder="Jawaban..." autocomplete="off" aria-label="Kolom jawaban">
        <span class="input-unit">${unit || ''}</span>
      </div>
      <div class="keypad-row" data-for="${id}" aria-label="Simbol bantu">
        <button type="button" class="keypad-key" data-ins="√" title="Akar">√</button>
        <button type="button" class="keypad-key" data-ins="," title="Koma desimal">,</button>
        <button type="button" class="keypad-key" data-ins="/" title="Pecahan">/</button>
        <button type="button" class="keypad-key" data-del="1" title="Hapus">⌫</button>
      </div>`;
  }
  function bindKeypad(scope) {
    scope.querySelectorAll('.keypad-row').forEach(row => {
      const input = $(row.dataset.for);
      if (!input) return;
      row.addEventListener('click', (e) => {
        const k = e.target.closest('.keypad-key');
        if (!k) return;
        GameAudio.click();
        if (k.dataset.del) input.value = input.value.slice(0, -1);
        else input.value += k.dataset.ins;
        input.focus();
      });
    });
  }

  /* --- Web Speech API (Text-to-Speech Offline) --- */
  const SpeechHelper = {
    speaking: false,
    currentBtn: null,
    speak(text, buttonEl) {
      if (!('speechSynthesis' in window)) {
        alert('Fitur pembaca suara (Speech Synthesis) tidak didukung di browser ini.');
        return;
      }
      if (this.speaking) {
        this.stop();
        return;
      }
      window.speechSynthesis.cancel();
      const cleanText = text
        .replace(/<[^>]*>/g, ' ')
        .replace(/²/g, ' kuadrat ')
        .replace(/cm²/g, ' sentimeter kuadrat ')
        .replace(/m²/g, ' meter kuadrat ')
        .replace(/√/g, ' akar ')
        .replace(/\+/g, ' tambah ')
        .replace(/×/g, ' kali ')
        .replace(/=/g, ' sama dengan ')
        .replace(/\s+/g, ' ')
        .trim();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = 'id-ID';
      utterance.rate = 0.95;

      const voices = window.speechSynthesis.getVoices();
      const idVoice = voices.find(v => (v.lang && (v.lang.startsWith('id') || v.lang.includes('ID'))));
      if (idVoice) utterance.voice = idVoice;

      this.speaking = true;
      this.currentBtn = buttonEl;
      if (buttonEl) {
        buttonEl.classList.add('speaking');
        buttonEl.innerHTML = '⏹️ Berhenti';
      }

      utterance.onend = () => {
        this.stop();
      };
      utterance.onerror = () => {
        this.stop();
      };

      window.speechSynthesis.speak(utterance);
    },
    stop() {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      this.speaking = false;
      if (this.currentBtn) {
        this.currentBtn.classList.remove('speaking');
        this.currentBtn.innerHTML = '🗣️ Bacakan Soal';
        this.currentBtn = null;
      }
    }
  };

  /* --- Live Star Indicator Helper --- */
  function renderLiveStarsHtml() {
    const stars = GameEngine.getLiveStars(challengeAttempts, challengeHintsUsed);
    let label = '';
    if (stars === 3) {
      label = 'Peluang 3 Bintang ⭐⭐⭐ (Sempurna)';
    } else if (stars === 2) {
      label = 'Peluang 2 Bintang ⭐⭐☆ (Hebat)';
    } else {
      label = 'Peluang 1 Bintang ⭐☆☆ (Tetap Semangat)';
    }

    return `
      <div class="stars-row">
        <span class="star-icon ${stars >= 1 ? '' : 'lost'}">★</span>
        <span class="star-icon ${stars >= 2 ? '' : 'lost'}">★</span>
        <span class="star-icon ${stars >= 3 ? '' : 'lost'}">★</span>
      </div>
      <span class="star-label">${label}</span>
    `;
  }

  function updateLiveStars() {
    const el = $('live-star-meter');
    if (el) {
      el.innerHTML = renderLiveStarsHtml();
    }
  }

  /* --- Screen Router --- */
  function showScreen(name, options = {}) {
    SpeechHelper.stop();
    document.body.classList.remove('speed-playing');
    closeAllOverlays();
    // Simpan satu entri riwayat agar tombol Back HP kembali ke layar sebelumnya, bukan keluar aplikasi
    if (name !== 'splash' && !historyArmed) {
      try { history.pushState({ arsitek: true }, ''); historyArmed = true; } catch (e) { /* abaikan */ }
    }
    if (currentScreen === 'speed' && name !== 'speed') {
      if (speedTimerInterval) {
        clearInterval(speedTimerInterval);
        speedTimerInterval = null;
      }
      if (speedQuestionTimeout) {
        clearTimeout(speedQuestionTimeout);
        speedQuestionTimeout = null;
      }
    }
    // Hide all screens
    Object.values(screens).forEach(s => { if (s) s.classList.remove('active'); });
    const target = screens[name];
    if (target) {
      target.classList.add('active');
      // Re-trigger animation
      target.style.animation = 'none';
      target.offsetHeight; // force reflow
      target.style.animation = '';
    }
    currentScreen = name;
    document.body.dataset.screen = name;
    updateBottomNav(name);

    // Header adjustments
    const showBack = !['splash', 'menu'].includes(name);
    headerBack.classList.toggle('hidden', !showBack);

    // Update header title
    const titles = {
      splash: '', menu: 'Beranda', world: 'Pilih Dunia', level: 'Pilih Level',
      story: 'Cerita', challenge: '', result: 'Hasil', formula: 'Pelajari Rumus',
      lab: 'Studio Lab Geometri', about: 'Tentang & Pengaturan', speed: 'Ujian Kilat Pythagoras', badges: 'Koleksi Lencana',
      practice: 'Latihan Topik', quiz: 'Latihan', report: 'Rapor Belajar'
    };
    headerTitle.textContent = options.title || titles[name] || '';

    // Always keep header score in sync with total stars
    if (headerScore) {
      headerScore.textContent = `⭐ ${GameEngine.getTotalStars()}/75`;
    }

    // Render screen content
    switch (name) {
      case 'menu': renderMenu(); break;
      case 'world': renderWorldSelect(); break;
      case 'level': renderLevelSelect(); break;
      case 'story': renderStory(); break;
      case 'challenge': renderChallenge(); break;
      case 'result': renderResult(options); break;
      case 'formula': renderFormula(); break;
      case 'about': renderAbout(); break;
      case 'lab': renderLab(); break;
      case 'speed': renderSpeedScreen(); break;
      case 'badges': renderBadges(); break;
      case 'practice': renderPractice(); break;
      case 'quiz': renderQuiz(); break;
      case 'report': renderReport(); break;
    }
    // Gulir ke atas setiap pindah layar
    if (target) target.scrollTop = 0;
  }
  let historyArmed = false;

  /* --- Navigasi Bawah --- */
  const NAV_SCREENS = ['menu', 'world', 'level', 'speed', 'lab', 'badges', 'formula', 'about', 'practice', 'report'];
  function updateBottomNav(name) {
    const nav = $('bottom-nav');
    if (!nav) return;
    const visible = NAV_SCREENS.includes(name);
    nav.classList.toggle('hidden', !visible);
    document.body.classList.toggle('has-bottom-nav', visible);
    const activeKey = name === 'level' ? 'world' : name;
    nav.querySelectorAll('.nav-item').forEach(b => {
      const on = b.dataset.nav === activeKey;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  /* --- Layar Koleksi Lencana --- */
  function renderBadges() {
    const grid = $('badge-grid');
    const summary = $('badge-summary');
    if (!grid) return;
    const items = Achievements.list();
    if (summary) {
      summary.innerHTML = `<b>${Achievements.count()}</b> / ${Achievements.total} lencana terkumpul`;
    }
    grid.innerHTML = items.map(b => `
      <div class="badge-card${b.unlocked ? ' unlocked' : ''}">
        <div class="badge-icon">${b.unlocked ? b.icon : '🔒'}</div>
        <div class="badge-title">${b.title}</div>
        <div class="badge-desc">${b.desc}</div>
        ${b.unlocked
          ? `<div class="badge-date">✓ ${b.date}</div>`
          : (b.progress !== null ? `<div class="badge-progress"><div style="width:${Math.round((b.progress / b.goal) * 100)}%"></div></div><div class="badge-date">${b.progress}/${b.goal}</div>` : '')}
      </div>`).join('');
  }

  /* --- Back Navigation --- */
  function goBack() {
    SpeechHelper.stop();
    GameAudio.click();
    switch (currentScreen) {
      case 'world': showScreen('menu'); break;
      case 'level': showScreen('world'); break;
      case 'story': showScreen('level'); break;
      case 'challenge': showScreen('level'); break;
      case 'result': showScreen('level'); break;
      case 'formula': showScreen('menu'); break;
      case 'about': showScreen('menu'); break;
      case 'lab': showScreen('menu'); break;
      case 'badges': showScreen('menu'); break;
      case 'practice': showScreen('menu'); break;
      case 'report': showScreen('menu'); break;
      case 'quiz': showScreen(quiz && quiz.mode === 'practice' ? 'practice' : 'report'); break;
      case 'speed':
        if (speedTimerInterval) {
          clearInterval(speedTimerInterval);
          speedTimerInterval = null;
        }
        if (speedQuestionTimeout) {
          clearTimeout(speedQuestionTimeout);
          speedQuestionTimeout = null;
        }
        showScreen('menu');
        break;
      default: showScreen('menu');
    }
  }

  /* --- Splash Screen --- */
  function initSplash() {
    const mascotEl = $('splash-mascot');
    if (mascotEl) mascotEl.innerHTML = GameEngine.getMascotSVG('happy', 100);

    $('btn-start').addEventListener('click', () => {
      GameAudio.init();
      GameAudio.resume();
      GameAudio.click();
      showScreen('menu');
    });
  }

  /* --- Menu Screen & Mascot --- */
  const mascotQuotes = [
    'Halo! Aku <b>Acil si Arsitek Cilik</b> 👷‍♂️📐<br>Ayo jelajahi 5 dunia & taklukkan 25 tantangan geometri!',
    'Tahukah kamu? Pada segitiga siku-siku berlaku rumus <b>a² + b² = c²</b>!',
    'Arsitektur dan struktur bangunan sarat dengan keindahan konsep geometri!',
    'Keliling adalah garis batas luar, sedangkan luas adalah bidang di dalamnya!',
    'Pahami konsepnya, pecahkan tantangannya! Ayo mulai berpetualang! 🚀'
  ];
  let quoteIndex = 0;

  function renderMenu() {
    const mascotEl = $('menu-mascot');
    if (mascotEl) {
      mascotEl.innerHTML = GameEngine.getMascotSVG('normal', 125);
      mascotEl.onclick = () => {
        GameAudio.click();
        mascotEl.innerHTML = GameEngine.getMascotSVG('excited', 125);
        quoteIndex = (quoteIndex + 1) % mascotQuotes.length;
        const speechEl = $('menu-mascot-speech');
        if (speechEl) speechEl.innerHTML = mascotQuotes[quoteIndex];
        setTimeout(() => {
          if (currentScreen === 'menu') mascotEl.innerHTML = GameEngine.getMascotSVG('normal', 125);
        }, 1200);
      };
    }

    // Update stars and missions completed pills
    const starEl = $('menu-stars-count');
    if (starEl) starEl.textContent = GameEngine.getTotalStars();
    const levelEl = $('menu-level-count');
    if (levelEl) levelEl.textContent = GameEngine.getTotalCompleted();
    renderRankCard($('menu-rank-card'));
    renderTestBanner();
    const badgeCount = $('menu-badge-count');
    if (badgeCount) badgeCount.textContent = `${Achievements.count()}/${Achievements.total}`;

    // Tombol utama: "Lanjutkan" jika sudah pernah bermain
    const done = GameEngine.getTotalCompleted();
    const titleEl = $('play-card-title');
    const subEl = $('play-card-sub');
    const fillEl = $('play-card-fill');
    if (titleEl) titleEl.textContent = done === 0 ? 'Mulai Petualangan' : (done >= 25 ? 'Jelajahi Lagi' : 'Lanjutkan Petualangan');
    if (subEl) {
      let nextLabel = '5 dunia • 25 misi geometri';
      if (done > 0 && done < 25) {
        const prog = GameEngine.progress();
        outer: for (let w = 0; w < 5; w++) {
          for (let l = 0; l < 5; l++) {
            if (!prog[w][l].completed) { nextLabel = `Berikutnya: ${GameEngine.getLevelData(w, l).title}`; break outer; }
          }
        }
      } else if (done >= 25) {
        nextLabel = 'Semua misi selesai — kejar ⭐⭐⭐!';
      }
      subEl.textContent = nextLabel;
    }
    if (fillEl) fillEl.style.width = `${(done / 25) * 100}%`;

    const greet = $('home-greet');
    if (greet) {
      const h = new Date().getHours();
      const waktu = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
      greet.textContent = `${waktu}, ${Profile.active().name}! 👋`;
    }
  }

  /* --- Metadata tipe tantangan (ikon & label untuk kartu level) --- */
  const TYPE_META = {
    slider: { icon: '🎚️', label: 'Geser' },
    input: { icon: '✍️', label: 'Hitung' },
    mcq: { icon: '🔘', label: 'Pilih' },
    puzzle: { icon: '🧩', label: 'Puzzle' },
    formulaSort: { icon: '🔤', label: 'Susun' },
    boss: { icon: '👑', label: 'Boss' }
  };
  function worldStars(w) {
    return GameEngine.progress()[w].reduce((sum, l) => sum + (l.stars || 0), 0);
  }

  /* --- World Select Screen (Dashboard Petualangan) --- */
  function renderWorldSelect() {
    // Dashboard Mascot & Stats
    const dashMascotEl = $('dashboard-mascot');
    if (dashMascotEl) {
      dashMascotEl.innerHTML = GameEngine.getMascotSVG('happy', 80);
      dashMascotEl.onclick = () => {
        GameAudio.click();
        dashMascotEl.innerHTML = GameEngine.getMascotSVG('excited', 80);
        const speech = $('dashboard-speech');
        if (speech) speech.textContent = 'Semua 5 dunia terbuka! Pilih dunia mana saja untuk memulai tantangan!';
        setTimeout(() => {
          if (currentScreen === 'world') dashMascotEl.innerHTML = GameEngine.getMascotSVG('happy', 80);
        }, 1400);
      };
    }

    const starEl = $('dash-total-stars');
    if (starEl) starEl.textContent = `${GameEngine.getTotalStars()}/75`;

    const missionsEl = $('dash-total-missions');
    if (missionsEl) missionsEl.textContent = `${GameEngine.getTotalCompleted()}/25`;

    const prog = GameEngine.progress();
    let completedWorlds = 0;
    for (let w = 0; w < 5; w++) {
      let isWorldDone = true;
      for (let l = 0; l < 5; l++) {
        if (!prog[w][l].completed) isWorldDone = false;
      }
      if (isWorldDone) completedWorlds++;
    }

    const worldEl = $('dash-worlds-done');
    if (worldEl) worldEl.textContent = `${completedWorlds}/5`;

    renderCity($('city-view'));

    const grid = $('world-grid');
    grid.innerHTML = '';
    GAME_DATA.worldStories.forEach((w, i) => {
      const unlocked = GameEngine.isWorldUnlocked(i);
      const done = GameEngine.getWorldProgress(i);
      const card = document.createElement('div');
      card.className = `world-card${unlocked ? '' : ' locked'}`;
      card.innerHTML = `
        <div class="world-card-icon w${i + 1}">${w.icon}</div>
        <div class="world-card-info">
          <h3>${w.title}</h3>
          <p>${w.subtitle}</p>
          <div class="world-progress"><div class="world-progress-fill" style="width:${(done / 5) * 100}%"></div></div>
          <div class="world-meta"><span>🏆 ${done}/5 misi</span><span>⭐ ${worldStars(i)}/15</span>${done === 5 ? '<span class="world-done-chip">Selesai ✓</span>' : ''}</div>
        </div>
      `;
      if (unlocked) {
        card.addEventListener('click', () => {
          GameAudio.click();
          selectedWorld = i;
          showScreen('level');
        });
      }
      makeKeyboardClickable(card, `${w.title}, ${done} dari 5 misi selesai`);
      grid.appendChild(card);
    });
  }

  /** Kartu berbentuk div bisa difokus & diaktifkan dengan Enter/Spasi */
  function makeKeyboardClickable(el, label) {
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    if (label) el.setAttribute('aria-label', label);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
    });
  }

  /* --- Kota Acil: visual progres (bangunan muncul saat misi selesai) --- */
  function renderCity(el) {
    if (!el) return;
    const prog = GameEngine.progress();
    const colors = ['#1FA463', '#F2A93B', '#EF5B4C', '#9B59B6', '#2D7FD3'];
    const W = 360, ground = 128;
    let blds = '';
    let built = 0;
    for (let w = 0; w < 5; w++) {
      for (let l = 0; l < 5; l++) {
        const x = 10 + (w * 5 + l) * 13.6;
        const p = prog[w][l];
        if (p.completed) {
          built++;
          const h = 26 + p.stars * 18 + (l === 4 ? 14 : 0);
          const c = colors[w];
          blds += `<g class="city-b" style="animation-delay:${(w * 5 + l) * 0.03}s">
            <rect x="${x}" y="${ground - h}" width="12" height="${h}" rx="2" fill="${c}" stroke="#24303A" stroke-width="1"/>
            ${l === 4 ? `<polygon points="${x - 1},${ground - h} ${x + 6},${ground - h - 9} ${x + 13},${ground - h}" fill="${c}" stroke="#24303A" stroke-width="1"/>` : ''}
            ${Array.from({ length: Math.floor(h / 14) }, (_, k) => `<rect x="${x + 3}" y="${ground - h + 5 + k * 14}" width="6" height="5" fill="#FFF6C9" opacity=".9"/>`).join('')}
          </g>`;
        } else {
          blds += `<rect x="${x + 1}" y="${ground - 6}" width="10" height="6" fill="none" stroke="#B9C4BE" stroke-dasharray="2,2"/>`;
        }
      }
    }
    el.innerHTML = `
      <div class="city-head"><b>🏙️ Kota Acil</b><span>${built}/25 bangunan berdiri</span></div>
      <svg viewBox="0 0 ${W} 140" class="city-svg" role="img" aria-label="${built} dari 25 bangunan selesai">
        <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#DDF0FF"/><stop offset="100%" stop-color="#F4FAF6"/></linearGradient></defs>
        <rect width="${W}" height="140" rx="12" fill="url(#sky)"/>
        <circle cx="320" cy="28" r="14" fill="#FFD43B" opacity=".9"/>
        ${blds}
        <rect x="0" y="${ground}" width="${W}" height="12" fill="#9BCF8A"/>
      </svg>
      <div class="city-legend">${GAME_DATA.worldStories.map((ws, i) => `<span><i style="background:${colors[i]}"></i>${ws.title.replace(/^Dunia \d: /, '')}</span>`).join('')}</div>`;
  }

  /* --- Level Select --- */
  function renderLevelSelect() {
    const grid = $('level-grid');
    const worldLabel = $('level-world-label');
    grid.innerHTML = '';
    const ws = GAME_DATA.worldStories[selectedWorld];
    worldLabel.textContent = ws.title;
    headerTitle.textContent = ws.title;

    const firstUncompleted = [0, 1, 2, 3, 4].find(idx => !GameEngine.progress()[selectedWorld][idx].completed);

    for (let l = 0; l < 5; l++) {
      const unlocked = GameEngine.isLevelUnlocked(selectedWorld, l);
      const prog = GameEngine.progress()[selectedWorld][l];
      const levelData = GameEngine.getLevelData(selectedWorld, l);
      const card = document.createElement('div');
      const isBoss = levelData.isBoss;
      let cls = 'level-card';
      if (isBoss) cls += ' boss';
      if (!unlocked) cls += ' locked';
      else if (l === firstUncompleted) cls += ' current';
      card.className = cls;

      if (!unlocked) {
        card.innerHTML = `<span class="lock-icon">🔒</span><div class="level-stars"><span class="star">☆</span><span class="star">☆</span><span class="star">☆</span></div>`;
      } else {
        const stars = prog.stars;
        const starHtml = [0, 1, 2].map(i =>
          `<span class="star${i < stars ? ' filled' : ''}">${i < stars ? '★' : '☆'}</span>`
        ).join('');
        const meta = TYPE_META[levelData.type] || TYPE_META.input;
        const shortTitle = levelData.title.replace(/^Boss:\s*/, '');
        card.innerHTML = `
          <span class="level-type-chip">${meta.icon} ${meta.label}</span>
          <span class="level-number">${isBoss ? '👑' : (l + 1)}</span>
          <span class="level-title">${shortTitle}</span>
          <div class="level-stars">${starHtml}</div>
          ${prog.completed ? '<span class="level-done-tick">✓</span>' : ''}`;
        card.addEventListener('click', () => {
          GameAudio.click();
          selectedLevel = l;
          currentLevelData = levelData;
          // Show story if first time entering this world's first level
          if (l === 0 && GameEngine.getWorldProgress(selectedWorld) === 0) {
            showScreen('story');
          } else {
            startChallenge();
          }
        });
        makeKeyboardClickable(card, `Misi ${l + 1}: ${levelData.title}, ${prog.stars} bintang`);
      }
      grid.appendChild(card);
    }
  }

  /* --- Story --- */
  function renderStory() {
    const ws = GAME_DATA.worldStories[selectedWorld];
    $('story-world-title').textContent = ws.title;
    $('story-text-content').textContent = ws.story;
    const illust = $('story-illustration');
    // SVG scene based on world
    const scenes = [
      // World 1: Struktur bangunan
      `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="150" width="300" height="50" fill="#8B7355"/>
        <rect x="80" y="80" width="140" height="70" fill="#E8D5B7" stroke="#8B6914" stroke-width="2"/>
        <polygon points="70,80 230,80 150,30" fill="#D94F3B" stroke="#A0352A" stroke-width="2"/>
        <rect x="130" y="110" width="30" height="40" fill="#8B6914"/>
        <rect x="95" y="95" width="25" height="20" fill="#87CEEB" stroke="#5B9BD5" stroke-width="1"/>
        <rect x="180" y="95" width="25" height="20" fill="#87CEEB" stroke="#5B9BD5" stroke-width="1"/>
        <line x1="90" y1="150" x2="90" y2="190" stroke="#8B6914" stroke-width="6"/>
        <line x1="210" y1="150" x2="210" y2="190" stroke="#8B6914" stroke-width="6"/>
        <line x1="130" y1="150" x2="130" y2="190" stroke="#8B6914" stroke-width="4"/>
        <line x1="170" y1="150" x2="170" y2="190" stroke="#8B6914" stroke-width="4"/>
      </svg>`,
      // World 2: Atap detail
      `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="160" width="300" height="40" fill="#90EE90" opacity="0.3"/>
        <polygon points="30,120 270,120 240,50 60,50" fill="#E8A838" stroke="#C08A20" stroke-width="2"/>
        <polygon points="60,50 240,50 150,10" fill="#D94F3B" stroke="#A0352A" stroke-width="2"/>
        <rect x="60" y="120" width="180" height="40" fill="#E8D5B7" stroke="#8B6914" stroke-width="2"/>
        <rect x="125" y="130" width="28" height="30" fill="#8B6914" rx="2"/>
        <rect x="78" y="125" width="20" height="16" fill="#87CEEB" stroke="#5B9BD5"/>
        <rect x="190" y="125" width="20" height="16" fill="#87CEEB" stroke="#5B9BD5"/>
        <polygon points="150,10 145,18 155,18" fill="#E8A838"/>
      </svg>`,
      // World 3: Jembatan
      `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="160" width="300" height="40" fill="#87CEEB" opacity="0.3"/>
        <rect x="0" y="100" width="70" height="100" fill="#8B7355"/>
        <rect x="230" y="100" width="70" height="100" fill="#8B7355"/>
        <rect x="70" y="110" width="160" height="12" fill="#A0522D" stroke="#8B4513" stroke-width="2"/>
        <line x1="100" y1="110" x2="150" y2="70" stroke="#333" stroke-width="2"/>
        <line x1="150" y1="70" x2="200" y2="110" stroke="#333" stroke-width="2"/>
        <line x1="130" y1="110" x2="150" y2="70" stroke="#333" stroke-width="1.5"/>
        <line x1="170" y1="110" x2="150" y2="70" stroke="#333" stroke-width="1.5"/>
        <line x1="70" y1="122" x2="230" y2="122" stroke="#8B4513" stroke-width="3"/>
        <line x1="70" y1="110" x2="70" y2="130" stroke="#8B4513" stroke-width="4"/>
        <line x1="230" y1="110" x2="230" y2="130" stroke="#8B4513" stroke-width="4"/>
      </svg>`,
      // World 4: Taman & Kolam (Lingkaran & Busur)
      `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="300" height="200" fill="#E8F8F5"/>
        <rect x="0" y="140" width="300" height="60" fill="#2ECC71" opacity="0.3"/>
        <circle cx="150" cy="115" r="65" fill="#E8F6F3" stroke="#1ABC9C" stroke-width="4"/>
        <circle cx="150" cy="115" r="45" fill="#D4EFDF" stroke="#27AE60" stroke-width="2" stroke-dasharray="6,4"/>
        <circle cx="150" cy="115" r="25" fill="#5DADE2" stroke="#2980B9" stroke-width="3"/>
        <path d="M 150 115 Q 140 80 130 90" fill="none" stroke="#AED6F1" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M 150 115 Q 160 80 170 90" fill="none" stroke="#AED6F1" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M 150 115 Q 150 70 150 80" fill="none" stroke="#AED6F1" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="45" cy="110" r="22" fill="#27AE60" opacity="0.85"/>
        <rect x="42" y="132" width="6" height="20" fill="#795548"/>
        <circle cx="255" cy="110" r="22" fill="#27AE60" opacity="0.85"/>
        <rect x="252" y="132" width="6" height="20" fill="#795548"/>
        <circle cx="95" cy="155" r="8" fill="#BDC3C7"/>
        <circle cx="115" cy="165" r="7" fill="#BDC3C7"/>
        <circle cx="185" cy="165" r="7" fill="#BDC3C7"/>
        <circle cx="205" cy="155" r="8" fill="#BDC3C7"/>
        <circle cx="65" cy="160" r="4" fill="#E74C3C"/>
        <circle cx="75" cy="168" r="4" fill="#F39C12"/>
        <circle cx="225" cy="168" r="4" fill="#9B59B6"/>
        <circle cx="235" cy="160" r="4" fill="#E91E63"/>
      </svg>`,
      // World 5: Gudang & Menara (Bangun Ruang)
      `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="300" height="200" fill="#EBF5FB"/>
        <rect x="0" y="155" width="300" height="45" fill="#95A5A6" opacity="0.4"/>
        <rect x="45" y="60" width="45" height="100" fill="#D5DBDB" stroke="#34495E" stroke-width="2"/>
        <polygon points="45,60 90,60 67.5,20" fill="#E74C3C" stroke="#C0392B" stroke-width="2"/>
        <polygon points="67.5,20 90,60 80,60" fill="#922B21" opacity="0.3"/>
        <rect x="58" y="75" width="18" height="15" fill="#34495E" rx="2"/>
        <rect x="58" y="105" width="18" height="15" fill="#34495E" rx="2"/>
        <rect x="58" y="135" width="18" height="25" fill="#2C3E50"/>
        <rect x="115" y="90" width="155" height="70" fill="#EAEDED" stroke="#2980B9" stroke-width="2"/>
        <polygon points="110,90 275,90 195,45" fill="#3498DB" stroke="#2471A3" stroke-width="2"/>
        <rect x="160" y="115" width="65" height="45" fill="#BDC3C7" stroke="#7F8C8D" stroke-width="1.5"/>
        <line x1="160" y1="126" x2="225" y2="126" stroke="#95A5A6" stroke-width="1"/>
        <line x1="160" y1="137" x2="225" y2="137" stroke="#95A5A6" stroke-width="1"/>
        <line x1="160" y1="148" x2="225" y2="148" stroke="#95A5A6" stroke-width="1"/>
        <circle cx="195" cy="70" r="10" fill="#F39C12" stroke="#D68910" stroke-width="1.5"/>
        <rect x="125" y="105" width="18" height="18" fill="#AED6F1" stroke="#3498DB"/>
        <rect x="242" y="105" width="18" height="18" fill="#AED6F1" stroke="#3498DB"/>
      </svg>`
    ];
    illust.innerHTML = scenes[selectedWorld] || scenes[0];
  }

  /* --- Start Challenge --- */
  function startChallenge() {
    // Setiap mulai/ulang misi, angka soal dibuat baru (bukan hafalan)
    currentLevelData = GAME_DATA.buildLevel(GameEngine.getLevelData(selectedWorld, selectedLevel));
    challengeAttempts = 0;
    challengeHintsUsed = 0;
    reasoningPassed = false;
    bossIndex = 0;
    bossLives = 3;
    bossCorrect = 0;
    livesLostInBoss = 0;
    bossHintsTotal = 0;
    // Acak urutan opsi agar jawaban benar tidak selalu di posisi yang sama
    mcqOrder = currentLevelData.options ? shuffledIndices(currentLevelData.options.length) : [];
    reasoningOrder = currentLevelData.reasoningQuestion ? shuffledIndices(currentLevelData.reasoningQuestion.options.length) : [];
    GameEngine.state.sliderValue = currentLevelData.sliderConfig ? currentLevelData.sliderConfig.min : 1;
    GameEngine.state.puzzleMatches = {};
    if (currentLevelData.type === 'formulaSort' && currentLevelData.formulaSortConfig) {
      const cfg = currentLevelData.formulaSortConfig;
      formulaSlots = new Array(cfg.correctOrder.length).fill(null);
      formulaPieces = cfg.pieces.map((text, idx) => ({
        id: `fp_${idx}`,
        text: text
      }));
    } else {
      formulaSlots = [];
      formulaPieces = [];
    }
    showScreen('challenge', { title: currentLevelData.title });
  }

  /* --- Challenge Renderer --- */
  function renderChallenge() {
    const ld = currentLevelData;
    if (!ld) return;
    const area = $('challenge-area');
    headerTitle.textContent = ld.title;

    if (ld.type === 'boss') {
      renderBossChallenge(area);
    } else {
      renderSingleChallenge(area, ld);
    }
  }

  function renderSingleChallenge(area, ld) {
    let html = '';
    const hasReasoning = !!(ld.reasoningQuestion && !reasoningPassed);

    // Header: Learning goal & Live Star Indicator
    html += `<div class="challenge-header">
      <span class="challenge-goal">🎯 ${ld.learningGoal}</span>
      <div class="live-star-meter" id="live-star-meter">
        ${renderLiveStarsHtml()}
      </div>
    </div>`;

    // Step banner if reasoning question exists
    if (ld.reasoningQuestion) {
      html += `<div style="text-align:center;margin-bottom:8px">
        <span class="step-banner">${hasReasoning ? 'Langkah 1/2: Analisis & Penalaran Konsep' : 'Langkah 2/2: Perhitungan Matematis Presisi'}</span>
      </div>`;
    }

    // Visual Shape (always visible so students can inspect the geometric structure)
    if (ld.shape && ld.shape !== 'none') {
      const svgContent = GameEngine.renderShapeSVG(ld, ld.type === 'slider' ? GameEngine.state.sliderValue : undefined);
      html += `<div class="challenge-visual" id="challenge-visual">${svgContent}</div>`;
    }

    // IF in Reasoning Phase (Step 1): show conceptual inquiry card
    if (hasReasoning) {
      const rq = ld.reasoningQuestion;
      html += `
        <div class="reasoning-card" id="reasoning-card">
          <div class="reasoning-header">
            <span>🧠</span> Tahap Penalaran: Analisis Komponen & Formula
          </div>
          <div class="reasoning-prompt">${rq.prompt}</div>
          <div class="reasoning-options" id="reasoning-options">
            ${reasoningOrder.map((origIdx, pos) => `
              <button class="reasoning-btn" data-index="${origIdx}">
                <span class="reasoning-badge">${String.fromCharCode(65 + pos)}</span>
                <span class="reasoning-text">${rq.options[origIdx].text}</span>
              </button>
            `).join('')}
          </div>
          <div class="reasoning-feedback" id="reasoning-feedback"></div>
          <button class="btn btn-primary btn-proceed-step hidden" id="btn-proceed-step">
            Lanjut ke Perhitungan Presisi →
          </button>
        </div>
      `;
      area.innerHTML = html;
      bindReasoningEvents(ld);
      return;
    }

    // Question (+ tombol bacakan soal)
    html += `<div class="challenge-question">${ttsButtonHtml()}<div>${ld.question}</div></div>`;

    // Type-specific input
    switch (ld.type) {
      case 'input':
        html += renderInputType(ld);
        break;
      case 'slider':
        html += renderSliderType(ld);
        break;
      case 'mcq':
        html += renderMCQType(ld);
        break;
      case 'puzzle':
        html += renderPuzzleType(ld);
        break;
      case 'formulaSort':
        html += renderFormulaSortType(ld);
        break;
    }

    // Hint area
    html += `<div id="hint-area"></div>`;

    // Actions with 3-Tier Scaffolding label
    const hints = ld.hints || [];
    const tierNum = Math.min(challengeHintsUsed + 1, 3);
    const currHint = hints[challengeHintsUsed];
    const tierLabel = currHint && currHint.tier ? ` (${currHint.tier})` : '';

    html += `<div class="challenge-actions">
      <button class="btn btn-sm btn-hint" id="btn-hint">💡 Bantuan Tier ${tierNum}/3${tierLabel}</button>
      <button class="btn btn-sm btn-solution${challengeAttempts >= 3 ? '' : ' hidden'}" id="btn-show-solution">📖 Lihat Pembahasan</button>
    </div>`;

    area.innerHTML = html;
    bindChallengeEvents(ld);
    bindTTS(area, ld.question);
    bindKeypad(area);
    const solBtn = $('btn-show-solution');
    if (solBtn) solBtn.addEventListener('click', () => showSolutionModal(ld));
  }

  /* --- Event Handler: Reasoning Step --- */
  function bindReasoningEvents(ld) {
    const btns = document.querySelectorAll('.reasoning-btn');
    const fbEl = $('reasoning-feedback');
    const proceedBtn = $('btn-proceed-step');

    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.index);
        const opt = ld.reasoningQuestion.options[idx];

        if (opt.correct) {
          GameAudio.correct();
          btns.forEach(b => {
            b.disabled = true;
            b.classList.remove('selected-wrong');
          });
          btn.classList.add('selected-correct');
          fbEl.className = 'reasoning-feedback success';
          fbEl.innerHTML = `<strong>Tepat Sekali!</strong> ${opt.explanation}`;
          proceedBtn.classList.remove('hidden');
        } else {
          GameAudio.wrong();
          btn.classList.add('selected-wrong');
          fbEl.className = 'reasoning-feedback error';
          fbEl.innerHTML = `<strong>Pikirkan Kembali:</strong> ${opt.explanation}`;
          setTimeout(() => btn.classList.remove('selected-wrong'), 700);
        }
      });
    });

    proceedBtn.addEventListener('click', () => {
      GameAudio.click();
      reasoningPassed = true;
      renderSingleChallenge($('challenge-area'), ld);
    });
  }

  function renderInputType(ld) {
    return `<div class="challenge-input-area">
      ${answerInputHtml(ld.unit)}
      <button class="btn btn-primary" id="btn-submit">Periksa Jawaban</button>
    </div>`;
  }

  function renderSliderType(ld) {
    const cfg = ld.sliderConfig;
    const val = GameEngine.state.sliderValue;
    return `<div class="challenge-input-area">
      <div class="slider-container">
        <input type="range" class="slider-track" id="slider-input" min="${cfg.min}" max="${cfg.max}" step="${cfg.step}" value="${val}">
        <div class="slider-labels"><span>${cfg.min} ${cfg.unit}</span><span>${cfg.max} ${cfg.unit}</span></div>
        <div class="slider-value" id="slider-value">${val} ${cfg.unit}</div>
      </div>
      <div class="challenge-question" id="slider-target" style="margin-top:8px;font-weight:700;color:#1B6B4A">🎯 Target: ${ld.targetLabel}</div>
      <button class="btn btn-primary" id="btn-submit">Periksa Jawaban</button>
    </div>`;
  }

  function renderFormulaSortType(ld) {
    const cfg = ld.formulaSortConfig;
    const numSlots = cfg.correctOrder.length;

    let html = '<div class="formula-sort-area" id="formula-sort-area">';

    // 1. Kolom Jawaban
    html += `
      <div class="formula-zone">
        <div class="formula-zone-label">📥 Kolom Jawaban (Ketuk slot untuk melepas):</div>
        <div class="formula-slots-row" id="formula-slots-row">`;
    for (let i = 0; i < numSlots; i++) {
      const placed = formulaSlots[i];
      if (placed) {
        html += `<div class="formula-slot filled" data-slot-index="${i}" title="Ketuk untuk melepas">
          <span>${placed.text}</span>
        </div>`;
      } else {
        html += `<div class="formula-slot" data-slot-index="${i}">
          <span class="slot-placeholder">${i + 1}</span>
        </div>`;
      }
    }
    html += `</div>
      </div>`;

    // 2. Potongan Rumus
    html += `
      <div class="formula-zone">
        <div class="formula-zone-label">🧩 Potongan Rumus (Ketuk untuk memasukkan ke kolom):</div>
        <div class="formula-pieces-row" id="formula-pieces-row">`;
    formulaPieces.forEach((p) => {
      const isPlaced = formulaSlots.some(s => s && s.id === p.id);
      html += `<div class="formula-piece${isPlaced ? ' placed' : ''}" draggable="${!isPlaced}" data-piece-id="${p.id}" data-piece-text="${p.text}">
        ${p.text}
      </div>`;
    });
    html += `</div>
      </div>`;

    // 3. Tombol Aksi
    html += `
      <div class="formula-actions">
        <button class="btn btn-sm btn-outline" id="btn-formula-reset">↺ Atur Ulang</button>
        <button class="btn btn-primary" id="btn-submit">Periksa Jawaban</button>
      </div>
    </div>`;

    return html;
  }

  function renderMCQOptions(options, order) {
    const labels = ['A', 'B', 'C', 'D'];
    const idxs = order && order.length === options.length ? order : options.map((_, i) => i);
    let html = '<div class="mcq-grid">';
    idxs.forEach((origIdx, pos) => {
      const opt = options[origIdx];
      html += `<button class="mcq-option" data-index="${origIdx}" data-value="${opt.value}">
        <span class="mcq-option-label">${labels[pos]}</span> ${opt.text}
      </button>`;
    });
    html += '</div>';
    return html;
  }

  function renderMCQType(ld) {
    return renderMCQOptions(ld.options, mcqOrder);
  }

  function renderPuzzleType(ld) {
    const cfg = ld.puzzleConfig;
    let html = '<div class="puzzle-area" id="puzzle-area">';

    // Triangle visual
    html += `<div class="challenge-visual" style="aspect-ratio:4/3;max-width:350px;margin:0 auto 12px">
      ${GameEngine.renderShapeSVG({ shape: 'rightTriangle', shapeParams: { a: cfg.triangle.a, b: cfg.triangle.b, c: cfg.triangle.c, unknown: '', labels: { a: String(cfg.triangle.a), b: String(cfg.triangle.b), c: String(cfg.triangle.c) } } })}
    </div>`;

    // Drop zones
    html += '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:12px">';
    cfg.dropzones.forEach(dz => {
      html += `<div class="puzzle-dropzone" id="dz-${dz.id}" data-correct="${dz.correctValue}" style="width:100px;min-height:70px;flex-direction:column;gap:4px">
        <small style="color:#777;font-size:11px">${dz.label}</small>
        <span style="font-weight:700;color:#1B6B4A" id="dz-label-${dz.id}">?²</span>
      </div>`;
    });
    html += '</div>';

    // Draggable squares
    html += '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap" id="draggables-container">';
    // Shuffle draggables
    const shuffled = [...cfg.draggables].sort(() => Math.random() - 0.5);
    shuffled.forEach(d => {
      html += `<div class="puzzle-draggable" draggable="true" id="drag-${d.id}" data-value="${d.value}" data-label="${d.areaLabel}">${d.areaLabel}</div>`;
    });
    html += '</div>';

    html += '</div>';
    return html;
  }

  /* --- Boss Challenge --- */
  function renderBossChallenge(area) {
    const ld = currentLevelData;
    const bq = ld.bossQuestions[bossIndex];
    if (!bq) return;

    let html = '';
    // Boss header
    const totalQ = ld.bossQuestions.length;
    html += `<div class="boss-header">
      <div class="boss-lives" id="boss-lives" aria-label="Sisa nyawa ${bossLives}">${renderLives()}</div>
      <div class="boss-progress-wrap">
        <div class="boss-progress-label">Soal ${bossIndex + 1}/${totalQ}</div>
        <div class="boss-progress">${renderBossDots()}</div>
      </div>
    </div>`;

    // Learning goal
    html += `<div class="challenge-header"><span class="challenge-goal">🎯 ${ld.learningGoal}</span></div>`;

    // Visual
    if (bq.shape && bq.shape !== 'none') {
      const svgContent = GameEngine.renderShapeSVG(bq);
      html += `<div class="challenge-visual">${svgContent}</div>`;
    }

    // Question
    html += `<div class="challenge-question">${ttsButtonHtml()}<div>${bq.question}</div></div>`;

    // Type
    if (bq.type === 'input') {
      html += `<div class="challenge-input-area">
        ${answerInputHtml(bq.unit)}
        <button class="btn btn-primary" id="btn-submit">Periksa Jawaban</button>
      </div>`;
    } else if (bq.type === 'mcq') {
      bossMcqOrder = shuffledIndices(bq.options.length);
      html += renderMCQOptions(bq.options, bossMcqOrder);
    }

    // Hint area
    html += `<div id="hint-area"></div>`;
    const bHints = bq.hints || [];
    html += `<div class="challenge-actions">
      <button class="btn btn-sm btn-hint" id="btn-hint">💡 Petunjuk ${bHints.length ? `(1/${bHints.length})` : ''}</button>
    </div>`;

    area.innerHTML = html;
    bindBossEvents(bq);
    bindTTS(area, bq.question);
    bindKeypad(area);
  }

  function renderLives() {
    let html = '';
    for (let i = 0; i < 3; i++) {
      html += `<span class="heart${i >= bossLives ? ' lost' : ''}">❤️</span>`;
    }
    return html;
  }

  function renderBossDots() {
    let html = '';
    for (let i = 0; i < 3; i++) {
      let cls = 'boss-dot';
      if (i < bossIndex) cls += ' done';
      else if (i === bossIndex) cls += ' current';
      html += `<span class="${cls}"></span>`;
    }
    return html;
  }

  /* --- Event Binding --- */
  function bindChallengeEvents(ld) {
    // Submit button
    const btnSubmit = $('btn-submit');
    if (btnSubmit) {
      btnSubmit.addEventListener('click', () => handleSubmit(ld));
    }

    // Enter key on input
    const input = $('input-answer');
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleSubmit(ld);
      });
      // Focus input
      setTimeout(() => input.focus(), 400);
    }

    // Slider
    const slider = $('slider-input');
    if (slider) {
      slider.addEventListener('input', () => {
        const val = parseFloat(slider.value);
        GameEngine.state.sliderValue = val;
        const display = $('slider-value');
        if (display) display.textContent = `${val} ${ld.sliderConfig.unit}`;
        // Update visual
        const visual = $('challenge-visual');
        if (visual) visual.innerHTML = GameEngine.renderShapeSVG(ld, val);
      });
    }

    // MCQ options
    document.querySelectorAll('.mcq-option').forEach(btn => {
      btn.addEventListener('click', () => handleMCQ(ld, btn));
    });

    // Puzzle drag & drop
    if (ld.type === 'puzzle') {
      bindPuzzleEvents(ld);
    }

    // Formula sort
    if (ld.type === 'formulaSort') {
      bindFormulaSortEvents(ld);
    }

    // Hint button (3-Tier Scaffolding Hints)
    const btnHint = $('btn-hint');
    if (btnHint) {
      btnHint.addEventListener('click', () => {
        const hints = ld.hints || [];
        if (challengeHintsUsed < hints.length) {
          GameAudio.hintSound();
          const hintArea = $('hint-area');
          const hintObj = hints[challengeHintsUsed];

          const tierLabel = typeof hintObj === 'object' && hintObj.tier ? hintObj.tier : `Tahap ${challengeHintsUsed + 1}`;
          const tierText = typeof hintObj === 'object' && hintObj.text ? hintObj.text : hintObj;
          const tierClass = typeof hintObj === 'object' && hintObj.tier ? `tier-${hintObj.tier.toLowerCase()}` : 'tier-konsep';

          hintArea.innerHTML = `
            <div class="hint-popup">
              <div style="display:flex;align-items:center;margin-bottom:6px">
                <span class="hint-tier-tag ${tierClass}">Tier ${challengeHintsUsed + 1}: ${tierLabel}</span>
                <span class="hint-penalty-badge" style="background:rgba(232,168,56,0.2);color:#B87700">Panduan Belajar</span>
              </div>
              <div class="hint-text" style="font-size:13px;line-height:1.5">${tierText}</div>
            </div>
          `;

          // Scaffolding visual highlight on shape
          const visualEl = $('challenge-visual');
          if (visualEl) {
            visualEl.style.boxShadow = '0 0 16px rgba(232, 168, 56, 0.7)';
            visualEl.style.borderColor = 'var(--c-secondary)';
            setTimeout(() => {
              if (visualEl) {
                visualEl.style.boxShadow = '';
                visualEl.style.borderColor = '';
              }
            }, 2500);
          }

          challengeHintsUsed++;
          updateLiveStars();

          // Update button state
          const nextTierNum = Math.min(challengeHintsUsed + 1, 3);
          if (challengeHintsUsed < hints.length) {
            const nextHint = hints[challengeHintsUsed];
            const nextTierName = nextHint && nextHint.tier ? ` (${nextHint.tier})` : '';
            btnHint.textContent = `💡 Bantuan Tier ${nextTierNum}/3${nextTierName}`;
          } else {
            btnHint.textContent = '💡 Semua Bantuan Terbuka';
            btnHint.disabled = true;
            btnHint.style.opacity = '0.6';
          }
        } else {
          const hintArea = $('hint-area');
          hintArea.innerHTML = `<div class="hint-popup"><div class="hint-label">💡 Bantuan Terbuka</div>Semua panduan bertahap telah dibuka. Silakan coba langkah kalkulasinya!</div>`;
        }
      });
    }
  }

  function bindBossEvents(bq) {
    const btnSubmit = $('btn-submit');
    if (btnSubmit) {
      btnSubmit.addEventListener('click', () => handleBossSubmit(bq));
    }
    const input = $('input-answer');
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleBossSubmit(bq);
      });
      setTimeout(() => input.focus(), 400);
    }
    // MCQ
    document.querySelectorAll('.mcq-option').forEach(btn => {
      btn.addEventListener('click', () => handleBossMCQ(bq, btn));
    });
    // Hint
    const btnHint = $('btn-hint');
    if (btnHint) {
      btnHint.addEventListener('click', () => {
        const hints = bq.hints || [];
        if (challengeHintsUsed < hints.length) {
          GameAudio.hintSound();
          const hintArea = $('hint-area');
          const hintObj = hints[challengeHintsUsed];
          const hintText = typeof hintObj === 'object' && hintObj.text ? hintObj.text : hintObj;
          const hintTier = typeof hintObj === 'object' && hintObj.tier ? hintObj.tier : `Tahap ${challengeHintsUsed + 1}`;
          hintArea.innerHTML = `<div class="hint-popup"><div class="hint-label">💡 Petunjuk: ${hintTier}</div>${hintText}</div>`;
          challengeHintsUsed++;
          if (challengeHintsUsed < hints.length) {
            btnHint.textContent = `💡 Petunjuk (${challengeHintsUsed + 1}/${hints.length})`;
          } else {
            btnHint.textContent = '💡 Semua Petunjuk Terbuka';
            btnHint.disabled = true;
            btnHint.style.opacity = '0.6';
          }
        }
      });
    }
  }

  /* --- Puzzle Drag & Drop --- */
  function bindPuzzleEvents(ld) {
    const draggables = document.querySelectorAll('.puzzle-draggable');
    const dropzones = document.querySelectorAll('.puzzle-dropzone');
    let draggedEl = null;

    // Touch & mouse drag
    draggables.forEach(el => {
      // Drag start
      el.addEventListener('dragstart', (e) => {
        draggedEl = el;
        el.style.opacity = '0.5';
        e.dataTransfer.setData('text/plain', el.dataset.value);
      });
      el.addEventListener('dragend', () => {
        el.style.opacity = '';
      });

      // Touch support
      let touchStartX, touchStartY, clone;
      el.addEventListener('touchstart', (e) => {
        draggedEl = el;
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        clone = el.cloneNode(true);
        clone.style.position = 'fixed';
        clone.style.pointerEvents = 'none';
        clone.style.zIndex = '999';
        clone.style.opacity = '0.8';
        clone.style.transform = 'scale(1.1)';
        document.body.appendChild(clone);
        updateClonePos(touch);
      }, { passive: true });
      el.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (clone) updateClonePos(e.touches[0]);
      }, { passive: false });
      el.addEventListener('touchend', (e) => {
        if (clone) {
          clone.remove();
          clone = null;
        }
        // Find drop target
        const touch = e.changedTouches[0];
        // Ketukan tanpa geser ditangani oleh mode "ketuk lalu pilih sisi"
        if (Math.hypot(touch.clientX - touchStartX, touch.clientY - touchStartY) < 12) { draggedEl = null; return; }
        const target = document.elementFromPoint(touch.clientX, touch.clientY);
        const dz = target ? target.closest('.puzzle-dropzone') : null;
        if (dz && draggedEl) {
          handlePuzzleDrop(ld, dz, draggedEl);
        }
        draggedEl = null;
      });

      function updateClonePos(touch) {
        if (!clone) return;
        clone.style.left = (touch.clientX - 30) + 'px';
        clone.style.top = (touch.clientY - 20) + 'px';
      }
    });

    // Alternatif ketuk: ketuk kotak luas, lalu ketuk sisi tujuan (lebih mudah di HP)
    let selectedEl = null;
    draggables.forEach(el => {
      el.addEventListener('click', () => {
        if (el.classList.contains('placed')) return;
        GameAudio.click();
        draggables.forEach(d => d.classList.remove('selected'));
        if (selectedEl === el) {
          selectedEl = null;
          dropzones.forEach(d => d.classList.remove('awaiting'));
          return;
        }
        selectedEl = el;
        el.classList.add('selected');
        dropzones.forEach(d => { if (!d.classList.contains('correct')) d.classList.add('awaiting'); });
      });
    });
    dropzones.forEach(dz => {
      dz.addEventListener('click', () => {
        if (!selectedEl) return;
        const el = selectedEl;
        selectedEl = null;
        el.classList.remove('selected');
        dropzones.forEach(d => d.classList.remove('awaiting'));
        handlePuzzleDrop(ld, dz, el);
      });
    });

    dropzones.forEach(dz => {
      dz.addEventListener('dragover', (e) => {
        e.preventDefault();
        dz.classList.add('active');
      });
      dz.addEventListener('dragleave', () => {
        dz.classList.remove('active');
      });
      dz.addEventListener('drop', (e) => {
        e.preventDefault();
        dz.classList.remove('active');
        if (draggedEl) handlePuzzleDrop(ld, dz, draggedEl);
      });
    });
  }

  function handlePuzzleDrop(ld, dropzone, dragEl) {
    if (dropzone.classList.contains('correct') || dragEl.classList.contains('placed') || overlayOpen()) return;
    const dragVal = parseInt(dragEl.dataset.value);
    const correctVal = parseInt(dropzone.dataset.correct);
    const dzId = dropzone.id.replace('dz-', '');

    if (dragVal === correctVal) {
      // Correct match
      GameAudio.correct();
      dropzone.classList.add('correct');
      Mastery.record(ld.topic, true);
      const label = $(`dz-label-${dzId}`);
      if (label) label.textContent = dragEl.dataset.label;
      dragEl.classList.add('placed');
      GameEngine.state.puzzleMatches[dzId] = dragVal;

      // Check if all matched
      const cfg = ld.puzzleConfig;
      const allDone = cfg.dropzones.every(dz => GameEngine.state.puzzleMatches[dz.id] === dz.correctValue);
      if (allDone) {
        const earnedStars = GameEngine.calcLevelStars(challengeAttempts, challengeHintsUsed);
        setTimeout(() => {
          const t = cfg.triangle;
          showFeedback(true, `🎉 Terbukti! a² + b² = c²\n${t.a * t.a} + ${t.b * t.b} = ${t.c * t.c} ✓`, () => {
            finishLevel(earnedStars);
          });
        }, 500);
      }
    } else {
      // Wrong match
      GameAudio.wrong();
      vibrate(80);
      challengeAttempts++;
      Mastery.record(ld.topic, false);
      updateLiveStars();
      revealSolutionButton();
      dropzone.style.animation = 'shake 0.4s';
      setTimeout(() => { dropzone.style.animation = ''; }, 400);
      showFeedback(false, ld.feedbackWrong ? ld.feedbackWrong() : 'Coba pasangkan ke sisi yang benar!');
    }
  }

  /* --- Formula Sort Events & Logic --- */
  function bindFormulaSortEvents(ld) {
    const btnReset = $('btn-formula-reset');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        GameAudio.click();
        formulaSlots = new Array(ld.formulaSortConfig.correctOrder.length).fill(null);
        updateFormulaSortUI(ld);
      });
    }

    attachFormulaItemListeners(ld);
  }

  function attachFormulaItemListeners(ld) {
    // Click piece -> fill first empty slot
    document.querySelectorAll('.formula-piece:not(.placed)').forEach(pieceEl => {
      pieceEl.addEventListener('click', () => {
        const pId = pieceEl.dataset.pieceId;
        const pText = pieceEl.dataset.pieceText;
        const emptyIdx = formulaSlots.findIndex(s => s === null);
        if (emptyIdx !== -1) {
          GameAudio.click();
          formulaSlots[emptyIdx] = { id: pId, text: pText };
          updateFormulaSortUI(ld);
        }
      });
    });

    // Click filled slot -> remove piece
    document.querySelectorAll('.formula-slot.filled').forEach(slotEl => {
      slotEl.addEventListener('click', () => {
        const slotIdx = parseInt(slotEl.dataset.slotIndex);
        if (formulaSlots[slotIdx]) {
          GameAudio.click();
          formulaSlots[slotIdx] = null;
          updateFormulaSortUI(ld);
        }
      });
    });

    // Desktop Drag & Drop
    let draggedPieceId = null;
    document.querySelectorAll('.formula-piece:not(.placed)').forEach(pieceEl => {
      pieceEl.addEventListener('dragstart', (e) => {
        draggedPieceId = pieceEl.dataset.pieceId;
        e.dataTransfer.setData('text/plain', pieceEl.dataset.pieceId);
      });
    });

    document.querySelectorAll('.formula-slot').forEach(slotEl => {
      slotEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        slotEl.classList.add('active');
      });
      slotEl.addEventListener('dragleave', () => {
        slotEl.classList.remove('active');
      });
      slotEl.addEventListener('drop', (e) => {
        e.preventDefault();
        slotEl.classList.remove('active');
        const pId = e.dataTransfer.getData('text/plain') || draggedPieceId;
        const piece = formulaPieces.find(p => p.id === pId);
        if (piece) {
          const slotIdx = parseInt(slotEl.dataset.slotIndex);
          const prevIdx = formulaSlots.findIndex(s => s && s.id === pId);
          if (prevIdx !== -1) formulaSlots[prevIdx] = null;

          formulaSlots[slotIdx] = { id: piece.id, text: piece.text };
          GameAudio.click();
          updateFormulaSortUI(ld);
        }
        draggedPieceId = null;
      });
    });

    // Touch Drag Support for Pieces
    document.querySelectorAll('.formula-piece:not(.placed)').forEach(pieceEl => {
      let clone = null;
      let startX = 0, startY = 0;
      pieceEl.addEventListener('touchstart', (e) => {
        const touch = e.touches[0];
        startX = touch.clientX; startY = touch.clientY;
        clone = pieceEl.cloneNode(true);
        clone.style.position = 'fixed';
        clone.style.pointerEvents = 'none';
        clone.style.zIndex = '999';
        clone.style.opacity = '0.85';
        clone.style.transform = 'scale(1.1)';
        clone.style.left = (touch.clientX - 25) + 'px';
        clone.style.top = (touch.clientY - 25) + 'px';
        document.body.appendChild(clone);
      }, { passive: true });

      pieceEl.addEventListener('touchmove', (e) => {
        if (!clone) return;
        e.preventDefault();
        const touch = e.touches[0];
        clone.style.left = (touch.clientX - 25) + 'px';
        clone.style.top = (touch.clientY - 25) + 'px';
      }, { passive: false });

      pieceEl.addEventListener('touchend', (e) => {
        if (clone) {
          clone.remove();
          clone = null;
        }
        const touch = e.changedTouches[0];
        if (Math.hypot(touch.clientX - startX, touch.clientY - startY) < 12) return; // ketukan biasa → ditangani 'click'
        e.preventDefault();
        const target = document.elementFromPoint(touch.clientX, touch.clientY);
        const slotEl = target ? target.closest('.formula-slot') : null;
        if (slotEl) {
          const pId = pieceEl.dataset.pieceId;
          const piece = formulaPieces.find(p => p.id === pId);
          if (piece) {
            const slotIdx = parseInt(slotEl.dataset.slotIndex);
            const prevIdx = formulaSlots.findIndex(s => s && s.id === pId);
            if (prevIdx !== -1) formulaSlots[prevIdx] = null;
            formulaSlots[slotIdx] = { id: piece.id, text: piece.text };
            GameAudio.click();
            updateFormulaSortUI(ld);
          }
        }
      });
    });
  }

  function updateFormulaSortUI(ld) {
    const slotsRow = $('formula-slots-row');
    const piecesRow = $('formula-pieces-row');
    if (!slotsRow || !piecesRow) return;

    const numSlots = ld.formulaSortConfig.correctOrder.length;
    let slotsHtml = '';
    for (let i = 0; i < numSlots; i++) {
      const placed = formulaSlots[i];
      if (placed) {
        slotsHtml += `<div class="formula-slot filled" data-slot-index="${i}" title="Ketuk untuk melepas">
          <span>${placed.text}</span>
        </div>`;
      } else {
        slotsHtml += `<div class="formula-slot" data-slot-index="${i}">
          <span class="slot-placeholder">${i + 1}</span>
        </div>`;
      }
    }
    slotsRow.innerHTML = slotsHtml;

    let piecesHtml = '';
    formulaPieces.forEach((p) => {
      const isPlaced = formulaSlots.some(s => s && s.id === p.id);
      piecesHtml += `<div class="formula-piece${isPlaced ? ' placed' : ''}" draggable="${!isPlaced}" data-piece-id="${p.id}" data-piece-text="${p.text}">
        ${p.text}
      </div>`;
    });
    piecesRow.innerHTML = piecesHtml;

    attachFormulaItemListeners(ld);
  }

  function handleFormulaSortSubmit(ld) {
    const hasEmpty = formulaSlots.some(s => s === null);
    if (hasEmpty) {
      showFeedback(false, 'Lengkapi semua kolom jawaban terlebih dahulu!');
      return;
    }

    const userFormula = formulaSlots.map(s => s.text).join('');
    const targetFormula = ld.formulaSortConfig.correctOrder.join('');

    let isCorrect = (userFormula === targetFormula);
    if (!isCorrect) {
      if (ld.id === '4-4') {
        isCorrect = (userFormula === 'L=π×r²' || userFormula === 'L=r²×π');
      } else if (ld.id === '5-4') {
        isCorrect = (userFormula === 'V=⅓×Lalas×t' || userFormula === 'V=⅓×t×Lalas' || userFormula === 'V=Lalas×t×⅓');
      }
    }

    if (isCorrect) {
      GameAudio.correct();
      const earnedStars = GameEngine.calcLevelStars(challengeAttempts, challengeHintsUsed);

      const slotsRow = $('formula-slots-row');
      if (slotsRow) slotsRow.classList.add('correct');

      Mastery.record(ld.topic, true);
      showFeedback(true, '🎉 Hebat! Rumus tersusun dengan benar!', () => {
        finishLevel(earnedStars);
      }, { solution: ld.solution });
    } else {
      GameAudio.wrong();
      challengeAttempts++;
      Mastery.record(ld.topic, false);
      updateLiveStars();
      revealSolutionButton();

      const slotsRow = $('formula-slots-row');
      if (slotsRow) {
        slotsRow.style.animation = 'shake 0.4s';
        setTimeout(() => { slotsRow.style.animation = ''; }, 400);
      }
      const fb = typeof ld.feedbackWrong === 'function' ? ld.feedbackWrong() : 'Susunan rumus belum tepat, coba periksa urutannya!';
      showFeedback(false, fb);
    }
  }

  /* --- Handle Submit (Input, Slider, FormulaSort) --- */
  function handleSubmit(ld) {
    if (GameEngine.isSubmitLocked() || overlayOpen()) return;
    GameEngine.lockSubmit();

    if (ld.type === 'formulaSort') {
      handleFormulaSortSubmit(ld);
      return;
    }

    let userVal;
    if (ld.type === 'slider') {
      userVal = GameEngine.state.sliderValue;
    } else {
      const input = $('input-answer');
      const result = GameEngine.validateInput(input.value);
      if (!result.valid) {
        showInlineError(input, result.error);
        return;
      }
      userVal = result.value;
    }

    // Check answer
    let isCorrect;
    if (ld.answerCheck) {
      isCorrect = ld.answerCheck(userVal);
    } else {
      isCorrect = GameEngine.checkAnswer(userVal, ld.answer, ld.tol);
    }
    Mastery.record(ld.topic, isCorrect);

    if (isCorrect) {
      GameAudio.correct();
      const earnedStars = GameEngine.calcLevelStars(challengeAttempts, challengeHintsUsed);

      const inputEl = $('input-answer') || $('slider-input');
      if (inputEl) inputEl.classList.add('success');

      showFeedback(true, '🎉 Jawaban Tepat! Analisis dan perhitunganmu sangat presisi!', () => {
        finishLevel(earnedStars);
      }, { solution: ld.solution });
    } else {
      GameAudio.wrong();
      vibrate(80);
      challengeAttempts++;
      updateLiveStars();
      revealSolutionButton();

      const inputEl = $('input-answer');
      if (inputEl) {
        inputEl.classList.add('error');
        // KOSONGKAN INPUT & SHAKE (Inquiry-Based: siswa harus menghitung ulang mandiri)
        inputEl.value = '';
        setTimeout(() => inputEl.classList.remove('error'), 600);
        setTimeout(() => inputEl.focus(), 250);
      }

      const visualEl = $('challenge-visual');
      if (visualEl) {
        visualEl.style.animation = 'shake 0.4s';
        setTimeout(() => { if (visualEl) visualEl.style.animation = ''; }, 450);
      }

      const fb = typeof ld.feedbackWrong === 'function' ? ld.feedbackWrong(userVal) : 'Jawaban belum tepat, silakan coba hitung kembali!';
      showFeedback(false, fb);
    }
  }

  /* --- Handle MCQ --- */
  function handleMCQ(ld, btn) {
    if (GameEngine.isSubmitLocked() || overlayOpen()) return;
    GameEngine.lockSubmit();

    const idx = parseInt(btn.dataset.index);
    const isCorrect = idx === ld.correctIndex;
    Mastery.record(ld.topic, isCorrect);

    // Disable all options
    document.querySelectorAll('.mcq-option').forEach(b => b.disabled = true);

    if (isCorrect) {
      GameAudio.correct();
      btn.classList.add('correct');
      const earnedStars = GameEngine.calcLevelStars(challengeAttempts, challengeHintsUsed);

      setTimeout(() => {
        showFeedback(true, '🎉 Pilihan Tepat! Pemahaman konsepmu sangat baik!', () => finishLevel(earnedStars), { solution: ld.solution });
      }, 400);
    } else {
      GameAudio.wrong();
      btn.classList.add('wrong');
      challengeAttempts++;
      updateLiveStars();
      revealSolutionButton();

      const fb = ld.feedbackByOption ? ld.feedbackByOption[idx] : 'Jawaban kurang tepat, coba lagi!';
      setTimeout(() => {
        showFeedback(false, fb || 'Jawaban kurang tepat, coba periksa kembali sifat bangunnya!', () => {
          // Re-enable and reset options
          document.querySelectorAll('.mcq-option').forEach(b => {
            b.disabled = false;
            b.classList.remove('wrong', 'selected');
          });
        });
      }, 500);
    }
  }

  /* --- Boss Submit --- */
  function handleBossSubmit(bq) {
    if (GameEngine.isSubmitLocked() || overlayOpen()) return;
    GameEngine.lockSubmit();

    const input = $('input-answer');
    const result = GameEngine.validateInput(input.value);
    if (!result.valid) {
      showInlineError(input, result.error);
      return;
    }
    const userVal = result.value;
    const isCorrect = GameEngine.checkAnswer(userVal, bq.answer, bq.tol);
    Mastery.record(bq.topic, isCorrect, 'boss');

    if (isCorrect) {
      GameAudio.correct();
      bossCorrect++;
      input.classList.add('success');
      showFeedback(true, '✅ Benar!', () => nextBossQuestion(), { solution: bq.solution });
    } else {
      GameAudio.loseLife();
      bossLives--;
      challengeAttempts++;

      // Update hearts immediately
      const livesEl = $('boss-lives');
      if (livesEl) livesEl.innerHTML = renderLives();

      input.classList.add('error');
      // Kosongkan input dan shake (Inquiry-based feedback)
      input.value = '';
      setTimeout(() => input.classList.remove('error'), 500);
      setTimeout(() => input.focus(), 250);

      livesLostInBoss++;
      vibrate([60, 40, 60]);
      if (bossLives <= 0) {
        showBossGameOver('', bq);
      } else {
        const fb = typeof bq.feedbackWrong === 'function' ? bq.feedbackWrong(userVal) : 'Jawaban belum tepat!';
        showFeedback(false, fb + `\n\n❤️ Sisa nyawa: ${bossLives}`);
      }
    }
  }

  function handleBossMCQ(bq, btn) {
    if (GameEngine.isSubmitLocked() || overlayOpen()) return;
    GameEngine.lockSubmit();

    const idx = parseInt(btn.dataset.index);
    const isCorrect = idx === bq.correctIndex;
    Mastery.record(bq.topic, isCorrect, 'boss');

    document.querySelectorAll('.mcq-option').forEach(b => b.disabled = true);

    if (isCorrect) {
      GameAudio.correct();
      bossCorrect++;
      btn.classList.add('correct');
      setTimeout(() => showFeedback(true, '✅ Benar!', () => nextBossQuestion(), { solution: bq.solution }), 400);
    } else {
      GameAudio.loseLife();
      bossLives--;
      livesLostInBoss++;
      challengeAttempts++;
      vibrate([60, 40, 60]);
      btn.classList.add('wrong');

      // Update hearts immediately
      const livesEl = $('boss-lives');
      if (livesEl) livesEl.innerHTML = renderLives();

      if (bossLives <= 0) {
        const fb = bq.feedbackByOption ? bq.feedbackByOption[idx] : '';
        setTimeout(() => showBossGameOver(fb, bq), 500);
      } else {
        const fb = bq.feedbackByOption ? bq.feedbackByOption[idx] : 'Coba lagi!';
        setTimeout(() => showFeedback(false, (fb || 'Jawaban kurang tepat!') + `\n\n❤️ Sisa nyawa: ${bossLives}`, () => {
          document.querySelectorAll('.mcq-option').forEach(b => { b.disabled = false; b.classList.remove('wrong'); });
        }), 500);
      }
    }
  }

  function nextBossQuestion() {
    bossIndex++;
    bossHintsTotal += challengeHintsUsed;
    challengeHintsUsed = 0;
    if (bossIndex >= currentLevelData.bossQuestions.length || bossLives <= 0) {
      finishBoss();
    } else {
      renderBossChallenge($('challenge-area'));
    }
  }

  function finishBoss() {
    if (bossLives <= 0) {
      showBossGameOver();
      return;
    }
    const earnedStars = GameEngine.calcBossStars(bossCorrect, bossLives);
    finishLevel(earnedStars);
  }

  function showBossGameOver(extra = '', bq = null) {
    GameAudio.wrong();
    const msg = (extra ? extra + '\n\n' : '') +
      `💔 Nyawa habis setelah menjawab benar ${bossCorrect} dari ${currentLevelData.bossQuestions.length} soal.\n` +
      'Jangan berkecil hati! Pelajari kembali rumus dan strateginya, lalu coba lagi.';
    showFeedback(false, msg, () => startChallenge(), { title: 'Boss Belum Takluk 💪', button: '🔄 Coba Lagi Boss (soal baru)', solution: bq && bq.solution, solutionOpen: true });
  }

  /* --- Finish Level with Post-Level Reflection (Deep Learning) --- */
  function finishLevel(earnedStars = 3) {
    const ld = currentLevelData;
    if (ld && ld.reflectionCard) {
      showReflectionModal(ld, () => {
        finalizeLevelComplete(earnedStars);
      });
    } else {
      finalizeLevelComplete(earnedStars);
    }
  }

  function finalizeLevelComplete(earnedStars = 3) {
    const prevBest = GameEngine.progress()[selectedWorld][selectedLevel].stars || 0;
    const wasCompleted = GameEngine.progress()[selectedWorld][selectedLevel].completed;
    const rankBefore = getRank(GameEngine.getTotalStars()).idx;
    const result = GameEngine.completeLevel(selectedWorld, selectedLevel, earnedStars, challengeAttempts);
    const isBoss = currentLevelData && currentLevelData.type === 'boss';
    const hints = isBoss ? bossHintsTotal + challengeHintsUsed : challengeHintsUsed;
    result.prevBest = prevBest;
    result.firstClear = !wasCompleted;
    result.attempts = challengeAttempts;
    result.hints = hints;
    result.isBoss = isBoss;
    result.livesLeft = bossLives;
    const rankAfter = getRank(GameEngine.getTotalStars());
    result.rankUp = rankAfter.idx > rankBefore ? rankAfter : null;
    Achievements.onLevelComplete({ attempts: challengeAttempts, hints, isBoss, livesLost: livesLostInBoss });
    GameAudio.levelComplete();
    vibrate([40, 60, 40]);
    GameEngine.startConfetti();
    setTimeout(() => GameEngine.stopConfetti(), 3000);
    showScreen('result', result);
  }

  /* --- Post-Level Reflection Modal (Metacognition & Arsitektur Bangunan) --- */
  function showReflectionModal(ld, onDone) {
    const rc = ld.reflectionCard;
    if (!rc) {
      if (onDone) onDone();
      return;
    }

    const existing = document.querySelector('.reflection-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.className = 'reflection-overlay';

    let choicesHtml = '';
    if (rc.options && rc.options.length) {
      choicesHtml = `
        <div class="reflection-choices" id="reflection-choices">
          ${shuffledIndices(rc.options.length).map((origIdx, pos) => `
            <button class="reflection-opt-btn" data-index="${origIdx}">
              <span style="font-weight:700;margin-right:6px">${String.fromCharCode(65 + pos)}.</span> ${rc.options[origIdx].text}
            </button>
          `).join('')}
        </div>
      `;
    }

    overlay.innerHTML = `
      <div class="reflection-modal">
        <div class="reflection-top">
          <div class="reflection-top-icon">🪞</div>
          <div>
            <div class="reflection-title">Jurnal Refleksi Arsitek</div>
            <div class="reflection-subtitle">Makna Konsep dalam Arsitektur Bangunan</div>
          </div>
        </div>

        <div class="reflection-question-box">
          <div class="reflection-question-label">Pertanyaan Reflektif:</div>
          <div class="reflection-question-text">${rc.question}</div>
        </div>

        ${choicesHtml}

        <div class="reflection-conclusion-card ${rc.options && rc.options.length ? '' : 'show'}" id="reflection-conclusion">
          <div class="reflection-conclusion-header">
            <span>🏛️</span> Nilai Arsitektur & Makna Matematis:
          </div>
          <div class="reflection-conclusion-text">${rc.conclusion}</div>
        </div>

        <button class="btn btn-primary btn-reflection-done ${rc.options && rc.options.length ? 'hidden' : ''}" id="btn-reflection-done">
          Lihat Blueprint & Skor Akhir 🏆
        </button>
      </div>
    `;

    document.body.appendChild(overlay);

    const doneBtn = $('btn-reflection-done');
    const conclusionCard = $('reflection-conclusion');

    if (rc.options && rc.options.length) {
      const optBtns = overlay.querySelectorAll('.reflection-opt-btn');
      optBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.index);
          const opt = rc.options[idx];

          if (opt.correct) {
            GameAudio.correct();
            btn.classList.add('correct');
            optBtns.forEach(b => b.disabled = true);
            conclusionCard.classList.add('show');
            doneBtn.classList.remove('hidden');
          } else {
            GameAudio.wrong();
            btn.classList.add('wrong');
            setTimeout(() => btn.classList.remove('wrong'), 700);
          }
        });
      });
    }

    doneBtn.addEventListener('click', () => {
      GameAudio.click();
      overlay.remove();
      if (onDone) onDone();
    });
  }

  /* --- Inline Error --- */
  function showInlineError(inputEl, msg) {
    inputEl.classList.add('error');
    setTimeout(() => inputEl.classList.remove('error'), 600);
    // Show error msg briefly
    const hintArea = $('hint-area');
    if (hintArea) {
      hintArea.innerHTML = `<div class="hint-popup" style="border-color:#E74C3C;background:linear-gradient(135deg,#FFF0F0,#FFE0E0)"><div class="hint-label" style="color:#E74C3C">⚠️ ${msg}</div></div>`;
      setTimeout(() => { if (hintArea.firstChild) hintArea.innerHTML = ''; }, 2500);
    }
  }

  /** Tombol "Lihat Pembahasan" muncul setelah 3 kali salah */
  function revealSolutionButton() {
    const b = $('btn-show-solution');
    if (b && challengeAttempts >= 3) b.classList.remove('hidden');
  }
  /** Tampilkan pembahasan lengkap (bintang misi ini maksimal 1) */
  function showSolutionModal(ld) {
    challengeHintsUsed = Math.max(challengeHintsUsed, 3);
    updateLiveStars();
    showFeedback(false, 'Pelajari langkah-langkah berikut, lalu kerjakan sendiri. Kamu tetap bisa menyelesaikan misi ini (maks. ⭐).', null, {
      title: '📖 Pembahasan', button: 'Saya Mengerti, Coba Lagi', solution: ld.solution, solutionOpen: true
    });
  }

  /* --- Feedback Overlay --- */
  function showFeedback(success, message, onClose, opts = {}) {
    // Remove existing
    const existing = document.querySelector('.feedback-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.className = 'feedback-overlay';

    const mascotExpr = success ? 'happy' : 'sad';
    const lines = message.split('\n').filter(l => l.trim());

    overlay.innerHTML = `
      <div class="feedback-card ${success ? 'success' : 'error'}">
        <div style="width:80px;height:100px;margin:0 auto 8px">${GameEngine.getMascotSVG(mascotExpr, 80)}</div>
        <div class="feedback-title">${opts.title || (success ? 'Benar! 🎉' : 'Belum Tepat 🤔')}</div>
        <div class="feedback-text">${lines.map(l => `<p style="margin-bottom:6px">${l}</p>`).join('')}</div>
        ${renderSolutionHtml(opts.solution, opts.solutionOpen)}
        <button class="btn ${success ? 'btn-primary' : 'btn-accent'}" id="btn-feedback-close">${opts.button || (success ? 'Lanjut →' : 'Coba Lagi')}</button>
      </div>
    `;

    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    document.body.appendChild(overlay);

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      GameAudio.click();
      overlay.remove();
      document.removeEventListener('keydown', onKey);
      if (onClose) onClose();
    };
    const onKey = (e) => {
      if (!document.body.contains(overlay)) { document.removeEventListener('keydown', onKey); return; }
      if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); close(); }
    };
    // Tunda sedikit agar tombol Enter yang dipakai untuk submit tidak langsung menutup pop-up
    setTimeout(() => document.addEventListener('keydown', onKey), 250);

    const closeBtn = $('btn-feedback-close');
    closeBtn.addEventListener('click', close);
    setTimeout(() => { try { closeBtn.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }, 260);

    // Close on overlay click (outside card)
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }

  /* --- Result Screen --- */
  function renderResult(opts = {}) {
    const stars = opts.stars || 1;

    const starsContainer = $('result-stars');
    if (starsContainer) {
      starsContainer.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const span = document.createElement('span');
        span.className = `star-result${i < stars ? '' : ' empty'}`;
        span.style.animationDelay = `${0.15 + i * 0.3}s`;
        span.textContent = i < stars ? '★' : '☆';
        starsContainer.appendChild(span);
        // Trigger star sound
        if (i < stars) {
          setTimeout(() => GameAudio.star(), 200 + i * 300);
        }
      }
    }

    const badgeTierEl = $('result-badge-tier');
    if (badgeTierEl) {
      if (stars === 3) {
        badgeTierEl.textContent = '⭐⭐⭐ Arsitek Sempurna';
      } else if (stars === 2) {
        badgeTierEl.textContent = '⭐⭐☆ Arsitek Hebat';
      } else {
        badgeTierEl.textContent = '⭐☆☆ Arsitek Berbakat';
      }
    }

    const messages = [
      'Coba lagi, kamu pasti bisa!',
      'Kerja bagus! Terus asah pemahaman geometrimu! ⭐',
      'Hebat! Struktur bangunan berdiri kokoh dan presisi! ⭐⭐',
      'Luar biasa sempurna! Kamu Master Arsitek Bangunan! ⭐⭐⭐'
    ];
    const msgEl = $('result-message');
    if (msgEl) msgEl.textContent = messages[stars] || messages[1];

    const mascot = $('result-mascot');
    if (mascot) mascot.innerHTML = GameEngine.getMascotSVG(stars === 3 ? 'excited' : (stars >= 2 ? 'happy' : 'normal'), 80);

    // Ringkasan performa
    const detailEl = $('result-details');
    if (detailEl) {
      const ld = currentLevelData || {};
      const chips = [];
      chips.push(`<span class="result-chip">📍 ${ld.title || ''}</span>`);
      if (opts.isBoss) {
        chips.push(`<span class="result-chip">❤️ Sisa nyawa ${opts.livesLeft}/3</span>`);
      } else if (opts.attempts !== undefined) {
        chips.push(`<span class="result-chip">${opts.attempts === 0 ? '🎯 Benar di percobaan pertama' : `🔁 ${opts.attempts} kali salah`}</span>`);
      }
      if (opts.hints !== undefined) {
        chips.push(`<span class="result-chip">${opts.hints === 0 ? '🦉 Tanpa bantuan' : `💡 ${opts.hints} bantuan dipakai`}</span>`);
      }
      let extra = '';
      if (opts.prevBest && stars > opts.prevBest) {
        extra = `<div class="result-improve">📈 Rekor baru! Naik dari ${opts.prevBest} ke ${stars} bintang</div>`;
      } else if (opts.prevBest && stars <= opts.prevBest && !opts.firstClear) {
        extra = `<div class="result-improve muted">Bintang terbaikmu di misi ini: ${opts.prevBest} ⭐</div>`;
      }
      if (stars < 3) {
        extra += `<div class="result-tip">Tip: jawab benar di percobaan pertama dan pakai maksimal 1 bantuan untuk meraih ⭐⭐⭐</div>`;
      }
      detailEl.innerHTML = `<div class="result-chips">${chips.join('')}</div>${extra}`;
    }
    if (opts.rankUp) {
      setTimeout(() => showToast(`<span class="toast-icon">${opts.rankUp.icon}</span><div><b>Naik Peringkat!</b><br>Kamu kini ${opts.rankUp.title}</div>`, 'rank', 3600), 900);
    }

    // Update header score display
    if (headerScore) headerScore.textContent = `⭐ ${GameEngine.getTotalStars()}/75`;

    // Check if all levels done
    const allDone = GameEngine.progress().every(w => w.every(l => l.completed));
    const nextBtn = $('btn-next-level');
    const retryBtn = $('btn-retry');
    const victoryMsg = $('victory-message');

    if (allDone) {
      if (nextBtn) nextBtn.classList.add('hidden');
      if (victoryMsg) {
        victoryMsg.classList.remove('hidden');
        victoryMsg.textContent = '🏆 Selamat! Kamu telah menyelesaikan semua level! Seluruh kompleks bangunan megah selesai dibangun!';
      }
    } else {
      if (nextBtn) nextBtn.classList.remove('hidden');
      if (victoryMsg) victoryMsg.classList.add('hidden');
    }
  }

  /* --- Formula Reference --- */
  function renderFormula() {
    const container = $('formula-list');
    container.innerHTML = '';

    GAME_DATA.formulas.forEach((f, i) => {
      const section = document.createElement('div');
      section.className = 'formula-section';
      let bodyHtml = '<div class="formula-content">';
      f.items.forEach(item => {
        bodyHtml += `<div class="formula-eq">${item.label}: ${item.formula}</div>`;
      });
      bodyHtml += `<p class="text-muted text-sm mt-sm">Keterangan: ${f.note}</p>`;
      if (f.why) bodyHtml += `<div class="formula-why"><b>💡 Mengapa begitu?</b> ${f.why}</div>`;

      // Simple SVG illustration
      bodyHtml += renderFormulaIllustration(f.title);
      if (f.example) {
        bodyHtml += `<div class="formula-example"><div class="fe-label">✏️ Contoh Soal</div><div>${f.example.q}</div>
          ${renderSolutionHtml(f.example.steps)}</div>`;
      }
      bodyHtml += `<div class="formula-links">
        ${f.topic ? `<button class="btn-mini" data-ftopic="${f.topic}">🎯 Latihan topik ini</button>` : ''}
        ${f.lab ? `<button class="btn-mini" data-flab="${f.lab}">🔬 Coba di Lab</button>` : ''}
      </div>`;
      bodyHtml += '</div>';

      section.innerHTML = `
        <div class="formula-header" data-index="${i}">${f.title} <span class="arrow">▼</span></div>
        <div class="formula-body">${bodyHtml}</div>
      `;
      container.appendChild(section);

      const ft = section.querySelector('[data-ftopic]');
      if (ft) ft.addEventListener('click', () => { GameAudio.click(); startQuiz('practice', [f.topic], QB.topicInfo(f.topic).title); });
      const fl = section.querySelector('[data-flab]');
      if (fl) fl.addEventListener('click', () => {
        GameAudio.click();
        showScreen('lab');
        const tab = $({ pythagoras: 'tab-lab-pythagoras', shapes: 'tab-lab-shapes', '3d': 'tab-lab-3d' }[f.lab]);
        if (tab) tab.click();
      });

      // Toggle accordion
      section.querySelector('.formula-header').addEventListener('click', () => {
        GameAudio.click();
        section.classList.toggle('open');
      });
    });
  }

  function renderFormulaIllustration(title) {
    let svg = '';
    switch (title) {
      case 'Persegi':
        svg = `<svg viewBox="0 0 120 120" class="formula-svg" xmlns="http://www.w3.org/2000/svg">
          <rect x="20" y="20" width="80" height="80" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2"/>
          <text x="60" y="115" text-anchor="middle" font-size="12" fill="#1B6B4A" font-weight="700">s</text>
        </svg>`;
        break;
      case 'Persegi Panjang':
        svg = `<svg viewBox="0 0 140 100" class="formula-svg" xmlns="http://www.w3.org/2000/svg">
          <rect x="10" y="15" width="120" height="60" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2"/>
          <text x="70" y="90" text-anchor="middle" font-size="12" fill="#1B6B4A" font-weight="700">p</text>
          <text x="137" y="48" text-anchor="end" font-size="12" fill="#1B6B4A" font-weight="700">l</text>
        </svg>`;
        break;
      case 'Segitiga':
        svg = `<svg viewBox="0 0 120 110" class="formula-svg" xmlns="http://www.w3.org/2000/svg">
          <polygon points="10,90 110,90 60,15" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2"/>
          <line x1="60" y1="15" x2="60" y2="90" stroke="#D94F3B" stroke-width="1.5" stroke-dasharray="4"/>
          <text x="60" y="105" text-anchor="middle" font-size="11" fill="#1B6B4A" font-weight="700">a</text>
          <text x="68" y="55" font-size="11" fill="#D94F3B" font-weight="700">t</text>
        </svg>`;
        break;
      case 'Teorema Pythagoras':
        svg = `<svg viewBox="0 0 140 120" class="formula-svg" xmlns="http://www.w3.org/2000/svg">
          <polygon points="20,100 120,100 20,25" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2"/>
          <rect x="20" y="85" width="15" height="15" fill="none" stroke="#1B6B4A" stroke-width="1"/>
          <text x="10" y="65" font-size="12" fill="#1B6B4A" font-weight="700">a</text>
          <text x="70" y="115" text-anchor="middle" font-size="12" fill="#1B6B4A" font-weight="700">b</text>
          <text x="78" y="58" font-size="12" fill="#D94F3B" font-weight="700">c</text>
        </svg>`;
        break;
      default:
        svg = '';
    }
    return svg;
  }

  /* --- About Screen --- */
  function renderAbout() {
    const aboutMascotEl = $('about-mascot');
    if (aboutMascotEl) aboutMascotEl.innerHTML = GameEngine.getMascotSVG('happy', 85);
    renderProfiles();
    const st = $('set-structured'), lt = $('set-largetext');
    if (st) st.checked = !!Profile.getSetting('structured');
    if (lt) lt.checked = !!Profile.getSetting('largeText');
  }

  /* --- Profil siswa --- */
  function renderProfiles() {
    const box = $('profile-list');
    if (!box) return;
    const act = Profile.active().id;
    box.innerHTML = Profile.list().map(p => `
      <div class="profile-row${p.id === act ? ' active' : ''}">
        <span class="profile-avatar">${(p.name[0] || '?').toUpperCase()}</span>
        <span class="profile-name">${p.name.replace(/</g, '&lt;')}${p.id === act ? ' <small>(aktif)</small>' : ''}</span>
        ${p.id === act ? '' : `<button class="btn-mini" data-pact="use" data-pid="${p.id}">Pakai</button>`}
        <button class="btn-mini" data-pact="rename" data-pid="${p.id}" aria-label="Ganti nama">✏️</button>
        ${p.id === 'default' ? '' : `<button class="btn-mini" data-pact="del" data-pid="${p.id}" aria-label="Hapus profil">🗑️</button>`}
      </div>`).join('');
  }
  function askName(title, initial, onOk) {
    closeAllOverlays();
    const overlay = document.createElement('div');
    overlay.className = 'feedback-overlay confirm-overlay';
    overlay.innerHTML = `<div class="feedback-card success">
        <div class="feedback-title">${title}</div>
        <input type="text" class="input-answer name-input" id="name-input" maxlength="24" value="${(initial || '').replace(/"/g, '&quot;')}" placeholder="Nama siswa">
        <div class="confirm-actions" style="margin-top:14px">
          <button class="btn btn-outline" data-act="cancel">Batal</button>
          <button class="btn btn-primary" data-act="ok">Simpan</button>
        </div></div>`;
    document.body.appendChild(overlay);
    const inp = $('name-input');
    setTimeout(() => inp.focus(), 50);
    const done = (ok) => {
      const v = inp.value.trim();
      overlay.remove();
      if (ok && v) onOk(v);
    };
    overlay.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (e.target === overlay || (a && a.dataset.act === 'cancel')) done(false);
      else if (a && a.dataset.act === 'ok') done(true);
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); });
  }
  function bindSettings() {
    const box = $('profile-list');
    if (box) box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pact]');
      if (!b) return;
      GameAudio.click();
      const id = b.dataset.pid;
      const prof = Profile.list().find(p => p.id === id);
      if (b.dataset.pact === 'use') {
        Profile.switchTo(id);
        location.reload();
      } else if (b.dataset.pact === 'rename') {
        askName('Ganti Nama Profil', prof.name, (v) => { Profile.rename(id, v); renderProfiles(); });
      } else if (b.dataset.pact === 'del') {
        showConfirm('Hapus Profil?', `Profil "${prof.name}" beserta progres, lencana, dan rapornya akan dihapus permanen.`, 'Ya, Hapus', () => {
          const wasActive = Profile.active().id === id;
          Profile.remove(id);
          if (wasActive) location.reload(); else renderProfiles();
        });
      }
    });
    const add = $('btn-add-profile');
    if (add) add.addEventListener('click', () => {
      GameAudio.click();
      askName('Profil Siswa Baru', '', (v) => {
        const id = Profile.add(v);
        Profile.switchTo(id);
        location.reload();
      });
    });
    const st = $('set-structured');
    if (st) st.addEventListener('change', () => {
      Profile.setSetting('structured', st.checked);
      showToast(`<span class="toast-icon">${st.checked ? '🔒' : '🔓'}</span><div>${st.checked ? 'Mode Bertahap aktif: misi terbuka berurutan.' : 'Semua misi kini terbuka.'}</div>`);
    });
    const lt = $('set-largetext');
    if (lt) lt.addEventListener('change', () => {
      Profile.setSetting('largeText', lt.checked);
      document.body.classList.toggle('large-text', lt.checked);
    });
  }

  /* --- Dialog Konfirmasi (pengganti window.confirm) --- */
  function showConfirm(title, message, confirmLabel, onConfirm) {
    closeAllOverlays();
    const overlay = document.createElement('div');
    overlay.className = 'feedback-overlay confirm-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="feedback-card error">
        <div class="feedback-icon">⚠️</div>
        <div class="feedback-title">${title}</div>
        <div class="feedback-text"><p>${message}</p></div>
        <div class="confirm-actions">
          <button class="btn btn-outline" data-act="cancel">Batal</button>
          <button class="btn btn-accent" data-act="ok">${confirmLabel}</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (e.target === overlay || (act && act.dataset.act === 'cancel')) {
        GameAudio.click();
        overlay.remove();
      } else if (act && act.dataset.act === 'ok') {
        GameAudio.click();
        overlay.remove();
        onConfirm();
      }
    });
  }

  function resetAllProgress() {
    showConfirm('Hapus Progres Profil Ini?', `Bintang, misi, lencana, rekor Ujian Kilat, dan rapor milik "${Profile.active().name}" akan dihapus. Tindakan ini tidak bisa dibatalkan.`, 'Ya, Hapus', () => {
      GameEngine.initProgress();
      GameEngine.saveGame();
      Achievements.reset();
      try { localStorage.removeItem(Profile.key('arsitekCilik_speed_record_v2')); } catch (e) { /* abaikan */ }
      Mastery.reset();
      if (headerScore) headerScore.textContent = `⭐ 0/75`;
      showToast('<span class="toast-icon">🧹</span><div>Progres berhasil direset. Selamat memulai lagi!</div>', 'info');
      showScreen('menu');
    });
  }

  /* ========================================================
     STUDIO LABORATORIUM GEOMETRI (INTERACTIVE SANDBOX)
     ======================================================== */
  let labSideA = 3;
  let labSideB = 4;
  let activeLabTab = 'pythagoras';
  let activeLabShape = 'square';
  const labShapeParams = {
    square: { side: 6 },
    rectangle: { width: 8, height: 5 },
    triangle: { base: 8, height: 6 },
    trapezoid: { top: 4, bottom: 8, height: 5 },
    circle: { radius: 4 }
  };
  let activeLabShape3D = 'cube';
  const labShape3DParams = {
    cube: { side: 6 },
    cuboid: { length: 8, width: 5, height: 6 },
    prism: { base: 6, height: 8, length: 8 },
    pyramid: { side: 8, height: 7 },
    cylinder: { radius: 4, height: 8 }
  };
  let labInitialized = false;

  function updatePythagorasLab() {
    const a = labSideA;
    const b = labSideB;
    const c = Math.sqrt(a * a + b * b);
    const isTriple = Number.isInteger(c);
    const cDisplay = isTriple ? c : c.toFixed(2);
    const sqA = a * a;
    const sqB = b * b;
    const sqC = a * a + b * b;

    const lblA = $('lbl-side-a'); if (lblA) lblA.textContent = a;
    const lblSqA = $('lbl-sq-a'); if (lblSqA) lblSqA.textContent = sqA;
    const lblB = $('lbl-side-b'); if (lblB) lblB.textContent = b;
    const lblSqB = $('lbl-sq-b'); if (lblSqB) lblSqB.textContent = sqB;

    const sliderA = $('slider-side-a'); if (sliderA) sliderA.value = a;
    const sliderB = $('slider-side-b'); if (sliderB) sliderB.value = b;

    const lblCalcAb = $('lbl-calc-ab');
    if (lblCalcAb) lblCalcAb.textContent = `${a}² + ${b}² = ${sqA} + ${sqB} = ${sqC}`;
    const lblCalcSum = $('lbl-calc-sum');
    if (lblCalcSum) lblCalcSum.textContent = sqC;
    const lblSideC = $('lbl-side-c');
    if (lblSideC) lblSideC.textContent = cDisplay;
    const lblSqC = $('lbl-sq-c');
    if (lblSqC) lblSqC.textContent = sqC;

    const svgWrap = $('lab-pythagoras-svg');
    if (svgWrap) {
      svgWrap.innerHTML = GameEngine.renderPythagorasProofSVG(a, b);
    }

    const badge = $('lab-triple-badge');
    const badgeText = $('lab-triple-text');
    if (isTriple) Achievements.onTripleFound(`${Math.min(a, b)}-${Math.max(a, b)}-${c}`);
    if (badge && badgeText) {
      if (isTriple) {
        badge.classList.remove('hidden');
        badgeText.textContent = `${a} - ${b} - ${c}`;
      } else {
        badge.classList.add('hidden');
      }
    }
  }

  function updateShapeLab() {
    const p = labShapeParams[activeLabShape];
    const svgWrap = $('lab-shape-svg');
    if (svgWrap) {
      svgWrap.innerHTML = GameEngine.renderShapeLabSVG(activeLabShape, p);
    }

    const calcBox = $('lab-shape-calc');
    if (!calcBox) return;

    if (activeLabShape === 'square') {
      const s = p.side;
      calcBox.innerHTML = `
        <div class="formula-row">Persegi (sisi s = ${s} cm)</div>
        <div class="calc-row">Luas = s × s = ${s} × ${s} = <strong>${s * s} cm²</strong></div>
        <div class="calc-row">Keliling = 4 × s = 4 × ${s} = <strong>${4 * s} cm</strong></div>
      `;
    } else if (activeLabShape === 'rectangle') {
      const w = p.width, h = p.height;
      calcBox.innerHTML = `
        <div class="formula-row">Persegi Panjang (p = ${w} cm, l = ${h} cm)</div>
        <div class="calc-row">Luas = p × l = ${w} × ${h} = <strong>${w * h} cm²</strong></div>
        <div class="calc-row">Keliling = 2 × (p + l) = 2 × (${w} + ${h}) = <strong>${2 * (w + h)} cm</strong></div>
      `;
    } else if (activeLabShape === 'triangle') {
      const b = p.base, h = p.height;
      calcBox.innerHTML = `
        <div class="formula-row">Segitiga (alas a = ${b} cm, tinggi t = ${h} cm)</div>
        <div class="calc-row">Luas = ½ × a × t = ½ × ${b} × ${h} = <strong>${(b * h) / 2} cm²</strong></div>
      `;
    } else if (activeLabShape === 'trapezoid') {
      const a = p.top, b = p.bottom, t = p.height;
      const area = ((a + b) * t) / 2;
      calcBox.innerHTML = `
        <div class="formula-row">Trapesium (sisi atas a = ${a} cm, sisi bawah b = ${b} cm, tinggi t = ${t} cm)</div>
        <div class="calc-row">Luas = ½ × (a + b) × t = ½ × (${a} + ${b}) × ${t} = <strong>${area} cm²</strong></div>
      `;
    } else if (activeLabShape === 'circle') {
      const r = p.radius;
      const area = (Math.PI * r * r).toFixed(1);
      const kel = (2 * Math.PI * r).toFixed(1);
      calcBox.innerHTML = `
        <div class="formula-row">Lingkaran (jari-jari r = ${r} cm, diameter d = ${2 * r} cm)</div>
        <div class="calc-row">Luas = π × r² ≈ 3.14 × ${r}² ≈ <strong>${area} cm²</strong></div>
        <div class="calc-row">Keliling = 2 × π × r ≈ 2 × 3.14 × ${r} ≈ <strong>${kel} cm</strong></div>
      `;
    }
  }

  function renderShapeControls() {
    const controls = $('lab-shape-controls');
    if (!controls) return;
    controls.innerHTML = '';

    const p = labShapeParams[activeLabShape];

    if (activeLabShape === 'square') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Panjang Sisi (s): <strong id="lbl-shape-s">${p.side}</strong> cm</span>
            <span class="badge-sq">Luas: <span id="lbl-shape-sq">${p.side * p.side}</span> cm²</span>
          </div>
          <input type="range" id="slider-shape-s" min="1" max="15" value="${p.side}" class="custom-slider">
        </div>
      `;
      $('slider-shape-s').addEventListener('input', (e) => {
        p.side = parseInt(e.target.value, 10);
        const lS = $('lbl-shape-s'); if (lS) lS.textContent = p.side;
        const lSq = $('lbl-shape-sq'); if (lSq) lSq.textContent = p.side * p.side;
        updateShapeLab();
      });
    } else if (activeLabShape === 'rectangle') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Panjang (p): <strong id="lbl-shape-w">${p.width}</strong> cm</span>
          </div>
          <input type="range" id="slider-shape-w" min="2" max="15" value="${p.width}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Lebar (l): <strong id="lbl-shape-h">${p.height}</strong> cm</span>
            <span class="badge-sq">Luas: <span id="lbl-shape-rect-sq">${p.width * p.height}</span> cm²</span>
          </div>
          <input type="range" id="slider-shape-h" min="1" max="12" value="${p.height}" class="custom-slider">
        </div>
      `;
      $('slider-shape-w').addEventListener('input', (e) => {
        p.width = parseInt(e.target.value, 10);
        const lW = $('lbl-shape-w'); if (lW) lW.textContent = p.width;
        const lRSq = $('lbl-shape-rect-sq'); if (lRSq) lRSq.textContent = p.width * p.height;
        updateShapeLab();
      });
      $('slider-shape-h').addEventListener('input', (e) => {
        p.height = parseInt(e.target.value, 10);
        const lH = $('lbl-shape-h'); if (lH) lH.textContent = p.height;
        const lRSq = $('lbl-shape-rect-sq'); if (lRSq) lRSq.textContent = p.width * p.height;
        updateShapeLab();
      });
    } else if (activeLabShape === 'triangle') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Alas Segitiga (a): <strong id="lbl-shape-base">${p.base}</strong> cm</span>
          </div>
          <input type="range" id="slider-shape-base" min="2" max="15" value="${p.base}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Tinggi Segitiga (t): <strong id="lbl-shape-th">${p.height}</strong> cm</span>
            <span class="badge-sq">Luas: <span id="lbl-shape-tri-sq">${(p.base * p.height) / 2}</span> cm²</span>
          </div>
          <input type="range" id="slider-shape-th" min="2" max="12" value="${p.height}" class="custom-slider">
        </div>
      `;
      $('slider-shape-base').addEventListener('input', (e) => {
        p.base = parseInt(e.target.value, 10);
        const lB = $('lbl-shape-base'); if (lB) lB.textContent = p.base;
        const lTSq = $('lbl-shape-tri-sq'); if (lTSq) lTSq.textContent = (p.base * p.height) / 2;
        updateShapeLab();
      });
      $('slider-shape-th').addEventListener('input', (e) => {
        p.height = parseInt(e.target.value, 10);
        const lH = $('lbl-shape-th'); if (lH) lH.textContent = p.height;
        const lTSq = $('lbl-shape-tri-sq'); if (lTSq) lTSq.textContent = (p.base * p.height) / 2;
        updateShapeLab();
      });
    } else if (activeLabShape === 'trapezoid') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Sisi Atas (a): <strong id="lbl-shape-top">${p.top}</strong> cm</span>
          </div>
          <input type="range" id="slider-shape-top" min="2" max="10" value="${p.top}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Sisi Bawah (b): <strong id="lbl-shape-bot">${p.bottom}</strong> cm</span>
          </div>
          <input type="range" id="slider-shape-bot" min="4" max="14" value="${p.bottom}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Tinggi (t): <strong id="lbl-shape-trap-t">${p.height}</strong> cm</span>
            <span class="badge-sq">Luas: <span id="lbl-shape-trap-sq">${((p.top + p.bottom) * p.height) / 2}</span> cm²</span>
          </div>
          <input type="range" id="slider-shape-trap-t" min="2" max="10" value="${p.height}" class="custom-slider">
        </div>
      `;
      $('slider-shape-top').addEventListener('input', (e) => {
        p.top = parseInt(e.target.value, 10);
        const lTop = $('lbl-shape-top'); if (lTop) lTop.textContent = p.top;
        const lTrSq = $('lbl-shape-trap-sq'); if (lTrSq) lTrSq.textContent = ((p.top + p.bottom) * p.height) / 2;
        updateShapeLab();
      });
      $('slider-shape-bot').addEventListener('input', (e) => {
        p.bottom = parseInt(e.target.value, 10);
        const lBot = $('lbl-shape-bot'); if (lBot) lBot.textContent = p.bottom;
        const lTrSq = $('lbl-shape-trap-sq'); if (lTrSq) lTrSq.textContent = ((p.top + p.bottom) * p.height) / 2;
        updateShapeLab();
      });
      $('slider-shape-trap-t').addEventListener('input', (e) => {
        p.height = parseInt(e.target.value, 10);
        const lT = $('lbl-shape-trap-t'); if (lT) lT.textContent = p.height;
        const lTrSq = $('lbl-shape-trap-sq'); if (lTrSq) lTrSq.textContent = ((p.top + p.bottom) * p.height) / 2;
        updateShapeLab();
      });
    } else if (activeLabShape === 'circle') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Jari-jari (r): <strong id="lbl-shape-r">${p.radius}</strong> cm</span>
            <span class="badge-sq">Luas: ≈<span id="lbl-shape-cir-sq">${(Math.PI * p.radius * p.radius).toFixed(1)}</span> cm²</span>
          </div>
          <input type="range" id="slider-shape-r" min="1" max="10" value="${p.radius}" class="custom-slider">
        </div>
      `;
      $('slider-shape-r').addEventListener('input', (e) => {
        p.radius = parseInt(e.target.value, 10);
        const lR = $('lbl-shape-r'); if (lR) lR.textContent = p.radius;
        const lCSq = $('lbl-shape-cir-sq'); if (lCSq) lCSq.textContent = (Math.PI * p.radius * p.radius).toFixed(1);
        updateShapeLab();
      });
    }
    updateShapeLab();
  }

  function updateShape3DLab() {
    const p = labShape3DParams[activeLabShape3D];
    const svgWrap = $('lab-3d-svg');
    if (svgWrap) {
      svgWrap.innerHTML = GameEngine.renderShape3DLabSVG(activeLabShape3D, p);
    }

    const calcBox = $('lab-3d-calc');
    if (!calcBox) return;

    if (activeLabShape3D === 'cube') {
      const s = p.side;
      const vol = s * s * s;
      const lp = 6 * s * s;
      calcBox.innerHTML = `
        <div class="formula-row">Kubus (panjang rusuk s = ${s} cm)</div>
        <div class="calc-row">Volume = s³ = ${s} × ${s} × ${s} = <strong>${vol} cm³</strong></div>
        <div class="calc-row">Luas Permukaan = 6 × s² = 6 × ${s * s} = <strong>${lp} cm²</strong></div>
      `;
    } else if (activeLabShape3D === 'cuboid') {
      const pL = p.length, l = p.width, t = p.height;
      const vol = pL * l * t;
      const lp = 2 * (pL * l + pL * t + l * t);
      calcBox.innerHTML = `
        <div class="formula-row">Balok (panjang p = ${pL} cm, lebar l = ${l} cm, tinggi t = ${t} cm)</div>
        <div class="calc-row">Volume = p × l × t = ${pL} × ${l} × ${t} = <strong>${vol} cm³</strong></div>
        <div class="calc-row">Luas Permukaan = 2 × (pl + pt + lt) = 2 × (${pL*l} + ${pL*t} + ${l*t}) = <strong>${lp} cm²</strong></div>
      `;
    } else if (activeLabShape3D === 'prism') {
      const a = p.base, b = p.height, T = p.length;
      const c = Math.sqrt(a * a + b * b);
      const cDisp = Number.isInteger(c) ? c : c.toFixed(1);
      const la = 0.5 * a * b;
      const vol = Math.round(la * T);
      const lp = (2 * la) + (a + b + c) * T;
      calcBox.innerHTML = `
        <div class="formula-row">Prisma Segitiga Siku-Siku (alas a = ${a} cm, b = ${b} cm, Tinggi Prisma T = ${T} cm)</div>
        <div class="calc-row">Sisi miring segitiga alas (Pythagoras): c = √(a² + b²) = √(${a*a} + ${b*b}) = <strong>${cDisp} cm</strong></div>
        <div class="calc-row">Luas Alas (La) = ½ × a × b = ½ × ${a} × ${b} = <strong>${la} cm²</strong></div>
        <div class="calc-row">Volume = La × T = ${la} × ${T} = <strong>${vol} cm³</strong></div>
        <div class="calc-row">Luas Permukaan = 2×La + (a + b + c)×T = ${2 * la} + ${((a + b + c) * T).toFixed(1)} = <strong>${lp.toFixed(1)} cm²</strong></div>
      `;
    } else if (activeLabShape3D === 'pyramid') {
      const s = p.side, t = p.height;
      const halfS = s / 2;
      const ts = Math.sqrt(t * t + halfS * halfS);
      const vol = ((s * s * t) / 3).toFixed(1);
      const lp = (s * s + 4 * (0.5 * s * ts)).toFixed(1);
      calcBox.innerHTML = `
        <div class="formula-row">Limas Persegi (rusuk alas s = ${s} cm, tinggi limas t = ${t} cm)</div>
        <div class="calc-row">Tinggi sisi tegak (Pythagoras): ts = √(t² + (s/2)²) = √(${t*t} + ${(halfS*halfS).toFixed(1)}) ≈ <strong>${ts.toFixed(1)} cm</strong></div>
        <div class="calc-row">Volume = ⅓ × s² × t = ⅓ × ${s*s} × ${t} ≈ <strong>${vol} cm³</strong></div>
        <div class="calc-row">Luas Permukaan = s² + 4 × (½ × s × ts) ≈ <strong>${lp} cm²</strong></div>
      `;
    } else if (activeLabShape3D === 'cylinder') {
      const r = p.radius, t = p.height;
      const vol = (Math.PI * r * r * t).toFixed(1);
      const lp = (2 * Math.PI * r * (r + t)).toFixed(1);
      calcBox.innerHTML = `
        <div class="formula-row">Tabung (jari-jari r = ${r} cm, tinggi t = ${t} cm)</div>
        <div class="calc-row">Volume = π × r² × t ≈ 3.14 × ${r*r} × ${t} ≈ <strong>${vol} cm³</strong></div>
        <div class="calc-row">Luas Permukaan = 2 × π × r × (r + t) ≈ 2 × 3.14 × ${r} × (${r + t}) ≈ <strong>${lp} cm²</strong></div>
      `;
    }
  }

  function renderShape3DControls() {
    const controls = $('lab-3d-controls');
    if (!controls) return;
    controls.innerHTML = '';

    const p = labShape3DParams[activeLabShape3D];

    if (activeLabShape3D === 'cube') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Panjang Rusuk (s): <strong id="lbl-3d-s">${p.side}</strong> cm</span>
            <span class="badge-sq">Vol: <span id="lbl-3d-cube-vol">${p.side * p.side * p.side}</span> cm³</span>
          </div>
          <input type="range" id="slider-3d-s" min="2" max="12" value="${p.side}" class="custom-slider">
        </div>
      `;
      $('slider-3d-s').addEventListener('input', (e) => {
        p.side = parseInt(e.target.value, 10);
        const lS = $('lbl-3d-s'); if (lS) lS.textContent = p.side;
        const lV = $('lbl-3d-cube-vol'); if (lV) lV.textContent = p.side * p.side * p.side;
        updateShape3DLab();
      });
    } else if (activeLabShape3D === 'cuboid') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Panjang (p): <strong id="lbl-3d-len">${p.length}</strong> cm</span>
          </div>
          <input type="range" id="slider-3d-len" min="3" max="15" value="${p.length}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Lebar (l): <strong id="lbl-3d-w">${p.width}</strong> cm</span>
          </div>
          <input type="range" id="slider-3d-w" min="2" max="10" value="${p.width}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Tinggi (t): <strong id="lbl-3d-h">${p.height}</strong> cm</span>
            <span class="badge-sq">Vol: <span id="lbl-3d-cuboid-vol">${p.length * p.width * p.height}</span> cm³</span>
          </div>
          <input type="range" id="slider-3d-h" min="2" max="12" value="${p.height}" class="custom-slider">
        </div>
      `;
      $('slider-3d-len').addEventListener('input', (e) => {
        p.length = parseInt(e.target.value, 10);
        const el = $('lbl-3d-len'); if (el) el.textContent = p.length;
        const lV = $('lbl-3d-cuboid-vol'); if (lV) lV.textContent = p.length * p.width * p.height;
        updateShape3DLab();
      });
      $('slider-3d-w').addEventListener('input', (e) => {
        p.width = parseInt(e.target.value, 10);
        const el = $('lbl-3d-w'); if (el) el.textContent = p.width;
        const lV = $('lbl-3d-cuboid-vol'); if (lV) lV.textContent = p.length * p.width * p.height;
        updateShape3DLab();
      });
      $('slider-3d-h').addEventListener('input', (e) => {
        p.height = parseInt(e.target.value, 10);
        const el = $('lbl-3d-h'); if (el) el.textContent = p.height;
        const lV = $('lbl-3d-cuboid-vol'); if (lV) lV.textContent = p.length * p.width * p.height;
        updateShape3DLab();
      });
    } else if (activeLabShape3D === 'prism') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Sisi Alas Segitiga (a): <strong id="lbl-3d-pa">${p.base}</strong> cm</span>
          </div>
          <input type="range" id="slider-3d-pa" min="3" max="12" value="${p.base}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Tinggi Alas Segitiga (b): <strong id="lbl-3d-pb">${p.height}</strong> cm</span>
          </div>
          <input type="range" id="slider-3d-pb" min="4" max="12" value="${p.height}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Tinggi Prisma (T): <strong id="lbl-3d-pt">${p.length}</strong> cm</span>
            <span class="badge-sq">Vol: <span id="lbl-3d-prism-vol">${Math.round(0.5 * p.base * p.height * p.length)}</span> cm³</span>
          </div>
          <input type="range" id="slider-3d-pt" min="3" max="15" value="${p.length}" class="custom-slider">
        </div>
      `;
      $('slider-3d-pa').addEventListener('input', (e) => {
        p.base = parseInt(e.target.value, 10);
        const el = $('lbl-3d-pa'); if (el) el.textContent = p.base;
        const lV = $('lbl-3d-prism-vol'); if (lV) lV.textContent = Math.round(0.5 * p.base * p.height * p.length);
        updateShape3DLab();
      });
      $('slider-3d-pb').addEventListener('input', (e) => {
        p.height = parseInt(e.target.value, 10);
        const el = $('lbl-3d-pb'); if (el) el.textContent = p.height;
        const lV = $('lbl-3d-prism-vol'); if (lV) lV.textContent = Math.round(0.5 * p.base * p.height * p.length);
        updateShape3DLab();
      });
      $('slider-3d-pt').addEventListener('input', (e) => {
        p.length = parseInt(e.target.value, 10);
        const el = $('lbl-3d-pt'); if (el) el.textContent = p.length;
        const lV = $('lbl-3d-prism-vol'); if (lV) lV.textContent = Math.round(0.5 * p.base * p.height * p.length);
        updateShape3DLab();
      });
    } else if (activeLabShape3D === 'pyramid') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Sisi Alas Persegi (s): <strong id="lbl-3d-pys">${p.side}</strong> cm</span>
          </div>
          <input type="range" id="slider-3d-pys" min="4" max="14" value="${p.side}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Tinggi Limas (t): <strong id="lbl-3d-pyh">${p.height}</strong> cm</span>
            <span class="badge-sq">Vol: <span id="lbl-3d-pyr-vol">${((p.side * p.side * p.height) / 3).toFixed(1)}</span> cm³</span>
          </div>
          <input type="range" id="slider-3d-pyh" min="3" max="14" value="${p.height}" class="custom-slider">
        </div>
      `;
      $('slider-3d-pys').addEventListener('input', (e) => {
        p.side = parseInt(e.target.value, 10);
        const el = $('lbl-3d-pys'); if (el) el.textContent = p.side;
        const lV = $('lbl-3d-pyr-vol'); if (lV) lV.textContent = ((p.side * p.side * p.height) / 3).toFixed(1);
        updateShape3DLab();
      });
      $('slider-3d-pyh').addEventListener('input', (e) => {
        p.height = parseInt(e.target.value, 10);
        const el = $('lbl-3d-pyh'); if (el) el.textContent = p.height;
        const lV = $('lbl-3d-pyr-vol'); if (lV) lV.textContent = ((p.side * p.side * p.height) / 3).toFixed(1);
        updateShape3DLab();
      });
    } else if (activeLabShape3D === 'cylinder') {
      controls.innerHTML = `
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Jari-jari (r): <strong id="lbl-3d-cylr">${p.radius}</strong> cm</span>
          </div>
          <input type="range" id="slider-3d-cylr" min="2" max="10" value="${p.radius}" class="custom-slider">
        </div>
        <div class="lab-slider-group">
          <div class="lab-slider-label">
            <span>Tinggi Tabung (t): <strong id="lbl-3d-cylh">${p.height}</strong> cm</span>
            <span class="badge-sq">Vol: ≈<span id="lbl-3d-cyl-vol">${(Math.PI * p.radius * p.radius * p.height).toFixed(1)}</span> cm³</span>
          </div>
          <input type="range" id="slider-3d-cylh" min="3" max="14" value="${p.height}" class="custom-slider">
        </div>
      `;
      $('slider-3d-cylr').addEventListener('input', (e) => {
        p.radius = parseInt(e.target.value, 10);
        const el = $('lbl-3d-cylr'); if (el) el.textContent = p.radius;
        const lV = $('lbl-3d-cyl-vol'); if (lV) lV.textContent = (Math.PI * p.radius * p.radius * p.height).toFixed(1);
        updateShape3DLab();
      });
      $('slider-3d-cylh').addEventListener('input', (e) => {
        p.height = parseInt(e.target.value, 10);
        const el = $('lbl-3d-cylh'); if (el) el.textContent = p.height;
        const lV = $('lbl-3d-cyl-vol'); if (lV) lV.textContent = (Math.PI * p.radius * p.radius * p.height).toFixed(1);
        updateShape3DLab();
      });
    }
    updateShape3DLab();
  }

  function renderLab() {
    if (!labInitialized) {
      labInitialized = true;
      const sA = $('slider-side-a');
      const sB = $('slider-side-b');
      if (sA) {
        sA.addEventListener('input', (e) => {
          labSideA = parseInt(e.target.value, 10);
          updatePythagorasLab();
        });
      }
      if (sB) {
        sB.addEventListener('input', (e) => {
          labSideB = parseInt(e.target.value, 10);
          updatePythagorasLab();
        });
      }

      document.querySelectorAll('.btn-preset').forEach(btn => {
        btn.addEventListener('click', () => {
          GameAudio.click();
          labSideA = parseInt(btn.getAttribute('data-a'), 10);
          labSideB = parseInt(btn.getAttribute('data-b'), 10);
          updatePythagorasLab();
        });
      });

      const tabPyth = $('tab-lab-pythagoras');
      const tabShapes = $('tab-lab-shapes');
      const tab3D = $('tab-lab-3d');
      const contentPyth = $('lab-content-pythagoras');
      const contentShapes = $('lab-content-shapes');
      const content3D = $('lab-content-3d');

      function switchLabTab(tabName) {
        activeLabTab = tabName;
        if (tabPyth) tabPyth.classList.toggle('active', tabName === 'pythagoras');
        if (tabShapes) tabShapes.classList.toggle('active', tabName === 'shapes');
        if (tab3D) tab3D.classList.toggle('active', tabName === '3d');

        if (contentPyth) contentPyth.classList.toggle('hidden', tabName !== 'pythagoras');
        if (contentShapes) contentShapes.classList.toggle('hidden', tabName !== 'shapes');
        if (content3D) content3D.classList.toggle('hidden', tabName !== '3d');

        if (tabName === 'pythagoras') {
          updatePythagorasLab();
        } else if (tabName === 'shapes') {
          renderShapeControls();
        } else if (tabName === '3d') {
          renderShape3DControls();
        }
      }

      if (tabPyth) tabPyth.addEventListener('click', () => { GameAudio.click(); switchLabTab('pythagoras'); });
      if (tabShapes) tabShapes.addEventListener('click', () => { GameAudio.click(); switchLabTab('shapes'); });
      if (tab3D) tab3D.addEventListener('click', () => { GameAudio.click(); switchLabTab('3d'); });

      document.querySelectorAll('#shape-selector-pills .shape-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          GameAudio.click();
          document.querySelectorAll('#shape-selector-pills .shape-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          activeLabShape = pill.getAttribute('data-shape');
          renderShapeControls();
        });
      });

      document.querySelectorAll('#shape-3d-selector-pills .shape-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          GameAudio.click();
          document.querySelectorAll('#shape-3d-selector-pills .shape-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          activeLabShape3D = pill.getAttribute('data-shape-3d');
          renderShape3DControls();
        });
      });
    }

    if (activeLabTab === 'pythagoras') {
      updatePythagorasLab();
    } else if (activeLabTab === 'shapes') {
      renderShapeControls();
    } else if (activeLabTab === '3d') {
      renderShape3DControls();
    }
  }

  /* ========================================================
     UJIAN KILAT PYTHAGORAS (TIME-ATTACK 60 DETIK & 25 SOAL)
     Tingkat Kesulitan Progresif (SMP Kelas VII - VIII):
       - Level 1 (Soal 1-5): Pemanasan & Konsep Dasar Kuadrat & Tripel 3-4-5
       - Level 2 (Soal 6-10): Mencari Sisi Siku-Siku & Tripel 5-12-13
       - Level 3 (Soal 11-15): Tripel Lanjutan (8-15-17, 7-24-25) & Uji Jenis Segitiga
       - Level 4 (Soal 16-20): Aplikasi Arsitektur & Soal Cerita Nyata (Target Utama: 20 Soal)
       - Level 5 (Soal 21-25): SUPER SPEED BONUS Menuju Rekor Waktu 25 Soal!
     ======================================================== */
  let speedTimeRemaining = 60;
  let speedCombo = 1;
  let speedMaxCombo = 1;
  let speedCorrectCount = 0;
  let speedQuestionIndex = 0;
  let speedTimerInterval = null;
  let speedQuestionTimeout = null;
  let speedAnsweringLocked = false;
  let speedInitialized = false;
  let speedOrder = [];       // urutan soal (diacak di dalam tiap tingkat)
  let speedStartTs = 0;      // waktu mulai (untuk menghitung waktu tempuh sebenarnya)
  const SPEED_WRONG_PENALTY = 3;   // detik
  const SPEED_COMBO_BONUS = 1;     // detik, saat combo ≥ 3

  const SPEED_TOTAL_QUESTIONS = 25;
  const SPEED_REGULAR_QUESTIONS = 20;

  /* ========================================================
     SISTEM REKOR TERBAIK UJIAN KILAT (KONSISTEN & ADIL):
     1. Prioritas Utama: Jumlah Soal Benar terbanyak (0 - 25)
     2. Prioritas Kedua: Waktu tempuh tercepat (Detik)
     (Tidak memakai arbitrary point multiplier)
     ======================================================== */
  function getSpeedBestRecord() {
    try {
      const raw = localStorage.getItem(Profile.key('arsitekCilik_speed_record_v2'));
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
  }

  function setSpeedBestRecord(rec) {
    try {
      localStorage.setItem(Profile.key('arsitekCilik_speed_record_v2'), JSON.stringify(rec));
    } catch (e) {}
  }

  function isBetterRecord(newCorrect, newTime, oldRec) {
    if (!oldRec || oldRec.correct === undefined || oldRec.correct === null) {
      return newCorrect > 0;
    }
    // 1. Kriteria Pertama: Jumlah Soal yang Benar
    if (newCorrect > oldRec.correct) return true;
    // 2. Kriteria Kedua: Jika jumlah benar sama, yang tercepat (detik lebih sedikit)
    if (newCorrect === oldRec.correct && newCorrect > 0) {
      return newTime < oldRec.time;
    }
    return false;
  }

  function makeSpeedOptions(correct, distractors) {
    const set = new Set([correct]);
    for (let d of distractors) {
      if (d !== correct) set.add(d);
      if (set.size === 4) break;
    }
    // Fallback if less than 4
    let dummy = 1;
    while (set.size < 4) {
      set.add(`${dummy++}`);
    }
    return Array.from(set).sort(() => Math.random() - 0.5);
  }

  function renderSpeedScreen() {
    if (speedTimerInterval) {
      clearInterval(speedTimerInterval);
      speedTimerInterval = null;
    }
    if (speedQuestionTimeout) {
      clearTimeout(speedQuestionTimeout);
      speedQuestionTimeout = null;
    }

    const startCard = $('speed-start-card');
    const gameCard = $('speed-game-card');
    const resultCard = $('speed-result-card');
    if (startCard) startCard.classList.remove('hidden');
    if (gameCard) gameCard.classList.add('hidden');
    if (resultCard) resultCard.classList.add('hidden');

    // Tampilkan rekor terbaik (Berdasarkan Soal Benar & Waktu Tercepat)
    const rec = getSpeedBestRecord();
    const recCorrectEl = $('speed-record-correct');
    const recTimeEl = $('speed-record-time');
    const recStatusEl = $('speed-record-status');

    if (rec && rec.correct > 0) {
      if (recCorrectEl) recCorrectEl.textContent = rec.correct;
      if (recTimeEl) recTimeEl.textContent = `${rec.time}s`;
      if (recStatusEl) {
        if (rec.correct >= SPEED_TOTAL_QUESTIONS) {
          recStatusEl.textContent = `🌟 Juara Sempurna: 25/25 Soal dalam ${rec.time} Detik! ⚡`;
          recStatusEl.style.color = '#F59E0B';
        } else {
          recStatusEl.textContent = `🎯 Rekor: Berhasil ${rec.correct} Soal Benar (${rec.time} Detik)`;
          recStatusEl.style.color = 'var(--c-primary)';
        }
      }
    } else {
      if (recCorrectEl) recCorrectEl.textContent = '0';
      if (recTimeEl) recTimeEl.textContent = '-- s';
      if (recStatusEl) {
        recStatusEl.textContent = 'Belum ada rekor tersimpan. Ayo cetak rekor pertamamu!';
        recStatusEl.style.color = 'var(--c-text-light)';
      }
    }

    if (!speedInitialized) {
      speedInitialized = true;
      const startBtn = $('btn-speed-start');
      if (startBtn) {
        startBtn.addEventListener('click', () => {
          GameAudio.click();
          startSpeedGame();
        });
      }
      const retryBtn = $('btn-speed-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', () => {
          GameAudio.click();
          startSpeedGame();
        });
      }
      const menuBtn = $('btn-speed-menu');
      if (menuBtn) {
        menuBtn.addEventListener('click', () => {
          GameAudio.click();
          showScreen('menu');
        });
      }
    }
  }

  function startSpeedGame() {
    speedTimeRemaining = 60;
    speedCombo = 1;
    speedMaxCombo = 1;
    speedCorrectCount = 0;
    speedQuestionIndex = 0;
    speedAnsweringLocked = false;
    speedStartTs = Date.now();
    // Acak urutan soal di dalam setiap tingkat (5 soal per tingkat) agar tiap permainan terasa baru
    speedOrder = [];
    for (let tier = 0; tier < SPEED_TOTAL_QUESTIONS; tier += 5) {
      speedOrder.push(...shuffle([tier, tier + 1, tier + 2, tier + 3, tier + 4]));
    }

    if (speedTimerInterval) {
      clearInterval(speedTimerInterval);
      speedTimerInterval = null;
    }
    if (speedQuestionTimeout) {
      clearTimeout(speedQuestionTimeout);
      speedQuestionTimeout = null;
    }

    const startCard = $('speed-start-card');
    const gameCard = $('speed-game-card');
    const resultCard = $('speed-result-card');
    if (startCard) startCard.classList.add('hidden');
    if (gameCard) gameCard.classList.remove('hidden');
    if (resultCard) resultCard.classList.add('hidden');
    document.body.classList.add('speed-playing');

    updateSpeedStatus();
    loadSpeedQuestion(speedQuestionIndex);

    speedTimerInterval = setInterval(() => {
      speedTimeRemaining--;
      updateSpeedStatus();
      if (speedTimeRemaining <= 0) {
        endSpeedGame(false);
      }
    }, 1000);
  }

  function updateSpeedStatus() {
    const timerText = $('speed-timer-text');
    if (timerText) timerText.textContent = `${speedTimeRemaining}s`;

    const timerFill = $('speed-timer-fill');
    if (timerFill) {
      const pct = Math.max(0, Math.min(100, (speedTimeRemaining / 60) * 100));
      timerFill.style.width = `${pct}%`;
      timerFill.classList.toggle('urgent', speedTimeRemaining <= 10);
    }
    const timerTxt = $('speed-timer-text');
    if (timerTxt) timerTxt.classList.toggle('urgent', speedTimeRemaining <= 10);

    const liveCorrect = $('speed-live-correct');
    if (liveCorrect) liveCorrect.textContent = speedCorrectCount;

    const comboText = $('speed-combo-text');
    if (comboText) comboText.textContent = `Combo x${speedCombo}`;

    const comboBadge = $('speed-combo-badge');
    if (comboBadge) {
      comboBadge.style.transform = speedCombo > 1 ? 'scale(1.08)' : 'scale(1)';
      comboBadge.classList.toggle('on-fire', speedCombo >= 3);
    }
  }

  function getSpeedQuestion(index) {
    let category = '';
    let text = '';
    let correctAnswer = '';
    let distractors = [];
    let svg = '';

    switch (index) {
      // ===== LEVEL 1: PEMANASAN & TRIPEL 3-4-5 (SOAL 1 - 5) =====
      case 0:
        category = 'Tingkat 1: Pemanasan Kuadrat';
        text = 'Berapakah hasil penjumlahan kuadrat: 3² + 4² ?';
        correctAnswer = '25';
        distractors = ['14', '49', '12', '7'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <rect x="25" y="45" width="30" height="30" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2"/>
          <text x="40" y="65" text-anchor="middle" font-size="11" font-weight="700" fill="#1B6B4A">3²=9</text>
          <rect x="60" y="35" width="40" height="40" fill="#FEF9E7" stroke="#E8A838" stroke-width="2"/>
          <text x="80" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="#B7791F">4²=16</text>
          <text x="120" y="60" text-anchor="middle" font-size="14" font-weight="800" fill="#D94F3B">?²</text>
        </svg>`;
        break;

      case 1:
        category = 'Tingkat 1: Tripel Dasar 3 - 4 - 5';
        text = 'Segitiga siku-siku memiliki alas 3 cm dan tinggi 4 cm. Berapakah sisi miringnya (c)?';
        correctAnswer = '5 cm';
        distractors = ['7 cm', '6 cm', '25 cm', '8 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="25,80 125,80 25,20" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2.5"/>
          <rect x="25" y="68" width="12" height="12" fill="none" stroke="#1B6B4A" stroke-width="1.5"/>
          <text x="14" y="55" font-size="12" font-weight="700" fill="#1B6B4A">4</text>
          <text x="75" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#1B6B4A">3</text>
          <text x="85" y="45" font-size="13" font-weight="800" fill="#D94F3B">c = ?</text>
        </svg>`;
        break;

      case 2:
        category = 'Tingkat 1: Akar Kuadrat Dasar';
        text = 'Berapakah nilai dari √100 ?';
        correctAnswer = '10';
        distractors = ['20', '50', '5', '25'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <rect x="50" y="15" width="60" height="60" fill="#EBF5FB" stroke="#2980B9" stroke-width="2.5" rx="3"/>
          <text x="80" y="50" text-anchor="middle" font-size="13" font-weight="800" fill="#1B4F72">Luas = 100</text>
          <text x="80" y="90" text-anchor="middle" font-size="12" font-weight="700" fill="#2980B9">sisi (√100) = ?</text>
        </svg>`;
        break;

      case 3:
        category = 'Tingkat 1: Tripel Pythagoras Dasar';
        text = 'Manakah dari tiga bilangan berikut yang membentuk Tripel Pythagoras siku-siku?';
        correctAnswer = '3, 4, 5';
        distractors = ['2, 3, 4', '4, 5, 6', '1, 2, 3', '5, 6, 7'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <circle cx="45" cy="50" r="18" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2"/>
          <text x="45" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="#1B6B4A">3</text>
          <circle cx="80" cy="50" r="18" fill="#FEF9E7" stroke="#E8A838" stroke-width="2"/>
          <text x="80" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="#B7791F">4</text>
          <circle cx="115" cy="50" r="18" fill="#FADBD8" stroke="#D94F3B" stroke-width="2"/>
          <text x="115" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="#D94F3B">5</text>
        </svg>`;
        break;

      case 4:
        category = 'Tingkat 1: Kelipatan Tripel 3 - 4 - 5';
        text = 'Sisi siku-siku segitiga adalah 6 cm dan 8 cm (kelipatan 2). Berapakah sisi miringnya?';
        correctAnswer = '10 cm';
        distractors = ['14 cm', '12 cm', '48 cm', '9 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="25,80 135,80 25,20" fill="#FEF9E7" stroke="#E8A838" stroke-width="2.5"/>
          <rect x="25" y="68" width="12" height="12" fill="none" stroke="#E8A838" stroke-width="1.5"/>
          <text x="14" y="55" font-size="12" font-weight="700" fill="#7D6608">8</text>
          <text x="80" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#7D6608">6</text>
          <text x="90" y="45" font-size="13" font-weight="800" fill="#2980B9">c = ?</text>
        </svg>`;
        break;

      // ===== LEVEL 2: SISI SIKU-SIKU & TRIPEL 5-12-13 (SOAL 6 - 10) =====
      case 5:
        category = 'Tingkat 2: Mencari Sisi Siku-Siku';
        text = 'Sisi miring segitiga adalah 10 cm dan alasnya 6 cm. Berapakah panjang sisi tegaknya?';
        correctAnswer = '8 cm';
        distractors = ['4 cm', '16 cm', '7 cm', '14 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="25,80 135,80 25,20" fill="#EBF5FB" stroke="#2980B9" stroke-width="2.5"/>
          <text x="12" y="55" font-size="13" font-weight="800" fill="#D94F3B">? cm</text>
          <text x="80" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#1B4F72">6 cm</text>
          <text x="90" y="45" font-size="12" font-weight="700" fill="#2980B9">10 cm</text>
        </svg>`;
        break;

      case 6:
        category = 'Tingkat 2: Tripel Populer 5 - 12 - 13';
        text = 'Jika panjang dua sisi siku-siku adalah 5 cm dan 12 cm, berapakah sisi miringnya?';
        correctAnswer = '13 cm';
        distractors = ['17 cm', '15 cm', '60 cm', '14 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="20,80 140,80 20,35" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2.5"/>
          <text x="12" y="60" font-size="11" font-weight="700" fill="#1B6B4A">5</text>
          <text x="80" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#1B6B4A">12</text>
          <text x="88" y="50" font-size="13" font-weight="800" fill="#D94F3B">c = ?</text>
        </svg>`;
        break;

      case 7:
        category = 'Tingkat 2: Luas Segitiga Siku-Siku';
        text = 'Berapakah luas segitiga siku-siku dengan alas 6 cm dan tinggi 8 cm?';
        correctAnswer = '24 cm²';
        distractors = ['48 cm²', '14 cm²', '28 cm²', '30 cm²'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="25,80 135,80 25,20" fill="#FEF9E7" stroke="#E8A838" stroke-width="2.5"/>
          <text x="80" y="55" text-anchor="middle" font-size="12" font-weight="800" fill="#7D6608">Luas = ½ × a × t</text>
          <text x="80" y="95" text-anchor="middle" font-size="11" font-weight="700" fill="#7D6608">a = 6</text>
          <text x="14" y="55" font-size="11" font-weight="700" fill="#7D6608">t = 8</text>
        </svg>`;
        break;

      case 8:
        category = 'Tingkat 2: Keliling Segitiga';
        text = 'Berapakah keliling segitiga siku-siku dengan sisi 3 cm, 4 cm, dan 5 cm?';
        correctAnswer = '12 cm';
        distractors = ['60 cm', '7 cm', '20 cm', '15 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="25,80 125,80 25,25" fill="#FDEDEC" stroke="#E74C3C" stroke-width="2.5"/>
          <text x="75" y="95" text-anchor="middle" font-size="11" font-weight="700" fill="#922B21">3</text>
          <text x="14" y="55" font-size="11" font-weight="700" fill="#922B21">4</text>
          <text x="85" y="45" font-size="11" font-weight="700" fill="#922B21">5</text>
        </svg>`;
        break;

      case 9:
        category = 'Tingkat 2: Teori Geometri SMP';
        text = 'Pada segitiga siku-siku, sisi terpanjang (hipotenusa) selalu menghadap sudut apa?';
        correctAnswer = 'Sudut Siku-siku (90°)';
        distractors = ['Sudut Lancip (<90°)', 'Sudut Tumpul (>90°)', 'Sudut Lurus (180°)', 'Sudut Refleks'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="30,80 130,80 30,25" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2.5"/>
          <rect x="30" y="68" width="12" height="12" fill="#F1C40F" stroke="#1B6B4A" stroke-width="1.5"/>
          <path d="M 36 74 L 100 45" stroke="#D94F3B" stroke-width="1.5" stroke-dasharray="3,3"/>
          <text x="95" y="40" font-size="11" font-weight="800" fill="#D94F3B">Hipotenusa</text>
        </svg>`;
        break;

      // ===== LEVEL 3: TRIPEL LANJUTAN & UJI SEGITIGA (SOAL 11 - 15) =====
      case 10:
        category = 'Tingkat 3: Tripel 8 - 15 - 17';
        text = 'Berapakah sisi miring segitiga siku-siku dengan sisi siku-siku 8 cm dan 15 cm?';
        correctAnswer = '17 cm';
        distractors = ['23 cm', '19 cm', '16 cm', '21 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="20,80 140,80 20,30" fill="#F4ECF7" stroke="#8E44AD" stroke-width="2.5"/>
          <text x="12" y="58" font-size="11" font-weight="700" fill="#8E44AD">8</text>
          <text x="80" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#8E44AD">15</text>
          <text x="88" y="48" font-size="13" font-weight="800" fill="#D94F3B">c = ?</text>
        </svg>`;
        break;

      case 11:
        category = 'Tingkat 3: Pengurangan Kuadrat';
        text = 'Sisi miring adalah 13 cm dan sisi tegak 12 cm. Berapakah panjang sisi alasnya?';
        correctAnswer = '5 cm';
        distractors = ['1 cm', '25 cm', '7 cm', '6 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="25,80 135,80 25,20" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2.5"/>
          <text x="14" y="55" font-size="12" font-weight="700" fill="#1B6B4A">12</text>
          <text x="90" y="45" font-size="12" font-weight="700" fill="#1B6B4A">13</text>
          <text x="80" y="95" text-anchor="middle" font-size="13" font-weight="800" fill="#D94F3B">alas = ?</text>
        </svg>`;
        break;

      case 12:
        category = 'Tingkat 3: Kebalikan Teorema';
        text = 'Segitiga dengan sisi 5 cm, 6 cm, 7 cm. Karena 5² + 6² = 61 > 7² (49), segitiga ini berjenis:';
        correctAnswer = 'Segitiga Lancip';
        distractors = ['Segitiga Siku-siku', 'Segitiga Tumpul', 'Bukan Segitiga', 'Segitiga Sama Sisi'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="30,80 130,80 75,25" fill="#FEF9E7" stroke="#E8A838" stroke-width="2.5"/>
          <text x="80" y="55" text-anchor="middle" font-size="11" font-weight="800" fill="#7D6608">a² + b² > c²</text>
          <text x="80" y="95" text-anchor="middle" font-size="10" font-weight="700" fill="#7D6608">5, 6, 7</text>
        </svg>`;
        break;

      case 13:
        category = 'Tingkat 3: Tripel 7 - 24 - 25';
        text = 'Sisi miring segitiga adalah 25 cm dan sisi tegak 24 cm. Berapakah panjang alasnya?';
        correctAnswer = '7 cm';
        distractors = ['1 cm', '9 cm', '11 cm', '8 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="20,80 140,80 20,25" fill="#EBF5FB" stroke="#2980B9" stroke-width="2.5"/>
          <text x="12" y="55" font-size="11" font-weight="700" fill="#1B4F72">24</text>
          <text x="85" y="45" font-size="12" font-weight="700" fill="#1B4F72">25</text>
          <text x="80" y="95" text-anchor="middle" font-size="13" font-weight="800" fill="#D94F3B">alas = ?</text>
        </svg>`;
        break;

      case 14:
        category = 'Tingkat 3: Kelipatan 3 dari 3-4-5';
        text = 'Sisi siku-siku segitiga adalah 9 cm dan 12 cm. Berapakah sisi miringnya?';
        correctAnswer = '15 cm';
        distractors = ['21 cm', '18 cm', '13 cm', '16 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="25,80 135,80 25,20" fill="#FEF9E7" stroke="#E8A838" stroke-width="2.5"/>
          <text x="14" y="55" font-size="12" font-weight="700" fill="#7D6608">12</text>
          <text x="80" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#7D6608">9</text>
          <text x="90" y="45" font-size="13" font-weight="800" fill="#D94F3B">c = ?</text>
        </svg>`;
        break;

      // ===== LEVEL 4: APLIKASI ARSITEKTUR & SOAL CERITA SMP (SOAL 16 - 20) =====
      case 15:
        category = 'Tingkat 4: Soal Cerita Tangga Gedung';
        text = 'Tangga sepanjang 5 m bersandar di dinding. Jarak kaki tangga ke dinding 3 m. Tinggi dinding yang dicapai tangga?';
        correctAnswer = '4 meter';
        distractors = ['2 meter', '8 meter', '3.5 meter', '4.5 meter'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <rect x="25" y="10" width="15" height="75" fill="#BDC3C7" stroke="#7F8C8D" stroke-width="1.5"/>
          <line x1="25" y1="85" x2="140" y2="85" stroke="#795548" stroke-width="2"/>
          <line x1="40" y1="25" x2="105" y2="85" stroke="#E67E22" stroke-width="4"/>
          <text x="80" y="50" font-size="11" font-weight="800" fill="#D35400">5 m</text>
          <text x="70" y="98" font-size="11" font-weight="700" fill="#333">3 m</text>
          <text x="8" y="55" font-size="12" font-weight="800" fill="#C0392B">t = ?</text>
        </svg>`;
        break;

      case 16:
        category = 'Tingkat 4: Diagonal Lantai Ruangan';
        text = 'Lantai aula arsitek berukuran 6 m × 8 m. Berapakah panjang diagonal lantai tersebut?';
        correctAnswer = '10 meter';
        distractors = ['14 meter', '48 meter', '12 meter', '9 meter'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <rect x="25" y="25" width="110" height="50" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2"/>
          <line x1="25" y1="25" x2="135" y2="75" stroke="#E74C3C" stroke-width="2" stroke-dasharray="4,4"/>
          <text x="80" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="#1B6B4A">8 m</text>
          <text x="145" y="55" font-size="11" font-weight="700" fill="#1B6B4A">6 m</text>
          <text x="75" y="55" text-anchor="middle" font-size="12" font-weight="800" fill="#C0392B">d = ?</text>
        </svg>`;
        break;

      case 17:
        category = 'Tingkat 4: Kawat Tiang Antena';
        text = 'Tiang antena setinggi 12 m dipasangi kawat pancang ke tanah berjarak 5 m dari tiang. Panjang kawat penopang?';
        correctAnswer = '13 meter';
        distractors = ['17 meter', '60 meter', '15 meter', '11 meter'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <line x1="40" y1="15" x2="40" y2="85" stroke="#34495E" stroke-width="3"/>
          <line x1="30" y1="85" x2="130" y2="85" stroke="#795548" stroke-width="2"/>
          <line x1="40" y1="15" x2="110" y2="85" stroke="#2980B9" stroke-width="2.5"/>
          <text x="18" y="50" font-size="11" font-weight="700" fill="#34495E">12 m</text>
          <text x="75" y="98" font-size="11" font-weight="700" fill="#333">5 m</text>
          <text x="85" y="45" font-size="12" font-weight="800" fill="#2980B9">kawat = ?</text>
        </svg>`;
        break;

      case 18:
        category = 'Tingkat 4: Jarak Jalur Kapal';
        text = 'Kapal pengangkut semen berlayar ke utara sejauh 12 km, lalu ke timur 9 km. Jarak terdekat kapal dari pelabuhan?';
        correctAnswer = '15 km';
        distractors = ['21 km', '16 km', '18 km', '14 km'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <circle cx="35" cy="80" r="5" fill="#27AE60"/>
          <line x1="35" y1="80" x2="35" y2="25" stroke="#333" stroke-width="2" stroke-dasharray="3,3"/>
          <line x1="35" y1="25" x2="120" y2="25" stroke="#333" stroke-width="2" stroke-dasharray="3,3"/>
          <line x1="35" y1="80" x2="120" y2="25" stroke="#E74C3C" stroke-width="2.5"/>
          <text x="16" y="55" font-size="11" font-weight="700" fill="#333">12 km</text>
          <text x="78" y="18" text-anchor="middle" font-size="11" font-weight="700" fill="#333">9 km</text>
          <text x="85" y="60" font-size="12" font-weight="800" fill="#C0392B">jarak = ?</text>
        </svg>`;
        break;

      case 19:
        category = 'Tingkat 4: Rangka Atap Kasau';
        text = 'Rangka atap rumah memiliki tinggi 8 m dan alas miring 15 m. Berapakah panjang balok kayu kasau miringnya?';
        correctAnswer = '17 meter';
        distractors = ['23 meter', '19 meter', '25 meter', '12 meter'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="20,80 140,80 80,25" fill="#FEF9E7" stroke="#E8A838" stroke-width="2"/>
          <line x1="80" y1="25" x2="80" y2="80" stroke="#D94F3B" stroke-width="2" stroke-dasharray="3,3"/>
          <text x="88" y="55" font-size="11" font-weight="700" fill="#D94F3B">t = 8 m</text>
          <text x="110" y="95" font-size="11" font-weight="700" fill="#7D6608">15 m</text>
          <text x="120" y="50" font-size="12" font-weight="800" fill="#27AE60">kasau = ?</text>
        </svg>`;
        break;

      // ===== LEVEL 5: SUPER SPEED BONUS (SOAL 21 - 25 MENUJU REKOR WAKTU!) =====
      case 20:
        category = '⚡ BONUS 1: Kelipatan 5-12-13 (x2)';
        text = 'Sisi siku-siku segitiga adalah 10 cm dan 24 cm. Berapakah panjang sisi miringnya?';
        correctAnswer = '26 cm';
        distractors = ['34 cm', '28 cm', '25 cm', '30 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="20,80 140,80 20,30" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2.5"/>
          <text x="12" y="58" font-size="11" font-weight="700" fill="#1B6B4A">10</text>
          <text x="80" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#1B6B4A">24</text>
          <text x="88" y="48" font-size="13" font-weight="800" fill="#D94F3B">c = ?</text>
        </svg>`;
        break;

      case 21:
        category = '⚡ BONUS 2: Kabel Menara 9 - 40 - 41';
        text = 'Menara pengawas setinggi 40 m ditopang kabel baja ke tanah sejauh 9 m. Berapa panjang kabel penopang?';
        correctAnswer = '41 meter';
        distractors = ['49 meter', '31 meter', '45 meter', '50 meter'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <line x1="30" y1="15" x2="30" y2="85" stroke="#34495E" stroke-width="3"/>
          <line x1="30" y1="15" x2="130" y2="85" stroke="#F39C12" stroke-width="2.5"/>
          <text x="12" y="55" font-size="11" font-weight="700" fill="#34495E">40 m</text>
          <text x="80" y="98" font-size="11" font-weight="700" fill="#333">9 m</text>
          <text x="85" y="45" font-size="12" font-weight="800" fill="#E67E22">kabel = ?</text>
        </svg>`;
        break;

      case 22:
        category = '⚡ BONUS 3: Kelipatan 3-4-5 (x5)';
        text = 'Sisi siku-siku segitiga adalah 15 cm dan 20 cm (kelipatan 5). Berapakah sisi miringnya?';
        correctAnswer = '25 cm';
        distractors = ['35 cm', '30 cm', '28 cm', '22 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="25,80 135,80 25,20" fill="#FEF9E7" stroke="#E8A838" stroke-width="2.5"/>
          <text x="12" y="55" font-size="11" font-weight="700" fill="#7D6608">15</text>
          <text x="80" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#7D6608">20</text>
          <text x="90" y="45" font-size="13" font-weight="800" fill="#2980B9">c = ?</text>
        </svg>`;
        break;

      case 23:
        category = '⚡ BONUS 4: Kuadrat Diagonal Persegi';
        text = 'Taman persegi memiliki panjang sisi 7 m. Berapakah nilai kuadrat diagonalnya (d² = 7² + 7²)?';
        correctAnswer = '98 m²';
        distractors = ['49 m²', '14 m²', '196 m²', '100 m²'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <rect x="50" y="20" width="55" height="55" fill="#E8F8F0" stroke="#1B6B4A" stroke-width="2"/>
          <line x1="50" y1="20" x2="105" y2="75" stroke="#E74C3C" stroke-width="2" stroke-dasharray="3,3"/>
          <text x="77" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#1B6B4A">7 m</text>
          <text x="77" y="52" text-anchor="middle" font-size="11" font-weight="800" fill="#C0392B">d² = ?</text>
        </svg>`;
        break;

      case 24:
      default:
        category = '🏆 SOAL PAMUNGKAS KE-25: REKOR WAKTU!';
        text = 'Sisi miring segitiga adalah 20 cm dan alasnya 16 cm. Berapakah panjang sisi tegaknya?';
        correctAnswer = '12 cm';
        distractors = ['4 cm', '36 cm', '14 cm', '8 cm'];
        svg = `<svg viewBox="0 0 160 100" width="140" height="90">
          <polygon points="25,80 135,80 25,20" fill="#FDEDEC" stroke="#E74C3C" stroke-width="3"/>
          <text x="90" y="45" font-size="12" font-weight="800" fill="#E74C3C">c = 20 cm</text>
          <text x="80" y="95" text-anchor="middle" font-size="12" font-weight="700" fill="#1B4F72">16 cm</text>
          <text x="12" y="55" font-size="13" font-weight="800" fill="#27AE60">t = ?</text>
        </svg>`;
        break;
    }

    const options = makeSpeedOptions(correctAnswer, distractors);
    return { category, text, correctAnswer, options, svg };
  }

  function loadSpeedQuestion(idx) {
    if (speedTimeRemaining <= 0) return;
    speedAnsweringLocked = false;

    // Soal dibuat acak dari bank soal (tingkat naik setiap 5 soal); cadangan: soal bawaan
    const q = QB.speedQuestion(Math.floor(idx / 5)) || getSpeedQuestion(speedOrder[idx] !== undefined ? speedOrder[idx] : idx);

    const catEl = $('speed-q-category');
    if (catEl) catEl.textContent = q.category;

    const progEl = $('speed-q-progress');
    if (progEl) {
      if (idx < SPEED_REGULAR_QUESTIONS) {
        progEl.textContent = `Soal ${idx + 1} / ${SPEED_REGULAR_QUESTIONS}`;
        progEl.classList.remove('bonus');
      } else {
        progEl.textContent = `Soal ${idx + 1} / ${SPEED_TOTAL_QUESTIONS} ⚡ BONUS SPEED RUN!`;
        progEl.classList.add('bonus');
      }
    }

    const textEl = $('speed-question-text');
    if (textEl) textEl.textContent = q.text;

    const visualEl = $('speed-question-visual');
    if (visualEl) visualEl.innerHTML = q.svg;

    const grid = $('speed-options-grid');
    if (!grid) return;
    grid.innerHTML = '';

    q.options.forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'speed-btn-option';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        if (speedAnsweringLocked || speedTimeRemaining <= 0) return;
        speedAnsweringLocked = true;

        const isCorrect = (opt === q.correctAnswer);
        if (q.topic) Mastery.record(q.topic, isCorrect, 'kilat');
        if (isCorrect) {
          btn.classList.add('correct');
          GameAudio.correct();
          speedCorrectCount++;
          speedCombo++;
          if (speedCombo > speedMaxCombo) speedMaxCombo = speedCombo;
          if (speedCombo >= 3) {
            speedTimeRemaining = Math.min(60, speedTimeRemaining + SPEED_COMBO_BONUS);
            showSpeedFloat(`+${SPEED_COMBO_BONUS}s 🔥`, 'bonus');
          }
          updateSpeedStatus();
        } else {
          btn.classList.add('wrong');
          grid.querySelectorAll('.speed-btn-option').forEach(b => {
            if (b.textContent === q.correctAnswer) b.classList.add('correct');
          });
          GameAudio.wrong();
          vibrate(90);
          speedCombo = 1;
          speedTimeRemaining = Math.max(0, speedTimeRemaining - SPEED_WRONG_PENALTY);
          showSpeedFloat(`−${SPEED_WRONG_PENALTY}s`, 'penalty');
          updateSpeedStatus();
          if (speedTimeRemaining <= 0) {
            speedQuestionTimeout = setTimeout(() => endSpeedGame(false), 450);
            return;
          }
        }

        speedQuestionIndex++;

        // Cek jika sudah menjawab hingga soal ke-25 (Selesai sebelum 60 detik!)
        if (speedQuestionIndex >= SPEED_TOTAL_QUESTIONS) {
          speedQuestionTimeout = setTimeout(() => {
            endSpeedGame(true);
          }, 250);
          return;
        }

        // Lanjut ke soal berikutnya
        const delay = isCorrect ? 200 : 450;
        speedQuestionTimeout = setTimeout(() => {
          if (speedTimeRemaining > 0) {
            loadSpeedQuestion(speedQuestionIndex);
          }
        }, delay);
      });
      grid.appendChild(btn);
    });
  }

  function showSpeedFloat(text, variant) {
    const wrap = document.querySelector('#speed-game-card .speed-timer-wrap');
    if (!wrap) return;
    const f = document.createElement('span');
    f.className = `speed-float ${variant}`;
    f.textContent = text;
    wrap.appendChild(f);
    setTimeout(() => f.remove(), 900);
  }

  function endSpeedGame(completedAll25 = false) {
    document.body.classList.remove('speed-playing');
    if (currentScreen !== 'speed') return;
    if (speedTimerInterval) {
      clearInterval(speedTimerInterval);
      speedTimerInterval = null;
    }
    if (speedQuestionTimeout) {
      clearTimeout(speedQuestionTimeout);
      speedQuestionTimeout = null;
    }

    const gameCard = $('speed-game-card');
    const resultCard = $('speed-result-card');
    if (gameCard) gameCard.classList.add('hidden');
    if (resultCard) resultCard.classList.remove('hidden');

    GameAudio.fanfare();

    // Waktu tempuh (detik) dihitung dari jam nyata sejak mulai (bonus/penalti waktu tidak mengacaukan rekor)
    const elapsed = Math.round((Date.now() - speedStartTs) / 1000);
    const finishTime = Math.max(1, elapsed);
    Achievements.onSpeedEnd(speedCorrectCount, speedMaxCombo);

    const titleEl = $('speed-result-title');
    const bannerEl = $('speed-time-record-banner');
    const finishTimeEl = $('speed-finish-time');
    const newHighNotice = $('speed-new-high');

    const statCorrect = $('speed-stat-correct');
    if (statCorrect) statCorrect.textContent = `${speedCorrectCount} / 25`;

    const statTime = $('speed-stat-time');
    if (statTime) statTime.textContent = `${finishTime}s`;

    const statCombo = $('speed-stat-combo');
    if (statCombo) statCombo.textContent = `x${speedMaxCombo}`;

    const tierBadge = $('speed-tier-badge');
    const mascotEl = $('speed-result-mascot');

    if (tierBadge) {
      if (completedAll25) tierBadge.textContent = '🌟 Legenda Kilat Geometri';
      else if (speedCorrectCount >= 20) tierBadge.textContent = '🏆 Insinyur Ahli Pythagoras';
      else if (speedCorrectCount >= 15) tierBadge.textContent = '📐 Arsitek Mahir';
      else if (speedCorrectCount >= 10) tierBadge.textContent = '🔨 Arsitek Muda';
      else if (speedCorrectCount >= 5) tierBadge.textContent = '👷 Asisten Arsitek';
      else tierBadge.textContent = '🌱 Murid Magang';
    }

    if (mascotEl) {
      mascotEl.innerHTML = GameEngine.getMascotSVG(speedCorrectCount >= 15 ? 'excited' : (speedCorrectCount >= 8 ? 'happy' : 'normal'), 80);
    }

    // Rekor: Kriteria 1 = Jumlah Soal Benar, Kriteria 2 = Waktu Tercepat
    const oldRec = getSpeedBestRecord();
    const isNew = isBetterRecord(speedCorrectCount, finishTime, oldRec);

    if (completedAll25) {
      if (titleEl) titleEl.textContent = '🎉 TAMAT 25 SOAL! ⚡';
      if (bannerEl) bannerEl.classList.remove('hidden');
      if (finishTimeEl) finishTimeEl.textContent = `${finishTime} Detik`;

      if (isNew) {
        setSpeedBestRecord({ correct: 25, time: finishTime, date: new Date().toLocaleDateString('id-ID') });
        if (newHighNotice) {
          newHighNotice.classList.remove('hidden');
          newHighNotice.innerHTML = `⚡ <strong>REKOR WAKTU TERCEPAT BARU!</strong><br>Selesai 25 soal sempurna dalam <strong>${finishTime} Detik</strong>! 🏆`;
        }
        GameEngine.startConfetti();
        setTimeout(() => GameEngine.stopConfetti(), 4000);
      } else {
        if (newHighNotice) {
          newHighNotice.classList.remove('hidden');
          newHighNotice.innerHTML = `Hebat! Waktu tempuh: <strong>${finishTime}s</strong> (Rekor Terbaikmu: <strong>${oldRec.time}s</strong>)`;
        }
      }
    } else {
      if (titleEl) titleEl.textContent = 'Waktu Habis! 🔔';
      if (bannerEl) bannerEl.classList.add('hidden');

      if (isNew) {
        setSpeedBestRecord({ correct: speedCorrectCount, time: finishTime, date: new Date().toLocaleDateString('id-ID') });
        if (newHighNotice) {
          newHighNotice.classList.remove('hidden');
          newHighNotice.innerHTML = `🎉 <strong>REKOR TERBAIK BARU!</strong><br>Berhasil <strong>${speedCorrectCount} Soal Benar</strong> dalam waktu <strong>${finishTime} Detik</strong>!`;
        }
        GameEngine.startConfetti();
        setTimeout(() => GameEngine.stopConfetti(), 3500);
      } else {
        if (newHighNotice) {
          if (oldRec && oldRec.correct > 0) {
            newHighNotice.classList.remove('hidden');
            newHighNotice.innerHTML = `Rekor Terbaikmu: <strong>${oldRec.correct} Soal Benar (${oldRec.time}s)</strong>`;
          } else {
            newHighNotice.classList.add('hidden');
          }
        }
      }
    }
  }

  /* ========================================================
     LATIHAN TOPIK, TES AWAL/AKHIR & RAPOR BELAJAR
     ======================================================== */
  const TEST_TOPICS = ['datar-dasar', 'segitiga', 'segiempat', 'gabungan', 'pyth-miring', 'pyth-tegak',
    'pyth-jenis', 'pyth-akar', 'lingkaran', 'busur-juring', 'ruang-datar', 'ruang-lengkung'];
  let quiz = null; // { mode, title, items:[{q, ok, given}], idx, answered, hintsUsed }

  function masteryChip(topicId) {
    const sc = Mastery.score(topicId);
    const lv = Mastery.level(sc);
    return `<span class="mastery-chip ${lv.cls}">${sc === null ? lv.label : `${lv.label} · ${sc}%`}</span>`;
  }

  function renderPractice() {
    const quick = $('practice-quick');
    const weak = Mastery.weakest(3);
    quick.innerHTML = `
      ${weak.length ? `<button class="quick-card quick-weak" data-quick="weak">
        <span class="quick-ico">🩹</span>
        <span class="quick-body"><b>Ulas Kelemahan</b><small>${weak.map(id => QB.topicInfo(id).title).join(' • ')}</small></span>
        <span class="quick-go">▶</span></button>` : ''}
      <button class="quick-card" data-quick="mix">
        <span class="quick-ico">🎲</span>
        <span class="quick-body"><b>Campuran Acak</b><small>5 soal dari berbagai topik</small></span>
        <span class="quick-go">▶</span></button>`;
    quick.querySelectorAll('[data-quick]').forEach(b => b.addEventListener('click', () => {
      GameAudio.click();
      const topics = b.dataset.quick === 'weak' ? weak : QB.TOPICS.map(t => t.id);
      startQuiz('practice', topics, b.dataset.quick === 'weak' ? 'Ulas Kelemahan' : 'Campuran Acak');
    }));

    const groups = {};
    QB.TOPICS.forEach(t => { (groups[t.group] = groups[t.group] || []).push(t); });
    $('practice-topics').innerHTML = Object.keys(groups).map(g => `
      <div class="topic-group-title">${g}</div>
      <div class="topic-list">
        ${groups[g].map(t => `<button class="topic-card" data-topic="${t.id}">
          <span class="topic-ico">${t.icon}</span>
          <span class="topic-body"><b>${t.title}</b>${masteryChip(t.id)}</span>
          <span class="quick-go">▶</span>
        </button>`).join('')}
      </div>`).join('');
    $('practice-topics').querySelectorAll('[data-topic]').forEach(b => b.addEventListener('click', () => {
      GameAudio.click();
      const t = QB.topicInfo(b.dataset.topic);
      startQuiz('practice', [t.id], t.title);
    }));
  }

  /** Mulai kuis: mode 'practice' (5 soal, ada bantuan & pembahasan langsung) atau 'pre'/'post' (12 soal tes) */
  function startQuiz(mode, topics, title) {
    const items = [];
    if (mode === 'practice') {
      for (let i = 0; i < 5; i++) items.push({ q: QB.generate(topics[i % topics.length]) });
      if (topics.length > 1) items.sort(() => Math.random() - 0.5);
    } else {
      TEST_TOPICS.forEach(t => items.push({ q: QB.generate(t) }));
    }
    quiz = { mode, title, items, idx: 0, answered: false, hintsUsed: 0, mcqOrder: [] };
    showScreen('quiz', { title: mode === 'practice' ? `Latihan: ${title}` : (mode === 'pre' ? 'Tes Awal' : 'Tes Akhir') });
  }

  function renderQuiz() {
    const area = $('quiz-area');
    if (!quiz) { showScreen('practice'); return; }
    if (quiz.idx >= quiz.items.length) { renderQuizSummary(area); return; }
    const item = quiz.items[quiz.idx];
    const q = item.q;
    const isTest = quiz.mode !== 'practice';
    const info = QB.topicInfo(q.topic);
    quiz.answered = false;
    quiz.hintsUsed = 0;
    quiz.mcqOrder = q.type === 'mcq' ? shuffledIndices(q.options.length) : [];
    const pct = Math.round((quiz.idx / quiz.items.length) * 100);
    area.innerHTML = `
      <div class="quiz-top">
        <div class="quiz-progress-label">Soal ${quiz.idx + 1} dari ${quiz.items.length}${isTest ? ' • Tes tanpa bantuan' : ''}</div>
        <div class="quiz-progress"><div style="width:${pct}%"></div></div>
        <span class="challenge-goal">${info.icon} ${info.title}</span>
      </div>
      ${q.shape && q.shape !== 'none' ? `<div class="challenge-visual">${GameEngine.renderShapeSVG(q)}</div>` : ''}
      <div class="challenge-question">${ttsButtonHtml()}<div>${q.question}</div></div>
      ${q.type === 'mcq' ? renderMCQOptions(q.options, quiz.mcqOrder) : `<div class="challenge-input-area">${answerInputHtml(q.unit, 'quiz-input')}<button class="btn btn-primary" id="quiz-submit">Periksa Jawaban</button></div>`}
      <div id="quiz-hint-area"></div>
      <div id="quiz-result"></div>
      ${isTest ? '' : '<div class="challenge-actions"><button class="btn btn-sm btn-hint" id="quiz-hint">💡 Bantuan (1/3)</button></div>'}
    `;
    bindTTS(area, q.question);
    bindKeypad(area);
    area.querySelectorAll('.mcq-option').forEach(b => b.addEventListener('click', () => submitQuiz(parseInt(b.dataset.index, 10), b)));
    const sub = $('quiz-submit');
    const inp = $('quiz-input');
    if (sub) sub.addEventListener('click', () => submitQuiz());
    if (inp) {
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitQuiz(); });
      setTimeout(() => inp.focus(), 300);
    }
    const hb = $('quiz-hint');
    if (hb) hb.addEventListener('click', () => {
      const h = q.hints[quiz.hintsUsed];
      if (!h) return;
      GameAudio.hintSound();
      $('quiz-hint-area').innerHTML = `<div class="hint-popup"><div class="hint-label">💡 ${h.tier}</div>${h.text}</div>`;
      quiz.hintsUsed++;
      if (quiz.hintsUsed >= q.hints.length) { hb.disabled = true; hb.textContent = '💡 Semua bantuan terbuka'; }
      else hb.textContent = `💡 Bantuan (${quiz.hintsUsed + 1}/3)`;
    });
  }

  function correctAnswerText(q) {
    if (q.type === 'mcq') return q.options[q.correctIndex].text;
    if (q.answerText) return q.answerText;
    return `${QB.fmt(q.answer)}${q.unit ? ' ' + q.unit : ''}`;
  }

  function submitQuiz(mcqIdx, btn) {
    if (!quiz || quiz.answered || GameEngine.isSubmitLocked()) return;
    const item = quiz.items[quiz.idx];
    const q = item.q;
    let ok;
    if (q.type === 'mcq') {
      ok = mcqIdx === q.correctIndex;
      item.given = q.options[mcqIdx].text;
      document.querySelectorAll('#quiz-area .mcq-option').forEach(b => {
        b.disabled = true;
        if (parseInt(b.dataset.index, 10) === q.correctIndex && quiz.mode === 'practice') b.classList.add('correct');
      });
      if (btn) btn.classList.add(ok ? 'correct' : (quiz.mode === 'practice' ? 'wrong' : 'selected'));
    } else {
      const inp = $('quiz-input');
      const r = GameEngine.validateInput(inp.value);
      if (!r.valid) {
        inp.classList.add('error');
        setTimeout(() => inp.classList.remove('error'), 600);
        $('quiz-hint-area').innerHTML = `<div class="hint-popup" style="border-color:#E74C3C"><div class="hint-label" style="color:#E74C3C">⚠️ ${r.error}</div></div>`;
        return;
      }
      GameEngine.lockSubmit();
      ok = GameEngine.checkAnswer(r.value, q.answer, q.tol);
      item.given = inp.value;
      inp.disabled = true;
      const sb = $('quiz-submit'); if (sb) sb.classList.add('hidden');
      document.querySelectorAll('#quiz-area .keypad-row').forEach(k => k.classList.add('hidden'));
    }
    item.ok = ok;
    quiz.answered = true;
    const qh = $('quiz-hint'); if (qh) qh.classList.add('hidden');
    Mastery.record(q.topic, ok, quiz.mode === 'practice' ? 'latihan' : 'tes');
    if (ok) GameAudio.correct(); else { GameAudio.wrong(); vibrate(80); }

    const res = $('quiz-result');
    const last = quiz.idx === quiz.items.length - 1;
    if (quiz.mode === 'practice') {
      res.innerHTML = `<div class="quiz-feedback ${ok ? 'ok' : 'bad'}">
          <div class="quiz-feedback-title">${ok ? '✅ Benar!' : '❌ Belum tepat'}</div>
          ${ok ? '' : `<div>Jawaban benar: <b>${correctAnswerText(q)}</b></div>`}
          ${!ok && q.type === 'mcq' && q.feedbackByOption && q.feedbackByOption[mcqIdx] ? `<div class="quiz-why">${q.feedbackByOption[mcqIdx]}</div>` : ''}
          ${renderSolutionHtml(q.solution, !ok)}
          <button class="btn btn-primary" id="quiz-next">${last ? 'Lihat Hasil 🏁' : 'Soal Berikutnya →'}</button>
        </div>`;
    } else {
      res.innerHTML = `<div class="quiz-feedback neutral"><div>Jawaban tersimpan.</div>
          <button class="btn btn-primary" id="quiz-next">${last ? 'Selesai & Lihat Nilai 🏁' : 'Soal Berikutnya →'}</button></div>`;
    }
    const nb = $('quiz-next');
    nb.addEventListener('click', () => { GameAudio.click(); quiz.idx++; renderQuiz(); $('screen-quiz').scrollTop = 0; });
    setTimeout(() => nb.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  }

  function renderQuizSummary(area) {
    const total = quiz.items.length;
    const correct = quiz.items.filter(i => i.ok).length;
    const pct = Math.round((correct / total) * 100);
    let extra = '';
    if (quiz.mode === 'pre' || quiz.mode === 'post') {
      const byTopic = {};
      quiz.items.forEach(i => { byTopic[i.q.topic] = i.ok ? 1 : 0; });
      Mastery.saveTest(quiz.mode, { correct, total, date: new Date().toLocaleDateString('id-ID'), byTopic });
      const pre = Mastery.tests().pre;
      if (quiz.mode === 'post' && pre) {
        const d = pct - Math.round((pre.correct / pre.total) * 100);
        extra = `<div class="test-compare">Tes Awal: <b>${Math.round((pre.correct / pre.total) * 100)}</b> → Tes Akhir: <b>${pct}</b>
          <span class="delta ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)} poin</span></div>`;
      }
      if (pct >= 80) Achievements.checkProgress();
    }
    const mascot = pct >= 80 ? 'excited' : pct >= 50 ? 'happy' : 'normal';
    area.innerHTML = `
      <div class="quiz-summary">
        <div style="width:96px;height:110px;margin:0 auto">${GameEngine.getMascotSVG(mascot, 96)}</div>
        <h2>${quiz.mode === 'practice' ? 'Latihan Selesai!' : (quiz.mode === 'pre' ? 'Tes Awal Selesai!' : 'Tes Akhir Selesai!')}</h2>
        <div class="quiz-score"><b>${correct}</b>/${total} benar <span>(${pct})</span></div>
        ${extra}
        <p class="quiz-summary-msg">${pct >= 80 ? 'Luar biasa! Pemahamanmu sudah kuat.' : pct >= 50 ? 'Bagus! Pelajari pembahasan soal yang salah agar makin mahir.' : 'Tidak apa-apa! Baca pembahasan di bawah dan coba latihan topiknya lagi.'}</p>
        <div class="quiz-review">
          ${quiz.items.map((i, n) => `<details class="review-item ${i.ok ? 'ok' : 'bad'}">
            <summary><span>${i.ok ? '✅' : '❌'}</span> Soal ${n + 1}: ${QB.topicInfo(i.q.topic).title}</summary>
            <div class="review-q">${i.q.question}</div>
            <div>Jawabanmu: <b>${i.given || '-'}</b> • Kunci: <b>${correctAnswerText(i.q)}</b></div>
            ${renderSolutionHtml(i.q.solution, true)}
          </details>`).join('')}
        </div>
        <div class="result-buttons">
          ${quiz.mode === 'practice' ? '<button class="btn btn-accent" id="quiz-again">🔄 Soal Baru</button>' : ''}
          <button class="btn btn-primary" id="quiz-report">📊 Lihat Rapor</button>
          <button class="btn btn-outline" id="quiz-back">${quiz.mode === 'practice' ? '🎯 Pilih Topik' : '🏠 Beranda'}</button>
        </div>
      </div>`;
    if (pct >= 80) { GameEngine.startConfetti(); setTimeout(() => GameEngine.stopConfetti(), 2500); }
    GameAudio.levelComplete();
    const topics = [...new Set(quiz.items.map(i => i.q.topic))];
    const again = $('quiz-again');
    if (again) again.addEventListener('click', () => { GameAudio.click(); startQuiz('practice', topics, quiz.title); });
    $('quiz-report').addEventListener('click', () => { GameAudio.click(); showScreen('report'); });
    $('quiz-back').addEventListener('click', () => { GameAudio.click(); showScreen(quiz.mode === 'practice' ? 'practice' : 'menu'); });
  }

  function renderReport() {
    const area = $('report-area');
    const tests = Mastery.tests();
    const pctOf = (r) => (r ? Math.round((r.correct / r.total) * 100) : null);
    const pre = pctOf(tests.pre), post = pctOf(tests.post);
    const groups = {};
    QB.TOPICS.forEach(t => { (groups[t.group] = groups[t.group] || []).push(t); });
    const weak = Mastery.weakest(3);
    area.innerHTML = `
      <div class="page-head">
        <h2 class="page-title">📊 Rapor Belajar</h2>
        <p class="page-sub">Profil: <b>${Profile.active().name}</b> • ${GameEngine.getTotalCompleted()}/25 misi • ${GameEngine.getTotalStars()} ⭐</p>
      </div>
      <div class="test-cards">
        <div class="test-card">
          <div class="test-card-label">🧪 Tes Awal</div>
          <div class="test-card-score">${pre === null ? '—' : pre}</div>
          <div class="test-card-date">${tests.pre ? `${tests.pre.correct}/${tests.pre.total} benar • ${tests.pre.date}` : 'Belum dikerjakan'}</div>
          <button class="btn btn-sm btn-outline" data-test="pre">${tests.pre ? 'Ulangi' : 'Mulai'} (12 soal)</button>
        </div>
        <div class="test-card">
          <div class="test-card-label">🏁 Tes Akhir</div>
          <div class="test-card-score">${post === null ? '—' : post}</div>
          <div class="test-card-date">${tests.post ? `${tests.post.correct}/${tests.post.total} benar • ${tests.post.date}` : 'Kerjakan setelah banyak berlatih'}</div>
          <button class="btn btn-sm btn-outline" data-test="post">${tests.post ? 'Ulangi' : 'Mulai'} (12 soal)</button>
        </div>
      </div>
      ${pre !== null && post !== null ? `<div class="test-compare">Peningkatan nilai: <span class="delta ${post - pre >= 0 ? 'up' : 'down'}">${post - pre >= 0 ? '▲' : '▼'} ${Math.abs(post - pre)} poin</span></div>` : ''}
      ${weak.length ? `<button class="quick-card quick-weak" id="report-weak"><span class="quick-ico">🩹</span><span class="quick-body"><b>Rekomendasi: Ulas Kelemahan</b><small>${weak.map(id => QB.topicInfo(id).title).join(' • ')}</small></span><span class="quick-go">▶</span></button>` : ''}
      <div class="topic-group-title">Penguasaan per Topik</div>
      ${Object.keys(groups).map(g => `
        <div class="mastery-group">
          <div class="mastery-group-name">${g}</div>
          ${groups[g].map(t => {
            const sc = Mastery.score(t.id), st = Mastery.stats(t.id), lv = Mastery.level(sc);
            return `<div class="mastery-row">
              <span class="topic-ico sm">${t.icon}</span>
              <div class="mastery-info">
                <div class="mastery-name">${t.title}</div>
                <div class="mastery-bar ${lv.cls}"><div style="width:${sc || 0}%"></div></div>
                <div class="mastery-meta">${st.a ? `${st.c}/${st.a} benar • ${lv.label}` : 'Belum dicoba'}</div>
              </div>
              <button class="btn-mini" data-practice="${t.id}">Latih</button>
            </div>`;
          }).join('')}
        </div>`).join('')}
      <div class="report-actions">
        <button class="btn btn-outline" id="report-export">⬇️ Unduh Rapor (CSV untuk guru)</button>
      </div>`;
    area.querySelectorAll('[data-test]').forEach(b => b.addEventListener('click', () => {
      GameAudio.click();
      startQuiz(b.dataset.test, TEST_TOPICS, b.dataset.test === 'pre' ? 'Tes Awal' : 'Tes Akhir');
    }));
    area.querySelectorAll('[data-practice]').forEach(b => b.addEventListener('click', () => {
      GameAudio.click();
      startQuiz('practice', [b.dataset.practice], QB.topicInfo(b.dataset.practice).title);
    }));
    const wb = $('report-weak');
    if (wb) wb.addEventListener('click', () => { GameAudio.click(); startQuiz('practice', weak, 'Ulas Kelemahan'); });
    $('report-export').addEventListener('click', () => {
      GameAudio.click();
      try {
        const blob = new Blob(['\uFEFF' + Mastery.exportCSV()], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `rapor-arsitek-cilik-${Profile.active().name.replace(/\s+/g, '-')}.csv`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        showToast('<span class="toast-icon">📄</span><div>Rapor diunduh. Buka dengan Excel/Spreadsheet.</div>');
      } catch (e) {
        showToast('<span class="toast-icon">⚠️</span><div>Perangkat ini tidak mendukung unduhan.</div>');
      }
    });
  }

  /** Banner tes di Beranda: ajak Tes Awal di awal, dan Tes Akhir setelah banyak misi */
  function renderTestBanner() {
    const el = $('home-test-banner');
    if (!el) return;
    const t = Mastery.tests();
    let html = '';
    if (!t.pre) {
      html = `<span class="tb-ico">🧪</span><span class="tb-body"><b>Ikuti Tes Awal dulu (12 soal)</b><small>Agar peningkatan belajarmu bisa diukur di Rapor.</small></span><button class="btn btn-sm btn-primary" data-banner="pre">Mulai</button>`;
    } else if (!t.post && GameEngine.getTotalCompleted() >= 10) {
      html = `<span class="tb-ico">🏁</span><span class="tb-body"><b>Saatnya Tes Akhir!</b><small>Bandingkan dengan nilai Tes Awal (${Math.round((t.pre.correct / t.pre.total) * 100)}).</small></span><button class="btn btn-sm btn-primary" data-banner="post">Mulai</button>`;
    }
    el.innerHTML = html;
    el.classList.toggle('hidden', !html);
    const b = el.querySelector('[data-banner]');
    if (b) b.addEventListener('click', () => { GameAudio.click(); startQuiz(b.dataset.banner, TEST_TOPICS, ''); });
  }

  /* --- Sound Toggle --- */
  function toggleSound() {
    GameAudio.init();
    const isOn = GameAudio.toggle();
    btnSound.textContent = isOn ? '🔊' : '🔇';
    GameEngine.saveGame();
  }

  /* --- Initialization --- */
  function init() {
    // Load saved progress
    GameEngine.loadGame();

    // Keep header score in sync
    if (headerScore) {
      headerScore.textContent = `⭐ ${GameEngine.getTotalStars()}/75`;
    }

    // Sound button state
    btnSound.textContent = GameAudio.isOn() ? '🔊' : '🔇';

    // Global audio unlock on first user gesture (Safari & mobile best practice)
    window.addEventListener('pointerdown', () => {
      GameAudio.init();
      GameAudio.resume();
    }, { once: true });

    // Event listeners
    headerBack.addEventListener('click', goBack);
    btnSound.addEventListener('click', () => { GameAudio.init(); toggleSound(); });

    // Menu buttons
    $('btn-play').addEventListener('click', () => { GameAudio.click(); showScreen('world'); });
    $('btn-lab').addEventListener('click', () => { GameAudio.click(); showScreen('lab'); });
    $('btn-speed').addEventListener('click', () => { GameAudio.click(); showScreen('speed'); });
    $('btn-formula').addEventListener('click', () => { GameAudio.click(); showScreen('formula'); });
    $('btn-about').addEventListener('click', () => { GameAudio.click(); showScreen('about'); });
    document.querySelectorAll('#bottom-nav .nav-item').forEach(b => {
      b.addEventListener('click', () => {
        const target = b.dataset.nav;
        if (target === currentScreen) return;
        GameAudio.click();
        showScreen(target);
      });
    });
    const btnPractice = $('btn-practice');
    if (btnPractice) btnPractice.addEventListener('click', () => { GameAudio.click(); showScreen('practice'); });
    const btnReport = $('btn-report');
    if (btnReport) btnReport.addEventListener('click', () => { GameAudio.click(); showScreen('report'); });
    const btnBadges = $('btn-badges');
    if (btnBadges) btnBadges.addEventListener('click', () => { GameAudio.click(); showScreen('badges'); });
    bindSettings();
    document.body.classList.toggle('large-text', !!Profile.getSetting('largeText'));
    const btnReset = $('btn-reset-progress');
    if (btnReset) btnReset.addEventListener('click', () => { GameAudio.click(); resetAllProgress(); });

    // Tombol Back perangkat (Android/browser): kembali satu layar, bukan keluar dari game
    window.addEventListener('popstate', () => {
      historyArmed = false;
      if (overlayOpen() && currentScreen !== 'challenge') {
        closeAllOverlays();
        try { history.pushState({ arsitek: true }, ''); historyArmed = true; } catch (e) { /* abaikan */ }
      } else if (currentScreen !== 'menu' && currentScreen !== 'splash') {
        goBack(); // showScreen() akan memasang ulang entri riwayat
      }
      // di menu utama: biarkan browser keluar/kembali seperti biasa
    });

    // Lencana yang mungkin sudah layak (mis. progres lama sebelum fitur lencana ada)
    setTimeout(() => Achievements.checkProgress(), 1500);

    // Story continue
    $('btn-story-continue').addEventListener('click', () => { GameAudio.click(); startChallenge(); });

    // Result buttons
    $('btn-retry').addEventListener('click', () => { GameAudio.click(); startChallenge(); });
    $('btn-next-level').addEventListener('click', () => {
      GameAudio.click();
      // Move to next level
      if (selectedLevel < 4) {
        selectedLevel++;
      } else if (selectedWorld < GAME_DATA.worldStories.length - 1) {
        selectedWorld++;
        selectedLevel = 0;
      } else {
        // Last level of the entire game reached!
        showScreen('world');
        return;
      }
      // Check if unlocked
      if (GameEngine.isLevelUnlocked(selectedWorld, selectedLevel)) {
        currentLevelData = GameEngine.getLevelData(selectedWorld, selectedLevel);
        if (selectedLevel === 0 && GameEngine.getWorldProgress(selectedWorld) === 0) {
          showScreen('story');
        } else {
          startChallenge();
        }
      } else {
        showScreen('level');
      }
    });
    $('btn-result-menu').addEventListener('click', () => { GameAudio.click(); showScreen('level'); });

    // Init splash
    initSplash();

    // Handle resize for confetti canvas
    window.addEventListener('resize', () => {
      const canvas = $('confetti-canvas');
      if (canvas) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
    });
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
