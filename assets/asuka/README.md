# 飛鳥のイラスト差し替え

このフォルダに次の5枚の PNG を置くと、アプリ内蔵の SVG イラストの代わりに表示されます（正方形に近い縦長、240×260px 以上を推奨）。
一部だけ置いた場合、無い表情は `normal.png` が使われます。

| ファイル名 | 表情 | 使われる場面 |
|---|---|---|
| `normal.png` | ふつうの笑顔 | 通常の解説 |
| `happy.png` | 目を閉じてにっこり | 正解したとき |
| `oops.png` | あわてる（＞＜） | ミスしたとき |
| `think.png` | 考え中 | 相手の手番 |
| `cheer.png` | 大喜び | ノーミスで完走 |

## 画像生成AIで作る場合のプロンプト例

> anime style bust-up portrait of a cute girl shogi teacher, brown hair in a side ponytail with a pink ribbon, hair ornament shaped like a shogi piece, red kimono with cherry blossom pattern and white collar, rose-colored eyes, soft pastel pink background, gentle smile, clean line art, soft shading

表情ごとに末尾を `eyes closed happy smile` / `flustered, eyes shut tight, sweat drop` / `thinking, looking up` / `overjoyed, sparkling eyes, open mouth smile` に変えて、同じキャラクターで5枚そろえてください。
