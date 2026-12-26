# 泉大津～泉佐野の護岸と外構

[初回の10駅間](../README.md)の駅設備、建物、橋桁と道路の修正を残し、地域ブランチで湊までの a77c88e、南部の 61ebe45、中央の ac8c52c を順に統合した。景観の変更は fe50b96、南部統合後は c553d0d、中央統合後は 1ebbbd0。中央更新で競合した osm-town.ts の樹木の接地影・狭い宅地と stations.ts の駅床は両地域の条件を併存させた。泉大津駅と泉佐野駅の設備は担当外。公開の判断は別途行う。

## 10駅間の実装範囲

敷地数は下りで駅中心間の地域キットの配置を集計したもの。戸数ではなく、低い境界、排水帯、植栽や中層棟を含む。護岸の単位は両岸合計の8 m部品。河道の曲がりに合わせるため実長は変わる。

|駅間|敷地|護岸|初回から維持したものと今回の仕上げ|
|---|---:|---:|---|
|泉大津～忠岡|370|32|高架と大津川の長い桁、広い水面の明暗と岸の段差|
|忠岡～春木|125|0|春木の緑の上屋、戸建て前の低木・石積み・小径。空地を残す|
|春木～和泉大宮|298|38|春木川の曲がる流路に合わせた護岸、板天井と白壁|
|和泉大宮～岸和田|187|0|高架と窓帯、宅地と駐車場の地面の質感|
|岸和田～蛸地蔵|182|0|高架際の集合住宅の足元、低い対向式ホーム|
|蛸地蔵～貝塚|417|40|津田川手前の敷地端、鋼桁下に浮いていた重複水域の除去、島式ホーム|
|貝塚～二色浜|353|26|近木川の道路・堤防の切れ目、駅の青灰色の上屋|
|二色浜～鶴原|187|22|見出川の両岸と桁下の水面、住宅との境界|
|鶴原～井原里|210|0|農地の開放感を残し敷地を区切る。交差点の舗装を維持|
|井原里～泉佐野|297|0|曲線高架と集合住宅、沿線の敷地と土の陰影|

## 実景の照合

[国土数値情報の鉄道データ 2021年](https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-21/N02-21_GML.zip)の駅と線形から位置を絞り、[地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)の2021年度写真で線路・水路・住宅の関係を確認した。下記はズーム17で周囲を含め3×3枚を見た中心。図の再配布はしていない。

