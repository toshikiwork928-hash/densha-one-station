# 写真と編成の根拠

2026年12月29日（日本時間）参照。ウェブの実写はリンク先で見比べる。公開リポジトリには自作モデルの撮影、測点、手順を収めた。参照写真や第三者のデータをゲームの外板・素材には使わない。

## 時点と方向

南海の形式・塗り分け・前面シルエットは [南海電鉄の車両紹介](https://www.nankai.co.jp/traffic/museum/muse/ji0003.html) で確認した。車号の順は [南海本線系統](https://unyohub.2pd.jp/railroad_nankai/formations/) と [高野線・泉北線系統](https://unyohub.2pd.jp/railroad_koya/formations/) の個別ページの記載順を [車両別の照合表](units.csv) に記録し、主な例を [監査表](audit.md) にリンクした。南海では難波方を起点にし、和歌山市方へ走る時は車号順・ユニット順・車種順を一緒に反転する。JRは別に向きを検査する。

南海39組142両では、各ページの正規URLと説明欄（`meta name="description"`）にある所属・在籍表現、系列、編成名、車号順を [照合した](qa.md)。この記載は当日の運用や営業復帰の裏付けには使っていない。例えば [1032F](https://unyohub.2pd.jp/railroad_nankai/formations/1032F/) の車号は1032・1702で、[別の編成表](https://2nd-train.net/formations/company/72/) でも2026年12月に検査を出たと記録されている。

ゲームの [対向データ](../../src/route/oncoming-stops.ts) は2026年10月の平日時刻と11月22日の組成例を参照する。現実の同日全列車の再現ではない。[11月6日](https://southern-ltd-exp.hateblo.jp/entry/2026/11/06/161000) と [12月7日](https://southern-ltd-exp.hateblo.jp/entry/2026/12/07/174500) の観察記録では、7169Fの相手が変わり、1001F・1002Fは6両、1031Fは1051F併結、1032Fと1033Fは工場入場等の欄にある。[12月14日の試運転写真](https://2nd-train.net/topics/article/80636/) では1032Fと1033Fが幌を備えて出場している。[1032Fの入出場記録](https://2nd-train.net/inspections/detail/3733/) も同じ日付を示す。12月29日の営業充当は確認できていない。車両は実在する各組、併結の相手・ダイヤ・行先は既存のゲーム設定に従う。

[8007F](https://unyohub.2pd.jp/railroad_koya/formations/8007F/) と [8008F](https://unyohub.2pd.jp/railroad_koya/formations/8008F/) は確認時に高野線側。本線の [8009F](https://unyohub.2pd.jp/railroad_nankai/formations/8009F/) から [8013F](https://unyohub.2pd.jp/railroad_nankai/formations/8013F/) も確認した。編成表の所属から転属日を推定しない。ゲームの8007〜8013という既存配車は維持する。

## 1000系で実装に使った資料

| 見たもの | 資料と使い道 |
|---|---|
| 6両の実在と向き | [1002F](https://unyohub.2pd.jp/railroad_nankai/formations/1002F/) と [1001F](https://unyohub.2pd.jp/railroad_nankai/formations/1001F/)、[製造年・車種別の表](https://207hd.com/post-29561/) を照合。1002、1802、1302、1602、1102、1502の順。1001Fは各末尾が1。貫通側に向けて車両ごとの設備を維持する |
| 1001Fの両端 | [2024年10月の1001F試運転](https://2nd-train.net/topics/article/59544/)の2方向、[2025年7月の出場回送](https://2nd-train.net/topics/article/66254/)、[住吉大社・二色浜での写真を含む編成ページ](https://2nd-train.net/formations/data/id/6417/)で先頭車のパンタ有無、青帯上の白い番号、連結器の開口と後ろ側の車列を確認。1501と1001の前面の手掛かりに限る |
| 1001Fの6両両側 | [編成サイドビューの海側](https://kakeyama.fan.coocan.jp/nankai/1001r.htm) と [山側](https://kakeyama.fan.coocan.jp/nankai/1001.htm)。2010年7月3日撮影。1枚ごとに6両全部が水平に写っている。6両12面の[追加測点](1000/panorama.csv)は個車写真と縮尺が違うので別に集計する。海側では1001が左、山側では1501が左。1101の2本の1が近い点も確認 |
| 1002Fの6両両側 | RailFile 2024年7月24日 [海側](https://railfile.jp/nankai/formation/2024/07/1002f.html)・[山側](https://railfile.jp/nankai/formation/2024/07/1502f.html)。[1002](https://railfile.jp/nankai/car/1992/03/1002.html)・[1802](https://railfile.jp/nankai/car/1992/03/1802.html)・[1302](https://railfile.jp/nankai/car/1992/03/1302.html)・[1602](https://railfile.jp/nankai/car/1992/03/1602.html)・[1102](https://railfile.jp/nankai/car/1992/03/1102.html)・[1502](https://railfile.jp/nankai/car/1992/03/1502.html)。1002・1302は集電装置各2、1102は電動車だがパンタなし。1802・1602は補機。中間の車端窓、1602の戸脇掲出、番号、台車・機器の陰を比較した |
| 狭幅の判定 | 上記の個車画像の代替テキストは「2次車」と表示する。両編成解説と [Transport Networkの狭幅車写真](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk1000-1.html) は1992年製1次車、幅2,744 mmで一致する。後者の1502斜め正面、1001F、1031Fも確認した。個車写真の寸法比は採り、次数は編成解説に従った |
| 2両の実在と向き | [1032F](https://unyohub.2pd.jp/railroad_nankai/formations/1032F/) は1032・1702。[1031F](https://unyohub.2pd.jp/railroad_nankai/formations/1031F/) は1031・1701。1032と1031は難波側の幌とパンタ2基、1702と1701は和歌山市側の補機。6両のクハに機器をそのまま複製しない |
| 同じ2両の両側 | 2025年1月25日 [1032](https://railfile.jp/nankai/car/1992/03/1032.html) と [1702](https://railfile.jp/nankai/car/1992/03/1702.html)。[1031](https://railfile.jp/nankai/car/1992/02/1031.html) と [1701](https://railfile.jp/nankai/car/1992/02/1701.html) は [海側1月25日](https://railfile.jp/nankai/formation/2025/01/1035f_1034f_1031f.html)・[山側2月11日](https://railfile.jp/nankai/formation/2025/02/1701f_1704f_1705f.html)。いずれも併結相手は測定外 |
| 正面と室内 | [公式の1006](https://www.nankai.co.jp/sites/default/files/2022-06/vehicle14_1000.jpg) は配色のみ。[1032の前面と結合面](https://2nd-train.net/topics/article/27317/) は2020年3月、[車内観察日記](https://ameblo.jp/seventhheaven1992/entry-11566451797.html) と [初期車の観察](https://style.design-the-sight.com/?p=4075) は中央の貫通扉・妻の壁、座席、窓とブラインドの手掛かり。車内写真の車号が違う場合は個車の実測値として使わない |

**範囲の限界**　1001Fの6両は2010年の両側写真で開口、番号と帯を測った。2024年以降に撮影した1002Fと、ドア広告、窓の掲示や車内の見え方が異なる。1001Fの現時点の個別の掲示や細かな床下機器は同年製の1002Fなどから推定した。車番の横幅は文字列によって変わる。塗色は撮影時の光に依存するため、写真のRGB値を塗料指定値や当日の現車と同一とみなさない。

## 収録枠と方向の照合

[編成と車番の一覧](units.csv) の `order` は、南海が難波方から、JRは大阪・京都方からの実例。各行の `source` が確認先、`checkedJST` は参照日。`reference` は参考の組、`own` は自車、`counter` は交通用、`shared` は自車・交通が同じ代表を使う場合、`single` は7169Fを表す。撮影日にそのダイヤで走ったことを示す欄ではない。

- [8710F](https://unyohub.2pd.jp/railroad_nankai/formations/8710F/) は8710と8360の2両。[別の編成資料](https://2nd-train.net/formations/data/id/6498/)も同順。4両編成の両端や併結相手の代表に8360を置ける根拠にはならない。
- 7100系は既存の [14組の割付](../../src/route/fleet7100.ts) を編成表の個別ページで再確認。4両8組・2両6組を確認した。6300系の車番と混用しない。
- JR西日本は [225系の形式別の順とHF409](https://w.atwiki.jp/221kei/pages/21.html)、[日根野の225系](https://raillab.jp/series/16/carsets/yard/hineno)、[281系のHA601](https://2nd-train.net/formations/data/id/10580/)・[HA631](https://kanku.mi-ktt.ne.jp/sharyo/train_281/)・[はるかの1号車と方向](https://kanku.mi-ktt.ne.jp/hensei/) を参照した。[HA631とHA601が組んだ実写](https://raillab.jp/photo/598494) は9両の組み合わせの例。現役の全車が同じ外観という意味ではない。
- HF409の原表は左が「和歌山、関西空港」。大阪側から並べた [照合表](units.csv) は原表を右から読み、クモハ225・モハ224・モハ225・クモハ224の順に、すべて枝番5009を付けた。281系は [基本編成と付属編成](https://kanku.mi-ktt.ne.jp/sharyo/train_281/) の順で、クロ280・クハ281、クハ280・クモハ281が各組の両端。サハ281-101とサハ281-110を別の車両として照合した。
- 下表で「撮影記録と番号」とした2件は公開された撮影情報の確認に限った。写真の原画像は取得できず、番号の採寸や形状の比較には使っていない。

## 他の14枠の観察先

「両側」は個車ページ上の2面、または両方向からの斜め写真。「前後」は異なる先頭車の写真・側面で車端を確認した範囲を示す。斜めの写真は前面、方向、色分けの確認に限り、反対側の隠れた窓、文字の寸法を測ったことにはしない。営業車の同じ編成を四方向で揃えられなかった枠は、その点を下記に記した。

| 枠 | 両側・前後の手掛かり | 次に確認すべき範囲 |
|---|---|---|
| 8300 | 2024年7月26日 [8310](https://railfile.jp/nankai/car/2022/03/8310.html)・[8410](https://railfile.jp/nankai/car/2022/03/8410.html)、[編成側面](https://railfile.jp/nankai/formation/2024/07/8310f.html)、[黒い前面・白い外周と幌の違い](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk8300.html) | 4両と増結2両の車番位置、次数別の妻窓。8360と8310は別 |
| 7100標準 | 2025年2月11日 [7189・7847・7190を含む組](https://railfile.jp/nankai/formation/2025/02/7189f_7135f_7143f.html)、[前面](https://ktr.euphonydigital.com/vehicles/nankai/nk7100/nk7100.html) と [両側の社名・帯](https://railfile.jp/nankai/car/1996/02/7189.html) | 7157Fほか割付全組の個別差。展示と観察組の差を保持 |
| 7100復元 | [南海発表、2024年8月21日運行開始](https://www.nankai.co.jp/news/240718.html)、2025年2月11日 [7169と7170の組](https://railfile.jp/nankai/formation/2025/02/7169f_7159f.html)、[両側](https://railfile.jp/nankai/car/2024/08/7169.html)、[復元前後の先頭部](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk7100.html) | 標準形とは異なる側番号の2か所と正面塗装。発表は運行終期を示さない |
| 50000 | 2024年7月24日 [50506方](https://railfile.jp/nankai/formation/2024/07/50506f.html)・[50706方](https://railfile.jp/nankai/formation/2024/07/50706f.html)、[両方向の先頭](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk50000.html) | 裾番号の読める近接、荷物室の幅。特別塗装は寸法・色の基準外 |
| 2300 | [橋本での顔と窓・扉・腰部の近接](https://ameblo.jp/hakodateline-711/entry-12124346324.html)、[両方向からの赤い先頭部、鉄橋の側面](https://ameblo.jp/m1-tarou/entry-12847341436.html) | [2301Fの山側](https://kakeyama.fan.coocan.jp/nankai/2301.htm)は2016年7月3日、[海側](https://kakeyama.fan.coocan.jp/nankai/2301r.htm)は2010年7月3日。車番は妻寄り、中央は Sakura。別名の編成や現在の掲示は要確認 |
| 10000 | [10009前面・10909と中間車の側面、2025年2月](https://yokohamawestern1125.blog.jp/archives/32009926.html)、[両方向の斜め写真](https://ameblo.jp/m1-tarou/entry-12895532741.html)、[標準と復元](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk10000.html) | 2012年4月8日 [10005Fと7133Fの山側](https://kakeyama.fan.coocan.jp/nankai/10005_7133.htm) と [海側](https://kakeyama.fan.coocan.jp/nankai/7133_10005r.htm)は中間2両が先頭からの改造。10009Fに開口をそのまま転写しない |
| 9000 | 2024年7月 [14両・両側・斜め前面と妻の原資料](../9000/README.md)、[前後と更新前後](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk9000.html) | 同時に出る別編成の確保。既存の28面の測点CSVは今回も原本から再生成して一致 |
| 12000 | 2025年1月25日 [12001方](https://railfile.jp/nankai/formation/2025/01/12001f.html)・[12101方](https://railfile.jp/nankai/formation/2025/01/12101f.html)、[前面と併結時](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk12000.html) | 2012年4月8日の[12002Fと8007F山側](https://kakeyama.fan.coocan.jp/nankai/12002_8007.htm)・[海側](https://kakeyama.fan.coocan.jp/nankai/8007_12002r.htm)。青地の裾に細い文字。8007は帯の下中央。撮影当時の組合せと現在の所属を分ける |
| 8000 | 2024年7月24日 [8004方](https://railfile.jp/nankai/formation/2024/07/8004f.html)・[8104方](https://railfile.jp/nankai/formation/2024/07/8104f.html)、[幌の有無と混結](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk8000.html) | 8007〜8013各組の測点、転属前の参照時期 |
| 2000 | 2025年1月24日 [2039方](https://railfile.jp/nankai/formation/2025/01/2039f.html) と [2189方](https://railfile.jp/nankai/formation/2025/01/2189f.html)、[貫通扉、表示器と連結部](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk2000.html) | 2010年4月25日の[2003・2153の4両山側](https://kakeyama.fan.coocan.jp/nankai/2003.htm)・[海側](https://kakeyama.fan.coocan.jp/nankai/2003r.htm)と2039の2両の違い、側面の荷物室側や車端の差 |
| 6300 | [6301の切り抜き番号・6733側と連結](https://ameblo.jp/chukokinko/entry-12868686004.html)、[6351等の6両側](https://db251db252.livedoor.blog/archives/27712960.html)、[両側からの顔](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk6300.html) | [6321・6421・6471・6371](https://unyohub.2pd.jp/railroad_koya/formations/6321F/) と [6331・6731](https://unyohub.2pd.jp/railroad_koya/formations/6331F/) が4両・2両の候補。[2010年7月3日の山側](https://kakeyama.fan.coocan.jp/nankai/6312.htm)・[海側](https://kakeyama.fan.coocan.jp/nankai/6312r.htm)は6312と6362が両端の6両。4両、2両の各車の水平2面は要確認 |
| 30000 | 2025年1月23日 [30001方](https://railfile.jp/nankai/formation/2025/01/30001f.html) と2024年7月の [30002方](https://railfile.jp/nankai/formation/2024/07/30002f.html)、[両方向のパノラマ窓](https://ss1.xrea.com/transportnet.s239.xrea.com/train_gallery/nankai/nk30000.html) | [30004方こうや](https://kakeyama.fan.coocan.jp/nankai/30000.htm) と [30003方りんかん](https://kakeyama.fan.coocan.jp/nankai/30000r.htm) は2010年7月3日。30001・30002とも細い白帯の中に赤の車番。台車の前後に残る開口。写真の日付は左右で異なる |
| JR225 | [HF409編成表](https://2nd-train.net/formations/data/id/10648/)、[2025年7月29日野田駅の撮影記録と番号](https://raillab.jp/photo/594699)、[2017年9月29日HF409](https://tetsusha.blog.jp/archives/18512969.html)、[5000番台両先頭と中間の側面](https://mawasya-tetudo.main.jp/keishiki-ec1-n-w225kei.html) | 2011年3月27日 [旧E519の山側・左4両](https://kakeyama.fan.coocan.jp/urban/225_5k4_19.htm)・[海側・右4両](https://kakeyama.fan.coocan.jp/urban/223r0_225_5k19.htm)。青い帯の下、片端の客扉寄り。HF409とは別の組。便所側の開口とカナを含む番号はHF409で再確認 |
| JR281 | [2026年1月10日高槻駅の撮影記録と番号](https://raillab.jp/photo/534525)、[JR西日本の車両案内と座席配置](https://www.jr-odekake.net/railroad/train/haruka/)、[2018年11月19日HA601の反対側](https://tetsusha.blog.jp/archives/23014354.html)、[HA631を含む編成順](https://kanku.mi-ktt.ne.jp/sharyo/train_281/)、[側面幕と連結部](https://blog.kakun.jp/karotuo/blog.php/2020/3/2) | HA601の[クロ280](https://kakeyama.image.coocan.jp/ec11/tsc280.htm)-1から[クハ281](https://kakeyama.image.coocan.jp/ec11/tc281.htm)-1、HA631の[クハ280](https://kakeyama.image.coocan.jp/ec11/tc280.htm)-1・サハ281-110・[クモハ281](https://kakeyama.image.coocan.jp/ec11/mc281.htm)-1が既存モデルの原形。リンクは各形式の水平側面例で車号と撮影日は未特定。両面の全窓・車番は未採寸。併結する別系列の写真は接合の参考のみ |

JRのRailLabは撮影記録の車号と編成表の確認に限る。両側の位置と窓の観察には、表に挙げた他の写真を用いた。JRの番号付近を探すときは [元画像上の位置](jr-regions.csv) を参照する。
