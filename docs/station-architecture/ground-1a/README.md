# 忠岡・和泉大宮・孝子の駅舎とホーム

同じ相対式ホームでも、忠岡は道路に面する長い東駅舎と短い西駅舎、和泉大宮は片側だけが2階建て、孝子は駅舎が片側だけで構内踏切を渡る。下の3組は左が入口、右がホーム。いずれもゲーム内の通常画質で撮影した。

![上から忠岡の東改札と曲げた方杖、和泉大宮の西駅舎と長椅子、孝子の外段と構内踏切](images/stations.webp)

対象は地上駅1Aの3駅。比較元は `integration/station-architecture-pilot` の `f55e4ed3654624ef9c5a930ad6944f9fc7645b7a`。作業枝は `scenery/ground-stations-1a`。これは独立検収用の候補。ほかの駅の個別化、運行座標・線形・停車目標・ホーム高さ・扉側の変更、公開は含まない。

* [現地資料と配置](survey.md)には公式構内図、両方向の写真、航空写真の座標と読み方、モデルに残る差を記載した。
* [比較と検査結果](qa.md)には同じ視点での比較、メニューでの試走、支持・接地と車体・旅客の通過検査、回帰の範囲を記載した。
* [設計・意匠の判断](decisions.md)には試した案、採用理由、見送りと推定を記載した。

## 3駅の見方

### 忠岡

和歌山市方に2つの改札がある。1番の東口は横長の建物の途中に開き、2番の西口は茶色い風よけの横に開く。左から風よけ、券売機、窓口、改札、縦の「なんばのりば」の順。東口から入ると右手がホーム、外へ出るときは反対面の出口案内をたどる。両面に段と折れない斜路を別に設けた。2番の壁際には特産品展示、各面には引き戸の待合室がある。線路沿いでは柱の先が左右に曲がって屋根を受ける。

![忠岡の両改札、斜路、特産品の展示](images/tadaoka.webp)

### 和泉大宮

1番は片側だけ深い庇の下を進み、段を通らずホームに上がる。2番には小アーチが4つ並ぶ青いタクシーのりばの案内板、駅前と改札内の2か所の段、別に通れる傾斜路を設けた。白い方杖と黒い柱脚が連なり、掲示板の下に明るい長椅子が続く。改札とホームの高低差は岸和田市の資料を参照した。街路までの残りの高さは既存のゲーム地形に合わせた。

![和泉大宮の東口と西口、内側の段、上屋下の設備](images/izumiomiya.webp)

### 孝子

なんば方の2番側にだけ改札がある。駅前から薄青い手すりの外段を上がると、改札を通ってそのまま2番に出る。1番へは先端柵の切れ目から段を下り、既存の構内踏切を渡って反対側の段を上がる。外段から見ると左端に橙色の乗車駅証明書発行機がある。構内踏切の両端には柵を回し、トイレは低い側に置いた。2番の片流れに対し、1番には木の待合所が一つある。駅より北の公道踏切と構内踏切は別々に残した。

![孝子の外段・改札内、構内踏切、待合所](images/kyoshi.webp)

## 原本と実行時の分担

[制作フォルダー](../../../tools/stations/ground/)の `tadaoka.py`、`izumiomiya.py`、`kyoshi.py` が各駅の形、`common.py` と [先行駅の部品](../../../tools/stations/parts.py)が部材、[浜寺の生成工程](../../../tools/hamadera/build.py)が表面材、UV、陰影の焼き込みと書き出しを担う。原本は [泉州2駅](../../../tools/stations/station-senshu.blend) と [孝子](../../../tools/stations/station-kyoshi.blend)。Blenderで上から見たとき、原点を忠岡と孝子に置き、和泉大宮だけ X 方向に52 m離している。Blenderの Y 軸は −Q、Z 軸は高さ。右端の細い断片は架線柱の位置で長さを変える屋根の帯材。

