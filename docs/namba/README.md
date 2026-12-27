# なんば～新今宮　次セッションへの引き継ぎ

2026-12-27。作業ブランチ `scenery/namba-shinimamiya` の**中間保存・非公開**。公開中の基点は `249f8edfa39d7e8a2853ac66241a10cf766485c0`（Pages 52031067941）。本線の運行、線形、番線、駅・停車位置、ホーム高さ、開扉側、乗降仕様の変更は禁止。親の検収まで main へは統合しない。[制作判断](decisions.md)と[撮影記録](checkpoint.json)を参照。

## 保存した内容

- 浜寺原本 `tools/hamadera/hamadera.blend`（Atlas、Occluded、Surface／Relief）・`build.py` の形状、UV、BVHによるAOと両LOD出力を再利用。`tools/namba/{build.py,terminal.py,namba-city.blend}` に先端3種、丸柱・柱頭、上屋補強、柵、架線門、継電箱、白い標識柱、試験屋根。通常112,151 B・軽量59,796 Bの圧縮GLBは `src/world/field/namba-city*.glb.gz`。画像の重複を避け、`north/field.ts` で既存の北部GLBと同じ浜寺材質を共有。単体のGLBはゲームの材質を含まない。
- `src/world/namba-terminal.ts` で乗降参照を残し、見える床を s=9788 で絞り込み部に接続。床上面1.51 mを維持。`north/yard.ts` で s=9300～9788 の連続高架に線間道床、既存線形に沿う護輪軌条。追加道床は高さ0.163 m以下。素材の着色は端で減衰。`catenary.ts` は既存の柱位置と電線の高さを保ちトラスを置換。
- 変更前は通常TOPからサザンでPC下り・上り、393px下りを結果画面まで確認。旧版393pxの9:47:19、画面中央の最前面は駅屋根、右奥は裸地。試作はTOPから出発後、補助カメラ7視点で場所・向き・縦画角が基点と一致。先端と道床の描画を確認。旧1100×650・影あり、試作840×500・影なしで**同画質の最終比較ではない**。一時コピーの音声5件は作業場外へのシンボリックリンクのためViteで403。GLBは200。再試験は assets を実体で置く。試作屋根を外した状態で `npm run typecheck` 合格。Library の `Namba-Checkpoint-geometry.jpg` と `Namba-Checkpoint-remaining.jpg` を親に渡した。

## 実写・図面の台帳

9枚すべて閲覧・照合済み。番号は依頼順。原本はユーザーのLibrary、同じ環境では `/workspace/scratch/namba-photo/番号/`。再配布・テクスチャ転用なし。

