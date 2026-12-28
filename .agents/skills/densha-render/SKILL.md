---
name: densha-render
description: "南海電車運転ゲームのThree.js描画、カメラ、天候、LOD、GPU資源やフレーム時間を調査・改善するときに使う。"
---

# Three.jsの描画と性能

[共通手順](../../../docs/game-agent-team/README.md#共通手順)とF07・F08・F09・F12の該当箇所を読む。外観を変えるときは [train-sim-look](../train-sim-look/SKILL.md) も適用する。

1. `src/render/renderer.ts`、`camera.ts`、`recovery.ts`、`src/env/`、`src/world/scenery-batch.ts` から対象の経路を追う。素材担当と座標・単位、材質、LOD、読込失敗時の代替、解放責任を決める。原本や運行状態を書き換えない。
2. [なんばの計測例](../../../docs/namba/qa.md#描画負荷の比較)に沿って、同じ端末・ブラウザ・描画方式、解像度・倍率、画質、走行位置、視点・画角、時刻・天候で旧版と候補を測る。初回の読込量・時間と、安定走行中の描画回数・三角形数・フレーム時間の中央値とp95を分け、測定区間と標本数を残す。
3. 通常・軽量で近遠の切替を往復し、遮蔽、ちらつき、消失、暗部、信号の読みやすさを比較する。コース再選択、画質変更、端末回転、ポーズ・復帰、GPU資源の増加やWebGLエラーを確認する。視点の変更自体が目的なら固定視点の比較も別に残す。
4. 対象に合わせて `npm run verify:scenery`（樹冠LOD）や `npm run verify:cab-weather` を使い、沿線では[撮影条件の照合](../train-sim-look/references/field-checks.md)を行う。`npm run benchmark:runtime` は列車の物理計算。描画性能の根拠には使えない。ソフトウェア描画と実機の結果を分け、画質と速度のどちらに差が出たか報告する。
