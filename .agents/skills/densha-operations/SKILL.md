---
name: densha-operations
description: "南海電車運転ゲームの運行・ダイヤ・信号・待避・放送・乗降や関連データの整合を、ブラウザ内で実装・検査するときに使う。"
---

# 運行とデータ

[共通手順](../../../docs/game-agent-team/README.md#共通手順)とF01〜F06の該当箇所を読む。既存のブラウザ内の処理を使い、サーバーや外部DBを新設しない。

1. `src/route/dispatch.ts`、`src/route/real-diagram.ts`、`src/data/real-diagram.json`、`src/game/state.ts` を辿る。列番・方向・停車順・発着時刻・通過時刻を揃え、区間ゴールと列車本来の行先、資料上の分とゲームで補間した秒を分ける。データ再生成は出力先がすべて割当範囲に入るときだけ行う。
2. `src/game/loop.ts` と `src/sim/train.ts` で走行、`src/game/signals.ts` と `src/game/terminal-ats.ts` で現示・照査を追う。動的待避と `src/game/timed-waits.ts` の指定待ち、先行と対向を分ける。遅れ・接続・通過・待ち解除の前後で、閉扉途中や停止現示中は発車できないことを確かめる。
3. [乗車仕様](../../../docs/platform-boarding.md)と `src/core/door-motion.ts` に従い、途中駅で `doorOpen → doorWarning → doorClose → doorsClosed → depart` を追う。実際のホーム側と客用開口を使う。停車中の接続相手、反対側、通過、区間ゴール、再プレーも試す。乗客の歩行は `src/world/scenery-pilot-boarding.ts` で描き、信号や重量に影響させない。
4. [待避放送](../../../docs/waiting-announcements.md)と[音源の扱い](../../../docs/mei-announcements.md)を確認し、`src/audio/sfx.ts` の通知先を追う。車内・構内・通過音、日英の順、音源がない場合、ポーズ・復帰を分ける。同じ相手を画面と音で照合し、重複や鳴り残りを点検する。
5. 対象に応じて `npm run verify:routes`、`npm run verify:real-diagram`、`npm run verify:oncoming`、`npm run verify:platform-door-sides`、`npm run verify:boarding`、`npm run verify:announcements` を実行する。通常運転の入力・時刻・イベント列と発生しなかった条件を、音を聴いた結果や自動走行の記録と区別して渡す。
