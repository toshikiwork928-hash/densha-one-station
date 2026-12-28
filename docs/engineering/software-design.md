# ソフトウェア設計書

## 泉大津～泉佐野の近景

浜寺の焼き込み工程と大阪市内の配置・間引き処理を共用する。senshu-mid の部品は既存の駅中心、屋根スパン、桁の外縁、道路の投影範囲と地形高に合わせる。近木川の河岸交差と井原里付近の屈曲部は岸和田発の基準座標を上下・通しコースに変換する。 [区間表と検査手順](../senshu/README.md)

石津川の護岸断面を河床の深さから変形し、道路に近い断面は除外する。水面は既存メッシュに設定し、津田川の重複水域を外す。 [河岸と外構の検証](../senshu/banks/README.md)

## 入口と状態
`index.html → src/main.ts → GameContext`。ハッシュ・保存値と環境設定からコースを決め、線路・自車・描画・景観・UI・音・入力を組み立てる。コンテキストは `src/core/context.ts`、通知契約は `src/core/events.ts`。フレームで game.update → frame通知 → 環境・カメラ → renderer.render。ポーズは別フラグで、描画時間を進めない。GPU回復は `src/render/recovery.ts`。開発専用 `__advance` は描画を飛ばして進めるため、本番プレーの画面・音・FPSの証拠にはならない。

`title → dwell（始発）→ run → dwell（途中駅）→ run → result`。過走・区間の最終判定は arrive から直接 result。 `dwell` 内では `open → closing → closed`。閉扉後の正ノッチと停止現示なしを確認して depart。結果時のリプレイは新しい運転スコアではない。状態決定は `src/game/loop.ts` と `state.ts`、判定は `scoring.ts`、記録素材の再生は `replay.ts`。

