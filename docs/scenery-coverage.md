# 景観改修の実施表

## 公開済みの範囲と今回の候補

公開済みの基準は**実在47駅間と架空1駅間**。本線・空港線43駅間と高野線4駅間は通常の区間選択で扱う。架空の桜ヶ丘〜みなと川は開発入口限定で、通常入口には表示しない。

以下の各版でPagesのビルドと配信が成功した。

* `1753dc0`　泉佐野〜みさき公園の9駅間を含む本線・空港線43駅間（[Pages 51982805066](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51982805066)）
* `4cf9be9`　開発入口の桜ヶ丘〜みなと川を統合（[Pages 51989954870](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51989954870)）
* `68ea5d2`　橋本〜極楽橋の高野線4駅間を統合（[Pages 51993114704](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51993114704)）
* `4d907e0`　既存の1駅間、[なんば〜新今宮を詳細化](namba/README.md)（[Pages 52200052288](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/52200052288)）

**今回のF09候補**は[新今宮〜住ノ江の5駅間](osaka-south/README.md)の道床・街区を更新する。`b9bb7cb` に景観枝 `e46fd85` を統合。5駅間には従来の公開実績があるが、今回の変更は独立QA待ちで配信未確認。[線間と建物配置の判断](osaka-south/decisions.md)と[実装時の検査範囲](osaka-south/results.md)を参照。

公開範囲は駅間単位で数え、既存区間の詳細化は重ねて数えない。実景との照合・検収は場所や条件ごとに判定し、駅構造の対象51駅は駅単位で別に管理する。表の登録数は区間選択統合後の `d2b7211` を基準に31経路、延べ388駅、上下をまとめた48駅間。通常入口の30経路は、メニューで区間・方向・停車駅を選ぶ際に使う。

## 過去の検査・配信記録

以下の検収状況と累計は各版の記録。現在の公開範囲は冒頭、駅間ごとの変更は下表を参照。

77af46f で配信確認済みの浜寺公園〜諏訪ノ森に続き、諏訪ノ森〜石津川の駅間全体を更新。f40acb8 の実配信確認で2駅間目。[泉佐野〜堺の住宅](senshu-houses.md)は、この2駅間を含む19駅間に範囲を限定し上下各1地点を比較した。共通ベンチや住宅部材だけで完成にせず、その後の追加検査は下表に記す。

### 高野線4駅間の検収候補作成時

