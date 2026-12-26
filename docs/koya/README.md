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
* [読込と配置](../../src/world/field/koya.ts)。孝子の輪石を14面に、南端の樹木骨格・住宅・石積みを斜面と集落、橋に共用。支承は南端生成関数の間隔を変更し、大橋の中心から左右2.2 m、小橋1.05 mの主桁に合わせた。谷側の橋では縦断勾配に桁と支承を追従。高欄は既設の5 m単位。橋上の架線柱は catenaryPoles の実位置からブラケットを床版の縁に差し込み、地表が低い橋端では地中まで基礎を延ばす。坑口の覆いは輪石の厚みを避ける。川の表面には岸際の色と橋直下の環境遮蔽を付けた。
* 近景の枝と幹は浜寺の `grove.py` を使用。対岸は1本4三角形の枝葉、遠景は簡略形状。通常版の高野線用 GLB は圧縮後197,361バイト、軽量版77,688バイト。これに2枚の葉のマスク計51,324バイトと既存の南端用・孝子用 GLB が加わる。軽量版は近景の枝数も減らす。読込失敗時には既存の造形へ戻る。
* 軌道は本線で使用中のバラスト、締結装置、枕木とレール頭部の仕上げを適用。夜は列車位置と向きに基づく既存の照明を使用。樹木の乱数消費数、線形、駅・列車・ダイヤ・カメラの定義には変更なし。

リポジトリ直下で実行する。編集用の原本を再生成する場合は手編集を別ファイルに保管する。

```sh
python3 tools/koya/leaves.py  # Pillow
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
npm run verify:oncoming
```

## 比較記録

