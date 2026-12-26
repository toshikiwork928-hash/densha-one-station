# 泉大津～泉佐野　10駅間の景観

[護岸・外構の追加更新と統合後の検査](banks/README.md)を参照。以下は初回の記録で、末尾の競合解消案は地域ブランチに適用済み。

## 初回の範囲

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

## 岸和田～泉佐野の6駅間

[沿線](Senshu-B-PC.webp)・[駅](Senshu-B-Stations.webp)・[上り320px](Senshu-B-Up.webp)・[夜雨393px](Senshu-B-Rain.webp)・[浜寺との同一条件比較](Senshu-Reference.webp)。浜寺の地上住宅と岸和田発の高架では、地盤と線路の高低差で見下ろし角が変わる。両方向の駅間画像39組は道路の最終調整前に撮影した。調整後の河岸と交差点は別途拡大して確認した。

### 道路と統合時の注意

- 下りの近木川付近では、地形の溝が岸の平面交差にも及ぶため、道路橋の高欄や桁が別の車道を塞いでいた。基準座標 s=4033 m の前後110 mで道路中心線の実交差に従い開口する。s=4037.2 m、横位置−227.1 mの斜交部では曲線内側の短縮を考慮して高欄を後退させた。
- 井原里付近の s=6400.8 m、横位置174.7 mで屈曲する車道に既存の面取りを適用した。下り・上りとも舗装欠け3標本が0、障害34・31標本が0。[道路検査](qa/roads.json)・[新設敷地と道路の検査](qa/new-parcels.txt)。検査件数は地点数ではなく接触したサンプル数。
- 中央の道路候補2762fcfは未統合。git merge-tree で7db8067と比較したところ、候補との競合はどちらも全体表1、osm-town.ts 1、stations.ts 3、structures.ts 3か所。統合時は中央の湊・石津川用 fitPlatform と泉州の midRoof、既存の大阪市内の高架脚基部と中央の偏心処理をそれぞれ残す必要がある。
- ビルドはViteのチャンク容量警告あり。ゲーム本体のJSは3,452.31 kB（gzipで834.84 kB）。基本の近景キットと別に地域GLBを読み込む。ビルド、必須回帰は同一の src と assets で実施。道路の診断用に検査スクリプトの最大表示件数を拡大した作業コピーで走らせ、道路の最終集計はリポジトリの標準スクリプトに戻した。

下り通常版の差分2,253,284三角形、上り軽量版の差分1,100,412三角形で建築限界違反0。新規敷地は下り1,594、上り1,559。両方向とも検査対象同士のOBB干渉・地形高のずれ0。[下り](qa/izumisano.txt)・[上り](qa/izumisano-up.txt)・[泉大津発](qa/kishiwada.txt)・[泉大津着](qa/kishiwada-up.txt)・[GLB検査](qa/assets.txt)・[ビルド](qa/build.txt)・[必須回帰](qa/critical.txt)。

## 通常入口と統合に備えた確認

[通常入口の上下](Senshu-Entry.webp)・[PCログ](qa/pc.txt)・[スマホ幅ログ](qa/phone.txt)。ブラウザの通常タイトルから区間セレクタで始発・終着を選び、運転開始、運転台、扉状態、タイトル復帰までを確認した。なんば発と泉佐野発の普通で各10通り、1024×640と393×820で計40通り。走破試験と端末実機試験は対象外。初回読込の所要時間はソフトウェア描画と並列処理に依存するので実機の見積もりには使っていない。

作業中に main が a77c88ec92106d309b7fec3ec96e9e54e6c3c829 に進んだ。地域ブランチは7db8067起点のまま。a77c88eとの仮統合で競合した3ファイルについて、湊の専用ロット材質・配置、湊と石津川の上屋、両地域の道路処理を併存させる[解消案](qa/a77c88e.patch.gz)を用意した。差分の基点は a77c88e。**このSHAの3ファイルだけ**に適用し、他の非競合差分が入った作業コピーで型検査と[上下4コース道路検査](qa/combined-roads.jsonl)を通過した。仮統合後のビルド・通常入口・必須回帰は本番統合時の確認事項。以後mainが動いた場合は対応する3ファイルの変更も保持すること。

```sh
# 競合時に取り込む3ファイルだけを、別ディレクトリで復元する
temp=$(mktemp -d)
git archive a77c88e src/world/north/field.ts src/world/osm-town.ts src/world/stations.ts | tar -x -C "$temp"
gzip -dc docs/senshu/qa/a77c88e.patch.gz | (cd "$temp" && git apply -)
```

## 橋と交差点の追加比較

[河川橋5地点](Senshu-Rivers.webp)・[敷地境界・近木川側道と井原里の舗装](Senshu-Streets.webp)。最終の道路補正後、車道を横断していた橋の欄干が交差点の両側で切れ、井原里の屈曲箇所の舗装が連続することを確認した。近木川は道路が水面の上で交差する簡略地形が残る。修正対象は走行面への干渉、舗装の途切れと取り付けの勾配で、河道や堤防の再測量はしていない。

```sh
for r in kishiwada izumisano; do
  python tools/senshu/views.py 5650 /tmp/sold "$r" --bridge --width=960
  python tools/senshu/views.py 5651 /tmp/snew "$r" --bridge --width=960
done
python tools/senshu/evidence.py /tmp/sold /tmp/snew /tmp/desktop /tmp/mobile /tmp/boards
python tools/senshu/evidence.py /tmp/sold /tmp/snew /tmp/desktop /tmp/mobile /tmp/boards --entry
```

忠岡～春木の追加視点は既存の戸建てと空地を正面に置いており、この向きでは変化が小さい。植栽の反復や遠景の単純な壁が残る地点もある。区間全体の変化と判定する際は上屋・沿線・逆方向の各画像を併用する。
