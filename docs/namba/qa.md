# なんば〜新今宮を走って比べる

比較するのは `249f8edfa39d7e8a2853ac66241a10cf766485c0` から起動した公開版相当と、作業ブランチの同じ区間。中間版 `a8f568a` は着手点。[写真台帳と生成手順](README.md)、[変更理由と試作の記録](decisions.md)も参照。

## 準備

リポジトリにある実際の `assets` を両方の作業ツリーで使用する。別のディレクトリへシンボリックリンクすると、開発サーバーの配信範囲外になり音声が403を返すことがある。依存はロックファイル通りに入れる。撮影は Python 3、Playwright、Chromium、屋根の数値検査は NumPy と Pillow を使う。ローカルで比較できるよう `cache.py` がゲームのCC0モデルと配色用PNGだけをキャッシュする。配布する自作モデルや音声はローカルサーバーから直接読む。

```sh
git worktree add --detach ../namba-reference 249f8edfa39d7e8a2853ac66241a10cf766485c0
(cd ../namba-reference && npm ci --ignore-scripts)
npm ci --ignore-scripts
export CHROMIUM=/usr/bin/chromium
export QA_OUT="$PWD/out/namba"
export QA_CACHE="$PWD/out/cc0"
python3 tools/namba/cache.py
```

公開版相当と候補のサーバーを別の端末で起動する。比較が済むまで両方の `src`、`assets` と撮影用スクリプトを固定する。

```sh
(cd ../namba-reference && npm run dev -- --host 127.0.0.1 --strictPort --port 5770)
```

```sh
npm run dev -- --host 127.0.0.1 --strictPort --port 5771
```

## 利用者と同じ入口からの確認

以下のコマンドは候補側のルートで実行する。`matrix.py` は `--run` を省くと収録済みの記録を読む。`--only pc-down 393-down` などで実行対象を絞れる。撮り直しは別の `--tag` を使い、前回の記録と混ぜない。

```sh
python3 tools/namba/matrix.py entry ride reduced roof fixed --tag public --port 5770 --run
python3 tools/namba/matrix.py entry ride reduced roof fixed --tag candidate --port 5771 --run --lod --reference public
python3 tools/namba/matrix.py cameras fallback --tag candidate --port 5771 --run
python3 tools/namba/compare_test.py "$QA_OUT/public/pc-down"
```

|組|操作と目的|
|---|---|
|`entry`|初期ストレージからTOP→南海本線→コース、区間、種別→開始。PC 1100×650、393×798、320×690、横844×390。クリックまたはタップ、戸閉、ノッチの往復、速度計、5視点の切替、走行、停車、結果、リプレイ。|
|`ride`|昼の上下、夕方、夜雨、高画質、浜寺公園→諏訪ノ森、原本8の停止誤差に合わせた新今宮の全景。|
|`reduced`|画面幅は320と横844のまま、描画バッファを0.75倍にした補助検査。等倍での検査と混ぜない。|
|`roof`|幅320の等倍で、晴天と夜雨の停車中に上屋を検査。|
|`fixed`|実車窓、地図、地上、上空、橋の下面などの補助視点。営業運転で選択できる視点とは別集計。|
|`cameras`|位置を修正した外部カメラを上下で確認。視点の変化を見る検査なので、異なる位置の画像を同一構図の比較には数えない。|
|`fallback`|候補側で専用GLBだけを意図的に壊して従来形状で走行。通常の読み込み試験とは別に扱う。|

`entry` は入力部を実際に操作する。`ride` などの反復では保存設定を固定して同じTOPから開始し、開始後の加減速には既存の開発用運転支援を使う。主ループを50 msずつ進め、撮影しないフレームのGPU描画を省く。進行、駅イベント、列車、カメラ更新はゲームのもの。`photo-downphoto8` は運動計算のコピーで惰行とブレーキ時機を選び、実列車にはノッチだけを与える。停止位置を書き換えない。別途、時刻・保存設定・描画ループに介入しない本番ビルドでも確認する。

```sh
npm run build
python3 tools/namba/built.py built 320
```

`built.py` は `dist` を `/densha-one-station/` で一時配信する。開発専用グローバルがないことを確認し、TOPから乗務を開始して戸閉後に加速させる。区間全体の定時運転は上の走行試験で扱う。

## 同一条件かを判定する

