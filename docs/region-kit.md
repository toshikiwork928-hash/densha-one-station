# 地物ごとの素材見本と駅間の確認表

制作専用ブランチ。配信用の src や public に追加せず、ゲームの画質設定や読込量は変えない。素材を試すときは実景の同時期の根拠・位置を確認してから、該当する面に必要な材質だけを割り当てる。モデルの全体を見本の平面に置き換えない。駅間の完了状況は[別表](scenery-coverage.md)で管理する。

## 素材の取り出し方

Blender 4.3 で `tools/region-kit/surface-library.blend` の Material を必要なものだけ Append し、実際に作ったメッシュのメートル単位のUVに合わせる。4m四方を基本にした反復材。テスト用の平面をまとめた full.glb と lite.glb はゲームの配信用モデルではない。昼夜・雪・雨は既存の照明と濡れの制御を使う。閉鎖空間の暗部と植栽の接地は配置後に専用のAOを算出し、影を二度掛けない。

|地物と候補|材質名|見た目と制作範囲|採用前の確認|
|---|---|---|---|
|駅前の歩道、市街地|Paving|段違いの敷石。縁石と切下げは断面を組む|誘導ブロック、駅出口、乗降の動線を避ける|
|住宅地の土間|Courtyard|広い目地と微細なむら。塀基礎、雨落ち、玄関段を個別に置く|実際の区画と道路面、間口の位置|
|郊外と沿線の草地|GrassSoil|土と草の入り混じる地肌。近くは草の束と疎密を揃える|遠景の植生と色を合わせる。分岐器内は線路断面を優先|
|河川の石張り|Riprap|乱形の石と目地。近景のみ水際の石を立体化|自然河岸か護岸か、堤防と橋台の位置|
|港湾・海岸のコンクリート|MarineConcrete|広い継目と表面の摩耗。段差や斜面は別メッシュ|海浜や砂地にも一様に適用しない。現地構造が判明した区域に限る|
|山岳・切土|Woodland|細かな土、下草、腐植。近景は幹、枝、露岩を分離|樹種と稜線、擁壁、坑口を別に確認|

通常品質は色と接線空間の法線、低品質は同じ色画像。色は sRGB、法線は Non-Color。UVの符号と接線を確認し、急勾配では地表面に沿って測る。全駅間で同時に読み込むことを想定しない。遠方の反復は地表の大きな色むら、距離別ミップと合わせて評価する。各地物で必要な素材だけ使い、同種の物体を区画ごとにまとめる。

```sh
blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/region-kit/build.py
python3 tools/region-kit/verify.py
node_modules/.bin/esbuild scripts/survey-field-edges.ts --bundle --platform=node --format=esm --external:three --outfile=node_modules/.cache/survey-field-edges.mjs
node node_modules/.cache/survey-field-edges.mjs
```

## 駅間別の事前確認

登録31コースの始終点、構造物、駅設備から抽出。上下・直通は駅名の組でまとめ、確認項目は経路間の和集合。距離は最初の経路のデータ上の停車目標であり、選んだ編成の実停止位置や実測の営業キロと区別する。各駅間について何が実在するかは同時期の地図・資料で改めて確認する。桜ヶ丘は架空かつ通常入口がないので別扱い。現地調査済み、ゲームでの画面確認済み、素材適用済みという意味はない。

