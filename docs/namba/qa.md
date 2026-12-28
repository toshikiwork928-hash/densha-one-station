# なんば〜新今宮を走って比べる

比較するのは `249f8edfa39d7e8a2853ac66241a10cf766485c0` から起動した公開版相当と、作業ブランチの同じ区間。中間版 `a8f568a` は着手点。[写真台帳と生成手順](README.md)、[変更理由と試作の記録](decisions.md)も参照。

実施した範囲、版ごとの測定値、結果が一致しなかった条件は[検収記録](results.md)を参照。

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

音声の403が解消したかは `python3 tools/namba/audio.py --dev 5770 5771` で検査する。ゲームが乗務時に要求する5本と、全ファイルを直接読み出す検査を区別する。後者は6本のそれぞれで全体の200、1,024〜4,095バイトの部分取得の206、ヘッダーと内容を原本と照合する。公開版相当、候補の順で `npm run build` 後に `npm run preview -- --host 127.0.0.1 --strictPort --port 5782` と、同様にポート5783を起動すれば、次でビルド出力も含めて検査できる。

```sh
python3 tools/namba/audio.py --dev 5770 5771 --preview 5782 5783
```

## 利用者と同じ入口からの確認

以下のコマンドは候補側のルートで実行する。`matrix.py` は `--run` を省くと収録済みの記録を読む。`--only pc-down 393-down` などで実行対象を絞れる。撮り直しは別の `--tag` を使い、前回の記録と混ぜない。

```sh
python3 tools/namba/matrix.py entry ride reduced roof fixed crossings front --tag public --port 5770 --run
python3 tools/namba/matrix.py entry ride reduced roof fixed crossings front --tag candidate --port 5771 --run --lod --reference public
python3 tools/namba/matrix.py cameras fallback --tag candidate --port 5771 --run
python3 tools/namba/compare_test.py "$QA_OUT/public/pc-down" \
  "$QA_OUT/candidate/pc-hamadera" "$QA_OUT/candidate/393-hamadera"
```

|組|操作と目的|
|---|---|
|`entry`|初期ストレージからTOP→南海本線→コース、区間、種別→開始。PC 1100×650、393×798、320×690、横844×390。クリックまたはタップ、戸閉、ノッチの往復、速度計、5視点の切替、走行、停車、結果、リプレイ。|
|`ride`|昼の上下、夕方、夜雨、高画質、浜寺公園→諏訪ノ森、原本8の停止誤差に合わせた新今宮の全景。|
|`crossings`|浜寺公園→諏訪ノ森は阪堺跨線橋、3号踏切の順、逆向きは3号踏切、跨線橋の順。橋の手前32 mと踏切の手前68 mを目安に運転台で撮り、路線座標と実画面で確かめる。|
|`reduced`|画面幅は320と横844のまま、描画バッファを0.75倍にした補助検査。等倍での検査と混ぜない。|
|`roof`|幅320の等倍で、晴天と夜雨の停車中に上屋を検査。|
|`front`|PCと幅393で、始発から編成全景を選ぶ。停車中、約8 m・42 m・91 m発車後、新今宮への進入を比べる。|
|`fixed`|実車窓、地図、地上、上空、橋の下面などの補助視点。営業運転で選択できる視点とは別集計。|
|`cameras`|位置を修正した外部カメラを上下で確認。視点の変化を見る検査なので、異なる位置の画像を同一構図の比較には数えない。|
|`fallback`|候補側で専用GLBだけを意図的に壊して従来形状で走行。通常の読み込み試験とは別に扱う。|

`entry` は入力部を実際に操作する。`ride` などの反復では保存設定を固定して同じTOPから開始し、開始後の加減速には既存の開発用運転支援を使う。主ループを50 msずつ進め、撮影しないフレームではメインカメラの描画だけを省く。雨の遮蔽用画像は描画し、画面表示を省いた間だけ12回に1回、その1画素を読んで実行待ちの蓄積を防ぐ。別の端末でも同じ撮影にするため乱数の初期値を固定する。ソフトウェア描画での読み込み用に外部GLBの待ち時間を撮影環境でのみ20秒から240秒に延ばす。駅と街区の圧縮GLBにある12秒の制限は変更しない。進行、駅イベント、列車、カメラ更新はゲームのもの。`photo-downphoto8` は運動計算のコピーで惰行とブレーキ時機を選び、実列車にはノッチだけを与える。停止位置を書き換えない。別途、時刻・保存設定・描画ループに介入しない本番ビルドでも確認する。

```sh
npm run build
(cd ../namba-reference && npm run build)
for width in 320 393 1100; do
  NM_RELEASE_DIST="$PWD/../namba-reference/dist" NM_RAF=30 python3 tools/namba/built.py built-public "$width"
  NM_RAF=30 python3 tools/namba/built.py built "$width"
done
```

