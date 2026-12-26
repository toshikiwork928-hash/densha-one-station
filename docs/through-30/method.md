# 公開30駅間の走行検査を再現する

対象は d31abc0b440067ec7dffc7e6aeb400c2ba6bc568 のゲーム本体。QA ブランチでこの手順を実行する。比較用には ac8c52c2c72e67974292f281f791c2f7b7b9a296 の作業ツリーを用意する。各ツリーにリポジトリ指定の依存関係と node_modules/.cache が必要。今回の環境は Linux、Chromium 156.0.8078.79、SwiftShader、Python Playwright、Pillow、Noto Sans CJK。外部配信の任意素材は読み込まない。

## 画面と運転

1. リポジトリのルートで `node node_modules/.bin/vite --host 127.0.0.1 --port 5710 --strictPort` を起動する。
2. 別のシェルで以下を実行する。メモリ負荷が高いので直列の例とした。手動の場合も通常のタイトルから本線または空港線を選び、[一覧](README.md)の方向、普通、始発・終着駅、昼晴または夜雨を設定して開始する。
3. 連写の番号は 0 始まり。画像名の先頭3桁は plan の行番号で、way は駅間中間、in は停車点手前約94m、bridge は橋梁入口付近。extra は18、34、68、83%付近。位置は目標を通過して描画を準備した後の値を使う。

```bash
set -e
out=$(mktemp -d)
mkdir -p node_modules/.cache
for i in 0 1 2 3 4 5
do
  python tools/through-qa/run.py 5710 "$i" "$out" > "$out/$i.log"
done
```

[run.py](../../tools/through-qa/run.py) は保存済み選択と環境を初期化し、通常の / を開く。路線カードを押し、区間の両端をメニューで変更して運転開始を押す。選択結果と運転台モードを検証する。直接のシーン表示や車両位置の書換えは行わない。出発時の HUD はページ全体、それ以降は WebGL キャンバスを記録する。スマホ幅はタッチ有効の Chromium で DPR 1。実機の操作性や端末温度は測っていない。

[drive.js](../../tools/through-qa/drive.js) はゲームの QA 運転フックを使い、停車・発車を含めシミュレーションを終点まで進める。撮影点間は __advance を 1/30 秒刻みで呼び、frame 通知を昼は30回に1回、夜雨は撮影前まで省略する。撮影前は昼1回、夜雨4回の更新でカメラと雨の遮蔽を合わせる。連写中は毎回通常の描画ループを実行し、時刻、位置、速度、ドア、カメラ、描画統計、前方軌道、画像を保存する。全区間の等速録画ではない。実時間の間隔は GPU 同期で長くなる。進行量の評価にはゲーム内の t と s を使う。連写は短時間の欠落・明滅の検査で、すべての LOD 境界を通過する瞬間を網羅しない。

[report.py](../../tools/through-qa/report.py) は到着イベント順、ペナルティ、画像サイズ、コンテキスト消失、連写の時刻と位置の増加を検証する。trace.json.gz 内の各方向に plan、frames、geometry、finish を格納した。stats は最小、中央値、昇順の添字 floor(0.95N)、最大の順。calls と tri は描画直後の renderer.info.render。複数パスの総和を保証しない。submit と readback はループ開始から描画要求終了と JPEG 取得完了までの実時間 ms。meanY と diffY は画面横20～80%、縦25～60%の JPEG 輝度平均と直前コマとの差の絶対値平均。表示領域に計器や窓枠も入るため視認性の保証値には使わない。

## 構造検査

```bash
for route in namba-izumisano izumisano-namba airport airport-up izumisano-wakayamako izumisano-wakayamako-up
do
  node tools/through-qa/sweep.mjs "$route" >> "$out/sweep.jsonl"
done
node_modules/.bin/esbuild tools/through-qa/third.ts --bundle --platform=node --format=esm \
  --external:three --loader:.css=empty --outfile=node_modules/.cache/through-third.mjs
node node_modules/.cache/through-third.mjs > "$out/third.json"
python tools/through-qa/road.py /path/to/ac8c52c "$out/roads.json"
python tools/through-qa/report.py "$out" "$out/report"
```

- [audit.js](../../tools/through-qa/audit.js) で読込後のシーンから普通列車の経路を0.65m間隔で照合。左右のレール中心線は横±0.535m、高さ0.38mから距離9cm以内。枕木は高さ0.27mから上下8cm未満、前後40cm未満で両端に余裕があるものを調べる。保存フレームでは5～65m先について親要素の visible も検査する。描画ピクセル単位の遮蔽は画像を併用する。特殊な待避線は [third.ts](../../tools/through-qa/third.ts) で別検査。
- ホームは platformStation の付いた床のローカル上面を検査。共通ベンチのフレーム下端と同一グループ内の支持床を照合し、脚を含む半幅16cm・半長84cmの範囲が床に収まることを調べる。設備全種類の固定状態を保証する検査ではない。
- [sweep.mjs](../../tools/through-qa/sweep.mjs) は既存の建築限界検査のシーンに北部・泉州・南部・座席の GLB 形状を追加し、[sweep.ts](../../tools/through-qa/sweep.ts) で普通の経路を1m刻みで検査。中心から左右1.34m、軌道基準高から1.02～3.95m、前後0.55mの箱に対しメッシュの三角形との交差を判定する。地面、背景、水面、架線、車止め、BatchedMesh、動く列車、一部の専用モデルや外部素材は対象外。車体内部への侵入に絞った補助検査で、建築限界全体や構造物全ペアの判定とは異なる。
- [road.py](../../tools/through-qa/road.py) は verify-road-scene.ts の出力上限だけを外し、既存の路面未検出点と障害物の座標から最寄りの線路位置を4m刻みで求める。両端駅ホームを含む範囲内で集計する。紀ノ川側の全ルート数には担当外も含まれる。全結果の前版一致を照合し、掲載した障害物の位置は point 内の座標を使って集計した。