|駅間|経路数|既存設定から抽出した照合項目|撮影候補のゲーム距離 (m)|
|---|---:|---|---|
|なんば〜新今宮|8|viaduct・駅構内・高架駅|namba-izumisano 361–1761|
|新今宮〜天下茶屋|8|viaduct・駅構内・高架駅|namba-izumisano 1761–3361|
|天下茶屋〜岸里玉出|8|viaduct・駅構内・高架駅|namba-izumisano 3361–4261|
|岸里玉出〜粉浜|8|viaduct・駅構内・高架駅|namba-izumisano 4261–5461|
|粉浜〜住吉大社|8|viaduct・駅構内・高架駅|namba-izumisano 5461–6061|
|住吉大社〜住ノ江|8|viaduct・駅構内・高架駅|namba-izumisano 6061–7061|
|住ノ江〜七道|8|bridge・steel-bridge・viaduct・駅構内・高架駅|namba-izumisano 7061–8561|
|七道〜堺|8|viaduct・駅構内・高架駅|namba-izumisano 8561–10161|
|堺〜湊|12|viaduct・駅構内・高架駅|namba-izumisano 10161–11561|
|湊〜石津川|12|viaduct・駅構内・高架駅|namba-izumisano 11561–13061|
|石津川〜諏訪ノ森|12|bridge・steel-bridge・viaduct・踏切・高架駅|namba-izumisano 13061–14031|
|諏訪ノ森〜浜寺公園|12|tram-overpass・踏切・駅構内|namba-izumisano 14031–15161|
|浜寺公園〜羽衣|12|viaduct・駅構内・高架駅|namba-izumisano 15161–15961|
|羽衣〜高石|12|branch・viaduct・駅構内・高架駅|namba-izumisano 15961–17661|
|高石〜北助松|12|viaduct・踏切・駅構内・高架駅|namba-izumisano 17661–18861|
|北助松〜松ノ浜|12|viaduct・踏切・高架駅|namba-izumisano 18861–19861|
|松ノ浜〜泉大津|12|viaduct・駅構内・高架駅|namba-izumisano 19861–20761|
|泉大津〜忠岡|12|bridge・twin-tower・viaduct・踏切・駅構内・高架駅|namba-izumisano 20761–22661|
|忠岡〜春木|12|踏切・駅構内|namba-izumisano 22661–24061|
|春木〜和泉大宮|12|bridge・踏切・駅構内|namba-izumisano 24061–25361|
|和泉大宮〜岸和田|12|viaduct・踏切・駅構内・高架駅|namba-izumisano 25361–26361|
|岸和田〜蛸地蔵|10|viaduct・駅構内・高架駅|namba-izumisano 26361–27261|
|蛸地蔵〜貝塚|10|bridge・踏切・駅構内|namba-izumisano 27261–28961|
|貝塚〜二色浜|10|bridge・viaduct・踏切・駅構内|namba-izumisano 28961–30761|
|二色浜〜鶴原|10|bridge・踏切|namba-izumisano 30761–31661|
|鶴原〜井原里|10|踏切|namba-izumisano 31661–32761|
|井原里〜泉佐野|10|viaduct・踏切・駅構内・高架駅|namba-izumisano 32761–34361|
|桜ヶ丘〜みなと川|1|駅と沿線|sakuragaoka 190–2600|
|橋本〜九度山|2|bridge・山岳・踏切・駅構内|mountain 125–2465|
|九度山〜高野下|2|bridge・tunnel・山岳・駅構内|mountain 2465–4805|
|高野下〜紀伊神谷|2|bridge・tunnel・山岳・踏切・駅構内|mountain 4805–6845|
|紀伊神谷〜極楽橋|2|bridge・tunnel・山岳・駅構内|mountain 6845–8565|
|泉佐野〜羽倉崎|4|viaduct・駅構内・高架駅|izumisano-misaki 180–2280|
|羽倉崎〜吉見ノ里|4|踏切・駅構内|izumisano-misaki 2280–3580|
|吉見ノ里〜岡田浦|4|bridge・歩行者踏切・踏切|izumisano-misaki 3580–4980|
|岡田浦〜樽井|4|歩行者踏切・踏切・駅構内|izumisano-misaki 4980–6780|
|樽井〜尾崎|4|bridge・歩行者踏切・踏切・駅構内|izumisano-misaki 6780–9280|
|尾崎〜鳥取ノ荘|4|踏切・駅構内|izumisano-misaki 9280–10780|
|鳥取ノ荘〜箱作|4|踏切|izumisano-misaki 10780–12780|
|箱作〜淡輪|4|bridge・歩行者踏切・踏切|izumisano-misaki 12780–16380|
|淡輪〜みさき公園|4|bridge・踏切・駅構内|izumisano-misaki 16380–18080|
|みさき公園〜孝子|4|bridge・歩行者踏切・踏切・駅構内|misaki-wakayamako 180–4580|
|孝子〜和歌山大学前|4|bridge・tunnel・踏切|misaki-wakayamako 4580–6280|
|和歌山大学前〜紀ノ川|4|tunnel・歩行者踏切・踏切|misaki-wakayamako 6280–9880|
|紀ノ川〜和歌山市|4|bridge・steel-bridge・踏切・駅構内|misaki-wakayamako 9880–12480|
|和歌山市〜和歌山港|4|bridge・viaduct・踏切・駅構内・高架駅|misaki-wakayamako 12480–15280|
|関西空港〜りんくうタウン|6|viaduct・駅構内・高架駅|airport-up 670–7570|
|りんくうタウン〜泉佐野|6|viaduct・駅構内・高架駅|airport-up 7570–9470|