| ID | 状態・データの責務境界と主要ファイル |
|---|---|
| F01 | `src/ui/overlay.ts` が選択入力、`route/dispatch.ts` が運転範囲・方向・時刻帯ごとの候補、`game/state.ts` の stopIndices/stagesOf/findStage が開始・終点。 `route/routes/` と `route/real-diagram.ts` がルートと時刻。 `docs/real-timetable/` は調査記録も含むため、実行時の採用をコードで確かめる。 |
| F02 | `route/player-vehicles.ts`、`formation-kinds.ts`、`fleet7100.ts` が候補・編成。形状は `world/trains/`。性能定数は `sim/train.ts` の TRAIN_PERF。側面方向幕は `world/trains/side-displays.ts` の形式別レイアウト・角Rテーブル・共通角丸形状（枠／表示面、キャッシュ）を使う。既存の色・UV・方向幕原稿の処理は維持。外装用に決めた寸法・編成の変更がドア座標や連結間隔に波及するので、運転台の見え方だけで判定しない。 |
| F03 | ノッチ → `sim/train.ts` の stepTrain → 距離・速度 → `game/loop.ts`。信号は `game/signals.ts`、ATSは `game/terminal-ats.ts` も関係。線路座標は `route/track.ts`。衝突や発車許可を描画モデルから逆算しない。 |
| F04 | `game/overtake.ts` が動的待避、`timed-waits.ts` がダイヤ指定（encounterMotion）、`meet.ts` と `preceding.ts` は別の交通。相手を画面と音で再現しても信号の正本はゲーム側。待避相手の移動データは音と見た目で共有する。 |
| F05 | イベント列: doorOpen → doorWarning → doorClose → doorsClosed → depart。動作曲線と戸の音の節目は `core/door-motion.ts`、車体反映は `world/trains/door-motion.ts`。 `world/scenery-pilot-boarding.ts` はホームの床と実際に開く側の客用開口を参照し、乗客の歩行を描く。歩行は信号・運転状態を書き換えない。浜寺公園の `route/hamadera-layout.ts` は同じ停車線形状・ホーム面から座標系と進行方向に応じて L/R を返し、`coastal-stations.ts` の景観、`service.ts` の自車、`oncoming-timetable.ts`・`oncoming.ts`・`overtaking.ts`・`run-pass.ts` のAI処理で参照。方向をup/down文字列から推測しない。 |
| F06 | `audio/sfx.ts` でイベント購読、`announce.ts` と `*-voice.ts` / `*-text.ts` で原稿と再生経路を分離。音源は `announcement-bank.ts`、読みは `japanese-reading.ts`。 `waiting-platform.ts` の構内案内と `waiting-traffic.ts` の走行音は別。後者は自車 dwell/非ポーズ/途中を条件に、動的または時刻指定の相手から距離・速度・パン・ドップラーを計算し、最も支配的な音源を効果音バスへ渡す。 |
| F07 | `env/index.ts`・`environment.ts` が環境、`env/windshield.ts` が位相・掃拭・車内表示、`world/cab-shell.ts` が運転台の実窓面メッシュとガラス。ワイパーの周期基準 WIPER_PERIOD は1.5秒。天候値、ワイパーへの指示、物理的な停止位相を別の値として扱う。 |
| F08 | `input/` → `GameContext.actions` → ゲーム。 `ui/hud.ts` と `stop-guide.ts` は表示。停止案内の可視条件／精密誤差は `stop-guide.ts` の stopHudVisibility、stopGuideView に集約し、表示は `hud.ts` と `stop-guide.css`。スコアと満点距離の正本は `game/scoring.ts`。中央の警報条件と停車案内を区別し、非対象時に通常距離カードを復元する。`render/camera.ts` は運転台視点。UIとカメラのための画面調整で距離・速度・信号判定を変えない。 |
| F09 | `ui/course-loading.ts` でコースデータ読込、`world/index.ts` で景観組立、`world/scenery-pilot-{static,motion,cab-station}.ts` を適用条件に応じて添付。OSMデータの解放と生成済みメッシュの破棄は別。 `render/look-switch.ts` と `env/` は表示・照明。 main.ts で対象路線だけ world/field/hamadera.ts がGLBを読み込む。成功時に限り placement.ts に路線ごとの変換を登録し、一般住宅・橋・道路を区間内で置換。橋と3号踏切の相対位置で適用し、連結元の向きで反転。駅手前の住宅列は approach.json に重なる建物のみ置換。house-relief.ts の窓と壁は既存の戸建てバッチに結合し、壁面の相対的な明暗を頂点色に反映する。両駅外周は stations.json で敷地を確保。station-architecture.ts と stations.ts で長さを保ったまま屋根と方杖を組む。既存の本線、架線、信号、可動遮断機と乗降面を維持。 tools/region-kit と scripts/survey-field-edges.ts は開発時の資料作成専用で配信に含めない。 石津川は world/field/ishizugawa.ts の部材を既存の鋼橋バッチへ追加。terrain.ts で両端の盛土の重複を除く。 検査専用の survey-camera-inputs.ts は実際の区間選択処理と停車駅から比較位置を得る。 town-jp.ts から field/senshu.ts を呼ぶ。駅中心の半開区間で地域を限定し、既存の配置・抽選・バッチを共有する。 tadaoka-blocks.ts は一戸建てだけに街路位置を渡し、既存の裏窓の間に設備を置く。 戸建ての不透明な面にだけ頂点属性を付け、既存の間接拡散項を夜間係数とトンネル係数で補う。 浜寺の GLB 読込と AO 付き Shell/Detail を流用し、床ごとにインスタンス描画する。既存の床、柱、階段、歩行用占有範囲と突合する。 大屋根の柱列を配置処理と共有し、近い列を4m移動。成形部は連続UVと中立色の余白を使う。 点字帯と白線は上面を残し、極端に細長い側面を省く。 浜寺の生成・読込・LOD を再利用。石津川は地面高を河床側に取り、赤い桁と仮橋を別々に出力する。ファイル異常時のみ従来の鋼材バッチに戻す。 両方向の既存の水面境界を橋軸座標で平均。浜寺のベイクと2品質のGLBを使い、既存水面材質の複製のみを局所補正。庭木は既存の配置と確保範囲に収めて材質ごとのバッチで描く。 2021年写真を基に浜寺の工程で4種類の出入口を生成。広場の位置と駅名描画を引き継ぎ、駅順によって表示する部材を選択。 浜寺キットのforecourt.pyを駅舎と同時に焼き、station-entries.tsで同じ座標に配置。柵基礎は元の柵に追従し、120m単位でインスタンスの包囲球を用いて描画を切り替える。 湊の buildElevatedConcourse から mountMinato を呼び、既存の駅舎アトラスに収録した一棟を駅順で回転。 railside.ts は駅キットから高欄・上屋と縁・集合住宅の水切りを配置。minato-spans.ts は道路に合わせて高架柱を調整。 osm-town.ts で重なる2桁を分離し、羽衣で折り返す道路を分割。express-north.ts の商業部を後退。 |
| F10 | `game/selection.ts` が densha.selection.v1 / densha.selection.lines.v1、他設定は `env/settings.ts`・`audio/settings.ts`。storage読書きに失敗しても運転自体は止めない。 `.github/workflows/pages.yml` はNode 20で npm ci → npm run verify:critical → npm run build → dist をアップロードしPagesへ展開。Vite の相対ベースはサブパス配信向け。 |
| F11 | `world/trains/c7100-roof.ts` と `commuter.ts` に集約。旧 `classic-6300-roof.ts` の重複経路と7100先頭専用に基底を傾斜させる経路を削除。共通 add7100Cooler は中心に対し左右対称。絶対配置と冷房単体の局所形状は別。回帰テストは位置・法線・色の一致を、両向き44両の336基で確認する設計。 |
| F12 | `env/windshield.ts` と `world/cab-shell.ts` で天候入力と操作を揃え、運転台から見える実窓面の描画を単一のテクスチャに統一。外観モデルの静的部品は別であり同期駆動しない。setWeather は天候種別が変わったときのみ手動上書きを解除。reset は位相・水滴も初期化。停止要求後も進行中の払拭を終えて格納し、カメラの範囲外でも位相は進む。`env/index.ts` が開始・リセット・天候変更を通知し、`windshield.ts` が自動／手動・位相・残滴・描画を管理。以前の車種固有休止ワイパーと表示切替フラグを廃止。車種変更や画質変更によるCanvasTextureの寸法変更時のみ旧GPU領域を解放し、同じテクスチャオブジェクトに再割り当てする。寸法不変なら再割り当てしない。 |