`src/world/field/ground-stations.json` には駅ごとの部材、ホーム上の占有範囲、案内表示、椅子や自販機、照明、駅前の舗装範囲を出力する。[ゲーム側](../../../src/world/field/ground-stations.ts)で既存の床に合わせ、進行方向に応じて向きを変え、帯材を架線柱の前後で分ける。駅名標の隣駅は走行経路から取る。固定の乗客は設備と重なるときだけ同じホームの長手方向に寄せる。乗降や歩行の処理には実際の障害物を渡す。3駅の読込成功時だけ [夜間照明](../../../src/env/night-lights.ts) の光源を灯具位置に合わせ、同じ場所に既定の蛍光管を重ねない。対象のデータが取れなければ、従来の駅と照明が残る。

[現在の走行経路](../../../src/route/routes/mainline-long.ts)は泉佐野を境に分かれており、忠岡・和泉大宮と孝子が同じ経路に現れる組合せはない。そのため選んだ画質のGLBを、泉州2駅用または孝子用のどちらか1ファイルだけ読み込む。今後3駅をまたぐ通し運転を加える場合、[読込処理](../../../src/world/field/ground-stations.ts)でも経路内の2ファイルを扱えるようにする必要がある。

### 再生成と読込確認

リポジトリのルートで実行する。使用した環境は Blender 4.3.2、Node.js 24.22.3、Python 3.12.14、Python版Playwright 1.62.0、Chromium 156、ImageMagick 7.1.1-43、Linux。依存ライブラリはロックファイルに合わせる。再生成はこの枝の原本2件、配信用GLB4件、配置と接点のJSON2件を上書きする。独立検収時は再生成を省いてコミットにあるものを読める。手で調整した原本は再生成前に保存しておく。

```sh
npm ci --ignore-scripts --no-audit --no-fund

# 再生成する場合だけ実行する
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/stations/ground/build.py

# ビルドしてから、原本と配信データを読み取る
npm run build
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/stations/ground/source_check.py
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/stations/ground/connectivity.py
python3 -B tools/stations/ground/check_assets.py
node tools/stations/inventory.mjs
```

通常版は共通躯体 `Shell_` と細部 `Detail_`、軽量版は同じ躯体。両版の位置、三角形のインデックス、法線、UV、焼いた色の一致を調べる。原本を開く検査は埋め込みスクリプトを無効にし、外部リンクの有無、テクスチャの内蔵と部材別の三角形数を照合する。さらに全三角形の各頂点を原本の順にたどり、軸を変換した座標が配信データと一致すること、UV、法線、頂点色がそれぞれの許容差内であることを確認する。

### 走行シーンの検査

次のコマンドで3駅のある経路だけをまとめて確認できる。`OUT` はリポジトリ外の検査先。経路の指定を省いた `ground/check.mjs` は3駅を含む経路を自動で選ぶ。短時間の再確認には下の主要4経路を指定する。既存パイロットの2駅は専用の検査を使う。

```sh
OUT=../ground-1a-check
mkdir -p "$OUT/run"
node tools/stations/ground/sightlines.mjs >"$OUT/run/sight.log"
node tools/stations/ground/ends.mjs >"$OUT/run/ends.json"
python3 -B tools/stations/ground/evidence.py "$OUT" --only sightlines ends
PRIMARY="namba-izumisano izumisano-namba izumisano-wakayamako izumisano-wakayamako-up"
ALL="$PRIMARY kishiwada kishiwada-up nankai-through nankai-through-up misaki-wakayamako misaki-wakayamako-up namba-kishiwada-up kishiwada-namba sakai-izumisano-up izumisano-sakai airport-namba airport-namba-up"
node tools/stations/ground/check.mjs $ALL >"$OUT/run/ground-check.log" 2>&1
node tools/stations/sites.mjs --ground-1a $ALL >"$OUT/run/sites-mid.log" 2>&1
LITE=1 node tools/stations/sites.mjs --ground-1a $ALL >"$OUT/run/sites-low.log" 2>&1
node tools/stations/check.mjs namba-izumisano izumisano-namba >"$OUT/run/pilot-regression.log" 2>&1
python3 -B tools/stations/ground/evidence.py "$OUT" --only geometry
```

`ground/check.mjs` の末尾では、北と南で意図的に読込失敗を起こす。警告の後に `failedAssetFallback` が真になり、実行が成功したことを確認する。[敷地検査](../../../tools/stations/ground/sites.ts)は駅前、上下の改札内、上階、通路などを空間ごとに分けて沿線側の実メッシュを照合する。敷地検査だけを引数なしで試すと、岸和田・みさき公園を含む短区間の上下4経路になる。