- `stats.json` に実際のコースID、発着、列番、編成、時刻、天候、画質、影の解像度、配信モデル名、各画面の先頭位置・カメラ位置・向き・画角・モード・基準物の投影座標を記録する。ファイル名の `short` は開始前の保存値、`lite` は撮影箇所の絞り込みであり、採否は記録されたコースと、実際に取得できたアセットで決める。乗務開始時の選択確定時に、保存値が通し運転のコースへ変わる場合がある。
- `journey.json` は走行中の標本と停車などのイベント。前後で標本、順序、駅間、扉状態が変われば棄却する。外部カメラの距離を列車先頭と視点から再計算し、注視方向も検査する。比較対象の両方で同じ撮影ミスをしても、列車だけが進んで視点が駅に残る画像は通さない。`compare_test.py` が不一致の例を作り、誤って受け付けないことを試す。
- `comparison.json` は、実際に照合した画面のPNGハッシュと描画量を持つ。画像が変わったことは品質向上を意味しない。原本、公開版、候補の目視判定が必要。`entry` の視点切替のうち、なんばの屋根に入っていた2つの視点の座標差は別欄に出力する。操作と列車の状態はここでも照合する。
- 屋根の検査は `station2` の目線を基準に時刻と姿勢を固定し、奥行135 m換算で0.09画素刻みに左右3点ずつ再描画する。上屋3列の雨樋から軒先までを実際の駅座標から投影し、周囲1画素を除いた内部を計測する。候補では36区画の実配置を2 mmの許容差で照合する。元位置での再現、同じ位置で不透明物の描画順を反転したときの差、視点移動中に20階調超の明暗変化が何度反転したかを `roof-analysis.json` に記録する。投影領域には手前の線材も含まれる。点滅が全く起きないことを全ての画角・端末について保証する試験ではない。

撮影だけでは判別できない停車点・番線・ドア側の差は、配布時の全経路と種別適用後のデータを比較する。データから除外するのは、なんばと新今宮をともに含む経路の自動生成を抑える敷地指定 `reserved` だけ。運行用の構造体そのものを書き換えず、朝・昼・夕・夜の選択肢と実ダイヤも照合する。

```sh
node tools/namba/operations.mjs ../namba-reference
```

## 写真に合わせた視点で測る

比較対象の両方とも上の手順で撮影し、`fixed` の照合に通った候補版で行う。Python 3.10 以上を使用する。

```sh
python3 tools/namba/projection.py "$QA_OUT/candidate" "$QA_OUT/survey"
```

撮影と同じ経路・サザンでワールドを再構築し、配置済み部品の変換行列とレール頭部の中心線を取り出す。Python 側は撮影時の視点位置、クォータニオン、解像度、画角、画面のシフトを読み、透視投影と平行投影を区別する。画面内の基準物をブラウザーが記録した座標に投影し直してから、以下を測る。

- 原本1と2は 2048 × 922 の中央の窓。先端床、柱脚とレール頭、梁の位置を測る。レール頭は描画用の左右の面の中点をつなぎ、指定した画像の行で切る。梁は各スパンを中央の列で切る。床は実メッシュの先端と、接合部から手前へ伸びる既存の直線縁を使う。
- 原本3〜7は各 922 × 2048。平行投影の画面の方位と縮尺を決めるために使った点のうち、手で読んだ縮小図の内部にある点を再計算する。画面外または隣の画像との境界にあった2点を数えない。ここでの m は画像の縮尺からの換算。地上の測量による検証値ではない。
- 映画館の南面と公式俯瞰は、JERDE の図面上で選んだ角を配布用 GLB の頂点で探す。その位置をブラウザーの目線に投影する。南面は元の写真を読んだ 377 × 503、俯瞰は 762 × 799 にそろえる。

写真との対応点を見てから画角を合わせているため、これらの差は構図を再現できた範囲を示す。目線の高さや実物の建物の寸法を独立に保証しない。測定値に合わせるために通常の運転台や停車位置を変えない。

## 実際のモデルを使った断面検査

`tools/namba/world.mjs` は `scripts/check-clearance.ts` と同じゲームの組立処理に、配布用GLB、植生、座席を読み込む検査を追加する。サーバーの描画や保存設定の反映は別途、上の走行試験で検査する。