`built.py` は `dist` を `/densha-one-station/` で一時配信する。開発専用グローバルがないことを確認し、TOPから乗務を開始して戸閉後に加速させる。区間全体の定時運転は上の走行試験で扱う。`NM_RAF` を付けるとP3の走行中、3回の予備フレームの後に指定回数の `requestAnimationFrame` 間隔を記録する。読み取った時刻と残距離は `built.json` に残す。[計測値](production.csv)の `sample` は測定開始後の通番で、`interval_ms` は `animationFrames.times` の隣り合う2時刻の差。開始・終了時の時計と残距離は各30回で共通。実走時の端末負荷を含み、同じ位置での繰り返し測定とは区別する。

## 同一条件かを判定する

浜寺公園→諏訪ノ森も、通常の選択画面から乗る。ゲームはこの普通車6832列車を泉佐野→なんばの内部経路に割り当てる。経路全体の組み立てが運転区間の選択より先なので、候補版では浜寺となんばの両GLBの受信を確認する。浜寺の街区は全画面、阪堺の橋は `ride` の全画面と `crossings` での橋の手前で実際に描画されたことを検査する。さらに通常版では近景も含まれ、なんばの部品は描画されないことを確かめる。公開版と候補版で浜寺の部品名と描画回数も照合する。

- `stats.json` に実際のコースID、発着、列番、編成、時刻、天候、画質、影の解像度、配信モデル名、各画面の先頭位置・カメラ位置・向き・画角・モード・基準物の投影座標を記録する。ファイル名の `short` は開始前の保存値、`lite` は撮影箇所の絞り込みであり、採否は記録されたコースと、実際に取得できたアセットで決める。乗務開始時の選択確定時に、保存値が通し運転のコースへ変わる場合がある。
- `journey.json` は走行中の標本と停車などのイベント。前後で標本、順序、駅間、扉状態が変われば棄却する。外部カメラの距離を列車先頭と視点から再計算し、注視方向も検査する。比較対象の両方で同じ撮影ミスをしても、列車だけが進んで視点が駅に残る画像は通さない。`compare_test.py` が不一致の例を作り、誤って受け付けないことを試す。
- `entry` では、ノッチ操作中にカメラを1・2・3・4・0と順に切り替える操作テストと、その後に走行して記録する画像を分ける。なんば発の1と2は桁の下で視点を移したので、切替時の状態を `manualCameraChanges` に記録し、比較画像からは外す。撮影した画像には他と同じ全座標の照合を適用する。比較集のテストでは変更された1・2を意図的に入れ、両方とも拒否することを確かめる。
- `comparison.json` は、実際に照合した画面のPNGハッシュと描画量を持つ。画像が変わったことは品質向上を意味しない。原本、公開版、候補の目視判定が必要。`entry` の視点切替のうち、なんばの屋根に入っていた2つの視点の座標差は別欄に出力する。操作と列車の状態はここでも照合する。
- `lighting.js` で新今宮の上屋と床面の明かりを駅座標で照合する。新設時には36組の中心・幅・長さ、既存の蛍光灯の重複がないこと、列車が近くにあるときの点光源2灯の位置を検査する。下りの通常走行では新今宮到着直前の `arrival` で調べる。負荷測定はこの画面を通過するので、同じ駅に停車中の `station2` で調べる。専用モデルが読めないときは従来の蛍光灯と光だまりが両方残ることを確認する。
- 屋根の検査は `station2` の目線を基準に時刻と姿勢を固定し、奥行135 m換算で0.09画素刻みに左右3点ずつ再描画する。上屋3列の雨樋から軒先までを実際の駅座標から投影し、周囲1画素を除いた内部を計測する。候補では36区画の実配置を2 mmの許容差で照合する。元位置での再現、同じ位置で不透明物の描画順を反転したときの差、視点移動中に20階調超の明暗変化が何度反転したかを `roof-analysis.json` に記録する。投影領域には手前の線材も含まれる。点滅が全く起きないことを全ての画角・端末について保証する試験ではない。

撮影だけでは判別できない停車点・番線・ドア側の差は、配布時の全経路と種別適用後のデータを比較する。データから除外するのは、なんばと新今宮をともに含む経路の自動生成を抑える敷地指定 `reserved` だけ。運行用の構造体そのものを書き換えず、朝・昼・夕・夜の選択肢と実ダイヤも照合する。

```sh
node tools/namba/operations.mjs ../namba-reference
```

道路の検査は `npm run verify:street-network`。旧版では空港直通の2経路に入る際に `buildAirportApproach` の `scene.add` で停止する。検査コードに Three.js の場面を用意し、取付道路が実際に作られることも検査する。公開版にも同じ検査コードを用いて、公開版のソースは変更せずに確認できる。

