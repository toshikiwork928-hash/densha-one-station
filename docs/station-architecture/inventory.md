# 収録駅の構造台帳

2026-12-28 照合。基準 `249f8ed`。実在の運行49駅と、並走する高野線の描画2駅。登録31経路の上下・通し運転を駅名で束ねた。桜ヶ丘・みなと川は架空。JRの併設ホームと水間貝塚は同名駅の行に含む。駅名のリンクは南海の駅情報、日付のリンクはそこで確認した構内図。図は位置関係を読む資料で、縮尺・標高・開口寸法の根拠にはしない。

* 「図の日付」は各駅情報の「現在」表記。PDF生成日・写真の撮影日とは異なる。例として、なんばはページが2023年、取得PDFの作成日は2026年3月25日。各「写真」は南海のまち情報で実見した参考写真。撮影年月の記載がないものは年代不詳とし、路線側から写っていない上屋の記述には[既存の写真調査](../station-architecture-reference.md)、[泉州](../kishiwada-izumisano-reference.md)、[本線南部](../south-nine/README.md)、[南端](../kyoshi/README.md)の観察・推定も使った。資料の画素は収録しない。
* 「設備」は駅情報のバリアフリー欄にある EV（エレベーター）・ES（エスカレーター）・斜（スロープ）。「記載なし」はこの3種に該当表示なし。駅外歩道橋や他社設備と区別する。階段・構内連絡は図から読み、段数や勾配は未採寸。「1側」等は乗場番号。階名なしは地上・盛土等の相対階。
* 「差」は基準版と資料の差・次回要照合点。基準版の線形や駅名はそのまま。優先度は 0 が今回の候補、1 が[共通形の残る地上駅](ground-next.md)（[地上駅1Aの候補](ground-1a/README.md)は忠岡・和泉大宮・孝子）、2 が高架などの後続駅、3 が大規模・工事中・個別仕様の駅、保留が別工区。再用可否は部品単位の見込み。改札の左右や屋根の長さまではコピーしない。
* 経路数は ROUTES 内の駅名数。並走は KOYA_STATIONS。検査はリポジトリ直下で `node tools/stations/inventory.mjs`。列番・停車数ではない。

## なんば〜住ノ江、並走2駅

