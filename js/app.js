/* 右四間飛車道場 — アプリ本体 */
(function () {
  'use strict';
  const S = window.Shogi, DATA = window.JOSEKI;
  const GOAL_SEC = DATA.goalHours * 3600;
  const KEY = 'migishiken-dojo-v1';
  const INTERVALS = [0, 5 * 60, 30 * 60, 86400, 3 * 86400, 7 * 86400]; // 箱ごとの復習間隔(秒)
  const MASTER_BOX = 3;
  const $ = (s, el) => (el || document).querySelector(s);
  const K = window.Sensei;
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'class') el.className = attrs[k];
      else if (k === 'html') el.innerHTML = attrs[k];
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) el.setAttribute(k, attrs[k]);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };

  /* ---------- 定跡データの前処理 ---------- */
  const LINES = DATA.lines.map(l => {
    const usi = l.moves.trim().split(/\s+/);
    let pos = S.initial(), prev = null;
    const positions = [pos], mvs = [], jp = [];
    for (const u of usi) {
      const m = S.parseUsi(u);
      jp.push(S.toJapanese(pos, m, prev));
      pos = S.apply(pos, m); prev = m.to;
      mvs.push(m); positions.push(pos);
    }
    const forms = l.noForm ? positions.map(() => ({ form: null, live: false })) : DATA.formTrack(S, positions); // 手数ごとの相手の形
    return Object.assign({}, l, { usi, mvs, jp, positions, forms, form: forms[forms.length - 1].form, keys: new Set(l.keys || []), notes: l.notes || {} });
  });
  const lineById = id => LINES.find(l => l.id === id);

  /* ---------- 保存データ ---------- */
  let store = load();
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.lines) return s; } catch (e) { /* ignore */ }
    return { lines: {}, time: {}, lineTime: {} };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  const rec = id => store.lines[id] || (store.lines[id] = { box: 0, seen: false, runs: 0, clean: 0, miss: 0, last: 0, due: 0 });
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const totalSec = () => Object.values(store.time).reduce((a, b) => a + b, 0);
  // 星：ガイドを最後まで＝★1、練習をクリア＝★2、ノーミス・ヒントなしでクリア＝★3（いちばん良かった回で決まる）
  const stars = l => { const r = rec(l.id); return r.clean > 0 ? 3 : r.runs > 0 ? 2 : r.seen ? 1 : 0; };
  const passed = cid => !!(store.exam && store.exam[cid]); // 章の試験に合格したか
  const chapLines = cid => LINES.filter(l => l.chapter === cid);
  const chapDone = cid => passed(cid) || chapLines(cid).every(l => stars(l) >= 3);
  const mastered = l => stars(l) >= 3 || passed(l.chapter);
  const lineScore = l => mastered(l) ? 1 : stars(l) / 3;
  const fmtTime = s => { const m = Math.floor(s / 60); return m >= 60 ? Math.floor(m / 60) + '時間' + String(m % 60).padStart(2, '0') + '分' : m + '分'; };

  /* ---------- 盤の向き（自分＝先手の視点／相手＝後手の視点） ---------- */
  // あなたが持つ側（後手番のラインでは後手）。盤面タブでは、後手番のラインは最初から後手側の視点にする
  const ME = () => T.line && T.line.side === 'gote' ? S.W : S.B, OP = () => 1 - ME();
  const flipped = () => !!store.flip !== (view === 'train' && !!T.line && T.line.side === 'gote');
  const FILES = () => flipped() ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [9, 8, 7, 6, 5, 4, 3, 2, 1];
  const rankList = n => { const a = []; for (let r = 1; r <= n; r++) a.push(r); return flipped() ? a.reverse() : a; };
  const coordsEl = () => h('div', { class: 'coords' }, FILES().map(x => h('span', {}, String(x))));
  const vt = s => s.replace(/\{右\}/g, flipped() ? '左' : '右').replace(/\{奥\}/g, flipped() ? '手前' : '奥'); // 向きに依存する言葉
  const flipBtn = redraw => h('button', { class: 'btn sm flip-btn', title: '盤の向きを切り替える', onclick: () => { store.flip = !flipped(); save(); redraw(); } },
    (flipped() ? S.W : S.B) === (view === 'train' ? ME() : S.B) ? '⇅ 相手の視点で見る' : '⇅ 自分の視点に戻す');

  /* ---------- 解説文を「読める」ようにする：用語は下線（タップで説明）、マスの名前は盤上で光る ---------- */
  const GL = window.GLOSSARY, ZEN2 = { '１': 1, '２': 2, '３': 3, '４': 4, '５': 5, '６': 6, '７': 7, '８': 8, '９': 9 };
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const TERM_OF = new Map(), termAlts = [];
  GL.terms.forEach(t => { if (t.pat) return; [t.t].concat(t.also || []).forEach(w => { TERM_OF.set(w, t); termAlts.push(esc(w)); }); });
  termAlts.sort((a, b) => b.length - a.length);
  const PAT_TERMS = GL.terms.filter(t => t.pat).map(t => ({ t, re: new RegExp('^(?:' + t.pat + ')$') }));
  // 1:マス（4四・４四） 2:符号の言葉（同歩・角成・金右など） 3:用語
  const RICH_RE = new RegExp('([1-9１-９][一二三四五六七八九])|(' + GL.terms.filter(t => t.pat).map(t => t.pat).join('|') + ')|(' + termAlts.join('|') + ')', 'g');
  const tipEl = $('#tip');
  function hideTip() { tipEl.hidden = true; }
  function showTip(anchor, term) {
    tipEl.innerHTML = ''; tipEl.append(h('b', {}, term.t === '同' || term.pat ? '「' + anchor.textContent + '」の読み方' : term.t), h('div', {}, term.d));
    tipEl.hidden = false;
    const a = anchor.getBoundingClientRect(), w = tipEl.offsetWidth, vw = document.documentElement.clientWidth;
    tipEl.style.left = Math.max(8, Math.min(vw - w - 8, a.left + a.width / 2 - w / 2)) + window.scrollX + 'px';
    const above = a.top - tipEl.offsetHeight - 8;
    tipEl.style.top = (above > 60 ? above : a.bottom + 8) + window.scrollY + 'px';
  }
  document.addEventListener('click', e => { if (!e.target.closest('.term')) hideTip(); });
  window.addEventListener('scroll', hideTip, { passive: true });
  // そのマスを、いちばん近くの盤で光らせる
  function pin(el, f, r, on) {
    const box = el.closest('.trainer, .form-card, #quiz, .fugo');
    if (!box) return;
    box.querySelectorAll('.cell.pin').forEach(c => c.classList.remove('pin'));
    if (on) box.querySelectorAll('[data-sq="' + f + '-' + r + '"]').forEach(c => c.classList.add('pin'));
  }
  function rich(text) {
    const out = [], seen = new Set(); let i = 0, m;
    RICH_RE.lastIndex = 0;
    while ((m = RICH_RE.exec(text))) {
      if (m.index > i) out.push(text.slice(i, m.index));
      i = m.index + m[0].length;
      if (m[1]) {
        const f = ZEN2[m[1][0]] || +m[1][0], r = S.KAN.indexOf(m[1][1]);
        out.push(h('span', { class: 'sq', onmouseenter: e => pin(e.currentTarget, f, r, true), onmouseleave: e => pin(e.currentTarget, f, r, false), onclick: e => pin(e.currentTarget, f, r, true) }, m[1]));
        continue;
      }
      const term = m[2] ? PAT_TERMS.find(x => x.re.test(m[2])).t : TERM_OF.get(m[3]);
      if (seen.has(term)) { out.push(m[0]); continue; } // 同じ用語は1つの文で1回だけ下線
      seen.add(term);
      out.push(h('span', { class: 'term', tabindex: '0', onclick: e => { e.stopPropagation(); showTip(e.currentTarget, term); } }, m[0]));
    }
    if (i < text.length) out.push(text.slice(i));
    return out;
  }

  /* ---------- 学習時間の計測（操作中のみ加算） ---------- */
  let lastAct = Date.now(), tick = 0;
  ['pointerdown', 'keydown', 'scroll'].forEach(ev => window.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (document.hidden || Date.now() - lastAct > 90000) return;
    const d = today();
    store.time[d] = (store.time[d] || 0) + 1;
    if (view === 'train' && T.line) store.lineTime[T.line.id] = (store.lineTime[T.line.id] || 0) + 1;
    if (++tick % 10 === 0) { save(); if (view === 'home') renderHome(); }
  }, 1000);
  window.addEventListener('pagehide', save);

  /* ---------- 案内役（飛鳥）の吹き出し ---------- */
  const sensei = (mood, ...kids) => h('div', { class: 'sensei' },
    h('div', { class: 'ava m-' + mood, html: K.html(mood) }),
    h('div', { class: 'bubble' }, h('b', { class: 'who' }, K.name), kids));

  /* ---------- 画面切替 ---------- */
  let view = 'home';
  // スマホ幅では、盤面タブを「1画面におさまる」専用レイアウトにする
  const PHONE = window.matchMedia('(max-width: 560px)');
  PHONE.addEventListener('change', () => { if (view === 'train') renderTrain(); });
  window.addEventListener('resize', () => document.documentElement.style.setProperty('--hh', $('header.top').offsetHeight + 'px'));
  // 明るい画面／暗い画面。初回は端末の設定に合わせ、ボタンで切り替えたらそれを覚える
  const DARK = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const dark = store.theme ? store.theme === 'dark' : DARK.matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#25282b' : '#eeece8';
    $('#theme-btn').textContent = dark ? '☀️' : '🌙';
  }
  DARK.addEventListener('change', applyTheme);
  $('#theme-btn').addEventListener('click', () => { store.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); });
  applyTheme();
  function show(v) {
    view = v;
    document.body.classList.toggle('train-on', v === 'train');
    document.documentElement.style.setProperty('--hh', $('header.top').offsetHeight + 'px');
    document.querySelectorAll('.view').forEach(e => e.classList.toggle('on', e.id === 'view-' + v));
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    ({ home: renderHome, forms: renderForms, lines: renderLines, tree: renderTree, train: renderTrain, help: renderHelp })[v]();
    hideTip();
    window.scrollTo(0, 0);
  }
  $('#tabs').addEventListener('click', e => { if (e.target.dataset.view) show(e.target.dataset.view); });

  /* ---------- 次にやること ---------- */
  // 次にやること：まだ見ていない定跡を章の順にガイドで → 全部見たら星の少ない定跡の練習 → 最後はランダム実戦
  const GROUPS = [['joban', '序盤・基本編：右四間飛車（目安10時間）'], ['oyo', '序盤・応用編：その他の相手と後手番'], ['chuban', '中盤：仕掛けたあとの攻め方']];
  const chapGroup = c => c.stage === 'chuban' ? 'chuban' : c.bonus ? 'oyo' : 'joban';
  const chapGroups = () => GROUPS.map(([k, name]) => [name, DATA.chapters.filter(c => chapGroup(c) === k)]).filter(g => g[1].length);
  // 終盤はまだ収録していない。予定している内容だけを「準備中」として見せる
  const endgameCard = () => [h('h3', { class: 'sec' }, '終盤：寄せと詰み'), h('div', { class: 'card todo-card' },
    h('div', { class: 'chap-head' }, h('h3', {}, '終盤：寄せと詰み'), h('span', { class: 'badge' }, '準備中')),
    h('p', { class: 'muted', style: 'margin:.3rem 0 .4rem' }, '相手の玉を追いつめて詰ますまでの内容は、まだ収録していません。次のような内容を予定しています。'),
    h('ul', { class: 'muted', style: 'margin:.2rem 0;padding-left:1.3rem' },
      h('li', {}, '美濃囲い・矢倉・舟囲いの崩し方'), h('li', {}, '寄せの手筋（玉は下段に落とす、玉は包むように寄せる など）'),
      h('li', {}, '1手詰・3手詰の練習'), h('li', {}, '「詰めろ」と「必至」、攻め合いの速度の考え方')),
    h('p', { class: 'muted', style: 'margin:.5rem 0 0' }, '寄せの基本形の「頭金」と「腹銀」だけは、「定跡」タブの手筋辞典で先に見られます。'))];
  function nextTask(skip) { // skip＝いま終えたライン（続けて同じものは出さない）
    const open = DATA.chapters.filter(c => !passed(c.id));
    for (const c of open) { // まだ見ていない定跡があれば、章の順にガイドから
      const l = chapLines(c.id).find(x => stars(x) === 0);
      if (l) return { line: l, mode: 'study', chap: c, label: '【' + c.title + '】新しい定跡: ' + l.title };
    }
    const left = open.flatMap(c => chapLines(c.id)).filter(l => stars(l) < 3), rest = left.filter(l => l.id !== skip);
    const l = (rest.length ? rest : left).slice().sort((a, b) => stars(a) - stars(b))[0];
    if (l) return { line: l, mode: 'drill', chap: DATA.chapters.find(c => c.id === l.chapter), label: '星を増やす練習: ' + l.title };
    return { line: null, mode: 'mix', label: 'ランダム実戦で総仕上げ' };
  }
  function startTask(t) {
    if (t.mode === 'mix') return startMix();
    openLine(t.line.id, t.mode);
  }

  /* ---------- 進捗ダッシュボード ---------- */
  const dots = l => { const b = stars(l); return h('span', { class: 'stars', title: '星 ' + b + '/3' }, [1, 2, 3].map(i => h('i', { class: i <= b ? 'f' : '' }, '★'))); };
  const examBtn = c => h('button', { class: 'btn sm' + (passed(c.id) ? '' : ' exam'), onclick: () => startExam(c) }, passed(c.id) ? '試験をもう一度' : '📝 試験を受ける');
  const badges = l => [
    l.side === 'gote' ? h('span', { class: 'badge gote' }, '後手番') : null,
    h('span', { class: 'badge b' }, '対' + (l.form ? l.form.short : l.opponent)),
    h('span', { class: 'badge' }, '研究度 ' + '★'.repeat(l.level) + '☆'.repeat(3 - l.level)),
    h('span', { class: 'badge ' + (l.result === 'success' ? 's' : 'c') }, l.result === 'success' ? '成功パターン' : '対策されたとき')
  ];

  let homeGreet = {};
  function renderHome() {
    const el = $('#view-home'); el.innerHTML = '';
    const sec = totalSec(), tPct = Math.min(100, sec / GOAL_SEC * 100);
    const mPct = LINES.reduce((a, l) => a + lineScore(l), 0) / LINES.length * 100;
    const nMaster = LINES.filter(mastered).length;
    const t = nextTask();
    if (!homeGreet.text || homeGreet.key !== t.mode + (t.line ? t.line.id : '')) { // 画面を開くたびにセリフが変わりすぎないよう保持
      const anySeen = LINES.some(l => rec(l.id).seen);
      homeGreet = { key: t.mode + (t.line ? t.line.id : ''), mood: t.mode === 'mix' ? 'cheer' : anySeen ? 'happy' : 'normal',
        text: K.say(t.mode === 'mix' ? 'greetDone' : !anySeen ? 'greetNew' : t.mode === 'drill' ? 'greetDue' : 'greet') };
    }
    let streak = 0; { const d = new Date(); if (!store.time[today()]) d.setDate(d.getDate() - 1);
      for (;;) { const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if (store.time[k] > 0) { streak++; d.setDate(d.getDate() - 1); } else break; } }

    el.append(h('div', { class: 'card' },
      h('div', { class: 'row sp' },
        sensei(homeGreet.mood, h('div', {}, homeGreet.text), h('div', { class: 'muted', style: 'margin-top:4px' }, '次にやること：' + t.label),
          h('div', { class: 'muted' }, '★1 ガイドを最後まで／★2 練習をクリア／★3 ノーミスでクリア。章の試験はいつでも受けられて、通ればその章は合格です。')),
        h('button', { class: 'btn primary big', onclick: () => startTask(t) }, t.mode === 'study' ? 'ガイド付きで指す ▶' : t.mode === 'drill' ? '復習する ▶' : '実戦する ▶'))));

    el.append(h('details', Object.assign({ class: 'card intro' }, LINES.some(l => rec(l.id).seen) ? {} : { open: '' }),
      h('summary', {}, 'はじめに：右四間飛車とは／学ぶ順番'),
      h('p', {}, '右四間飛車は、飛車を右から4番目の筋（4筋）に回し、腰掛け銀（5六）・桂（3七）・角のラインを合わせて「4四」の一点を集中攻撃する戦法です。相手が △4四歩 と角道を止めたときに使えます。'),
      h('p', {}, '角道を止める相手は大きく2種類。どちらに対しても自分の攻めの形はほぼ同じで、違うのは「囲う順番」と「攻めた後の手筋」です。'),
      h('ul', {},
        h('li', {}, h('b', {}, '居飛車（雁木・矢倉）'), '：攻めの形を先に作り、囲いは最低限。相手の反撃（△8六歩）への受けも合わせて学びます（第2〜3章）。'),
        h('li', {}, h('b', {}, '振り飛車（四間飛車）'), '：先に玉を囲ってから攻める。相手の銀の位置（3二か4三か）で仕掛けの成否が決まります（第4〜5章）。')),
      h('p', {}, '相手がどの形かは「飛車」と「左の銀」の2か所を見れば分かります。 ', h('button', { class: 'btn sm', onclick: () => show('forms') }, '相手の形の見分け方 ▶')),
      h('p', {}, '言葉やマスの名前が分からないとき、相手が定跡とちがう手を指してきたときは ', h('button', { class: 'btn sm', onclick: () => show('help') }, '困ったときは ▶')),
      h('p', { class: 'muted' }, '第1章で両方の駒組みを自分の手で並べて覚えます。順番は自由なので、「定跡一覧」から好きな章を先に選んでも構いません。')));
    el.append(h('div', { class: 'card grid g4' },
      h('div', { class: 'stat' }, h('div', { class: 'ring', style: '--p:' + mPct.toFixed(1) + ';--c:var(--acc2)' }, h('div', {}, Math.round(mPct) + '%', h('small', {}, '習得率'))), h('div', { class: 'lbl' }, nMaster + ' / ' + LINES.length + ' ライン習得')),
      h('div', { class: 'stat' }, h('div', { class: 'ring', style: '--p:' + tPct.toFixed(1) + ';--c:var(--gold)' }, h('div', {}, (sec / 3600).toFixed(1) + 'h', h('small', {}, '/ ' + DATA.goalHours + '時間'))), h('div', { class: 'lbl' }, '総学習時間 ' + fmtTime(sec))),
      h('div', { class: 'stat' }, h('div', { class: 'num' }, fmtTime(store.time[today()] || 0)), h('div', { class: 'lbl' }, '今日の学習'), h('div', { class: 'num', style: 'margin-top:8px' }, streak + '日'), h('div', { class: 'lbl' }, '連続学習')),
      h('div', { class: 'stat' }, h('div', { class: 'num' }, fmtTime(Math.max(0, GOAL_SEC - sec))), h('div', { class: 'lbl' }, '目標まで残り'),
        h('div', { class: 'num', style: 'margin-top:8px' }, LINES.reduce((a, l) => a + stars(l), 0) + ' / ' + LINES.length * 3), h('div', { class: 'lbl' }, '集めた星 ★'))));

    // 10時間ロードマップ
    const colors = ['#8a6d3b', '#2f6f5e', '#b8402a', '#3a5a8c', '#7a4a8c', '#56616b'];
    const core = DATA.chapters.filter(c => !c.bonus), totalH = core.reduce((a, c) => a + c.hours, 0);
    const road = h('div', { class: 'road' }, core.map((c, i) => {
      const ls = LINES.filter(l => l.chapter === c.id);
      const p = ls.length ? ls.reduce((a, l) => a + lineScore(l), 0) / ls.length : 0;
      return h('div', { style: 'width:' + (c.hours / totalH * 100) + '%;background:' + colors[i % colors.length], title: c.title + '（目安' + c.hours + '時間）' }, h('b', { style: 'width:' + (100 - p * 100) + '%;left:auto;right:0' }), h('span', { style: 'position:relative' }, c.short));
    }));
    el.append(h('div', { class: 'card' }, h('h3', {}, DATA.goalHours + '時間ロードマップ'),
      h('p', { class: 'muted' }, '帯の幅＝各章の目安時間、濃い部分＝習得済み。赤い線が現在の学習時間です。第6章からあと（応用編・中盤）は、10時間には含みません。'),
      h('div', { class: 'road-wrap' }, h('div', { class: 'road-mark', style: 'left:' + Math.max(3, Math.min(97, tPct)) + '%' }, '現在 ' + (sec / 3600).toFixed(1) + 'h'), road)));

    // 章ごとの進捗（序盤・基本編／序盤・応用編／中盤 に分けて表示）
    for (const [gname, cs] of chapGroups()) el.append(h('h3', { class: 'sec' }, gname), h('div', { class: 'grid g2' }, cs.map(c => {
      const ls = LINES.filter(l => l.chapter === c.id);
      const p = ls.length ? ls.reduce((a, l) => a + lineScore(l), 0) / ls.length * 100 : 0;
      const ts = ls.reduce((a, l) => a + (store.lineTime[l.id] || 0), 0);
      return h('div', { class: 'card', style: 'margin:0' },
        h('div', { class: 'chap-head' }, h('h3', {}, c.title), chapDone(c.id) ? h('span', { class: 'badge pass' }, '合格') : h('span', { class: 'muted' }, '★ ' + ls.reduce((a, l) => a + stars(l), 0) + ' / ' + ls.length * 3)),
        h('p', { class: 'muted', style: 'margin:.3rem 0 .6rem' }, c.desc),
        h('div', { class: 'row sp muted' }, h('span', {}, '習得度'), h('span', {}, Math.round(p) + '%')), h('div', { class: 'bar' }, h('i', { style: 'width:' + p + '%' })),
        h('div', { class: 'row sp muted', style: 'margin-top:6px' }, h('span', {}, '学習時間'), h('span', {}, fmtTime(ts) + ' / 目安 ' + fmtTime(c.hours * 3600))), h('div', { class: 'bar t' }, h('i', { style: 'width:' + Math.min(100, ts / (c.hours * 3600) * 100) + '%' })),
        h('div', { class: 'row', style: 'margin-top:10px' }, examBtn(c)));
    })));
    el.append(...endgameCard());

    // 日別
    const days = [], d = new Date(); d.setDate(d.getDate() - 13);
    for (let i = 0; i < 14; i++) { const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); days.push({ k, lbl: (d.getMonth() + 1) + '/' + d.getDate(), short: i === 0 || d.getDate() === 1 ? (d.getMonth() + 1) + '/' + d.getDate() : String(d.getDate()), s: store.time[k] || 0 }); d.setDate(d.getDate() + 1); }
    const mx = Math.max(1800, ...days.map(x => x.s));
    el.append(h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', {}, '直近14日の学習時間'),
      h('div', { class: 'days', style: 'margin-top:10px' }, days.map(x => h('div', { title: x.lbl + ' ' + fmtTime(x.s) }, x.s ? h('span', {}, Math.round(x.s / 60) + '分') : null, h('i', { style: 'height:' + (x.s / mx * 70) + 'px' }), h('span', {}, x.short))))));

    el.append(h('div', { class: 'card' }, h('h3', {}, 'データ'),
      h('div', { class: 'row', style: 'margin-top:8px' },
        h('button', { class: 'btn sm', onclick: exportData }, '進捗を書き出す'),
        h('button', { class: 'btn sm', onclick: importData }, '進捗を読み込む'),
        h('button', { class: 'btn sm', onclick: () => { if (confirm('進捗をすべて消去しますか？')) { store = { lines: {}, time: {}, lineTime: {} }; save(); renderHome(); } } }, '進捗をリセット'))));
  }
  function exportData() {
    const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(store)], { type: 'application/json' })), download: 'migishiken-progress.json' });
    document.body.append(a); a.click(); a.remove();
  }
  function importData() {
    const inp = h('input', { type: 'file', accept: 'application/json' });
    inp.addEventListener('change', () => { const f = inp.files[0]; if (!f) return; f.text().then(t => { try { const s = JSON.parse(t); if (!s.lines || !s.time) throw 0; store = s; store.lineTime = store.lineTime || {}; save(); renderHome(); } catch (e) { alert('読み込めませんでした'); } }); });
    inp.click();
  }

  /* ---------- 相手の形（見分け方・クイズ） ---------- */
  const FORMS = DATA.forms, NUM = ['①', '②', '③', '④'];
  const SIGNAL = { go: '青信号：仕掛ける', stop: '赤信号：仕掛けない', turn: '黄信号：進路変更' };
  const signalEl = f => f.signal ? h('span', { class: 'badge sig-' + f.signal }, SIGNAL[f.signal]) : null;
  const marksEl = f => h('ol', { class: 'marks' }, f.marks.map((m, i) => h('li', {}, h('i', {}, NUM[i]), h('span', {}, rich(vt(m.txt))))));
  // 相手陣（一〜四段目）だけを切り出した小さな盤。目印のマスに番号を付ける
  function miniBoard(pos, form, r1) {
    const rows = [0, 1, 2, 3].map(i => (r1 || 1) + i); if (flipped()) rows.reverse();
    const board = h('div', { class: 'board mini' });
    for (const r of rows) for (const f of FILES()) {
      const pc = S.get(pos, f, r), mi = form ? form.marks.findIndex(m => m.f === f && m.r === r) : -1;
      board.append(h('div', Object.assign({ class: 'cell' + (mi >= 0 ? ' mark' : ''), 'data-sq': f + '-' + r }, mi >= 0 ? { 'data-n': NUM[mi] } : {}), pc ? pieceEl(pc) : null));
    }
    return h('div', { class: 'mini-wrap' + (flipped() ? ' flip' : '') },
      coordsEl(), h('span', {}),
      board, h('div', { class: 'ranks' }, rows.map(r => h('span', {}, S.KAN[r]))));
  }
  const samplePos = f => lineById(f.sample[0]).positions[f.sample[1]];
  const QUIZ_FORMS = FORMS.filter(f => !f.generic);
  const QUIZ_POOL = []; // 仕掛け前の、形がはっきりしている局面
  LINES.forEach(l => l.forms.forEach((x, p) => { if (x.live && !x.form.generic) QUIZ_POOL.push({ pos: l.positions[p], form: x.form }); }));
  const Q = { cur: null, ans: null, streak: 0 };
  function nextQuiz() {
    const fs = QUIZ_FORMS.filter(f => !Q.cur || f !== Q.cur.form), f = fs[Math.floor(Math.random() * fs.length)];
    const pool = QUIZ_POOL.filter(x => x.form === f);
    Q.cur = pool[Math.floor(Math.random() * pool.length)]; Q.ans = null;
  }
  function answerQuiz(f) {
    if (Q.ans) return;
    Q.ans = f;
    Q.streak = f === Q.cur.form ? Q.streak + 1 : 0;
    store.quiz = store.quiz || { best: 0, n: 0, ok: 0 };
    store.quiz.n++; if (f === Q.cur.form) store.quiz.ok++;
    store.quiz.best = Math.max(store.quiz.best, Q.streak);
    save(); renderForms(true);
  }
  function formCard(f) {
    const ls = LINES.filter(l => l.form === f);
    return h('div', { class: 'card form-card', id: 'form-' + f.id, style: 'margin:0' },
      h('div', { class: 'row', style: 'gap:6px' }, h('h3', {}, f.name), h('span', { class: 'badge b' }, f.kind), signalEl(f)),
      h('p', { class: 'catch' }, vt(f.catch)),
      miniBoard(samplePos(f), f),
      marksEl(f),
      h('p', { class: 'muted', style: 'margin:.4rem 0' }, rich(f.memo)),
      h('div', { class: 'plan' }, h('b', {}, 'こう攻める'), h('div', {}, rich(f.plan)), h('div', { class: 'word' }, '合言葉：' + f.word)),
      h('div', { class: 'row', style: 'gap:4px;margin-top:8px' }, h('span', { class: 'muted' }, 'この形の定跡：'),
        ls.map(l => h('button', { class: 'btn sm', onclick: () => openLine(l.id, 'study') }, l.title.split('：')[0]))));
  }
  function renderForms(keepScroll) {
    const el = $('#view-forms'), y = window.scrollY; el.innerHTML = '';
    if (!Q.cur) nextQuiz();
    const by = id => FORMS.find(f => f.id === id);
    const jump = (id, cls, top, sub) => h('button', { class: 'flow-leaf ' + (cls || ''), onclick: () => { const t = $('#form-' + id); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, h('b', {}, top), h('span', {}, sub));
    el.append(h('div', { class: 'card' }, h('h2', {}, '相手の形の見分け方'),
      sensei('normal', h('div', {}, '相手の形は、ぜんぶ覚えなくて大丈夫です♪ 見る場所は「飛車」と「左の銀」の2か所だけ。上から順番にチェックしていきましょう。')),
      h('div', { class: 'flow' },
        h('div', { class: 'flow-step' }, h('span', { class: 'step' }, 'STEP 1'), h('b', {}, '相手の飛車はどの筋？'), h('span', { class: 'muted' }, '（盤の上の数字で数えます）'), flipBtn(() => renderForms(true))),
        h('div', { class: 'flow-cols' },
          h('div', { class: 'flow-col' },
            h('div', { class: 'flow-ans' }, h('b', {}, '8筋のまま'), ' → 居飛車'),
            h('div', { class: 'flow-step' }, h('span', { class: 'step' }, 'STEP 2'), h('b', {}, '左の銀はどこ？')),
            jump('gangi', '', '4三（歩の真うしろ）', '→ 雁木：角交換をねらう'),
            jump('yagura', '', vt('3三（1つ{右}）'), '→ 矢倉：桂と▲3五歩でねらう')),
          h('div', { class: 'flow-col' },
            h('div', { class: 'flow-ans' }, h('b', {}, '4筋に動いた'), ' → 四間飛車（振り飛車）'),
            h('div', { class: 'flow-step' }, h('span', { class: 'step' }, 'STEP 2'), h('b', {}, '左の銀はどこ？')),
            jump('s32', 'go', '3二のまま', '→ 青信号：▲4五歩で仕掛ける'),
            jump('s43', 'stop', '4三', '→ 赤信号：仕掛けず銀冠へ'),
            jump('s54', 'turn', '5四', '→ 黄信号：▲3八飛に進路変更')))),
      h('p', { class: 'muted', style: 'margin:.6rem 0 0' }, '「左の銀」＝相手の角（2二）のそばにいる銀のこと。マスの呼び方は「4三」なら、上の数字が4の列・右の漢字が三の段です。盤面の「ガイド」でも、形が決まった瞬間に同じ番号で目印が光ります。')));

    // クイズ
    const c = Q.cur, right = Q.ans && Q.ans === c.form, best = (store.quiz || {}).best || 0;
    el.append(h('div', { class: 'card', id: 'quiz' },
      h('div', { class: 'row sp' }, h('h3', {}, '見分けクイズ'), h('div', { class: 'row' }, flipBtn(() => renderForms(true)), h('span', { class: 'muted' }, '連続正解 ' + Q.streak + '　／　最高 ' + best))),
      h('div', { class: 'quiz' },
        h('div', {}, miniBoard(c.pos, Q.ans ? c.form : null)),
        h('div', {},
          h('p', { style: 'margin:0 0 8px;font-weight:700' }, Q.ans ? (right ? '正解です♪' : 'おしい！ これは「' + c.form.short + '」です。') : 'この相手の形は、どれでしょう？'),
          Q.ans ? null : h('p', { class: 'muted', style: 'margin:0 0 8px' }, 'まず飛車の筋、次に左の銀の位置を見ます。'),
          h('div', { class: 'quiz-opts' }, ['gangi', 'yagura', 's32', 's43', 's54'].map(by).map(f =>
            h('button', { class: 'btn' + (Q.ans && f === c.form ? ' ok' : Q.ans === f ? ' ng' : ''), disabled: Q.ans ? '' : null, onclick: () => answerQuiz(f) }, f.short))),
          Q.ans ? h('div', { class: 'quiz-fb' }, marksEl(c.form),
            right ? null : h('p', { class: 'muted', style: 'margin:.3rem 0' }, '「' + Q.ans.short + '」は：' + vt(Q.ans.marks[1].txt)),
            h('div', { class: 'word' }, '合言葉：' + c.form.word),
            h('button', { class: 'btn primary', style: 'margin-top:8px', onclick: () => { nextQuiz(); renderForms(true); } }, '次の問題 ▶')) : null))));

    el.append(h('h3', { class: 'sec' }, '居飛車（飛車が8筋のまま）— 銀が4三なら雁木、3三なら矢倉'));
    el.append(h('div', { class: 'grid g2' }, formCard(by('gangi')), formCard(by('yagura'))));
    el.append(h('h3', { class: 'sec' }, '四間飛車（飛車が4筋）— 銀の位置が「仕掛けの信号」'));
    el.append(h('div', { class: 'grid g2' }, formCard(by('s32')), formCard(by('s43')), formCard(by('s54'))));
    if (keepScroll) window.scrollTo(0, y);
  }

  /* ---------- 困ったときQ&A（初心者が詰まりやすいところ） ---------- */
  const goForm = id => { show('forms'); const t = $('#form-' + id); if (t) t.scrollIntoView({ block: 'start' }); };
  const FAQ = [
    { q: '相手が定跡とちがう手を指してきた', a: [
      '定跡は「手順」ではなく「形とねらい」を覚えるものです。ちがう手を指されたら、次の3つを順番に確認しましょう。',
      ['自分の形はできている？ 銀5六・飛4八・桂3七、そして玉は囲った？（まだなら、まず形を完成させる）',
        '相手の左の銀はどこ？ 四間飛車で3二のままなら仕掛ける、4三なら仕掛けない。',
        '4四のマスの数は？ あなたの利きが相手より多ければ、▲4五歩と仕掛けて大丈夫です。'],
      '盤面の「🔢 利きを数える」で、3つ目をいつでも確かめられます。'],
      links: [['相手の形の見分け方', () => show('forms')]] },
    { q: '相手が△4四歩と角道を止めてくれない', a: [
      '右四間飛車は「相手が△4四歩と角道を止めたとき」に使う戦法です。4四に歩がないと攻める目標がありません。',
      '止めてこない相手に無理に▲4八飛と回る必要はありません。相手が角交換してきたときは、銀をななめに繰り出す「早繰り銀」で戦うのが分かりやすいです（第7章）。'],
      links: [['早繰り銀の駒組みを開く', () => openLine('ka0', 'study')]] },
    { q: '手順が長くて覚えられない', a: [
      '1手ずつ覚えようとすると大変です。先に「目指す形」を見て、4つのかたまりで覚えましょう。',
      ['角道を開ける（▲7六歩）＋ 飛車先を1つ（▲2六歩）', '銀を5六へ（▲4八銀 → ▲4六歩 → ▲4七銀 → ▲5六銀）', '飛車を4八へ（▲4八飛）', '桂を3七へ（▲3六歩 → ▲3七桂）、そして ▲4五歩'],
      '振り飛車が相手のときは、2つ目の前に玉を囲います（▲6八玉 → ▲7八玉 → ▲5八金右）。居飛車が相手のときは、攻めの形を先に作ってから囲います。',
      'ガイドの駒組み中は「🎯 目指す形」がいつでも見られます。'],
      links: [['第1章のガイドを開く', () => openLine('k2', 'study')]] },
    { q: '有利・優勢と言われても、そのあと勝てない', a: [
      '定跡が終わったあとは、次の順番で考えると大きく間違えません。',
      ['得した駒は、まず自分の守りに使えないか考える（受けて勝つのがいちばん確実）',
        '攻めるときは「数を足す」。取った駒を攻めたいマスの近くに打って、利きの枚数で上回る',
        '歩が相手陣に届きそうなら「と金」を作る。と金は取られても歩しか渡さない',
        '最後は相手の玉のそばの金・銀をはがしていく'],
      '玉をつかまえる練習には、1手詰・3手詰の詰将棋を毎日少しずつ解くのが近道です。'] },
    { q: '相手が固く受けてきて、攻めが続かない', a: [
      '先に△4三銀と上がられた形は、▲4五歩と仕掛けてもうまくいきません。無理に攻めないのも右四間飛車の大事な技術です。',
      ['玉を固め直す（▲8六歩 → ▲8七銀の銀冠）', '飛車を3筋へ回す（▲3八飛）', '飛車を2筋へ戻す（▲2八飛）'],
      '第5章「対策されたとき」で、この3つの切り替えを練習できます。'],
      links: [['赤信号（4三銀型）を見る', () => goForm('s43')]] },
    { q: '評価値や「互角」の意味が分からない', a: [
      'AIの点数は、＋があなた（先手）有利です。目安は、100未満が互角、300前後で指しやすい〜有利、600前後で優勢、1500以上で勝勢。',
      '「対策されたとき」のラインが互角で終わるのは失敗ではありません。相手が正しく受けたら互角になるのが普通で、そこからが本当の勝負です。'] },
    { q: '後手番（あとから指す側）になったらどうする？', a: [
      '後手番でも形は同じで、盤の向きが逆になるだけです。第6章で、後手を持って練習できます。',
      ['飛車は6二（先手の4八にあたる）', '銀は5四（先手の5六にあたる）', '桂は7三（先手の3七にあたる）', '仕掛けは △6五歩（先手の▲4五歩にあたる）'],
      '後手は1手おくれて組むことになるので、無理に攻め切ろうとせず、互角で十分と考えましょう。相手が角道を止めてこないときは、自分から角交換して早繰り銀にします（第7章）。'],
      links: [['後手番の駒組みを開く', () => openLine('gk1', 'study')]] },
    { q: '相手の駒が逆さまで読みにくい', a: [
      '盤の下の「⇅ 相手の視点で見る」で盤を180度回せます。相手の囲いや銀の位置を、相手側から正面向きで確認できます。',
      '成った駒は赤い字で表示されます（と＝歩、成香・成桂・成銀、馬＝角、龍＝飛）。'] },
    { q: '歩が打てないマスがある（二歩）', a: [
      '同じ筋（たての列）に、自分の成っていない歩を2枚置くことはできません。これを「二歩」と言い、指すと反則負けになります。',
      '歩を打ち直す手筋や継ぎ歩を使うときは、その筋に自分の歩が残っていないかを先に見ましょう。と金は歩に数えないので、と金のある筋には打てます。'] }
  ];
  let faqOpen = 0;
  function faqCard() {
    return h('div', { class: 'card' }, h('h2', {}, '困ったときは'),
      h('p', { class: 'muted', style: 'margin:.3rem 0 .6rem' }, '将棋を始めたばかりの人が、定跡の勉強でつまずきやすいところをまとめました。'),
      FAQ.map((x, i) => h('details', Object.assign({ class: 'faq', ontoggle: e => { if (e.target.open) faqOpen = i; } }, i === faqOpen ? { open: '' } : {}),
        h('summary', {}, x.q),
        x.a.map(p => Array.isArray(p) ? h('ol', {}, p.map(li => h('li', {}, rich(li)))) : h('p', {}, rich(p))),
        x.links ? h('div', { class: 'row' }, x.links.map(([t, fn]) => h('button', { class: 'btn sm', onclick: fn }, t + ' ▶'))) : null)));
  }

  /* ---------- 用語と符号 ---------- */
  const F = { sq: null, ans: null, streak: 0, q: '' };
  function nextFugo() { F.sq = { f: 1 + Math.floor(Math.random() * 9), r: 1 + Math.floor(Math.random() * 9) }; F.ans = null; }
  function renderHelp(keepScroll) {
    const el = $('#view-help'), y = window.scrollY; el.innerHTML = '';
    if (!F.sq) nextFugo();
    const name = q => q.f + S.KAN[q.r], pos0 = S.initial(), ok = F.ans && F.ans.f === F.sq.f && F.ans.r === F.sq.r;
    const board = h('div', { class: 'board' });
    for (const r of rankList(9)) for (const f of FILES()) {
      const pc = S.get(pos0, f, r), isAns = F.ans && F.sq.f === f && F.sq.r === r, isBad = F.ans && !ok && F.ans.f === f && F.ans.r === r;
      board.append(h('div', { class: 'cell' + (isAns ? ' hint' : '') + (isBad ? ' wrong' : ''), 'data-sq': f + '-' + r,
        onclick: () => { if (F.ans) return; F.ans = { f, r }; F.streak = F.ans.f === F.sq.f && F.ans.r === F.sq.r ? F.streak + 1 : 0; store.fugoBest = Math.max(store.fugoBest || 0, F.streak); save(); renderHelp(true); } }, pc ? pieceEl(pc) : null));
    }
    el.append(faqCard());
    el.append(h('div', { class: 'card fugo' }, h('h2', {}, '符号（マスの名前）の読み方'),
      h('div', { class: 'trainer', style: 'margin-top:10px' },
        h('div', { class: 'board-wrap' + (flipped() ? ' flip' : '') },
          h('div', { class: 'bgrid' }, coordsEl(), h('span', {}), board, h('div', { class: 'ranks r9' }, rankList(9).map(r => h('span', {}, S.KAN[r])))),
          h('div', { class: 'row sp', style: 'margin-top:6px' }, h('span', {}), flipBtn(() => renderHelp(true)))),
        h('div', {},
          h('ul', { class: 'plain' },
            h('li', {}, h('b', {}, 'マスの名前＝「筋の数字」＋「段の漢数字」。'), rich(' 4三なら、上の数字が4の列を下にたどり、右の漢字が三の行とぶつかるマスです。')),
            h('li', {}, h('b', {}, '▲はあなた（先手）、△は相手（後手）。'), rich(' ▲7六歩は「あなたが、歩を7六へ動かした」と読みます。')),
            h('li', {}, h('b', {}, '行き先だけを書きます。'), ' どこから動いたかは書かないので、「そのマスへ行ける歩はどれか」を盤で探します。'),
            h('li', {}, rich('同歩 は「直前に相手が指したのと同じマスで、歩で取る」。2二角成 の「成」は裏返すこと、4三歩打 の「打」は持ち駒を置くことです。'))),
          h('p', { class: 'muted' }, '解説文の中の 4四 のようなマスの名前は、マウスを乗せる（スマホはタップする）と盤の上で光ります。点線の付いた言葉はタップすると意味が出ます。'),
          h('div', { class: 'plan' },
            h('div', { class: 'row sp' }, h('b', {}, 'マス当てクイズ'), h('span', { class: 'muted' }, '連続正解 ' + F.streak + '　／　最高 ' + (store.fugoBest || 0))),
            h('p', { style: 'margin:.4rem 0;font-size:1.05rem' }, F.ans ? (ok ? '正解です♪ そこが ' + name(F.sq) + ' です。' : 'おしい！ そこは ' + name(F.ans) + ' です。' + name(F.sq) + ' は緑のマスですよ。') : h('span', {}, h('b', { style: 'font-size:1.4rem;color:var(--acc)' }, name(F.sq)), ' のマスを、左の盤でタップしてください。')),
            F.ans ? h('button', { class: 'btn primary', onclick: () => { nextFugo(); renderHelp(true); } }, '次の問題 ▶') : null)))));

    const q = F.q.trim();
    const list = h('div', {});
    const draw = () => {
      list.innerHTML = '';
      const qq = F.q.trim();
      for (const g of GL.groups) {
        const ts = GL.terms.filter(t => t.g === g.id && (!qq || (t.t + (t.also || []).join('') + t.d).includes(qq)));
        if (!ts.length) continue;
        list.append(h('h3', { class: 'sec' }, g.name), h('dl', { class: 'gloss' }, ts.flatMap(t => [h('dt', {}, t.pat ? '〜' + t.t : t.t), h('dd', {}, t.d)])));
      }
      if (!list.children.length) list.append(h('p', { class: 'muted' }, '「' + qq + '」は見つかりませんでした。'));
    };
    draw();
    el.append(h('div', { class: 'card' }, h('div', { class: 'row sp' }, h('h2', {}, '用語集'),
      h('input', { class: 'search', type: 'search', placeholder: '言葉をさがす（例：ヒモ）', value: q, oninput: e => { F.q = e.target.value; draw(); } })),
      h('p', { class: 'muted', style: 'margin:.3rem 0 0' }, '解説に出てくる言葉を、やさしい言い方でまとめました。解説文の中で点線の付いた言葉をタップしても、同じ説明が出ます。'), list));
    if (keepScroll) window.scrollTo(0, y);
  }

  /* ---------- 定跡一覧 ---------- */
  function renderLines() {
    const el = $('#view-lines'); el.innerHTML = '';
    el.append(h('div', { class: 'card' }, h('div', { class: 'row sp' },
      h('div', {}, h('h2', {}, '定跡一覧'), h('p', { class: 'muted', style: 'margin:0' }, 'まず「ガイド」で光るマスに従って自分で指しながら意味を理解 →「練習」でガイドなしで指す。星は ★1 ガイドを最後まで／★2 練習をクリア／★3 ノーミスでクリア。章ごとの「試験」はいつでも受けられ、通ればその章は合格です。')),
      h('button', { class: 'btn primary', onclick: startMix }, 'ランダム実戦 ▶'))));
    // 序盤マップ：相手の出方 → どの定跡を開くか（未収録のものも正直に載せる）
    const MAP = [
      ['あなたが先手番（▲7六歩△3四歩▲2六歩のあと）', [
        ['△4四歩と角道を止めて、飛車を4筋へ（四間飛車）', '右四間飛車', 's1', '第4・5章'],
        ['△4四歩と角道を止めて、飛車を3筋へ（三間飛車）', '右四間飛車', 't1', '第8章'],
        ['△4四歩と角道を止めて、飛車を5筋へ（中飛車）', '右四間飛車', 'n1', '第8章'],
        ['△4四歩と角道を止めて、飛車は動かさない（雁木・矢倉）', '右四間飛車', 'g1', '第2・3章'],
        ['△8八角成と角交換してくる', '早繰り銀', 'ka0', '第7章'],
        ['△8四歩〜△8五歩と飛車先を突いてくる', '自分から角交換→早繰り銀', 'ka3', '第7章'],
        ['△3五歩〜△3二飛（早石田）', '▲4八銀で受ける', 'h1', '第9章'],
        ['角道を開けたまま△5四歩〜△5二飛（ゴキゲン中飛車）', '銀を急いで4六へ（超速）', 'go1', '第8章'],
        ['角道を開けたまま△4二飛（角交換四間飛車）', '玉を固めて待つ', 'kf1', '第8章']]],
      ['あなたが先手番（▲7六歩△8四歩のあと）', [
        ['△8五歩から銀をまっすぐ出してくる（原始棒銀）', '▲7七角と▲9六歩で受ける', 'b1', '第9章'],
        ['△4四歩と角道を止めてくる', '右四間飛車', 'ya1', '第9章'],
        ['△7七角成と角交換してくる', '早繰り銀', 'ka4', '第7章'],
        ['△8五歩を突かずに△3四歩', '▲2五歩から角交換→早繰り銀', 'ka3', '第7章']]],
      ['あなたが後手番', [
        ['相手が▲6六歩と角道を止めて飛車を振る（四間飛車）', '後手番の右四間飛車', 'gk1', '第6章'],
        ['相手が▲6六歩と角道を止めて矢倉', '後手番の右四間飛車', 'gy1', '第6章'],
        ['相手が角道を止めずに▲2六歩', '自分から角交換→早繰り銀', 'gka', '第7章'],
        ['相手が▲5六歩〜▲5八飛（先手中飛車）', '銀を7三→6四へ', 'gm1', '第10章'],
        ['相手が▲7五歩〜▲7八飛（石田流）', '飛車が浮いたら角交換', 'gi1', '第10章'],
        ['石田流からいきなり▲7四歩（早石田）', '▲5五角に△3三角', 'gi2', '第10章'],
        ['角交換のあと相手が棒銀', '△1四歩で受ける', 'gb1', '第10章'],
        ['相手が初手▲2六歩（相掛かりなど）', null, null, '準備中']]]];
    el.append(h('details', { class: 'card omap', open: store.mapOpen !== false ? '' : null, ontoggle: e => { store.mapOpen = e.target.open; save(); } },
      h('summary', {}, h('b', {}, '🗺 序盤マップ'), h('span', { class: 'muted' }, '　相手の指し方から、開く定跡を探す')),
      MAP.map(([head, rows]) => [h('h4', {}, head), h('div', { class: 'omap-rows' }, rows.map(([op, me, id, ch]) => h('div', { class: 'omap-row' + (id ? '' : ' todo') },
        h('span', { class: 'op' }, rich(op)), h('span', { class: 'me' }, me ? '→ ' + me : '→ まだ収録していません'),
        id ? h('button', { class: 'btn sm', onclick: () => openLine(id, 'study') }, ch + ' ▶') : h('span', { class: 'badge' }, ch))))]).flat()));
    // 手筋辞典：名前のついた手筋を、図と、定跡の中の実例で説明する
    // 図は [筋, 段, 駒]（v=相手の駒、+=成り駒）。最後の mark が「打つ・指す駒」。at は「その手を指す直前」の手数
    const TESUJI = [
      ['歩の手筋', [
        ['垂れ歩', 'たれふ', '次に成れるマス（相手陣の1つ手前）に歩を打つ手。すぐには何も取れませんが、次に「と金」ができます。相手は歩で取れないことが多く、じわじわ効いてきます。', [[2, 4, 'P'], [3, 2, 'vG'], [2, 1, 'vN'], [1, 1, 'vL'], [1, 3, 'vP'], [3, 3, 'vP']], [2, 4], '▲2四歩。次に▲2三歩成で、と金ができる', null],
        ['叩きの歩', 'たたきのふ', '相手の駒の頭（すぐ前）に歩を打つ手。取らせることで、相手の駒を動かして形を崩します。取らなければ次に駒が取れます。', [[4, 3, 'P'], [4, 2, 'vR'], [3, 2, 'vS'], [5, 2, 'vG']], [4, 3], '▲4三歩。△同飛でも△同銀でも形が崩れる', ['s4', 32, '▲4三歩']],
        ['突き捨ての歩', 'つきすてのふ', '盤上の歩を突いて、わざと相手に取らせる手。相手の歩を動かして、攻め駒の通り道や、歩を打つ場所を作ります。「開戦は歩の突き捨てから」という格言もあります。', null, null, null, ['y2', 28, '▲3五歩']],
        ['継ぎ歩', 'つぎふ', '歩を突き捨てたあと、同じ筋にもう1枚歩を打つ手。相手の歩を前へつり出して、その後ろに空間を作ります。', [[2, 5, 'P'], [2, 4, 'vP'], [3, 2, 'vG'], [2, 2, 'vB']], [2, 5], '▲2四歩△同歩のあと、▲2五歩ともう1枚', ['g2', 34, '▲2四歩〜▲2五歩']],
        ['合わせの歩', 'あわせのふ', '相手の歩の前に自分の歩を打って、歩の交換を迫る手。取らせたあとに駒が前へ出られます。「歩の打ち直し」も同じ考え方です。', null, null, null, ['s3', 28, '▲4五歩']],
        ['焦点の歩', 'しょうてんのふ', '相手の駒が2枚以上利いているマスに歩を打つ手。どの駒で取っても、その駒が元の場所の守りから外れます。', [[3, 3, 'P'], [2, 2, 'vB'], [3, 2, 'vG'], [2, 1, 'vN'], [3, 1, 'vK']], [3, 3], '▲3三歩。角・金・桂のどれで取っても形が崩れる', null],
        ['拠点の歩', 'きょてんのふ', '相手陣の近くに歩を打って（または進めて）、次の攻めの足場にする手。その歩に支えられて、持ち駒を打ち込めます。', null, null, null, ['m4', 40, '▲4四歩']],
        ['底歩', 'そこふ', '自陣のいちばん下の段に歩を打つ受け。特に金の下に打つ「金底の歩」は、相手の飛車（龍）の横利きを止める、とても堅い受けです。', [[5, 9, 'P'], [5, 8, 'G'], [7, 8, 'K'], [2, 9, 'v+R'], [7, 9, 'S']], [5, 9], '▲5九歩。龍の横利きが玉に届かなくなる', null],
        ['連打の歩', 'れんだのふ', '同じ筋に歩を続けて打つ手。取らせ続けて、相手の飛車や香を自陣から遠ざけたり、利きを止めたりします。歩がたくさんあるときの手筋です。', null, null, null, null]]],
      ['両取りの手筋', [
        ['割り打ちの銀', 'わりうちのぎん', '相手の飛車と金（または金と金）が1マス空けて横に並んでいるとき、そのななめ後ろに銀を打つ両取り。銀はななめ後ろに動けるので、2枚を同時に狙えます。', [[7, 1, 'S'], [8, 2, 'vR'], [6, 2, 'vG'], [7, 3, 'vP']], [7, 1], '▲7一銀。飛車と金の両取り', ['m1', 42, '▲5三銀']],
        ['ふんどしの桂', 'ふんどしのけい', '桂で2枚の駒を同時に狙う両取り。桂の利きは他の駒で防ぎにくいので、どちらか1枚はたいてい取れます。', [[5, 3, 'N'], [4, 1, 'vR'], [6, 1, 'vG']], [5, 3], '▲5三桂。飛車と金の両取り', null],
        ['田楽刺し', 'でんがくざし', '縦に並んだ2枚の駒を、香で串刺しにする手。前の駒が逃げると、後ろの駒が取られます。', [[5, 4, 'L'], [5, 3, 'vB'], [5, 1, 'vR']], [5, 4], '▲5四香。角が逃げると飛車が取られる', null],
        ['十字飛車', 'じゅうじびしゃ', '飛車の縦と横の利きで、2つの駒を同時に狙う手。歩の交換で飛車が前に出たときによく生まれます。', [[2, 4, 'R'], [2, 2, 'vB'], [7, 4, 'vS']], [2, 4], '▲2四飛。縦で角、横で銀を狙う', null],
        ['王手飛車', 'おうてびしゃ', '角で王手をかけながら、同時に飛車も狙う手。王手は必ず受けないといけないので、飛車が取れます。角交換をした将棋では、いつも気をつけましょう。', null, null, null, null],
        ['角の打ち込み', 'かくのうちこみ', '交換した角を相手陣に打って、両取りや馬作りを狙う手。金銀が片側に寄った陣形はスキができやすくなります。', null, null, null, ['s4', 34, '▲3二角']]]],
      ['攻めを続ける手筋', [
        ['数の攻め', 'かずのせめ', '攻めたいマスに利いている駒の枚数で、相手を上回ってから攻めること。右四間飛車の基本の考え方です。', null, null, null, ['ka1', 24, '▲2四歩']],
        ['端攻め', 'はしぜめ', '1筋や9筋の歩を突き捨てて、端から攻める手筋。△同歩のあと▲1三歩と打ち、△同香なら香がつり上がって弱くなり、△同桂なら桂の頭が弱点になります。持ち駒に歩が2枚以上と、桂か香があるときに強力です。右四間飛車の定跡の形では、AIで調べたかぎり単独では成立しにくかったので、ここでは仕組みだけ紹介します。', [[1, 3, 'P'], [1, 1, 'vL'], [2, 1, 'vN'], [2, 2, 'vK'], [2, 3, 'vP'], [3, 2, 'vG']], [1, 3], '▲1五歩△同歩のあと、▲1三歩', ['b1', 17, '相手の端攻めを受ける例']],
        ['飛車を切る', 'ひしゃをきる', '飛車を逃げずに、相手の守り駒（金や銀）と交換してしまう手。駒の点数では損でも、守りを薄くして攻めのスピードを上げます。', null, null, null, ['m2', 40, '▲4四飛']],
        ['と金を使う', 'ときんをつかう', '歩が成った「と金」で相手の金銀を取る手。と金は金と同じ働きなのに、取られても相手には歩しか渡りません。「と金は金より価値がある」と言われます。', null, null, null, ['m3', 40, '▲5三と']],
        ['金の打ち込み', 'きんのうちこみ', '相手の玉の近くの、守り駒がいないマスに金を打つ手。金は横と前に強いので、玉の逃げ道を一気にせばめます。', null, null, null, ['m5', 40, '▲5二金']],
        ['桂の跳ね出し', 'けいのはねだし', '桂を5段目に跳ねて攻めに参加させる手。逃げる手がそのまま攻めになることもあります。桂は戻れないので、タイミングが大事です。', null, null, null, ['m6', 46, '▲6五桂']],
        ['桂の交換', 'けいのこうかん', '桂同士を交換して、飛車の通り道を開ける手。', null, null, null, ['y3', 36, '▲4五桂']],
        ['角の打ち直し', 'かくのうちなおし', '交換した角を、もっと働く場所に打ち直す手。', null, null, null, ['t1', 26, '▲6六角']]]],
      ['寄せの基本形', [
        ['頭金', 'あたまきん', '相手の玉の頭（すぐ前）に金を打つ手。後ろに支える駒があれば、玉は取ることも逃げることもできず、詰みになります。詰みのいちばん基本の形です。', [[5, 2, 'G'], [5, 3, 'P'], [5, 1, 'vK']], [5, 2], '▲5二金。5三の歩が支えていて、玉は取れない', null],
        ['腹銀', 'はらぎん', '相手の玉の真横に銀を打つ手。銀はななめ後ろにも利くので、玉が下へ逃げる道をふさぎます。', [[3, 2, 'S'], [2, 2, 'vK'], [2, 1, 'vN'], [1, 1, 'vL'], [2, 3, 'vP'], [1, 3, 'vP']], [3, 2], '▲3二銀。玉の横から逃げ道をふさぐ', null]]]];
    const diag = (pcs, r1) => { const pos = { board: Array(81).fill(null), hands: [{}, {}], turn: S.B, ply: 0 };
      for (const [f, r, c] of pcs) { const g = c[0] === 'v', k = g ? c.slice(1) : c, pr = k[0] === '+'; pos.board[S.idx(f, r)] = { c: g ? S.W : S.B, t: pr ? k[1] : k, p: pr }; }
      return pos; };
    const tesujiCard = () => h('div', { class: 'card' }, h('b', {}, '📖 手筋辞典'), h('span', { class: 'muted' }, '　名前のついた手筋を、図と実例で'),
      TESUJI.map(([head, items]) => [h('h4', { style: 'margin:14px 0 2px;font-size:.92rem' }, head), items.map(([name, yomi, d, pcs, mk, cap, ex]) => h('details', { class: 'faq tesuji' },
        h('summary', {}, name, h('span', { class: 'muted', style: 'font-weight:400' }, '（' + yomi + '）')),
        h('p', {}, rich(d)),
        pcs ? h('div', {}, miniBoard(diag(pcs), { marks: [{ f: mk[0], r: mk[1] }] }, Math.min(6, Math.max(1, Math.min(...pcs.map(q => q[1]))))), h('div', { class: 'muted' }, '① ' + cap)) : null,
        ex ? h('div', { style: 'margin-top:6px' }, h('button', { class: 'btn sm', onclick: () => openLine(ex[0], 'study', false, ex[1]) }, '定跡の中で見る：' + ex[2] + ' ▶')) : null))]).flat(2));
    for (const [gname, cs] of chapGroups()) { el.append(h('h3', { class: 'sec' }, gname)); if (cs[0].stage === 'chuban') el.append(tesujiCard()); for (const c of cs) {
      const ls = LINES.filter(l => l.chapter === c.id);
      el.append(h('div', { class: 'card' },
        h('div', { class: 'chap-head' }, h('h3', {}, c.title), h('span', { class: 'row', style: 'gap:8px' }, chapDone(c.id) ? h('span', { class: 'badge pass' }, '合格') : null, h('span', { class: 'muted' }, '目安 ' + c.hours + '時間'), examBtn(c))),
        h('p', { class: 'muted', style: 'margin:.2rem 0 .4rem' }, rich(c.desc)),
        ls.map(l => h('div', { class: 'line-item' },
          h('div', {}, h('h4', {}, l.title, ' ', dots(l)), h('div', { class: 'row', style: 'gap:4px;margin-top:3px' }, badges(l)), h('p', {}, rich(l.summary))),
          h('div', { class: 'row', style: 'flex-wrap:nowrap' },
            h('button', { class: 'btn sm', onclick: () => openLine(l.id, 'study') }, 'ガイド'),
            h('button', { class: 'btn sm primary', onclick: () => openLine(l.id, 'drill') }, '練習'))))));
    } }
    el.append(...endgameCard());
  }

  /* ---------- 分岐ツリー ---------- */
  function renderTree() {
    const el = $('#view-tree'); el.innerHTML = '';
    const root = { kids: new Map(), lines: [] };
    const rootG = { kids: new Map(), lines: [] }; // 後手番のラインは別の木にする
    const rootB = {}; // 別レパートリー（第12章）は、指し方ごとに別の木にする
    for (const l of LINES) {
      let n = l.rep ? (rootB[l.rep] || (rootB[l.rep] = { kids: new Map(), lines: [] })) : l.side === 'gote' ? rootG : root;
      l.usi.forEach((u, i) => { if (!n.kids.has(u)) n.kids.set(u, { kids: new Map(), lines: [], jp: l.jp[i], ply: i + 1 }); n = n.kids.get(u); n.lines.push(l); });
      n.leaf = l;
    }
    const lv = l => mastered(l) ? 3 : stars(l);
    const leafEl = l => h('span', { class: 'leaf lv' + lv(l), onclick: () => openLine(l.id, rec(l.id).seen ? 'drill' : 'study') },
      l.title, h('span', { class: 'badge ' + (l.result === 'success' ? 's' : 'c') }, l.result === 'success' ? '成功' : '対策'), dots(l));
    function build(n, top, opOdd) { // 一本道はまとめて表示し、分岐点だけ枝分かれさせる。opOdd: 相手が奇数手（＝あなたが後手）
      top = top || n; if (opOdd === undefined) opOdd = n === rootG;
      const ul = h('ul', {});
      for (const kid of n.kids.values()) {
        const seq = []; let cur = kid;
        for (;;) { seq.push(cur); if (cur.kids.size !== 1 || cur.leaf) break; cur = cur.kids.values().next().value; }
        const first = seq[0], gote = (first.ply % 2 === 1) === opOdd;
        const text = seq.length > 6 ? seq.slice(0, 3).map(x => x.jp).join(' ') + ' …(' + (seq.length - 4) + '手)… ' + seq[seq.length - 1].jp : seq.map(x => x.jp).join(' ');
        const li = h('li', {}, h('span', { class: 'br' + (gote && n !== top ? ' gote' : '') }, h('span', { class: 'mv' }, first.ply + '手目〜 '), text));
        if (cur.leaf) li.append(' → ', leafEl(cur.leaf));
        if (cur.kids.size) li.append(build(cur, top, opOdd));
        ul.append(li);
      }
      return ul;
    }
    el.append(h('div', { class: 'card' }, h('h2', {}, '分岐ツリー'),
      h('p', { class: 'muted' }, '相手（後手）の指し手によってどこで枝分かれするかの全体図です。青い枝が相手の選択。ラインを押すと盤面で確認できます。'),
      h('div', { class: 'legend' }, h('span', { class: 'leaf lv0' }, '未学習'), h('span', { class: 'leaf lv1' }, 'ガイド済み'), h('span', { class: 'leaf lv2' }, '練習中'), h('span', { class: 'leaf lv3' }, '習得')),
      h('div', { class: 'tree', style: 'margin-top:12px;overflow-x:auto' }, h('h3', { class: 'sec' }, 'あなたが先手番'), build(root), h('h3', { class: 'sec' }, 'あなたが後手番'), build(rootG),
        Object.values(rootB).flatMap((r, i) => [h('h3', { class: 'sec' }, '第12章 玉を固めてから攻める右四間' + (i ? '（別の指し方）' : '')), build(r)]))));
  }

  /* ---------- 「なぜその手か」を助ける道具：利きを数える・駒の損得・形勢・目指す形 ---------- */
  // そのマスに利いている駒を先手・後手ごとに集める。飛・角・香の後ろに控えている駒も、前の駒をどけながら数える
  function counters(pos, f, r) {
    const b = S.clone(pos), out = [[], []];
    for (let k = 0; k < 8; k++) {
      const found = S.attackers(b, f, r, S.B).concat(S.attackers(b, f, r, S.W));
      if (!found.length) break;
      found.forEach(a => { out[a.pc.c].push(a); b.board[S.idx(a.f, a.r)] = null; });
    }
    return out;
  }
  function countVerdict(pos, f, r, me, op) {
    const pc = S.get(pos, f, r);
    if (pc && pc.c === OP()) return me === 0 ? 'あなたの駒は、まだこのマスに利いていません。' : me > op ? 'あなたのほうが多いので、このマスの取り合いは勝てる見込みです。' : me === op ? '同じ数です。攻める側は相手より1枚多くないと、最後に取り返されてしまいます。' : '相手のほうが多いので、ここを攻めても取り返されます。';
    if (pc && pc.c === ME()) return op === 0 ? '相手の駒は利いていないので、この駒は安全です。' : me >= op ? '取られても取り返せます（守りの数は足りています）。' : '守りが足りません。取り合いになると損をしやすいマスです。';
    return me > op ? '空きマスです。ここで取り合いになれば、数の多いあなたが有利です。' : me === op ? '空きマスです。取り合いになると互角の数です。' : '空きマスです。ここへ駒を進めると、数の多い相手に取られやすいです。';
  }
  const INIT_N = { P: 9, L: 2, N: 2, S: 2, G: 2, B: 1, R: 1 };
  function material(pos) { // 最初の持ち分とくらべた、あなたの駒の増減
    const c = {}; pos.board.forEach(pc => { if (pc && pc.c === ME() && pc.t !== 'K') c[pc.t] = (c[pc.t] || 0) + 1; });
    const gain = [], loss = [];
    for (const t of S.HAND_ORDER) { const d = (c[t] || 0) + pos.hands[ME()][t] - INIT_N[t]; if (d) (d > 0 ? gain : loss).push(S.KANJI[t] + (Math.abs(d) > 1 ? Math.abs(d) + '枚' : '')); }
    return { gain, loss };
  }
  const EVAL_STEPS = [[100, '互角'], [300, '指しやすい'], [500, '有利'], [1500, '優勢'], [Infinity, '勝勢']];
  const EVAL_TEXT = ['どちらが良いとも言えない形勢です。', 'はっきり有利ではないけれど、あなたのほうが方針が分かりやすい形勢です。', '少し良い形勢。まだ油断はできません。', 'はっきり良い形勢。落ち着いて指せば勝てる見込みが高いです。', '大きく良い形勢。ほぼ勝ちが見えています。'];
  function evalBox(l) {
    if (l.eval == null) return l.verdict ? h('p', { class: 'eval' }, rich('結論: ' + l.verdict)) : null;
    const k = EVAL_STEPS.findIndex(x => l.eval < x[0]);
    return h('div', { class: 'evalbox' },
      h('b', {}, 'ここまでの結果（あなたから見た形勢）'),
      h('div', { class: 'evalbar' }, EVAL_STEPS.map((x, i) => h('span', { class: i === k ? 'on' : '' }, x[1]))),
      h('div', {}, EVAL_TEXT[k] + (l.result === 'counter' ? ' 相手が正しく受けたときは、このくらいが普通です。失敗ではなく、ここからじっくり戦います。' : '')),
      h('div', { class: 'muted', style: 'margin-top:4px' }, rich(l.verdict)));
  }
  const IDEAL_G = [{ f: 5, r: 4, t: 'S', txt: '銀は5四（腰掛け銀）' }, { f: 6, r: 2, t: 'R', txt: '飛車は6二' }, { f: 7, r: 3, t: 'N', txt: '桂は7三' }]; // 後手番
  const IDEAL = [{ f: 5, r: 6, t: 'S', txt: '銀は5六（腰掛け銀）' }, { f: 4, r: 8, t: 'R', txt: '飛車は4八' }, { f: 3, r: 7, t: 'N', txt: '桂は3七' }];

  /* ---------- 盤面（解説・練習） ---------- */
  const T = { line: null, mode: 'study', ply: 0, startPly: 0, sel: null, miss: 0, missHere: 0, hinted: false, done: false, msg: null, msgCls: '', hintSq: null, mix: false, fromStart: false, badSq: null, tok: 0 };

  function openLine(id, mode, mix, at, exam) { // at: ガイドをその手数の局面から開く
    const l = lineById(id), fresh = !(T.line === l && T.mode === mode && !T.done); // 途中のやり直し（初手から指すの切替など）では題名を出さない
    T.exam = exam || null;
    Object.assign(T, { line: l, mode, mix: !!mix, showForm: false, count: false, countSq: null, goalOpen: (l.start || 0) <= 1, sel: null, miss: 0, missHere: 0, hinted: false, done: false, msg: null, msgCls: '', hintSq: null, praise: null });
    T.startPly = mode === 'drill' && (!T.fromStart || exam) && !mix ? (l.start || 0) : 0;
    T.ply = mode === 'drill' ? T.startPly : Math.min(at || 0, l.mvs.length);
    show('train');
    if (fresh || exam) intro(l, mode, !!mix);
    autoGote();
  }
  // 盤面が始まるときに、題名を画面中央にふわっと出す（タップか約2秒で消える）
  let introTimer = null;
  function intro(l, mode, mix) {
    const old = $('#intro'); if (old) old.remove(); clearTimeout(introTimer);
    const chap = DATA.chapters.find(c => c.id === l.chapter);
    const el = h('div', { id: 'intro', class: 'ttl', onclick: () => close() },
      h('div', { class: 'ttl-box' },
        h('div', { class: 'ttl-sub' }, T.exam ? chap.title : mix ? 'ランダム実戦' : chap ? chap.title : ''),
        h('div', { class: 'ttl-title' }, T.exam ? '試験　第' + (T.exam.i + 1) + '問（全' + T.exam.ids.length + '問）' : mix ? 'どの定跡かは秘密です' : l.title),
        h('div', { class: 'ttl-mode' }, T.exam ? 'ミス合計 ' + T.exam.limit + '回までで合格' : mode === 'study' ? 'ガイド付き' : mix ? 'ガイドなしで指す' : '練習（ガイドなし）')));
    const close = () => { clearTimeout(introTimer); el.classList.add('out'); setTimeout(() => el.remove(), 350); };
    document.body.append(el);
    introTimer = setTimeout(close, 2000);
  }
  // 章の試験：その章の定跡をガイド・ヒントなしで順不同に出題。ミス合計が決まった回数以内なら合格
  function startExam(c) {
    const ids = chapLines(c.id).map(l => l.id).sort(() => Math.random() - 0.5).slice(0, 5);
    openLine(ids[0], 'drill', false, 0, { chap: c, ids, i: 0, miss: 0, limit: Math.max(2, ids.length), result: null });
  }
  function examNext() { const x = T.exam; x.i++; openLine(x.ids[x.i], 'drill', false, 0, x); }
  function startMix() {
    const now = Date.now() / 1000;
    const pool = LINES.filter(l => rec(l.id).seen);
    const src = pool.length >= 2 ? pool : LINES;
    const w = src.map(l => { const r = rec(l.id); return (6 - r.box) * (r.due <= now ? 2 : 1); });
    let x = Math.random() * w.reduce((a, b) => a + b, 0), pick = src[0];
    for (let i = 0; i < src.length; i++) { x -= w[i]; if (x <= 0) { pick = src[i]; break; } }
    openLine(pick.id, 'drill', true);
  }

  const curPos = () => T.line.positions[T.ply];
  const userTurn = () => !T.done && T.ply < T.line.mvs.length && curPos().turn === ME();

  function autoGote() {
    if (T.done || !T.line) return;
    if (T.ply >= T.line.mvs.length) { if (T.mode === 'drill') finishDrill(); else markSeen(); return; }
    const tok = ++T.tok; // 古いタイマーを無効化
    if (curPos().turn === OP()) setTimeout(() => { if (tok !== T.tok || view !== 'train' || curPos().turn !== OP()) return; T.ply++; T.missHere = 0; renderTrain(); autoGote(); }, T.mode === 'study' ? 900 : 550);
  }
  function finishDrill() {
    T.done = true;
    const st0 = stars(T.line), r = rec(T.line.id), clean = T.miss === 0 && !T.hinted;
    r.runs++; r.seen = true; r.last = Date.now() / 1000; r.miss += T.miss;
    if (clean) { r.clean++; r.box = Math.min(5, r.box + 1); } else if (T.miss >= 3) r.box = Math.max(0, r.box - 1);
    r.due = r.last + INTERVALS[r.box];
    save();
    const x = T.exam, st = stars(T.line);
    if (x) {
      x.miss += T.miss;
      if (x.i + 1 < x.ids.length) T.msg = '第' + (x.i + 1) + '問クリア！ ここまでのミスは合計 ' + x.miss + ' 回（' + x.limit + '回までで合格）です。';
      else {
        x.result = x.miss <= x.limit ? 'pass' : 'fail';
        if (x.result === 'pass') { (store.exam || (store.exam = {}))[x.chap.id] = today(); save(); }
        T.msg = x.result === 'pass' ? '合格です！ おめでとうございます♪ ミス合計 ' + x.miss + ' 回で「' + x.chap.title + '」をクリアしました。'
          : '惜しいっ…！ ミス合計 ' + x.miss + ' 回でした（' + x.limit + '回までで合格）。試験は何度でも受けられますよ。';
      }
    } else T.msg = (clean ? 'ノーミスです！ すごいっ♪ ' : '最後まで指せましたね！ ミスは ' + T.miss + ' 回' + (T.hinted ? '（ヒント使用）' : '') + 'でした。')
      + (st > st0 ? '★' + st + 'つ目をゲットです！' : st >= 3 ? '' : 'ノーミス・ヒントなしで通すと★3つになりますよ。') + (T.mix ? ' 今のは「' + T.line.title + '」でした。' : '');
    T.praise = null;
    T.msgCls = (T.exam ? T.exam.result !== 'fail' : clean) ? 'ok' : 'ng';
    renderTrain();
  }

  function tryMove(mv) {
    const exp = T.line.mvs[T.ply];
    T.sel = null;
    if (S.sameMove(mv, exp)) {
      T.praise = T.mode === 'drill' ? K.say(T.line.keys.has(T.ply + 1) ? 'keyPraise' : 'praise') : null;
      T.ply++; T.missHere = 0; T.hintSq = null; T.msg = null; T.msgCls = 'ok';
      renderTrain();
      if (T.mode === 'study') { markSeen(); renderTrain(); }
      autoGote();
    } else if (T.mode === 'study') {
      T.msg = ngMsg(mv) || 'そこではないですよ〜。光っているマスを見てくださいね。次の一手は ' + T.line.jp[T.ply] + ' です。'; T.msgCls = 'ng'; T.badSq = mv.to;
      renderTrain();
    } else {
      T.miss++; T.missHere++; T.msgCls = 'ng'; T.praise = null;
      const from = exp.drop ? null : exp.from;
      if (T.missHere >= 3) { T.msg = '正解は ' + T.line.jp[T.ply] + ' なんです。光っているマスに指して、形を覚えましょう！'; T.hintSq = [from, exp.to]; }
      else if (T.missHere === 2) { T.msg = 'ヒントを出しますね。' + (exp.drop ? '持ち駒の' + S.KANJI[exp.drop] + 'を使いますよ。' : '光っている駒を動かしますよ。'); T.hintSq = [from]; }
      else T.msg = K.say('miss1');
      if (T.missHere < 3) { // 手順前後：あとで指す手を先に指した
        const later = T.line.mvs.findIndex((m, i) => i > T.ply && T.line.positions[i].turn === ME() && S.sameMove(mv, m));
        if (later > 0) T.msg = 'おしい！ ' + T.line.jp[later] + ' は、このあとで指す手です。順番が大事なので、いまは先に指しておく手がありますよ。' + (T.missHere === 2 ? '（光っている駒を動かします）' : '');
      }
      T.msg = ngMsg(mv) || T.msg;
      T.badSq = mv.to;
      renderTrain();
    }
  }
  // この局面で「やってはいけない手」（定跡データの ngs）
  const ngHere = () => { if (!T.line) return []; const k = T.line.usi.slice(0, T.ply).join(' '); return (DATA.ngs || []).filter(g => g.after === k); };
  const ngMsg = mv => { const u = S.toUsi(mv), g = ngHere().find(x => x.move === u); return g ? '⚠ ' + g.name + ' は、ここで「やってはいけない手」です。' + g.text : null; };
  function onCell(f, r) {
    if (T.count) { T.countSq = { f, r }; renderTrain(); return; } // 数えるモード中は駒を動かさない
    if (!userTurn()) return;
    const pos = curPos(), pc = S.get(pos, f, r);
    if (T.sel) {
      const cands = S.legalMoves(pos).filter(m => m.to.f === f && m.to.r === r && (T.sel.drop ? m.drop === T.sel.drop : (!m.drop && m.from.f === T.sel.f && m.from.r === T.sel.r)));
      if (cands.length === 1) return tryMove(cands[0]);
      if (cands.length === 2) return askPromote(cands);
    }
    if (T.sel && T.sel.drop === 'P' && !pc) { // 歩が打てない理由を伝える
      let nifu = false; for (let rr = 1; rr <= 9; rr++) { const q = S.get(pos, f, rr); if (q && q.c === ME() && q.t === 'P' && !q.p) nifu = true; }
      if (nifu) { T.msg = 'そこは「二歩」になるので打てません。同じ筋（たての列）に、自分の歩は1枚までなんです。'; T.msgCls = 'ng'; T.praise = null; T.badSq = { f, r }; renderTrain(); return; }
    }
    T.sel = pc && pc.c === ME() && !(T.sel && T.sel.f === f && T.sel.r === r) ? { f, r } : null;
    renderTrain();
  }
  function askPromote(cands) {
    const dlg = $('#promo'); dlg.hidden = false;
    const fin = p => { dlg.hidden = true; tryMove(cands.find(m => !!m.promote === p)); };
    $('#promo-yes').onclick = () => fin(true); $('#promo-no').onclick = () => fin(false);
  }

  function pieceEl(pc) {
    const name = S.pieceName(pc);
    return h('div', { class: 'pc t-' + pc.t + (pc.c === S.W ? ' g' : '') + (pc.p ? ' pr' : '') + (name.length > 1 ? ' two' : '') }, name);
  }
  function handEl(pos, c) {
    const el = h('div', { class: 'hand ' + (c === S.B ? 'sente' : 'gote') }, h('span', { class: 'who' }, (c === S.B ? '☗ ' : '☖ ') + (c === ME() ? 'あなた' : '相手') + (c === S.B ? '（先手）' : '（後手）')));
    for (const t of S.HAND_ORDER) {
      const n = pos.hands[c][t]; if (!n) continue;
      const sel = T.sel && T.sel.drop === t && c === ME();
      el.append(h('div', { class: 'hp' + (sel ? ' sel' : ''), onclick: () => { if (c === ME() && userTurn()) { T.sel = sel ? null : { drop: t }; renderTrain(); } } },
        pieceEl({ c: S.B, t, p: false }), n > 1 ? h('span', { class: 'cnt' }, String(n)) : null));
    }
    return el;
  }

  function renderTrain() {
    const el = $('#view-train'); el.innerHTML = '';
    if (!T.line) { el.append(h('div', { class: 'card' }, h('p', {}, '「定跡一覧」からラインを選ぶか、進捗画面の「次にやること」から始めてください。'), h('button', { class: 'btn primary', onclick: () => startTask(nextTask()) }, '次にやること ▶'))); return; }
    const l = T.line, pos = curPos(), n = l.mvs.length;
    const X = T.exam;
    if (T.mode === 'study') { const e = l.mvs[T.ply]; T.hintSq = e && pos.turn === ME() ? [e.drop ? null : e.from, e.to] : null; }
    const last = T.ply > 0 ? l.mvs[T.ply - 1] : null;
    let targets = [];
    if (T.sel && userTurn()) targets = S.legalMoves(pos).filter(m => T.sel.drop ? m.drop === T.sel.drop : (!m.drop && m.from.f === T.sel.f && m.from.r === T.sel.r)).map(m => m.to);

    // 相手の形：ガイドと練習では常に、ランダム実戦では自分で考えてからタップで目印を出す
    const fx = l.forms[T.ply], form = fx.form, formOpen = T.mode === 'study' || !T.mix || T.showForm || T.done;
    const formNew = form && T.ply > 0 && l.forms[T.ply - 1].form !== form;
    const cnt = T.count && T.countSq ? counters(pos, T.countSq.f, T.countSq.r) : null;
    const board = h('div', { class: 'board' + (T.count ? ' counting' : '') });
    for (const r of rankList(9)) for (const f of FILES()) {
      const pc = S.get(pos, f, r);
      let cls = 'cell';
      const mi = form && fx.live && formOpen ? form.marks.findIndex(m => m.f === f && m.r === r) : -1;
      if (mi >= 0) cls += ' mark';
      if (cnt) { if (T.countSq.f === f && T.countSq.r === r) cls += ' cnt-sq'; else if (cnt[ME()].some(a => a.f === f && a.r === r)) cls += ' cnt-me'; else if (cnt[OP()].some(a => a.f === f && a.r === r)) cls += ' cnt-op'; }
      if (last && ((last.to.f === f && last.to.r === r) || (last.from && last.from.f === f && last.from.r === r))) cls += ' last';
      if (T.sel && T.sel.f === f && T.sel.r === r) cls += ' sel';
      if (targets.some(t => t.f === f && t.r === r)) cls += ' tgt' + (pc ? ' occ' : '');
      if (T.hintSq && T.hintSq.some(q => q && q.f === f && q.r === r)) cls += ' hint';
      if (T.badSq && T.badSq.f === f && T.badSq.r === r) cls += ' bad';
      board.append(h('div', Object.assign({ class: cls, 'data-sq': f + '-' + r, onclick: () => onCell(f, r) }, mi >= 0 ? { 'data-n': NUM[mi] } : {}), pc ? pieceEl(pc) : null));
    }
    T.badSq = null;
    const fl = flipped(); // 相手の視点では盤を180度回し、駒台も上下を入れ替える
    const wrap = h('div', { class: 'board-wrap' + (fl ? ' flip' : '') }, handEl(pos, fl ? S.B : S.W),
      h('div', { class: 'bgrid' }, coordsEl(), h('span', {}), board, h('div', { class: 'ranks r9' }, rankList(9).map(r => h('span', {}, S.KAN[r])))), handEl(pos, fl ? S.W : S.B),
      h('div', { class: 'row sp', style: 'margin-top:6px' },
        h('button', { class: 'btn sm' + (T.count ? ' active' : ''), title: 'マスに利いている駒の数をくらべる', onclick: () => { T.count = !T.count; T.sel = null; if (T.count && !T.countSq) T.countSq = { f: 4, r: 4 }; renderTrain(); if (PHONE.matches) window.scrollTo(0, 0); } }, T.count ? '🔢 数えるのをやめる' : '🔢 利きを数える'),
        flipBtn(() => { renderTrain(); if (PHONE.matches) window.scrollTo(0, 0); })));
    const names = a => a.length ? a.map(x => S.pieceName(x.pc)).join('・') : 'なし';
    const sqName = q => q.f + S.KAN[q.r];
    const countBox = !T.count ? null : h('div', { class: 'countbox' },
      h('b', {}, '🔢 ' + sqName(T.countSq) + ' に利いている駒'),
      h('div', { class: 'cnt-row' }, h('span', { class: 'me' }, 'あなた ' + cnt[ME()].length + '枚'), h('span', {}, names(cnt[ME()])), h('span', { class: 'op' }, '相手 ' + cnt[OP()].length + '枚'), h('span', {}, names(cnt[OP()]))),
      h('div', { style: 'font-weight:700;margin-top:4px' }, countVerdict(pos, T.countSq.f, T.countSq.r, cnt[ME()].length, cnt[OP()].length)),
      h('div', { class: 'muted', style: 'margin-top:4px' }, '調べたいマスを盤でタップしてください（数えている間は駒は動きません）。飛・角・香の後ろに控えている駒も数えています。数は目安で、安い駒から順に取るのが基本です。'));
    if (countBox) wrap.append(countBox); // 盤のすぐ下に出す（スマホでも盤と一緒に見える）
    const mat = material(pos);
    const matEl = !mat.gain.length && !mat.loss.length ? null : h('div', { class: 'mat' }, '駒の損得：',
      mat.gain.length ? h('b', { class: 'gain' }, mat.gain.join('・') + 'を得') : null, mat.gain.length && mat.loss.length ? '、' : null,
      mat.loss.length ? h('b', { class: 'loss' }, mat.loss.join('・') + 'を損') : null,
      mat.loss.length && T.ply < n ? h('span', { class: 'muted' }, '（取り合いの途中なら、このあと取り返します）') : null);
    const goalPly = l.start > 1 ? l.start : n - 1, goalMarks = { marks: (ME() === S.W ? IDEAL_G : IDEAL).filter(m => { const pc = S.get(l.positions[goalPly], m.f, m.r); return pc && pc.c === ME() && pc.t === m.t; }) };
    const goalBox = T.mode !== 'study' || T.ply >= goalPly ? null : h('details', Object.assign({ class: 'goal', ontoggle: e => { T.goalOpen = e.target.open; } }, T.goalOpen ? { open: '' } : {}),
      h('summary', {}, '🎯 目指す形（駒組みのゴール）'),
      h('div', { class: 'muted' }, '手順は「この形を作るための順番」です。まず形を目に焼き付けましょう。'),
      miniBoard(l.positions[goalPly], goalMarks, ME() === S.W ? 1 : 6), goalMarks.marks.length ? marksEl(goalMarks) : null);

    // 解説テキスト
    let noteCls = 'note', note;
    if (T.msg) { note = T.msg; noteCls += ' ' + T.msgCls; }
    else if (T.ply === 0 || (T.mode === 'drill' && T.ply === T.startPly)) note = T.mode === 'drill' ? (T.mix ? '【ランダム実戦】相手がどの変化を選ぶかは内緒です♪ あなたの手を指してくださいね。' : (l.notes[T.ply] ? l.notes[T.ply] + ' ' : '') + 'ここからガイドなしで、あなたの手を指してみてください。') : l.summary;
    else note = l.notes[T.ply] || '';
    if (!T.msg && T.ply > T.startPly) {
      const parts = []; // 直前の自分の手と相手の応手の解説を両方見せる
      if (l.notes[T.ply - 1] && pos.turn === ME()) parts.push(l.notes[T.ply - 1]);
      if (l.notes[T.ply]) parts.push(l.notes[T.ply]);
      note = parts.join('\n') || (T.mode === 'drill' && userTurn() ? '次の一手は何でしょう？' : '');
    }
    let guide = null;
    if (T.mode === 'study') { // ガイド: 次の手を光らせて、自分で指してもらう
      if (T.ply === n) guide = 'ここまでです、おつかれさまでした！ 次は「練習」で、ガイドなしで指してみましょう♪';
      else if (pos.turn === ME()) { const e = l.mvs[T.ply], ng = ngHere(); if (ng.length && !T.msg) note = (note ? note + '\n' : '') + '⚠ ここで ' + ng.map(g => g.name).join(' や ') + ' は「やってはいけない手」です。ためしに指すと理由が出ます。'; guide = '次の一手は ' + l.jp[T.ply] + ' です。' + (e.drop ? '持ち駒の' + S.KANJI[e.drop] + 'を選んで、光っているマスに打ってくださいね。' : '光っている駒を、光っているマスへ動かしてくださいね。'); }
      else guide = '相手の手を見てみましょう…';
    }
    const cleanEnd = T.done && T.miss === 0 && !T.hinted;
    const mood = T.done ? (cleanEnd ? 'cheer' : 'happy') : T.msg && T.msgCls === 'ng' ? 'oops' : T.praise ? 'happy'
      : T.ply < n && pos.turn === OP() ? 'think' : T.mode === 'study' && T.ply === n ? 'happy' : 'normal';
    const kifu = h('div', { class: 'kifu' }, l.jp.flatMap((s, i) => {
      const hid = T.mode === 'drill' && !T.done && i >= T.ply;
      const phase = i === 0 ? '駒組み' : i === l.start && l.start > 1 ? 'ここから分岐' : null;
      return [phase ? h('em', { class: 'phase' }, phase) : null, h('span', { class: (i + 1 === T.ply ? 'cur ' : '') + (l.keys.has(i + 1) ? 'key ' : '') + (hid ? 'hid' : ''), onclick: () => { if (T.mode === 'study') go(i + 1); } }, (i + 1) + '.' + (hid ? '？' : s.slice(1)))];
    }));
    const go = d => { T.ply = Math.max(0, Math.min(n, d)); T.msg = null; T.praise = null; T.sel = null; T.tok++; markSeen(); renderTrain(); autoGote(); };
    const back = () => go(T.ply - (T.ply >= 2 && l.positions[T.ply - 2].turn === ME() ? 2 : 1)); // 自分の手番まで戻る
    const doneBtns = grow => X
      ? X.result ? [h('button', { class: 'btn primary' + grow, onclick: () => X.result === 'pass' ? startTask(nextTask()) : startExam(X.chap) }, X.result === 'pass' ? '次へ進む ▶' : 'もう一度受ける ▶'), h('button', { class: 'btn', onclick: () => show('home') }, '進捗へ')]
        : [h('button', { class: 'btn primary' + grow, onclick: examNext }, '次の問題 ▶')]
      : [h('button', { class: 'btn primary' + grow, onclick: () => T.mix ? startMix() : startTask(nextTask(l.id)) }, T.mix ? '次の実戦 ▶' : '次へ進む ▶'), h('button', { class: 'btn', onclick: () => openLine(l.id, 'drill', false) }, 'もう一度')];
    const ctrl = T.mode === 'study'
      ? h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => go(0), disabled: T.ply === 0 }, '⏮'),
        h('button', { class: 'btn', onclick: back, disabled: T.ply === 0 }, '◀ 1手戻る'),
        h('button', { class: 'btn', onclick: () => go(T.ply + 1), disabled: T.ply === n, title: '自分で指さずに進める' }, '指さずに進める ▶'),
        h('button', { class: 'btn', onclick: () => go(l.start || 0) }, '分岐点へ'),
        T.ply === n ? h('button', { class: 'btn primary', onclick: () => openLine(l.id, 'drill') }, 'このラインを練習 ▶') : null)
      : h('div', { class: 'row' },
        T.done ? doneBtns('') : null,
        !T.done && !X ? h('button', { class: 'btn', onclick: () => { T.hinted = true; const e = l.mvs[T.ply]; T.hintSq = [e.drop ? null : e.from, e.to]; T.msg = 'ヒントです。ここは ' + l.jp[T.ply] + ' ですよ。'; T.praise = null; T.msgCls = ''; renderTrain(); }, disabled: !userTurn() }, 'ヒント') : null,
        !T.mix && !X ? h('label', { class: 'muted row', style: 'gap:4px' }, h('input', Object.assign({ type: 'checkbox', onchange: e => { T.fromStart = e.target.checked; openLine(l.id, 'drill'); } }, T.fromStart ? { checked: '' } : {})), '初手から指す') : null);

    const formBox = !form ? null : !formOpen
      ? h('button', { class: 'formbox ask', onclick: () => { T.showForm = true; renderTrain(); } }, '👀 相手の形は何でしょう？', h('span', { class: 'muted' }, '飛車の筋と左の銀を見て、考えてからタップ'))
      : h('div', { class: 'formbox' + (formNew ? ' new' : '') },
        h('div', { class: 'row', style: 'gap:6px' }, h('b', {}, '👀 相手の形：' + form.short), signalEl(form), fx.live ? null : h('span', { class: 'muted' }, '（仕掛ける前の形）'),
          h('button', { class: 'btn sm', style: 'margin-left:auto', onclick: () => { show('forms'); const t = $('#form-' + form.id); if (t) t.scrollIntoView({ block: 'start' }); } }, '見分け方')),
        fx.live ? marksEl(form) : h('div', { class: 'muted' }, vt(form.catch)),
        h('div', { class: 'word' }, '合言葉：' + form.word));
    const title = X ? '📝 試験 ' + (X.i + 1) + '/' + X.ids.length + '問（ミス合計 ' + (X.miss + (T.done ? 0 : T.miss)) + '/' + X.limit + '）' : T.mix && !T.done ? 'ランダム実戦（どの変化かは秘密）' : l.title;
    if (PHONE.matches) { // スマホ：上から 題名／駒台／盤／駒台／飛鳥の解説／操作ボタン を1画面に固定。残りは「くわしく」の下に置く
      const [handTop, bgrid, handBot, tools] = wrap.children;
      handTop.classList.add('st-hand', 'st-hand-top'); handBot.classList.add('st-hand');
      const more = () => { const m = $('#st-more'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      const hint = () => { T.hinted = true; const e = l.mvs[T.ply]; T.hintSq = [e.drop ? null : e.from, e.to]; T.msg = 'ヒントです。ここは ' + l.jp[T.ply] + ' ですよ。'; T.praise = null; T.msgCls = ''; renderTrain(); };
      const acts = T.mode === 'study'
        ? [h('button', { class: 'btn', onclick: () => go(0), disabled: T.ply === 0, 'aria-label': '最初に戻る' }, '⏮'),
          h('button', { class: 'btn', onclick: back, disabled: T.ply === 0 }, '◀ 戻る'),
          T.ply === n ? h('button', { class: 'btn primary grow', onclick: () => openLine(l.id, 'drill') }, '練習する ▶') : h('button', { class: 'btn grow', onclick: () => go(T.ply + 1) }, '進める ▶')]
        : T.done
          ? doneBtns(' grow')
          : X ? [h('span', { class: 'muted grow', style: 'align-self:center;text-align:center' }, '試験中：ヒントは使えません')] : [h('button', { class: 'btn grow', onclick: hint, disabled: !userTurn() }, '💡 ヒント')];
      const msg = T.count
        ? h('div', { class: 'st-msg' }, h('div', { class: 'bubble st-count' }, (c => [c[0], c[2], c[1]])([...countBox.children]),
          h('div', { class: 'muted' }, '調べたいマスをタップ。'), h('button', { class: 'btn sm', style: 'margin-top:4px', onclick: () => { T.count = false; renderTrain(); } }, '数えるのをやめる')))
        : h('div', { class: 'st-msg' }, sensei(mood,
          guide ? h('div', { class: 'guide' }, T.ply === n ? 'ここまでです。次は「練習」で、ガイドなしで指してみましょう♪' : pos.turn === ME() ? '次の一手：' + l.jp[T.ply] + (l.mvs[T.ply].drop ? '（持ち駒を選んで、光っているマスへ）' : '（光っている駒を、光っているマスへ）') : '相手の手を見てみましょう…') : null,
          T.praise && !T.msg ? h('div', { class: 'praise' }, T.praise) : null,
          note ? h('div', { class: noteCls, style: 'white-space:pre-line' }, rich(note)) : null,
          T.ply === n && l.verdict ? h('div', { class: 'muted', style: 'margin-top:4px' }, rich('結論：' + l.verdict)) : null,
          matEl));
      el.append(h('div', { class: 'stage' + (fl ? ' flip' : '') + (T.msg && T.msg.startsWith('⚠') ? ' warn' : '') },
        h('div', { class: 'st-top' }, h('b', { class: 'st-title' }, title),
          h('div', { class: 'seg' }, h('button', { class: T.mode === 'study' ? 'on' : '', onclick: () => openLine(l.id, 'study') }, 'ガイド'), h('button', { class: T.mode === 'drill' ? 'on' : '', onclick: () => openLine(l.id, 'drill') }, '練習'))),
        h('div', { class: 'st-prog' }, h('div', { class: 'bar' }, h('i', { style: 'width:' + (T.ply / n * 100) + '%' })), h('span', { class: 'prog-mini' }, T.ply + ' / ' + n + ' 手' + (T.mode === 'drill' ? '　ミス ' + T.miss : ''))),
        handTop, h('div', { class: 'st-board' }, bgrid), handBot, msg,
        h('div', { class: 'st-acts' }, acts, h('button', { class: 'btn', onclick: more }, 'くわしく ▾'))),
        h('div', { class: 'st-more', id: 'st-more' },
          T.mix && !T.done ? null : h('div', { class: 'row', style: 'gap:4px' }, badges(l), dots(l)),
          tools, formBox, goalBox,
          T.mode === 'study' ? h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { go(l.start || 0); window.scrollTo(0, 0); } }, '分岐点へ移動'))
            : !T.mix && !X ? h('label', { class: 'muted row', style: 'gap:4px' }, h('input', Object.assign({ type: 'checkbox', onchange: e => { T.fromStart = e.target.checked; openLine(l.id, 'drill'); } }, T.fromStart ? { checked: '' } : {})), '初手から指す') : null,
          T.ply === n ? evalBox(l) : null,
          h('h4', { style: 'margin:10px 0 6px;font-size:.85rem' }, '棋譜（赤字＝急所の一手）'), kifu,
          h('button', { class: 'btn sm', style: 'margin-top:10px', onclick: () => window.scrollTo({ top: 0, behavior: 'smooth' }) }, '▴ 盤面に戻る')));
      return;
    }
    const panel = h('div', { class: 'panel card', style: 'margin:0' },
      h('div', { class: 'row sp' }, h('h3', {}, title),
        h('div', { class: 'seg' }, h('button', { class: T.mode === 'study' ? 'on' : '', onclick: () => openLine(l.id, 'study') }, 'ガイド'), h('button', { class: T.mode === 'drill' ? 'on' : '', onclick: () => openLine(l.id, 'drill') }, '練習'))),
      T.mix && !T.done ? null : h('div', { class: 'row', style: 'gap:4px;margin-top:6px' }, badges(l), dots(l)),
      h('div', { class: 'prog-mini', style: 'margin-top:8px' }, T.ply + ' / ' + n + ' 手' + (T.mode === 'drill' ? '　ミス ' + T.miss : '')),
      h('div', { class: 'bar' }, h('i', { style: 'width:' + (T.ply / n * 100) + '%' })),
      sensei(mood, T.praise && !T.msg ? h('div', { class: 'praise' }, T.praise) : null,
        note ? h('div', { class: noteCls, style: 'white-space:pre-line' }, rich(note)) : null,
        guide ? h('div', { class: 'guide' }, guide) : null),
      matEl,
      formBox,
      goalBox,
      ctrl,
      T.ply === n ? evalBox(l) : null,
      h('h4', { style: 'margin:14px 0 6px;font-size:.85rem' }, '棋譜（赤字＝急所の一手）'), kifu);
    el.append(h('div', { class: 'trainer' }, wrap, panel));
  }
  function markSeen() {
    if (T.mode === 'study' && T.ply === T.line.mvs.length && !rec(T.line.id).seen) { rec(T.line.id).seen = true; save(); T.msg = '★1つ目をゲットです！'; T.msgCls = 'ok'; }
  }
  window.addEventListener('keydown', e => {
    if (view !== 'train' || !T.line || T.mode !== 'study') return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { T.tok++; T.msg = null; T.ply = Math.max(0, Math.min(T.line.mvs.length, T.ply + (e.key === 'ArrowRight' ? 1 : -1))); markSeen(); renderTrain(); }
  });

  renderHome();
})();
