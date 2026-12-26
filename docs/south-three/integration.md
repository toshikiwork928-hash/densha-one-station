# 空港線と紀ノ川の3駅間　統合記録

中央・大阪を含む main `a77c88ec92106d309b7fec3ec96e9e54e6c3c829` に、[比較済みの地域版](README.md) `cc788a45fa6bbbefa16d3fc8c6c66cf9f4dc23a9` を取り込んだ。統合用ブランチは `scenery/south-three-integration`。統合後の公開結果を末尾に追記した。残り13駅間の作業は `scenery/izumisano-south` の `b9df1e2` に保持した。

## 更新範囲

* 泉佐野〜りんくうタウンでは、空港線側のホーム、夜間照明、柱・住宅、駅横の通路とJCTを更新。本線側の泉佐野にこの照明は適用しない。
* りんくうタウン〜関西空港では連絡橋の継手、空港島の道路、駅天井・梁、点字帯と床の照明を更新。
* 紀ノ川〜和歌山市では既設橋梁の橋脚と支承、河岸と水面、両駅と沿線住宅を更新。境界駅は隣接区間からも見える。

[実施表](../scenery-coverage.md)の変更は説明と3駅間の行に限定。大阪8駅間の `7db8067` 配信成功、中央の石津川〜湊〜堺の記録を継承した。統合前の公開ゲームの index-CUyyDlAH.js は `a77c88e` をビルドしたファイルと一致した。SHA-256 は `aae56f6252a8a0077ba2e371a57c348c022164be1819f0b59ac71c327af543c3`。

## 競合の調整

駅ホームでは中央のホーム縁と切欠きを維持してから、地域限定の柱・設備を配置する。街区には中央の集合住宅の笠木と南側の住宅を別々に配置。歩行者デッキは中央で導入された個別の高さ指定を維持し、りんくうタウンの接続部でだけ勾配を付けた。地表は中央の実寸UVと南側の適用範囲を併存させた。中央と大阪の既存GLBは最新mainのまま。共通座席を使い、乗降・ダイヤ・区間選択・車両・HUD・天候の実装には手を加えていない。

## 再現方法

[統合時のログ](integration.log.gz)と[形状の照合結果](integration-geometry.json)を保存した。リポジトリの開発依存関係を用意した各作業ツリーで実行する。

```sh
npm run build
npm run verify:critical
npm run verify:scenery
npm run verify:stages
npm run verify:routes
npm run verify:real-diagram
npm run verify:minato-city
npm run verify:minato-hall
npm run verify:railside
npm run audit:minato-roads
npm run verify:ishizugawa
npm run verify:ishizu-glb
npm run verify:ishizu-shore
npm run verify:airport-jr
npm run verify:izumisano
npm run verify:road-scene -- shiokaze shiokaze-up namba namba-up --field-probes --strict
bash tools/south/release-test.sh
bash tools/south/compare-road.sh int3 >roads 2>roadpoints
ISLAND_SECTIONS=1 node tools/south/decks.mjs airport airport-up >decks
python tools/south/island-clearance.py decks --strict
# 比較元は下記のうち a77c88e が前半4経路、cc788a4 が後半4経路。統合版は全8経路。
python "$INTEGRATION/tools/south/integration-geometry.py" shiokaze shiokaze-up namba namba-up airport airport-up misaki-wakayamako misaki-wakayamako-up
# ローカル開発版8887、ビルド版8888
LOCAL_ONLY=1 RELEASE=mobile PHONE=1 node tools/south/views.cjs 8887 night airport gate
LOCAL_ONLY=1 RELEASE=pc node tools/south/views.cjs 8887 river misaki-wakayamako gate
QA_DIST=1 QA_TIME=night bash tools/south/touch.sh 8888 entry airport
```

## 残件