以下の初回記録は `1753dc0` と `8bcef68` の比較。樹林などの改訂後は[追試](#樹林と駅周辺の追試)を参照。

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

追加の近景は `QA_STATIONS=1` を指定した pc normal、上りの屋外補足は `QA_OUTSIDE=1` を指定した pc reverse で、出力先をそれぞれ別にして撮影。[駅の近景](Koya-stations.webp)・[上りの屋外昼景](Koya-day.webp)・[上りの屋外夜雨](Koya-night.webp)は架線柱受けを追加する前の補足資料。その後の[柱脚と橋](Koya-poles.webp)と以下の本比較は支持部を追加した版。最初の極楽橋の近景は上屋に隠れたので、駅舎外側から軒を見る。基準版でも候補でも見切れる構図は改善の根拠にしない。

上下別、倍率別の本比較は各画像内の左が基準。通常入口からの運転は両端からの短い走行。その他は実ゲームでの固定検査視点。上りの前方と夜雨に坑内が含まれる。

|条件|運転台|前方|駅間|斜め左|斜め右|夜雨|坑口と踏切|橋と駅|
|---|---|---|---|---|---|---|---|---|
|PC・極楽橋へ|[表示](pc-normal-drive.webp)|[表示](pc-normal-a.webp)|[表示](pc-normal-b.webp)|[表示](pc-normal-l.webp)|[表示](pc-normal-r.webp)|[表示](pc-normal-night.webp)|[表示](pc-normal-portal.webp)|[表示](pc-normal-valley.webp)|
|PC・橋本へ|[表示](pc-reverse-drive.webp)|[表示](pc-reverse-a.webp)|[表示](pc-reverse-b.webp)|[表示](pc-reverse-l.webp)|[表示](pc-reverse-r.webp)|[表示](pc-reverse-night.webp)|[表示](pc-reverse-portal.webp)|[表示](pc-reverse-valley.webp)|
|スマホ幅・極楽橋へ|[表示](phone-normal-drive.webp)|[表示](phone-normal-a.webp)|[表示](phone-normal-b.webp)|[表示](phone-normal-l.webp)|[表示](phone-normal-r.webp)|[表示](phone-normal-night.webp)|[表示](phone-normal-portal.webp)|[表示](phone-normal-valley.webp)|
|スマホ幅・橋本へ|[表示](phone-reverse-drive.webp)|[表示](phone-reverse-a.webp)|[表示](phone-reverse-b.webp)|[表示](phone-reverse-l.webp)|[表示](phone-reverse-r.webp)|[表示](phone-reverse-night.webp)|[表示](phone-reverse-portal.webp)|[表示](phone-reverse-valley.webp)|

### 回帰と留意点

* [検査ログ](checks.json.gz)。build（型検査・放送・Vite）、verify:critical、verify:gokurakubashi、verify:stages、verify:crossing-approach、verify:real-diagram を実行。極楽橋は上下各2・4両で停止ずれを含め敷居72か所、欠落なし、通路接続を確認。停止HUDは14条件と採点境界。実ダイヤ検査は本線の代表ケースであり、高野線のダイヤは変更していない。
* 初回の verify:oncoming は本線・空港線の長時間試験の途中で中止（終了143）。同じバンドルの `--only=mountain,mountain-up` で高野線上下の単線交換、対向列車の停止、発車信号の保持と閉そくを確認。常時実行部分を含め50,644件。複線用の時間帯総当たりはこの指定では0件なのでこの時点では全路線合格に含めなかった。後日の完走結果は[対向列車の再検査](#対向列車の再検査)を参照。
* 既存の `npm run verify:clearance -- --route=mountain --service=local --all` と同じ上り（mountain-up）は、両版とも下り120群、上り128群で不合格。ホーム縁などを含み、時間を除く出力が基準と一致した。このCLIでは非同期GLBを読み込まない。候補の追加部材は通常入口で別に全頂点と既存三角形検査を実行した。LOD表示と関係なくインスタンスの実行列を使用。
* [部材間の照合](../../tools/koya/fit.cjs)は橋脚23基の地中・笠・支承と左右の桁46点、地覆392か所の支点、坑口14面の中心・向き、待合の点字帯・後方柵、踏切3か所の近傍の植栽原点、架線柱受けと橋端基礎が対象。最初の柱脚照合は開発サーバーの別のモジュールを参照し、柱一覧を取得できなかった。実ページがロードした版を参照し、空の一覧はエラーにして再検査した。全ポリゴン同士の厳密な交差判定ではない。
* 細い支柱のエッジ、斜面の境界、遠方の木の形や夜の林の暗さは簡略表現が残る。切土と坑口の外周は重なる箇所がある。近景の処理負荷は増加しており、実機でのフレームレートは別途確認が必要。main未統合、Pages未配信。
<!-- measured -->

## 実行結果

[記録した視点・運転履歴・描画統計・部材の実座標検査](measurements.json.gz)。画面ごとのフレーム計測にはソフトウェア描画、同期の読み出し、時刻変更を含む。実機FPSへの換算はしない。描画回数と三角形は各画面の中央値。

|表示・方向|組数|描画回数|三角形|検査した頂点|架線柱受け|橋端の補助基礎|
|---|---:|---:|---:|---:|---:|---:|
|pc-normal|32|135.5 → 164.0|444,419.5 → 528,686.5|9039414|38|15|
|pc-reverse|32|153.5 → 181.5|684,208.5 → 796,060.5|8945342|40|11|
|phone-normal|30|90.5 → 106.0|339,485.5 → 392,148.0|4614070|38|15|
|phone-reverse|30|102.5 → 112.0|448,303.0 → 464,898.0|4574814|40|11|

## 樹林と駅周辺の追試

### 根拠と制作

* 九度山は上表の地理院写真で、川と山に挟まれた平地に低層の住宅と農地が混在することを確認。周辺のすべての建物の階数は特定できない。既存の市街地指定に従うと駅前に4〜9階の集合住宅が連続し、その奥にも独立のビル配置が重なる。駅周辺の集合住宅用地に南端の浜寺系住宅 Home0〜2 を割り当て、奥の商業ビル生成も橋本起点の1,900〜2,900 mに限って抑えた。住宅の座標は既存区画、屋根の最大幅と奥行きは既存のキットに従う。色や棟数は推定。駅前の交差点・線路・商店と橋本側の市街地は維持。
* 極楽橋は[日本建築写真家協会の撮影例](https://japs.jp/aniv25/7177/)で、渡り廊下の黒褐色の細い木組み、明るい腰壁、瓦の軒と周囲の樹林を照合。撮影日は不明。ケーブル乗り場の妻面を正面から写した資料ではない。既設の壁面を残し、両妻に2段の木製建具と引き込んだガラス、下見板の縦桟、出のある庇と垂木、軒の破風、縦樋、基壇を追加した。位置と高さ・面数は既設建屋に合わせた推定。駅名・入口・ケーブル軌道側の壁、極楽橋の勾配と乗降・歩行判定は変更していない。
* 樹林は南端でも使った浜寺の [grove.py](../../tools/hamadera/grove.py) の幹・根・10本の側枝を再利用。中距離は4三角形、近景は幹と枝に加えて通常版16〜18三角形、軽量版6〜8三角形の葉を表示する。独立した[葉の生成](../../tools/koya/leaves.py)で枝に沿って針や葉を重ね、透過マスク付きの WebP を出力。写真からの切り抜きは使用していない。Blender のUVで葉を割り当て、Three.js ではアルファテストで前後の重なりを処理。葉の方向から受ける明るさを緩和し、樹冠の下側は暗くする。葉を置いた面を壁として遮蔽計算しない。マスクはゲーム側で割り当てるため、Blender のソリッド表示では面が見える。
* 低木は高さ、密度、線路に対する前後左右のずれを変え、地表高を根ごとに取得。切土の網、急斜面、橋、舗装、ヤード、踏切も避ける。曲線で樹冠に余裕がない地点は幅を制限。坑口付近に追加されていた別系統の雑木も浜寺系と揃えた。遠景の急曲線と外縁では単純な形状が残る。

### 比較手順

通常入口と既存の撮影手順を使い、前回候補 `8bcef68` からの差を見る。変更前の通常撮影記録のうち、同じカメラ位置と画角、天候・時刻、描画サイズの結果を再使用。通常運転の発車から515 mまでのキー操作と運転状態の履歴は別に比較。定点はカメラを線路に固定するため、先に撮った地点の順序で列車の停止・移動状態に微差が出る。機器性能の計測は Chromium のソフトウェア WebGL に限る。

```sh
QA_CANOPY=1 node tools/koya/views.cjs 4971 pc woods normal
QA_CANOPY=1 node tools/koya/views.cjs 4971 pc woods reverse
QA_CANOPY=1 node tools/koya/views.cjs 4971 phone woods normal
QA_CANOPY=1 node tools/koya/views.cjs 4971 phone woods reverse
QA_PROFILE=1 node tools/koya/views.cjs 4971 phone timing normal
```

### 追試の結果

地域枝の制作コミットは `c5194fe`。左が前回候補、右が今回の実ゲーム画面。スマホは昼393、夜雨320 CSS pxでいずれも75%描画。ケーブルの妻面を縦画面の中央に収めた補足写真は今回のみ。

|方向|樹林・坑口|駅と夜雨|スマホ幅|スマホ補足|
|---|---|---|---|---|
|極楽橋へ|[PC](Koya-pc-normal-valley.webp)|[PC](Koya-pc-normal-village.webp)|[比較](Koya-phone-normal-woods.webp)|[九度山](Koya-phone-normal-kudo.webp)|
|橋本へ|[PC](Koya-pc-reverse-valley.webp)|[PC](Koya-pc-reverse-village.webp)|[比較](Koya-phone-reverse-woods.webp)|[極楽橋](Koya-phone-reverse-eave2.webp)|

[撮影・走行ログと実配置検査](canopy.json.gz)。画面ごとの描画回数と三角形は運転中3枚と定点16枚、計19枚の中央値。補足のホームと妻面を除く。「完全一致」は視点、画角、サイズ、時刻帯、天候に加え、自車の位置、走行状態、扉まで同じもの。画像の画素が同一という意味ではない。

|画面|視点と環境|完全一致|描画回数|三角形|検査頂点|低層住宅|幹と枝の行列|
|---|---:|---:|---:|---:|---:|---:|---:|
|pc-normal|19|17|201 → 204|549,878 → 375,412|1,751,282|91|1738|
|pc-reverse|19|19|184 → 195|800,175 → 404,831|1,802,904|119|1723|
|phone-normal|19|17|107 → 111|404,393 → 287,097|1,360,706|91|1738|
|phone-reverse|19|19|139 → 146|476,110 → 360,089|1,384,128|119|1723|

通常のキー操作で両端から走らせた515 mの履歴は4条件とも前回と一致。列車が進んだ全時刻を録画した結果ではない。全路線の連続走行も意味しない。建築限界は検査対象の実配置頂点とサンプルの両方で新規の検出なし。分岐・線形・制限速度・ダイヤ・開扉側は変更していない。建屋の左右は建具の張り出しを含む外接域と隣棟の庇まで20 cm以上確保。ポリゴン同士すべての交差は未検査。

通常版・軽量版のGLB、南端、孝子の静的検査、ビルドと放送、verify:critical、verify:gokurakubashi、verify:crossing-approach を実行。極楽橋の2両・4両、上下各3停止位置の72扉は上下差約3.00 cm、横約18.35 cm。踏切は接近から停車中まで8時点。

#### 描画時間の切り分け

同じ仮想端末で旧→新を順番に実行。393 CSS px、75%描画。各地点の初回を除外し、同じカメラを動かさず5回ずつ描画、1画素の読み戻しで完了を待った。ソフトウェアWebGLの処理時間で、実機FPSには換算できない。実行環境の負荷やキャッシュの影響も残る。

|橋本起点の距離|前回 ms|今回 ms|描画回数 前→後|三角形 前→後|
|---|---:|---:|---:|---:|
|2315 m|813.6|717.4|193 → 196|466,842 → 387,279|
|5105 m|786.0|840.3|106 → 111|379,483 → 277,158|
|6940 m|611.3|905.6|58 → 62|250,539 → 181,949|
|7530 m|900.5|970.4|105 → 108|400,718 → 287,097|

[描画ごとの生値](canopy-timing.json)。カメラを同時に動かす走行中の応答や実機の発熱は未確認。

測定時は同じ2コアの環境で運行の全路線検査が並行。三角形数は4地点とも減ったが、描画回数は増え、4地点中3地点では描画時間が長くなった。特に紀伊神谷から極楽橋へ向かう6,940 m地点では約48%増加。葉が重なった領域での画素処理と追加の描画呼び出しが要因の候補。GPU実機での寄与率は未確認。

### 桜ヶ丘の配信後の統合

`4cf9be9` を高野線の地域ブランチへ取り込んだ。共通箇所は駅間表と設計資料、world の index、scenery、structures、town-jp。桜ヶ丘の住宅、道路橋、鋼橋の処理を残し、既に配信した44行と画像・GLB・Blenderファイル等288点が同一であることを照合した。

```sh
bash tools/koya/coverage.sh
bash tools/south/release-test.sh
python3 tools/sakura/verify.py
node tools/sakura/play.cjs 4971 out/merged low
QA_CANOPY=1 node tools/koya/views.cjs 4971 phone integrated normal
```

登録経路から全組合せを作り直し、進捗表で重複・欠落と各駅間の対象コース数を確認した。駅間は48、延べ357件。本線・空港線43、高野線4、架空1。全48駅間を今回あらためて走破した件数ではない。

[統合時の確認記録](merged-regression.json)。`8c70971` のビルド、極楽橋、車両・乗降・停車HUD、ステージ、実ダイヤ、踏切接近、景観、道路、桜ヶ丘の道路厳格検査は正常終了。高野線は統合前後で極楽橋方面のスマホ幅20画面のPNG・描画回数・三角形数と運転履歴が一致した。高野線は駅間を追加せず、桜ヶ丘は通常の区間選択に加えていない。

架空の桜ヶ丘は既存の開発入口で低品質・夜雨を選び、運転台まで進んでみなと川の結果画面に到達。対象部材は1,787,606頂点で直接の車両限界検出0、道路予約152件への干渉0。別の全景建築限界検査は `pilot-platform-trim` 34件、`Mesh` 34件、`body` 34件、`env-sky` 4件の計106件。前回の[検査記録](../sakura/spring/verification.txt)と同数で、106件すべての座標一致までを判定したものではない。

### 対向列車の再検査

前回の中断後、`8bcef68` の時点で `npm run verify:oncoming` を絞り込みなしで最初から実行。41分43.838秒で正常終了した。複線28方向×朝昼夕夜の112ケースを0.1秒刻みで検査し、常時検査を含め185,282,373件が成功。昼の湊停車普通に続く急行は2,303フレーム。高野線の単線交換はこの112ケースとは別に検査される。

全路線検査中に桜ヶ丘を統合したため、`8c70971` で検査用バンドルを別名で再生成し、差分を照合した。検査スクリプト・運行・対向列車・線形データの変更はない。バンドルは同一ではなく、桜ヶ丘専用の景観地形分岐、描画モジュールの初期化、識別子名の差がある。複線の対象にも高野線の単線検査にも桜ヶ丘は含まれない。統合後は高野線上下に絞り、単線交換を含む50,644件が成功。この再検査で複線112ケースを再度実行したわけではない。