```sh
npm run verify:street-network
(
  set -e
  test_file="$PWD/scripts/verify-street-network.ts"
  cd ../namba-reference/scripts
  ../node_modules/.bin/esbuild --loader=ts --bundle --platform=node --format=esm \
    --external:three --loader:.css=empty --outfile=../node_modules/.cache/street-control-namba.mjs \
    --log-level=warning < "$test_file"
  cd ..
  node node_modules/.cache/street-control-namba.mjs
)
```

駅と敷地は上下線と2段階の部品で調べる。従来の本数の検査は西側を後退させる前の平面を想定していた。今は9列の柱位置と太さ、前端7か所、斜材3か所、天井の84区画を基準座標に戻し、使い回しを許さず1点ずつ図面と突き合わせる。表示の違いを見つけるには、総数が同じで位置が違う場合も検出する必要がある。

```sh
for route in namba namba-up; do
  node tools/north/sites.mjs "$route"
  LITE=1 node tools/north/sites.mjs "$route"
done
node tools/north/inspect-roads.mjs --strict namba namba-up
```

## 区間外の住宅・公園・街路樹

なんばを含む8経路が対象。通常と軽量を同じ画質同士で比較する。植栽監査と同じ組立を使うため、両方の作業ツリーに実際の地図とGLBを置く。画面描画と画像の復号は省いたCPU上の検査。位置照合の境界は堺基準8,240 m。道路は境界をまたぐため、街路樹は道路の先頭ではなく植栽候補点で判定する。

```sh
set -e
for quality in pc low; do
  node --expose-gc tools/namba/lottery.mjs reference ../namba-reference "$QA_OUT/town" "$quality"
  node --expose-gc tools/namba/lottery.mjs check . "$QA_OUT/town" "$quality"
  WITHOUT_HAMADERA=1 node --expose-gc tools/namba/lottery.mjs reference ../namba-reference "$QA_OUT/town" "$quality"
  WITHOUT_HAMADERA=1 node --expose-gc tools/namba/lottery.mjs check . "$QA_OUT/town" "$quality"
  bash tools/vegetation/audit.sh "$quality" >"$QA_OUT/$quality.jsonl"
done
bash tools/vegetation/lod.sh
python3 tools/koya/verify.py
```

`reference` で公開時の住宅候補・建物・植栽点・樹木の配置入力を順序も含めて記録し、`check` が一致を検査する。比較するのは各配列の件数と内容のハッシュ、住宅抽選・外壁・公園・街路で実際に使った乱数列と樹種・向きの選択後の共有乱数の続き。樹木には植栽点に加えてモデルの寸法と向き、倍率を含める。モデルの選択後、植え付け処理の手前で測るため、描画された樹木の本数とは区別する。全経路の地図・植栽監査の集計は[植栽の再現手順](../vegetation/README.md)に従い、2つのJSONLと既存の除外台帳を一緒に検査する。

`WITHOUT_HAMADERA=1` は接続する6経路で浜寺の組み立てを省き、既存の代替敷地で同じ照合を行う。通常時と代替時を別々に記録する。

次は抽選表を再生成するときに使う。`local` は区間分割のない状態で今回の駅周辺を生成し、`write` は上の `reference` と合わせて `src/world/north/namba-streams.json` に両側の抽選回数と植栽枠だけを書き出す。資料や配置座標は含まない。地図や生成順を変えたときは再生成後にも両品質で `check` する。検査用の出力先は版ごとに分ける。

```sh
node --expose-gc tools/namba/lottery.mjs local . "$QA_OUT/town" pc
WITHOUT_HAMADERA=1 node --expose-gc tools/namba/lottery.mjs local . "$QA_OUT/town" pc
node --expose-gc tools/namba/lottery.mjs write . "$QA_OUT/town" pc
```

### 同じ道路で柱の間隔と上部の機器を比べる

`lottery.mjs` は同じ出力フォルダーに `.json.poles` も保存する。従来の道路から生じた配電柱の候補を、最終的に孤立して非表示になる分も含めて数える。経路上の位置、横位置、3軸座標と前の柱の位置はメートル、向きはラジアンで小数点以下6桁に丸め、配電柱の色と変圧器を選ぶ番号の4による余りも比較する。再生成では公開版の通常品質で得た候補数の差だけを `namba-streams.json` の `poles` に加える。

新今宮の西は元の街路のうち、進入できる最初の地点から合流地点までの長さを使う。元の線分を3 m以内で区切ると82区間。通行できる51区間分を反映すれば、次に柱を調べる位置が合流地点の27.4876 m先になる。線路、高架、敷地、他の柱といった元の設置条件の検査は引き続き行う。

