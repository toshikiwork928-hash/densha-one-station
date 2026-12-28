# 追試の手順

通常の入口はゲームのトップで「南海本線」を選び、普通列車の範囲を設定して乗務開始する。下りは新今宮から住ノ江、上りはその逆。画質と時間帯を確認し、戸閉から力行へ移り、運転台、前方斜め、編成全景で車窓を見る。新今宮の境界はなんばから七道まで通して確認する。添付の条件は朝の普通和歌山市行き6821列車、天下茶屋から春木、粉浜手前410 m。[比較集](compare.html)の最初の画面と比べる。

以下は再現用のBashの例。実装側での確認結果は[検査結果](results.md)に分けた。作業コピーは候補のルートと基準の `../base`。基準はコミット `24b3bbe96736f3f4a42e4f64bdc335e20487fcc9` のままにする。両方にプロジェクトの依存パッケージを用意する。検査で使うポートと作業用ディレクトリは変更可。再生成だけなら[別の場所で再生成する](README.md#別の場所で再生成する)を参照。

```bash
export QA_OUT=/tmp/osaka-qa
export QA_CACHE=/path/to/cached-cc0
export PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1
mkdir -p "$QA_OUT/reports"
os=tools/osaka-south
ref=$(cd ../base && pwd)
ids=(namba namba-up namba-izumisano izumisano-namba namba-kishiwada-up kishiwada-namba airport-namba airport-namba-up)
git -C "$ref" rev-parse HEAD
npm run typecheck
npm run build
(cd "$ref" && npm run build)
node tools/namba/operations.mjs "$ref"
```

## 固定候補と同じ範囲で比較する

ゲーム本体は `3b136ac007a1708b5af389f71619d03b338905ea`。下記の全件用のコマンドには、実装担当が最後まで実行していない追加試験も含む。固定候補の画像と同じ範囲に絞るには次の手順を使う。

1. [実際の配置と構造物](#実際の配置と構造物)のうち、末尾の建築限界の3コマンドにはそれぞれ `--routes namba namba-up` を付ける。他の実配置の検査は8経路と両品質のまま。個別の検査に使う経路は各コマンドを参照。
2. [配置の照合](#配置の照合)を済ませ、[列車と連続走行](#列車と連続走行)の冒頭で選択経路の照合と2つの `*-camera.json` を用意する。同節の説明に従って基準と候補を別ポートで開く。
3. 全件の撮影コマンドの代わりに以下を実行する。上下の普通列車となんばからの通し運転、添付の列車、線路正面と側面の検査用カメラ、浜寺の対照を含む。手元での再実行は変更前と候補を比較する。制作時の試作画像を含む版は [比較集](compare.html) に保存済み。

```bash
focus=(photo-photo photo-photomid photo-photocab photo-photocabmid pc-downentry pc-up
  phone-downentry phone-upentry pc-downseam trace-downlensfixed trace-downfixed)
pair=("${focus[@]}" pc-hamaderaforward pc-hamaderareturn)
python3 "$os/exercise.py" 5770 base "${pair[@]}"
python3 "$os/exercise.py" 5775 final "${pair[@]}"
python3 "$os/compare.py" "$QA_OUT" final "${focus[@]}" --check-loads --save "$QA_OUT/reports/frames.csv"
python3 "$os/observations.py" "$QA_OUT" "${pair[@]}" --out "$QA_OUT/reports" \
  --selections "$QA_OUT/base-camera.json" "$QA_OUT/final-camera.json"
python3 "$os/register.py" "$QA_OUT/calibration.json" "$QA_OUT"/{base,final}/trace-downlensfixed \
  --output "$QA_OUT/reports/rails.csv"
python3 "$os/bed-results.py" "$QA_OUT" "$QA_OUT/base-bed" "$QA_OUT/final-bed" "$QA_OUT/reports"
python3 "$os/exposure.py" "$QA_OUT" --port 5775 --cases photo-photo photo-photomid photo-photocab \
  --out "$QA_OUT/reports/exposure.csv"
python3 "$os/gallery.py" "$QA_OUT" "$QA_OUT/review" --focus --pair --exposure \
  --portable "$QA_OUT/osaka-review.html"
python3 "$os/review.py" "$QA_OUT/osaka-review.html" "$QA_OUT/check-review"
```

同じ駅間で往復したPC通常・スマホ幅軽量の4走行について、選択画面と時刻・列車を照らし合わせる。駅間ごとに17%、50%、85%の通過を挟む記録を計60行出す。PC上りは設定済みの選択画面、ほかの3走行は未設定から始める。

## 実際の配置と構造物

[check.py](../../tools/osaka-south/check.py)は [world.mjs](../../tools/osaka-south/world.mjs) の入力、環境変数、保存先を選ぶ。計算量が多い場合は末尾に `--routes namba namba-up` や `--quality low` を付けて分割できる。両品質をまとめる際、同じ経路と画質のログは上書きされるので、比較元には別のディレクトリを使う。

```bash
python3 "$os/check.py" "$ref" "$QA_OUT/sweep-base" sweep
python3 "$os/check.py" . "$QA_OUT/geometry" geometry
python3 "$os/check.py" "$ref" "$QA_OUT/outer-base" outer
python3 "$os/outer-results.py" "$QA_OUT/outer-base" "$QA_OUT/geometry" \
  --out "$QA_OUT/reports/outer.csv"
python3 "$os/check.py" . "$QA_OUT/lod" visibility
python3 "$os/check.py" "$ref" "$QA_OUT/base-bed" sections --routes namba-izumisano izumisano-namba
python3 "$os/check.py" . "$QA_OUT/final-bed" sections --routes namba-izumisano izumisano-namba
python3 "$os/results.py" "$QA_OUT/geometry" "$QA_OUT/sweep-base" \
  --visibility "$QA_OUT/lod" --out "$QA_OUT/reports"
python3 "$os/check.py" "$ref" "$QA_OUT/clear-base" clearance
python3 "$os/check.py" . "$QA_OUT/clear-final" clearance
python3 "$os/rail-results.py" "$QA_OUT/clear-base" "$QA_OUT/clear-final" \
  --out "$QA_OUT/reports/rail.csv"
```

- なんばの実配置検査を利用し、通常・軽量とも圧縮済みのファイルからGLBを開く。道路、駅、線路、植生、岸和田・関空方面の接続モデル、追加の窓や設備も含める。描画そのものは後述のブラウザーで確認する。
- [audit.ts](../../tools/osaka-south/audit.ts)で、実際の外形と詳細部の行列の一致、建物の四隅・各辺の中点・中心の接地、向き付き外形の重なり、接地影の全頂点、既存構造物の三角形との交差を調べる。接地影は平面を敷く対象の棟に限り、計画位置と実座標の差を6 mm未満とする。駅や駅前道路は床の接触と上部への食い込みを区別する。車両側は線路の中心を0.7 m以下ごとに結び、幅3.80 m、高さは基準から0.43〜4.88 mの範囲で敷地と比較する。格子梁・標柱・公園・道床の実メッシュも車両の範囲と突き合わせる。
- 車両周辺の三角形を調べる際は、シーン座標の各軸に対する区間の両端から2.4 m、高さ0〜5.08 mを候補とする。元の1.91 m、0.43〜4.88 mの候補が入らない場合は失敗とする。狭い候補範囲では、コースが回転すると線路から同じ位置にある支柱でも判定まで進む数が変わる。判定自体は線路に沿った座標に直して行い、基準から0.43〜0.78 mでは片側1.25 m、0.78〜1.53 mでは同1.55 m、1.53〜4.88 mでは同1.90 m。候補の件数には区間の切れ目や探索格子で重複した組を含む。駅の乗降や車両限界に使う寸法の変更はない。
- [sections.ts](../../tools/osaka-south/sections.ts)で道床の端と島・橋の中を検査する。直交断面は各区間の先頭から0.337 mずらして2 mごと。中央の点検帯は砕石とは別に集計する。肩のある断面で側溝を含めた未被覆の最大幅を5 cm以下とし、駅・橋の検査断面に追加の肩を認めない。テーパーの端の4点が重なる位置では、面積ゼロとなる三角形を出力していないかも調べる。
- [passages.ts](../../tools/osaka-south/passages.ts)で高架下3か所にある2本ずつの道路端と梁を照合する。既存の [volumes.ts](../../tools/namba/volumes.ts) の六面による切り取り検査を、各交差点の前後24 m、横位置−24〜43 m、車道上4.5 mに適用する。車道の内側と端を分けて集計する。
- [sweep.ts](../../tools/namba/sweep.ts) のカメラ移動を新今宮〜住ノ江に合わせた。0.37 m刻み、4画面幅、6視点。検出した物とカメラ位置を基準と照合する。[visibility.ts](../../tools/osaka-south/visibility.ts)では0.83 m刻み、運転台・前方斜め・編成全景で実際に提出する建物の配置を検査。17回ごとに雨の先行描画を模した別カメラを通してから主カメラを呼ぶ。視界に入っている球と近接する棟の欠落、二重登録、外形なしの詳細、表示距離の切り替えを検出する。
- 建築限界は [checkClearance](../../src/debug/clearance.ts) を同じシーンに適用する。既定の標本間隔0.4 mで全経路を検査し、全検出組と s 3210〜8440に重なる組をそれぞれ比較。物、色、線、範囲、高さ、最短距離、標本数の全項目を対象とする。ホーム端相当の範囲内でも、新規の検出組があれば不一致とする。

### 区間外の形状と色

[outer.ts](../../tools/osaka-south/outer.ts) では、堺基準の s 2400 と s 9300 の軌道中心から半径650 mに3頂点とも入る三角形を検査する。対象の線路との最短水平距離を1 mごとに照合してから、なんばの実配置シーンで描画範囲を絞る前に調べる。各組の三角形数、ワールド座標、頂点色・法線・UV・インスタンス色の並びに対する照合値を記録する。外見だけでは見落とす生垣の数cmの高さの違いも拾う。テクスチャの画素、マテリアルの計算式、円をまたぐ面はこの検査に含まれない。通し運転の画像も比較する。

影と遠景は、最初に地物が入った順に300 m単位などの描画グループが登録される。堺→なんば（通常）の s 2400 で、最初は一括した検査値が変わった。該当した影338面と遠景1,158面を、所属先、3頂点の位置と属性を含めて1面ずつ照合したところ、増減や内容の違いは0件。グループの登録順が入れ替わっていた。検査では1メッシュ内の順番と同じ形状の重複を維持し、メッシュごとの照合値の一覧を整列して比較する。必要なら `OUTER_TRACE=other/body/mesh,town/shadow/mesh` を付けた `outer` で該当面の記録を出せる。

## 共通回帰

基準・候補の両方で各コマンドの終了値と内容を記録する。既存の検出もあるため、各コマンドを独立に実施する。

```bash
for root in "$ref" .; do
  tag=base
  if [[ $root == . ]]; then tag=final; fi
  (cd "$root" && npm run verify:seating)
  (cd "$root" && npm run verify:boarding)
  (cd "$root" && npm run verify:scenery)
  (cd "$root" && npm run verify:road-collision)
  (cd "$root" && npm run verify:crossing-approach)
  (cd "$root" && npm run verify:street-network)
  (cd "$root" && npm run verify:street-frontage)
  (cd "$root" && npm run verify:ground-streets)
  (cd "$root" && npm run verify:routes)
  (cd "$root" && npm run verify:real-diagram)
  (cd "$root" && npm run verify:platform-door-sides)
  (cd "$root" && npm run verify:stages)
  (cd "$root" && npm run verify:stop-hud)
  (cd "$root" && npm run verify:critical)
  (cd "$root" && npm run verify:oncoming -- --only="$(IFS=,; echo "${ids[*]}")")
  (cd "$root" && npm run verify:railside)
  (cd "$root" && npm run verify:road-scene -- --strict --field-probes "${ids[@]}") \
    > "$QA_OUT/$tag-road.log" 2>&1
  echo "$tag verify:road-scene $?"
  for id in "${ids[@]}"; do
    service=local
    if [[ $id == airport-* ]]; then service=airport; fi
    (cd "$root" && npm run verify:clearance -- --all --route="$id" --service="$service")
  done
done
node "$os/road-results.mjs" "$ref" . "$QA_OUT/base-road.log" "$QA_OUT/final-road.log" \
  "$QA_OUT/reports/roads.csv"
```

道路の検出点にはコンソールに載る例のほか、`--field-probes` が `node_modules/.cache` に保存した全点を使う。座標を一致させたまま、萩ノ茶屋南の丁字路1点の解消を確認する。コマンド版の建築限界検査が途中で止まる場合も、前節の全シーンで同じ検査エンジンを通す。

```bash
for q in pc low; do
  for missing in 0 1; do
    WITHOUT_HAMADERA=$missing node --expose-gc "$os/streams.mjs" reference "$ref" "$QA_OUT/lottery" "$q"
    WITHOUT_HAMADERA=$missing node --expose-gc "$os/streams.mjs" check . "$QA_OUT/lottery" "$q"
    WITHOUT_HAMADERA=$missing node --expose-gc "$os/appearance.mjs" reference "$ref" "$QA_OUT/appearance" "$q"
    WITHOUT_HAMADERA=$missing node --expose-gc "$os/appearance.mjs" check . "$QA_OUT/appearance" "$q"
  done
done
python3 "$os/appearance-results.py" "$QA_OUT/appearance" --out "$QA_OUT/reports/appearance.csv"
```

[streams.mjs](../../tools/osaka-south/streams.mjs)は、すでになんばの抽選系列を導入した基準コミットに対して、候補と同じ計測位置を使う。s 8240より南の元の住宅・補間、抽選結果、樹木、配電柱の座標と向き、前の柱への接続と模様を比較する。今回の住宅は抽選を消費した後で描画を差し替えるため、見える棟の比較は[配置の照合](#配置の照合)で別に行う。

[appearance.mjs](../../tools/osaka-south/appearance.mjs) は街路と屋上・窓を生成する別の抽選系列の検査。陸屋根に付く内装や設備の順番を、旧区画で実際に配置された建物まで戻って調べる。s 3210〜8240 の外側では窓の位置、向き、寸法、灯り、バルコニーの有無も比較する。内側では描画しない窓を含め、バルコニーの有無、消費回数、抽選値と順番を比較する。

## 配置の照合

```bash
node "$os/calibration.mjs" "$QA_OUT/calibration.json"
for q in pc low; do
  OSAKA_ROADS=1 node --expose-gc "$os/census.mjs" "$ref" "$QA_OUT/density" "$q" "${ids[@]}"
  OSAKA_FOOTPRINTS=1 node --expose-gc "$os/census.mjs" . "$QA_OUT/land" "$q" "${ids[@]}"
done
OSAKA_ROADS=1 node --expose-gc "$os/census.mjs" . "$QA_OUT/atlas" pc namba-izumisano izumisano-namba
python3 "$os/density.py" "$QA_OUT/density" "$QA_OUT/calibration.json" --output "$QA_OUT/changes.json" \
  --reports "$QA_OUT/land" --out "$QA_OUT/reports"
python3 "$os/atlas.py" "$QA_OUT"
```

[density.py](../../tools/osaka-south/density.py)は基準で差し替え対象になった棟と候補の配置表を比較する。線路脇30 m以内は、同じ s における高野線や側線を含む最寄りの線路の中心と建物中心との横方向の差で数える。面積は外形を収める矩形の和。図には対応する経路の住宅・道路・軌道・公園を使う。ゲームの座標を展開しており、測量図には使えない。

[footprints.mjs](../../tools/osaka-south/footprints.mjs) では、元の敷地選定とは別に、分割と面取りを終えた路面・側溝・白線、公園や学校などの区画の三角形を平面に投影する。実際の建物の変換行列と、詳細を含む外接矩形を使う。高さにかかわらず水平面の重なりがあれば検出する。試験用に、内側、外側、全頂点は外にあるのに敷地を横断する細い面の3例を検査する。

## 列車と連続走行

```bash
node "$os/paths.mjs" "$QA_OUT/reports/paths.csv"
for root in "$ref" .; do
  tag=base
  if [[ $root == . ]]; then tag=final; fi
  (cd "$root" && node_modules/.bin/esbuild scripts/survey-camera-inputs.ts --bundle \
    --platform=node --format=esm --loader:.css=empty --external:three \
    --outfile=node_modules/.cache/osaka-camera.mjs && \
    node node_modules/.cache/osaka-camera.mjs > "$QA_OUT/$tag-camera.json")
  for rule in street-network street-frontage ground-streets routes real-diagram platform-door-sides stages stop-hud; do
    (cd "$root" && npm run "verify:$rule")
  done
done
```

[paths.mjs](../../tools/osaka-south/paths.mjs) では8経路から選べる35通りの種別を、朝昼夕夜の4条件で調べる。堺基準の s とコースの距離が対応するか、運転する列車の線路位置が実際に検査した線のどれかに乗っているかを、0.5 m ごとに確認する。ダイヤの比較では [operations.mjs](../../tools/namba/operations.mjs) を使用する。

ブラウザーの試験では、Python 3.12、Playwright 1.62.0、Chromium 156.0.8078.79、LinuxのSwiftShaderを使った。通常入口と同じ `assets` が両作業コピーで読めるようにする。共通のゲーム素材は、[なんばの準備手順](../namba/qa.md)にあるCC0のローカルキャッシュを指定する。ブラウザーからの外部アクセスはテスト側で遮断し、既定のモデルと配色用PNGのみ、このキャッシュから返す。大阪市南部・なんば・浜寺のGLBや音声は各サーバーから直接読む。Chromium が `/usr/bin/chromium` 以外なら `CHROMIUM` にパスを指定する。

基準と候補を別々のターミナルで起動する。違うポートを使う場合は撮影側の引数も合わせる。

```bash
# 基準
(cd ../base && npm run dev -- --host 127.0.0.1 --port 5770 --strictPort)
# 候補
npm run dev -- --host 127.0.0.1 --port 5775 --strictPort
```

まず添付に対応する1画面だけを試せる。下記の撮影は両方とも同じ普通列車で行う。次の全件検査でも同じ画像を作る。

```bash
python3 "$os/exercise.py" 5770 base photo-photo
python3 "$os/exercise.py" 5775 final photo-photo
python3 "$os/compare.py" "$QA_OUT" final photo-photo
```

- [exercise.py](../../tools/osaka-south/exercise.py)から [run.py](../../tools/osaka-south/run.py) または浜寺対照用の [なんばの計測](../../tools/namba/run.py) を呼ぶ。写真の条件だけ基準の保存先が `ref/photo-photo` となる。`kohama410-hud.png` は画面の計器を含み、`kohama410.png` は同じカメラのキャンバス。
- [approach.js](../../tools/osaka-south/approach.js) は普通6821列車を天下茶屋から走らせ、粉浜への進入で力行を終える時刻を運動計算のコピーで探す。走行中の車両へ与える入力はノッチとカメラの切替。位置・速度・時計表示を撮影用の値に上書きする処理はない。端末の実機や画質設定は添付から特定できない。1129 × 938、タッチ入力で、既定の軽量画質を `photo-photo`、通常画質を `photo-photomid` として両方を照合する。
- 同じ運転で視点を切り替えない場合も撮る。`photo-photocab` は軽量、`photo-photocabmid` は通常。運転台の時刻、位置、速度、残距離、ノッチ、先頭位置、扉、天気、描画寸法、途中の操作・走行記録が前方斜めの試験とすべて一致することを確認する。画角と目の位置は視点ごとに基準版と照合する。部分実行の場合は対応する前方斜めの撮影を先に行う。
- 走行の比較は通常入口で開始し、ゲームの更新を原則50 msごとに呼び出す。添付の撮影直前は20 ms間隔も使う。途中の描画は飛ばし、計測点だけ本来の描画を呼ぶ。運行上の各イベントと、40ステップごとの現在位置、速度、時刻、ノッチ、扉、次の停車駅、ATS状態を記録する。比較画像と結果画面を `QA_OUT` に残す。この試験で実時間の滑らかさは測れない。
- [開発版を撮る処理](../../tools/osaka-south/run.py)は両版で同じ乱数列を使い、ブラウザーの20秒のタイマーを240秒に延長する。並行して検査するときに[共通モデルの読込](../../src/world/assets.ts)が途中で打ち切られるのを防ぐため。配信用ビルドでの入口操作では乱数もタイマーもそのまま使う。通信状況によるダウンロード速度は測定しない。
- `entry` は設定を事前投入せず、PCのキーまたはタッチ操作で戸閉後に力行し、5視点を一巡させる。ほかのケースは時刻・天候・画質などを保存設定に入れてから画面を開く。`seam` はなんば〜七道の上下。`brief` は途中の5地点で撮影して同じく終点まで走る。`night` では雨の強さを0.6にする。`fixed` は撮影専用のカメラで、運転台の検査と区別する。
- 上りの `entry` はホーム画面の描画が正常に2回終わるまで進めてから方向を切り替える。1回で試験側が描画を止めると、切替に伴うページの再読み込みで[既存の復旧処理](../../src/render/recovery.ts)が起動途中の再読み込みと判定して画質を低に戻す。復旧用の値は読み取りだけにし、2回目の描画後に消えたことを確かめる。
- 新規の選択画面で上りに切り替えると、[方向変更時の処理](../../src/main.ts)でページを開き直す。初期の下りと選択した上りの[両ページの応答](../../tools/namba/webgl.py)を合わせると、近景のGLBは同じ画質のものが2件になる。[比較時](../../tools/osaka-south/compare.py)に、なんばと大阪市南部の両方で2件ずつ、上りの最終ページのリソース記録には各1件のみあることを照合する。設定済みの上りや新規の下りは最初から1件。読み込んだ大阪市南部のデータは展開したバイト数も照合する。
- `fallback` は大阪市南部の圧縮GLBだけを壊れた内容に差し替える。ログの警告1件、旧住宅の表示、なんばの表示、列車と停車結果を確かめる。浜寺公園〜諏訪ノ森を指定すると、上下とも通しの経路で1駅間を運転する。基準の時点で浜寺となんばの両方を読み込むため、候補では大阪市南部のGLBも該当画質の1回分を照合する。浜寺の画面では全対照画像のバイト、描画内訳・回数・三角形数を比較する。

全件は引数からケース名を外す。別の実行に分けるには `base` と `final` の後ろに `pc-downentry phone-upentry` のようにケース名を指定する。前回の記録が混ざらないよう、版を変えたら新しい `QA_OUT` を用意する。

```bash
python3 "$os/rolling.py"
python3 "$os/exercise.py" 5770 base
python3 "$os/exercise.py" 5775 final
python3 "$os/compare.py" "$QA_OUT" final --check-loads --save "$QA_OUT/reports/frames.csv"
python3 "$os/observations.py" "$QA_OUT" --out "$QA_OUT/reports" \
  --selections "$QA_OUT/base-camera.json" "$QA_OUT/final-camera.json"
python3 "$os/rolling.py" "$QA_OUT" --out "$QA_OUT/reports/rolling.csv"
python3 "$os/bed-results.py" "$QA_OUT" "$QA_OUT/base-bed" "$QA_OUT/final-bed" "$QA_OUT/reports"
python3 "$os/register.py" "$QA_OUT/calibration.json" "$QA_OUT"/{base,final}/trace-downlensfixed \
  --output "$QA_OUT/reports/rails.csv"
```

[compare.py](../../tools/osaka-south/compare.py) は撮影時の列車、画角、気象、時刻、画素数、全走行記録を比較し、正しい画質のGLBを読み込んだことを検査する。[observations.py](../../tools/osaka-south/observations.py) は浜寺、故障、連続走行も含め、列車の記録、停車結果、レール描画範囲を絞る前後の違いを集計する。レールを含む画素差は同じフレームを二度描いて比較する。変更前の景観と修正後が同じ色になることは求めない。

`--selections` では [区間選択から作った入力](../../scripts/survey-camera-inputs.ts) の94方向が両版で一致することを確認する。対象の10方向については、普通列車の区間、列車番号、時間帯、天気を連続走行の記録と照らし合わせる。各駅間の17%、50%、85%地点について、通過前後のゲーム内距離・時刻を6条件分、計180行の `coverage.csv` に残す。区間ごとに別の列車を起動した回数や撮影枚数とは区別する。

[bed-results.py](../../tools/osaka-south/bed-results.py) は上下の実配置を各画質の基準版と比較する。朝の普通6821列車で粉浜手前410 mを再現した4枚の走行記録から、線路に沿った距離が一致することを確かめる。各版でこの位置を通る断面を2本追加し、9.4 mの線間に対する砕石と点検帯の長さ、どちらもない隙間を測る。枕木・レール・標柱などを含めた見た目の色面積とは別の値である。上り方向は同じ断面の逆向きの配置を照合する。

[bed-vertices.ts](../../tools/osaka-south/bed-vertices.ts) では、追加した肩とは別に既存の道床を比べる。上面に石を補うと、同じ裾の位置でも基準から23 mmの高さを切る断面は少し広くなる。そこで、両端の三次元座標、上面の水平座標、対象外の全座標、三角形のつながり、テクスチャ座標と変換行列をまとめてハッシュで照合する。対象内の上面の高さだけを取り出し、変化量を1点ずつ確認する。高さの増分は75〜83 mmで、南北の端から48 mの範囲で徐々に戻す。

片側の法面の幅は0.9 m、もとの上面の高さは本線0.220 m、別に描く線で0.215 m。高さを `h` から `h+d` にすると、23 mmの位置で測る石の幅は片側で `0.9 × 0.023 × (1/h − 1/(h+d))` m増す。粉浜の比較には両側の合計を使う。追加の肩や点検帯を設けない橋・島の検査断面では、増分が合計の理論上限と投影誤差1 mmの範囲内であることも確認する。

[rolling.py](../../tools/osaka-south/rolling.py) は最初に縮小した検査用のシーンで、障害物を置いたときの検出を試す。通常入口の `rolling` では [cars.js](../../tools/namba/cars.js) の車両位置と三角形同士の交差判定を用いる。進行中の各更新で、車体・屋根機器を線路脇の部材、ホームと架線に突き合わせ、集電部とトロリー線の接触は分ける。更新間隔内の通過空間を全て埋める検査ではないため、前述の建築限界と併用する。

[register.py](../../tools/osaka-south/register.py) は [sightlines.json](../../tools/osaka-south/sightlines.json) の手で読んだ線と点、[lens.json](../../tools/osaka-south/lens.json) の視線と画角を使う。画像の縦横比を保って幅600 px、上下の中央をそろえ、ゲームの軌道中心から左右0.535 mの線を投影する。線形を変えていないので、この測定値は各版で一致する。道路や建物の仕上げを採点する値には使わない。

## 運転台から見える建物の数え方

```bash
python3 "$os/exposure.py" "$QA_OUT" --controls 5775
python3 "$os/exposure.py" "$QA_OUT" --port 5775 --out "$QA_OUT/reports/exposure.csv"
```

- [exposure.py](../../tools/osaka-south/exposure.py) は比較用の撮影とは別に同じ走行を繰り返す。付属の試験場では、半分見える棟、隠れる棟、外形の一部に窓枠状の部品を置いた棟を作り、輪郭の平滑化を切った場合と入れた場合で面積を検査する。
- [exposure.js](../../tools/osaka-south/exposure.js) は描画中の建物を変換行列から配置表の位置に照合する。同じカメラで通常、黒、識別色、通常の4回を描く。検査対象の外形と詳細だけ、中央の2回に限り色を変える。手前の高架や植生、車両、ほかの家などで隠れた部分を除き、黒と識別色が両方とも読み取れる画素を数える。縁の混色がある画素などは数から漏れ得る。通常の2回は元どおりの画素、4回とも同じ描画回数・三角形数、比較用撮影と同じゲーム画面のPNGと運転記録を確認する。時間測定には使わない。
- 表の `lots_any` は1画素以上、`lots_16px` は16画素以上で識別できた近景の棟数。屋根だけの見え方も含む。左右の画素数は画面の中央で分け、2Dの計器や文字が後で覆う部分も含む。修正前は建物とほかの地物を同じメッシュにまとめた箇所があるため、同じ棟別の数値は出さない。比較集の配置図では全変化画素を識別できた画像に限り16画素以上の棟を紫の枠で示す。運転台のように手前の半透明な物を通して見る場合、識別色が変わるため棟数を評価しない。

## 配信ファイルと描画時間

```bash
python3 "$os/distribution.py" "$ref"
python3 "$os/distribution.py" "$ref" --run --summary "$QA_OUT/reports/production.csv"
python3 "$os/profile-scenes.py" "$QA_OUT/perf" --ports 5770 5775 \
  --out "$QA_OUT/reports/profile.csv"
```

- [distribution.py](../../tools/osaka-south/distribution.py) はローカルの `dist` 同士を照合し、`--run` で配信用ビルドをサブディレクトリから実行する。開発用の時刻制御や任意視点は使わない。幅1100・393・320 pxの新規セッションで普通列車の下りは岸里玉出から、上りは粉浜から発車させる。P3で走行中に最初の3回を除いて20回の `requestAnimationFrame` 間隔を記録し、視点変更・一時停止まで操作する。各方向で基準と候補の実行順を逆にする。`--widths 320 --directions down` などで分割できる。
- [profile-scenes.py](../../tools/osaka-south/profile-scenes.py) は同じ列車・位置・姿勢で、基準、候補、候補、基準の順に新規セッションを開く。PCとスマホ幅の運転台、添付に合わせた前方斜めの3条件。各回3フレームを慣らし、20回ずつ記録する。WebGLの描画を呼んで戻るまでと、1画素を読み出して同期するまでを別列にする。測定中はほかの描画試験を止める。
- `--run` と `--ports` をそれぞれ外せば撮影済みの記録を再集計できる。ソフトウェア描画の数値は実機のfpsや端末固有のメモリ上限を示さない。

## 比較集を再作成する

ImageMagick 7のWebPエンコーダーを使う。事前に[配置の照合](#配置の照合)と両版の全ケースを実行する。粉浜の[4画面の一覧](kohama.png)を作る最初のコマンドだけなら、両版の `photo-photo` と `photo-photocab` があればよい。日本語フォントには Noto Sans CJK JP を使用。元PNGと完成した一覧の各領域で異なる画素がないことを確認する。

```bash
python3 "$os/proof.py" "$QA_OUT" "$QA_OUT/kohama.png"
python3 "$os/overview.py" "$QA_OUT" "$QA_OUT/stretches.png"
magick "$QA_OUT/stretches.png" -quality 92 "$QA_OUT/stretches.webp"
python3 "$os/gallery.py" "$QA_OUT" "$QA_OUT/review" --pair --full --exposure \
  --portable "$QA_OUT/osaka-review.html"
python3 "$os/review.py" "$QA_OUT/osaka-review.html" "$QA_OUT/check-review"
```

幅1240、393、320、844 pxで操作、画像、撮影地点、実写の測定点、粉浜の上下断面、配置図の両端と航空写真のリンクを検査する。配置図では新今宮寄りの既存のなんば側と住ノ江以南の建物を集計から外し、青い斜線でその範囲を示す。現在位置から50個の測定点のうち前後の2点を選び、緯度・経度を補間する。地理院地図は利用者がリンクを開いたときだけ読み込む。断面には `base-bed` と `final-bed` の測定結果を使う。[5駅間の一覧](stretches.webp)は `pc-downentry`、`pc-downseam`、`trace-downlensfixed` の画像を各組同じ縮尺で配置し、切り取らずに縮小した。

Git内の比較集には制作時の初稿と途中版の画像も残した。再実行では `--pair` で基準と手元の候補を比べる。工程写真を含む撮影当時の作業ディレクトリがある場合だけ `--pair` を外す。`--full` を外せば運転台の画像を駅間ごとに抜き出した構成になる。現地写真・添付画像はどちらの出力にも入れない。
