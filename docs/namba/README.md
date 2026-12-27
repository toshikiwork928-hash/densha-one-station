# なんば〜新今宮の景観

対象はなんば駅の頭端部から新今宮駅まで。運行・線形・停車位置・番線・開扉側・既存の乗降参照は変更しない。

[制作中の検討と採否](decisions.md)に図面との対応と推定箇所を記録している。作業開始点は `a8f568a`、公開版との比較の起点は `249f8ed`。[中間記録](checkpoint.json)と `roof-experiment.patch` は以前の検証用。新今宮の屋根は既存の上にこのパッチを重ねず、該当する上面・柱を置換する。

## 実写・図面の台帳

9枚すべて閲覧・照合済み。番号は依頼順。原本はユーザーのLibrary。再配布・テクスチャ転用なし。

|番号|原本のSHA-256先頭12桁|見えたもの・判断|
|---|---|---|
|1|`54de9f9143a1`|サザン43号。先端の斜辺、柱頭の開き、鋼製柵と黄色帯。形の根拠。|
|2|`0a743b1264bc`|連続した灰茶〜赤茶の道床、分岐、格子梁。実写通りの線形への変更は対象外。|
|3|`ce2deffff2eb`|線路西のパークス、楕円形の天窓、段状緑化と映画館の淡緑屋根。|
|4|`c9a33c5afee5`|敷津東とZepp、街路・駐車場。|
|5|`ff05a3cb993e`|今宮戎の北で阪神高速が南海の上を横断。|
|6|`7f16614577d2`|西の木津中学校の校庭・プール、東の恵美公園。|
|7|`94efdb0b911a`|JRは新今宮の南海線の下を横断、両側の街路・建物。|
|8|`cd6920e05725`|ゲーム画像。9:47:19、編成全景、灰色の切妻屋根と周囲の裸地を別の問題と特定。|
|9|`cd3d63211120`|なんば略図。[2025年7月の変更案内](https://www.nankai.co.jp/lib/company/news/pdf/250701.pdf#page=2)と[2026年3月の駅図](https://www.nankai.co.jp/sites/default/files/2026-03/namba260328.pdf)、[4月の案内](https://www.nankai.co.jp/traffic/info/260410.html)を区別。縮尺には使わない。|

[JERDE配置図](https://www.jerde.com/thumbs/1275x0/files/wonly/site-plan_60040.png)・[航空写真](https://www.jerde.com/thumbs/2400x0/files/wonly/aerial-5_57733.png)を閲覧。国土地理院の2017年度空中写真（[代表タイル](https://maps.gsi.go.jp/xyz/nendophoto2017/17/114870/52068.png)、x=114869～114871、y=52065～52072）は道路・線路の参照。新しいホテル等は3～7と収録OSMを優先。南海360°（[なんば](https://spacely.co.jp/nankai/namba_rapito_jp)・[新今宮](https://spacely.co.jp/nankai/shinimamiya_jp)）は先端寸法の典拠にしていない。

## 原本・再生成

正本は [Blenderシーン](../../tools/namba/namba-city.blend) と [生成スクリプト](../../tools/namba/build.py)。Blender 4.3.2 を使い、リポジトリのルートから以下を実行する。

```sh
blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/namba/build.py
python3 tools/namba/verify.py
npm run typecheck
```

- `tools/hamadera/build.py` のポリゴン・UV・アトラス、BVHによる拡散光の焼き込み、頂点の結合、GLB出力を再使用する。浜寺の原本自体や共通のアトラスは編集しない。X は線路の右、Y は堺からなんばへ向かう距離、Z は高さ。単位は m。シーンでは部材ごとに480 mの間隔を空け、GLBでは各部材をローカル原点に戻す。
- `Shell_NM_*` は通常版と軽量版に共通。`Detail_NM_*` は通常版の近景に限る。輸送時は画像を重複させず、読み込み時に北部区間と同じ浜寺用の材質を割り当てる。`src/world/field/namba-city.glb.gz`、`namba-city-lite.glb.gz`、`namba-garden.json` がゲームで使うファイル。展開した作業用GLBは配布しない。
- `verify.py` は頂点・面・色・法線・UV・軽量版と通常版の一致、樹木ごとに根元と土台が一致するかを検査する。共有植生を置く位置は固有敷地の座標から出力し、地面に投影し直さない。屋上の植物が道路まで落ちるのを防ぐ。
- `terminal.py` と `hall.py` がなんば駅、`parks.py` と `arrival.py`、`promenade.py`、`south.py` がパークスと駅南口以南。`shikitsu.py`、`streets.py`、`civil.py`、`hotel.py`、`grounds.py` が敷津東と今宮戎付近。`shin.py`、`interchange.py`、`lantern.py` が新今宮とJRの乗換・駅前。各部材の配置と距離による切替は `src/world/north` で行う。