## F01・F03・F04・F06・F08・F10　遅延回復の候補

基準 `249f8ed`。詳細は[時刻と待避の検査記録](../initial-delay/README.md)を参照。

1. `game/recovery.ts` が分指定の許容秒数、合流条件、回復量と基準を定義する。既存の選択設定に `Selection.recoveryDelay?` を追加。古い保存値や範囲外は標準に戻す。`selectRecoveryDelay` はタイトルでのみ設定を更新し、従来と同じ保存処理を使う。
2. `route/real-diagram.ts` の `departureTime` を `game/state.ts` でも再公開する。`resetState` は自列車の `t` にだけ遅れを加える。`game/loop.ts` は発車時刻から開扉16秒・戸閉め3.5秒を戻して運転開始。従来の待避開始と単線交換では必要な停車時間を保つ。対向列車の時計は引き続き `route.startClock + t`。
3. `game/scheduled-overtakes.ts` に既存の遭遇計画を移し、描画と信号で列番・編成・位置を共用。`game/timed-waits.ts` は同じ運動から分岐器の通過時刻を求める。分指定では、後続が先に進入する見込みのときに `game/overtake.ts` が残っている接続を `timedWaits` に引き継ぐ。既に動き出した動的待避はそのまま扱う。放送と待避音は既存の状態を参照する。先行普通の合流は接続放送の対象外。
4. `game/signals.ts` が最短の戸閉完了時刻と合流を照合し、実際に先行列車の最後尾が出口を抜けるまで発車信号を停止にする。`world/signals.ts` が番線別に反映。`ui/hud.ts` は戸閉後の信号待ちを示す。分指定時は `depart` の実時刻と発車定刻の差を戸閉灯横に表示し、時計欄では次の停車駅の定刻を参照する。
5. `game/scoring.ts` は分指定時だけ定時点を回復点に置き換える。開始駅の合流による抑止時間を `resetState` で `originSignalWait` に固定し、短縮量の基準を「設定値＋抑止時間」にする。定刻差と初期遅延を別々に保持し、`ui/overlay.ts` で回復または遅れの拡大、定刻差、得点を示す。過去の結果は保存しない。
6. 分指定で停止が確定した後の時計と結果は `core/dom.ts` の `fmtClockTenths` を使う。定刻差の表示は `displayedClockDifference` で同じ0.1秒単位の時刻から求める。回復量と得点には丸め前の実測値を使い、得点内訳を0.1点単位で表示する。

