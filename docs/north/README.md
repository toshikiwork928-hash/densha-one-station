# 堺〜なんば　F09 の制作・検査記録

比較元は main の fae752aa98a783a82e68b5f33cada7021808593a。地域ブランチ scenery/sakai-namba の作業記録。公開判定は親の統合後に別途実施する。全区間で実機未測定。

## 対象と出典

平面比較は[国土地理院の年度別空中写真](https://maps.gsi.go.jp/development/ichiran.html)の2017年度だけ。北を上にしてズーム16、X57428〜57435、Y26032〜26051のうち線路を含む範囲を閲覧。中央付近は約1.96 m/px。2021年度は大阪側に欠測があり不採用。各行の地名リンクは同じ航空写真と標準地図。ゲームの数値は namba のホーム中央 s と線形に沿う距離、右が正。逆向きと直通では sectionFrame の駅対で対応。OSM 元データは既存の src/data/osm/namba.json（© OpenStreetMap contributors, ODbL）。航空写真と異なる年代の撮影物は構造の種類・横断面だけ参照。写真、ロゴ、地図の画素は配布物に使用しない。

|区間・s (m)|平面の観察と基準点|制作と検査|
|---|---|---|
|堺〜[七道](https://maps.gsi.go.jp/#16/34.5921/135.4805/&base=std&ls=std%7Cnendophoto2017&disp=11) 110–1710|堺の北東に水路を横断。西に工場と低層街区、七道北西に大型店。駅南で線間が開く|高架側溝、陸屋根、七道上屋・掲示枠。検査中|
|七道〜[住ノ江](https://maps.gsi.go.jp/#16/34.6051/135.4875/&base=std&ls=std%7Cnendophoto2017&disp=11) 1710–3210|左曲線の先に大和川、西に斜めの道路橋、北岸で住宅地、駅西に検車区|大和川の格点・門構、住ノ江の独立屋根。検査中|
|住ノ江〜[住吉大社](https://maps.gsi.go.jp/#16/34.612/135.4904/&base=std&ls=std%7Cnendophoto2017&disp=11) 3210–4210|西の車庫が収束、公園の緑の東を通る。神社側は東|検修庫の換気棟・窓方立、住吉大社の朱色鋼材。検査中|
|住吉大社〜[粉浜](https://maps.gsi.go.jp/#16/34.6179/135.492/&base=std&ls=std%7Cnendophoto2017&disp=11) 4210–4810|東に別の軌道。公園の北から密集街区に入る|住吉大社の赤い外縁と粉浜の上屋。検査中|
|粉浜〜[岸里玉出](https://maps.gsi.go.jp/#16/34.628/135.4949/&base=std&ls=std%7Cnendophoto2017&disp=11) 4810–6010|東西の幹線道路を跨ぎ、東から高野線、西に支線|岸里玉出のホーム幅に合わせた中央谷屋根。検査中|
|岸里玉出〜[天下茶屋](https://maps.gsi.go.jp/#16/34.6365/135.4967/&base=std&ls=std%7Cnendophoto2017&disp=11) 6010–6910|西の支線が離れ、駅西に大きな屋根の街区|天下茶屋の連続した採光開口の見付け梁。検査中|
|天下茶屋〜[新今宮](https://maps.gsi.go.jp/#16/34.651/135.5005/&base=std&ls=std%7Cnendophoto2017&disp=11) 6910–8510|東側に萩ノ茶屋、北端でJRと交差|JR交差部・新今宮駅の閉じた鉄骨上屋。検査中|
|新今宮〜[なんば](https://maps.gsi.go.jp/#16/34.6635/135.5017/&base=std&ls=std%7Cnendophoto2017&disp=11) 8510–9910|今宮戎と道路高架の先でホームが扇状に開き、西側に段状の緑地|今宮戎の切妻と頭端9面の天井架台・灯具。検査中|

## 堺〜七道

[堺の構内図](https://www.nankai.co.jp/library/traffic/station/pdf/sakai.pdf)と[七道の構内図](https://www.nankai.co.jp/library/traffic/station/pdf/shichido.pdf)で2島から1島への変化と高架下の動線を確認。[七道のホーム写真](https://niaszs2007-hatst.blog.jp/archives/41717178.html)は1番線が左、2番線が右の堺向き。柱から外に上がる屋根、桁の上下フランジ、後面の掲示枠を参照。旧版の平板から幅5.2mの中央谷、端部+0.55mへ変更。高さと桁断面、掲示内容の代わりの色面は推定。堺の独立屋根、既存の水路・道路・駅前デッキは維持。各住宅の完全な配置照合はしていない。

## 実装と再現

* Blender 4.3.2 にて `blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/north/build.py`。原本 tools/north/north.blend は Z 上、単位m。箱の中心・寸法・傾き・色・近景フラグを src/world/north/parts.json に書き、既存 GeoBatch に結合。GLBの個別取得なし。スマホ判定では細い格子・ボルトを省く。実行時の照明を使用。
* 地面や道路を新設せず、既存描画で採用済みの陸屋根の -X,+Z 側を使用。既存塔屋・逆側の配管を避けた台座から立ち上げる。設備は推定。高架の蓋付き側溝は床版上面 +0.02 m と既存高欄の2m断面に追従。段差部と低い開放高架、橋を除外。運行、駅の床、車両、区間、ダイヤ、雨雪制御は変更しない。
* `node_modules/.bin/esbuild tools/north/check.ts --bundle --platform=node --format=esm --external:three --outfile=node_modules/.cache/checknorth.mjs && node node_modules/.cache/checknorth.mjs`。8経路で追加断面端と走行線の水平距離を測る。連続包絡や補助線すべてを保証する検査ではない。
* `npm run verify:road-scene -- --strict namba namba-up` の旧版は未舗装151/150、支障76/68、経路支障64/64。標準の verify:clearance はテストの document.createElementNS と env.fog が欠けるため、`sh tools/north/clearance.sh` で検査用の束ねたJSだけにスタブを補う。
* 各版の Vite に対して `python tools/north/capture.py 5212 /tmp/old` のように実行。Chromium、外部CDN遮断、検査用カメラの高さ3.35m、60m前方を注視。PC 960×600 中品質、320×690低品質昼、393×852低品質夜雨。縦は描画倍率75%。中間と到着側12%地点。乱数初期値を固定、フレーム手動進行、天候の時刻には実時間の差あり。描画統計と画像読出し時間は実機FPSに換算しない。通常入口は別試験。

## 七道以北の照合

[住ノ江駅の写真](https://niaszs2007-hatst.blog.jp/archives/41717176.html)と[構内図](https://www.nankai.co.jp/sites/default/files/2024-02/suminoe.pdf)で複々線の両島と白い支柱、勾配屋根を照合。大和川の2連の単線橋は既存の鋼桁と80mトラスを維持。下記の側面照合後に斜材を再製作。開放高架は無施工。連続側溝を400m単位に分割し、遠方の描画を制限。

[住吉大社の地上・ホーム写真](https://niaszs2007-hatst.blog.jp/archives/41717172.html)と[構内図](https://www.nankai.co.jp/traffic/station/sumiyoshitaisha.html)で独立した中央谷屋根と朱色の柱・横梁を確認。西の検修庫は既存の建物内に主棟を保ち、帯窓方立と軒、換気棟を追加。換気棟の高さと本数は工業建築の推定表現。

[粉浜の駅写真](https://niaszs2007-hatst.blog.jp/archives/41717171.html)と[南海構内図](https://www.nankai.co.jp/traffic/station/kohama.html)で2面の島式と低彩度の骨組みを確認。住吉大社側の外縁はホーム写真で見える赤色を腰と上端に限定し、短い駅間で次駅の灰色と区別。

[岸里玉出の地上写真](https://niaszs2007-hatst.blog.jp/archives/41717167.html)と[南海構内図](https://www.nankai.co.jp/traffic/station/kishinosatotamade.html)で本線島式と汐見橋線側の片面を照合。島式の既存幅6.6mに合わせ、梁の半幅を拡張し棟の高低を反転。既存の支線の停車位置と柱位置を維持。

[天下茶屋のホーム写真](https://niaszs2007-hatst.blog.jp/archives/41717164.html)では長い採光開口が進行方向に伸び、開口を鉄骨が横断する。既存の幅3.5mの2列を塞がず、乳白の縁桁と10m間隔の横つなぎを勾配に合わせた。位置・ピッチは既存の鉄骨に合わせた近似。

[新今宮駅のホームからの写真](https://niaszs2007-hatst.blog.jp/archives/41717160.html)と[構内図](https://www.nankai.co.jp/traffic/station/shinimamiya.html)を参照。JRを下層のまま維持し南海の覆屋を暗い通し材と斜材で分節。トラスの節数は推定。

[今宮戎のホーム](https://niaszs2007-hatst.blog.jp/archives/41717157.html)の棟と側柱、[難波のホーム](https://niaszs2007-hatst.blog.jp/archives/41717140.html)の連続する白い灯具を参照。今宮戎の既存の一列柱は残して切妻と方杖に変更。難波は駅構内の梁下に長手架台と淡色の器具を設置。光源の制御には触れない。


## 初稿の記録

|駅間|Push後にローカルと照合したコミット|
|---|---|
|堺〜七道|[66fbfdbf](https://github.com/toshikiwork928-hash/densha-one-station/commit/66fbfdbf03cfca86644da073a0c1105fd4abbaae)|
|七道〜住ノ江|[22338c21](https://github.com/toshikiwork928-hash/densha-one-station/commit/22338c21f0d3b2a65d13da1ec14282d911bcddc1)|
|住ノ江〜住吉大社|[9847b097](https://github.com/toshikiwork928-hash/densha-one-station/commit/9847b09723352d5e75a99967a9969b454f6428ce)|
|住吉大社〜粉浜|[572d1960](https://github.com/toshikiwork928-hash/densha-one-station/commit/572d1960f0289bc070a5735b12729b37bd9e7f17)|
|粉浜〜岸里玉出|[b64acc8a](https://github.com/toshikiwork928-hash/densha-one-station/commit/b64acc8a109e06e97b85197c882abd10aa833d1b)|
|岸里玉出〜天下茶屋|[1a1b32e1](https://github.com/toshikiwork928-hash/densha-one-station/commit/1a1b32e110f2b17babc7197696705e30c43aaced)|
|天下茶屋〜新今宮|[2c42d58b](https://github.com/toshikiwork928-hash/densha-one-station/commit/2c42d58bdaa646d39638a1b4c327c87057aefe2f)|
|新今宮〜なんば|[0b8759e2](https://github.com/toshikiwork928-hash/densha-one-station/commit/0b8759e22a3912ca36becb9841124314c25a1d18)|

* 0b8759e2 で npm run build 成功。Vite 6.4.3 の本体JSは旧版3,402.59 kB、新版3,408.14 kB。gzip見積もりは814.67→816.57 kB。Blender製パーツの中間表は2,043バイト。追加画像のダウンロードは不要。最初の七道単独版の高架側溝は広い範囲をまとめて描いていたため、次の駅間で400m単位の距離カリングに修正した。
* [道路の厳格検査の出力](road.jsonl)は両方向とも旧版とJSON一致、未合格。先頭の事例と件数を照合し、全障害位置の個別照合は未実施。[走行線と側溝の検査](edges.txt)では8経路で最小2.71m。上屋や陸屋根の検査とは別。数値はスキップ判定前の側溝候補も含む。
* [地域回帰](region.txt)は verify-shichido-deck、verify-namba-scenery、verify-yamatogawa-highway の順。各 scripts/NAME.ts を check.ts と同じ手順に --loader:.css=empty を加えて実行。七道駅前階段等と道路との最小平面間隔は0.90m、桁下は5.08m。既存空間を保持。

## 大和川橋梁の再比較

[2017年5月2日の東側からの実車写真](https://noroma.en-grey.com/南海電鉄/南海%20本線%20住之江-七道)（[写真](https://nblog.cnobi.jp/v1/blog/user/da84f774860e732103bbfc7e4643c99f/1507454336)）を確認。10000系の背後と手前の鋼材が重なるため、同一側の上弦と下弦の接点を追った。写真を幅880pxに換算し、左端側の高さは約140px、斜材の水平投影約80〜90px。初稿の5等分では16m/8.4m≒1.90で緩すぎた。斜材1本あたり5m/8.4m≒0.60のワーレントラスに修正、端柱も斜めにし中間の垂直材を撤去した。80m全体は写真外まで続くので8山は推定。既存の明るい緑の鋼桁と河岸の形状は残る。

[再比較画像](proof/yamato.webp) は左が fae752a、右がトラス修正後。上段は s=2190m からの進入、下段は s=2265m の東から。実写とは焦点距離と撮影位置が異なる。[8経路での実形状検査](river.txt)は両単線橋の三角形数・走行線からの水平離隔・軌道上の下端高さ。tools/north/river.ts を check.ts と同一手順で実行、橋の前後40mが直線か検査後、各三角形全体を横軸へ投影。高さ6.2m未満の鋼材は線路中心から最小2.388m、中心左右2m内の構造物は軌道原点から8.988m以上。トラスのみを対象とし、既存の前後鋼桁・架線は別。画像は python tools/north/river.py /tmp/rivercmp 5212 5213 と python tools/north/collage.py /tmp/rivercmp docs/north/proof/yamato.webp で再生成。

## 通常入口と統合前の確認

* [通常の開始ログ](entry.txt) は 0b8759e2。Vite の通常タイトル #line=shiokaze、昼の普通、縦393px。保存済み選択を復元し、駅選択欄の change と出発、休止、終了の各ボタンの click をブラウザー内で呼び出した。8駅間×2方向で発着駅と開始状態を照合。全16件で運転台、停車、開扉。代表は[堺発](proof/namba.jpg)と[七道発](proof/namba-up.jpg)。手動タッチのヒット領域、ノッチ操作での全線完走、物理端末は未検査。再現は python tools/north/entry.py 5211 /tmp/ntitle。
* 0b8759e2 の npm run verify:critical は成功。作業開始後に main に入った 40f6bb7 の scripts/survey-camera-inputs.ts を実行し94件のうち[北側の通常入口16件](camera-inputs.json)を抽出。これは入力台帳。画像比較は単独コースの別の固定視点で、台帳の3地点の撮影完了を意味しない。40f6bb7 の作業コピーへ本地域差分と大和川修正を仮適用し npm run build 成功。main は更新していない。
