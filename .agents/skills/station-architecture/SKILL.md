---
name: station-architecture
description: "南海電車の運転ゲームで、実駅のホーム・上屋・改札・昇降設備を調査し、共通形の駅を個別化するときに使う。浜寺のBlender原本を使った部品制作、Three.jsへの上下共通配置、歩行床・乗降・車体との干渉検査、通常入口と写真に合わせた比較までを扱う。"
---

# 実駅の建築と乗り場

まず [train-sim-look](../train-sim-look/SKILL.md) の [浜寺の生成手順](../train-sim-look/references/blender-corridor.md) と [実写の見比べ方](../train-sim-look/references/photo-trace.md)、[仕様と設計の索引](../../../docs/engineering/README.md)を参照する。以降はリポジトリ直下で作業する。

## 対象と基準を決める

1. [駅別台帳](../../../docs/station-architecture/inventory.md)の該当駅・経路・代替描画・工事時期を確認する。[地上駅の次の順序](../../../docs/station-architecture/ground-next.md)は調査の出発点。依頼された駅だけを扱い、路線全体を一括置換しない。
2. 駅情報の構内図の基準日、写真の撮影日・記事の公表日を分ける。写真の方向は乗場番号、隣駅、跨線設備、道路で特定する。駅前踏切と改札内横断、駅外デッキと中間階、専用EVと公共EVを区別する。
3. [調査表の例](../../../docs/station-architecture/survey.md)に倣い、入口→改札→階段・斜路等→ホームを各面ごとに記す。写真では同一面に近い点を取り、入口幅÷壁幅、屋根の落差÷全幅、柱間÷開口幅等を比較する。実寸は根拠のある公称値・測定値に限る。略図の比率・写真の奥行きは実寸にしない。写真そのものを配布画像やテクスチャに入れない。
4. 指定の基準版で、通常の路線・種別・区間選択から上下の普通車を走らせる。停車前後、朝夕など依頼された条件を揃える。比較用の定点は別に記録する。実際に比べた案と採否を [判断表](../../../docs/station-architecture/decisions.md) と同じ5列で作業中に残す。

## 原本と部品を使う

[原本と生成コード](../../../tools/stations/)を参照する。`station-pilot.blend` は編集・断面確認用で、再生成時に上書きされる。変更は生成コードに反映してから再出力する。別の駅群は専用ファイル名と部品名を付ける。既存の工区・他駅や配布済み資産を無条件に再生成しない。

|担当|参照実装|駅ごとに変える値|
|---|---|---|
|材質・光・2画質|[build.py](../../../tools/stations/build.py)、[浜寺の原本](../../../tools/hamadera/build.py)|部品名、原本上の編集位置、地盤高、駅別の関数。浜寺のアトラス・頂点色・AOを継ぐ。処理の切出し位置が基準版から動いたら確認|
|共通部材|[parts.py](../../../tools/stations/parts.py)|`part` でまとめ、`span` は壁・床、`beam` は斜材、`steps` は低い端・高い端・幅・段数・軸、`railing` は端点と高さ、`gate_line` は改札の芯と向き。手すり・梁の端の張出しを含める|
|島式・上下動線|[shichido.py](../../../tools/stations/shichido.py)|屋根断面、支柱、島幅、階高、階段の向き、降り口、階段を振り返す余地。床と高架床版は別開口。低い天井での頭上を点検|
|相対式・出入口|[takojizo.py](../../../tools/stations/takojizo.py)|改札のある側・端、屋根始終端、支柱、階段と斜路の着地、背柵の開口。駅舎の間口、建具、破風、左右非対称の外観は駅ごとに作る|
|読込・座標|[station-pilot.ts](../../../src/world/field/station-pilot.ts)、[案内板](../../../src/world/field/station-pilot-labels.ts)|駅名、隣駅、線路数、既存床の位置・長さ・高低、取付原点、案内の向き。判定が合わない場合と取得失敗時は既存描画へ|
|占有範囲|[原本出力](../../../src/world/field/station-pilot.json)、[乗降への受け渡し](../../../docs/station-architecture/obstacles.md)|`obstacle` で人の高さにかかる部品ごとに登録。`floorCuts`、`deckCuts` と手すり外側を別々に。下の歩行床の占有に屋根全体を含めない|

座標は駅中心から東・山側をX正、和歌山市寄りをZ正、Hは地盤から上。高野線や別線は南側に相当する隣駅を先に明記する。原本ではXを振り分け、Blender Yを−Zにする。上下反転は駅順から一度だけ行う。分岐・曲線・短い駅では同じ直線モデルの長さや原点を使わず、実際の軌道と床でやり直す。

`Shell_` に輪郭、改札、段、手すり、主な構造と意匠を残す。`Detail_` は追加の組物、押縁、ボルト等だけ。床・上屋・乗降への矩形を両画質で変えない。上屋と架線柱は駅の生成後に実位置を照合する。停車目標、番線、戸開き、線路、速度、客の座標や歩行規則の変更で干渉を回避しない。