`4cf9be9` の本線・空港線43駅間と架空1駅間は配信済み。高野線4駅間は[検収用の追加比較](koya/README.md#樹林と駅周辺の追試)を参照。この時点で候補の表は登録48駅間を含み、配信済みは44駅間だった。

### 44/48駅間の景観統合時

本線・空港線43駅間は `1753dc0` の[Pages 51982805066](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51982805066) 成功と49ファイルの一致を確認済み。ここに[桜ヶ丘〜みなと川の再検収版](sakura/spring/README.md) `e8b53cc` を統合。架空1駅間は既存の開発入口で順方向のみ運転できる。通常の区間選択には追加していない。この時点で未統合だった4駅間は橋本〜極楽橋。44は当時の統合数。

### 堺〜なんばの8駅間

地域候補 `dc6fa78` で8駅間の景観改修と比較を完了した。main `7db8067` の配信は [Actions 51962189158](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51962189158) と公開物39件の照合で確認済み。制作の達成数と配信確認数を分けて扱う。

* [区間別の資料](north/README.md)では平面の比較を2017年度の航空写真に統一した。[浜寺の制作手順を使った近景・地上の仕上げ](north/ground/README.md)には Blender の元データ、通常・軽量GLBの生成方法、道路・建築限界の検査記録がある。
* 公開版 `77af46f` と[左側](north/ground/Osaka-Final-Blocks-L.webp)・[右側](north/ground/Osaka-Final-Blocks-R.webp)・[地上6景](north/ground/Osaka-Final-Ground.webp)・[393px夜雨](north/ground/Osaka-Final-Check-393.webp)を同じ視点で比較した。[浜寺との対照](north/ground/Osaka-Final-Field.webp)も保存した。前段階の[PC正面](north/districts/Osaka-Check-960.webp)・[320px逆方向](north/districts/Osaka-Reverse-mid.webp)は地上の最終調整前の記録。
* 通常入口でPCと393px、上下各8駅間の計32件を起動し、選択区間とタイトル復帰を確認した。全ダイヤの走破、物理スマホでの表示・速度・読込時間・メモリは未検証。
* 住宅の窓割りと敷地内の駐車区画は推定。住吉大社西側の外階段、遠景の建物、なんばの曲面を簡略化している。道路と主要構造物の干渉は検査対象の範囲で解消した。全物体間の接触を網羅する検査は行っていない。

### 空港線2駅間と紀ノ川〜和歌山市の配信

大阪8駅間の配信成功（上記 `7db8067`）を確認した時点のゲーム本体と、同じ版のビルドのSHA-256が一致した。[3駅間の公開候補と本番相当版の比較](south-three/README.md)はそのソースを基準にした。中央の石津川〜湊〜堺を含む `a77c88e` に地域候補 `cc788a4` を取り込んだ[統合回帰](south-three/integration.md)は別に記録する。3駅間とも main `61ebe45` の [Actions 51967466928](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51967466928) 成功と公開物41件の一致を確認した。

* 61ebe45 時点の空港線の駅照明は泉佐野・りんくうタウン・関西空港に限定。紀ノ川と和歌山市の駅構内は隣接区間からも見える。[残り13駅間](south-three/scope.jpg)の未検収の制作は `scenery/izumisano-south` の `b9df1e2` に保持。
* 61ebe45 では既存の建築限界判定と道路の残件、泉佐野停車時に「前方斜め」で上屋が視界を遮る現象が残る。スマホ幅はエミュレーションで、物理端末の表示・操作・性能は未検証。

### 泉佐野〜みさき公園の9駅間

[地域版の記録](south-nine/README.md)。泉佐野の[前方斜めの遮蔽](south-nine/outside.jpg)を修正。[南端の公開版との統合検査](south-nine/release/README.md)を参照。統合検査後、9駅間を含む `1753dc0` の配信を確認した。

### 泉大津〜浜寺公園の配信と泉大津〜泉佐野の完成

泉大津〜浜寺公園の5駅間は main `ac8c52c` で [Pagesの配信成功](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51969508641)を確認した。同じソースから再生成した全41ファイルと[公開物のSHA-256](senshu/release/ac8c52c.sha256)が一致した。これまでの配信確認は泉大津〜堺9駅間、堺〜なんば8駅間、空港線2駅間、紀ノ川〜和歌山市1駅間の計20駅間。

泉大津〜泉佐野の10駅間は地域版 `cea78e2` で制作・検収完了。main `d31abc0` で [Pagesの配信成功](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51974153247) と全45ファイルの一致を確認した。上記20駅間を含めて配信確認済みは30/48駅間。

* [10駅間の制作表・実景資料・再生成手順](senshu/banks/README.md)と[初回の比較](senshu/README.md)。2021年度の航空写真と駅資料を参照し、中間9駅、線路沿いの戸建て・集合住宅・敷地、高架、[河川橋5地点の水面と護岸](senshu/banks/Senshu-Final-Rivers.webp)を更新。泉大津と泉佐野の駅設備にはそれぞれ中央と南部の改修を維持した。
* 39組の定点と9組の追加比較は中央・南部の最終統合前。両地域を統合した `1ebbbd0` で[通常入口の上下](senshu/banks/Senshu-Final-Entry.webp)をPCと393pxで計40件検査し、地域4経路となんば〜泉佐野の上下で[道路](senshu/banks/qa/roads.jsonl)を検査。地域4経路の建築限界は差分のみ、構造物同士の接触は敷地・駅・桁・高架壁など検査対象内で確認した。[統合回帰の記録](senshu/release/README.md)も参照。
* 近木川の離れた側道付近は水上で道路が交差する簡略地形と単色の水面が残る。河川敷の砂州、植生、遠景の建物や個々の外装は簡略化。井原里〜泉佐野の夜雨で住宅地側の路面が暗い。スマホ幅はブラウザで再現した。物理端末の表示、操作、速度、メモリ、初期読込時間は未検証。

### 南端4駅間の配信

[みさき公園〜紀ノ川の3駅間と和歌山市〜和歌山港](kyoshi/README.md) は地域候補で昼夜・上下・PCとスマホ幅の比較を実施。main `bb145ce` の [Pages 配信成功](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51974814253)と47ファイルの一致を確認。空港線および紀ノ川〜和歌山市の配信記録を保持。

## 判定単位

* 調査では資料のURL、年度、方向、道路と鉄道の上下、街区と用途の推定範囲を記録する。現況と計画・工事期を混ぜない。
* 制作では地物ごとに元の配置・運行処理を確認する。近景の固有形状はBlender、細部はLOD、固定太陽影を含まない接地陰影を両品質で維持。手順は train-sim-look の references/blender-corridor.md。
* 実走では両方向、直通の接続、同条件の比較画像、低品質幅320・393、PC、夜雨、操作と視認性、端末負荷、回帰の証拠を添える。実機の未計測は分ける。
* 配信では作業ブランチのSHA、最新mainとの照合、Pagesの取得結果まで残す。未確認の駅間は完了にしない。

順序は浜寺の直通整合、同じ平地住宅街の連続区間、堺・なんばの高架と密集市街、泉大津以南の沿線・空港線、海岸・山岳部。橋と駅前は個別の実景を確認してから置換。共通素材だけで調査完了にしない。

|駅間|対象コース数|調査|制作|実走比較|配信|
|---|---:|---|---|---|---|
|泉大津〜松ノ浜|12|[2021年度6点と配線図](takaishi-kit.md)|高架床・側道・駅上屋・住宅と集合住宅|泉大津発の運転台・上下、東西、昼夜雨、PC・393/320px|ac8c52c 配信・41件一致|
|松ノ浜〜北助松|12|[2021年度6点と配線図](takaishi-kit.md)|高架から地上への住宅列・庭木・踏切の見通し|上下、東西、昼夜雨、PC・393/320px|ac8c52c 配信・41件一致|
|北助松〜高石|12|[2021年度7点と配線図](takaishi-kit.md)|既存道路橋の桁下面と柱脚・駅設備・広場の境界|上下、東西、昼夜雨、PC・393/320px|ac8c52c 配信・41件一致|
|高石〜羽衣|12|[2021年度9点と配線図](takaishi-kit.md)|高架の側道・密集街区と第三線開口|上下、東西、昼夜雨、PC・393/320px|ac8c52c 配信・41件一致|
|羽衣〜浜寺公園|12|[2021年度5点と配線図](takaishi-kit.md)|屋根と庭木・高架出口から浜寺の施工区間への接続|浜寺公園発の運転台・上下、東西、昼夜雨、PC・393/320px|ac8c52c 配信・41件一致|
|浜寺公園〜諏訪ノ森|12|[2021年度](hamadera-stations.md)|両駅上屋・駅間外周・跨線橋・住宅・工作物|上下PC・スマホ幅を比較、12経路の配置照合|fae752a 途中と両駅を配信、PC・低品質とも配信ファイル照合済|
|諏訪ノ森〜石津川|12|[2021年度・橋](ishizugawa-survey.md)、[駅前と東西の街路](ishizu-entries.md)|本線桁・西の仮橋と高架接続部、護岸・水面、沿岸庭木、両駅の入口と広場4種、柵基礎、諏訪ノ森東側の歩行用舗装|PC北行き、393px南行きの運転台と各20視点の比較。駅名は320pxと夜雨も確認。12経路×2品質の橋と護岸を検査|[main f40acb8](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51956095980) で配信。JavaScriptとGLB全12件を照合|
|石津川〜湊|12|[2021年度8地点・駅資料](minato-hall.md)|[住宅・集合住宅、柱と床版、外構、ホーム設備](minato-city.md)|石津川発PC、東西・上下と夜雨|[a77c88e 配信・39件一致](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51965121679)|
|湊〜堺|12|[2021年度8地点・駅資料](minato-hall.md)|[住宅・集合住宅、柱と床版、外構、ホーム設備](minato-city.md)|堺発393px、東西・上下と夜雨320px|[a77c88e 配信・39件一致](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51965121679)|
|堺〜七道|8|[2017年度・現地資料](north/README.md)|集合住宅・空地の舗装・車止めと境界柵、勇橋の高欄|[上下起動・街区・駅前の比較](north/ground/README.md)|7db8067 配信確認済み|
|七道〜住ノ江|8|[2017年度・現地資料](north/README.md)|七道駅とモール外構、大和川橋梁と阪神高速の離隔・夜間の桁下|[上下起動・駅と橋梁・夜雨の比較](north/ground/README.md)|7db8067 配信確認済み|
|住ノ江〜住吉大社|8|[2017年度・現地資料](north/README.md)、[F09調査](osaka-south/survey.md)|車庫沿いの複々線、長居公園通と東側道、柱脚・排水帯。候補で車庫側の住宅と遠景を更新|[上下起動・側道・高架下の比較](north/ground/README.md)・[候補の上下比較](osaka-south/results.md)|7db8067 配信確認済み。F09候補 `e46fd85` は配信未確認|
|住吉大社〜粉浜|8|[2017年度・現地資料](north/README.md)、[F09調査](osaka-south/survey.md)|沿線の集合住宅と敷地境界、高架下の舗装と陰影。候補で点検帯と沿線住宅を更新|[上下起動・路地・住宅の比較](north/ground/README.md)・[候補の上下比較](osaka-south/results.md)|7db8067 配信確認済み。F09候補 `e46fd85` は配信未確認|
|粉浜〜岸里玉出|8|[2017年度・現地資料](north/README.md)、[F09調査](osaka-south/survey.md)|東側の縦断路・分岐と橋脚、玉出東の接続路。候補で線間の砕石、東粉浜1公園と街区を更新|[上下起動・道路・分岐の比較](north/ground/README.md)・[候補の上下比較](osaka-south/results.md)|7db8067 配信確認済み。F09候補 `e46fd85` は配信未確認|
|岸里玉出〜天下茶屋|8|[2017年度・現地資料](north/README.md)、[F09調査](osaka-south/survey.md)|市街地の中層建物、天下茶屋駅の覆屋と側壁。候補で松虫通の高架下と集合住宅を更新|[上下起動・沿線・駅構内の比較](north/ground/README.md)・[候補の上下比較](osaka-south/results.md)|7db8067 配信確認済み。F09候補 `e46fd85` は配信未確認|
|天下茶屋〜新今宮|8|[2017年度・現地資料](north/README.md)、[F09調査](osaka-south/survey.md)|高架沿いの街区、新今宮駅の柱間と覆屋の内壁。候補で萩ノ茶屋の市営住宅と道床を更新|[上下起動・街区・駅構内の比較](north/ground/README.md)・[候補の上下比較](osaka-south/results.md)|7db8067 配信確認済み。F09候補 `e46fd85` は配信未確認|
|新今宮〜なんば|8|[2017年度・現地資料](north/README.md)、[詳細版の資料](namba/README.md)|なんば駅の採光屋根と座席、段状庭園と妻面|[上下起動・庭園・駅構内の比較](north/ground/README.md)・[詳細版の検査](namba/results.md)|7db8067 配信確認済み。詳細版 [4d907e0 配信済み](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/52200052288)|
|泉大津〜忠岡|12|[2021年度・駅と沿線](senshu/README.md)|大津川の桁・護岸と水面、高架、忠岡の上屋|[PC](senshu/banks/Senshu-Final-A-PC.webp)・[上り320px](senshu/banks/Senshu-Final-A-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-A-Rain.webp)|d31abc0 配信済|
|忠岡〜春木|12|[2021年度・駅と沿線](senshu/README.md)|住宅際の低木・石積み、空地、春木の木質天井|[PC](senshu/banks/Senshu-Final-A-PC.webp)・[上り320px](senshu/banks/Senshu-Final-A-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-A-Rain.webp)|d31abc0 配信済|
|春木〜和泉大宮|12|[2021年度・駅と沿線](senshu/README.md)|春木川の曲がる護岸、和泉大宮の板天井と白壁|[PC](senshu/banks/Senshu-Final-A-PC.webp)・[上り320px](senshu/banks/Senshu-Final-A-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-A-Rain.webp)|d31abc0 配信済|
|和泉大宮〜岸和田|12|[2021年度・駅と沿線](senshu/README.md)|高架沿いの駐車場、岸和田の窓帯と床|[PC](senshu/banks/Senshu-Final-A-PC.webp)・[上り320px](senshu/banks/Senshu-Final-A-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-A-Rain.webp)|d31abc0 配信済|
|岸和田〜蛸地蔵|10|[2021年度・駅と沿線](senshu/README.md)|集合住宅の接地、蛸地蔵の対向式ホーム|[PC](senshu/banks/Senshu-Final-B-PC.webp)・[上り320px](senshu/banks/Senshu-Final-B-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-B-Rain.webp)|d31abc0 配信済|
|蛸地蔵〜貝塚|10|[2021年度・駅と沿線](senshu/README.md)|津田川の二重水面解消、鋼桁、貝塚の階段開口|[PC](senshu/banks/Senshu-Final-B-PC.webp)・[上り320px](senshu/banks/Senshu-Final-B-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-B-Rain.webp)|d31abc0 配信済|
|貝塚〜二色浜|10|[2021年度・駅と沿線](senshu/README.md)|近木川の護岸と道路取付部、二色浜の上屋|[PC](senshu/banks/Senshu-Final-B-PC.webp)・[上り320px](senshu/banks/Senshu-Final-B-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-B-Rain.webp)|d31abc0 配信済|
|二色浜〜鶴原|10|[2021年度・駅と沿線](senshu/README.md)|見出川の水際、住宅際の排水帯と鶴原の上屋|[PC](senshu/banks/Senshu-Final-B-PC.webp)・[上り320px](senshu/banks/Senshu-Final-B-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-B-Rain.webp)|d31abc0 配信済|
|鶴原〜井原里|10|[2021年度・駅と沿線](senshu/README.md)|農地と住宅の境界、井原里付近の交差点|[PC](senshu/banks/Senshu-Final-B-PC.webp)・[上り320px](senshu/banks/Senshu-Final-B-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-B-Rain.webp)|d31abc0 配信済|
|井原里〜泉佐野|10|[2021年度・駅と沿線](senshu/README.md)|曲線高架と集合住宅の足元、井原里の屋根|[PC](senshu/banks/Senshu-Final-B-PC.webp)・[上り320px](senshu/banks/Senshu-Final-B-Up.webp)・[夜雨393px](senshu/banks/Senshu-Final-B-Rain.webp)|d31abc0 配信済|
|泉佐野〜羽倉崎|4|[2021年度・資料](south-nine/README.md)|JR横断桁、住宅、高架下|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|統合比較済・1753dc0 配信済み|
|羽倉崎〜吉見ノ里|4|[2021年度・資料](south-nine/README.md)|検修庫の外壁と庭木|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|統合比較済・1753dc0 配信済み|
|吉見ノ里〜岡田浦|4|[2021年度・資料](south-nine/README.md)|樫井川、草地と駅上屋|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|統合比較済・1753dc0 配信済み|
|岡田浦〜樽井|4|[2021年度・資料](south-nine/README.md)|住宅の塀・土間・門扉、路肩と待避線|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|統合比較済・1753dc0 配信済み|
|樽井〜尾崎|4|[2021年度・資料](south-nine/README.md)|男里川・尾崎側の道路支障解消|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|統合比較済・1753dc0 配信済み|
|尾崎〜鳥取ノ荘|4|[2021年度・資料](south-nine/README.md)|道路際の住宅と植栽|[下り昼](south-nine/edges/shore-day.jpg)・[上り夜雨](south-nine/edges/shore-rain.jpg)|統合比較済・1753dc0 配信済み|
|鳥取ノ荘〜箱作|4|[2021年度・資料](south-nine/README.md)|住宅の生け垣、側溝と上屋、道路橋の高欄|[下り昼](south-nine/edges/shore-day.jpg)・[上り夜雨](south-nine/edges/shore-rain.jpg)|統合比較済・1753dc0 配信済み|
|箱作〜淡輪|4|[2021年度・資料](south-nine/README.md)|茶屋川と沿岸の水際|[下り昼](south-nine/edges/shore-day.jpg)・[上り夜雨](south-nine/edges/shore-rain.jpg)|統合比較済・1753dc0 配信済み|
|淡輪〜みさき公園|4|[2021年度・資料](south-nine/README.md)|池の護岸と水面、番川、駅前広場とバス停|[下り昼](south-nine/edges/shore-day.jpg)・[上り夜雨](south-nine/edges/shore-rain.jpg)|統合比較済・1753dc0 配信済み|
|みさき公園〜孝子|4|[2021年度の平面](kyoshi/README.md)|谷の樹林、住宅、短橋の縁、上屋|[上下・両側・夜雨](kyoshi/README.md#比較記録)　普通発車・定点|bb145ce 配信済|
|孝子〜和歌山大学前|4|[2021年度の平面](kyoshi/README.md)|長い坑道の両端、切土と樹冠、駅周り|[上下・両側・夜雨](kyoshi/README.md#比較記録)　実ゲーム定点|bb145ce 配信済|
|和歌山大学前〜紀ノ川|4|[2021年度の平面](kyoshi/README.md)|短い2坑道、住宅と路肩|[上下・両側・夜雨](kyoshi/README.md#比較記録)　実ゲーム定点|bb145ce 配信済|
|紀ノ川〜和歌山市|4|[2021年度・現地資料](south-three/README.md)|橋脚・支承・護岸、水面、両駅の設備と住宅|[昼の両駅と橋](south-three/day.jpg)、[橋の夜雨](south-three/night.jpg)、地域版で上下PC・393px|61ebe45 配信・41件一致|
|和歌山市〜和歌山港|4|[2021年度の平面](kyoshi/README.md)|水路、工場、連絡通路と旅客施設|[上下・両側・夜雨](kyoshi/README.md#比較記録)　実ゲーム定点|bb145ce 配信済|
|泉佐野〜りんくうタウン|6|[2021年度・現地資料](south-three/README.md)|ホーム照明・柱・住宅、駅横通路、JCTの桁と地表|[上下PC夜雨](south-three/night.jpg)、低画質393px、普通の通常入口320・393px|61ebe45 配信・41件一致|
|りんくうタウン〜関西空港|6|[2021年度・現地資料](south-three/README.md)|連絡橋の継手、空港島の道路、天井・梁・点字帯と床|[上下PC・橋と駅](south-three/day.jpg)、[低画質393px夜雨](south-three/phone.jpg)|61ebe45 配信・41件一致|
|橋本〜九度山|2|[資料](koya/README.md)|紀ノ川、石積み、地覆、九度山の低層住宅と舗装|[上下の固定視点と両端からの運転](koya/README.md#比較記録)・[樹林と駅](koya/README.md#樹林と駅周辺の追試)|68ea5d2 配信済み|
|九度山〜高野下|2|[資料](koya/README.md)|待合所、駅舎、輪石、鈑桁|[上下の固定視点と両端からの運転](koya/README.md#比較記録)・[樹林と駅](koya/README.md#樹林と駅周辺の追試)|68ea5d2 配信済み|
|高野下〜紀伊神谷|2|[資料](koya/README.md)|急勾配の橋、法面、坑口の枝葉と踏切周辺|[上下の固定視点と両端からの運転](koya/README.md#比較記録)・[樹林と駅](koya/README.md#樹林と駅周辺の追試)|68ea5d2 配信済み|
|紀伊神谷〜極楽橋|2|[資料](koya/README.md)|待合所、谷筋、山林とケーブル側の建具|[上下の固定視点と両端からの運転](koya/README.md#比較記録)・[樹林と駅](koya/README.md#樹林と駅周辺の追試)|68ea5d2 配信済み|
|桜ヶ丘〜みなと川|1|[架空の地形・設定](sakura/README.md)|桜並木、道路橋、鋼橋、住宅、両駅|[順方向試走・反対向きの景観と桜の再検収](sakura/spring/README.md)・通常入口なし|4cf9be9 配信済み。開発入口限定・試走済み|

## 登録の照合

|コースID|始点|終点|駅数|浜寺を通る|
|---|---|---|---:|---|
|namba-izumisano|なんば|泉佐野|28|対象|
|izumisano-namba|泉佐野|なんば|28|対象|
|sakuragaoka|桜ヶ丘|みなと川|2|—|
|shiokaze|泉大津|堺|10|対象|
|shiokaze-up|堺|泉大津|10|対象|
|mountain|橋本|極楽橋|5|—|
|mountain-up|極楽橋|橋本|5|—|
|kishiwada|泉大津|岸和田|5|—|
|kishiwada-up|岸和田|泉大津|5|—|
|izumisano|岸和田|泉佐野|7|—|
|izumisano-up|泉佐野|岸和田|7|—|
|nankai-through|岸和田|堺|14|対象|
|nankai-through-up|堺|岸和田|14|対象|
|namba|堺|なんば|9|—|
|namba-up|なんば|堺|9|—|
|izumisano-misaki|泉佐野|みさき公園|10|—|
|izumisano-misaki-up|みさき公園|泉佐野|10|—|
|misaki-wakayamako|みさき公園|和歌山港|6|—|
|misaki-wakayamako-up|和歌山港|みさき公園|6|—|
|izumisano-wakayamako|泉佐野|和歌山港|15|—|
|izumisano-wakayamako-up|和歌山港|泉佐野|15|—|
|namba-kishiwada-up|なんば|岸和田|22|対象|
|kishiwada-namba|岸和田|なんば|22|対象|
|sakai-izumisano-up|堺|泉佐野|20|対象|
|izumisano-sakai|泉佐野|堺|20|対象|
|airport-up|関西空港|泉佐野|3|—|
|airport-through-up|関西空港|岸和田|9|—|
|airport-namba|なんば|関西空港|30|対象|
|airport|泉佐野|関西空港|3|—|
|airport-through|岸和田|関西空港|9|—|
|airport-namba-up|関西空港|なんば|30|対象|

## 同条件の比較に使う運行入力

```sh
node_modules/.bin/esbuild scripts/survey-camera-inputs.ts --bundle --platform=node --format=esm --loader:.css=empty --external:three --outfile=node_modules/.cache/camera.mjs
node node_modules/.cache/camera.mjs >node_modules/.cache/camera.json
```

実在47駅間の上下94方向で、現行の区間選択と運行設定を使って隣駅への便を抽出する。桜ヶ丘は対象外。昼の普通を優先し、昼に隣駅の設定がない和歌山市〜和歌山港には夕方・夜の列車を使う。出力は路線、種別、ステージ、時刻帯、運行番号があればその番号、起点から17%、50%、85%の距離候補。方向によって停車地点が異なる。同方向の比較は同じ便の同じ距離とし、橋や踏切は個別に前後を加える。検査入力の生成は撮影や実景照合に含めない。