### 上屋と歩行図の再生成

Node.js 24 で [歩行図の生成](../../../tools/stations/ground/access-map.mjs) を実行する。軽量版から躯体の断面を取り、[経路を測るコード](../../../tools/stations/ground/access.ts) と同じ位置に重ねる。ホームと軌道は模式図。軌道方向を左がなんば、右が和歌山市に固定している。別に、[上屋の範囲と柱の位置](../../../tools/stations/ground/rooflines.mjs)を通常・軽量の両方から取り、同じ値であることと歩行用の柱の登録位置を照合する。[斜路と踊り場の断面](../../../tools/stations/ground/ramp-floors.mjs)は、両画質で指定幅の床全体に隙間がないことも検査する。保存した計5枚と比べる場合は同じファイル名で `cmp` を使う。

```sh
node tools/stations/ground/rooflines.mjs "$OUT/plans" > "$OUT/run/rooflines.json"
cmp "$OUT/plans/rooflines.svg" docs/station-architecture/ground-1a/images/rooflines.svg
node tools/stations/ground/ramp-floors.mjs "$OUT/plans" > "$OUT/run/ramp-floors.json"
cmp "$OUT/plans/ramp-floors.svg" docs/station-architecture/ground-1a/images/ramp-floors.svg
python3 -B tools/stations/ground/evidence.py "$OUT" --only profiles
node tools/stations/ground/access-map.mjs "$OUT/plans"
for site in tadaoka izumiomiya kyoshi
do
  cmp "$OUT/plans/$site-walk.svg" "docs/station-architecture/ground-1a/images/$site-walk.svg"
done
```

### ゲーム内比較と通常運転

基準版と候補を別の作業コピーに用意する。各コピーで依存関係を揃え、基準版で `npm run dev -- --host 127.0.0.1 --port 4317 --strictPort`、候補で同じコマンドのポートだけを4318に変えて起動する。以下は候補のルートで実行する。既定ブラウザーは `/usr/bin/chromium`。文字の描画や画像の圧縮は環境で変わるため、比較の両側で同じブラウザー、フォント、言語、描画方式を使う。比較対象の画角とサイズは [カメラ定義](../../../tools/stations/ground/views_1a.py) で指定する。