## 再生成と検査

以下は二駅の例。次の駅では駅名、出力名、駅順、必要経路、開口、各段の検査点、参照カメラをその駅のものへ更新する。各コマンドの対象を先に確認する。

```sh
node tools/stations/inventory.mjs
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/stations/build.py
python3 -B tools/stations/assets.py
proof=$(mktemp -d)
node tools/stations/check.mjs > "$proof/check.log"
node tools/stations/sites.mjs > "$proof/sites.log"
LITE=1 node tools/stations/sites.mjs > "$proof/sites-low.log"
npm run verify:critical
npm run verify:seating -- namba-izumisano izumisano-namba
npm run build
```

* [verify.ts](../../../tools/stations/verify.ts) は圧縮GLBの実三角形、既設什器、床・架線柱・車両、戸口と乗降位置を調べる。車幅だけで判定せず、[建築限界](../../../src/debug/clearance.ts)の高さ別の幅を軌道基準へ変換して追加部材を調べる。上屋の開口を作る場合は、柱との離隔と両側での連続性を別々に検査する。[access.ts](../../../tools/stations/access.ts) は出入口と各段へ独立に足元と頭上の検査点を設ける。検査が落ちたら障害物名、座標、向きと高さを記録し、原因を直して全経路を再検査する。欠損応答の警告は最後の代替表示試験でのみ期待する。
* [sites.mjs](../../../tools/stations/sites.mjs) は既存の支障検査と同じ街路・高架・周囲の建物に駅を配置する。[sites.ts](../../../tools/stations/sites.ts) の無障害であるべき空間を駅別に置き、隣家・道路・既存の階段などの三角形が入っていないことを確認する。
* [views.py](../../../tools/stations/views.py) と [menu.py](../../../tools/stations/menu.py) は Python Playwright、Chromium、開発ビルド用。ローカルのViteで基準を4317、候補を4318へ分離。出力先は新しい作業用ディレクトリにする。通常画面と定点を別々に保存する。早送り中は見ない雨の遮蔽用の深度描画を省き、記録の前に通常の描画へ戻してカメラを移し、3フレーム分の遮蔽更新を待つ。画像の組み合わせに ImageMagick 7 を使う。

```sh
python3 -B tools/stations/menu.py "$proof/baseline-menu" --port 4317 --base --cases pc-up pc-down
python3 -B tools/stations/menu.py "$proof/menu" --port 4318
python3 -B tools/stations/views.py "$proof/before-final" --port 4317
python3 -B tools/stations/views.py "$proof/after-final" --port 4318
python3 -B tools/stations/views.py "$proof/field-night" --port 4318 --quality low --up --hour night --weather rain --views s-west s-gates s-stair s-platform t-front t-lobby t-ramp t-platform t-east
python3 -B tools/stations/views.py "$proof/field-low-base" --port 4317 --quality low --views s-approach t-approach h-approach
python3 -B tools/stations/views.py "$proof/field-low" --port 4318 --quality low
for port in 4317 4318; do
  for q in mid low; do
    scale=1
    if [ "$q" = low ]; then scale=.75; fi
    python3 -B tools/stations/views.py "$proof/profile-$q-$port" --port "$port" --quality "$q" --size 960x600 --scale "$scale" --samples 20 --views s-approach t-approach
  done
done
python3 -B tools/stations/report.py "$proof" 249f8edfa39d7e8a2853ac66241a10cf766485c0 > "$proof/checks.json"
bash tools/stations/panels.sh "$proof" "$proof/images"

```

* `VIEWS` の視点・注視点は `(X,Z,軌道からの高さ)`、画角は縦の度数。同じ視点・天候・時刻・幅・乱数で前後を撮り、正面と斜めの輪郭・抜け・接地・読める文字を点検する。浜寺との比較も同じ視点条件で残す。カメラをずらして干渉を隠さない。
* 描画負荷は同じ場所と時間帯で基準版にも上の計測を行う。描画回数、三角形数、GPU完了待ち込みの中央値・95パーセンタイルを両方残す。手元の描画環境と、実機でのフレームレートを区別する。
* [集計](../../../tools/stations/report.py)の最終引数は比較元の実際のコミットに直す。出力先は上と同じシェルの `$proof`。再試行では旧結果と混ぜない。運行値が一致し、同じ構図・画質・編成であることを確認し、結果と代表画像を記録に添える。
* [検査記録](../../../docs/station-architecture/qa.md)に合わせ、実走の条件・両品質の取得・HUD・操作・停車・描画量・画像・未確認点を残す。PC上のスマホ幅と実端末、実測と推定を分ける。該当する開発資料3点にも候補として追記する。