付随する固定視点の取り直しの要否は `pole_views.py` で調べる。配電柱を修正する前に撮ったPCの固定視点だけが対象。先の版 `b8a1278` と現行の各候補を220 mごとのグループに分け、電線は一つ前の柱まで含める。柱と電線を含む最大の箱の中心を使うと誤差が出るので、箱のどこに実際の中心があってもよいよう最近接点を使い、箱の対角線の半分と表示距離230 mを差し引く。新旧どちらかが0.5 mを切るか、1画面でも判定できないセッションは再撮影する。移動する視点や別の品質の代替には使わない。ここで `before` が作るのはこの検査用の比較元だけで、公開版と照合する `reference` や `check` とは別。

```sh
git worktree add --detach ../namba-before-poles b8a1278abd4cde361e8b323f2f1f67a1cf4f70f3
(cd ../namba-before-poles && npm ci --ignore-scripts)
node --expose-gc tools/namba/lottery.mjs before ../namba-before-poles "$QA_OUT/earlier" pc namba-izumisano izumisano-namba
python3 tools/namba/pole_views.py "$QA_OUT/earlier" "$QA_OUT/town" "$QA_OUT/pc-before-poles" --csv "$QA_OUT/affected.csv"
```

## 街路の車と通行人、街区と住宅の窓

`lottery.mjs` の後で、住宅や道路に加わる細部を照合する。建物と道路が同じでも、車の色、歩行者の歩幅、窓の絵柄が変わる例があった。対象は同じ8経路と、浜寺の部品がない6経路。品質と読込条件をそれぞれそろえる。次は現在の生成表のまま調べる手順。

```sh
set -e
for omit in 0 1; do
  WITHOUT_HAMADERA="$omit" node --expose-gc tools/namba/appearance.mjs local . "$QA_OUT/looks" pc
  for quality in pc low; do
    WITHOUT_HAMADERA="$omit" node --expose-gc tools/namba/appearance.mjs reference ../namba-reference "$QA_OUT/looks" "$quality"
    WITHOUT_HAMADERA="$omit" node --expose-gc tools/namba/appearance.mjs check . "$QA_OUT/looks" "$quality"
  done
done
```

- 3種類の抽選ごとに、区間内外で入力と消費した乱数の個数・順序・値を照合する。敷地や道路に渡す前の初期値だけを比べると、途中の分岐によるずれが分からない。区間外の基準が公開版の `reference`、区間内は今回の形状で分ける前の `local`。同じ表を両品質で使用する。
- 道路の先頭が堺基準8,240 m以北のとき、車と歩行者を含む1本の経路を区間内として扱う。長さ順に交差を除いた後、道路の最後にホーム1本分の試験入力を加え、道路用の抽選を終えた次の状態も照合する。実際のホーム、乗降客とその制御はこの入力に含めない。
- 専用の建物や設備で置き換えた家は、窓そのものを描かない。バルコニーの有無だけを記録して、カーテンと洗濯物の抽選を同じ順番で進める。検査の窓の件数にはこの印も含む。
- 組立順・街路選択・窓の数を変更した場合は両方の `reference` と `local` の通常版をそろえて `node tools/namba/appearance.mjs write . "$QA_OUT/looks"` で `src/world/north/namba-appearance.json` を作り直す。改めて両品質で `check` する。引数の末尾に経路名を渡せば1経路ずつ実行できる。

## 写真に合わせた視点で測る

比較対象の両方とも上の手順で撮影し、`fixed` の照合に通った候補版で行う。Python 3.10 以上を使用する。

```sh
CONNECTIONS=1 python3 tools/namba/projection.py "$QA_OUT/candidate" "$QA_OUT/survey"
python3 tools/namba/sightlines.py "$QA_OUT/candidate" "$QA_OUT/survey/projection.json"
```

撮影と同じ経路・サザンでワールドを再構築し、配置済み部品の変換行列とレール頭部の中心線を取り出す。Python 側は撮影時の視点位置、クォータニオン、解像度、画角、画面のシフトを読み、透視投影と平行投影を区別する。画面内の基準物をブラウザーが記録した座標に投影し直してから、以下を測る。

- 原本1と2は 2048 × 922 の中央の窓。先端床、柱脚とレール頭、梁の位置を測る。レール頭は描画用の左右の面の中点をつなぎ、指定した画像の行で切る。梁は各スパンを中央の列で切る。床は実メッシュの先端と、接合部から手前へ伸びる既存の直線縁を使う。
- 原本3〜7は各 922 × 2048。平行投影の画面の方位と縮尺を決めるために使った点のうち、手で読んだ縮小図の内部にある点を再計算する。画面外または隣の画像との境界にあった2点を数えない。ここでの m は画像の縮尺からの換算。地上の測量による検証値ではない。
- 映画館の南面と公式俯瞰は、JERDE の図面上で選んだ角を配布用 GLB の頂点で探す。その位置をブラウザーの目線に投影する。南面は元の写真を読んだ 377 × 503、俯瞰は 762 × 799 にそろえる。

