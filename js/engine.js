/* 将棋ルールエンジン（合法手生成・棋譜表記）。ブラウザ/Node 両対応。 */
(function (root) {
  'use strict';
  const B = 0, W = 1; // 先手, 後手
  const HAND_ORDER = ['R', 'B', 'G', 'S', 'N', 'L', 'P'];
  const KANJI = { P: '歩', L: '香', N: '桂', S: '銀', G: '金', B: '角', R: '飛', K: '玉' };
  const KANJI_PROM = { P: 'と', L: '成香', N: '成桂', S: '成銀', B: '馬', R: '龍' };
  const ZEN = ['', '１', '２', '３', '４', '５', '６', '７', '８', '９'];
  const KAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const RANKS = 'abcdefghi';

  const idx = (f, r) => (r - 1) * 9 + (9 - f);

  const GOLD = [[0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0], [0, 1]];
  const STEPS = {
    K: [[0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]],
    G: GOLD,
    S: [[0, -1], [-1, -1], [1, -1], [-1, 1], [1, 1]],
    N: [[-1, -2], [1, -2]],
    P: [[0, -1]],
    L: [], B: [], R: []
  };
  const SLIDES = {
    L: [[0, -1]],
    B: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    R: [[0, -1], [0, 1], [-1, 0], [1, 0]]
  };
  const ORTH = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const DIAG = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

  function emptyHands() { return [{ R: 0, B: 0, G: 0, S: 0, N: 0, L: 0, P: 0 }, { R: 0, B: 0, G: 0, S: 0, N: 0, L: 0, P: 0 }]; }

  function initial() {
    const board = new Array(81).fill(null);
    const back = ['L', 'N', 'S', 'G', 'K', 'G', 'S', 'N', 'L'];
    for (let f = 1; f <= 9; f++) {
      board[idx(f, 1)] = { c: W, t: back[9 - f], p: false };
      board[idx(f, 9)] = { c: B, t: back[9 - f], p: false };
      board[idx(f, 3)] = { c: W, t: 'P', p: false };
      board[idx(f, 7)] = { c: B, t: 'P', p: false };
    }
    board[idx(8, 2)] = { c: W, t: 'R', p: false };
    board[idx(2, 2)] = { c: W, t: 'B', p: false };
    board[idx(2, 8)] = { c: B, t: 'R', p: false };
    board[idx(8, 8)] = { c: B, t: 'B', p: false };
    return { board, hands: emptyHands(), turn: B, ply: 0 };
  }

  function clone(pos) {
    return {
      board: pos.board.slice(),
      hands: [Object.assign({}, pos.hands[0]), Object.assign({}, pos.hands[1])],
      turn: pos.turn, ply: pos.ply
    };
  }

  function get(pos, f, r) { return pos.board[idx(f, r)]; }

  /* 駒 pc が (f,r) から利いているマス一覧（自駒も含む「利き」） */
  function reach(pos, f, r, pc, includeOwn) {
    const out = [];
    const sgn = pc.c === B ? 1 : -1;
    let steps, slides;
    if (pc.p) {
      if (pc.t === 'B') { steps = ORTH; slides = SLIDES.B; }
      else if (pc.t === 'R') { steps = DIAG; slides = SLIDES.R; }
      else { steps = GOLD; slides = []; }
    } else { steps = STEPS[pc.t]; slides = SLIDES[pc.t] || []; }
    for (const [df, dr] of steps) {
      const nf = f + df * sgn, nr = r + dr * sgn;
      if (nf < 1 || nf > 9 || nr < 1 || nr > 9) continue;
      const t = pos.board[idx(nf, nr)];
      if (!t || t.c !== pc.c || includeOwn) out.push([nf, nr]);
    }
    for (const [df, dr] of slides) {
      let nf = f + df * sgn, nr = r + dr * sgn;
      while (nf >= 1 && nf <= 9 && nr >= 1 && nr <= 9) {
        const t = pos.board[idx(nf, nr)];
        if (!t) out.push([nf, nr]);
        else { if (t.c !== pc.c || includeOwn) out.push([nf, nr]); break; }
        nf += df * sgn; nr += dr * sgn;
      }
    }
    return out;
  }

  function attacked(pos, f, r, byColor) {
    for (let rr = 1; rr <= 9; rr++) for (let ff = 1; ff <= 9; ff++) {
      const pc = pos.board[idx(ff, rr)];
      if (!pc || pc.c !== byColor) continue;
      for (const [tf, tr] of reach(pos, ff, rr, pc, true)) if (tf === f && tr === r) return true;
    }
    return false;
  }

  function attackers(pos, f, r, byColor) {
    const out = [];
    for (let rr = 1; rr <= 9; rr++) for (let ff = 1; ff <= 9; ff++) {
      const pc = pos.board[idx(ff, rr)];
      if (!pc || pc.c !== byColor) continue;
      for (const [tf, tr] of reach(pos, ff, rr, pc, true)) if (tf === f && tr === r) out.push({ f: ff, r: rr, pc });
    }
    return out;
  }

  function inCheck(pos, color) {
    for (let r = 1; r <= 9; r++) for (let f = 1; f <= 9; f++) {
      const pc = pos.board[idx(f, r)];
      if (pc && pc.c === color && pc.t === 'K') return attacked(pos, f, r, 1 - color);
    }
    return false;
  }

  const inZone = (c, r) => (c === B ? r <= 3 : r >= 7);
  const mustPromote = (c, t, r) => {
    const rel = c === B ? r : 10 - r;
    if (t === 'P' || t === 'L') return rel === 1;
    if (t === 'N') return rel <= 2;
    return false;
  };

  function apply(pos, mv) {
    const np = clone(pos);
    const c = pos.turn;
    if (mv.drop) {
      np.board[idx(mv.to.f, mv.to.r)] = { c, t: mv.drop, p: false };
      np.hands[c][mv.drop]--;
    } else {
      const pc = pos.board[idx(mv.from.f, mv.from.r)];
      const cap = pos.board[idx(mv.to.f, mv.to.r)];
      if (cap) np.hands[c][cap.t]++;
      np.board[idx(mv.from.f, mv.from.r)] = null;
      np.board[idx(mv.to.f, mv.to.r)] = { c, t: pc.t, p: pc.p || !!mv.promote };
    }
    np.turn = 1 - c; np.ply = pos.ply + 1;
    return np;
  }

  function pseudoMoves(pos) {
    const c = pos.turn, out = [];
    for (let r = 1; r <= 9; r++) for (let f = 1; f <= 9; f++) {
      const pc = pos.board[idx(f, r)];
      if (!pc || pc.c !== c) continue;
      for (const [tf, tr] of reach(pos, f, r, pc, false)) {
        const canProm = !pc.p && 'PLNSBR'.includes(pc.t) && (inZone(c, r) || inZone(c, tr));
        const must = !pc.p && mustPromote(c, pc.t, tr);
        if (!must) out.push({ from: { f, r }, to: { f: tf, r: tr }, promote: false });
        if (canProm) out.push({ from: { f, r }, to: { f: tf, r: tr }, promote: true });
      }
    }
    for (const t of HAND_ORDER) {
      if (!pos.hands[c][t]) continue;
      for (let r = 1; r <= 9; r++) for (let f = 1; f <= 9; f++) {
        if (pos.board[idx(f, r)]) continue;
        if (mustPromote(c, t, r)) continue;
        if (t === 'P') {
          let nifu = false;
          for (let rr = 1; rr <= 9; rr++) {
            const q = pos.board[idx(f, rr)];
            if (q && q.c === c && q.t === 'P' && !q.p) { nifu = true; break; }
          }
          if (nifu) continue;
        }
        out.push({ drop: t, to: { f, r }, promote: false });
      }
    }
    return out;
  }

  function legalMoves(pos) {
    return pseudoMoves(pos).filter(m => !inCheck(apply(pos, m), pos.turn));
  }

  function sameMove(a, b) {
    if (!!a.drop !== !!b.drop) return false;
    if (a.to.f !== b.to.f || a.to.r !== b.to.r) return false;
    if (a.drop) return a.drop === b.drop;
    return a.from.f === b.from.f && a.from.r === b.from.r && !!a.promote === !!b.promote;
  }

  function isLegal(pos, mv) { return legalMoves(pos).some(m => sameMove(m, mv)); }

  function parseUsi(s) {
    if (s[1] === '*') return { drop: s[0], to: { f: +s[2], r: RANKS.indexOf(s[3]) + 1 }, promote: false };
    return {
      from: { f: +s[0], r: RANKS.indexOf(s[1]) + 1 },
      to: { f: +s[2], r: RANKS.indexOf(s[3]) + 1 },
      promote: s[4] === '+'
    };
  }
  function toUsi(m) {
    if (m.drop) return m.drop + '*' + m.to.f + RANKS[m.to.r - 1];
    return '' + m.from.f + RANKS[m.from.r - 1] + m.to.f + RANKS[m.to.r - 1] + (m.promote ? '+' : '');
  }

  function pieceName(pc) { return pc.p ? KANJI_PROM[pc.t] : KANJI[pc.t]; }

  /* 日本語棋譜表記。prevTo は直前の着手先（「同」判定用） */
  function toJapanese(pos, mv, prevTo) {
    const c = pos.turn;
    let s = c === B ? '▲' : '△';
    const same = prevTo && prevTo.f === mv.to.f && prevTo.r === mv.to.r;
    s += same ? '同' : ZEN[mv.to.f] + KAN[mv.to.r];
    const legal = legalMoves(pos);
    if (mv.drop) {
      s += KANJI[mv.drop];
      const amb = legal.some(m => !m.drop && m.to.f === mv.to.f && m.to.r === mv.to.r &&
        !get(pos, m.from.f, m.from.r).p && get(pos, m.from.f, m.from.r).t === mv.drop);
      if (amb) s += '打';
      return s;
    }
    const pc = get(pos, mv.from.f, mv.from.r);
    s += pieceName(pc);
    // 同種駒が同じマスへ動ける場合の区別
    const seen = new Set(), others = [];
    for (const m of legal) {
      if (m.drop || m.to.f !== mv.to.f || m.to.r !== mv.to.r) continue;
      if (m.from.f === mv.from.f && m.from.r === mv.from.r) continue;
      const q = get(pos, m.from.f, m.from.r);
      if (q.t !== pc.t || q.p !== pc.p) continue;
      const k = m.from.f + '-' + m.from.r;
      if (!seen.has(k)) { seen.add(k); others.push(m.from); }
    }
    if (others.length) {
      const sgn = c === B ? 1 : -1;
      const vert = from => { const d = (from.r - mv.to.r) * sgn; return d > 0 ? '上' : d < 0 ? '引' : '寄'; };
      const myV = vert(mv.from);
      if (!others.some(o => vert(o) === myV)) s += myV;
      else {
        const rel = from => (from.f - mv.to.f) * sgn; // 正:左側から / 負:右側から
        const myR = rel(mv.from);
        const goldLike = pc.t === 'G' || pc.t === 'S' || (pc.p && 'PLNS'.includes(pc.t));
        if (myR === 0 && myV === '上' && goldLike) s += '直';
        else {
          const side = others.every(o => rel(o) < myR) ? '左' : others.every(o => rel(o) > myR) ? '右' : (myR > 0 ? '左' : '右');
          s += side;
          if (others.some(o => (rel(o) > myR ? '右' : '左') !== side ? false : vert(o) !== myV)) s += myV;
        }
      }
    }
    const canProm = !pc.p && 'PLNSBR'.includes(pc.t) && (inZone(c, mv.from.r) || inZone(c, mv.to.r));
    if (mv.promote) s += '成';
    else if (canProm && !mustPromote(c, pc.t, mv.to.r)) s += '不成';
    return s;
  }

  function toText(pos) {
    let s = '  9  8  7  6  5  4  3  2  1\n';
    for (let r = 1; r <= 9; r++) {
      for (let f = 9; f >= 1; f--) {
        const pc = get(pos, f, r);
        s += pc ? (pc.c === B ? ' ' : 'v') + pieceName(pc).slice(-1) : ' ・';
      }
      s += ' ' + KAN[r] + '\n';
    }
    const h = c => HAND_ORDER.filter(t => pos.hands[c][t]).map(t => KANJI[t] + pos.hands[c][t]).join(' ') || 'なし';
    return s + '先手持駒: ' + h(B) + ' / 後手持駒: ' + h(W) + '\n';
  }

  const api = {
    B, W, HAND_ORDER, KANJI, KANJI_PROM, ZEN, KAN, idx, initial, clone, get, reach, attacked, attackers,
    inCheck, inZone, mustPromote, apply, legalMoves, isLegal, sameMove, parseUsi, toUsi, pieceName, toJapanese, toText
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Shogi = api;
})(typeof window !== 'undefined' ? window : globalThis);