* [大津川](https://cyberjapandata.gsi.go.jp/xyz/nendophoto2021/17/114833/52141.png)の広い河川敷と[春木川](https://cyberjapandata.gsi.go.jp/xyz/nendophoto2021/17/114830/52149.png)の市街地の蛇行。幅の違いは既存の地形を使う。
* [津田川](https://cyberjapandata.gsi.go.jp/xyz/nendophoto2021/17/114820/52159.png)の斜交と岸の住宅、[近木川](https://cyberjapandata.gsi.go.jp/xyz/nendophoto2021/17/114814/52167.png)と[見出川](https://cyberjapandata.gsi.go.jp/xyz/nendophoto2021/17/114812/52170.png)の河岸と住宅・畑の切り替わり。
* [忠岡～春木](https://cyberjapandata.gsi.go.jp/xyz/nendophoto2021/17/114832/52146.png)では幹線道路と住宅の間に空地が見えるため、線路際の一部に低い外構だけを置いた。[他の駅間の参照点](../../senshu-houses.md)も使用した。

## BlenderからThree.jsまで

浜寺の build.py と石津川の shore.py を読み、直線8 mの元形状として護岸、笠石、葦、UV、アトラスとAOを生成する。現場では2 mごとに河床の深さ4.75、3.26、0.58 mを探り、法尻・水際・天端を合わせた。線路中心付近の8 m、道路・切土、河道が急変する断面には配置しない。川ごとに本体をまとめ、通常版のみ細部を別描画する。水面は石津川と同じシェーダーを既存の水域に設定し、橋の下を暗くする。大阪の敷地材と接地影、浜寺の植栽を再使用し、狭い場所では排水帯と生け垣を残す。

|圧縮GLB|通常版のバイト数 / 三角形|軽量版のバイト数 / 三角形|
|---|---:|---:|
|senshu-bank|117,647 / 448|48,759 / 228|
|senshu-mid|1,829,846 / 48,194|798,579 / 23,318|

[資産検査](qa/assets.txt)。元データは tools/senshu/senshu-bank.blend と senshu-mid.blend。次の順で再生成する。

```sh
for script in build banks; do
  blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/senshu/$script.py
done
python tools/senshu/verify.py
```

## 同じ視点での比較

左は地域版 2ed626d、右は護岸と敷地を反映した fe50b96 のゲーム画面。南部・中央統合前に収録した。空港・紀ノ川はこの2コースの範囲外。中央統合後は境界の泉大津駅の床にも中央の更新が入る。統合後は別に通常入口・建築限界・道路・水面を検証した。初回の7db8067との比較は[前の記録](../README.md)に残している。

[5河川の橋上](Senshu-Final-Rivers.webp)・[忠岡～春木と道路の確認地点](Senshu-Final-Streets.webp)・[浜寺と同画角の住宅・上屋](Senshu-Final-Reference.webp)

|範囲|下り昼 960×600|上り昼 320×690|下り夜雨 393×852|
|---|---|---|---|
|泉大津～岸和田|[沿線](Senshu-Final-A-PC.webp)・[ホーム](Senshu-Final-A-Stations.webp)|[沿線](Senshu-Final-A-Up.webp)|[ホーム](Senshu-Final-A-Rain.webp)|
|岸和田～泉佐野|[沿線](Senshu-Final-B-PC.webp)・[ホーム](Senshu-Final-B-Stations.webp)|[沿線](Senshu-Final-B-Up.webp)|[ホームと泉佐野手前](Senshu-Final-B-Rain.webp)|

[39視点の描画量](frames.csv)。スマホ幅は描画倍率0.75。駅と住宅の大半は初回のままなので、護岸の変化は上記の橋上5枚で確認する。線路から約215 mの近木川側道は護岸の配置域外にある。道路が水上で交差する簡略地形と遠方の単色の水面が残る。河川敷の砂州や植物の種類、建物個々の外装は省略または推定。駅舎の全面や個別の戸建てを実測していない。

夜雨では駅構内の柱やホーム端が見えるが、井原里～泉佐野の線路脇の住宅地を向いた視点は路面が暗い。主要視点の平均描画量は次のとおり。低価格端末での実測FPS・初期読込秒数は未確認。

|条件|旧→新の平均描画回数|旧→新の平均三角形数|
|---|---:|---:|
|960 px 昼 19枚|254 → 265|851,796 → 860,997|
|320 px 昼 10枚|140 → 147|531,457 → 547,605|
|393 px 夜雨 10枚|234 → 243|676,404 → 684,054|

## 統合後の検査範囲

* [ビルド](qa/build.txt)・[必須回帰](qa/critical.txt)。Viteのチャンク容量警告があり、主JSは3,493.33 kB、gzipで851.75 kB。
* [道路](qa/roads.jsonl)は地域上下4コースとなんば～泉佐野の上下について舗装穴・障害物・経路閉塞が0件。[地域部品と接地](qa/ground.txt)では上下各158部品の法尻・天端と埋まる頂点を確認した。検査対象の上端頂点は線路基準から約8 m以上離れ、舗装内に入る頂点は0。庭の部品は下り293、上り278。敷地数の差は進行方向別の配置処理による。
* [津田川の水面](qa/tsuda.txt)は岸和田起点の s=1704、l=15・23・32 m で上方からレイを落とし、上下とも最初の面が水面の高さ−3.600 mだった。重複水域の判別は当該地点の5頂点の形状に限定した。
* 建築限界は a77c88e を差分基準とした。[泉大津発](qa/kishiwada.txt)・[岸和田発](qa/izumisano.txt)は通常版、[泉大津着](qa/kishiwada-up.txt)・[泉佐野発](qa/izumisano-up.txt)は軽量版。標準0.4 mの分割で同座標の三角形を除く。従来の BatchedMesh は対象外。今回の護岸は Mesh、外構は InstancedMesh。相互干渉は敷地同士、敷地と駅・橋・壁、駅部品同士を向き付きの直方体で検査した。全構造物の全三角形同士を照合した結果ではない。

* 差分は通常版3,736,614三角形、軽量版2,189,006三角形。建築限界の違反、検査した部品同士の干渉、敷地原点の接地不良はいずれも0件。
* [中央統合後の通常入口](Senshu-Final-Entry.webp)は[PC](qa/pc.txt) 1024×640 と[スマホ幅](qa/phone.txt) 393×820 で上下各10駅間、計40件。Vite開発版の通常タイトルで普通列車の始発と終着を選び、運転開始・運転台・停車中の開扉・タイトル復帰を確認した。通常版と軽量版それぞれで座席・外構・護岸の3資産がHTTP 200。撮影はアニメーションの進行を制御し、上下の最初の駅間でゲームの描画面を記録した。全区間の走破試験や物理端末での検証は行っていない。

再現には[初回の検査コマンド](../README.md)の BASE に a77c88e の作業ツリーを指定する。追加検査・比較は次のとおり。old、new は各Viteポート、out は既存の出力先とする。浜寺の比較には前回の同条件撮影を使用した。

```sh
npm run verify:road-scene -- --strict kishiwada kishiwada-up izumisano izumisano-up namba-izumisano izumisano-namba
node tools/senshu/roads.mjs kishiwada izumisano kishiwada-up izumisano-up --strict
node tools/senshu/tsuda.mjs izumisano izumisano-up
for r in kishiwada izumisano; do
  python tools/senshu/views.py "$old" /tmp/old "$r" --all >"/tmp/old-$r"
  python tools/senshu/views.py "$new" /tmp/new "$r" --all >"/tmp/new-$r"
done
python tools/senshu/metrics.py /tmp/old /tmp/new >docs/senshu/banks/frames.csv
python tools/senshu/boards.py /tmp/old /tmp/new /tmp/shama "$out" --banks
python tools/senshu/entry.py "$new" /tmp/desktop --step --assets --pc
python tools/senshu/entry.py "$new" /tmp/mobile --step --assets
python tools/senshu/evidence.py /tmp/old /tmp/new /tmp/desktop /tmp/mobile "$out" --banks
python tools/senshu/evidence.py /tmp/old /tmp/new /tmp/desktop /tmp/mobile "$out" --banks --entry
```
