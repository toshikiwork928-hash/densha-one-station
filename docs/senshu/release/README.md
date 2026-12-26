# 泉大津〜泉佐野の統合検査

統合元は main `ac8c52c2c72e67974292f281f791c2f7b7b9a296`、地域版は `cea78e2e46cfb5eb2ef977c407ae7626ed3d4697`。地域版に中央と南部の両方が含まれる。main を第1親とする統合で実装の追加修正はない。地域版で先に解消した競合は、植栽の接地影・宅地の配置・駅床。中央の泉大津駅と南部の空港線の泉佐野駅は元の適用条件を保持した。

## 配信済みの版と候補の区別

* [中央のPages実行](https://github.com/toshikiwork928-hash/densha-one-station/actions/runs/51969508641)は成功。main のソースから Vite で再生成した41件を公開URLから取得したファイルと比較し、[全41件のSHA-256](ac8c52c.sha256)が一致した。
* 統合候補で `npm run build` を実行。出力45件が、[検査済みの地域版](../banks/README.md)の実装コミット `1ebbbd0` から生成したものとバイト単位で一致した。4件の増加は地域の建物・駅・外構と護岸のGLB各2品質。[候補のSHA-256](candidate.sha256)は配信後の照合用。ビルド時に既存の大きいチャンクの警告が出る。
* `1ebbbd0` から地域版までは比較画像・検査結果と説明だけを追加した。通常入口の上下40件、護岸・駅・敷地の干渉、上下の建築限界差分の検査は同じゲーム本体の記録を使う。定点の旧新画像は中央と南部の最終統合前。物理スマホでの試験は未実施。

## 境界と通し経路

[地域となんば直通の6経路](../banks/qa/roads.jsonl)に加えて、統合候補で[堺〜泉佐野の上下](sakai.jsonl)を検査した。堺発1,399経路、泉佐野発1,396経路。8経路とも検査範囲で舗装穴・障害物・経路閉塞は0件。中央単独版の[道路の残件](../../takaishi-kit.md)と比較する際は、使用した経路と版を区別する。全線の全物体間の接触や道路網全体の接続を保証するものではない。

```sh
npm run verify:road-scene -- --strict sakai-izumisano-up izumisano-sakai
npm run verify:routes
npm run verify:stages
npm run verify:real-diagram
npm run verify:izumisano
npm run verify:haruki-layout
npm run verify:minato-city
npm run verify:critical
npm run build
```

## 再実行した回帰の結果

* [運行](routes.txt)は4時間帯383運行、実ダイヤの発着・通過順序は2,589ステージに合格。泉佐野以南の上下25運行も完走した。自動試験は計算上の運行を検査するもので、物理端末での全区間の描画試験は行っていない。
* [区間選択・公式ダイヤ・駅](checks.txt)は30方向12,851組、公式ダイヤの接続時刻、泉佐野の上下5種別と春木の配置を確認した。中央の泉大津〜堺は上下と両品質で敷地の重なり、接地のずれ、道路干渉、検査対象への衝突が0件。
* [必須回帰](critical.txt)と[ビルド](build.txt)がともに終了コード0。検査後の変更は実施表と検査資料のみ。