## F01　内部コースと運転範囲

- `route/index.ts` の旧29データ（非公開メニューの桜ヶ丘を含む）に北側上下を追加。`route/course-menu.ts` は旧コースの回帰確認に使用する。通常の画面・種別キー・時間変更は `route/dispatch.ts` を共用。朝の準急と空港線普通は専用の既存データを選ぶ。旧設定は `game/dispatch-selection.ts` で元コースの全区間設定を含めて駅名対に変換する。
- 北側の線形は `route/routes/mainline-long.ts` で既存の堺接続処理を使う。方向ごとの信号・ホーム・線路・標識・車両の向きを維持。景観は従来の共通駅による沿線データ解決を使う。選択ごとに線路を切断せず、同じ座標系で `fromIndex` から `endIndex` まで運転する。範囲・方向など内部ルートの変更時は世界を再読込する。
- `route/real-diagram.ts` でなんば〜岸和田と堺〜泉佐野の種別・列番・始発・行先と堺〜岸和田の重複時刻を照合し、一致する便の相対時刻を出発基準に換算。待避・接続は重複分を一度だけ採用する。ラピートは空港線通し便を泉佐野で区切る。自列車の時刻は従来どおり `applyRealDiagram` で反映。通過時刻には既存の走行時間比による補間が含まれる。元のJSONは変更しない。
- `world/oncoming-timetable.ts` は空港線通しに収録された本線を含む対向列車の共用区間を駅名・ホーム起点で投影する。時刻と列番はそのまま。既存の閉そく、待避、ATS、ドア、放送、採点を使う。
- `f4d74b7` の浜寺景観を含む場合、`world/field/hamadera.ts` は固定コースIDの代わりに連結済みの阪堺跨線橋マーカーを参照する。中心位置は `s`、向きは `reversed` から取得。モデルと描画処理には変更なし。

F09 の堺〜なんばは[駅間別の調査・実装と比較検査](../north/README.md)を参照。

### 大阪市内の近景
tools/north/finish.py は浜寺の生成処理で部品ごとに UV・遮蔽を作る。大和川橋梁を含む路線のみ fieldGLB / fieldMaterials を通し、低品質は lite、他は通常版を起動時に読む。northPart がローカル変換を複製し finishNorth が区画ごとにインスタンス化する。歩行判定では家具の矩形を別に渡す。GLB 読込失敗時は従来の駅設備とトラスを残す。

### 北部の敷地とホーム設備
浜寺の dwelling、shrub、UV、AO、GLB出力を tools/north/finish.py から再利用する。大阪側の敷地は道路・高架・隣接敷地を避け、GLB全体の境界を既存区画内に合わせる。高架上面は既存の折れ線と浜寺の材質アトラスを使う。finishNorth がホームの固定物と床端を調べ、専用設備の占有範囲を確定した後で installSeating が共通席を取り付ける。駅・車両の運行座標は変更しない。

### 北部の道路・街路樹
地下・高架の上下関係は維持する。折返しでは進入と退出を別断面に分け、高速は合流桁の幅を徐々に変化させる。橋脚と梁には別のランプの路面上空を占有させない。七道の歩道、植え込み、待合上屋は同じ弦を基準にして位置を計算する。地域GLBの Tree・Plaza・End は浜寺のアトラスと頂点AOを用いる。通常と軽量で配置点を変えない。
長居公園通では高架の支間を44mにして Girder を11分割する。道路生成時は該当する高架下の2本の車道だけ地上線の判定から除く。玉出東は枝道端と折返しの補間点を共有する。

### 北部の高架下
地域の座標変換と地盤高を使い、桁に沿って5mごとに舗装を置く。柱脚は同じ橋脚の座標を参照する。高架東側の縦断路と分岐路は地上線のマスクを区間内でのみ解除し、東側の柱を側道の線路側へ寄せる。駐車面は予約領域・既存敷地・道路・水面などと重なる候補を外し、内曲線で前の区画の長手方向に必要な間隔を確認する。

F09 [石津川〜湊〜堺](../minato-city.md)　浜寺の駅設備と大阪の街区GLBを共有。湊を基準に既存の敷地と高架床へ適用し、堺の開口を避ける。

