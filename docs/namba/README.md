# なんば〜新今宮の景観

対象はなんば駅の頭端部から新今宮駅まで。運行・線形・停車位置・番線・開扉側・既存の乗降参照は変更しない。

[検収記録](results.md)に公開版と比較した結果、測定した条件、残課題をまとめた。別添の比較集は99組で、比較図15・16が通常の入口から乗務した画面、17・18が写真と模型の位置を照合した図。別添19は配布用ビルドを操作した候補のみの記録。取り出し方は[比較集の見方](results.md#比較集の見方)を参照。

[判断記録](decisions.md)に写真からの読み取り、代案と試作の比較を、[検収手順](qa.md)に撮影と回帰のコマンドをまとめた。作業開始点は `a8f568a`、比較する公開版は `249f8ed`。[旧セッションの記録](checkpoint.json)と `roof-experiment.patch` は当時の試作用に残している。再生成時にパッチを適用しない。

恵美公園と旧校地は[大阪市の配置図](https://www.city.osaka.lg.jp/kensetsu/cmsfiles/contents/0000622/622937/besshi9.pdf)と原本6を照合し、一時閉園前の姿を参考にした。街路や窓の見え方は[区間内と区間外に分けて照合する](qa.md#街路の車と通行人街区と住宅の窓)。

## 車窓に沿った確認箇所

|場所|形と材料|照合用の視点|
|---|---|---|
|駅北側と東側|なんば広場の段床、正面の連続アーチと時計、なんさん通りの角の店舗を形と位置で区別した。蔵前通は西から駅の下を抜けて難波中2の交差点に接続する。|`formation`、`post`、`hirobawide`、`cityref`、`cityinside`|
|なんば駅|中央のホーム端は片側の後退が大きい。床、点字ブロック、鋼製の柵を斜辺に合わせ、柱頭から梁と筋交いを受ける。屋上には駐車場と送風機、南西に軒の切れ目がある。|`windshield`、`nose`、`hallroofplan`|
|分岐|堺からのゲーム内距離9,300〜9,788 mの線路間に起伏のある連続道床を敷いた。灰褐色の砕石に鉄さび色の帯、まくらぎの近くに石と締結部がある。外側の側溝、橋の桁や駅の床版はそれぞれ別の材質。|`project2`、`crossplate`、`gravel`|
|なんばパークス|段ごとの緑地と石の層、中央の吹抜け、楕円の天窓、映画館の機器と淡緑の屋根。ホームから見える面と南側の映画館では壁の開口も異なる。|`museum`、`parkface`、`cinemaphoto`、`map3`、`driveview`、`driveport`|
|敷津東〜今宮戎|高架沿いの店、ホール、学校と街路。阪神高速は南海より上を通る。|`shikitsuplan`、`underloop`、`map4`、`map5`|
|木津〜恵美須西|木津中学校のプール・校庭を西に、恵美公園の遊具と会館、旧恵美小学校跡の囲いを東に置く。|`schooltrace`、`pool`、`map6`、`emiplan`、`emiline`|
|新今宮|旧来の駅全体を覆う面を外し、3列に分かれた屋根と鋼材に置き換えた。駅の下をJRが横切り、道路の上に鋼桁と乗り換え階が見える。|`station2`、`p4`、`overhead`、`map7`|

`formation`、`post`、`station2` はゲームで選べる編成全景。表のほかの視点は資料との照合用。推定を含む実物の寸法と、ゲームで測った寸法は区別する。特に駅の線路間隔とホームの長さは既存の運行を前提にしており、実写通りに列車や柱が重なるとは限らない。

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

[JERDE配置図](https://www.jerde.com/thumbs/1275x0/files/wonly/site-plan_60040.png)・[航空写真](https://www.jerde.com/thumbs/2400x0/files/wonly/aerial-5_57733.png)を閲覧。国土地理院の2017年度空中写真（[代表タイル](https://maps.gsi.go.jp/xyz/nendophoto2017/17/114870/52068.png)、x=114869～114871、y=52065～52072）は道路・線路の参照。新しいホテル等は3～7と収録OSMを優先。南海360°（[なんば](https://spacely.co.jp/nankai/namba_rapito_jp)・[新今宮](https://spacely.co.jp/nankai/shinimamiya_jp)）は両駅とも表紙の構内写真まで表示された。共有ブラウザーでは `WebGL not supported` と出ており、パノラマ内を移動しての照合と先端の寸法確認はできていない。

[パークスの公式俯瞰写真](https://nambaparks.com/assets/images/pages/museum/slide03_03.jpg)、[南海の広告配置図](https://www.adnankai.co.jp/wp/wp-content/uploads/2024/07/01_1101_nanba_7set.pdf)、[新今宮4番のりば](https://commons.wikimedia.org/wiki/File:南海_新今宮駅_4番のりば.jpg)も形の照合に使った。外部写真をゲーム内に貼ったり、比較用の配布物へ収録したりしない。

なんば北側には[なんば広場の利用図面](https://www.namba-hiroba.jp/assets/uploads/2025/12/drawing2025-12.pdf#page=1)、[スカイオの施工写真](https://www.obayashi.co.jp/works/detail/work_2326.html)、[南海通の入口](https://nambanankai.com/about/)を使用。駅の東は[施設の案内](https://nambacity.com/access)、[交差点の写真](https://kansai-sanpo.com/nansan-street2025mar/)、国土地理院の[地図](https://maps.gsi.go.jp/xyz/std/18/229742/104133.png)と[航空写真](https://maps.gsi.go.jp/xyz/nendophoto2017/18/229742/104133.png)を比較した。駅両側の建物は国土交通省 [Project PLATEAU](https://www.mlit.go.jp/plateau/open-data/) の「3D都市モデル（Project PLATEAU）大阪市（2025年度）」の建物の輪郭・計測高も参照し、ゲームの敷地に合わせて作図した。元データの形状をそのまま配布していない。

## 原本・再生成

正本は [Blenderシーン](../../tools/namba/namba-city.blend) と [生成スクリプト](../../tools/namba/build.py)。Blender 4.3.2 を使い、リポジトリのルートから以下を実行する。

```sh
blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/namba/build.py
python3 tools/namba/verify.py
blender -b --factory-startup -t 2 --python-exit-code 1 -P tools/namba/reopen.py
npm run typecheck
```

- `tools/hamadera/build.py` のポリゴン・UV・アトラス、BVHによる拡散光の焼き込み、頂点の結合、GLB出力を再使用する。浜寺の原本自体や共通のアトラスは編集しない。X は線路の右、Y は堺からなんばへ向かう距離、Z は高さ。単位は m。シーンでは部材ごとに480 mの間隔を空け、GLBでは各部材をローカル原点に戻す。
- `Shell_NM_*` は通常版と軽量版に共通。`Detail_NM_*` は通常版の近景に限る。輸送時は画像を重複させず、読み込み時に北部区間と同じ浜寺用の材質を割り当てる。`src/world/field/namba-city.glb.gz`、`namba-city-lite.glb.gz`、`namba-garden.json` がゲームで使うファイル。展開した作業用GLBは配布しない。
- `verify.py` は頂点・面・色・法線・UV・軽量版と通常版の一致、樹木ごとに根元と土台が一致するかを検査する。共有植生を置く位置は固有敷地の座標から出力し、地面に投影し直さない。屋上の植物が道路まで落ちるのを防ぐ。
- `tools/namba/` の `terminal.py`、`hall.py`、`roofplant.py` がなんば駅。`parks.py`、`garden.py`、`cinema.py`、`arrival.py`、`motor.py`、`promenade.py`、`south.py` がパークスと駅南口。平面図の南が上であるため、`parkXY` で建物側の座標へ変換してから線路に対して配置する。
- `hiroba.py`、`plaza.py`、`wings.py`、`city.py`、`skyline.py` が百貨店の外観、広場、駅の両側の街路と駅下の店舗。駅東の店舗の軒は `src/world/field/namba-shops.json` に範囲を出力し、補完家屋との重複を防ぐ。地図や店の範囲を変えたときは[区間外の建物と乱数の照合](qa.md#区間外の住宅公園街路樹)も行う。
- `shikitsu.py`、`streets.py`、`civil.py`、`hotel.py`、`nipponbashi.py`、`grounds.py`、`emi.py` が敷津東と今宮戎付近。`shin.py`、`shinsteel.py`、`interchange.py`、`lantern.py`、`hanazono.py` などが新今宮とJRの乗り換え・駅前。全ての読み込み順は `build.py` を参照。
- `src/world/north/` の `yard.ts` と `stone.ts` が線路の広がりに追従する道床、`hall.ts` と `shin.ts` が駅の部材配置、`places.ts` が街区と植栽、`field.ts` が材質と距離による表示切替を担当する。
- `reopen.py` は保存済みの浜寺となんばの原本を開き、同梱した表面・凹凸用の画像を照合する。編集用に広げた位置と表示材質だけをメモリ内で戻し、通常と軽量の両方を一時フォルダーに再出力する。配布用GLBを展開し、各部材の頂点位置・法線・色・UV・面の頂点順をバイト単位で照合する。元ファイルは変更しない。
