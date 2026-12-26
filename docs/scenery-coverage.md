# 景観改修の実施表

区間選択統合後の d2b7211 を基準に登録31経路、延べ388駅、重複を除いた48駅間。路線定義に30経路が含まれるが、メニュー上は区間・方向・停車駅を選択するためボタンの個数とは異なる。桜ヶ丘は架空で登録のみ。浜寺の駅間モデルは実装済みで、路線全体の完成や配信済みを表さない。

77af46f で配信確認済みの浜寺公園〜諏訪ノ森に続き、諏訪ノ森〜石津川の駅間全体を更新。f40acb8 の実配信確認で2駅間目。[泉佐野〜堺の住宅](senshu-houses.md)は、この2駅間を含む19駅間に範囲を限定し上下各1地点を比較した。共通ベンチや住宅部材だけで完成にせず、その後の追加検査は下表に記す。

## 堺〜なんばの8駅間

地域候補 `dc6fa78` で8駅間の景観改修と比較を完了した。main `7db8067` の配信は [Actions 51962189158](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51962189158) と公開物39件の照合で確認済み。制作の達成数と配信確認数を分けて扱う。

* [区間別の資料](north/README.md)では平面の比較を2017年度の航空写真に統一した。[浜寺の制作手順を使った近景・地上の仕上げ](north/ground/README.md)には Blender の元データ、通常・軽量GLBの生成方法、道路・建築限界の検査記録がある。
* 公開版 `77af46f` と[左側](north/ground/Osaka-Final-Blocks-L.webp)・[右側](north/ground/Osaka-Final-Blocks-R.webp)・[地上6景](north/ground/Osaka-Final-Ground.webp)・[393px夜雨](north/ground/Osaka-Final-Check-393.webp)を同じ視点で比較した。[浜寺との対照](north/ground/Osaka-Final-Field.webp)も保存した。前段階の[PC正面](north/districts/Osaka-Check-960.webp)・[320px逆方向](north/districts/Osaka-Reverse-mid.webp)は地上の最終調整前の記録。
* 通常入口でPCと393px、上下各8駅間の計32件を起動し、選択区間とタイトル復帰を確認した。全ダイヤの走破、物理スマホでの表示・速度・読込時間・メモリは未検証。
* 住宅の窓割りと敷地内の駐車区画は推定。住吉大社西側の外階段、遠景の建物、なんばの曲面を簡略化している。道路と主要構造物の干渉は検査対象の範囲で解消した。全物体間の接触を網羅する検査は行っていない。

## 空港線2駅間と紀ノ川〜和歌山市の配信

大阪8駅間の配信成功（上記 `7db8067`）を確認した時点のゲーム本体と、同じ版のビルドのSHA-256が一致した。[3駅間の公開候補と本番相当版の比較](south-three/README.md)はそのソースを基準にした。中央の石津川〜湊〜堺を含む `a77c88e` に地域候補 `cc788a4` を取り込んだ[統合回帰](south-three/integration.md)は別に記録する。3駅間とも main `61ebe45` の [Actions 51967466928](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51967466928) 成功と公開物41件の一致を確認した。

* 61ebe45 時点の空港線の駅照明は泉佐野・りんくうタウン・関西空港に限定。紀ノ川と和歌山市の駅構内は隣接区間からも見える。[残り13駅間](south-three/scope.jpg)の未検収の制作は `scenery/izumisano-south` の `b9df1e2` に保持。
* 61ebe45 では既存の建築限界判定と道路の残件、泉佐野停車時に「前方斜め」で上屋が視界を遮る現象が残る。スマホ幅はエミュレーションで、物理端末の表示・操作・性能は未検証。

## 泉佐野〜みさき公園の9駅間

[地域版の記録](south-nine/README.md)。泉佐野の[前方斜めの遮蔽](south-nine/outside.jpg)を修正。南端4駅間は別担当。地域版での比較と本番配信を区別する。