```sh
TOOLS=tools/stations/ground
capture_station_views() {
  folder=$1
  shift
  python3 -B "$TOOLS/views_1a.py" "$OUT/$folder" "$@"
}

# 昼、通常画質を比較する。初稿以後の追加画角は候補の最後に撮る
capture_station_views base --port 4317 --base
capture_station_views final

# 改札内の誘導帯と、駅前の斜めの案内板を追加で撮影
capture_station_views platform --views ky-panel ky-strip ky-eaves
capture_station_views taxi --views io-anchors io-oblique io-gaps io-taxi
capture_station_views taxi-back --views io-stand io-queue

# 写真に写る窓や出入口などを視点決めから除いた3画角
capture_station_views anchors --views ta-anchors io-anchors ky-anchors
capture_station_views base-anchors --port 4317 --base --views ta-anchors io-anchors ky-anchors

# 軽量版、反対側の経路、夜の雨
CONTROL="s-west t-front s-approach t-approach h-approach n-approach n-city h-suwa"
NEAR="ta-one ta-two ta-out ta-roof ta-ramp ta-end ta-approach io-one io-face io-bay io-ramp io-steps io-turn io-end io-approach ky-front ky-pair ky-hut ky-crossing ky-platform ky-approach"
SHORT="ta-two ta-ramp ta-approach io-face io-one io-approach ky-front ky-platform ky-crossing ky-approach"
WET="ta-hall ta-roof io-line io-bay ky-front ky-crossing"
capture_station_views low --quality low --scale .75 --views $NEAR $CONTROL
capture_station_views base-low --port 4317 --base --quality low --scale .75 --views $NEAR $CONTROL
capture_station_views lite-up --quality low --scale .75 --up --views $NEAR io-leave io-ahead
capture_station_views up --up --views $SHORT
capture_station_views rain --hour night --weather rain --views $WET
capture_station_views rain-up --hour night --weather rain --quality low --up --scale .75 --views $WET
capture_station_views night --hour night --weather rain --census --views $CONTROL
capture_station_views base-night --base --port 4317 --hour night --weather rain --census --views $CONTROL

# 通常の降雨を残し、別の比較で雨粒の初期配置と乱数属性だけを同じにする
# 転記前の候補の配列は fixed-night/original.json に保存する
capture_station_views base-fixed-night --base --port 4317 --hour night --weather rain --rain-particles "$OUT/run/particles.json" --views $CONTROL
capture_station_views fixed-night --hour night --weather rain --rain-particles "$OUT/run/particles.json" --views $CONTROL

# 別の開発画面で、雨粒を生成する前に呼ばれた乱数の回数を工程別に測る
python3 -B "$TOOLS/rain_trace.py" "$OUT/run/rain-trace.json"

# 3駅用ファイルだけHTTP 404にしたとき、基準と比較する
RESTORE="ta-one ta-approach io-two io-approach ky-front ky-approach"
capture_station_views fallback --fallback --views $RESTORE
capture_station_views fallback-up --fallback --up --quality low --scale .75 --views $RESTORE
capture_station_views base-fallback --base --port 4317 --views $RESTORE
capture_station_views base-fallback-up --base --port 4317 --up --quality low --scale .75 --views $RESTORE

# 他の描画試験を止め、各視点20回の同期描画を計測する
run_station_timing() {
  series=$1
  shift
  capture_station_views "$series" --size 960x600 --samples 20 "$@" --views ta-approach io-approach ky-approach
}
run_station_timing perf-base --port 4317 --base
run_station_timing perf
run_station_timing perf-low --scale .75 --quality low
run_station_timing perf-base-low --port 4317 --base --scale .75 --quality low

# 通常メニューからの運転は定点画像と分ける
python3 -B "$TOOLS/drive.py" "$OUT/base-menu" --port 4317 --base --cases pc-down pc-up lite-down lite-up
python3 -B "$TOOLS/drive.py" "$OUT/operation"
python3 -B "$TOOLS/drive.py" "$OUT/wet-menu" --cases wet-up wet-down
python3 -B "$TOOLS/drive.py" "$OUT/fallback-menu" --fallback --cases pc-down lite-up

# 昼晴れと夜雨の両方向・両画質について、実際の停止位置と開扉時間で乗車を再計算する
node "$TOOLS/check.mjs" --arrivals \
  "$OUT"/operation/pc-*/*/checks.json "$OUT"/operation/lite-*/*/checks.json \
  "$OUT"/operation/wide-*/*/checks.json "$OUT"/wet-menu/wet-*/*/checks.json >"$OUT/run/arrivals.log" 2>&1

# 補足の12停車。4両すべての扉と、ゲームが実際に選んだ乗車経路を記録
python3 -B "$TOOLS/drive.py" "$OUT/boarding" --boarding --cases pc-down pc-up lite-down lite-up
node "$TOOLS/check.mjs" --arrivals "$OUT"/boarding/*/*/checks.json > "$OUT/run/live.log" 2>&1
python3 -B "$TOOLS/evidence.py" "$OUT" --only live

# npm run build で作った dist をループバックだけで配信する
python3 -B "$TOOLS/release.py" "$OUT/release"
python3 -B "$TOOLS/evidence.py" "$OUT" >"$OUT/run/summary.json"
```

`views_1a.py` の固定カメラは建物確認専用。基準との行列比較では同じ画素数と同じカメラを使う。`--views` で画角を限定できる。描画時間の比較では `--samples 20` を付ける。この場合だけ画角ごとにページを開き直し、描画と1画素の読出しを20回測る。初回に忠岡と和泉大宮を続けて測ったときは、和泉大宮の描画中に雲の生成が進み、基準と候補で条件がそろわなかった。[計測値の集計](../../../tools/stations/ground/evidence.py)では駅ごとに両版の画角・空の状態・描画フレーム数を照合し、同じ経路の忠岡と和泉大宮で終了フレームが同じことも確かめる。

