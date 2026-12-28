# 南海電車運転ゲーム 開発資料
統合元の main は `d2b7211ad1489acd4856c4c4e23a9cdb23dc47a9`。F09 は[浜寺の景観と資料](../hamadera-survey.md)と[全駅間の記録](../scenery-coverage.md)および[住宅部材の対象](../house-relief.md)、[浜寺公園〜諏訪ノ森の両駅と沿線](../hamadera-stations.md)を参照。Pagesの公開状態は配信物とコミットで別途確認する。
1. [機能仕様書](functional-spec.md)：プレーヤーに何が起きるか。
2. [ソフトウェア設計書](software-design.md)：どこが決めて、どこで表示・再生するか。
3. [回帰確認と更新手順](regression.md)：変更ごとに守る条件、確認手順。
既存の詳細資料: [ホームの待機・乗降・先端柵](../platform-boarding.md)、[F05・F09 再統合候補の検査と判断](../platform-passenger-safety/integration.md)（比較元 main 4d907e0、保存版 e90e808、未公開）、[待避・終着放送](../waiting-announcements.md)、[音源・ライセンス](../mei-announcements.md)、[車両](../playable-trains-reference.md)、[道路の検証](../road-scene-verification.md)、[旧引継ぎ](../handover.md)。旧引継ぎの構成や対象リポジトリは当時の記録。現行の動作は基準コミットで判断する。

景観制作資料　[地域別の素材見本と駅間照合候補](../region-kit.md)

## F05　駅舎と待避スキップを含む乗降の統合候補

[基準 `0bcb37d` と乗降候補 `447079d` の統合記録](../platform-passenger-safety/station-integration.md)。なんばの先端、七道と蛸地蔵の開口・柱、待避中の接続・対向列車、9000系と区間終着を確認する。旧候補の記録と、駅舎を読み込んで取り直した記録を分ける。

## F03〜F06・F08 待避中のスキップ（候補）

[操作例・判断記録・検証結果](../wait-event-skip/README.md)。基準 `24b3bbe`。通常の一時停止から、接続・通過の見どころや戸閉め前に移る。旧早送り候補との併用はしない。

## F01 区間選択

`feature/section-picker` の `5cfce6d7df19a76c79be7bcea1ef9734d1ae2679` を統合。本線・空港線の選び方、北側の通し運転、旧設定移行を各資料のF01に記載。統合時に `index.html` 内でサイトアイコンを指定し、ブラウザーによるルート直下の `favicon.ico` への自動リクエストを解消した。

F09　[石津川橋梁の時期と配置](../ishizugawa-survey.md)（比較元 fae752a）

F09 の地域別改修は[泉州の住宅と参照地点](../senshu-houses.md)と[駅間の実施表](../scenery-coverage.md)を参照。比較画像の検証方法は [field-checks.md](../../.agents/skills/train-sim-look/references/field-checks.md) に記載。

F09 の忠岡専用街区の比較は[住宅の検査記録](../senshu-houses.md#忠岡の専用街区)を参照。

F09 の戸建ての夜間補正は[夕方と夜雨の比較](../senshu-houses.md#夕方と夜雨の比較)を参照。

F09 の共通座席は[浜寺の Blender 部材を使うホームベンチ](../platform-seating.md)を参照。

F09 の座席の確認には[なんばの独立した大屋根の柱と座面の UV](../platform-seating.md#大屋根の柱と座面の検査)を含める。

F09 の石津川は[橋梁の調査と再生成](../ishizugawa-survey.md)を参照。

F09 の石津川橋梁の周囲は[両岸の位置と素材の再生成](../ishizugawa-survey.md#両岸の位置と素材の再生成)を参照。

F09 の石津川・諏訪ノ森の駅前については[駅舎の切替と出典](../ishizu-entries.md)を参照。

F09　[駅前広場、柵、道路接続の検査](../ishizu-entries.md#駅前の仕上げ)、[河岸の折れと天端](../ishizugawa-survey.md#西側の折れと天端)。

F09 [湊の高架下の駅舎と検査範囲](../minato-hall.md)。

F09 の[湊の高欄・上屋と道路の検証](../minato-hall.md)。

F09 [石津川〜湊〜堺](../minato-city.md)　駅間の実装と検査記録

F09 [泉大津〜浜寺公園の沿線と高架柱](../takaishi-kit.md)

F09 [孝子峠の3駅間と和歌山港線](../kyoshi/README.md)　坑口と連絡通路の検査

### F09　高野線の登録区間

[既収録の高野線4駅間](../koya/README.md)に制作資料と検査を収録。

[高野線の追試](../koya/README.md#樹林と駅周辺の追試)に九度山の土地利用、坑口の樹林、極楽橋の建具と描画負荷を記録。

F09 [全線の共通植生と空港島の草地](../vegetation/README.md)　素材、配置検査、同時刻の再現条件。[長短・上下の庭木と外構](../vegetation/README.md#庭木と外構の差分検査)。

## F02・F05　9000系更新車の側面（候補）

比較元 `249f8edfa39d7e8a2853ac66241a10cf766485c0`、作業ブランチ `feature/9000-side-accuracy`。[実写の測点、設計判断、全組成の両側面と試走記録](../9000/README.md)。この項は候補の記録で、本線への取り込みや公開を示さない。
