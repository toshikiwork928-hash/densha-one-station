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

登録29コースの始終点、構造物、駅設備から抽出。上下・直通は駅名の組でまとめ、確認項目は経路間の和集合。距離は最初の経路のデータ上の停車目標であり、選んだ編成の実停止位置や実測の営業キロと区別する。各駅間について何が実在するかは同時期の地図・資料で改めて確認する。桜ヶ丘は架空かつ通常入口がないので別扱い。現地調査済み、ゲームでの画面確認済み、素材適用済みという意味はない。

|駅間|経路数|既存設定から抽出した照合項目|撮影候補のゲーム距離 (m)|
|---|---:|---|---|
|桜ヶ丘〜みなと川|1|駅と沿線|sakuragaoka 190–2600|
|泉大津〜松ノ浜|10|viaduct・駅構内・高架駅|shiokaze 180–1080|
|松ノ浜〜北助松|10|viaduct・踏切・高架駅|shiokaze 1080–2080|
|北助松〜高石|10|viaduct・踏切・駅構内・高架駅|shiokaze 2080–3280|
|高石〜羽衣|10|branch・viaduct・駅構内・高架駅|shiokaze 3280–4980|
|羽衣〜浜寺公園|10|viaduct・駅構内・高架駅|shiokaze 4980–5780|
|浜寺公園〜諏訪ノ森|10|tram-overpass・踏切・駅構内|shiokaze 5780–6650|
|諏訪ノ森〜石津川|10|bridge・steel-bridge・viaduct・踏切・高架駅|shiokaze 6650–7880|
|石津川〜湊|10|viaduct・駅構内・高架駅|shiokaze 7880–9380|
|湊〜堺|10|viaduct・駅構内・高架駅|shiokaze 9380–10780|
|橋本〜九度山|2|bridge・山岳・踏切・駅構内|mountain 125–2465|
|九度山〜高野下|2|bridge・tunnel・山岳・駅構内|mountain 2465–4805|
|高野下〜紀伊神谷|2|bridge・tunnel・山岳・踏切・駅構内|mountain 4805–6845|
|紀伊神谷〜極楽橋|2|bridge・tunnel・山岳・駅構内|mountain 6845–8565|
|泉大津〜忠岡|10|bridge・twin-tower・viaduct・踏切・駅構内・高架駅|kishiwada 180–2080|
|忠岡〜春木|10|踏切・駅構内|kishiwada 2080–3480|
|春木〜和泉大宮|10|bridge・踏切・駅構内|kishiwada 3480–4780|
|和泉大宮〜岸和田|10|viaduct・踏切・駅構内・高架駅|kishiwada 4780–5780|
|岸和田〜蛸地蔵|8|viaduct・駅構内・高架駅|izumisano 180–1080|
|蛸地蔵〜貝塚|8|bridge・踏切・駅構内|izumisano 1080–2780|
|貝塚〜二色浜|8|bridge・viaduct・踏切・駅構内|izumisano 2780–4580|
|二色浜〜鶴原|8|bridge・踏切|izumisano 4580–5480|
|鶴原〜井原里|8|踏切|izumisano 5480–6580|
|井原里〜泉佐野|8|viaduct・踏切・駅構内・高架駅|izumisano 6580–8180|
|堺〜七道|6|viaduct・駅構内・高架駅|namba 180–1780|
|七道〜住ノ江|6|bridge・steel-bridge・viaduct・駅構内・高架駅|namba 1780–3280|
|住ノ江〜住吉大社|6|viaduct・駅構内・高架駅|namba 3280–4280|
|住吉大社〜粉浜|6|viaduct・駅構内・高架駅|namba 4280–4880|
|粉浜〜岸里玉出|6|viaduct・駅構内・高架駅|namba 4880–6080|
|岸里玉出〜天下茶屋|6|viaduct・駅構内・高架駅|namba 6080–6980|
|天下茶屋〜新今宮|6|viaduct・駅構内・高架駅|namba 6980–8580|
|新今宮〜なんば|6|viaduct・駅構内・高架駅|namba 8580–9980|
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