F09 [泉大津〜浜寺公園](../takaishi-kit.md) は minatoFrame で地域を限定する。浜寺の駅設備・植栽と大阪の住宅GLBを共用し、沿道の柱位置は terraceColumns で調整する。

### F09　空港線と紀ノ川の材質

[適用範囲](../../src/world/field/south-scope.ts)で同じ駅名を含む別経路を区別する。地表・線路は端の接線と到達距離で限定。空港線の[ホーム照明](../../src/world/field/concourse-light.ts)は stationFinish を引き継ぎ、床や点字帯の近景材質にも同じ薄暮係数を渡す。通常・軽量とも[浜寺と共通の生成処理](../south-three/README.md)を使う。

### F09　泉佐野〜みさき公園

[対象駅と適用範囲](../../src/world/field/south-scope.ts)。通し運転では沿岸の植栽に同梱モデルを使い、孝子峠の近景樹冠と南端の既存モデル選択を保持する。素材の適用は海岸と峠〜港の二つの範囲を分け、各端の接線と距離で地表・線路の効果を制限する。空港の床・縁・上屋の照明を本線南部の対象駅でも共用。外部視点は泉佐野の大屋根付近で前方26m、横0.85m、高さ3.55m。ホーム端から離れると現行視点へ戻す。

F09 [南部9駅間の沿線](../south-nine/edges/README.md)では、浜寺の土間と塀、植栽を区画ごとにインスタンス化する。淡輪の池は北泉州の護岸を水際に合わせる。池の材質を直接渡す場合は河川探索と橋影を省く。遠景はスカイドームの既存4層を使う。

### F09　南端の境界と立体部材

駅名と向きで峠の3駅間を決め、港の施設は既存の港線用の設置点から変換する。field/south.ts は孝子を含む路線だけ坑口GLBを追加し、取得できなければ従来の坑口を使う。切土の材質は対象範囲で分ける。[再生成と検証](../kyoshi/README.md)。

F09 [桜ヶ丘〜みなと川](../sakura/README.md)　sakura-valley.ts の visualSpans は terrain と structures だけに架空の橋を渡す。route.structures は更新しない。sakuragaoka に限り浜寺由来の住宅、上屋、柵、橋脚、植栽と照明を再利用する。桜は2樹形と3種の花房を共通アトラスで描き、軽量版は細枝を省く。橋の夜空反射は架空の鋼桁の材質に限定する。

### F09　高野線の登録区間

[高野線の部材](../../src/world/field/koya.ts)を山岳コースのみで先読みし、浜寺のアトラスと南部の樹木・石積み・坑口を共用する。地形、橋、駅ごとの配置を組み立てた後に区画単位で描画し、距離で省略する。読込失敗時は従来の形状を使う。

南部で用いた浜寺の樹木骨格に、独自の枝葉マスクを重ねる。中距離は交差する二面、低品質では近景の枝数も減らす。九度山の低層宅地は南部の Home0〜2 を共用し、従来の乱数列を保つ。極楽橋の妻面のみを既存建屋に重ね、軌道が出る側壁を塞がない。

### F09　共通植生

`field/koya.ts` で読み込んだ幹・葉・遠景の共用部材を `field/vegetation.ts` に渡す。町と駅設備を生成した後、道路予約の解放前に最後の舗装判定を行い、描画距離を区画単位で切り替える。草地は既存の面に世界座標で質感を付ける。庭木は `garden-plots.json` の元区間座標を `sectionFrame` で変換し、各コースの建物外形と照合する。地図由来の樹林・庭木・街路樹枠は最大2,400本。超過時は160m区画の密度と線路からの距離で間引く。外構の植栽は土台と別のインスタンスに分ける。[条件・LOD](../vegetation/README.md)

### F09　関空の箱と標識配置

`KIX_BOX` から駅中心相対の被覆と架線支持位置を共有し、上りでは反転する。駐車場線は地表道路との重複を除き、専用の立体路面を生成する。りんくうタウンの駅名標は `boardBays` で柱間を選び、表示面を Blender 部品の両面に貼る。相対式ホームでは既存の旅客位置を保って候補を探索する。[寸法・生成手順](../kix/README.md)

関空の人工地盤下で俯瞰追従カメラが上屋の上に出るため、後方カメラが駅中心の前後145 mに入ると線路上の吊材下を通す。215 mまで滑らかに補間し、その外側と運転台は既存のままとする。