```sh
export OUT="$QA_OUT/sections"
python3 tools/namba/roots.py --run "$OUT"
# ゲーム内部の namba は堺→なんば、namba-up はなんば→堺
(
  set -e
  unset ROOTS NO_GAUGE
  export STRICT=1 PAIRS=1 WALKS=1 SHELTERS=1 ENDS=1 TIES=1 SWEEP=1 REPLAY=1 DEVICES=1 SWEEP_STEP=.24
  for r in namba namba-up namba-izumisano izumisano-namba namba-kishiwada-up kishiwada-namba airport-namba airport-namba-up; do
    first=southern
    services='local express airport southern limited'
    case "$r" in
      airport-*) first=limited; services='airport limited' ;;
      kishiwada-namba) services="$services semiExpress" ;;
    esac
    for service in $services; do
      skip=1
      case "$r/$service" in namba/southern|namba-up/southern) skip='' ;; esac
      LITE='' NO_RAIL="$skip" node tools/namba/world.mjs "$r" "$service"
    done
    LITE=1 NO_RAIL=1 node tools/namba/world.mjs "$r" "$first"
  done
)
```

全35組の種別・経路と各経路で1種別ずつの軽量版、計43組。車体の通過空間と架線の貫通を全組で調べ、堺〜なんばの上下サザン通常版では既存の広い検査枠（`rail`）も記録する。車体は後述の高さ別の近似。対向列車・留置車やパンタグラフ自体の動きをこの検査で再現することはできない。

- `ENDS` はなんばの先端9面の実メッシュを線路座標へ戻す。三角形の頂点に加え、旧ホーム端 s=9775 と路盤から1.53 mの高さで辺を切り、既存床の横限界1.51 m、旧端より前の1.55 m、手すりなど上部の1.90 mに対する最小値を調べる。変換行列の単精度誤差には3 mmの許容を設ける。
- 同時に `ballast` で線路間の連続道床も調べる。全三角形の向きと辺の共有数に加え、両端各2 mのすり付けを除いて0.5 m間隔で線路直角方向に切り、隙間や重なりがないことと、最外軌道の両側0.7 mまでの範囲の高さを確認する。床版上面は軌道基準から0.02 m、既存の個別の道床はおよそ0.22 m。駅の屋根や高架の側溝、JRの道床は別の形状。
- `SHELTERS` は新今宮の上屋を対象とする。実配置した36区画の中心と大きな上向き面を取得し、約33 cmごとに線路の横断面を調べる。想定の3列が現れること、端部で列の数が変わること、各線中心から左右1.61 mが屋根板の下に入らないことを照合する。投影面積2.8 m²未満の三角形は対象外。線路を横断する細い支持材や架線は別に検査する。 `roots.py` の各経路でも実行する。
- `WALKS` は新たに描いた30組の横断帯と新今宮の2か所の中央部分を対象とする。端の白線の位置と向きから帯を復元し、全幅3.23 m、白線から0.04〜2.1 mの空間に台座や柵を含む対象物がかからないことを調べる。
- `roots.py` は上下・短区間・岸和田・泉佐野・関西空港直通の8経路を通常・軽量の両方で組み立てる。舗装との照合後に残った幹・葉・遠景・庭園の広い樹冠を敷地別に探し、根元の座標をGLBと駅の直線部の両方に戻す。曲線の左右で最寄りの軌道上の距離がずれる場合があるため、軌道上への投影結果は別に表示する。樹木の表示切替は、ゲーム本体の道路索引を使ったままフレームの送信先だけを分け、近景と遠景が重ならないことと14 mの切替幅を確認する。
- 候補版の撮影に `--lod` を付けると通常のブラウザーでも、この照合用の関数が描画場面の植栽を検査する。各経路の `beds.json` に実際の幹、葉、樹冠の位置を保存。浜寺、意図的な読み込み失敗、時間計測は対象外。画面の移動を伴う建物の検査はPCと幅393の固定視点撮影後に限り、`lod.json` に記録する。
- `shapes` は歩道と車道を区別し、車道面から0.23〜3.5 mを検査する。道路中心の90%に加えて残る両端も別に確認。`pairs` は異なる構造物に属する三角形の貫通検査。ホームの支持点、天井からの吊り材、駐車場の水平面に取り付けた設備の脚は区別して記録する。別の閉じた形状が完全に内包された場合は面同士が交差しないので、柱脚や高架下の店は目視も行う。
- `gauge` は高さで幅が変わる車体と、JR側の列車・架線、高速道路の下面を検査する。`rail` は既存検査で構内のホーム縁も拾うため、公開版の結果に対応する距離と高さを別に記録する。既存検査そのものの閾値には触れない。
- `SWEEP` は車窓・車外の代表点と視線、`REPLAY` は追走などの再生視点も検査する。`DEVICES` で1100×650、320×690、393×798、844×390のそれぞれに対して5視点とリプレイを調べる。 `TIES` は枕木の面の向き、分岐内の鋼材の横位置、視野外の線路面を調べる。 `--lod` はPCと幅393の固定撮影の後で、実際のアセットの表示距離を内外から横切り、14 mの切替幅を調べる。

