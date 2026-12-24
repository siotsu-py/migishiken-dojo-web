/* 案内役キャラクター「飛鳥（あすか）」— オリジナルのSVGイラストとセリフ */
(function (root) {
  'use strict';
  /* ---- 目（mood ごと）。eye(cx, dx, dy): 開いた目。dx,dy は視線のずれ ---- */
  const eye = (cx, dx, dy, big) => {
    const x = cx + dx, y = 130 + dy;
    return '<g>' +
      '<ellipse cx="' + cx + '" cy="130" rx="15.5" ry="18" fill="#fff"/>' +
      '<ellipse cx="' + x + '" cy="' + (y + 1) + '" rx="12.5" ry="16" fill="url(#ak-iris)"/>' +
      '<ellipse cx="' + x + '" cy="' + (y - 1) + '" rx="6" ry="8.5" fill="#3a1524"/>' +
      '<path d="M' + (x - 12) + ' ' + (y - 6) + ' Q' + x + ' ' + (y - 20) + ' ' + (x + 12) + ' ' + (y - 6) + ' Q' + x + ' ' + (y - 11) + ' ' + (x - 12) + ' ' + (y - 6) + 'z" fill="#2a0f1c" opacity=".55"/>' +
      '<ellipse cx="' + x + '" cy="' + (y + 9) + '" rx="7" ry="4" fill="#ffd9b8" opacity=".75"/>' +
      '<circle cx="' + (x + 5) + '" cy="' + (y - 8) + '" r="' + (big ? 5.2 : 4.2) + '" fill="#fff"/>' +
      '<circle cx="' + (x - 5) + '" cy="' + (y + 5) + '" r="' + (big ? 2.8 : 2) + '" fill="#fff" opacity=".95"/>' +
      (big ? '<path d="M' + (x - 2) + ' ' + (y + 1) + ' l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" fill="#fff"/>' : '') +
      '</g>';
  };
  const lash = (cx, flip) => { // 上まつげ（目尻を少しはねさせる）
    const o = flip ? -1 : 1, p = (dx, y) => (cx + o * dx) + ' ' + y;
    return '<path d="M' + p(-17, 122) + ' Q' + p(-6, 106) + ' ' + p(10, 111) + ' Q' + p(17, 114) + ' ' + p(21, 110) + ' Q' + p(19, 118) + ' ' + p(16, 121) + ' Q' + p(6, 111) + ' ' + p(-6, 112) + ' Q' + p(-13, 114) + ' ' + p(-17, 122) + 'z" fill="#3a2320"/>' +
      '<path d="M' + p(-9, 147) + ' Q' + p(2, 150) + ' ' + p(12, 145) + '" fill="none" stroke="#7a5348" stroke-width="1.3" stroke-linecap="round"/>';
  };
  const brow = (cx, flip, lift) => { const o = flip ? -1 : 1; return '<path d="M' + (cx - o * 15) + ' ' + (101 - lift) + ' Q' + cx + ' ' + (94 - lift) + ' ' + (cx + o * 15) + ' ' + (99 - lift * 1.6) + '" fill="none" stroke="#6b4636" stroke-width="2.2" stroke-linecap="round"/>'; };
  const closed = cx => '<path d="M' + (cx - 16) + ' 133 Q' + cx + ' 113 ' + (cx + 16) + ' 133" fill="none" stroke="#3a2320" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M' + (cx - 16) + ' 133 l-4 3 M' + (cx + 16) + ' 133 l4 3" stroke="#3a2320" stroke-width="2.2" stroke-linecap="round"/>';
  const EYES = {
    normal: eye(92, 0, 0) + eye(148, 0, 0) + lash(92, true) + lash(148) + brow(92, true, 0) + brow(148, false, 0),
    happy: closed(92) + closed(148) + brow(92, true, 3) + brow(148, false, 3),
    oops: '<path d="M76 120 l26 11 l-26 11" fill="none" stroke="#3a2320" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M164 120 l-26 11 l26 11" fill="none" stroke="#3a2320" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M78 104 Q92 106 104 112" fill="none" stroke="#6b4636" stroke-width="2.2" stroke-linecap="round"/><path d="M162 104 Q148 106 136 112" fill="none" stroke="#6b4636" stroke-width="2.2" stroke-linecap="round"/>',
    think: eye(92, 3, -3) + eye(148, 3, -3) + lash(92, true) + lash(148) + brow(92, true, -1) + brow(148, false, 5),
    cheer: eye(92, 0, 0, true) + eye(148, 0, 0, true) + lash(92, true) + lash(148) + brow(92, true, 4) + brow(148, false, 4)
  };
  const MOUTH = {
    normal: '<path d="M110 160 Q120 168 130 160" fill="none" stroke="#b5544a" stroke-width="2.4" stroke-linecap="round"/>',
    happy: '<path d="M107 157 Q120 176 133 157 Q120 162 107 157z" fill="#e0606a" stroke="#a8444a" stroke-width="1.6" stroke-linejoin="round"/><path d="M113 166 Q120 172 127 166 Q120 163 113 166z" fill="#ff9aa2"/>',
    oops: '<path d="M106 163 q4.6 -6 9.3 0 t9.3 0 t9.3 0" fill="none" stroke="#b5544a" stroke-width="2.4" stroke-linecap="round"/>',
    think: '<ellipse cx="124" cy="162" rx="4" ry="3.4" fill="#c9605a"/>',
    cheer: '<path d="M104 154 Q120 184 136 154 Q120 159 104 154z" fill="#e0606a" stroke="#a8444a" stroke-width="1.6" stroke-linejoin="round"/><path d="M111 167 Q120 176 129 167 Q120 162 111 167z" fill="#ff9aa2"/><path d="M108 156.5 Q120 160 132 156.5 L131 159 Q120 162 109 159z" fill="#fff"/>'
  };
  const sakura = (x, y, r, rot) => { let s = '<g transform="translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ')">';
    for (let i = 0; i < 5; i++) s += '<path transform="rotate(' + i * 72 + ')" d="M0 0 C' + (-r * .55) + ' ' + (-r * .5) + ' ' + (-r * .4) + ' ' + (-r) + ' 0 ' + (-r * .82) + ' C' + (r * .4) + ' ' + (-r) + ' ' + (r * .55) + ' ' + (-r * .5) + ' 0 0z" fill="url(#ak-petal)"/>';
    return s + '<circle r="' + r * .2 + '" fill="#f6c453"/></g>'; };
  const DEFS = '<defs>' +
    '<linearGradient id="ak-hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b07c5e"/><stop offset=".6" stop-color="#8c5b43"/><stop offset="1" stop-color="#744a37"/></linearGradient>' +
    '<linearGradient id="ak-hair2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7d5341"/><stop offset="1" stop-color="#452a21"/></linearGradient>' +
    '<radialGradient id="ak-skin" cx=".5" cy=".42" r=".65"><stop offset="0" stop-color="#fff3ea"/><stop offset=".8" stop-color="#ffe4d2"/><stop offset="1" stop-color="#f9cdb8"/></radialGradient>' +
    '<linearGradient id="ak-iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a1f3c"/><stop offset=".5" stop-color="#c2456a"/><stop offset="1" stop-color="#ffb08e"/></linearGradient>' +
    '<linearGradient id="ak-kimono" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9544a"/><stop offset="1" stop-color="#a8322a"/></linearGradient>' +
    '<radialGradient id="ak-petal" cx=".5" cy=".9" r=".9"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ff9db5"/></radialGradient>' +
    '<radialGradient id="ak-blush" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff8f8f" stop-opacity=".7"/><stop offset="1" stop-color="#ff8f8f" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="ak-bg" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#fff6f2"/><stop offset="1" stop-color="#ffd9d2"/></radialGradient>' +
    '<clipPath id="ak-facec"><path d="M58 118 C56 66 184 66 182 118 C182 152 152 184 120 188 C88 184 58 152 58 118z"/></clipPath>' +
    '<clipPath id="ak-bangc"><path d="M52 120 C40 24 200 24 188 120 C185 103 178 91 167 83 C169 96 165 107 157 115 C157 100 151 89 141 81 C139 98 129 109 115 117 C117 104 113 93 105 85 C97 100 83 109 69 113 C71 104 69 96 65 90 C57 98 54 108 52 120z"/></clipPath>' +
    '<mask id="ak-sh1"><path d="M52 120 C40 24 200 24 188 120 C185 103 178 91 167 83 C169 96 165 107 157 115 C157 100 151 89 141 81 C139 98 129 109 115 117 C117 104 113 93 105 85 C97 100 83 109 69 113 C71 104 69 96 65 90 C57 98 54 108 52 120z" fill="#fff"/><path d="M52 120 C40 24 200 24 188 120 C185 103 178 91 167 83 C169 96 165 107 157 115 C157 100 151 89 141 81 C139 98 129 109 115 117 C117 104 113 93 105 85 C97 100 83 109 69 113 C71 104 69 96 65 90 C57 98 54 108 52 120z" transform="translate(-5 -13)" fill="#000"/></mask>' +
    '<mask id="ak-sh2"><path d="M52 120 C40 24 200 24 188 120 C185 103 178 91 167 83 C169 96 165 107 157 115 C157 100 151 89 141 81 C139 98 129 109 115 117 C117 104 113 93 105 85 C97 100 83 109 69 113 C71 104 69 96 65 90 C57 98 54 108 52 120z" fill="#fff"/><path d="M52 120 C40 24 200 24 188 120 C185 103 178 91 167 83 C169 96 165 107 157 115 C157 100 151 89 141 81 C139 98 129 109 115 117 C117 104 113 93 105 85 C97 100 83 109 69 113 C71 104 69 96 65 90 C57 98 54 108 52 120z" transform="translate(-2 -6)" fill="#000"/></mask>' +
    '</defs>';
  /* ---- 共通パーツ（全表情で同じ）。表情差分は EYES / MOUTH / FX だけ ---- */
  const OUT = '#3a2320';            // 輪郭線（太）
  const BANGS = 'M52 120 C40 24 200 24 188 120 C185 103 178 91 167 83 C169 96 165 107 157 115 C157 100 151 89 141 81 C139 98 129 109 115 117 C117 104 113 93 105 85 C97 100 83 109 69 113 C71 104 69 96 65 90 C57 98 54 108 52 120z';
  const FACE = 'M58 118 C56 66 184 66 182 118 C182 152 152 184 120 188 C88 184 58 152 58 118z';
  const BACK =
    '<rect width="240" height="260" fill="url(#ak-bg)"/>' +
    '<circle cx="34" cy="48" r="3" fill="#fff" opacity=".8"/><circle cx="212" cy="212" r="4" fill="#fff" opacity=".7"/><circle cx="20" cy="170" r="2.5" fill="#fff" opacity=".7"/>' +
    // 後ろ髪：ベース → 影1 → 影2 → 毛束の線
    '<path d="M46 118 C34 14 206 14 194 118 C200 170 204 214 192 256 L48 256 C36 214 40 170 46 118z" fill="url(#ak-hair2)" stroke="' + OUT + '" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M62 118 C62 200 66 232 74 256 L166 256 C174 232 178 200 178 118z" fill="#4e3026" opacity=".55"/>' +
    '<path d="M80 140 C84 214 90 240 98 256 L142 256 C150 240 156 214 160 140z" fill="#2f1a14" opacity=".6"/>' +
    '<path d="M52 150 C48 196 52 230 58 254 M58 170 C56 204 60 234 66 254 M188 150 C192 196 188 230 182 254 M182 170 C184 204 180 234 174 254" fill="none" stroke="#3f251d" stroke-width="1" stroke-linecap="round" opacity=".8"/>' +
    '<path d="M49 140 C45 176 46 206 50 232" fill="none" stroke="#b98a6c" stroke-width="2.5" stroke-linecap="round" opacity=".45"/>' +
    // サイドテール：ベース → 影1 → 影2 → ハイライト1 → ハイライト2
    '<path d="M188 106 C232 108 238 178 208 230 C207 210 212 198 204 192 C212 174 202 150 186 138z" fill="url(#ak-hair)" stroke="' + OUT + '" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M190 122 C206 138 212 166 206 190 C208 172 200 152 188 138z" fill="#5a3a2d" opacity=".7"/>' +
    '<path d="M206 192 C212 204 210 218 208 228 C207 212 211 200 204 192z" fill="#2f1a14" opacity=".55"/>' +
    '<path d="M212 124 C226 148 226 180 216 204" fill="none" stroke="#c99a78" stroke-width="3.5" stroke-linecap="round" opacity=".6"/>' +
    '<path d="M216 134 C225 152 225 172 220 188" fill="none" stroke="#f6dcc0" stroke-width="1.3" stroke-linecap="round" opacity=".9"/>' +
    '<path d="M200 118 C214 140 216 172 208 200" fill="none" stroke="#3f251d" stroke-width="1" stroke-linecap="round" opacity=".7"/>' +
    // 着物：身頃＋袖 → 影1 → 影2 → ハイライト1 → ハイライト2 → しわ
    '<path d="M20 264 C24 232 50 214 84 206 L120 201 L156 206 C190 214 216 232 220 264z" fill="url(#ak-kimono)" stroke="#6e1c16" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M72 212 C62 228 60 246 64 264 L82 264 C76 246 78 228 86 210z M168 212 C178 228 180 246 176 264 L158 264 C164 246 162 228 154 210z" fill="#8f2a22" opacity=".55"/>' +
    '<path d="M80 208 L120 262 L160 208 L166 214 L128 264 L112 264 L74 214z" fill="#8f2a22" opacity=".55"/>' +
    '<path d="M68 222 C64 236 64 250 67 264 L72 264 C69 250 70 236 74 220z M172 222 C176 236 176 250 173 264 L168 264 C171 250 170 236 166 220z" fill="#5e1611" opacity=".6"/>' +
    '<path d="M34 240 C44 224 62 214 82 209" fill="none" stroke="#f08a7c" stroke-width="5" stroke-linecap="round" opacity=".55"/><path d="M206 240 C196 224 178 214 158 209" fill="none" stroke="#f08a7c" stroke-width="5" stroke-linecap="round" opacity=".55"/>' +
    '<path d="M42 230 C50 221 60 216 70 213" fill="none" stroke="#ffc9bd" stroke-width="1.5" stroke-linecap="round" opacity=".9"/><path d="M198 230 C190 221 180 216 170 213" fill="none" stroke="#ffc9bd" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>' +
    '<path d="M70 214 C62 230 62 248 65 264 M170 214 C178 230 178 248 175 264" fill="none" stroke="#6e1c16" stroke-width="1.4" stroke-linecap="round"/>' +
    '<path d="M32 248 q12 5 26 2 M28 258 q14 3 32 0 M46 236 q8 5 16 4 M208 248 q-12 5 -26 2 M212 258 q-14 3 -32 0 M194 236 q-8 5 -16 4 M96 236 q-8 12 -10 28 M144 236 q8 12 10 28 M104 248 q-3 8 -3 16 M136 248 q3 8 3 16" fill="none" stroke="#6e1c16" stroke-width="1.1" stroke-linecap="round" opacity=".85"/>' +
    // 襟（半襟・白襟・金の縁）
    '<path d="M94 204 L120 236 L146 204 L138 199 L120 220 L102 199z" fill="#ffd0d6"/>' +
    '<path d="M86 205 L120 248 L154 205 L144 200 L120 230 L96 200z" fill="#fff8ee" stroke="#c9a58f" stroke-width="1"/>' +
    '<path d="M80 208 L120 260 L160 208 L152 203 L120 244 L88 203z" fill="none" stroke="#f2c14e" stroke-width="2.6" stroke-linejoin="round"/>' +
    sakura(50, 250, 7, 10) + sakura(190, 246, 7, 40) + sakura(176, 258, 4.5, 0) +
    // 首 → 首の影（あごの下）
    '<path d="M104 172 L104 208 Q120 221 136 208 L136 172z" fill="#fbd8c4"/>' +
    '<path d="M104 176 L136 176 L136 190 Q120 207 104 190z" fill="#e09f88" opacity=".8"/>' +
    '<path d="M104 190 L104 207 M136 190 L136 207" stroke="#b9796a" stroke-width="1.3" stroke-linecap="round"/>' +
    // 顔 → 前髪が落とす影（顔の内側だけに描く）
    '<path d="' + FACE + '" fill="url(#ak-skin)" stroke="#b9796a" stroke-width="1.8"/>' +
    '<g clip-path="url(#ak-facec)"><path d="' + BANGS + '" transform="translate(0 9)" fill="#eaa48e" opacity=".5"/>' +
    '<path d="M58 100 C58 140 64 168 76 188 L58 188z M182 100 C182 140 176 168 164 188 L182 188z" fill="#eaa48e" opacity=".35"/></g>' +
    '<ellipse cx="78" cy="152" rx="15" ry="9" fill="url(#ak-blush)"/><ellipse cx="162" cy="152" rx="15" ry="9" fill="url(#ak-blush)"/>' +
    '<path d="M72 151 l-3 5 M78 151 l-3 5 M84 151 l-3 5 M158 151 l-3 5 M164 151 l-3 5 M170 151 l-3 5" stroke="#f47c84" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>' +
    '<path d="M119 146 q1.5 2 0 3.4" fill="none" stroke="#d99a84" stroke-width="1.5" stroke-linecap="round"/>';
  const FRONT =
    // 横髪（顔の両脇の毛束）：ベース → 影1 → 影2 → ハイライト
    '<path d="M52 104 C45 140 50 178 64 204 C65 180 62 162 68 142 C62 128 60 114 62 100z" fill="url(#ak-hair)" stroke="' + OUT + '" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M188 104 C195 140 190 178 176 204 C175 180 178 162 172 142 C178 128 180 114 178 100z" fill="url(#ak-hair)" stroke="' + OUT + '" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M60 112 C60 140 62 170 64 198 C65 178 63 160 68 142 C63 130 61 120 60 112z M180 112 C180 140 178 170 176 198 C175 178 177 160 172 142 C177 130 179 120 180 112z" fill="#5a3a2d" opacity=".65"/>' +
    '<path d="M63 150 C62 168 63 184 64 198 C65 182 64 166 66 152z M177 150 C178 168 177 184 176 198 C175 182 176 166 174 152z" fill="#2f1a14" opacity=".5"/>' +
    '<path d="M54 122 C51 146 53 166 58 184" fill="none" stroke="#c99a78" stroke-width="2.2" stroke-linecap="round" opacity=".55"/><path d="M186 122 C189 146 187 166 182 184" fill="none" stroke="#c99a78" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>' +
    // アホ毛（根元は前髪の下に入れて頭頂部につなげる）
    '<path transform="translate(0 -17)" d="M113 74 C104 48 112 32 128 26 C122 37 126 46 132 52 C128 57 126 64 127 76z" fill="url(#ak-hair)" stroke="' + OUT + '" stroke-width="2.2" stroke-linejoin="round"/>' +
    '<path transform="translate(0 -17)" d="M117 62 C112 48 116 38 124 31" fill="none" stroke="#c99a78" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>' +
    // 前髪：ベース → 影1（毛束の片側）→ 影2（毛束の重なり）→ ハイライト1（天使の輪）→ ハイライト2 → 毛束の細線（輪郭の内側だけ）
    '<path d="' + BANGS + '" fill="url(#ak-hair)" stroke="' + OUT + '" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<g clip-path="url(#ak-bangc)">' +
    '<rect x="40" y="30" width="160" height="100" fill="#5a3526" opacity=".8" mask="url(#ak-sh1)"/>' +
    '<rect x="40" y="30" width="160" height="100" fill="#2f1a14" opacity=".65" mask="url(#ak-sh2)"/>' +
    '<path d="M58 80 Q120 34 182 80 Q120 54 58 80z" fill="#d6a784" opacity=".7"/>' +
    '<path d="M76 65 Q97 51 115 49 Q99 56 82 70z M125 49 Q148 51 166 67 Q148 57 128 54z" fill="#fbe9d2"/>' +
    '<path d="M86 102 Q94 96 99 88 M124 108 Q131 101 135 91 M160 106 Q163 100 163 93" fill="none" stroke="#b98a6c" stroke-width="2" stroke-linecap="round" opacity=".7"/>' +
    '<path d="M103 88 Q98 74 101 60 M112 100 Q112 80 106 64 M142 84 Q146 72 143 58 M152 100 Q152 82 146 66 M166 86 Q171 76 168 66 M78 104 Q85 88 84 68 M66 94 Q68 82 73 70" fill="none" stroke="#3f251d" stroke-width="1" stroke-linecap="round" opacity=".75"/>' +
    '</g>' +
    // リボン
    '<path d="M190 104 C204 88 218 86 222 92 C220 104 208 110 190 106z" fill="#ff7f8c" stroke="#a83448" stroke-width="2" stroke-linejoin="round"/><path d="M190 104 C196 84 188 72 180 72 C174 82 178 96 190 106z" fill="#ff93a0" stroke="#a83448" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M190 106 C196 116 206 124 214 124 C210 114 202 108 190 104z" fill="#e8606e" stroke="#a83448" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M196 100 q10 -8 20 -8 M186 98 q-2 -10 -4 -18" fill="none" stroke="#c94a5e" stroke-width="1" stroke-linecap="round"/>' +
    '<circle cx="190" cy="104" r="5.5" fill="#d94a5c" stroke="#a83448" stroke-width="1.4"/><circle cx="188.5" cy="102.5" r="1.8" fill="#ffb3bd"/>' +
    // 駒の髪飾りと桜
    '<g transform="translate(-2 -12) rotate(-14 66 76)"><path d="M52 66 l14 -9 14 9 4 30 h-36z" fill="#f5dc9c" stroke="#6b4f22" stroke-width="2.2" stroke-linejoin="round"/><path d="M55.5 68 l10.5 -6.5 10.5 6.5" fill="none" stroke="#fff6d8" stroke-width="1.4"/><path d="M78 70 l3.4 24" stroke="#d9b66a" stroke-width="2"/>' +
    '<text x="66" y="90" font-size="19" text-anchor="middle" font-family="\'Hiragino Mincho ProN\',\'Yu Mincho\',serif" font-weight="700" fill="#2b2622">飛</text></g>' +
    sakura(88, 50, 9, 20);
  const FX = {
    normal: '',
    happy: '<path d="M210 60 c4 -8 14 -2 8 6 l-8 8 -8 -8 c-6 -8 4 -14 8 -6z" fill="#ff8fa3" opacity=".85"/>',
    oops: '<path d="M200 62 q9 15 0 22 q-9 -7 0 -22z" fill="#9fd4f5" stroke="#6fb2de" stroke-width="1"/><path d="M36 98 q6 10 0 15 q-6 -5 0 -15z" fill="#9fd4f5" stroke="#6fb2de" stroke-width="1"/>',
    think: '<circle cx="204" cy="52" r="5" fill="#fff" stroke="#e2b9b0" stroke-width="1.5"/><circle cx="218" cy="34" r="8" fill="#fff" stroke="#e2b9b0" stroke-width="1.5"/><text x="218" y="39" font-size="12" text-anchor="middle" font-weight="700" fill="#c9504a">?</text>',
    cheer: '<path d="M212 40 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#f6c453"/><path d="M26 70 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#f6c453"/><path d="M30 124 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#ffb3c4"/>'
  };
  /* 複数の画面に同時に置かれるので、defs の ID は1枚ごとに変える。
     同じ ID だと非表示（display:none）の画面側の定義が参照され、塗りやマスクが消える */
  let uid = 0;
  function svg(mood) {
    const m = EYES[mood] ? mood : 'normal', pre = 'ak' + (++uid) + '-';
    return ('<svg viewBox="0 0 240 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="飛鳥">' + DEFS +
      BACK + EYES[m] + MOUTH[m] + FRONT + FX[m] + '</svg>').replace(/(id="|url\(#)ak-/g, '$1' + pre);
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const LINES = {
    praise: ['正解です！', 'その通りです♪', 'いいですね！', 'さすがです！', 'ばっちりです♪', 'お見事です！'],
    keyPraise: ['そこが急所です！ よく覚えていましたね♪', '急所の一手、完璧です！', 'これが決め手です。さすがですっ！'],
    miss1: ['うーん、惜しいです！ 右四間飛車の狙いを思い出してみてください。', 'あっ、そこではないんです…。もう一度考えてみましょう！', '違う手ですね。落ち着いて、4筋に注目です！'],
    greetNew: ['はじめまして、飛鳥（あすか）です！ 右四間飛車を10時間でいっしょに覚えましょうね♪', 'ようこそ道場へ！ 私、飛鳥が右四間飛車をお教えします。まずは駒組みからいきましょう♪'],
    greet: ['おかえりなさい！ 今日もいっしょに頑張りましょう♪', '来てくれてうれしいです！ 続きをやりましょうか♪', 'お待ちしてました！ 少しずつでも毎日が上達の近道ですよ。'],
    greetDue: ['復習の時間ですよ〜。忘れかけた頃にやるのが一番効くんです♪', '復習待ちの定跡があります！ 思い出せるか試してみましょう♪'],
    greetDone: ['全部の定跡を習得しましたね…！ すごいです！ あとはランダム実戦で磨きましょう♪']
  };
  /* assets/asuka/<mood>.png を置くと、SVG の代わりにその画像を使う（無ければ SVG） */
  const MOODS = ['normal', 'happy', 'oops', 'think', 'cheer'], custom = {};
  if (typeof Image !== 'undefined') MOODS.forEach(m => { const im = new Image(); im.onload = () => { custom[m] = im.src; }; im.src = 'assets/asuka/' + m + '.png'; });
  const html = mood => { const src = custom[mood] || custom.normal; return src ? '<img src="' + src + '" alt="飛鳥">' : svg(mood); };
  root.Sensei = { name: '飛鳥', svg, html, say: k => pick(LINES[k]) };
})(typeof window !== 'undefined' ? window : globalThis);