写真との対応点を見てから画角を合わせているため、これらの差は構図を再現できた範囲を示す。目線の高さや実物の建物の寸法を独立に保証しない。測定値に合わせるために通常の運転台や停車位置を変えない。

走行中に庭園が見えなくなる理由は `sightlines.py` で調べる。下りサザン0509列車で、比較集65・66の編成全景（`pc-down` の `parks` と `gardens`）と手動操作後の `pc-downentry` の `gardens` を調べる。それぞれの画像のハッシュ、列車・視点の記録を照合する。画面の高さ50%で左から8%、20%、32%の視線を、センタラ、パークス、パークスタワーの3棟の外形と交差させる。結果は `sightlines.json`。3棟の前後関係を調べる検査で、窓や樹木を含む画面全体の遮蔽率は求めていない。

### パークスの車路と恵美公園

`pc-downshortparkfixed` は2地区を俯瞰と地上から確認するための補助視点。パークス北口では車路、歩道と駅南側の駐車場の高さを見分ける。恵美公園では会館と遊具のある区画、その東ではフェンスで囲われた空き地を確認する。ゲームの経路や運転中の視点は変えない。

`verify.py` から呼ぶ `access_test.py` は、書き出したGLBのパークス、連絡路、駐車場、隣の広場と3棟を駐車場の基準に変換する。車路では駐車場に入って10 mまで含め、幅6.1 m、地上10.29〜13.50 mで全区間の三角形を切り、下の歩道は中央の幅3 m、地上0.235〜3.06 mを調べる。地面の欠けは両方で左右と中央の3列に0.36 m以下の間隔で光線を下ろす。床面から11 cm以内の白線などや、走行できる車の旋回軌跡を判定する検査ではない。

## 実際のモデルを使った断面検査

泉佐野→なんばの内部経路で発生した軒の交差は、次の近接視点で見直せる。この検査は修正前の試作と比較するため、ポート5772で `643d711` の作業ツリーを別途起動する。通常の読み込みと浜寺だけが読めない場合を分ける。後者ではブラウザー側だけで浜寺のGLBを壊れた応答に置き換え、代替表示への切り替えと、なんばのモデルが残っていることを確認する。短い堺発の経路では同じ補完住宅がない。

```sh
for view in upfixed upwithouttramfixed; do
  NM_VIEWS=gallerygap,galleryroof,galleryside python3 tools/namba/run.py 5772 eave-before pc "$view"
  NM_VIEWS=gallerygap,galleryroof,galleryside python3 tools/namba/run.py 5771 eave-after pc "$view"
  python3 tools/namba/compare.py "$QA_OUT/eave-before/pc-$view" "$QA_OUT/eave-after/pc-$view"
done
```

9番線の200 m標は、`286fa57b033860ea7be2393886f688d8999215d6` の開発用サーバーを5773で起動して取り付けを比較する。車両の検査では先頭から最後尾まで車体が配置されるよう、車外視点で通常の運行を進める。

```sh
NM_VIEWS=boardcab,boardfoot,boardrear python3 tools/namba/run.py 5773 sign-before pc upshortlimitedfixed
NM_VIEWS=boardcab,boardfoot,boardrear NM_CHECK_MOUNT=1 python3 tools/namba/run.py 5771 sign-after pc upshortlimitedfixed
python3 tools/namba/compare.py "$QA_OUT/sign-before/pc-upshortlimitedfixed" "$QA_OUT/sign-after/pc-upshortlimitedfixed"
for route in namba namba-up namba-izumisano izumisano-namba namba-kishiwada-up kishiwada-namba airport-namba airport-namba-up; do
  SIGN_CYCLE=1 node tools/namba/world.mjs "$route" limited
  SIGN_CYCLE=1 LITE=1 node tools/namba/world.mjs "$route" limited
done
node tools/namba/cars_test.mjs
python3 tools/namba/run.py 5771 rolling pc downshortrolling
python3 tools/namba/run.py 5771 rolling pc upshortlimitedrolling
python3 tools/namba/run.py 5771 rolling pc downshorteveningrolling
```

`cars.js` は固定の構造物と、ブラウザーで生成した車両の三角形を照合する。軌道上の同じ姿勢を繰り返す間は最初だけ検査する。車外カメラを使うのは、運転台視点では閉扉中の自列車の3Dモデルが移動しないため。乗降口を含む外板やパンタグラフも調べる。扉の開閉の画像処理は別途 `verify:door-motion` で調べる。上端から14 cm以内の集電部と架線の接触は別集計。通過空間の検査とは異なり、走行中の更新ごとの位置を調べるため、時点間の接触やすべての編成・ダイヤは保証しない。

