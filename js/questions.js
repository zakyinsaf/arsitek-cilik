/* ======================================
   BANK SOAL ACAK — dipakai oleh Petualangan, Latihan Topik,
   Tes Awal/Akhir, dan Ujian Kilat.
   Setiap soal: { topic, type: 'input'|'mcq', question, shape, shapeParams,
   answer, unit, tol, options, correctIndex, feedbackByOption,
   hints[], solution[], feedbackWrong() }
   ====================================== */
const QB = (() => {
  /* --- Utilitas --- */
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const round2 = (n) => Math.round(n * 100) / 100;
  /** Format angka gaya Indonesia (koma desimal, maks 2 angka) */
  const fmt = (n) => String(round2(n)).replace('.', ',');

  /** Sederhanakan √n menjadi k√r */
  function simplifySqrt(n) {
    let k = 1, r = n;
    for (let i = Math.floor(Math.sqrt(n)); i > 1; i--) {
      if (n % (i * i) === 0) { k = i; r = n / (i * i); break; }
    }
    return { k, r, text: r === 1 ? `${k}` : (k === 1 ? `√${r}` : `${k}√${r}`) };
  }

  /** Bangun opsi pilihan ganda: jawaban benar di indeks 0 (diacak saat tampil) */
  function mcq(correct, distractors, unit = '') {
    const u = unit ? ` ${unit}` : '';
    const options = [{ text: `${fmt(correct)}${u}`, value: correct }];
    const fb = [''];
    const seen = new Set([round2(correct)]);
    distractors.forEach(d => {
      if (options.length >= 4 || !(d.v > 0) || seen.has(round2(d.v))) return;
      seen.add(round2(d.v));
      options.push({ text: `${fmt(d.v)}${u}`, value: d.v });
      fb.push(d.fb);
    });
    let k = 1;
    while (options.length < 4) {
      const v = round2(correct + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.max(1, Math.round(correct * 0.1)));
      k++;
      if (v <= 0 || seen.has(v)) continue;
      seen.add(v);
      options.push({ text: `${fmt(v)}${u}`, value: v });
      fb.push('Periksa kembali langkah perhitunganmu, lalu coba lagi.');
    }
    return { options, correctIndex: 0, feedbackByOption: fb };
  }
  /** Opsi teks (bukan angka) */
  function mcqText(correctText, wrongs) {
    const options = [{ text: correctText, value: correctText }, ...wrongs.map(w => ({ text: w.t, value: w.t }))];
    return { options, correctIndex: 0, feedbackByOption: ['', ...wrongs.map(w => w.fb)] };
  }

  function hints(konsep, rumus, langkah) {
    return [
      { tier: 'Konsep', text: konsep },
      { tier: 'Rumus', text: rumus },
      { tier: 'Langkah', text: langkah }
    ];
  }

  const TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20], [7, 24, 25], [15, 20, 25], [10, 24, 26], [20, 21, 29], [12, 35, 37], [9, 40, 41]];
  const pickTriple = (maxC = 30) => pick(TRIPLES.filter(t => t[2] <= maxC));

  /* --- Konteks lokal Aceh --- */
  const ACEH = {
    rumah: ['Rumoh Aceh', 'rumah panggung di Aceh Besar', 'balai pengajian (meunasah)'],
    gedung: ['Museum Tsunami Aceh', 'Masjid Raya Baiturrahman', 'gedung sekolah di Banda Aceh'],
    taman: ['Taman Sari Banda Aceh', 'Taman Putroe Phang', 'halaman Gunongan'],
    pantai: ['Pantai Lampuuk', 'Pelabuhan Ulee Lheue', 'Pantai Lhoknga']
  };

  /* ============ TOPIK ============ */
  const TOPICS = [
    { id: 'datar-dasar', icon: '🟩', title: 'Persegi & Persegi Panjang', group: 'Bangun Datar' },
    { id: 'segitiga', icon: '🔺', title: 'Luas Segitiga', group: 'Bangun Datar' },
    { id: 'segiempat', icon: '🔷', title: 'Trapesium, Jajargenjang, Belah Ketupat & Layang-layang', group: 'Bangun Datar' },
    { id: 'gabungan', icon: '🧩', title: 'Bangun Datar Gabungan', group: 'Bangun Datar' },
    { id: 'pyth-miring', icon: '📐', title: 'Pythagoras: Mencari Sisi Miring', group: 'Teorema Pythagoras' },
    { id: 'pyth-tegak', icon: '📏', title: 'Pythagoras: Mencari Sisi Tegak', group: 'Teorema Pythagoras' },
    { id: 'pyth-jenis', icon: '🔍', title: 'Tripel & Jenis Segitiga', group: 'Teorema Pythagoras' },
    { id: 'pyth-akar', icon: '√', title: 'Pythagoras Bentuk Akar', group: 'Teorema Pythagoras' },
    { id: 'pyth-istimewa', icon: '📐', title: 'Segitiga Siku-siku Istimewa (45°, 30°-60°)', group: 'Teorema Pythagoras' },
    { id: 'pyth-koordinat', icon: '📍', title: 'Jarak Dua Titik pada Koordinat', group: 'Teorema Pythagoras' },
    { id: 'lingkaran', icon: '⭕', title: 'Keliling & Luas Lingkaran', group: 'Lingkaran' },
    { id: 'busur-juring', icon: '🍕', title: 'Panjang Busur & Luas Juring', group: 'Lingkaran' },
    { id: 'ruang-datar', icon: '📦', title: 'Kubus, Balok, Prisma & Limas', group: 'Bangun Ruang' },
    { id: 'ruang-lengkung', icon: '🥫', title: 'Tabung, Kerucut & Bola', group: 'Bangun Ruang' },
    { id: 'satuan', icon: '🔁', title: 'Konversi Satuan', group: 'Pengukuran' }
  ];

  const G = {};

  /* --- Bangun datar dasar --- */
  G['datar-dasar'] = () => {
    const v = ri(0, 3);
    if (v === 0) {
      const s = ri(4, 20);
      return {
        type: 'input', unit: 'm²', answer: s * s, shape: 'square', shapeParams: { side: s, labels: { s: `s = ${s} m` } },
        question: `Lantai ${pick(ACEH.rumah)} berbentuk persegi dengan sisi <b>${s} m</b>. Berapa luas lantainya?`,
        hints: hints('Luas persegi mengukur bidang di dalam 4 sisi yang sama panjang.', 'L = s × s', `L = ${s} × ${s}`),
        solution: [`Diketahui: s = ${s} m`, 'Rumus: L = s × s', `L = ${s} × ${s} = ${s * s} m²`]
      };
    }
    if (v === 1) {
      const p = ri(8, 25), l = ri(4, p - 2);
      return {
        type: 'input', unit: 'm²', answer: p * l, shape: 'rectangle', shapeParams: { width: p, height: l, labels: { p: `${p} m`, l: `${l} m` } },
        question: `Halaman ${pick(ACEH.gedung)} berbentuk persegi panjang ${p} m × ${l} m. Berapa luas halaman tersebut?`,
        hints: hints('Luas persegi panjang = bidang di dalam panjang dan lebar.', 'L = p × l', `L = ${p} × ${l}`),
        solution: [`Diketahui: p = ${p} m, l = ${l} m`, 'Rumus: L = p × l', `L = ${p} × ${l} = ${p * l} m²`]
      };
    }
    if (v === 2) {
      const p = ri(10, 30), l = ri(5, p - 3), k = 2 * (p + l);
      return {
        type: 'mcq', unit: 'm', answer: k, shape: 'rectangle', shapeParams: { width: p, height: l, labels: { p: `${p} m`, l: `${l} m` }, showPerimeter: true },
        question: `Kebun di samping ${pick(ACEH.rumah)} berukuran <b>${p} m × ${l} m</b> akan dipagari keliling. Berapa panjang pagar yang dibutuhkan?`,
        ...mcq(k, [
          { v: p + l, fb: `${p + l} m baru p + l. Pagar mengelilingi 2 sisi panjang dan 2 sisi lebar.` },
          { v: p * l, fb: `${p * l} adalah luas (p × l), bukan keliling.` },
          { v: 2 * p + l, fb: 'Satu sisi lebar terlupa. Keliling = 2 × (p + l).' }
        ], 'm'),
        hints: hints('Keliling = total panjang garis tepi bangun.', 'K = 2 × (p + l)', `K = 2 × (${p} + ${l})`),
        solution: [`Diketahui: p = ${p} m, l = ${l} m`, 'Rumus: K = 2 × (p + l)', `K = 2 × ${p + l} = ${k} m`]
      };
    }
    const s = ri(5, 18), K = 4 * s;
    return {
      type: 'input', unit: 'm²', answer: s * s, shape: 'square', shapeParams: { side: s, labels: { s: 's = ?', k: `K = ${K} m` } },
      question: `Sebuah petak sawah persegi memiliki keliling <b>${K} m</b>. Berapa luasnya?`,
      hints: hints('Cari panjang sisi dulu dari keliling, lalu hitung luas.', 'K = 4 × s → s = K ÷ 4; L = s²', `s = ${K} ÷ 4 = ${s}. Lalu L = ${s} × ${s}`),
      solution: [`Diketahui: K = ${K} m`, `s = K ÷ 4 = ${K} ÷ 4 = ${s} m`, `L = s × s = ${s} × ${s} = ${s * s} m²`]
    };
  };

  /* --- Segitiga --- */
  G['segitiga'] = () => {
    const a = 2 * ri(2, 10), t = ri(3, 14), L = (a * t) / 2;
    if (Math.random() < 0.5) {
      return {
        type: 'mcq', unit: 'm²', answer: L, shape: 'triangle', shapeParams: { base: a, height: t },
        question: `Bidang atap segitiga ${pick(ACEH.rumah)} memiliki alas <b>${a} m</b> dan tinggi <b>${t} m</b>. Berapa luas bidang atap itu?`,
        ...mcq(L, [
          { v: a * t, fb: `${a * t} adalah alas × tinggi tanpa dibagi 2. Ingat faktor ½!` },
          { v: a + t, fb: 'Alas dan tinggi harus dikalikan, bukan dijumlahkan.' },
          { v: (a + t) * 2, fb: 'Itu mirip rumus keliling, bukan luas.' }
        ], 'm²'),
        hints: hints('Segitiga adalah setengah dari persegi panjang dengan alas dan tinggi yang sama.', 'L = ½ × a × t', `L = ½ × ${a} × ${t}`),
        solution: [`Diketahui: a = ${a} m, t = ${t} m`, 'Rumus: L = ½ × a × t', `L = ½ × ${a} × ${t} = ${L} m²`]
      };
    }
    return {
      type: 'input', unit: 'm', answer: t, shape: 'triangle', shapeParams: { base: a, height: t },
      question: `Sebuah segitiga memiliki luas <b>${L} m²</b> dan alas <b>${a} m</b>. Berapa tingginya?`,
      hints: hints('Balik rumus luas untuk mencari tinggi.', 'L = ½ × a × t → t = 2L ÷ a', `t = 2 × ${L} ÷ ${a}`),
      solution: [`Diketahui: L = ${L} m², a = ${a} m`, 't = 2 × L ÷ a', `t = ${2 * L} ÷ ${a} = ${t} m`]
    };
  };

  /* --- Segiempat lainnya --- */
  G['segiempat'] = () => {
    const v = ri(0, 3);
    if (v === 0) {
      const a = ri(3, 10), b = a + ri(2, 8); let t = ri(2, 9);
      if (((a + b) * t) % 2) t++;
      const L = ((a + b) * t) / 2;
      return {
        type: 'input', unit: 'm²', answer: L, shape: 'trapezoid', shapeParams: { topSide: a, bottomSide: b, height: t, labels: { a: `${a} m`, b: `${b} m`, t: `t = ${t} m` } },
        question: `Atap kanopi berbentuk trapesium dengan sisi sejajar <b>${a} m</b> dan <b>${b} m</b>, tinggi <b>${t} m</b>. Berapa luasnya?`,
        hints: hints('Jumlahkan kedua sisi sejajar terlebih dahulu.', 'L = ½ × (a + b) × t', `L = ½ × (${a} + ${b}) × ${t}`),
        solution: [`Diketahui: a = ${a}, b = ${b}, t = ${t}`, 'L = ½ × (a + b) × t', `L = ½ × ${a + b} × ${t} = ${L} m²`]
      };
    }
    if (v === 1) {
      const a = ri(5, 15), t = ri(3, 12);
      return {
        type: 'mcq', unit: 'm²', answer: a * t, shape: 'parallelogram', shapeParams: { base: a, height: t },
        question: `Dinding hiasan berbentuk jajargenjang dengan alas <b>${a} m</b> dan tinggi <b>${t} m</b>. Berapa luasnya?`,
        ...mcq(a * t, [
          { v: (a * t) / 2, fb: 'Jajargenjang tidak memakai faktor ½. Itu rumus segitiga.' },
          { v: 2 * (a + t), fb: 'Itu bukan luas. Luas jajargenjang = alas × tinggi.' },
          { v: a + t, fb: 'Alas dan tinggi dikalikan, bukan dijumlahkan.' }
        ], 'm²'),
        hints: hints('Jajargenjang bisa "digeser" menjadi persegi panjang.', 'L = a × t', `L = ${a} × ${t}`),
        solution: [`Diketahui: a = ${a} m, t = ${t} m`, 'L = a × t', `L = ${a} × ${t} = ${a * t} m²`]
      };
    }
    const d1 = 2 * ri(3, 10), d2 = 2 * ri(4, 12), L = (d1 * d2) / 2;
    const kite = v === 3;
    return {
      type: 'input', unit: 'cm²', answer: L, shape: kite ? 'kite' : 'rhombus', shapeParams: { d1, d2, labels: { d1: `d₁ = ${d1} cm`, d2: `d₂ = ${d2} cm` } },
      question: kite
        ? `Hiasan layang-layang untuk festival di ${pick(ACEH.pantai)} memiliki diagonal <b>${d1} cm</b> dan <b>${d2} cm</b>. Berapa luasnya?`
        : `Ornamen jendela belah ketupat pada ${pick(ACEH.gedung)} memiliki diagonal <b>${d1} cm</b> dan <b>${d2} cm</b>. Berapa luasnya?`,
      hints: hints('Kedua diagonal saling tegak lurus.', 'L = ½ × d₁ × d₂', `L = ½ × ${d1} × ${d2}`),
      solution: [`Diketahui: d₁ = ${d1} cm, d₂ = ${d2} cm`, 'L = ½ × d₁ × d₂', `L = ½ × ${d1} × ${d2} = ${L} cm²`]
    };
  };

  /* --- Gabungan --- */
  G['gabungan'] = () => {
    if (Math.random() < 0.5) {
      const w = 2 * ri(2, 6), h = ri(3, 8), th = ri(2, 6);
      const Lr = w * h, Lt = (w * th) / 2;
      return {
        type: 'input', unit: 'm²', answer: Lr + Lt, shape: 'composite_rect_tri', shapeParams: { rectW: w, rectH: h, triBase: w, triH: th },
        question: `Dinding depan ${pick(ACEH.rumah)} terdiri dari persegi panjang <b>${w} m × ${h} m</b> dan segitiga di atasnya (alas <b>${w} m</b>, tinggi <b>${th} m</b>). Berapa total luasnya?`,
        hints: hints('Pecah menjadi bangun sederhana, hitung masing-masing, lalu jumlahkan.', 'L = (p × l) + (½ × a × t)', `L = ${Lr} + ${Lt}`),
        solution: [`Persegi panjang: ${w} × ${h} = ${Lr} m²`, `Segitiga: ½ × ${w} × ${th} = ${Lt} m²`, `Total = ${Lr} + ${Lt} = ${Lr + Lt} m²`]
      };
    }
    const a = ri(4, 8), b = a + ri(2, 6); let t = ri(4, 8);
    if (((a + b) * t) % 2) t++;
    const trap = ((a + b) * t) / 2, s = ri(1, 3);
    return {
      type: 'mcq', unit: 'm²', answer: trap - s * s, shape: 'composite_trap_sq', shapeParams: { topSide: a, bottomSide: b, height: t, holeSide: s },
      question: `Taman trapesium (sisi sejajar <b>${a} m</b> dan <b>${b} m</b>, tinggi <b>${t} m</b>) memiliki kolam persegi bersisi <b>${s} m</b>. Berapa luas taman tanpa kolam?`,
      ...mcq(trap - s * s, [
        { v: trap, fb: `${trap} m² masih luas trapesium utuh. Kurangi luas kolam!` },
        { v: trap + s * s, fb: 'Luas kolam harus dikurangi, bukan ditambah.' },
        { v: trap - 4 * s, fb: `Kamu mengurangi keliling kolam (4 × ${s}). Yang dikurangi adalah luasnya (s²).` }
      ], 'm²'),
      hints: hints('Luas sisa = luas bangun besar − luas lubang.', 'L = ½(a + b)t − s²', `L = ${trap} − ${s * s}`),
      solution: [`Trapesium: ½ × (${a} + ${b}) × ${t} = ${trap} m²`, `Kolam: ${s} × ${s} = ${s * s} m²`, `Sisa = ${trap} − ${s * s} = ${trap - s * s} m²`]
    };
  };

  /* --- Pythagoras: sisi miring --- */
  G['pyth-miring'] = () => {
    const [a, b, c] = pickTriple(30);
    const ctx = pick([
      { q: `Tangga diletakkan untuk memperbaiki atap ${pick(ACEH.rumah)}. Tinggi yang dicapai <b>${a} m</b> dan jarak kaki tangga ke dinding <b>${b} m</b>. Berapa panjang tangga?`, u: 'm' },
      { q: `Kawat penyangga menara di ${pick(ACEH.pantai)} dipasang dari ketinggian <b>${a} m</b> ke titik di tanah sejauh <b>${b} m</b> dari kaki menara. Berapa panjang kawatnya?`, u: 'm' },
      { q: `Sebuah segitiga siku-siku memiliki sisi tegak <b>${a} cm</b> dan <b>${b} cm</b>. Berapa panjang sisi miringnya?`, u: 'cm' }
    ]);
    return {
      type: 'input', unit: ctx.u, answer: c, shape: 'rightTriangle',
      shapeParams: { a, b, c, unknown: 'c', labels: { a: `${a}`, b: `${b}`, c: '?' } },
      question: ctx.q,
      hints: hints('Sisi miring (hipotenusa) adalah sisi terpanjang, di depan sudut siku-siku.', 'c² = a² + b² → c = √(a² + b²)', `c² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}`),
      solution: [`Diketahui sisi tegak: ${a} dan ${b}`, `c² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}`, `c = √${c * c} = ${c} ${ctx.u}`],
      feedbackWrong: () => 'Sisi miring dicari dengan MENJUMLAHKAN kuadrat kedua sisi tegak, lalu diakarkan.'
    };
  };

  /* --- Pythagoras: sisi tegak --- */
  G['pyth-tegak'] = () => {
    const [a, b, c] = pickTriple(30);
    const ctx = pick([
      { q: `Tangga sepanjang <b>${c} m</b> bersandar pada dinding ${pick(ACEH.gedung)}. Kaki tangga berjarak <b>${b} m</b> dari dinding. Berapa tinggi dinding yang dicapai tangga?`, u: 'm' },
      { q: `Tali layang-layang sepanjang <b>${c} m</b> ditarik di ${pick(ACEH.pantai)}. Jarak mendatar anak ke titik di bawah layang-layang <b>${b} m</b>. Berapa tinggi layang-layang?`, u: 'm' },
      { q: `Sisi miring segitiga siku-siku <b>${c} cm</b> dan salah satu sisi tegaknya <b>${b} cm</b>. Berapa panjang sisi tegak yang lain?`, u: 'cm' }
    ]);
    return {
      type: 'input', unit: ctx.u, answer: a, shape: 'rightTriangle',
      shapeParams: { a, b, c, unknown: 'a', labels: { a: '?', b: `${b}`, c: `${c}` } },
      question: ctx.q,
      hints: hints('Yang dicari sisi tegak, jadi kuadrat sisi miring DIKURANGI kuadrat sisi lain.', 'a² = c² − b² → a = √(c² − b²)', `a² = ${c}² − ${b}² = ${c * c} − ${b * b} = ${a * a}`),
      solution: [`Diketahui: c = ${c}, b = ${b}`, `a² = ${c}² − ${b}² = ${c * c} − ${b * b} = ${a * a}`, `a = √${a * a} = ${a} ${ctx.u}`],
      feedbackWrong: () => 'Saat mencari sisi tegak, KURANGKAN kuadratnya: a² = c² − b².'
    };
  };

  /* --- Tripel & jenis segitiga --- */
  const NON_TRIPLES = [[2, 3, 4], [4, 5, 6], [5, 6, 7], [6, 7, 8], [3, 5, 6], [4, 6, 8], [5, 11, 12], [6, 9, 12], [7, 8, 9], [2, 4, 5]];
  G['pyth-jenis'] = () => {
    if (Math.random() < 0.5) {
      const t = pickTriple(30);
      const wrongs = [...NON_TRIPLES].sort(() => Math.random() - 0.5).slice(0, 3);
      return {
        type: 'mcq', answer: t.join(', '), shape: 'none',
        question: 'Manakah yang merupakan <b>tripel Pythagoras</b>?',
        ...mcqText(t.join(', '), wrongs.map(w => ({ t: w.join(', '), fb: `${w[0]}² + ${w[1]}² = ${w[0] * w[0] + w[1] * w[1]}, sedangkan ${w[2]}² = ${w[2] * w[2]}. Tidak sama, jadi bukan tripel.` }))),
        hints: hints('Tripel Pythagoras: tiga bilangan bulat yang memenuhi a² + b² = c².', 'Kuadratkan 2 bilangan terkecil, jumlahkan, bandingkan dengan kuadrat bilangan terbesar.', `Coba cek ${t[0]}² + ${t[1]}² dan bandingkan dengan ${t[2]}².`),
        solution: [`${t[0]}² + ${t[1]}² = ${t[0] * t[0]} + ${t[1] * t[1]} = ${t[0] * t[0] + t[1] * t[1]}`, `${t[2]}² = ${t[2] * t[2]}`, `Karena sama, (${t.join(', ')}) adalah tripel Pythagoras.`]
      };
    }
    const sets = [
      ...TRIPLES.slice(0, 6).map(t => ({ s: t, j: 'Segitiga siku-siku' })),
      { s: [5, 6, 7], j: 'Segitiga lancip' }, { s: [6, 7, 8], j: 'Segitiga lancip' }, { s: [7, 8, 9], j: 'Segitiga lancip' },
      { s: [4, 5, 7], j: 'Segitiga tumpul' }, { s: [5, 7, 10], j: 'Segitiga tumpul' }, { s: [3, 5, 7], j: 'Segitiga tumpul' }
    ];
    const { s, j } = pick(sets);
    const sum = s[0] * s[0] + s[1] * s[1], cc = s[2] * s[2];
    const rel = sum === cc ? '=' : (sum > cc ? '>' : '<');
    const all = ['Segitiga siku-siku', 'Segitiga lancip', 'Segitiga tumpul'];
    const fbMap = {
      'Segitiga siku-siku': 'Siku-siku jika a² + b² = c².',
      'Segitiga lancip': 'Lancip jika a² + b² > c².',
      'Segitiga tumpul': 'Tumpul jika a² + b² < c².'
    };
    return {
      type: 'mcq', answer: j, shape: 'none',
      question: `Sebuah segitiga memiliki sisi <b>${s[0]} cm, ${s[1]} cm, dan ${s[2]} cm</b>. Termasuk jenis segitiga apakah itu?`,
      ...mcqText(j, all.filter(x => x !== j).map(x => ({ t: x, fb: `Bandingkan ${s[0]}² + ${s[1]}² = ${sum} dengan ${s[2]}² = ${cc}. ${fbMap[x]}` }))),
      hints: hints('Kebalikan Teorema Pythagoras menentukan jenis segitiga.', 'a² + b² = c² → siku-siku; > → lancip; < → tumpul (c sisi terpanjang)', `Hitung ${s[0]}² + ${s[1]}² dan ${s[2]}².`),
      solution: [`${s[0]}² + ${s[1]}² = ${sum}`, `${s[2]}² = ${cc}`, `${sum} ${rel} ${cc} → ${j}`]
    };
  };

  /* --- Pythagoras bentuk akar --- */
  G['pyth-akar'] = () => {
    let a, b, n;
    do { a = ri(1, 9); b = ri(1, 9); n = a * a + b * b; } while (Number.isInteger(Math.sqrt(n)));
    const sq = simplifySqrt(n);
    const ans = Math.sqrt(n);
    return {
      type: 'input', unit: 'cm', answer: ans, tol: 0.05, acceptSqrt: true, answerText: `${sq.text} (≈ ${fmt(ans)}) cm`, shape: 'rightTriangle',
      shapeParams: { a, b, c: round2(ans), unknown: 'c', labels: { a: `${a}`, b: `${b}`, c: '?' } },
      question: `Segitiga siku-siku memiliki sisi tegak <b>${a} cm</b> dan <b>${b} cm</b>. Berapa panjang sisi miringnya? <br><small>Tulis dalam bentuk akar paling sederhana (mis. <b>2√5</b>) atau desimal 2 angka.</small>`,
      hints: hints('Tidak semua sisi miring berupa bilangan bulat; hasilnya bisa berbentuk akar.', `c = √(a² + b²), lalu sederhanakan: √(k² × r) = k√r`, `c² = ${a * a} + ${b * b} = ${n}. Cari kuadrat terbesar yang membagi ${n}.`),
      solution: [`c² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${n}`, sq.k > 1 ? `√${n} = √(${sq.k * sq.k} × ${sq.r}) = ${sq.text}` : `${n} tidak memiliki faktor kuadrat, jadi c = √${n}`, `c = ${sq.text} cm ≈ ${fmt(ans)} cm`],
      feedbackWrong: () => `Hitung c² = a² + b² dulu, lalu sederhanakan akarnya. Kamu bisa mengetik "√" dengan tombol √ di samping kolom jawaban.`
    };
  };

  /* --- Segitiga istimewa --- */
  G['pyth-istimewa'] = () => {
    const v = ri(0, 2);
    if (v === 0) {
      const s = ri(2, 12);
      return {
        type: 'input', unit: 'cm', answer: s * Math.SQRT2, tol: 0.05, acceptSqrt: true, answerText: `${s}√2 (≈ ${fmt(s * Math.SQRT2)}) cm`, shape: 'rightTriangle',
        shapeParams: { a: s, b: s, c: round2(s * Math.SQRT2), unknown: 'c', labels: { a: `${s}`, b: `${s}`, c: '?' }, angles: { right: '45°', top: '45°' } },
        question: `Segitiga siku-siku sama kaki (sudut 45°-45°-90°) memiliki sisi tegak <b>${s} cm</b>. Berapa sisi miringnya? <small>(bentuk akar atau desimal)</small>`,
        hints: hints('Pada segitiga 45°-45°-90°, kedua sisi tegak sama panjang.', 'Perbandingan sisi = 1 : 1 : √2 → sisi miring = s√2', `Sisi miring = ${s}√2`),
        solution: ['Perbandingan sisi 45°-45°-90° = 1 : 1 : √2', `Sisi miring = ${s} × √2 = ${s}√2 cm`, `≈ ${fmt(s * Math.SQRT2)} cm`]
      };
    }
    const x = ri(2, 12);
    if (v === 1) {
      return {
        type: 'input', unit: 'cm', answer: 2 * x, shape: 'rightTriangle',
        shapeParams: { a: x, b: round2(x * Math.sqrt(3)), c: 2 * x, unknown: 'c', labels: { a: `${x}`, b: `${x}√3`, c: '?' }, angles: { right: '30°', top: '60°' } },
        question: `Pada segitiga siku-siku 30°-60°-90°, sisi terpendek (di depan sudut 30°) panjangnya <b>${x} cm</b>. Berapa panjang sisi miringnya?`,
        hints: hints('Sisi di depan sudut 30° adalah setengah sisi miring.', 'Perbandingan 30°-60°-90° = 1 : √3 : 2', `Sisi miring = 2 × ${x}`),
        solution: ['Perbandingan sisi 30° : 60° : 90° = 1 : √3 : 2', `Sisi miring = 2 × ${x} = ${2 * x} cm`]
      };
    }
    return {
      type: 'input', unit: 'cm', answer: x * Math.sqrt(3), tol: 0.05, acceptSqrt: true, answerText: `${x}√3 (≈ ${fmt(x * Math.sqrt(3))}) cm`, shape: 'rightTriangle',
      shapeParams: { a: x, b: round2(x * Math.sqrt(3)), c: 2 * x, unknown: 'b', labels: { a: `${x}`, b: '?', c: `${2 * x}` }, angles: { right: '30°', top: '60°' } },
      question: `Pada segitiga siku-siku 30°-60°-90°, sisi miringnya <b>${2 * x} cm</b>. Berapa panjang sisi di depan sudut 60°? <small>(bentuk akar atau desimal)</small>`,
      hints: hints('Sisi di depan 60° adalah sisi terpendek dikali √3.', 'Perbandingan 1 : √3 : 2', `Sisi terpendek = ${2 * x} ÷ 2 = ${x}, lalu kalikan √3.`),
      solution: ['Perbandingan sisi = 1 : √3 : 2', `Sisi terpendek = ${2 * x} ÷ 2 = ${x} cm`, `Sisi di depan 60° = ${x}√3 cm ≈ ${fmt(x * Math.sqrt(3))} cm`]
    };
  };

  /* --- Jarak dua titik --- */
  G['pyth-koordinat'] = () => {
    const [dx, dy] = pick([[3, 4], [4, 3], [6, 8], [8, 6], [5, 12].reverse(), [2, 3], [1, 2], [3, 5], [4, 4]]);
    const x1 = ri(0, Math.max(0, 10 - dx)), y1 = ri(0, Math.max(0, 10 - dy));
    const x2 = x1 + dx, y2 = y1 + dy;
    const n = dx * dx + dy * dy, d = Math.sqrt(n), exact = Number.isInteger(d);
    const sq = simplifySqrt(n);
    return {
      type: 'input', unit: 'satuan', answer: d, tol: exact ? 0.01 : 0.05, acceptSqrt: !exact, shape: 'coordinate',
      shapeParams: { x1, y1, x2, y2 },
      question: `Pada peta denah ${pick(ACEH.taman)}, gazebo berada di titik <b>A(${x1}, ${y1})</b> dan air mancur di <b>B(${x2}, ${y2})</b>. Berapa jarak lurus A ke B?${exact ? '' : ' <small>(bentuk akar atau desimal)</small>'}`,
      hints: hints('Selisih x dan selisih y membentuk sisi tegak segitiga siku-siku; jaraknya adalah sisi miring.', 'AB = √((x₂ − x₁)² + (y₂ − y₁)²)', `Δx = ${dx}, Δy = ${dy}. AB = √(${dx}² + ${dy}²)`),
      answerText: exact ? `${d} satuan` : `${sq.text} (≈ ${fmt(d)}) satuan`,
      solution: [`Δx = ${x2} − ${x1} = ${dx}, Δy = ${y2} − ${y1} = ${dy}`, `AB² = ${dx}² + ${dy}² = ${n}`,
        exact ? `AB = √${n} = ${d} satuan` : (sq.k > 1 ? `AB = √${n} = ${sq.text} ≈ ${fmt(d)} satuan` : `AB = √${n} ≈ ${fmt(d)} satuan`)]
    };
  };

  /* --- Lingkaran --- */
  G['lingkaran'] = () => {
    const use22 = Math.random() < 0.6;
    const r = use22 ? pick([7, 14, 21, 28, 35]) : pick([5, 10, 20, 30]);
    const piTxt = use22 ? '22/7' : '3,14';
    const pi = use22 ? 22 / 7 : 3.14;
    const kel = round2(2 * pi * r), luas = round2(pi * r * r);
    const ctx = pick(['kolam air mancur di ' + pick(ACEH.taman), 'kubah ' + pick(ACEH.gedung), 'taman bunga bundar']);
    if (Math.random() < 0.5) {
      const giveD = Math.random() < 0.4;
      return {
        type: 'input', unit: 'm', answer: kel, shape: 'circle', shapeParams: giveD ? { r, labels: { d: `${2 * r} m` } } : { r, labels: { r: `r = ${r} m` } },
        question: `Alas ${ctx} berbentuk lingkaran dengan ${giveD ? `diameter <b>${2 * r} m</b>` : `jari-jari <b>${r} m</b>`}. Berapa kelilingnya? (π = ${piTxt})`,
        hints: hints('Keliling = panjang tepi lingkaran satu putaran.', 'K = 2πr = πd', giveD ? `K = ${piTxt} × ${2 * r}` : `K = 2 × ${piTxt} × ${r}`),
        solution: [giveD ? `d = ${2 * r} m` : `r = ${r} m`, `K = ${giveD ? 'π × d' : '2 × π × r'} = ${giveD ? `${piTxt} × ${2 * r}` : `2 × ${piTxt} × ${r}`}`, `K = ${fmt(kel)} m`]
      };
    }
    return {
      type: 'mcq', unit: 'm²', answer: luas, shape: 'circle', shapeParams: { r, labels: { r: `r = ${r} m` } },
      question: `Alas ${ctx} berbentuk lingkaran dengan jari-jari <b>${r} m</b>. Berapa luasnya? (π = ${piTxt})`,
      ...mcq(luas, [
        { v: kel, fb: `${fmt(kel)} adalah keliling (2πr), bukan luas (πr²).` },
        { v: round2(pi * 2 * r), fb: 'Jari-jari harus dikuadratkan (r × r), bukan dikali 2.' },
        { v: round2(pi * 4 * r * r), fb: 'Kamu memakai diameter sebagai jari-jari. Gunakan r, bukan d.' }
      ], 'm²'),
      hints: hints('Luas = daerah di dalam lingkaran.', 'L = π × r²', `L = ${piTxt} × ${r} × ${r}`),
      solution: [`r = ${r} m`, `L = π × r² = ${piTxt} × ${r * r}`, `L = ${fmt(luas)} m²`]
    };
  };

  /* --- Busur & juring --- */
  G['busur-juring'] = () => {
    const r = pick([7, 14, 21]);
    const ang = pick([30, 45, 60, 90, 120, 180, 270]);
    const busur = round2((ang / 360) * 2 * (22 / 7) * r);
    const juring = round2((ang / 360) * (22 / 7) * r * r);
    const isBusur = Math.random() < 0.5;
    const frac = `${ang}/360`;
    return {
      type: 'input', unit: isBusur ? 'cm' : 'cm²', answer: isBusur ? busur : juring, tol: 0.06,
      shape: 'sector', shapeParams: { r, angle: ang, labels: { r: `r = ${r} cm` } },
      question: isBusur
        ? `Potongan kue keukarah berbentuk juring dengan jari-jari <b>${r} cm</b> dan sudut pusat <b>${ang}°</b>. Berapa panjang busurnya? (π = 22/7)`
        : `Hamparan rumput di ${pick(ACEH.taman)} berbentuk juring dengan jari-jari <b>${r} cm</b> pada denah dan sudut pusat <b>${ang}°</b>. Berapa luas juring itu? (π = 22/7)`,
      hints: hints('Busur/juring adalah bagian dari lingkaran sebanding dengan sudut pusatnya.', isBusur ? 'Panjang busur = (α/360°) × 2πr' : 'Luas juring = (α/360°) × πr²', `Pecahan lingkaran = ${frac}.`),
      solution: isBusur
        ? [`Keliling penuh = 2 × 22/7 × ${r} = ${fmt(2 * 22 / 7 * r)} cm`, `Busur = ${frac} × ${fmt(2 * 22 / 7 * r)}`, `Busur = ${fmt(busur)} cm`]
        : [`Luas penuh = 22/7 × ${r}² = ${fmt(22 / 7 * r * r)} cm²`, `Juring = ${frac} × ${fmt(22 / 7 * r * r)}`, `Juring = ${fmt(juring)} cm²`]
    };
  };

  /* --- Bangun ruang sisi datar --- */
  G['ruang-datar'] = () => {
    const v = ri(0, 3);
    if (v === 0) {
      const p = ri(4, 12), l = ri(3, 8), t = ri(2, 6);
      return {
        type: 'input', unit: 'm³', answer: p * l * t, shape: 'cuboid', shapeParams: { p, l, t, labels: { p: `${p} m`, l: `${l} m`, t: `${t} m` } },
        question: `Kroeng pade (lumbung padi) berbentuk balok ${p} m × ${l} m × ${t} m. Berapa volumenya?`,
        hints: hints('Volume = isi ruang 3 dimensi.', 'V = p × l × t', `V = ${p} × ${l} × ${t}`),
        solution: [`V = p × l × t`, `V = ${p} × ${l} × ${t} = ${p * l * t} m³`]
      };
    }
    if (v === 1) {
      let s; do { s = ri(2, 10); } while (s === 6);
      return {
        type: 'mcq', unit: 'm²', answer: 6 * s * s, shape: 'cube', shapeParams: { s, labels: { s: `s = ${s} m` } },
        question: `Peti kayu berbentuk kubus dengan rusuk <b>${s} m</b> akan dicat seluruh sisi luarnya. Berapa luas permukaannya?`,
        ...mcq(6 * s * s, [
          { v: s * s * s, fb: `${s * s * s} adalah volume (s³), bukan luas permukaan.` },
          { v: s * s, fb: 'Itu baru luas 1 sisi. Kubus punya 6 sisi.' },
          { v: 4 * s * s, fb: 'Kubus punya 6 sisi, bukan 4.' }
        ], 'm²'),
        hints: hints('Kubus punya 6 sisi persegi yang sama.', 'LP = 6 × s²', `LP = 6 × ${s * s}`),
        solution: [`Luas 1 sisi = ${s} × ${s} = ${s * s} m²`, `LP = 6 × ${s * s} = ${6 * s * s} m²`]
      };
    }
    if (v === 2) {
      const a = 2 * ri(2, 4), t = ri(3, 6), L = ri(4, 12), La = (a * t) / 2;
      return {
        type: 'input', unit: 'm³', answer: La * L, shape: 'triangularPrism', shapeParams: { base: a, height: t },
        question: `Loteng atap ${pick(ACEH.rumah)} berbentuk prisma segitiga: alas segitiga <b>${a} m</b>, tinggi segitiga <b>${t} m</b>, panjang atap <b>${L} m</b>. Berapa volumenya?`,
        hints: hints('Volume prisma = luas alas × tinggi (panjang) prisma.', 'V = (½ × a × t) × panjang', `Luas alas = ½ × ${a} × ${t} = ${La}`),
        solution: [`Luas alas = ½ × ${a} × ${t} = ${La} m²`, `V = ${La} × ${L} = ${La * L} m³`]
      };
    }
    const s = ri(3, 9), t = 3 * ri(2, 5), V = (s * s * t) / 3;
    return {
      type: 'mcq', unit: 'm³', answer: V, shape: 'pyramid', shapeParams: { base: s, height: t },
      question: `Atap menara ${pick(ACEH.gedung)} berbentuk limas persegi dengan sisi alas <b>${s} m</b> dan tinggi <b>${t} m</b>. Berapa volumenya?`,
      ...mcq(V, [
        { v: s * s * t, fb: 'Kamu lupa mengalikan ⅓. Limas = ⅓ × luas alas × tinggi.' },
        { v: (s * s * t) / 2, fb: 'Faktor limas adalah ⅓, bukan ½.' },
        { v: s * t, fb: 'Luas alas persegi adalah s × s.' }
      ], 'm³'),
      hints: hints('Volume limas adalah sepertiga prisma/balok dengan alas dan tinggi sama.', 'V = ⅓ × Luas alas × t', `V = ⅓ × ${s * s} × ${t}`),
      solution: [`Luas alas = ${s} × ${s} = ${s * s} m²`, `V = ⅓ × ${s * s} × ${t} = ${V} m³`]
    };
  };

  /* --- Bangun ruang sisi lengkung --- */
  G['ruang-lengkung'] = () => {
    const v = ri(0, 3);
    if (v === 0) {
      const r = pick([7, 14]), t = ri(5, 20);
      const V = round2((22 / 7) * r * r * t);
      return {
        type: 'input', unit: 'cm³', answer: V, shape: 'cylinder', shapeParams: { r, t, labels: { r: `r = ${r}`, t: `t = ${t}` } },
        question: `Tabung bambu tempat lemang memiliki jari-jari <b>${r} cm</b> dan tinggi <b>${t} cm</b>. Berapa volumenya? (π = 22/7)`,
        hints: hints('Tabung = prisma beralas lingkaran.', 'V = π × r² × t', `V = 22/7 × ${r * r} × ${t}`),
        solution: [`Luas alas = 22/7 × ${r}² = ${fmt(22 / 7 * r * r)} cm²`, `V = ${fmt(22 / 7 * r * r)} × ${t} = ${fmt(V)} cm³`]
      };
    }
    if (v === 1) {
      const r = 7, t = ri(4, 12);
      const LP = round2(2 * (22 / 7) * r * (r + t));
      return {
        type: 'input', unit: 'cm²', answer: LP, shape: 'cylinder', shapeParams: { r, t, labels: { r: `r = ${r}`, t: `t = ${t}` } },
        question: `Kaleng tertutup berbentuk tabung berjari-jari <b>${r} cm</b> dan tinggi <b>${t} cm</b>. Berapa luas permukaannya? (π = 22/7)`,
        hints: hints('Permukaan tabung = 2 lingkaran (alas & tutup) + selimut persegi panjang.', 'LP = 2πr(r + t)', `LP = 2 × 22/7 × ${r} × (${r} + ${t})`),
        solution: [`LP = 2 × 22/7 × ${r} × ${r + t}`, `LP = ${fmt(LP)} cm²`]
      };
    }
    if (v === 2) {
      const [rr, tt, ss] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [7, 24, 25]]);
      const askS = Math.random() < 0.5;
      const V = round2((1 / 3) * (22 / 7) * rr * rr * tt);
      return askS ? {
        type: 'input', unit: 'cm', answer: ss, shape: 'cone', shapeParams: { r: rr, t: tt, labels: { r: `r = ${rr}`, t: `t = ${tt}`, s: 's = ?' } },
        question: `Topi tradisional berbentuk kerucut memiliki jari-jari alas <b>${rr} cm</b> dan tinggi <b>${tt} cm</b>. Berapa panjang garis pelukisnya (s)?`,
        hints: hints('Jari-jari, tinggi, dan garis pelukis kerucut membentuk segitiga siku-siku.', 's² = r² + t²', `s² = ${rr}² + ${tt}²`),
        solution: [`s² = ${rr}² + ${tt}² = ${rr * rr} + ${tt * tt} = ${ss * ss}`, `s = √${ss * ss} = ${ss} cm`]
      } : {
        type: 'input', unit: 'cm³', answer: V, tol: 0.06, shape: 'cone', shapeParams: { r: rr, t: tt, labels: { r: `r = ${rr}`, t: `t = ${tt}` } },
        question: `Tumpeng nasi berbentuk kerucut dengan jari-jari <b>${rr} cm</b> dan tinggi <b>${tt} cm</b>. Berapa volumenya? (π = 22/7, bulatkan 2 desimal)`,
        hints: hints('Kerucut adalah "limas" beralas lingkaran.', 'V = ⅓ × π × r² × t', `V = ⅓ × 22/7 × ${rr * rr} × ${tt}`),
        solution: [`V = ⅓ × 22/7 × ${rr}² × ${tt}`, `V ≈ ${fmt(V)} cm³`]
      };
    }
    const r = pick([7, 14, 21]);
    const askV = r === 21 && Math.random() < 0.5;
    const ans = askV ? round2((4 / 3) * (22 / 7) * r ** 3) : round2(4 * (22 / 7) * r * r);
    return {
      type: 'input', unit: askV ? 'cm³' : 'cm²', answer: ans, shape: 'sphere', shapeParams: { r, labels: { r: `r = ${r}` } },
      question: askV
        ? `Bola dekorasi berjari-jari <b>${r} cm</b>. Berapa volumenya? (π = 22/7)`
        : `Bola sepak takraw berjari-jari <b>${r} cm</b> (pendekatan). Berapa luas permukaannya? (π = 22/7)`,
      hints: hints('Bola punya satu permukaan lengkung.', askV ? 'V = 4/3 × π × r³' : 'LP = 4 × π × r²', askV ? `V = 4/3 × 22/7 × ${r}³` : `LP = 4 × 22/7 × ${r * r}`),
      solution: askV ? [`V = 4/3 × 22/7 × ${r ** 3}`, `V = ${fmt(ans)} cm³`] : [`LP = 4 × 22/7 × ${r}²`, `LP = ${fmt(ans)} cm²`]
    };
  };

  /* --- Konversi satuan --- */
  G['satuan'] = () => {
    const items = [
      () => { const x = ri(2, 30); return { q: `Panjang papan ${x} m sama dengan berapa cm?`, a: x * 100, u: 'cm', s: [`1 m = 100 cm`, `${x} m = ${x} × 100 = ${x * 100} cm`] }; },
      () => { const x = ri(2, 50) * 100; return { q: `Tali sepanjang ${x} cm sama dengan berapa m?`, a: x / 100, u: 'm', s: [`1 m = 100 cm`, `${x} cm = ${x} ÷ 100 = ${x / 100} m`] }; },
      () => { const x = ri(2, 12); return { q: `Lantai seluas ${x} m² sama dengan berapa cm²?`, a: x * 10000, u: 'cm²', s: ['1 m = 100 cm → 1 m² = 100 × 100 = 10.000 cm²', `${x} m² = ${x * 10000} cm²`] }; },
      () => { const x = ri(1, 9); return { q: `Bak air bervolume ${x} m³ dapat menampung berapa liter air?`, a: x * 1000, u: 'liter', s: ['1 m³ = 1.000 dm³ = 1.000 liter', `${x} m³ = ${x * 1000} liter`] }; },
      () => { const x = ri(2, 40) * 50; return { q: `${x} cm³ sama dengan berapa mL?`, a: x, u: 'mL', s: ['1 cm³ = 1 mL', `${x} cm³ = ${x} mL`] }; },
      () => { const x = ri(2, 15); return { q: `Jarak ${x} km sama dengan berapa m?`, a: x * 1000, u: 'm', s: ['1 km = 1.000 m', `${x} km = ${x * 1000} m`] }; }
    ];
    const it = pick(items)();
    return {
      type: 'input', unit: it.u, answer: it.a, shape: 'none',
      question: it.q,
      hints: hints('Ingat tangga satuan: km, hm, dam, m, dm, cm, mm (turun 1 tangga = ×10).', 'Satuan luas: ×100 per tangga; satuan volume: ×1000 per tangga.', it.s[0]),
      solution: it.s
    };
  };

  /* ============ API ============ */
  function generate(topicId) {
    const g = G[topicId];
    if (!g) return null;
    const q = g();
    q.topic = topicId;
    if (!q.feedbackWrong) q.feedbackWrong = () => 'Belum tepat. Buka bantuan bertahap atau periksa kembali langkah perhitunganmu.';
    return q;
  }
  function topicInfo(id) { return TOPICS.find(t => t.id === id) || { id, title: id, icon: '📘', group: '' }; }

  /** Soal pilihan ganda singkat untuk Ujian Kilat, tingkat 0–4 */
  function speedQuestion(tier) {
    const tierTopics = [
      ['datar-dasar', 'segitiga'],
      ['pyth-miring', 'pyth-tegak'],
      ['pyth-jenis', 'pyth-miring', 'segiempat'],
      ['pyth-tegak', 'pyth-koordinat', 'lingkaran'],
      ['pyth-istimewa', 'pyth-akar', 'ruang-datar']
    ];
    for (let attempt = 0; attempt < 20; attempt++) {
      const topic = pick(tierTopics[Math.min(tier, 4)]);
      const q = generate(topic);
      if (!q) continue;
      let options, correctText;
      if (q.type === 'mcq') {
        options = q.options.map(o => o.text);
        correctText = q.options[q.correctIndex].text;
      } else {
        // Ubah soal isian menjadi pilihan ganda dengan pengecoh khas
        const a = q.answer;
        const exact = Number.isInteger(a);
        const show = (v) => (exact ? fmt(v) : (q.acceptSqrt ? fmt(v) : fmt(v))) + (q.unit ? ` ${q.unit}` : '');
        const ds = [a + ri(1, 3), Math.max(1, a - ri(1, 3)), a * 2, round2(a * a), round2(a + 7), round2(a / 2)];
        const set = new Set([show(a)]);
        ds.forEach(d => { if (set.size < 4 && d > 0) set.add(show(d)); });
        options = [...set];
        correctText = show(a);
      }
      return {
        category: `${topicInfo(topic).icon} ${topicInfo(topic).title}`,
        text: q.question.replace(/<small>[\s\S]*?<\/small>/g, '').replace(/<[^>]+>/g, ''),
        correctAnswer: correctText,
        options: options.sort(() => Math.random() - 0.5),
        svg: q.shape && q.shape !== 'none' && typeof GameEngine !== 'undefined' ? GameEngine.renderShapeSVG(q) : '',
        topic
      };
    }
    return null;
  }

  return { TOPICS, generate, topicInfo, speedQuestion, mcq, mcqText, hints, pickTriple, simplifySqrt, ri, pick, fmt, round2, ACEH };
})();