|番号|見えたもの・判断|
|---|---|
|1|サザン43号。先端の斜辺、柱頭の開き、鋼製柵と黄色帯。形の根拠。|
|2|連続した灰茶〜赤茶の道床、分岐、格子梁。実写通りの線形への変更は対象外。|
|3|線路西のパークス、楕円形の天窓、段状緑化と映画館の淡緑屋根。未施工。|
|4|敷津東とZepp、街路・駐車場。未施工。|
|5|今宮戎の北で阪神高速が南海の上を横断。未検査。|
|6|西の木津中学校の校庭・プール、東の恵美公園。未施工。|
|7|JRは新今宮の南海線の下を横断、両側の街路・建物。未施工。|
|8|ゲーム画像。9:47:19、編成全景、灰色の切妻屋根と周囲の裸地を別の問題と特定。|
|9|なんば略図。[2025年7月の変更案内](https://www.nankai.co.jp/lib/company/news/pdf/250701.pdf#page=2)と[2026年3月の駅図](https://www.nankai.co.jp/sites/default/files/2026-03/namba260328.pdf)、[4月の案内](https://www.nankai.co.jp/traffic/info/260410.html)を区別。縮尺には使わない。|

[JERDE配置図](https://www.jerde.com/thumbs/1275x0/files/wonly/site-plan_60040.png)・[航空写真](https://www.jerde.com/thumbs/2400x0/files/wonly/aerial-5_57733.png)を閲覧。国土地理院の2017年度空中写真（[代表タイル](https://maps.gsi.go.jp/xyz/nendophoto2017/17/114870/52068.png)、x=114869～114871、y=52065～52072）は道路・線路の参照。新しいホテル等は3～7と収録OSMを優先。南海360°（[なんば](https://spacely.co.jp/nankai/namba_rapito_jp)・[新今宮](https://spacely.co.jp/nankai/shinimamiya_jp)）は先端寸法の典拠にしていない。

## 次に行うこと

1. **新今宮の屋根は装着保留。** 試作は既存屋根上との間隔が約1 cmで遠景にちらつき。実験再現だけなら `git apply docs/namba/roof-experiment.patch`。重ね張りを避け元の屋根上面を葺き材に置換する。駅を消さない。`src/route/routes/namba.ts` のJR予約 s8440～8640・横±400 mが市街地を消す。JRのs8530・78度と駅部の幅、橋脚を考慮した斜めの境界に絞り、街路連結と建物を再配置する。軌道・架線には触れない。
2. パークスは従来の緑の直方体のまま。JERDE図で線路側を左、南を上に置く。既存OSMのオフィス塔(9755.8,−120.7)と住宅塔(9581.2,−149.8)に合わせる。検討中の変換は図を555×670として、線路s9420起点の東・北に x=−226.1−0.400(u−323)−0.249(v−335)、y=213.3−0.196(u−323)+0.502(v−335) m。北西端が高速に掛かるため要修正。曲面・谷・緑化段床・楕円採光・映画館と2塔をBlenderで作り、共通植生 `plant` に接続。沿線の4～7も残る。
3. 先端斜辺の長さ・絞り、側面の仕上げ、道床の粒や錆の偏り、架線門と看板、家具・乗客の離隔を再確認。新しいコードで通常走行、上下・昼夜雨・PC/320/393・低解像度、浜寺比較、負荷とLOD、建築限界・車体・軌道間隔・道路・橋梁相互干渉、乗降回帰、ビルドと必須回帰はすべて未判定。物理端末は未確認。既存の全線植生を維持し、最終時にF09の仕様・設計・回帰と比較証跡を更新する。

## 再開コマンド

リポジトリ直下で実行。自分のリポジトリの既存依存、Blender 4.3.2、Chromium、Python Playwrightを使用。外部の参考GitHubや第三者のコードを参照・実行しない。キャッシュはゲームが参照する固定GLBとPNGのみ。旧版も別ディレクトリに基点と assets 実体を展開し、同じハーネスから別ポートに接続する。

```sh
git fetch origin
git switch scenery/namba-shinimamiya
blender -b -t 3 -P tools/namba/build.py
npm run typecheck
export QA_CACHE=/tmp/nqa/cache QA_OUT=/tmp/nqa
python tools/namba/cache.py
npm run dev -- --host 127.0.0.1 --port 5771 --strictPort
```

別シェルでも同じ環境変数を設定。通常走行はデバッグURLを使わず、既存の運転補助と50ms刻みの更新を通し、記録点だけGPU出力する。FPSの実測とは区別。`fixed` は補助カメラ。撮影ごとに `stats.json` の実カメラと描画対象、`journey.json` を確認。初期の旧版 `base` と最終ハーネスではカメラ切替後の待ちが2フレーム異なるため、最終比較は両方撮り直す。

```sh
export QA_CACHE=/tmp/nqa/cache QA_OUT=/tmp/nqa
python tools/namba/run.py 5771 next pc downfixed
python tools/namba/run.py 5771 next pc down
python tools/namba/run.py 5771 next 393 up
python tools/namba/run.py 5771 next 320 downnightlite
npm run build && npm run verify:critical
npm run verify:seating && npm run verify:boarding && npm run verify:door-motion
```

残る検査は [植生の実カメラ確認](../vegetation/README.md) と [北部の道路・離隔照合](../north/README.md) に従う。生のGLBや参照画像はコミットしない。