## 公開版の建築限界検査との照合

両方の作業ツリーにあるゲーム自身の `scripts/check-clearance.ts` を使う。公開版から起動するときも検査を追加する側は候補版の `world.mjs` にそろえる。各作業ツリーの `src` を参照し、その作業ツリーにある GLB の座標を使う。通常の描画用画像はデコードせず、検査用に形状を読む。`--reference` では候補の模型を対象とした検査を実行せず、旧版の北側キットを読み込んだことを確認する。

```sh
(
  set -e
  candidate="$PWD"
  for r in namba namba-up; do
    (cd ../namba-reference && OUT="$QA_OUT/released" STRICT=1 BAND=1 node "$candidate/tools/namba/world.mjs" "$r" southern --reference)
    BAND=only node tools/namba/world.mjs "$r" southern
  done
  python3 tools/namba/contacts.py "$QA_OUT/released" "$QA_OUT/sections"
)
```

`contacts.py` は検出された全件の物体名・色・線路・始終点・最短距離・上下端・標本数を照合し、変更前後のどちらかだけに現れた記録を `*-contacts.json` に残す。変更箇所がなんば駅の指定した部品と範囲内に限られることを確かめる。成功しても既存の幅1.55 mの判定への接触は残る。

従来の検査は中心軸に近い標本を20 m角の隣り合う格子から探す。横に広い構内では、外側の番線の標本を全て拾えるとは限らない。`BAND` は軸との距離で除外せず、公開版と候補版に共通の直線部、s=9788〜10032で9面の上向きの床を直接切る。0.2 m刻みで8本の軌道の左右を測る。先端の斜辺は別途 `ENDS` で検査する。

## 描画負荷の比較

UI操作を繰り返しながら採った処理時間をFPSの代わりに使わない。時間を測るときは同時のビルド、他の撮影と監査を止め、同じChromium・描画バックエンドで順に実行する。

```sh
python3 tools/namba/matrix.py timing --tag public --port 5770 --run
python3 tools/namba/matrix.py timing --tag candidate --port 5771 --run --reference public
NM_BANDS=1 NM_PARITY=origin,switch,gardens,station2 python3 tools/namba/run.py 5771 rail-check pc downmeasure
```

`*-profile.json` に、実際の画質設定とカメラのまま1回の描画内訳、ウォームアップ3回の後の20回の測定値を保存する。提出終了までの時間と、1画素を読み戻して描画の完了を待った時間を区別する。カメラ、運動、時刻はこの間だけ凍結する。`*-parity.json` は画面外の線路の除外を一時解除した画像と、解除を戻した画像の差。描画後に元の描画範囲へ戻っているかも検査する。

## 照合済みの画像をまとめる

同じビルドを収録したコミットを指定する。収録後に別のビルドへ変更した場合は `git rev-parse HEAD` をそのまま使わない。

```sh
python3 tools/namba/review.py "$QA_OUT/namba-review" "$CAPTURE_COMMIT"
python3 tools/namba/review_test.py "$QA_OUT/namba-review"
python3 tools/namba/boards.py "$QA_OUT/namba-review" "$QA_OUT/namba-boards"
```

`review.py` は元の撮影記録同士を再照合し、実際に対になった無加工PNG、画面ごとのメタデータ、一覧表、比較用HTMLを新しいフォルダーとZIPに書き出す。外部の写真や地図は含めない。原寸画像を一覧表のハッシュで検査できる。`review_test.py` はローカルのHTTPサーバーで同じフォルダーを開き、画像の寸法、地点選択、境界線・左右並列・単独表示の切り替え、表示幅1320 / 393 / 320 / 横向き844でのはみ出しを検査する。

一部の運転画面は「運転情報と操作ボタンを表示」を選ぶと同時点のHUD付きの画像へ切り替わる。PNGへのリンクとスライダーも一緒に切り替える。`boards.py` は撮影データが揃った比較集からPNGの抜粋を9枚作る。元の画面の比率を保つ。浜寺との比較だけは左右とも候補版で、異なる列車と場所を使う。書き出しにはChromiumと日本語フォント（Noto Sans CJK JP）を使用する。
