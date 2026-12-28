---
name: densha-scenery
description: "南海電車運転ゲームでBlenderを使って沿線、駅舎、ホームや植生を制作し、浜寺の工程で検査するときに使う。車両造形は除く。"
---

# Blenderで沿線と駅舎を作る

[共通手順](../../../docs/game-agent-team/README.md#共通手順)と [train-sim-look](../train-sim-look/SKILL.md) を適用し、F09と乗降に関わるF05を確認する。

1. [駅間の比較](../train-sim-look/references/field-checks.md)と[駅舎資料](../../../docs/station-architecture-reference.md)から、各駅間・両端駅・地物・上下・直通を照合する。実写の撮影年と工事段階を確認し、線路・ホーム・橋や道路を基準に平面と高さをトレースする。隣接担当と共通駅の編集者を決める。
2. [浜寺の工程](../train-sim-look/references/blender-corridor.md)と[再生成方法](../../../docs/hamadera-survey.md)に沿って、`tools/hamadera/hamadera.blend`、`tools/hamadera/build.py`、`src/world/field/hamadera.ts` と実際の両品質のGLBを開く。共通の部材、UV、AO、Shell/Detail、軽量化を使い、対象地点の形・座標を作り直す。主役を色替えや板だけで済ませない。植生は同手順の「共通植生」に従う。
3. 原本・生成コード・入力・出力一式の担当を確定してから生成する。浜寺の生成は原本も上書きする。対象の生成・検査コマンドとBlender版を記録し、通常・軽量の `.glb.gz` を再読込する。床、扉側、信号や線形の判定は維持する。
4. 実配置で車両限界、構造物同士の貫通、接地、歩行床、道路・架線を点検する。支持面と干渉を分け、対象に応じて `npm run verify:clearance`、`npm run verify:road-scene`、`npm run verify:seating` を使う。基準版の既知の検出点も位置で照合する。
5. 上下の通常運転で両品質の取得・表示、取得失敗時の代替、昼・夜雨を確かめる。地物ごとに実写・旧版・初回・修正後の同画角比較と浜寺の同条件画像を渡す。原本、再生成手順、両品質の実表示、比較、貫通検査のいずれかが欠ければ未完とする。
