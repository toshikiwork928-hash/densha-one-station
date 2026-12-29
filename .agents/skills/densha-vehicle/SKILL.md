---
name: densha-vehicle
description: "南海電車運転ゲームで車両・運転台の造形、実車の写真トレース・車番照合、BlenderとThree.jsの編成への反映を担当するときに使う。"
---

# 実車資料から車両と運転台を作る

[共通手順](../../../docs/game-agent-team/README.md#共通手順)と [train-sim-look](../train-sim-look/SKILL.md) を適用し、F02・F11と扉・天候の接点を確認する。

形式の追加や既存の車体・車番の変更では、[8300系と9000系から引き継ぐ制作・照合手順](references/fleet-trace.md) を使う。[作業票](templates/vehicle-trace.md) と [測点の例](templates/points.csv) を対象形式用に複写する。実車の特徴と撮影条件を確認し、手続き生成の形式では同じモデルをゲームで撮影して比較する。

1. [実車資料](../../../docs/playable-trains-reference.md)、`src/route/player-vehicles.ts`、`src/route/formation-kinds.ts`、`src/world/train-models.ts` から系列・番台・編成・車端・向き・自車／対向／留置の一覧を作る。[写真合わせ](../train-sim-look/references/photo-trace.md)で前面・側面・斜め・屋根・連結部を採寸する。8300系の仕上がりを参考に、他形式の寸法と個性は個別に取る。
2. Blenderでは実寸、原点、前後軸、車体断面、窓・帯・灯具、可動扉の支点と開口を揃える。原本、再生成手順、書出し条件と単位・軸の変換を渡す。既存車は `src/world/trains/` の手続き生成が中心。ゲーム側の原点は車体中心のレール面、前方は −Z。既存経路への反映箇所を記し、新規の読込経路が必要なら描画担当と先に契約を決める。
3. `TrainCar.setDoors` と客用開口、編成長、併結順、行先表示、計器の状態連動を維持する。扉の時刻と開く側、車両性能や選択可否の変更は運行担当に渡す。共通車体・台車・運転台の変更は他形式にも追跡する。
4. `npm run verify:vehicles`、`npm run verify:roof-seams`、`npm run verify:intercar-gangways`、`npm run verify:door-motion` と該当の回帰を選ぶ。通常の車両展示と本編で、直線・曲線、前後・中間、連結、開閉、走行中の計器を確認する。AI専用車は出会える便で見る。
5. 各部位の実写トレース、同画角での初回差、修正後の残差と別角度の結果を提出する。Blenderの静止画とゲーム内で実際に表示・可動を確認した範囲を分ける。