`cars_test.mjs` は箱形の試験車と架線を置き、障害なし、柱、集電部に当たる線、車内に食い込む低い線の4条件で照合する。ゲームと同じく次回の呼び出しを毎回登録し直す。走行試験でも視点切替の2回の準備を終えた撮影フレームから、終了まで毎回観測したかを更新回数と照合する。途中で観測が途切れた結果や、車体と周囲の部材が一面も比較されなかった結果は採用しない。

軌道基準点から横に66 m離れた1番線にも留置車がいる。移動中の検査は横75 mまで、固定物は横80 mまで取り、留置5編成は乗務列車の番線で非表示になった編成も個別に調べる。対向列車は表示された時だけ。実ダイヤの対向列車には名前のないグループもあるため、直下の各車両に `train-shell` が入っているかを確認する。`cars.json` の `sets` は車両オブジェクト数で、異なる列番で再利用された車両は1両と数える。`placements` は同じ車両が動くたびに数える。車両同士の運行上の間隔は従来の `verify:oncoming` で別に調べる。

`tools/namba/world.mjs` は `scripts/check-clearance.ts` と同じゲームの組立処理に、配布用GLB、植生、座席を読み込む検査を追加する。サーバーの描画や保存設定の反映は別途、上の走行試験で検査する。

```sh
export OUT="$QA_OUT/sections"
python3 tools/namba/roots.py --run --both "$OUT"
# ゲーム内部の namba は堺→なんば、namba-up はなんば→堺
python3 tools/namba/sections.py "$OUT" --run all --csv "$QA_OUT/sections.csv"
python3 tools/namba/sections_test.py "$OUT"
```

`sections.py` の `--run north` と `--run joined` を分けて実行してもよい。個別のやり直しはたとえば `--run joined --only airport-namba-up-limited`。最後に `--csv` を単独で指定して既存のログを再照合できる。全74組の終了コード、経路、種別、画質、検査項目の有無と結果を確かめてから1つのCSVにする。試験途中のフォルダーを違う版のファイルと混ぜない。先端の三角形の合計は画質ごとにGLBから求める。`sections_test.py` は終了記録の欠落、面数の誤り、貫通・視点の異常、接続先モデルの取り違えを意図的に入れた30個の一時ログがどれも通らないことを調べる。

全35組の種別・経路と各経路で1種別ずつの軽量版、計43組。車体の通過空間と架線の貫通を全組で調べ、堺〜なんばの上下サザン通常版では既存の広い検査枠（`rail`）も記録する。車体は後述の高さ別の近似。対向列車・留置車やパンタグラフ自体の動きをこの検査で再現することはできない。

最初の43組は北部と植生・ベンチを中心に組み立てる。浜寺・石津川を通る6経路は、これに加えて通常25組・軽量6組を `CONNECTIONS=1` で再検査する。浜寺の道路の除外範囲が変わると、なんば側の補完住宅も変わるため。接続区間の検査では通常のゲームと同じGLB読込関数を呼び、既存の植生検査と同様に画像の復号と端末の機能を代用する。読み込んだファイル名を列挙し、警告が出た場合やモデルが欠けた場合は失敗させる。