比較集計には ImageMagick 7 を使う。制作中の初稿がある場合だけ `$OUT/draft` に置く。機器・矢印の変更前は `$OUT/revision`、孝子の灯具調整前は `$OUT/relamp`、忠岡の西口調整前は `$OUT/west`、孝子の改札内と誘導帯の調整前は `$OUT/platform-early`、同駅の青い小箱の位置調整前は `$OUT/shutter`。和泉大宮の案内板を回す前は `$OUT/taxi-early`、駅舎側の文字を加える前は `$OUT/taxi-reverse`。孝子の構内踏切の継ぎ目を修正する前の3画角が `$OUT/landing-before`。いずれも過去の画像で再検査時には不要。保存版では手直し前と同じフレーム番号にそろえるため、`taxi-back` の画像と `views.json` の2項目も別セッションで撮ったうえで `taxi` にまとめた。

[通常運転](../../../tools/stations/ground/drive.py)は `/` から「南海本線」の普通車を選び、駅の前後を発着地にする。片区間だけなら `--sections north` または `--sections south`、画面条件は `--cases pc-down` などで選べる。スクリーンショットと `checks.json` を区間ごとに保存する。全件集計は10画面条件、基準との運行照合はそのうちPCの通常・軽量、上下の4条件。画面の大きさを変えたソフトウェア描画で、物理スマートフォンの結果は含まない。

`--boarding` は昼晴れでの追加検査。既存のノッチ操作に加え、目標の手前32 mから速度と残り距離でブレーキを調整する。プレイヤーの列車の位置や停車目標を直接書き換えない。[ホーム側の撮影](../../../tools/stations/ground/boarding-view.js)で、全開時に外板のUVから扉ごとの敷居を取得し、実際の乗車経路を駅の座標に戻して保存する。撮影には車外カメラの複製を使う。走行・ゲーム画面の照合には通常メニューの基本条件を使う。

[配信確認](../../../tools/stations/ground/release.py)は本番ビルドを一時的に手元のHTTPサーバーで開く。通常画質で下り、軽量で上りを選び、各駅を始発駅としたとき、圧縮されたままのファイルが届き、画面を表示できることを調べる。走行中の一連のイベントを記録する開発版の試走とは分けている。実際の公開先やネットワークの速度は検査しない。

[夜雨の追跡](../../../tools/stations/ground/rain_trace.py)は基準版と候補の開発用ページを1回ずつ別に開く。両方とも同じ検査用の種を使う。手元のViteが返すプロジェクトの4ファイルに対し、ブラウザーに渡す際だけ工程ごとのカウンター読取りを挿入する。雨粒の初期値が通常の比較時に保存した配列とそれぞれ一致すること、両版の使用回数の差が配列間のずれに一致することを `evidence.py --only frames` で照合する。元のソースと配信ファイルは編集しない。

[記録した停止位置での検査](../../../tools/stations/ground/arrivals.ts)は上記の `checks.json` にある停車誤差、開扉イベントから戸閉め開始までの秒数と、応答に含まれたGLBのSHA-256を使う。位置と時刻はいずれも小数点以下3桁の記録値。ゲームの乗車処理が算出した折れ線の各区間に、進行方向と直角に幅68 cmの箱を置く。停止客は同じ幅の正方形、扉の敷居は幅144 cmの正方形。底を足元から8 cm、上端を1.8 mに置き、3駅とホーム設備の三角形との交差を検査する。ホーム付近の既存の距離標や速度標は運転台の表示範囲外でも、板と支柱を対象に含める。追加検査だけを再集計するときは `python3 -B "$TOOLS/evidence.py" "$OUT" --only arrivals` を使う。

乗車の最後の一歩は、[車体側面の扉](../../../src/world/trains/c8300-sheets.ts)の開口の四隅を外板上に投影して測る。扉はテクスチャに描かれている。左右の引き残し各75 mmと上端80 mmの帯を除き、進行方向の前後にも34 cm張り出す同じ歩行範囲が扉内に収まるかを調べる。記録した経路は最後の点が敷居を約10 cm越える。乗車の向き、開口ごとの一致、左右と上の余裕、戸閉めまでの時間を合わせて確認する。個々の乗客の手足や荷物まで含めた立体の干渉、実駅の乗降条件は判定しない。