[地域版の検査原票と条件](README.md)の通り、空港線とみさき公園〜和歌山港の既存の建築限界2,136群は未解消。未舗装判定は泉佐野〜りんくうタウンで各方向48点、紀ノ川〜和歌山市で各方向4点。泉佐野発車前の外部視点「前方斜め」は既存の上屋で遮られる。定点検査は外部配信を止めているため、一部の遠景は代替表示。Chromiumのソフトウェア描画で、実機の操作・表示・性能は未検証。全物体の相互干渉を網羅したものではない。

## 統合確認

* [夜雨の3駅](integration-night.jpg)と[紀ノ川の両駅・橋梁](integration-river.jpg)で、左が地域候補、右が統合版。[全7視点の座標・描画量](integration-views.json)を記録し、位置・画角・列車位置・夜間係数を照合した。空港線は393×852の低画質、紀ノ川側は1152×648の中画質。黄色い点字帯、白線、梁と柱、河岸と橋の見え方を確認した。降水の粒まで同期した比較ではない。
* 通常入口はビルド版で泉佐野発の関西空港行き普通を選択。夜・晴の低画質で320×568、393×852の順に、操作ボタン5個、ノッチ操作、一時停止・再開、視点切替を確認。ページエラー0、起動51.8秒。複数のCPU検査と同時実行した値で実機性能の指標にはならない。
* 中央と大阪の4経路の上下で厳格道路検査は未舗装・支障0。南側は空港線、泉佐野〜みさき公園、みさき公園〜和歌山港の上下6経路の全行を[検収版の原票](roads.json.gz)と照合し一致。空港島の断面の結果も一致し、上桁と下路肩を除いた間隔は最小4.867m。
* 石津川の植栽検査は統合前の main と統合候補で同じ箇所が失敗した。中央の既存の植栽が石津川から湊・堺側まで連続する一方、検査は石津川のホーム端の1m先で途切れることを求めていた。描画コードを維持し、[検査](../../scripts/verify-ishizu-glb.ts)の期待範囲を駅中心から独立に計算。橋から両方向425mと430m、駅の端とその外側、湊、堺駅中心の110m手前の境界の前後1mmと1m先を検査する。直通コースで生じる約2兆分の1mの丸め差があるため、境界の両側を測った。
* [形状比較のスクリプト](../../tools/south/integration-geometry.py)は既存の建築限界検査用の普通列車のシーンを構築し、位置・頂点番号・ワールド変換・インスタンス配置・グループ名などを記録した。大阪の背景材質が参照する霧の色だけ検査用の環境に与えた。中央・大阪の4経路は `a77c88e`、空港線と紀ノ川側の4経路は `cc788a4` とメッシュ数・ハッシュとも一致。後読みのGLBを除くCPU側の形状照合で、統合後に全三角形の建築限界を改めて標本判定した結果ではない。 [地域候補の測点比較](README.md)の結果は4経路で新規違反群0。

## 最終結果

統合コミット `feeccf1904cee2083f9b8ceef8d76fd9006ba163` のソースで、ビルド、型検査、車両とドア等の回帰、区間選択、公式ダイヤと駅の時刻、全2,589ステージの開始・発着・通過順序、全4時間帯の383運行を確認した。石津川のGLB検査は植栽範囲の期待値の修正後、12経路×通常・軽量で通過。検査ログは修正前の失敗と修正後の結果を区別して収録した。湊の橋脚と道路の検査は泉大津〜堺と泉佐野〜なんばの上下4経路で干渉0。統合候補のビルドで生成したゲーム本体は `index-QyEQNGn3.js`。Viteのチャンクサイズ警告は残る。

## 配信結果

本番 `61ebe45faca2d4f58870e362839c21ed9f19fbd1` は [Actions 51967466928](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51967466928) で配信成功。[公開ファイルの照合結果](pages-61ebe45.json)は41件すべてがローカルビルドと一致。ゲーム本体の SHA-256 は `0418085ef8272acb92e065f40ed509a8e5761c0bcd79e32efe7f40234cc83bc8`。
