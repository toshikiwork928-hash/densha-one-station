# 泉大津～泉佐野　10駅間の景観

基準は 7db8067。泉大津・泉佐野の駅設備、ダイヤ、走行位置、車両、HUD、扉、天候の仕様は変更しない。普通列車で隣駅を選べる通しコースと、比較用の泉大津～岸和田・岸和田～泉佐野の双方向を分けて確認する。

## 実景と実装の対応

[国土地理院2021年度空中写真の10地点](../senshu-houses.md)を再確認した。駅の色や構造は[ホーム写真記録](../station-architecture-reference.md)と[岸和田以南の駅舎・河川資料](../kishiwada-izumisano-reference.md)に照らし、立体部品を既存の柱間や橋の長さに合わせた。航空写真は駅間ごとの参照点で、写真に写らない部分は既存の地図・線形データを使った。窓割りや建材、照明器具、植栽、橋の塗色・ボルト位置は推定である。

南海公式の構内図で[忠岡](https://www.nankai.co.jp/library/traffic/station/pdf/tadaoka.pdf)・[春木](https://www.nankai.co.jp/library/traffic/station/pdf/haruki.pdf)・[蛸地蔵](https://www.nankai.co.jp/library/traffic/station/pdf/takojizo.pdf)・[二色浜](https://www.nankai.co.jp/library/traffic/station/pdf/nishikinohama.pdf)の対向するホームと出入口の向きを確認した。二色浜の図は構内踏切が載る旧配置で、現在の改札配置を示す根拠には使っていない。

|区間|今回の重点|敷地・排水部品|橋側面|高架壁|
|---|---|---:|---:|---:|
|泉大津～忠岡|大津川の桁際と中桟、忠岡の背面壁側の淡色上屋|370|76|360|
|忠岡～春木|狭い住宅地、春木の緑系の縁と木質天井|47|0|0|
|春木～和泉大宮|春木川の手すり、和泉大宮の板天井と白壁|298|28|0|
|和泉大宮～岸和田|高架壁と岸和田の柱間に収まる上部窓帯|187|0|366|
|岸和田～蛸地蔵|高架の縁、蛸地蔵の低い相対式上屋|182|0|330|
|蛸地蔵～貝塚|津田川の鋼桁、貝塚の島式ホームと階段開口|365|52|0|
|貝塚～二色浜|近木川の道路橋取付部、高架と青灰色の上屋|353|72|658|
|二色浜～鶴原|見出川と住宅際の排水帯、鶴原の木質上屋|187|48|0|
|鶴原～井原里|畑や空地を残した敷地境界、井原里付近の道路の曲がり角|210|0|0|
|井原里～泉佐野|井原里の屋根、曲線高架と線路際の集合住宅|297|0|280|

数量は下りの駅中心間で数えた通常版のインスタンス数。排水帯を含むため棟数とは異なる。空地の用途は変えず、既存の戸建て、駅出入口、座席を使う。蛸地蔵西駅舎の装飾、岸和田の外壁全面、遠景の工場や個別の住宅は簡略表現。外壁全面の実測や実機のフレームレート検証は行っていない。

## 再生成と検証

Blender 4.3.2でリポジトリ直下から実行する。浜寺のアトラス、BVHで焼く隅の陰影、住宅関数と大阪市内の部品を共用し、区間専用の中桟・ガセット、上屋、排水溝を加えた。元データは [senshu-mid.blend](../../tools/senshu/senshu-mid.blend)。通常版は法線マップ付きで47,432三角形、圧縮時1,811,399バイト。軽量版は輪郭・接地と窓・照明を残した22,520三角形、779,415バイト。地域外では専用GLBを要求しない。南北の通し運転で共通形状は大阪市内版のメッシュを使う。

```sh
blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/senshu/build.py
python tools/senshu/verify.py
npm run build
npm run verify:critical
npm run verify:road-scene -- --strict kishiwada kishiwada-up izumisano izumisano-up
node tools/senshu/roads.mjs kishiwada kishiwada-up izumisano izumisano-up
# BASE は 7db8067 の作業ツリー
for route in kishiwada izumisano kishiwada-up izumisano-up; do
  quality=full
  case "$route" in *-up) quality=lite ;; esac
  NORTH_ASSETS=$quality node --max-old-space-size=5200 tools/senshu/delta.mjs "$BASE" --route=$route --service=local --all
done
```

道路は元の車道と実際に読み込む新規敷地を別々に検査する。建築限界は変更前後でワールド座標が完全一致する三角形を個数分だけ差し引き、追加分を既定の0.4 m間隔で検査する。変更していない既存物の全数無違反を保証するものではない。別途OBBで敷地同士、敷地と駅・橋・壁、駅モジュール同士の衝突を調べる。地形高は敷地の原点で照合し、排水帯は配置時に両端と中心の左右も確認する。意図的に接する継ぎ目を含めた全三角形同士の交差試験ではない。

## 比較条件

```sh
# 基準と候補のViteポートを5650と5651にした場合
for r in kishiwada izumisano; do
  python tools/senshu/views.py 5650 /tmp/sold "$r" >"/tmp/old-$r"
  python tools/senshu/views.py 5651 /tmp/snew "$r" >"/tmp/new-$r"
done
python tools/senshu/views.py 5651 /tmp/shama shiokaze --width=960
python tools/senshu/metrics.py /tmp/old /tmp/new >docs/senshu/frames.csv
python tools/senshu/boards.py /tmp/sold /tmp/snew /tmp/shama /tmp/boards
python tools/senshu/entry.py 5651 /tmp/mobile --step --assets
python tools/senshu/entry.py 5651 /tmp/desktop --step --assets --pc
```

[39組の測定値](frames.csv)。Chromiumの描画1フレームあたりの平均値を丸めた。端末性能の測定値ではない。320・393pxは画素比0.75。下りの夜雨は9駅と泉佐野手前の沿線。上りは逆方向から駅間を見た画像。

|条件|描画呼び出し 旧→新|三角形 旧→新|
|---|---:|---:|
|960×600 昼|241→254|770,163→851,796|
|320×690 昼|134→140|495,633→531,457|
|393×852 夜雨|226→234|636,276→676,404|

## 泉大津～岸和田の4駅間

[沿線](Senshu-A-PC.webp)・[駅](Senshu-A-Stations.webp)・[上り320px](Senshu-A-Up.webp)・[夜雨393px](Senshu-A-Rain.webp)。左が旧版、右が地域候補。下り通常版1,336,280三角形、上り軽量版680,648三角形の差分で建築限界違反0。新規敷地は下り902、上り909、OBB干渉・接地ずれ0。道路の舗装欠けと干渉は各方向0。
