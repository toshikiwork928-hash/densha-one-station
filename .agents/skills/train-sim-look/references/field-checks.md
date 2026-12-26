# 路線ごとの比較を揃える

## 担当範囲の切り分け

1. 対象駅を駅名の隣接ペアで挙げる。上下をまとめた総数は48で、このうち実在の47駅間が区間選択の対象。架空の桜ヶ丘は現地照合の対象から分ける。地域担当は自分の区間の記録を独立したファイルに残し、集約時に docs/scenery-coverage.md を更新する。共通の駅や橋は他担当の成果と地物が二重にならないよう確認する。
2. 先に[全駅間の試験入力](../../../../docs/scenery-coverage.md)を生成する。運行番号、始終点、路線ID、時刻帯、天候を固定。距離は連結経路ごとに変わる。路線IDの末尾で向きを決めず、駅の並びと目印の両方で向きを確認。実例は石津川橋梁の verify-ishizugawa と泉州の verify-senshu。
3. 国土地理院の年度別写真で地形と街区、同時期の地上写真で高さや材質、工事記録で供用の有無を確認する。年度間に切替がある場合は期日も明記。道路や線路を追加する際は上下、交差角、幅、信号、遮断機位置の根拠を別に確認する。航空写真だけから新しい道路や高架下踏切を作らない。
4. 同じ地物が両方向で残るかを確認する。実在の地物に合わせて一度だけ作る固有形状は[Blender手順](blender-corridor.md)を使う。繰返しの鋼材、可変幅の屋根、窓、塀は既存バッチに合流し、低品質でも主輪郭を残す。形状の領域・予算は標本検査で確認。役割を終えた既存部材の描画だけを抑え、操作や判定のコードは維持する。

## 描画の記録と判定

1. 両版を別々のローカルポートから起動し、同じ保存設定と乱数初期値を使う。通常の開始ボタンから列車を出し、外部素材が両方とも揃ったことを確認。読込失敗や簡易モデルへの代替、コンソールエラー、起動中のファイル更新があった組は取り直す。重いソフトウェア描画での同時起動に注意。
2. 駅間ごとの多数の比較では1経路につき1回の読込で固定検査視点をまとめて撮れる。距離、カメラ、注視点、時刻、描画倍率をそろえてから可視性を更新し、描画する。視点を移動した検査と実際に運転した範囲を各々明記。線路の左右の変化、橋の側面、地表、屋根下を確認した後に、運転で速度変化、LOD、視認性を確かめる。
3. 各記録フォルダに `journey.json`（距離・速度・時刻・操作・扉・ATSの配列）、`stats.json` と各カットの `<name>.png` を置く。stats は `{meta:{route,stops,car,shadows,camera},stats:[{name,env:{timeOfDay,weather},s,eye:[x,y,z],fov,doors,mode,lost,api:{calls,triangles}}],errors:[]}`。camera はアスペクト比。次のコマンドで走行履歴・視点位置・画角・描画サイズの一致、コンテキスト喪失とエラーの有無、描画負荷の差を調べる。注視点と露出、利用した素材も撮影側で固定する。

   ```sh
   node scripts/compare-field-views.mjs BEFORE AFTER
   ```

4. PNGのハッシュが異なるだけでは合格にしない。変化のない箇所、見切れ、樹木や車両で遮られた場所を区別し、画角を選び直す。両方向の同じ地物を道路側・運転台側からも見る。フレーム時間を測る際は読込・画面保存の時間を除き、端末と描画方式を記録する。
5. 既存の道路・建築限界検査は基準版と同じ設定で行い、全件の位置、物体名、幅・高さを突き合わせる。違反件数が同じでも別の位置に移動した場合は新規扱い。既知の失敗は失敗と報告し、差分検査の合格と分ける。局所部材のみの検査は全景の代用にしない。

## 住宅が見える候補をまとめる

```sh
node_modules/.bin/esbuild scripts/survey-housing-inputs.ts --bundle --platform=node --format=esm --external:three --outfile=node_modules/.cache/survey-housing.mjs --log-level=warning --loader:.css=empty
node node_modules/.cache/survey-housing.mjs 泉佐野 堺 izumisano-namba namba-izumisano
node node_modules/.cache/survey-housing.mjs 堺 なんば izumisano-namba namba-izumisano
```

同じデータで作成したJSONLを改修前後の両方に使う。駅名2つの後ろに、その間を通る路線IDを列挙する。駅間ごとに s（線路距離）、x（横位置）、i（始発駅を0とした区間番号）、lots（既存の地図データの戸建て候補数）、score（同じ側の近い戸建てに重みをつけた合計）を出す。路線を変えると s も変わる。同一地点に見えても別方向の s は使えない。0件は仮の中央点。川や高架の柱を避ける処理より前のデータのため、件数を実際に見えた住宅数に流用しない。地域をまたぐ場合も配置条件の根拠には使わない。

泉州での比較例では線路への相対座標 (s, 横位置, 高さ) を用い、side を x−2 の符号、h を線路標高とした。視点は (s−20, 右側6または左側−2, max(3, 9.2−h))、注視点は (s+3, side×clamp(abs(x),16,24), 4.1−h)。垂直画角は横長49°、縦長71°。複々線・山間部・曲線では側線、標高と遮蔽物の関係を調べて調整する。遮蔽時は元の記録も残す。

```sh
node_modules/.bin/esbuild scripts/verify-senshu.ts --bundle --platform=node --format=esm --external:three --outfile=node_modules/.cache/verify-senshu.mjs --log-level=warning --loader:.css=empty
node node_modules/.cache/verify-senshu.mjs
```