### 正面写真との比較をやり直す

写真は [各駅の出典](survey.md) で確認する。スクリプトは現地の画像を取得しない。写真上で読んだ点、対応するゲーム内の点だけを使う。下のコマンドは前節の `final` に収録した通常画質の77画角から、`ta-window ta-trace ta-refit io-face io-trace ky-street-close ky-trace` を選ぶ。さらに `anchors` があれば、3駅それぞれで測りたい部分を視点の推定から除外して照合する。

```sh
node "$TOOLS/facades.mjs" "$OUT"
python3 -B "$TOOLS/photo_poses.py" "$OUT" >"$OUT/elevations/poses.json"
python3 -B "$TOOLS/overlay.py" "$OUT"
```

`elevations/frames.html` に配信モデルの角を示す。点の座標は `elevations/measurements.json`、写真上で読んだ座標とゲームで投影した座標は `elevations/poses.json`。点の選択、モデル寸法、視点は推定を含む。引数を省くと、`facades.mjs` はGLBから角を探すところまで、`photo_poses.py` は現地写真から視点を推定するところまでを実行できる。`overlay.py` には `anchors` の3画角が必要。出力する `elevations/*-points.svg` には、ゲーム画面上に写真の読取り位置を丸印、ゲームの対応点を四角で示す。

### 既存の短区間検査との照合

[集計表](checks.json) と検査資料内の `proof/run` には、同じ短区間に対する旧版・候補のログを保存した。既存の道路と建築限界の検査は両版とも終了コード1。原因は [既存区間の検出内容](qa.md#既存区間の検出内容) に分けた。保存してあるログで `python3 -B "$TOOLS/evidence.py" "$OUT" --only corridor` を使うと、行ごとの差を検証できる。新たに原本の比較が必要な場合だけ、次を実施する。全線を再走査する必要はない。

```sh
# 基準版と候補を用意し、依存関係の準備と npm run build を両方で済ませる
BASE=../baseline
CANDIDATE="$PWD"
REPORT="$(cd "$OUT/run" && pwd)"
BASE="$(cd "$BASE" && pwd)"
python3 -B "$TOOLS/check_assets.py" --baseline-dist "$BASE/dist" >"$REPORT/asset-build-diff.log"

# 結果を別の検査先に保存する。失敗を含めて終了コードを残す
SCOPE="kishiwada kishiwada-up misaki-wakayamako misaki-wakayamako-up"
: >"$REPORT/corridor-status.txt"
record_station_check() {
  testname=$1
  shift
  result=0
  "$@" >"$REPORT/$testname.log" 2>&1 || result=$?
  echo "$testname $result" >>"$REPORT/corridor-status.txt"
}
for copy in baseline densha
do
  if test "$copy" = baseline
  then cd "$BASE"
  else cd "$CANDIDATE"
  fi
  record_station_check "$copy-seating" npm run verify:seating -- $SCOPE
  record_station_check "$copy-road" npm run verify:road-scene -- --strict $SCOPE
  for route in $SCOPE
  do
    record_station_check "$copy-$route-clearance" npm run verify:clearance -- --route="$route" --service=local --all
  done
done

# 一覧表示で省かれる道路点も比較し、駅前の舗装範囲がある場合を追加する
cd "$BASE"
node tools/stations/check.mjs namba-izumisano izumisano-namba >"$REPORT/pilot-base.log" 2>&1
node "$CANDIDATE/$TOOLS/roads.mjs" misaki-wakayamako misaki-wakayamako-up >"$REPORT/roads-base.log"
cd "$CANDIDATE"
node "$TOOLS/roads.mjs" misaki-wakayamako misaki-wakayamako-up >"$REPORT/roads-1a.log"
node "$TOOLS/roads.mjs" --ground-1a >"$REPORT/roads-courts.log"
python3 -B "$TOOLS/evidence.py" "$OUT" --only corridor pilot
```

集計では終了コードや件数だけで合否を決めない。道路はすべての検出座標と対象物、建築限界は所要時間を除く全検出行、座席は対象外の各駅の個数も照合する。上のシェル手順は `f55e4ed` からの比較用。将来、基準自体の検出が解消されたときは、`corridor` の検査条件も見直す。
