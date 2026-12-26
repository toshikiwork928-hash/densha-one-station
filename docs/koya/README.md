# 高野線　橋本〜極楽橋の景観候補

基準は `1753dc038913e39ec03184e1f6ea21482d62b048`。通常入口のある `mountain` と `mountain-up` の登録5駅、4駅間が対象。公開判定は別途行う。

## 資料と再現範囲

[既収録線形](../../src/route/routes/mountain.ts)は途中駅を省略した約8.6 kmのデフォルメ。南海の各駅の掲載写真と橋本市の橋の写真を外形・構成の参考にし、国土地理院の色別標高図、地形図、空中写真を北が上になる向きで見て平地と谷の関係を照合した。写真や標高タイルの画素はゲームに含めていない。撮影日不詳の駅写真については、掲載ファイルの日付を撮影年とみなしていない。実際の地形から座標を復元したものではない。

|区間|確認した資料と見方|採用した表現と限界|
|---|---|---|
|橋本〜九度山|[橋本市・紀ノ川橋梁](https://www.city.hashimoto.lg.jp/hashimototaikan/asobu/midokoro/hashiphotospot/kinokawa-kyoryo.html) の河岸からの側面・斜め下、[橋本](https://www.nankai.co.jp/traffic/station/hashimoto.html)の構内、[標高図](https://cyberjapandata.gsi.go.jp/xyz/relief/13/7182/3263.png)|平野から川沿いへ。赤いトラス・石積みの橋脚・上部の鋼桁を参考にした。実橋は橋本〜紀伊清水の217 m。ゲームは820〜1230 mの410 m。橋長、上路式の径間、橋本の跨線橋、踏切2か所は従来の構成を維持。市街地は舗装と線路際を更新した。|
|九度山〜高野下|[九度山](https://www.nankai.co.jp/traffic/station/kudoyama.html)・[高野下](https://www.nankai.co.jp/traffic/station/koyashita.html) のホーム側から見た柱、木組み、[標高図](https://cyberjapandata.gsi.go.jp/xyz/relief/13/7180/3265.png)|九度山の赤と黄土色を腰板に使用。高野下は木の柱・軒・窓の付いた切妻駅舎。小駅舎や待合の平面は既存敷地に合わせた創作。上りと下りで高野下の駅舎が各進入側にある既存配置も維持。|
|高野下〜紀伊神谷|[紀伊神谷](https://www.nankai.co.jp/traffic/station/kiikamiya.html) のホーム側の庇と方杖、[標高図](https://cyberjapandata.gsi.go.jp/xyz/relief/13/7181/3266.png)|急な山腹と樹林、切土の足元、谷の水面。木製のベンチは座面、背、脚を分けた。既設の踏切・取付道に沿って植栽を避けた。|
|紀伊神谷〜極楽橋|[極楽橋](https://www.nankai.co.jp/traffic/station/gokurakubashi.html) の構内と同じ標高図の山間部|針葉樹と雑木、坑口、谷沿いの短い鈑桁。写真で確認できない駅外観の軒裏や上階窓はゲームの従来の庇・朱柱に合わせた推定。勾配、床、点字帯、歩行通路、改札口の位置、乗降判定は維持。|

国土地理院の[地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)で追加照合した範囲は次の通り。2021年度単独の写真を同じ縮尺で揃えられなかったため、撮影年が異なる可能性のある全国最新写真は、地形と土地利用の大きな違いを読む用途に限った。工事の段階や線路の付け替えは判断していない。

|付近|標準地図と全国最新写真、いずれもズーム15|読み取れる地勢|
|---|---|---|
|橋本の川岸|[地図](https://cyberjapandata.gsi.go.jp/xyz/std/15/28728/13054.png)・[空中写真](https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/15/28728/13054.jpg)|市街地の南側の川と線路が交わる。隣の道路橋を鉄道橋に含めない。|
|九度山|[地図](https://cyberjapandata.gsi.go.jp/xyz/std/15/28723/13058.png)・[空中写真](https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/15/28723/13058.jpg)|川の東に住宅や畑が開け、南側で樹林の割合が増す。|
|高野下|[地図](https://cyberjapandata.gsi.go.jp/xyz/std/15/28723/13059.png)・[空中写真](https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/15/28723/13059.jpg)|湾曲する谷沿いの細い平場が樹林に囲まれる。|
|紀伊神谷|[地図](https://cyberjapandata.gsi.go.jp/xyz/std/15/28723/13063.png)・[空中写真](https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/15/28723/13063.jpg)|谷の小さな集落の周囲を樹林が占める。|
|極楽橋北側|[地図](https://cyberjapandata.gsi.go.jp/xyz/std/15/28724/13063.png)・[南隣の空中写真](https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/15/28724/13064.jpg)|等高線の詰まった谷筋と南側への急な登り。|

既設の7橋・7トンネル・道路踏切3か所を維持した。個々の坑口、護岸の位置や材質、植生の樹種と高さ、架線設備、住宅の並びや道路幅は実測していない。踏切は路面と周辺植生の処理が対象。遮断機・警報・構内通路の仕様に変更なし。

## 制作と再生成

[浜寺の制作手順](../../.agents/skills/train-sim-look/references/blender-corridor.md)を使用。Blender 4.3.2で `tools/hamadera/hamadera.blend`、同 `ishizu-bridge.blend`、`tools/south/south.blend`、`tools/kyoshi/kyoshi.blend` のメッシュ構成を確認した。

* [原本](../../tools/koya/koya.blend)と[生成スクリプト](../../tools/koya/build.py)。浜寺のアトラス・メッシュ生成・UV・遮蔽レイによる頂点色・法線・GLB出力処理を呼ぶ。各部材を40 m離してベイクし、原点に戻して格納。固定の太陽影は焼かない。高欄は地覆・縦桟・上下桟・補強材、駅舎は屋根・庇・方杖・建具、待合は腰板・柱・控え・背板・脚を造形した。
* [読込と配置](../../src/world/field/koya.ts)。孝子の輪石を14面に、南端の樹木・低木と石積みを斜面と橋に共用。支承は南端生成関数の間隔を変更し、大橋の中心から左右2.2 m、小橋1.05 mの主桁に合わせた。谷側の橋では縦断勾配に桁と支承を追従。高欄は既設の5 m単位。坑口の覆いは輪石の厚みを避ける。川の表面には岸際の色と橋直下の環境遮蔽を付けた。
* 近景は枝葉のある浜寺由来の樹木、対岸は1本50三角形の段状の樹冠、遠景は既存の簡略形状。低品質では法線テクスチャと細部を省き、樹冠の表示距離を短縮した。高野線用の新規GLBは通常9,614三角形（圧縮143,717バイト）、軽量3,618三角形（57,957バイト）。これに共用のsouthとkyoshiの取得が加わる。読込失敗時には既存の造形へ戻る。
* 軌道は本線で使用中のバラスト、締結装置、枕木とレール頭部の仕上げを適用。夜は列車位置と向きに基づく既存の照明を使用。樹木の乱数消費数、線形、駅・列車・ダイヤ・カメラの定義には変更なし。

リポジトリ直下で実行する。編集用の原本を再生成する場合は手編集を別ファイルに保管する。

```sh
blender -b -t 2 --python-exit-code 1 -P tools/koya/build.py
python3 tools/koya/verify.py
python3 tools/kyoshi/verify.py
python3 tools/south/verify-kit.py
npm run build
npm run verify:critical
npm run verify:gokurakubashi
npm run verify:crossing-approach
npm run verify:real-diagram
npm run verify:stages
npm run verify:oncoming -- --only=mountain,mountain-up
```

## 比較記録

[4駅間の主な差](Koya-pass.webp)・[浜寺での同条件記録との対照](Koya-kit.webp)。前者は基準と候補を同じ構図で撮影。後者の左上は前回の浜寺検査時に撮影した素材で、昼晴れ、画角54°、960×564の82%という共通条件で見る。浜寺より粗いものに対岸の樹冠や遠景市街地がある。

[撮影手順](../../tools/koya/views.cjs)は通常入口を開き、保存済みの区間、普通2300系、時刻・天候を復元して開始ボタンを押す。上下とも最初の1区間を選択。停車からの閉扉とキーボード入力で走行し、約120、310、515 mの運転台を記録する。シミュレーションを加速し中間の描画を省略した。続いて路線全体の実シーンで、検査用の固定視点に移す。途中の駅間の定点は手動の全線走破と区別する。

PC幅960は中品質、実走時は等倍、定点は82%、画角54°。スマホはChromiumの縦長表示で低品質、幅393（夜雨の定点は320）、75%、画角70°。ブラウザのDOMは等倍。両方ともソフトウェアWebGLのSwiftShaderを使用。読み込みの待ち時間だけを試験用に延長し、通信素材は既存ゲームのキャッシュで両版を揃えた。実機の描画速度・メモリや継続走行時の発熱は未測定。

別の作業ツリーから基準と候補のViteをそれぞれ4970、4971で起動する。PlaywrightとChromiumを用意し、必要なら `CHROMIUM` にパス、`QA_CACHE` にゲーム素材の既存キャッシュを指定。以下は候補側で実行する。

```sh
export QA_OUT=/tmp/koya-check
for device in pc phone; do
  for dir in normal reverse; do
    node tools/koya/views.cjs 4970 "$device" base "$dir"
    node tools/koya/views.cjs 4971 "$device" final "$dir"
    node scripts/compare-field-views.mjs "$QA_OUT/base-$device-$dir" "$QA_OUT/final-$device-$dir"
  done
done
```

追加の近景は `QA_STATIONS=1` を指定した pc normal、上りの屋外補足は `QA_OUTSIDE=1` を指定した pc reverse で、出力先をそれぞれ別にして撮影。最初の極楽橋の近景は上屋に隠れたので、駅舎外側から軒を見る。基準版でも候補でも見切れる構図は改善の根拠にしない。