- `ENDS` はなんばの先端9面の実メッシュを線路座標へ戻す。三角形の頂点に加え、旧ホーム端 s=9775 と路盤から1.53 mの高さで辺を切り、既存床の横限界1.51 m、旧端より前の1.55 m、手すりなど上部の1.90 mに対する最小値を調べる。変換行列の単精度誤差には3 mmの許容を設ける。構内の標識は床面のある位置とない位置で支柱の下端を照合する。9番線の200 m標の横断面では、白線の外側と標識板の端との水平距離も測る。
- 同時に `ballast` で線路間の連続道床も調べる。全三角形の向きと辺の共有数に加え、両端各2 mのすり付けを除いて0.5 m間隔で線路直角方向に切り、隙間や重なりがないことと、最外軌道の両側0.7 mまでの範囲の高さを確認する。床版上面は軌道基準から0.02 m、既存の個別の道床はおよそ0.22 m。駅の屋根や高架の側溝、JRの道床は別の形状。
- `SHELTERS` は新今宮の上屋を対象とする。実配置した36区画の中心と大きな上向き面を取得し、約33 cmごとに線路の横断面を調べる。想定の3列が現れること、端部で列の数が変わること、各線中心から左右1.61 mが屋根板の下に入らないことを照合する。投影面積2.8 m²未満の三角形は対象外。線路を横断する細い支持材や架線は別に検査する。 `roots.py` の各経路でも実行する。
- `WALKS` は難波中2の4組を含む34組の横断帯と新今宮の2か所の中央部分を対象とする。端の白線の位置と向きから帯を復元し、全幅3.23 m、白線から0.04〜2.1 mの空間に台座や柵を含む対象物がかからないことを調べる。
- `roots.py` は上下・短区間・岸和田・泉佐野・関西空港直通の8経路を通常・軽量の両方で組み立てる。`--both` では最初の16組に加えて、直通6経路を浜寺の部材を含めて再度組み立て、両品質で各地点の根元を直接照合する。短い2経路の検査を使い回し、計28組を調べる。舗装との照合後に残った幹・葉・遠景・庭園の広い樹冠を敷地別に探し、根元の座標をGLBと駅の直線部の両方に戻す。曲線の左右で最寄りの軌道上の距離がずれる場合があるため、軌道上への投影結果は別に表示する。樹木の表示切替は、ゲーム本体の道路索引を使ったままフレームの送信先だけを分け、近景と遠景が重ならないことと14 mの切替幅を確認する。
- 候補版の撮影に `--lod` を付けると通常のブラウザーでも、この照合用の関数が描画場面の植栽を検査する。各経路の `beds.json` に実際の幹、葉、樹冠の位置を保存。浜寺、意図的な読み込み失敗、時間計測は対象外。画面の移動を伴う建物の検査はPCと幅393の固定視点撮影後に限り、`lod.json` に記録する。
- `shapes` は歩道と車道を区別し、車道面から0.23〜3.5 m（蔵前通の高架下10区間は4.5 mまで）を検査する。道路中心の90%に加えて残る両端も別に確認。`pairs` は異なる構造物に属する三角形の貫通検査。ホームの支持点、天井からの吊り材、駐車場の水平面に取り付けた設備の脚、地上9.34 mで高架床を受ける壁の接触は区別して記録する。別の閉じた形状が完全に内包された場合は面同士が交差しないので、柱脚や高架下の店は目視も行う。
- `gauge` は高さで幅が変わる車体と、JR側の列車・架線、高速道路の下面を検査する。`rail` は既存検査で構内のホーム縁も拾うため、公開版の結果に対応する距離と高さを別に記録する。既存検査そのものの閾値には触れない。
- `lettering` は難波中2交差点の曲面に沿って取り付けた施設名の34頂点から実際の壁へ垂線を伸ばし、上下、通常、軽量の各組み立てで壁に埋もれたり壁から離れたりしていないか調べる。
- `SWEEP` は車窓・車外の代表点と視線、`REPLAY` は追走などの再生視点も検査する。`DEVICES` で1100×650、320×690、393×798、844×390のそれぞれに対して5視点とリプレイを調べる。 `TIES` は枕木の面の向き、分岐内の鋼材の横位置、視野外の線路面を調べる。 `--lod` はPCと幅393の固定撮影の後で、実際のアセットの表示距離を内外から横切り、14 mの切替幅を調べる。

### 最終調整後の街路・窓と周囲の再検査

```sh
python3 tools/namba/facades.py "$QA_OUT/facades" --run --csv "$QA_OUT/facades.csv"
```

`FACADES=1` で街路の選択後の件数と、実際に描画用バッチに渡ったガラスの三角形・屋上設備を調べる。置き換えた建物の窓を原点に描いていないことを確認する。この組み立てで道路、34か所の横断歩道、分離帯の通路2か所、建物の貫通、線路・架線と車体の間隔を調べる。8経路を両品質で、直通6経路は浜寺なしの組み合わせも調べて合計28組。組み立ての種類・経路・画質は `case` 列、列車種別は `service` 列に記録される。全種別の運転台・車外カメラとホーム端、標識位置の検査は `sections.py` を使う。再開の際には `--run --only namba-north-full` のように指定し、全件そろったところで `--csv` を指定する。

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
for device in pc 393; do
  NM_BANDS=both NM_PARITY=origin,switch,gardens,station2 python3 tools/namba/run.py 5771 rail-check "$device" downmeasure