|駅|経路数|ホーム・階|改札・出口・階段・連絡|設備|屋根・柱・実景の手掛かり|差・次回の注意|優先度・再用候補|図の日付・写真|
|---|---:|---|---|---|---|---|---|---|
|[なんば](https://www.nankai.co.jp/traffic/station/namba.html)|8|頭端9面8線・3F|3F北、2F中央・南。1FとB1Fの乗換口へ階段、上下移動が多層|EV・ES|頭端の高い採光屋根と白柱、広場側の大きな外壁|専用ターミナル。別候補が進行、地下と全改札は未再現|保留・専用、改札機のみ|[2023-9-15](https://www.nankai.co.jp/sites/default/files/2026-03/namba260328.pdf) [写真](https://www.nankai.co.jp/community/station/namba.html)|
|[今宮戎](https://www.nankai.co.jp/traffic/station/imamiyaebisu.html)|並走|高野線のみ島1面2線・2F|1F改札、中央階段。高野山寄りにEV、待合はその反対側|EV|リベットの見える湾曲した鉄の方杖、二列の細柱と低い軒|並走線の描画。切妻と直線斜材、地上動線省略。工区外になるまで待つ|保留・七道EV、曲げ材は専用|[2023-12-23](https://www.nankai.co.jp/sites/default/files/2023-12/imamiyaebisu.pdf) [写真](https://www.nankai.co.jp/community/station/imamiyaebisu.html)|
|[新今宮](https://www.nankai.co.jp/traffic/station/shinimamiya.html)|8|両線・相対＋島3面4線・3F|4F乗換改札・JR西口へ上る。2Fを経て1F北・南出口へ階段|EV・ES・斜|暗い鉄骨の大屋根、改札上の低い天井と吊り案内|専用大屋根、上下の乗換階は簡略。JR高架は背景として別に描画|保留・専用、案内のみ|[2022-3-25](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/shinimamiya/shinimamiya.pdf) [写真](https://www.nankai.co.jp/community/station/shinimamiya.html)|
|[萩ノ茶屋](https://www.nankai.co.jp/traffic/station/haginochaya.html)|並走|高野線のみ島1面2線・2F|1Fのなんば寄り改札から折れて階段、高野山側EVへ折返す通路|EV・斜|両側に弧を描く方杖と吊り駅名、背の低い片持ち軒|並走線の描画。今宮戎に似た鉄骨、改札側の通路は異なる|2・七道階段とEV、弓形支材を今宮戎と共用可|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/haginochaya.pdf) [写真](https://www.nankai.co.jp/community/station/haginochaya.html)|
|[天下茶屋](https://www.nankai.co.jp/traffic/station/tengachaya.html)|8|両線・相対＋島3面4線・3F|2F一改札、階段で1F東西と地下鉄へ。3面へ分岐|EV・ES・斜|大屋根の線間採光、レンガ調の入口帯と大階段|大屋根と開口あり。地下鉄連絡と入口は省略|3・大型専用、階段と改札機|[2024-7-1](https://www.nankai.co.jp/sites/default/files/2024-08/tengachaya.pdf) [写真](https://www.nankai.co.jp/community/station/tengachaya.html)|
|[岸里玉出](https://www.nankai.co.jp/traffic/station/kishinosatotamade.html)|8|高架3F本線島3・4、高野線相対1・2、汐見橋線単6|1F岸里口から2F連絡階、玉出口は本線南端から階段。高野線と直接つながらない|EV・ES・斜|本線は白い柱列と斜めの梁、3・4一体の吊り板|本線島と支線片面を優先。高野線の乗換動線と高低差に差|2・七道上屋、上下の連絡は専用|[2021-3-15](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/kishinosatotamade/kishinosatotamade.pdf) [写真](https://www.nankai.co.jp/community/station/kishinosatotamade.html)|
|[粉浜](https://www.nankai.co.jp/traffic/station/kohama.html)|8|島2面4線・3F。乗降は1・3|2F改札、階段と地上行きEV。各面なんば寄りに上り設備|EV・ES|複々線の通過側の柵、開放的な独立上屋と淡色の柱|2島と谷形屋根を描画。2・4の背面柵と改札層を重点確認|2・七道上屋、柵と通路を追加|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/kohama/kohama.pdf) [写真](https://www.nankai.co.jp/community/station/kohama.html)|
|[住吉大社](https://www.nankai.co.jp/traffic/station/sumiyoshitaisha.html)|8|島2面4線・3F|2F改札、商業階へ階段。西出口、和歌山寄りにも階段|EV・ES|朱の柱・横梁と長い独立上屋、下に店舗|朱色の上屋あり。改札階・店舗と地上出口は簡略|2・七道昇降部、朱の梁は維持|[2016-12-8](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/sumiyoshitaisha.pdf) [写真](https://www.nankai.co.jp/community/station/sumiyoshitaisha.html)|
|[住ノ江](https://www.nankai.co.jp/traffic/station/suminoe.html)|8|島2面4線・3F|2F改札と1F店舗。なんば寄りの上り設備、和歌山寄り階段|EV・ES|金属の谷形上屋、ガラス待合、車庫側への見通し|2島、車庫と上屋を維持し、開口と地上階を見直す|2・七道待合・EVを2島別に|[2024-2-1](https://www.nankai.co.jp/sites/default/files/2024-02/suminoe.pdf) [写真](https://www.nankai.co.jp/community/station/suminoe.html)|

## 七道〜高石

|駅|経路数|ホーム・階|改札・出口・階段・連絡|設備|屋根・柱・実景の手掛かり|差・次回の注意|優先度・再用候補|図の日付・写真|
|---|---:|---|---|---|---|---|---|---|
|[七道](https://www.nankai.co.jp/traffic/station/shichido.html)|8|島1面2線・2F|1F改札から階段でM2F。2Fはなんば方から上りES、EV、待合、階段。西に広場|EV・ES・斜|中央の谷と外上がりの桁、開放側面、地上の広場とモールへの屋外デッキ|床上の中央箱と西側の入口箱。駅内と屋外の昇降設備の区別を明示|0・高架島の先行、桁・階段・EV・待合|[2018-3-28](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/shichido.pdf) [写真](https://www.nankai.co.jp/community/station/shichido.html)|
|[堺](https://www.nankai.co.jp/traffic/station/sakai.html)|14|島2面4線・3F|2F東・西・南改札。1Fの広場と階段で結ぶ。南口側は独立|EV・ES・斜|2島の長い屋根、中央の連続する角柱と改札上の壁画|専用の階段開口・EVと改札階あり。壁画や各券売窓口は簡略|3・既設の開口を維持、改札機|[2013-4-1](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/sakai.pdf) [写真](https://www.nankai.co.jp/community/station/sakai.html)|
|[湊](https://www.nankai.co.jp/traffic/station/minato.html)|12|島1面2線・2F|1Fの改札、両側の階段でM2F。待合とEVの並びは七道と逆|EV・ES・斜|淡色の中央柱と上に開く方杖、開放した島|浜寺製の駅舎あり。中間階と上屋内の昇降配置を補う|2・七道の反転配置を検討、駅舎は維持|[2018-3-28](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/minato/minato.pdf) [写真](https://www.nankai.co.jp/community/station/minato.html)|
|[石津川](https://www.nankai.co.jp/traffic/station/ishizugawa.html)|12|相対2面2線・2F|1F改札と東西出口、M2F分岐から両面に階段|EV・ES|帯窓と背壁が屋根につながる。改札から奥に階段|専用東西入口・背壁あり。中間階の見通しを補う|2・七道の踊り場、入口は維持|[2023-9-15](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/ishizugawa/ishizugawa.pdf) [写真](https://www.nankai.co.jp/community/station/ishizugawa.html)|
|[諏訪ノ森](https://www.nankai.co.jp/traffic/station/suwanomori.html)|12|仮相対2面2線・1F|西側の仮改札、なんば寄りの2F跨線橋へ階段とEV|EV・斜|各面の低い仮上屋、保存された洋風旧駅舎を区別|2021年基準の別棟表現。2024年切替図と相違、工事時期を先に選ぶ|3・仮設専用、EVと柵|[2024-11-16](https://www.nankai.co.jp/sites/default/files/2024-10/suwanomori2410_0.pdf) [写真](https://www.nankai.co.jp/community/station/suwanomori.html)|
|[浜寺公園](https://www.nankai.co.jp/traffic/station/hamaderakoen.html)|12|仮相対2面4線・1F、乗降1・4|西改札と、地下へ移った東改札。B1F通路と階段、EVの供用時期は要確認|EV・斜|仮上屋の淡い梁と保存駅舎の赤い屋根が別|既設の工事景観と待避線を維持。2025年仮線と2026年東改札の切替を混ぜない|3・専用の通路、改札部品|[2026-10-2](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/hamaderakoen.pdf) [写真](https://www.nankai.co.jp/community/station/hamaderakoen.html)|
|[羽衣](https://www.nankai.co.jp/traffic/station/hagoromo.html)|12|相対＋島2面3線・3F|2F改札、東西出口とJR東羽衣へ。階段で各面へ|EV・ES|白い長い上屋、外壁帯窓と高師浜線の頭端|支線と壁あり。駅前と2階の乗換口を補う|2・七道階段、頭端は専用|[2024-10-8](https://www.nankai.co.jp/sites/default/files/2024-10/hagoromo240410.pdf) [写真](https://www.nankai.co.jp/community/station/hagoromo.html)|
|[高石](https://www.nankai.co.jp/traffic/station/takaishi.html)|12|島2面4線・2F|1F改札・東西出口、階段はM2F経由。EVは和歌山側|EV・ES|逆勾配の谷屋根、暗い中央柱と横桁|谷屋根あり。中間階と待合・昇降位置を精査|2・七道の谷形上屋と踊り場|[2021-10-1](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/takaishi.pdf) [写真](https://www.nankai.co.jp/community/station/takaishi.html)|

## 北助松〜岸和田

|駅|経路数|ホーム・階|改札・出口・階段・連絡|設備|屋根・柱・実景の手掛かり|差・次回の注意|優先度・再用候補|図の日付・写真|
|---|---:|---|---|---|---|---|---|---|
|[北助松](https://www.nankai.co.jp/traffic/station/kitasukematsu.html)|12|相対2面2線・1F|なんば方の東西別改札。西の外段と各面への斜路、改札内連絡なし|斜|短い庇の端、白系の背壁と細い斜材、踏切側の出口|共通駅舎と背壁。各別改札の位置、旧簡易階段を更新候補に|1・蛸地蔵の端部と斜路を逆端へ|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/kitasukematsu/kitasukematsu.pdf) [写真](https://www.nankai.co.jp/community/station/kitasukematsu.html)|
|[松ノ浜](https://www.nankai.co.jp/traffic/station/matsunohama.html)|12|相対2面2線・2F|1F改札、各面の階段は和歌山側、EVと待合はなんば側|EV・ES|褐色の鉄骨と背面窓、低い改札天井|壁と柱は個別色。下階の改札と両側の階段を区別|2・七道昇降部を相対式に|[2018-3-28](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/matsunohama/matsunohama.pdf) [写真](https://www.nankai.co.jp/community/station/matsunohama.html)|
|[泉大津](https://www.nankai.co.jp/traffic/station/izumiotsu.html)|14|島2面4線・3F|2F改札へ階段。東出口地上行きEVとホーム用を別に扱う|EV・ES|青系の柱梁、窓帯、店舗側の長い改札カウンター|個別上屋と外周。中央階から東西広場は簡略|2・七道の待合・改札機、外壁は専用|[2017-3-16](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/izumiotsu/izumiotsu.pdf) [写真](https://www.nankai.co.jp/community/station/izumiotsu.html)|
|[忠岡](https://www.nankai.co.jp/traffic/station/tadaoka.html)|12|相対2面2線・1F|和歌山市寄りの各別改札。2番の段、両側の斜路・待合|斜|2番は張り出す庇と窓口、1番は道路と並行する横長の白い軒|[1A案](ground-1a/survey.md#忠岡)で両面の端へ分け、待合と地場産品の陳列ケースを設置。段数は推定|1・蛸地蔵の斜路・改札筐体。窓口と左右の屋根は専用|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/tadaoka.pdf) [写真](https://www.nankai.co.jp/community/station/tadaoka.html)|
|[春木](https://www.nankai.co.jp/traffic/station/haruki.html)|12|片面＋島2面3線・1F|東西別改札を前後にずらす。東の折返し斜路、西の外階段|斜|淡緑の鉄骨、木質の上屋裏と斜材、乗場別の待合|片面＋島と待避線を維持。東西の改札位置と下りの回り込みを確認|1・蛸地蔵改札、島側と斜路は専用|[2018-3-28](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/haruki.pdf) [写真](https://www.nankai.co.jp/community/station/haruki.html)|
|[和泉大宮](https://www.nankai.co.jp/traffic/station/izumiomiya.html)|12|相対2面2線・1F|和歌山市寄りの上下別改札、段・斜路。2番側は広場へ、駅前踏切は外|斜|2番は白い上階壁に窓2組、1番は低い庇。木板天井と薄色柱|[1A案](ground-1a/survey.md#和泉大宮)は市の資料で改札内外の高低差を分離。上階の用途・背面は未詳|1・蛸地蔵の背柵・手すり。段と斜路は個別|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/izumiomiya/izumiomiya.pdf) [写真](https://www.nankai.co.jp/community/station/izumiomiya.html)|
|[岸和田](https://www.nankai.co.jp/traffic/station/kishiwada.html)|16|島2面4線・2F|1F中央・南改札。複数の階段、EVは中央寄り|EV・ES|室内の平天井と太い柱、正面の円弧窓|専用屋内形あり。南出口と外壁全面は簡略|3・改札機と案内、外観は専用|[2024-10-8](https://www.nankai.co.jp/sites/default/files/2024-10/kishiwada240410_0.pdf) [写真](https://www.nankai.co.jp/community/station/kishiwada.html)|

## 蛸地蔵〜泉佐野

|駅|経路数|ホーム・階|改札・出口・階段・連絡|設備|屋根・柱・実景の手掛かり|差・次回の注意|優先度・再用候補|図の日付・写真|
|---|---:|---|---|---|---|---|---|---|
|[蛸地蔵](https://www.nankai.co.jp/traffic/station/takojizo.html)|10|相対2面2線・1F|和歌山方に東1・西2の別改札。各々に段と赤い斜路、改札内横断なし|斜|西は交差半切妻・色ガラス・吊灯、東は角形の開口。分岐する支柱と低い上屋|中央の共通駅舎と反対側の階段箱。和歌山方へ改札を分離|0・地上相対の先行。西の意匠は専用|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/takojizo.pdf) [写真](https://www.nankai.co.jp/community/station/takojizo.html)|
|[貝塚](https://www.nankai.co.jp/traffic/station/kaizuka.html)|10|島2面4線・1F|2F橋上改札と東西階段。東に水間鉄道頭端島1面2線|EV・ES|白壁・半円窓と斜めの屋根、島ごとの上屋|2島と水間駅を描画。橋上駅舎の外形とEVを照合|1・改札機とEV。橋上部は専用|[2010-4-1](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/kaizuka/kaizuka.pdf) [写真](https://www.nankai.co.jp/community/station/kaizuka.html)|
|[二色浜](https://www.nankai.co.jp/traffic/station/nishikinohama.html)|10|相対2面2線・1F|なんば方に東西改札と斜路。2025年12月に構内踏切廃止|斜|青い縁の庇と白い柱、東は新設の小駅舎|共通上屋。旧図の構内踏切は将来も追加しない。新東口を別棟へ|1・蛸地蔵の東改札、反対端に配置|[2025-12-20](https://www.nankai.co.jp/sites/default/files/2025-12/nishikinohama_20251220.pdf) [写真](https://www.nankai.co.jp/community/station/nishikinohama.html)|
|[鶴原](https://www.nankai.co.jp/traffic/station/tsuruhara.html)|10|相対2面2線・1F|なんば方の両改札と斜路、中央寄りのB1F連絡階段|斜|切妻の低い駅舎、開口から線路が見える|共通駅舎で両側の差が小さい。地下道と各改札を別に|1・蛸地蔵の階段・改札、地下部は別|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/tsuruhara/tsuruhara.pdf) [写真](https://www.nankai.co.jp/community/station/tsuruhara.html)|
|[井原里](https://www.nankai.co.jp/traffic/station/iharanosato.html)|10|相対2面2線・1F|なんば方の両改札と斜路。図は構内平面横断、改札外地下道と区別|斜|淡青の背壁、細い柱と低い金属上屋、両側で異なる入口|共通上屋。2020年東口追加、構内踏切の現況を再確認|1・蛸地蔵の門と斜路、平面横断は別|[2020-5-31](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/iharanosato/iharanosato.pdf) [写真](https://www.nankai.co.jp/community/station/iharanosato.html)|
|[泉佐野](https://www.nankai.co.jp/traffic/station/izumisano.html)|16|島3面4線・3F、乗場1〜6|2F改札から1F東西出口へ、各島の階段とEV|EV・ES・斜|白い丸柱、採光帯と分割屋根、外周の窓|専用分割屋根と改札階。中間線の両面と駅前広場を保持|3・専用、改札と吊り案内|[2013-4-1](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/izumisano/izumisano.pdf) [写真](https://www.nankai.co.jp/community/station/izumisano.html)|

## 空港線

|駅|経路数|ホーム・階|改札・出口・階段・連絡|設備|屋根・柱・実景の手掛かり|差・次回の注意|優先度・再用候補|図の日付・写真|
|---|---:|---|---|---|---|---|---|---|
|[りんくうタウン](https://www.nankai.co.jp/traffic/station/rinkutown.html)|6|JR共用島2面4線・3F|2F共用改札、階段・EVで各島。内側がJR|EV・ES|大きな柱と開放した高架端、細長い独立屋根|専用改札階と駅名標あり。ホームの開口と上下線・JRの割付を維持|3・既設優先、改札機と案内|[2016-4-1](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/rinkutown.pdf) [写真](https://www.nankai.co.jp/community/station/rinkutown.html)|
|[関西空港](https://www.nankai.co.jp/traffic/station/kansaiairport.html)|6|1F・南海島1面2線、別にJR島|2Fの赤い南海側改札、青いJR側と分離。中央のEVと両側の階段|EV・ES|連続天井、丸柱、長い赤帯とターミナルへの連絡路|既設の人工地盤と駅照明。改札の色分けと連絡路を補う|3・専用、改札機と吊り看板|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/kansaiairport/kansaiairport_190329.pdf) [写真](https://www.nankai.co.jp/community/station/kansaiairport.html)|

## 羽倉崎〜淡輪

|駅|経路数|ホーム・階|改札・出口・階段・連絡|設備|屋根・柱・実景の手掛かり|差・次回の注意|優先度・再用候補|図の日付・写真|
|---|---:|---|---|---|---|---|---|---|
|[羽倉崎](https://www.nankai.co.jp/traffic/station/hagurazaki.html)|4|島＋片面2面3線・1F|3側の改札・斜路、和歌山寄りの階段とEVで反対側へ|EV・斜|淡色鉄骨、波板と車庫側の開放部。島と片面で軒幅が異なる|既存の切妻は断面推定。跨線設備の桁とEVを要照合|1・跨線部とEV、車庫側専用|[2018-3-28](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/hagurazaki.pdf) [写真](https://www.nankai.co.jp/community/station/hagurazaki.html)|
|[吉見ノ里](https://www.nankai.co.jp/traffic/station/yoshiminosato.html)|4|相対2面2線・1F|和歌山方の2側から改札、斜路・構内踏切。階段詳細は不明|斜|線路と平行する古い切妻駅舎、外柱のある長い軒|踏切側の配置は維持。改札開口と軒裏を補う|1・蛸地蔵の斜路、駅舎正面は専用|[2023-9-15](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/yoshiminosato/yoshiminosato.pdf) [写真](https://www.nankai.co.jp/community/station/yoshiminosato.html)|
|[岡田浦](https://www.nankai.co.jp/traffic/station/okadaura.html)|4|相対2面2線・1F|2側の北・南改札、中央寄りの階段でB1F地下道|斜|白い片流れを継いだ切妻入口、低い窓と開放通路|両端駅舎と簡易地下口あり。下りホームへの経路を補う|1・門と低い上屋、地下道口を別作成|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/okadaura.pdf) [写真](https://www.nankai.co.jp/community/station/okadaura.html)|
|[樽井](https://www.nankai.co.jp/traffic/station/tarui.html)|4|片面＋島2面3線・1F|1側の和歌山方改札と段・斜路。跨線橋は階段とEV|EV・斜|明るい外壁、緑色の低い軒に二つの開口と角柱|片面＋島と簡易跨線橋。駅前の開口、EV塔に差|1・蛸地蔵階段と七道EV、跨線桁|[2018-3-28](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/tarui/tarui.pdf) [写真](https://www.nankai.co.jp/community/station/tarui.html)|
|[尾崎](https://www.nankai.co.jp/traffic/station/ozaki.html)|4|島2面4線・1F|2F橋上改札、東西へ階段と地上行きEV、島ごとに階段|EV・ES|白系の改札上部、奥の案内、島の長い上屋。柱断面未確認|待避形と汎用橋上部、改札からホームへの視線を確認|1・貝塚と橋上部、EVを共用|[2024-10-8](https://www.nankai.co.jp/sites/default/files/2024-10/ozaki240410.pdf) [写真](https://www.nankai.co.jp/community/station/ozaki.html)|
|[鳥取ノ荘](https://www.nankai.co.jp/traffic/station/tottorinosho.html)|4|相対2面2線・地上|1側南口、2側北口。段・斜路と階段付きの地下通路を別に扱う|斜|ベージュの箱形入口、細い手すり、段差のある開口|両側駅舎あり。北口と連絡階段の奥行きに差|1・蛸地蔵の門、下層通路が必要|[2018-3-28](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/tottorinosho/tottorinosho.pdf) [写真](https://www.nankai.co.jp/community/station/tottorinosho.html)|
|[箱作](https://www.nankai.co.jp/traffic/station/hakotsukuri.html)|4|相対2面2線・1F|なんば寄りの東西別改札。駅外の2F歩道橋・階段・EVは別系統|斜|青い横梁と柱、低い軒。上に長い歩道橋|両側駅舎。駅外歩道橋を改札内通路と誤認しない|1・東改札と柵、駅外は別|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/hakotsukuri.pdf) [写真](https://www.nankai.co.jp/community/station/hakotsukuri.html)|
|[淡輪](https://www.nankai.co.jp/traffic/station/tannowa.html)|4|相対2面2線・1F|2側の改札、中央の階段でB1F連絡。図に斜路印、設備欄と差|記載なし|濃色寄棟、正面飾り破風と小塔、深い軒と白壁|洋風専用の概形あり。小塔・飾りと地下階段は簡略|1・ゲート共用、屋根は独自|[2019-3-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/tannowa.pdf) [写真](https://www.nankai.co.jp/community/station/tannowa.html)|

## みさき公園〜和歌山港

|駅|経路数|ホーム・階|改札・出口・階段・連絡|設備|屋根・柱・実景の手掛かり|差・次回の注意|優先度・再用候補|図の日付・写真|
|---|---:|---|---|---|---|---|---|---|
|[みさき公園](https://www.nankai.co.jp/traffic/station/misakikoen.html)|6|島2面5線・1F、切欠あり|東・みさき公園出口。B1F通路と階段、2FのEV連絡橋|EV・ES|白い梁と波板の下面、広い島と多奈川線の切欠|既設地下道・駅舎を維持。EV側の横断と切欠は図と照合|3・専用、階段の意匠のみ|[2024-7-1](https://www.nankai.co.jp/sites/default/files/2024-08/misakikoen_0.pdf) [写真](https://www.nankai.co.jp/community/station/misakikoen.html)|
|[孝子](https://www.nankai.co.jp/traffic/station/kyoshi.html)|4|相対2面2線・地上|なんば寄り2番側だけに改札。外階段と端の段、構内踏切を渡って1番へ|記載なし|白い小駅舎、薄い庇と格子窓。1番は独立した切妻の待合、2番は片流れ|[1A案](ground-1a/survey.md#孝子)で駅舎と外段、両ホーム端から既設の構内踏切への段を接続。実物の踏切幅・構内の段数は未確定|1・小改札、外段は専用|[2021-3-25](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/kyoshi/kyoshi.pdf) [写真](https://www.nankai.co.jp/community/station/kyoshi.html)|
|[和歌山大学前](https://www.nankai.co.jp/traffic/station/wadaimae.html)|4|相対2面2線・1F|2F橋上改札、東西出入口。各面に階段とEV、西にも昇降設備|EV|木色の壁、縦長格子窓。改札から抜ける視線、柱形は要調査|専用駅舎あり。屋内開口と柱位置を個別照合|3・専用、EVと改札|[2024-7-1](https://www.nankai.co.jp/sites/default/files/2024-08/wadaimae_0.pdf) [写真](https://www.nankai.co.jp/community/station/wadaimae.html)|
|[紀ノ川](https://www.nankai.co.jp/traffic/station/kinokawa.html)|4|相対2面2線・1F|1側改札から階段とEVの跨線橋を渡り2へ|EV・斜|小さな切妻と低い軒、細い白柱、ガラスの横長建具|簡易跨線橋と駅舎。2026年のEV付構内図を優先|1・樽井と昇降機部品、橋は別寸法|[2026-3-25](https://www.nankai.co.jp/sites/default/files/2026-03/kinokawa.pdf) [写真](https://www.nankai.co.jp/community/station/kinokawa.html)|
|[和歌山市](https://www.nankai.co.jp/traffic/station/wakayamashi.html)|4|地上・南海2島、JR2は別|1F広場・JR改札、2F南海改札から階段。6・7は同線を分割|EV・ES|3側の白い梁と金属屋根、頭端と通り抜け線が並ぶ|本線2島中心。JR接続・6と7の境を確認、配線は別課題|3・専用、橋上改札|[2018-7-14](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/wakayamashi/wakayamashi.pdf) [写真](https://www.nankai.co.jp/community/station/wakayamashi.html)|
|[和歌山港](https://www.nankai.co.jp/traffic/station/wakayamako.html)|4|島1面2線・3F|2か所の階段で2F改札、フェリー連絡口と1Fへの段|記載なし|海を向く長い通路、屋根裏の梁と太い白柱。支材の実寸不明|港の連絡通路は既設。屋根断面は推定、改札階の段差を比較|2・島型階段、独自通路を維持|[2012-8-4](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/wakayamako/wakayamako.pdf) [写真](https://www.nankai.co.jp/community/station/wakayamako.html)|

## 高野線の山岳区間

|駅|経路数|ホーム・階|改札・出口・階段・連絡|設備|屋根・柱・実景の手掛かり|差・次回の注意|優先度・再用候補|図の日付・写真|
|---|---:|---|---|---|---|---|---|---|
|[橋本](https://www.nankai.co.jp/traffic/station/hashimoto.html)|2|南海島1面2線・1F。JR併設|2F南海改札。階段・EVでJRを跨ぎ地上へ|EV・斜|木板と淡色の柱、線路を渡る連絡橋、JR屋根の並び|山岳版は本線島中心の省略形。乗換階と橋の長さに差|1・高野線専用、階段とEV|[2011-9-29](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/station/pdf/hashimoto.pdf) [写真](https://www.nankai.co.jp/community/station/hashimoto.html)|
|[九度山](https://www.nankai.co.jp/traffic/station/kudoyama.html)|2|相対2面2線・地上|なんば寄りの2側改札、端部の階段と構内踏切|記載なし|白い木の方杖、赤い腰と紋、駅舎の深い影|既存の山岳待合と木造部を保持。改札・踏切側の段を比較|1・高野線の支材、小改札|[2021-3-25](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/koya_2/kudoyama.pdf) [写真](https://www.nankai.co.jp/community/station/kudoyama.html)|
|[高野下](https://www.nankai.co.jp/traffic/station/koyashita.html)|2|島1面2線・盛土|外階段を上った改札、構内踏切を経て島へ|記載なし|木の屋根裏、古レール支柱と短い方杖、展示のある島|待合所と上屋あり。改札階と外階段、展示物が簡略|1・山岳素材と階段、駅舎は専用|[2021-3-25](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/koya_2/koyashita.pdf) [写真](https://www.nankai.co.jp/community/station/koyashita.html)|
|[紀伊神谷](https://www.nankai.co.jp/traffic/station/kiikamiya.html)|2|島1面2線・地上|なんば方の端の段と構内踏切で片側駅舎へ|記載なし|短い木の上屋と軽い方杖、曲線と下草|ゲームは片面に省略。配線変更を伴う再現は別作業|1・木造待合と柵のみ|[2025-2-20](https://www.nankai.co.jp/sites/default/files/imce/pdf/library/traffic/jikoku/pdf/koya_4/kiikamiya.pdf) [写真](https://www.nankai.co.jp/community/station/kiikamiya.html)|
|[極楽橋](https://www.nankai.co.jp/traffic/station/gokurakubashi.html)|2|頭端3面4線・1F。鋼索線2面1線|1F改札とケーブル通路、乗降別階段。図に車いす対応階段|記載なし|濃色の木梁、円形の多彩な天井装飾と連絡部|勾配追従のホーム・ケーブル側建具あり。頭端・装飾は省略|3・専用、柵と小改札|[2024-10-23](https://www.nankai.co.jp/sites/default/files/imce/pdf/lib/traffic/station/kounaizu/pdf/gokurakubashi_20241023.pdf) [写真](https://www.nankai.co.jp/community/station/gokurakubashi.html)|

## 年代・資料間の差

* [岸里玉出・2023年訪問](https://ameblo.jp/s-limited-express/entry-12886422512.html)は本線南端経由の玉出口、[粉浜の調査](https://blog.livedoor.jp/kuidaore2005/archives/55104855.html)は通過側の柵を確認。粉浜の公式図の1・3だけを見て相対式と判断しない。
* [浜寺公園の2025年7月切替](https://www.nankai.co.jp/news/250625.html)で下りの乗降は1番だけに変更。[2026年10月の東改札移設](https://www.nankai.co.jp/traffic/info/260826.html)の発表時はEV工事中。現行図にEVの記号はあるが供用日の断定は避ける。諏訪ノ森・浜寺公園のまち情報には旧駅舎も写る。
* [二色浜の2025年12月変更](https://www.nankai.co.jp/news/251215_1.html)は旧来の構内横断を廃止。[井原里の2025年訪問記](https://ameblo.jp/ra-tana/entry-12909498286.html)は構内平面横断と改札外地下道を区別。駅舎追加の年代は2020年。箱作は図のEVが駅外連絡のため、駅設備のEVと区別した。
* [みさき公園の2023年訪問](https://ats-s.sakura.ne.jp/blog/?p=66183)で切欠を含む数え方を確認。[和歌山市の2024年記事](https://ameblo.jp/fujikawa-ex/entry-12841052775.html)は6・7の関係、[和歌山港の2022年訪問](https://ameblo.jp/sdm48hikari/entry-12781847834.html)は白い柱と連絡口の参考。
* [高野下の2023年記事](https://ameblo.jp/ra-tana/entry-12826398844.html)は盛土と構内踏切。[極楽橋の旧写真](https://blog.livedoor.jp/kuidaore2005/archives/54988196.html)は櫛形の確認用。乗場番号は2024年10月の図を参照。
* [七道・蛸地蔵の個別調査](survey.md)は画像の方向、計測と推定を別記した。両駅以外は図と現地写真の調査表で、ゲームの全駅改修・全駅実走を示すものではない。
