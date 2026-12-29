# 独立QA手順　1000系と15枠の比較

対象はこの資料と同じコミットのソース。比較元は `dfd9109e8ac738bf42765cea9ab6088280dff2e0`。制作側の検査結果を記録した。独立QAと公開の判断は別に行う。実機のスマートフォン、Safari、通信速度と実機の描画速度は未確認。

## 最初に見るところ

1. [車番を拡大](assets/1000-numbers.webp) して、両側の1002、1102、1031で細い1の字間、紺の文字が腰帯より下にあること、正面では青帯の中の白い文字に変わることを見る。番号板がある9000系と区別する。
2. [真横の比較](assets/1000-trace.webp) と [写真の1002](https://railfile.jp/nankai/car/1992/03/1002.html) を開く。外板の両端、乗務員窓、7枚の客窓、4つの戸当たり、裾からの文字の高さを見比べる。中間車は両端に1枚ずつで8枚。[前面](assets/1000-angle.webp) は [実写の1502](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk1000-1.html) と同じ向き。前面の誤差は写真の遠近を含む。
3. [連結部](assets/1000-joints.webp) で、灰色と黒の幌、防止板と相手の壁の隙間、運転台どうしの渡り、8300系と連結したときの内外を確認する。[夜間とドア](assets/1000-motion.webp) では客扉の隙間と、動いてはいけない乗務員扉・戸袋を確認する。
4. 通常メニューから「なんば→泉佐野」「夕方」「空港急行」「春木→貝塚」「1000系」を選び、6両と同形式8両を別々に確認する。この試走では春木で左、岸和田で右が開く。下表の急行は岸和田を始発駅として選ぶため、出発時は左が開く。先頭車表示と編成表示、前方斜め・ホーム定点・運転台の順に切り替え、対向2194列車、制動、停車後の戸開閉を確認する。比較元との数字の違いは [設計記録](1000/README.md) に従う。
5. 同じ1000系との離合では、[対向の8両](assets/1000-other.webp) と [自車の8両](assets/1000-own.webp) の両方を確認する。データ上で同じ形式名の別の列車を拾わない。離合に指定した列車の先頭車の計算位置から1m以内に該当する車体が1本だけあること、車号順も一致することを確かめる。前後の各画面でも、対象形式と両数で抽出した車体に自車の番号がないか調べる。

### 手元の検査資料から再計測する

同じ候補の検査用ZIPをフォルダーごと展開し、リポジトリのルートで実行する。Python 3.10以降とNode.js、Pillow、NumPyを使う。ゲームの起動、画像の撮り直し、通信は不要。

```sh
python3 scripts/fleet/check-evidence.py 展開先
```

[資料の検査](../../scripts/fleet/check-evidence.py) は一覧のサイズとSHA-256、候補にある比較表・図版との一致を調べる。同じ画像は一時フォルダーで元の名前へ複写する。通常と軽量の15枠、車番の読み取り、反射、個車と編成の客窓、斜め正面、床下、台車、屋根、試走8例を順に検査し、再集計した表を照合する。ZIP内のコードは実行せず、展開先は書き換えない。`--files-only` を付けるとPythonの標準機能で格納内容と候補の比較だけを行う。画像を再計測する検査と、手元で改めて起動・撮影する以下の検査は分けて扱う。

## 検査環境と対象

- Node.js 24.22.3、TypeScript 5.9.3、Three.js 0.170.0、Vite 6.4.3。画像の解析は Python 3.12.14、Pillow 13.0.0、NumPy 2.3.5。比較画像の出力は sharp 0.35.5、Noto Sans CJK JP。撮影は Playwright Core 1.62.1、Chromium 156.0.8078.79。検査用のブラウザ等はゲームの実行依存に追加していない。
- 固定撮影は一時的な空の撮影ページからゲームの車両生成関数を読み込む。専用のカメラと照明を使う。外板長19.5mは画面上1,120px。車体中心から真横30m、高さ2.57m、画像1,200×342px。正面は660×744px、1mあたり150px。近接は運転台280px/m、側面文字395px/m。1両ずつの真横の位置は各車両の中心から計算する。カメラ、寸法、マスク、画質、方向は撮影ごとの `report.json` に記録する。
- 固定撮影は同じWebGL 2・SwiftShader、同じアンチエイリアスと出力寸法を使い、通常と軽量の設定は実際の画面幅とタッチ条件で選ぶ。画質ごとの比較対象は車体で、本編の背景、描画距離や処理速度ではない。試走は別に本物の通常メニューから開始し、ANGLE・Mesa llvmpipeで実際の描画設定を使う。
- 試走はPC幅1,280×720で中画質・影あり、横844×390と縦393×850はブラウザのタッチエミュレーションで軽量・動的な影なし。画素比は1。操作はキーと画面ボタン。通常試走には時刻送り・制動フックを使わない。補助試験のみ `QA_FAST=1` を明示し、既存の時刻送りと制動補助を使う。
- 試走ではゲームが参照する同一の静的GLB 45件とPNG 1件を検査環境の控えから読み込んだ。完全一致するURLにだけ応答する。初回の読込が時間切れになった回は、素材が全部揃ってから試走し直す。簡易モデルの状態や読み込み失敗を成功に含めない。通常の配信経路と実機性能は別に確認する。

## 1　変更範囲と短い検査

候補のルートから実行する。既にロックファイルどおりの依存があれば再導入は不要。外部ツールを別の場所に用意している場合は `QA_TOOLS` にそのルート、`QA_BROWSER` にChromiumの実行ファイルを指定する。

```sh
base=dfd9109e8ac738bf42765cea9ab6088280dff2e0
git diff --name-status "$base" HEAD
git diff --check "$base" HEAD
npm ci --ignore-scripts
node scripts/fleet/check.cjs registry
node scripts/fleet/check.cjs pairs | diff -u docs/fleet/pairs.csv -
node scripts/fleet/check.cjs 1000
npm run verify:critical
npm run verify:9000
npm run verify:8300
npm run build
```

ダイヤ、運行ロジック、路線、景観、音、配備先、依存定義への差分がないこと。ビルドは完了した。主なJavaScriptは3,685.09kB、gzip後930.78kB。圧縮前のチャンクが1,500kBを超えるというViteの警告は残る。車体の追加検証には下記の2本を使う。

```sh
for test in modern-shell fleet-truck-support; do
  node_modules/.bin/esbuild "scripts/verify-$test.ts" --bundle --platform=node --format=esm \
    --external:three --loader:.css=empty --outfile="node_modules/.cache/$test.mjs" --log-level=warning
  node "node_modules/.cache/$test.mjs"
done
```

| 検査 | 確認したこと |
|---|---|
| 編成 | [出典つき42組](units.csv) のうち登録車番31組115両の両方向。[先頭車の文字の位置56か所](number-samples.md) は写真中の領域数と参照先、両側への対応を検査。7100系の対向20通り、8000系の7組、JR225系のラベルの文字とUV、JR281系の9両の順序を含む。6300系の4両に実車6301Fの6両を押し込まない |
| 車番の重複 | [自車の選択肢と対向の比較](pairs.csv)。同じ路線・時間帯の候補で、1000系4,612組と7100系標準5,526組は相手の車番と重ならない。9000系の重複候補328組と、個別の車番を持たない形式は区別する。時刻表に行があるだけで実際にすれ違ったとは判定しない |
| 選択とダイヤ | 路線と時刻を変えた保存値735例で、1000系が選べる条件・ユニット順・車種順を復元。対向候補663行の1000系は難波方が6両238、同形式8両19、混結14。和歌山市方が382・8・2。時刻表の行を数えたもので、異なる実在編成の本数ではない |
| 車番と乗降 | 6両・同形式8両・混結8両 × 自車と交通 × 2方向。1000系80両、運転台32か所、先頭単車プレビュー5例、左右の乗降口640か所。番号の位置、両側の向き、連結中の行先表示、素材の共用、開閉途中・全開・閉、実際の乗降地点、発光を照合 |
| 車体と連結 | 屋根の隙間0、集電舟の最高点5.226m。直線・半径90mと55‰・半径230mと縦曲線で両向き380車間。防止板の確認640組。隣車壁まで最小60mm、板同士の高さの差は最小110mm |
| 回帰 | 9000系44両、乗降口352、妻窓136、車間260。8300系の19.5m・20mの連続面、断面89頂点・8,084三角形。共通検査では13形式の運転台 × 3画質 × 雨雪の78条件も確認。運転台の原形は変更していない |
| 追加 | 1000系の断面・台車・屋根の検査は狭幅車の寸法に追従。厚みを削って浮かせたり、しきい値を緩めたりしない。車輪・支持部・屋根の実面、前面表示器に対する交差を調べる |

重複検査は [手順と集計](audit.md) のとおり。検査用に作成したファイルの複製で、自車に1001Fを引き当てる、自車の番号に対向の1001を混ぜる、7169Fを自車に選んでも交通用に再使用できるようにする、の3例を試した。順に名簿の用途、車番の重複、復元車の割当の検査で停止した。ゲームのソースや運行設定には誤りを加えていない。

### 編成表の原本と車号順を照合する場合

[編成表の照合](../../scripts/fleet/verify-formations.py) は、鉄道運用Hubの個別ページのHTMLにある正規URLと説明欄を使う。通信や参照先のスクリプト実行はしない。照合に使った2026年12月29日の記録は南海39組142両。JR西日本3組13両は書式と参照先が異なるため、[別の資料](sources.md) で確認する。

```sh
python3 scripts/fleet/verify-formations.py --list
# 例　1032Fのページを hub-nankai-1032.html という名前で保存してから指定する
python3 scripts/fleet/verify-formations.py --unit 1032F "$HUB"
# 上の一覧に対応する全ファイルがある場合
python3 scripts/fleet/verify-formations.py "$HUB"
```

`HUB` は各ページのHTMLを保存したフォルダー。表示時点が変わると、転属・除籍・更新やサイトの書式変更で一致しなくなる場合がある。差が出たら当時の記録と現時点の記録を分け、実写の日付を見直す。試験用の複製で、1032Fの車号逆順、8007Fの所属違い、7169Fの在籍表現の違い、1002Fの正規URLの欠落、1031Fの系列違いの5例を検出した。

## 2　写真から再採寸する

ゲームの検査には同梱のCSVを使える。採寸そのものを再現する場合は、[実写の一覧](sources.md) の個車ページから元寸法の写真を正当に利用できる環境で参照する。第三者の写真をリポジトリに再配布しない。海側・山側は `1002-sea.jpg`、`1002-hill.jpg` のように [設定の10両](1000/profile.json) に合わせ、拡大、左右反転、余白の削除をしない。追加の編成写真は2010年7月3日撮影の山側を `ka-1001.jpg`、海側を `ka-1001r.jpg` として同じフォルダーに置く。斜め写真は [前面用CSV](1000/front.csv) のファイル名に合わせる。旧9000系の28面は [元の手順](../9000/qa.md) に従う。

```sh
export QA_ROOT="$(mktemp -d)"
python3 scripts/fleet/test-points.py -v
python3 scripts/fleet/points.py .agents/skills/densha-vehicle/templates/points.csv
python3 scripts/fleet/trace.py docs/fleet/1000/profile.json "$PHOTOS" > "$QA_ROOT/observed.csv"
cmp docs/fleet/1000/observed.csv "$QA_ROOT/observed.csv"
python3 scripts/fleet/panorama-1001.py trace "$PHOTOS" > "$QA_ROOT/panorama.csv"
cmp docs/fleet/1000/panorama.csv "$QA_ROOT/panorama.csv"
python3 scripts/fleet/underframe-1000.py trace "$PHOTOS" > "$QA_ROOT/motor-photos.csv"
cmp docs/fleet/1000/motor-photos.csv "$QA_ROOT/motor-photos.csv"
python3 scripts/fleet/running-gear-1000.py trace "$PHOTOS" > "$QA_ROOT/gear-photos.csv"
cmp docs/fleet/1000/gear-photos.csv "$QA_ROOT/gear-photos.csv"
python3 scripts/fleet/front-1000.py --photos "$PHOTOS"
python3 scripts/trace-9000-photos.py "$PHOTOS_9000" > "$QA_ROOT/edges-9000.csv"
cmp docs/9000/measured-edges.csv "$QA_ROOT/edges-9000.csv"
```

写真と描画で別々の測点を取る。番号は文字の外接枠を使い、透明余白を足さない。1001Fの12面は10両20面の個車写真とは別の表で測る。[汎用測点の例](../../.agents/skills/densha-vehicle/templates/points.csv) は一次元の左右端、中心、軸の反転に対応する。未記入、重複、軸の範囲外、誤差が許容値を超える例で停止することを確認する。

## 3　同じカメラで撮影する

比較元には候補側の検査ファイルを置く必要はない。別ディレクトリで比較元と候補を同時に起動する。下記の `QA_ROOT` は検査専用の空きディレクトリ。前節から引き継げる。専用ポートが使用中ならURLとポートを一緒に調整する。

```sh
export QA_ROOT="${QA_ROOT:-$(mktemp -d)}"
mkdir -p "$QA_ROOT/base"
git archive dfd9109e8ac738bf42765cea9ab6088280dff2e0 | tar -x -C "$QA_ROOT/base"
(cd "$QA_ROOT/base" && npm ci --ignore-scripts && npm run dev -- --port 5175 --strictPort) &
npm run dev -- --port 5173 --strictPort &
```

両方のVite起動を確認し、候補ルートで続ける。比較元と候補で同じChromium、フォント、描画装置を使う。

```sh
export QA_URL=http://127.0.0.1:5173/
base_url=http://127.0.0.1:5175/
for mode in mid low; do
  suffix=""; low=0
  if [ "$mode" = low ]; then suffix="-low"; low=1; fi
  QA_URL="$base_url" QA_LOW=$low QA_OUT="$QA_ROOT/before$suffix" node scripts/fleet/capture.cjs
  QA_LOW=$low QA_OUT="$QA_ROOT/after$suffix" node scripts/fleet/capture.cjs
  node scripts/fleet/guard.cjs "$QA_ROOT/before$suffix" "$QA_ROOT/after$suffix" 1000 "$QA_ROOT/guard$suffix.csv"
done
QA_FORMS=scripts/fleet/before-1000.json QA_URL="$base_url" QA_OUT="$QA_ROOT/pre-window" node scripts/fleet/capture.cjs
QA_FORMS=scripts/fleet/cases-1000.json QA_LOW=0 QA_OUT="$QA_ROOT/mid" node scripts/fleet/capture.cjs
QA_FORMS=scripts/fleet/cases-1000.json QA_LOW=1 QA_OUT="$QA_ROOT/low" node scripts/fleet/capture.cjs
QA_FORMS=scripts/fleet/detail-numbers.json QA_SUFFIX=-number QA_OUT="$QA_ROOT/ink" node scripts/fleet/capture.cjs
QA_FORMS=scripts/fleet/detail-numbers.json QA_SUFFIX=-front-detail QA_OUT="$QA_ROOT/faces" node scripts/fleet/capture.cjs
python3 scripts/fleet/digits-1000.py "$QA_ROOT" > "$QA_ROOT/digits.csv"
cmp docs/fleet/1000/digits.csv "$QA_ROOT/digits.csv"
QA_FORMS=scripts/fleet/detail-numbers.json QA_SUFFIX=-reflect QA_LOW=1 QA_OUT="$QA_ROOT/reflection" node scripts/fleet/capture.cjs
python3 scripts/fleet/reflect-1000.py "$QA_ROOT/reflection" > "$QA_ROOT/reflection.csv"
cmp docs/fleet/1000/reflection.csv "$QA_ROOT/reflection.csv"
python3 scripts/fleet/compare-1000.py "$QA_ROOT/mid" "$QA_ROOT/low" --before "$QA_ROOT/pre-window" > "$QA_ROOT/comparison.csv"
python3 scripts/fleet/panorama-1001.py compare "$QA_ROOT/mid" "$QA_ROOT/low" > "$QA_ROOT/panorama-comparison.csv"
cmp docs/fleet/1000/panorama-comparison.csv "$QA_ROOT/panorama-comparison.csv"
python3 scripts/fleet/underframe-1000.py compare "$QA_ROOT/mid" "$QA_ROOT/low" > "$QA_ROOT/underframe.csv"
cmp docs/fleet/1000/underframe.csv "$QA_ROOT/underframe.csv"
python3 scripts/fleet/running-gear-1000.py compare "$QA_ROOT/mid" "$QA_ROOT/low" > "$QA_ROOT/running-gear.csv"
cmp docs/fleet/1000/running-gear.csv "$QA_ROOT/running-gear.csv"
python3 scripts/fleet/front-1000.py "$QA_ROOT/mid" "$QA_ROOT/low"
cmp docs/fleet/1000/comparison.csv "$QA_ROOT/comparison.csv"
if [ -n "${PHOTOS:-}" ]; then
  python3 scripts/fleet/contrast-1000.py "$PHOTOS" "$QA_ROOT/mid" > "$QA_ROOT/contrast.csv"
  cmp docs/fleet/1000/contrast.csv "$QA_ROOT/contrast.csv"
fi
QA_OUT="$QA_ROOT/before" QA_PLATES="$QA_ROOT/plates" node scripts/fleet/plates.cjs
QA_PLATES="$QA_ROOT/plates" node scripts/fleet/plates-1000.cjs
python3 scripts/fleet/inspect-1000.py "$QA_ROOT" > "$QA_ROOT/1000-inspect.html"
node scripts/fleet/check-inspect.cjs "$QA_ROOT/1000-inspect.html"
```

- 生成した `1000-inspect.html` をブラウザで開く。[比較画面](../../scripts/fleet/inspect-1000.py) で車番を選ぶと、16両について海側と山側の真横、側面の番号、運転台のある車両では正面の番号が出る。自車の6両は変更前も表示できる。変更前は6両単独で、候補は6両の後ろに2両を増結している。測点を消した状態、原寸での横スクロール、実写のリンクを確認する。写真閲覧以外はオフラインで使える。画像の埋め込み時には可逆圧縮の前後で、透明度を含む全画素を比較する。[比較画面の検査](../../scripts/fleet/check-inspect.cjs) は横1,220pxでクリック、縦390pxでタップして32面を一つずつ表示する。選択中の車号と面、測点、原寸の横幅、画像寸法、変更前の表示、画面からのはみ出し、外部読込の有無を調べる。
- 15枠の固定カメラでは、通常の194枚とラピートの表示切替16枚を各版で保存する。ラピートは肩の表示器が実時間で「ラピート」と「なんば」を交互に表示するため、撮影中だけ表示を0msと4,500msに合わせた。2枚の表示が実際に違うかも検査する。ゲーム内の時刻や運行には影響しない。
- 1000系は各画質12組・88両・432枚。うち1000系80両と混結の8300系8両。扉は日中と夜間、曲線は内外、前面は連結中の運転台も調べる。全画角があることと、各面に割り当てた車番、文字・ガラス・発光・開口を調べる。`QA_SUFFIX` は部分撮影用。車番の拡大は通常画質で側面32枚、運転台8枚を追加した。全組合せの合否は別に各432枚で判定する。
- [車番の判読](1000/digits.csv) はPNGの文字の線を取り出し、4桁を画像だけで読んでから [編成表](units.csv) と照合する。海側・山側の32面128字、前面8面32字。確認用の複製で画像だけを替えると、1002の側面と前面に1502、1302の山側に1502、1101の山側に1102を置いた4例すべてを検出した。車両データやカメラの記録はそのままで試した。
- [前面車番の照明](1000/reflection.csv) は雨の夜に起きた問題を切り分けるため、軽量設定で運転台8面を追加撮影した。1mあたり420px。車両タブの光源を使った基準光、ゲームと同じ昼・晴れ、夕方・晴れ、夜・雨（強さ0.6）の4条件で、候補と反射を外した比較用の複製を撮った。CSVの `preview` は光源の色、強度、露出を車両タブに合わせたもの。前面の向きに応じて光源の前後を入れ替え、環境反射は走行用のままにした。車両タブそのものの測定値とは区別する。1002号の夜間に限って半分、1.5倍を加え、計66枚。背景、構造物、雨粒は含まない。比較画面とは別に、通常のゲームの雨天でも車番を見る。
- [明暗の検査](../../scripts/fleet/reflect-1000.py) は、基準光で抽出した文字のうち1pxの縁を除いた部分と、縁から3〜4px外の帯の輝度差を測る。太さ・入射方向や前照灯の影響を残したまま、数字の方が明るいことを確かめる。今回の下限25は青帯に沈む誤りを拾うために置いた描画上の目安。実車の規格や他形式の基準として扱わない。
- 同じ環境の比較では、1000系を除く14枠にPNGの差がないこと。別の描画装置での差はカメラ、日英表記、表示時刻、照明、フォントを先に確認する。差分の無条件許容や1つのハッシュだけでの判定はしない。
- [個車の比較表](1000/comparison.csv) と [1001Fの比較表](1000/panorama-comparison.csv) を別に出す。画像の輝度差で測る客窓の横中心は最大3px以下を目安とし、実測値も記録する。開口・番号の中心差、インクの幅と高さは各2px以内、帯の縁は3px以内。中間試作の画像は [修正履歴](assets/1000-drafts.webp) に残した。別の描画装置で同じCSVにならない場合は最大差の出た車号・面・画像を記録し、その場で比較する。
- [床下の照合](../../scripts/fleet/underframe-1000.py) は、1画質160面の画像で各4か所を確認する。海側・山側とも難波方を左にして、縦は273〜285、横はAが340〜359、Bが421〜425、Cが620〜629、Dが727〜730px。背景色との差がRGBのいずれかで8を超える割合を [A〜Dの4列](1000/underframe.csv) に記録した。機器がある箇所は95%以上、隙間は5%以下。裏に残った箱の検出に使う。これらはゲームの形状検査用で、実写の物体と地面を色だけで判定するものではない。
- [機器箱の実写8面](1000/motor-photos.csv) は、裾から12〜27px下で隣り合う画素の色差を平均し、山側の蓋の端を測った。個車写真は両端37と1,163、編成写真は各車の両端を外板長1,120pxにそろえる。画像の向きは上の測定と同じ。検査用ZIP内の試作で `python3 scripts/fleet/underframe-1000.py draft 展開先/experiments/equipment-before` を実行すると、試作の黒い格子の中心3か所と、1302のAの領域が両側とも完全に塞がっていたことを確認できる。
- [台車とパンタグラフ](../../scripts/fleet/running-gear-1000.py) の検査は、先頭車は運転台を左、中間車は難波方を左にして読む。車輪の外側は裾から下に29〜42pxで明暗の縦の境を探す。2輪を合わせた両端の中点を台車の位置とした。配線や車輪の影も含み得るので `minContrast` が20未満の面は別記する。パンタグラフは裾から上に188〜204pxで両端の肘を探し、長い架線は除く。1031号の山側は背景の木と重なるので6倍に拡大し、反転後の写真で177〜266、938〜1,030pxと読んだ。CSVの `manual` がこの面。写真の測点は [補正前の座標](1000/gear-photos.csv) を残した。
- [台車と屋根の結果](1000/running-gear.csv) では、各画質につき16両32面を検査。`smallWidth` と `largeWidth` は画面の高さ93〜103pxで屋上機器が背景と異なる列数。1両に2基の集電装置がある6両では小型・大型とも左右で見えること、残る車にはないことを確認する。`Dx` は写真の座標を外板長1,120pxに換算した後の中心差、`Dw` は見える幅の差。個車写真を使った10両20面のみ記載。ZIPの `experiments/truck-before` には同じ32面の修正前を収めた。`python3 scripts/fleet/running-gear-1000.py draft 展開先/experiments/truck-before` で [修正前](1000/gear-draft.csv) を再計測できる。
- 最後の台車・屋根の修正で、外板や車番に影響がないかも調べた。ZIPを展開し、`python3 scripts/fleet/running-gear-1000.py delta 展開先/experiments/truck-before 展開先/captures/mid` を実行する。上から0〜111pxで差が出たのはパンタグラフのある12面。112〜263pxは32面とも同じで、264〜318pxは32面とも変わった。検査用の複製で海側の1002号の高さ227pxを1画素変えた場合は `delta` で、山側だけ修正前の画像に戻した場合は `compare` でそれぞれ検出できた。
- [窓の上下と中桟の明暗](1000/contrast.csv) は撮影条件に依存する参考値。上下は裾からの距離、後半の `body`、`glass`、`post`、`shine`、`seat` は外板、窓の中央、中桟、桟で最も明るい列、窓下の座席付近の輝度。各2枚組の左の行にのみ記録する。単独の窓には中桟がない。
- 1000系の戸窓の掲示は発光の目印になる。青い掲示の上の2.56mではガラスの幅を確認し、2.40mでは戸当たりから11pxで光が通り、20pxでは掲示に遮られることを調べる。閉じた戸口は青い部分が左右各約20px、半開で残る部分は各約34px、全開は0画素。日中と夜間を別々に検査する。試作画像の組写真は作業中に保存したもので、比較元と候補だけからは復元できない。

### 変更前後の描画量

[通常](guard.csv) と [軽量](guard-low.csv) で各210組を照合した。1000系の16組は画像が変化した。残る14枠の各194組は、カメラと表示時刻を一致させた同じ環境で、PNGのバイト列、描画命令数、三角形数がすべて一致した。

[比較検査](../../scripts/fleet/guard.cjs) は登録された南海13枠とJR2枠、両側・両端の全画角、PNGの寸法、車両別の記録も確認する。複製で8通りの誤りを入れてみた。9000系の後端斜めの欠落、8300系の側面の1画素の変化、1000系の画像幅・カメラ位置の違い、ラピートの表示切替の欠落、7100系の三角形数・復元色の描画命令数の違い、281系の車号の違いをすべて検出した。

1000系の固定カメラでは、両画質で下表の描画量になった。側面は奥の車両を画角外に置いた状態、正面は後続車と重なるため、表示される形状の数も変わる。これらは専用撮影での計数で、営業区間の背景や人を含めたフレームレートは表さない。

| 画角 | 描画命令（変更前 → 候補） | 三角形（変更前 → 候補） |
|---|---:|---:|
| 1両目の海側 | 25 → 28 | 24,768 → 35,548 |
| 3両目の海側 | 19 → 21 | 17,078 → 32,566 |
| 難波方の正面 | 61 → 70 | 43,534 → 69,110 |
| 難波方の斜め | 32 → 36 | 30,830 → 47,024 |
| 和歌山市方の正面 | 59 → 68 | 42,410 → 66,594 |

車番や床下の形状を加えた分、1000系の描画量は増えた。数字8種類をコードで描き、一度作った車番の素材を共用する。車両用の外部読込は増やしていない。多編成が見える区間の低速端末での処理時間は、実機での確認項目に残した。

## 4　通常入口で発車から次駅の戸閉まで調べる

固定撮影の候補Viteを使う。[既存の実走検査](../../scripts/qa-9000-drive.cjs) は無指定では9000系を試す。`QA_SERIES=1000` で今回の試験を選ぶ。`QA_BROWSER` は利用できるChromiumを指定する。ここではLinuxのMesaで撮影した。別の描画装置を使うときはMesa用の設定を外し、装置名と画質を記録する。

ゲームの素材は通常の配信元でもよい。検査用の控えを使う場合は `QA_CACHE` を、元の完全URLを1行ずつ書いた `urls.txt` と、そのURL末尾と同じ名前のGLB・PNGを置いたディレクトリに設定する。ゲームに同梱しない。処理が集中すると読み込みの制限時間を超えることがある。1試験ずつ開始し、`loaded`・`retry`・`PASS` をそれぞれ確認する。画質変更、代替モデルのままの開始、ゲーム内の制限時間の延長は行わない。

```sh
export QA_SERIES=1000 QA_BROWSER=/usr/bin/chromium QA_URL=http://127.0.0.1:5173/
export LIBGL_ALWAYS_SOFTWARE=1 EGL_PLATFORM=surfaceless LP_NUM_THREADS=3 QA_MESA=1
export QA_DOOR_STEPS=1 QA_BODY_SHOTS=1
ride_1000() {
  test_id="$1"
  shift
  env QA_OUT="$QA_ROOT/$test_id" "$@" node scripts/qa-9000-drive.cjs
}
ride_1000 ride-pc QA_VIEWS=1280x720 QA_PLATFORM_ROLL=1 QA_FORM=six QA_MEET=6892
ride_1000 ride-phone QA_VIEWS=844x390 QA_PLATFORM_ROLL=1 QA_FORM=six QA_MEET=6892
ride_1000 final-same QA_VIEWS=844x390 QA_PLATFORM_ROLL=1 QA_FORM=same
ride_1000 station QA_VIEWS=844x390 QA_FAST=1 QA_FORM=same QA_MEET=6824
ride_1000 mix-w QA_VIEWS=844x390 QA_FAST=1 QA_FORM=mix QA_MEET=6892
ride_1000 rain-n QA_VIEWS=393x850 QA_FAST=1 QA_FORM=same QA_MEET=1727 QA_RAIN=1
ride_1000 mix-n QA_VIEWS=844x390 QA_FAST=1 QA_FORM=mix QA_MEET=1717
ride_1000 six-n QA_VIEWS=844x390 QA_FAST=1 QA_FORM=six QA_MEET=2137
node scripts/fleet/check-rides.cjs "$QA_ROOT" > "$QA_ROOT/rides.json"
python3 scripts/fleet/platform-digits.py "$QA_ROOT" > "$QA_ROOT/platform-digits.csv"
export QA_PLATFORM_DIGITS="$QA_ROOT/platform-digits.csv"
QA_PLATES="$QA_ROOT/plates" node scripts/fleet/ride-plates.cjs
```

- 最初の3本は通常試走。メニューを選んでから力行・惰行・制動、カメラ切替、次駅での戸閉までをキーボードまたはタッチで進める。撮影中もゲーム内の時計は動く。岸和田と春木の発車後はホームの定点で19・31・50・86・103m通過時を記録する。岸和田発の6両は本線でも力行を切り、惰行中に対向1001Fとすれ違う。
- 6両単独の3例では、車両タブから先頭車の正面、斜め、屋根、側面を開く。正面は＋ボタンを2回、3回押した状態、側面は3回、4回押した状態も撮る。カメラを直接指定した固定撮影と分け、実際の表示領域を記録する。外観プレビューはゲームの仕様で昼・晴れ。選択した時刻・天候が出発後に反映される。
- `QA_BODY_SHOTS=1` は、ホーム定点と離合の操作画面を保存したあとに同じカメラで画面表示を隠した補助写真を追加する。車体やカメラの状態は変えない。操作の成否は元の画面と状態の記録で判断する。
- [ホームからの車番](assets/1000-running-numbers.webp) は、時刻送りを使わない2本の発車後、約31mと50mで撮影を始めた。操作表示を隠した直後の画像から [4つの車番を読む](../../scripts/fleet/platform-digits.py)。画像の左から幅の36〜59%を対象に、橙帯の下端と帯幅をそれぞれ直線に近似し、下の外板に対して暗い画素を探す。幅1〜2pxの連続線は「1」。ほかは真横の拡大から抽出した字形と16×24にそろえて比較する。4字を読んだ後で、運転記録の車番と照合する。2両目の画像だけを3両目と差し替えた複製は、岸和田でも春木でも不一致を検出した。
- [判読結果](1000/platform-digits.csv) の `inkL・inkT` は左上を含み、`inkR・inkB` は右下を含まない。拡大した114×66pxの4枚を元画像と照合し、各画素が7×7pxずつ同じ色で並ぶことを確認した。試走ごとに撮影位置がずれるため、再実行時に対象が画面外または判読保留なら元画像を確認し、別カットの結果と区別する。配布画像はZIPの `captures` を最初の引数、`--rides 展開先/rides` を続く引数にする。
- 下の5本は補助試験。通常の画面で方向、時刻、天候、停車区間、車種、編成長を選ぶ。出発後の一部を時刻送りと制動補助で進める。雨天では縦画面、運転台のワイパーの位置変化、夜間の視認性も調べる。
- [雨のホームでの比較](assets/1000-night.webp) は別に保存した試作と候補の `body-09-clear`、`body-23-arrival-platform` を整数倍で拡大した。比較資料のZIPを展開し、`QA_ROOT=展開先/rides QA_NIGHT_BEFORE=展開先/experiments/night-before QA_PLATES=出力先 node scripts/fleet/ride-plates.cjs night` でこの図を再現できる。貝塚発車前だけはカメラ・停車位置を照合し、左上を0とした座標（151, 420）から90×26画素で差を調べた。RGBの1成分以上で候補が試作より10を超えて明るくなった範囲は（190, 429）〜（212, 434）。雨粒や停車位置の変動があるため、別の実行での合否条件にはしない。
- [試走記録の検査](../../scripts/fleet/check-rides.cjs) は、時刻送り・制動補助の呼び出し回数と対象の秒数を `advances` に記録した試走ログを読む。通常の3本はすべて0、補助の5本は両方とも使っていることを確かめる。各試走について、選択、車両ごとの番号、乗降側、走行中の戸閉、次駅の停止位置・発着、ワイパー、エラー、画像の有無を検査する。単独のケース名を末尾に追加すると、そのケースだけ検査できる。停車位置や実行時間はフレーム間隔で変わるため、JSONを一括でバイト比較しない。

[検査自体のテスト](../../scripts/fleet/test-rides.py) は `python3 scripts/fleet/test-rides.py "$QA_ROOT"` で実行する。試走ごとに一時フォルダーへ画像と記録を複写し、元の記録が通ることを確認してから、発車時刻・車種・車号順・乗降側・走行中の開扉・対向の欠落や自車との重複・負の距離・1m以内に2本・遠方の候補との重複・素材・補助画面・画像寸法・時刻送りの記録を1点ずつ変える。雨天はワイパーが止まった例、通常操作はATSが働いた例と時刻送りを使った例も調べる。引数の末尾に `rain-n` など試験名を付けるとその回に絞れる。

| 試験名 | 出発区間・種別 | 進行方向の編成 | 最初の停車駅 | 対向の確認点 |
|---|---|---|---|---|
| ride-pc、ride-phone | 岸和田→泉佐野・夕方の急行 | 下り6両 | 貝塚 | 6892。自車1002F、対向1001Fを走行中に照合 |
| final-same | 春木→貝塚・夕方の空港急行 | 下り2＋6両 | 岸和田 | 2194。自車の先頭が1702になり、1502と1032が向かい合う |
| station | 泉大津→岸和田・昼の空港急行 | 下り2＋6両 | 春木 | 忠岡で停車中の6824。速度0、1001Fの左扉24か所が開く |
| mix-w | 岸和田→泉佐野・夕方の急行 | 下り8300系2＋1000系6両 | 貝塚 | 走行中の6892。1001が先頭 |
| rain-n | 貝塚→泉大津・夜の急行、雨 | 上り6＋2両 | 岸和田 | 走行中の1727。1501が先頭 |
| mix-n | 泉大津→堺・夕方の急行 | 上り1000系6＋8300系2両 | 羽衣 | 1717。9510から9501まで9000系4＋4両 |
| six-n | 岸和田→泉大津・昼の空港急行 | 上り6両 | 春木 | 2137。9512から9511まで9000系6両 |

### 試走した8例の記録

最初の3例は時刻送りと制動補助がいずれも0回。残る5例は発車と次駅の戸閉を含む補助試験。各行の速度は、対向列車を記録した時点の自車・相手の順。距離差は対象列車の計算位置と描画された先頭車の中心を比較した値で、列車同士の間隔ではない。

| 試験 | 操作 | 自車／相手（km/h） | 距離差（m） | 乗降側と開いた扉 | 停止位置（m） | 定刻差（秒） |
|---|---:|---:|---:|---|---:|---:|
| ride-pc | キー88回 | 72.9／56.0 | 0.142 | 左 → 左、各24か所 | -0.167 | +12.995 |
| ride-phone | タッチ86回 | 73.4／57.0 | 0.158 | 左 → 左、各24か所 | -0.147 | +12.740 |
| final-same | タッチ106回 | 61.0／95.0 | 0.066 | 左 → 右、各32か所 | -0.158 | +0.518 |
| station | タッチ44回 | 80.9／0.0 | 0.000 | 左 → 左、各32か所 | -1.769 | +5.755 |
| mix-w | タッチ41回 | 65.7／54.0 | 0.002 | 左 → 左、各32か所 | -1.788 | +3.886 |
| rain-n | タッチ44回 | 60.6／71.0 | 0.312 | 左 → 右、各32か所 | -1.786 | +13.942 |
| mix-n | タッチ44回 | 63.8／70.0 | 0.030 | 左 → 左、各32か所 | -1.776 | +4.917 |
| six-n | タッチ41回 | 32.3／44.0 | 0.134 | 左 → 左、各24か所 | -1.789 | +5.514 |

操作回数は走行中と停車中の力行・制動・視点切替などの入力の合計。メニュー選択や時刻送りの回数は含めていない。停止位置は負が手前、正が行き過ぎ。定刻差は負が早着、正が遅れ。補助試験の停止位置は補助を含む結果で、通常操作の停車精度の評価には用いない。

- 貝塚の雨天では運転台のワイパーの位相が 0.133 から 0.533 に変化した。画面の左右位置も画像で確認した。晴天の試走は全例で運転台のワイパーが停止していた。
- 忠岡の6824列車は速度0。自車の通過時、1001Fの左側に各車4か所、合計24か所の開いた扉を確認した。
- 6892列車の照合では、ride-pc で1001Fの6両を逆順に並べた別の列車も描画の対象になっていた。そちらの先頭車の中心は、6892列車から約1,331m離れていた。画面の中に2本が同時に見えたという意味ではない。計算位置から1m以内の1本を選び、車号順を照合した。自車は1002Fで、どちらとも重ならない。

試走8例はいずれも検査に通った。記録や画像に1点ずつ誤りを加えた複製119例では、すべての誤りを検出できた。

### 読込と記録の残し方

8例すべてでGLB 45件とPNG 1件の読込を確認し、合計354枚を記録した。表には成功した試走の開始前または上下切替時の再読込も含めた。エラーのままの走行は除外した。[各例の画質・列番・車号・操作・時刻送り・描画量の記録](1000/rides.json) も参照。

| 試験 | 開始前の再読込 | 画像 | 時刻送りの回数 | うち制動補助あり |
|---|---:|---:|---:|---:|
| ride-pc | 1 | 54 | 0 | 0 |
| ride-phone | 1 | 54 | 0 | 0 |
| final-same | 1 | 48 | 0 | 0 |
| station | 1 | 40 | 275 | 166 |
| mix-w | 1 | 38 | 244 | 139 |
| rain-n | 1 | 39 | 252 | 149 |
| mix-n | 1 | 38 | 296 | 188 |
| six-n | 1 | 43 | 225 | 114 |

窓の押縁と車番の最終調整前にも、春木発の下り6両で対向2194列車とすれ違った。岸和田の停止位置はPCで-0.147m、横画面で-0.169m。どちらも戸閉まで確認した。上表の8例からは除外した。最終版の6両では、移動中の別の1000系とすれ違う岸和田発の区間を選んだ。

車番の反射を直す前にも、夜の雨の中を走る上り、忠岡の停車列車と並ぶ下り、春木発の下り8両を試走した。夜のホームで前面の数字が青帯に沈んだため、反射を調整して撮り直した。比較用の試作3本は上表の本数に含めていない。

反射の調整後、床下の機器箱を修正する前に行った雨天上り、忠岡の停車列車、混結下りの補助試験3本も集計から外した。上の8例はすべて台車と屋上機器まで直した後の結果。

台車とパンタグラフの最終調整前には、PCでの準備中にGLBの読込が3回完了しなかった。続く横画面で46件すべてを読み込み、岸和田の戸閉まで記録した後、形状修正のためその試走と途中の軽量固定撮影を打ち切った。上の表ではいずれも数えていない。

床下修正後の試走でも開始前の読込に失敗した回がある。ride-pc（3回）でGLB 45件が読込失敗となり、開始画面で停止した。これらは試走本数にも開始前の再読込表にも含めていない。ゲームの読込制限は20秒のまま。

予備試験で雨天上りと6両上りがそれぞれ3回の読込で成功せず、簡易モデルへの切替を検出した。負荷の高い検査環境で発生したもので、原因の切り分けや実機性能の判定はしていない。ゲームの読込制限を変えず、再試験で素材が揃ったことを確認してから撮影した。

### 確認用資料の開き方

配布する検査用ZIPをフォルダごと展開する。`frames.html` から固定撮影1,836枚と上の試走354枚、合計2,190枚を原寸で開ける。撮影時のファイル名、ZIP内の保存先、各PNGのSHA-256、幅と高さは `frames.csv` に記録した。同じ画像は1つの保存先を共有する。16両を車番で選び直す場合は `1000-inspect.html` を開く。

Python 3で `python3 workflow/restore-frames.py` を実行すると、展開した各PNGの内容を検証できる。`--restore` を指定すると、重複のため省略された撮影時のファイル名でも画像を複写する。復元後は `captures` を固定撮影の、`rides` を試走の `QA_ROOT` に指定して解析用の検査を再実行できる。撮影のやり直しは新しい保存先で行う。

### 車両タブと試走の画像

[![同形式の8両と8300系混結の選択](assets/1000-menu.webp)](assets/1000-menu.webp)

[![和歌山市方の1502と難波方の1002を＋ボタンで比較](assets/1000-zoom.webp)](assets/1000-zoom.webp)

[![縦画面での車両タブと編成表示](assets/1000-portrait.webp)](assets/1000-portrait.webp)

[![岸和田発の下り6両をPCと横画面で操作](assets/1000-drive.webp)](assets/1000-drive.webp)

[![春木のホームと岸和田到着時の8両](assets/1000-platform.webp)](assets/1000-platform.webp)

[![走行中と停車中の列車に並ぶ補助試験](assets/1000-pass.webp)](assets/1000-pass.webp)

[![雨天上りのワイパー、離合と停車](assets/1000-rain.webp)](assets/1000-rain.webp)