## 判定単位

* 調査では資料のURL、年度、方向、道路と鉄道の上下、街区と用途の推定範囲を記録する。現況と計画・工事期を混ぜない。
* 制作では地物ごとに元の配置・運行処理を確認する。近景の固有形状はBlender、細部はLOD、固定太陽影を含まない接地陰影を両品質で維持。手順は train-sim-look の references/blender-corridor.md。
* 実走では両方向、直通の接続、同条件の比較画像、低品質幅320・393、PC、夜雨、操作と視認性、端末負荷、回帰の証拠を添える。実機の未計測は分ける。
* 配信では作業ブランチのSHA、最新mainとの照合、Pagesの取得結果まで残す。未確認の駅間は完了にしない。

順序は浜寺の直通整合、同じ平地住宅街の連続区間、堺・なんばの高架と密集市街、泉大津以南の沿線・空港線、海岸・山岳部。橋と駅前は個別の実景を確認してから置換。共通素材だけで調査完了にしない。

|駅間|対象コース数|調査|制作|実走比較|配信|
|---|---:|---|---|---|---|
|泉大津〜松ノ浜|12|[2021年度6点と配線図](takaishi-kit.md)|高架床・側道・駅上屋・住宅と集合住宅|泉大津発の運転台・上下、東西、昼夜雨、PC・393/320px|2faf35e 比較・地域検査済。配信前|
|松ノ浜〜北助松|12|[2021年度6点と配線図](takaishi-kit.md)|高架から地上への住宅列・庭木・踏切の見通し|上下、東西、昼夜雨、PC・393/320px|2faf35e 比較・地域検査済。配信前|
|北助松〜高石|12|[2021年度7点と配線図](takaishi-kit.md)|既存道路橋の桁下面と柱脚・駅設備・広場の境界|上下、東西、昼夜雨、PC・393/320px|2faf35e 比較・地域検査済。配信前|
|高石〜羽衣|12|[2021年度9点と配線図](takaishi-kit.md)|高架の側道・密集街区と第三線開口|上下、東西、昼夜雨、PC・393/320px|2faf35e 比較・地域検査済。配信前|
|羽衣〜浜寺公園|12|[2021年度5点と配線図](takaishi-kit.md)|屋根と庭木・高架出口から浜寺の施工区間への接続|浜寺公園発の運転台・上下、東西、昼夜雨、PC・393/320px|2faf35e 比較・地域検査済。配信前|
|浜寺公園〜諏訪ノ森|12|[2021年度](hamadera-stations.md)|両駅上屋・駅間外周・跨線橋・住宅・工作物|上下PC・スマホ幅を比較、12経路の配置照合|fae752a 途中と両駅を配信、PC・低品質とも配信ファイル照合済|
|諏訪ノ森〜石津川|12|[2021年度・橋](ishizugawa-survey.md)、[駅前と東西の街路](ishizu-entries.md)|本線桁・西の仮橋と高架接続部、護岸・水面、沿岸庭木、両駅の入口と広場4種、柵基礎、諏訪ノ森東側の歩行用舗装|PC北行き、393px南行きの運転台と各20視点の比較。駅名は320pxと夜雨も確認。12経路×2品質の橋と護岸を検査|[main f40acb8](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51956095980) で配信。JavaScriptとGLB全12件を照合|
|石津川〜湊|12|[2021年度8地点・駅資料](minato-hall.md)|[住宅・集合住宅、柱と床版、外構、ホーム設備](minato-city.md)|石津川発PC、東西・上下と夜雨|[a77c88e 配信・39件一致](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51965121679)|
|湊〜堺|12|[2021年度8地点・駅資料](minato-hall.md)|[住宅・集合住宅、柱と床版、外構、ホーム設備](minato-city.md)|堺発393px、東西・上下と夜雨320px|[a77c88e 配信・39件一致](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51965121679)|
|堺〜七道|8|[2017年度・現地資料](north/README.md)|集合住宅・空地の舗装・車止めと境界柵、勇橋の高欄|[上下起動・街区・駅前の比較](north/ground/README.md)|7db8067 配信確認済み|
|七道〜住ノ江|8|[2017年度・現地資料](north/README.md)|七道駅とモール外構、大和川橋梁と阪神高速の離隔・夜間の桁下|[上下起動・駅と橋梁・夜雨の比較](north/ground/README.md)|7db8067 配信確認済み|
|住ノ江〜住吉大社|8|[2017年度・現地資料](north/README.md)|車庫沿いの複々線、長居公園通と東側道、柱脚・排水帯|[上下起動・側道・高架下の比較](north/ground/README.md)|7db8067 配信確認済み|
|住吉大社〜粉浜|8|[2017年度・現地資料](north/README.md)|沿線の集合住宅と敷地境界、高架下の舗装と陰影|[上下起動・路地・住宅の比較](north/ground/README.md)|7db8067 配信確認済み|
|粉浜〜岸里玉出|8|[2017年度・現地資料](north/README.md)|東側の縦断路・分岐と橋脚、玉出東の接続路|[上下起動・道路・分岐の比較](north/ground/README.md)|7db8067 配信確認済み|
|岸里玉出〜天下茶屋|8|[2017年度・現地資料](north/README.md)|市街地の中層建物、天下茶屋駅の覆屋と側壁|[上下起動・沿線・駅構内の比較](north/ground/README.md)|7db8067 配信確認済み|
|天下茶屋〜新今宮|8|[2017年度・現地資料](north/README.md)|高架沿いの街区、新今宮駅の柱間と覆屋の内壁|[上下起動・街区・駅構内の比較](north/ground/README.md)|7db8067 配信確認済み|
|新今宮〜なんば|8|[2017年度・現地資料](north/README.md)|なんば駅の採光屋根と座席、段状庭園と妻面|[上下起動・庭園・駅構内の比較](north/ground/README.md)|7db8067 配信確認済み|
|泉大津〜忠岡|12|[2021年度の1地点](senshu-houses.md)|住宅部材の適用域、全長未確認|上下各1固定視点、全長走行未|住宅はe60a102で比較済|
|忠岡〜春木|12|[2021年度の1地点](senshu-houses.md)|住宅部材の適用域、全長未確認|専用街区対応後に320幅北行き4視点、PC北行きと393幅南行き、夕雨・夜雨を比較|住宅はe60a102で比較済|
|春木〜和泉大宮|12|[2021年度の1地点](senshu-houses.md)|抽出範囲に戸建て候補なし、要現地照合|上下各1固定視点、全長走行未|住宅はe60a102で比較済|
|和泉大宮〜岸和田|12|[2021年度の1地点](senshu-houses.md)|住宅部材の適用域、全長未確認|上下各1固定視点、全長走行未|住宅はe60a102で比較済|
|岸和田〜蛸地蔵|10|[2021年度の1地点](senshu-houses.md)|住宅部材の適用域、全長未確認|上下各1固定視点、全長走行未|住宅はe60a102で比較済|
|蛸地蔵〜貝塚|10|[2021年度の1地点](senshu-houses.md)|住宅部材の適用域、全長未確認|上下各1固定視点、全長走行未|住宅はe60a102で比較済|
|貝塚〜二色浜|10|[2021年度の1地点](senshu-houses.md)|住宅部材の適用域、全長未確認|上下各1固定視点、全長走行未|住宅はe60a102で比較済|
|二色浜〜鶴原|10|[2021年度の1地点](senshu-houses.md)|住宅部材の適用域、全長未確認|上下各1固定視点、全長走行未|住宅はe60a102で比較済|
|鶴原〜井原里|10|[2021年度の1地点](senshu-houses.md)|抽出範囲に戸建て候補なし、要現地照合|上下各1固定視点、全長走行未|住宅はe60a102で比較済|
|井原里〜泉佐野|10|[2021年度の1地点](senshu-houses.md)|抽出範囲に戸建て候補なし、要現地照合|上下各1固定視点、全長走行未|住宅はe60a102で比較済|
|泉佐野〜羽倉崎|4|[2021年度・資料](south-nine/README.md)|JR横断桁、住宅、高架下|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|地域版比較済・未配信|
|羽倉崎〜吉見ノ里|4|[2021年度・資料](south-nine/README.md)|検修庫の外壁と庭木|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|地域版比較済・未配信|
|吉見ノ里〜岡田浦|4|[2021年度・資料](south-nine/README.md)|樫井川、草地と駅上屋|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|地域版比較済・未配信|
|岡田浦〜樽井|4|[2021年度・資料](south-nine/README.md)|住宅の塀・土間・門扉、路肩と待避線|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|地域版比較済・未配信|
|樽井〜尾崎|4|[2021年度・資料](south-nine/README.md)|男里川・尾崎側の道路支障解消|[下り昼](south-nine/edges/town-day.jpg)・[上り夜雨](south-nine/edges/town-rain.jpg)|地域版比較済・未配信|
|尾崎〜鳥取ノ荘|4|[2021年度・資料](south-nine/README.md)|道路際の住宅と植栽|[下り昼](south-nine/edges/shore-day.jpg)・[上り夜雨](south-nine/edges/shore-rain.jpg)|地域版比較済・未配信|
|鳥取ノ荘〜箱作|4|[2021年度・資料](south-nine/README.md)|住宅の生け垣、側溝と上屋、道路橋の高欄|[下り昼](south-nine/edges/shore-day.jpg)・[上り夜雨](south-nine/edges/shore-rain.jpg)|地域版比較済・未配信|
|箱作〜淡輪|4|[2021年度・資料](south-nine/README.md)|茶屋川と沿岸の水際|[下り昼](south-nine/edges/shore-day.jpg)・[上り夜雨](south-nine/edges/shore-rain.jpg)|地域版比較済・未配信|
|淡輪〜みさき公園|4|[2021年度・資料](south-nine/README.md)|池の護岸と水面、番川、駅前広場とバス停|[下り昼](south-nine/edges/shore-day.jpg)・[上り夜雨](south-nine/edges/shore-rain.jpg)|地域版比較済・未配信|
|みさき公園〜孝子|4|未|未|未|未|
|孝子〜和歌山大学前|4|未|未|未|未|
|和歌山大学前〜紀ノ川|4|未|未|未|未|
|紀ノ川〜和歌山市|4|[2021年度・現地資料](south-three/README.md)|橋脚・支承・護岸、水面、両駅の設備と住宅|[昼の両駅と橋](south-three/day.jpg)、[橋の夜雨](south-three/night.jpg)、地域版で上下PC・393px|61ebe45 配信・41件一致|
|和歌山市〜和歌山港|4|未|未|未|未|
|泉佐野〜りんくうタウン|6|[2021年度・現地資料](south-three/README.md)|ホーム照明・柱・住宅、駅横通路、JCTの桁と地表|[上下PC夜雨](south-three/night.jpg)、低画質393px、普通の通常入口320・393px|61ebe45 配信・41件一致|
|りんくうタウン〜関西空港|6|[2021年度・現地資料](south-three/README.md)|連絡橋の継手、空港島の道路、天井・梁・点字帯と床|[上下PC・橋と駅](south-three/day.jpg)、[低画質393px夜雨](south-three/phone.jpg)|61ebe45 配信・41件一致|
|橋本〜九度山|2|未|未|未|未|
|九度山〜高野下|2|未|未|未|未|
|高野下〜紀伊神谷|2|未|未|未|未|
|紀伊神谷〜極楽橋|2|未|未|未|未|
|桜ヶ丘〜みなと川|1|架空区間・別枠|未|通常入口なし|未|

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