done
python3 tools/namba/tables.py "$QA_OUT/tables"
```

`*-profile.json` に、実際の画質設定とカメラのまま1回の描画内訳、ウォームアップ3回の後の20回の測定値を保存する。提出終了までの時間と、1画素を読み戻して描画の完了を待った時間を区別する。カメラ、運動、時刻はこの間だけ凍結する。`*-parity.json` は画面外の三角形の除外を一時解除した画像と、解除を戻した画像の差。`rails` は線路、`fittings` はまくらぎと屋上設備。描画後に元の描画範囲へ戻っているかも検査する。

`tables.py` は既存の `comparison.json` を撮影原本から再計算する。通常試験の警告と音声、なんばのGLBの応答、転送した圧縮データと配布ファイルのバイト数を確かめ、撮影条件と組数を `frames.csv` に書き出す。`width` と `height` は描画バッファのピクセル数。列番の先頭の0を残すには `train` 列を文字列として読み込む。負荷は画面内の位置、回転、描画装置、各回の描画量の一致を確認し、個別の時間を `render-times.csv`、中央値と小さい順に19番目の値を `render.csv` に出力する。時間計測と走行を別々に集計する場合は `--table render` または `--table frames` を指定する。

## 照合済みの画像をまとめる

同じビルドを収録したコミットを指定する。収録後に別のビルドへ変更した場合は `git rev-parse HEAD` をそのまま使わない。

```sh
python3 tools/namba/review.py "$QA_OUT/namba-review" "$CAPTURE_COMMIT" --survey "$QA_OUT/survey/points.json"
python3 tools/namba/review_test.py "$QA_OUT/namba-review"
python3 tools/namba/boards.py "$QA_OUT/namba-review" "$QA_OUT/namba-boards"
python3 tools/namba/trace.py "$QA_OUT/namba-review" "$QA_OUT/survey/points.json" "$QA_OUT/namba-boards"
# 3つの幅で配布用ビルドの操作検査を終えた後に実行する
python3 tools/namba/boards.py "$QA_OUT/namba-review" "$QA_OUT/namba-boards" --production-only "$QA_OUT/built"
```

資料1、2と地図3〜7には「資料と模型の位置を照合」欄がある。資料8の編成全景は、元の画面922×2048のうち、ゲームが写る上から235〜2,011画素の部分を表示する。画面を拡大して細部を補う処理は行わない。受け取った原本をそのまま入れると、該当する画像だけを手元の画面で重ね、濃さを変えられる。JPEGのSHA-256先頭12桁と画素数を確認してから開き、欄を閉じると解除する。ブラウザーは原本を送信しない。原本がなくても読取点と模型の投影点を比較できる。ZIP、リポジトリ、配布用ゲームに原本は含めない。

配電柱に手を入れる前に確認済みの固定視点を引き継ぐ場合に限り、上の `review.py` に `--previous-poles "$QA_OUT/affected.csv"` を付ける。上記の `pole_views.py` により変更が表示範囲外と分かったセッションのみ。配電柱以外に差がある版には適用しない。撮り直したセッションには現在の版、それ以外には撮影時の版 `b8a1278` と変更対象までの余裕を付けて、比較画面・一覧表・個別記録に残す。一から全て撮る場合はこの指定を省く。

原本を保管している環境では `python3 tools/namba/review_test.py "$QA_OUT/namba-review" "$ORIGINALS"` で、そのフォルダーのJPEGとの照合も検査できる。対応しない写真の拒否、重ねた画像と模型の表示寸法、表示を閉じた後の解除、外部通信のないことを調べる。

`review.py` は元の撮影記録同士を再照合し、実際に対になった無加工PNG、画面ごとのメタデータ、一覧表、比較用HTMLを新しいフォルダーとZIPに書き出す。外部の写真や地図は含めない。原寸画像を一覧表のハッシュで検査できる。`review_test.py` はローカルのHTTPサーバーで同じフォルダーを開き、画像の寸法、地点選択、境界線・左右並列・単独表示の切り替え、表示幅1320 / 393 / 320 / 横向き844でのはみ出しを検査する。

一部の運転画面は「運転情報と操作ボタンを表示」を選ぶと同時点のHUD付きの画像へ切り替わる。PNGへのリンクとスライダーも一緒に切り替える。`boards.py` は撮影データが揃った比較集から主要3地点の一覧1枚と、地点・条件ごとの抜粋16枚をPNGで作る。15はPCでTOPから0509列車を選んで同じ乗務を追い、16はスマホで上下・縦横の見え方を比較する。運転情報の有無は左右で揃えている。17・18は `trace.py` が作る資料の読取位置と投影位置の照合図。元の画面の比率を保つ。浜寺との比較だけは左右とも候補版で、異なる列車と場所を使う。書き出しにはChromiumと日本語フォント（Noto Sans CJK JP）を使用する。

19は候補の配布用ビルドをPC幅、幅320、幅393でそれぞれTOPから運転した記録。建物と音声の応答を確認し、戸閉時のB4、発車後のP3、次駅、残距離を照合した後に作る。ゲーム内の時計、運行とカメラは通常の動作に任せている。幅ごとに別の乗務で、同一視点の比較組数と比較集のZIPには含めない。

`trace.py` は再投影時の画像のSHA-256が比較用のゲーム画像と一致したときだけ、測定位置の図を作る。黄色の十字が写真から読んだ座標、水色の輪が模型の座標。画角合わせに使った点が含まれる。写真原本は同梱しない。
