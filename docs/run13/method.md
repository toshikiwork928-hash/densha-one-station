# 公開南部13駅間の走行検査を再現する

ゲーム本体は [1753dc0](https://github.com/toshikiwork928-hash/densha-one-station/commit/1753dc038913e39ec03184e1f6ea21482d62b048)。[前回の検査](https://github.com/toshikiwork928-hash/densha-one-station/tree/03dea7f7d8c239a81a2bdb9dbc163796c7fe396c/docs/through-30) のうち通常タイトル、運転台、制御フック、軌道・設備検査を再利用。対象は通しの「泉佐野〜和歌山市・和歌山港」から選択する。普通は泉佐野～紀ノ川、港線はサザンの和歌山市～和歌山港。前回検査した紀ノ川～和歌山市の走行を除外した。

## 実行手順

本QAブランチのルートで実行する。依存パッケージに加え、Linux の /usr/bin/chromium、Python の Playwright と Pillow、Noto Sans CJK を使用。別シェルで `node node_modules/.bin/vite --port 5713 --strictPort` を起動する。再実行先は一時ディレクトリに分ける。

```bash
set -e
out=$(mktemp -d)
mkdir -p "$out/report" node_modules/.cache
node_modules/.bin/esbuild tools/run13/times.ts --bundle --platform=node --format=esm --outfile=node_modules/.cache/s13.mjs
node node_modules/.cache/s13.mjs > "$out/report/times.jsonl"
for i in 0 1 2 3
do
  python tools/run13/run.py 5713 "$i" "$out" > "$out/$i.log"
  node tools/run13/sweep.mjs "$i" >> "$out/report/sweep.jsonl"
done
git show 03dea7f7d8c239a81a2bdb9dbc163796c7fe396c:docs/through-30/roads.json.gz > "$out/previous.gz"
python tools/run13/road.py "$out/previous.gz" "$out/report/roads.json.gz" > "$out/report/road-diff.txt"
python tools/run13/report.py "$out" "$out/report"
```

前回の検査記録がローカルにない場合は同じリポジトリの qa/senshu-through-30 ブランチを fetch する。

## 何を記録したか

- [run.py](../../tools/run13/run.py) と [capture.py](../../tools/run13/capture.py) が選択と環境の保存値を初期化し、開発版の通常の / を開く。本線カード、区間の両端、運転開始の順に画面要素を操作する。選択後の駅・列車種別・時間帯と運転台モードを照合。撮影専用URLを使わず、出発時は画面全体、走行中はキャンバスを記録する。
- [drive.js](../../tools/run13/drive.js) が既存の QA 自動運転を使用。車両位置を直接変更せず、停車と発車を含めて終点まで進める。標本点の間は1/30秒刻み。frame 通知は晴天で30回に1回、雨は撮影地点まで省略。撮影前に晴天1回、雨4回の更新でカメラと雨の遮蔽を準備する。連写では通常のゲームループを1コマずつ呼び、時刻・位置・速度・前方の表示状態を記録する。全行程を実時間で録画したものではない。
- [times.ts](../../tools/run13/times.ts) はゲーム内の時刻表と区間選択を使用。times.jsonl の stops は駅名、停止位置、定刻到着と定刻出発の秒数。stops.tsv の時刻は路線の clock からの秒数。差は実測から定刻を引く。誤差の負値は停止位置の手前。終点は到着時に採点へ進む仕様。中間駅では開扉、戸閉め予告、閉扉開始、閉扉完了、発車を照合する。
- [audit.js](../../tools/run13/audit.js) が走行経路を0.65m刻みで検査。左右のレールは横±0.535m、高さ0.38mから9cm未満、枕木は高さ0.27mから上下8cm未満、前後40cm未満で両端に余裕があるものを検出。撮影時は5～65m先で親の表示フラグも調べる。ホームは platformStation 付きの床のローカル上面、共通ベンチはフレーム下端と支持床の高低差、半幅16cm、半長84cmの範囲を照合。全設備の接合部や車種別の敷居段差は網羅しない。
- [sweep.mjs](../../tools/run13/sweep.mjs) は既存の建築限界検査に南部、孝子、外構、座席などの GLB を取り込み、指定した種別と時刻帯の経路を使う。[sweep.ts](../../tools/run13/sweep.ts) が1m刻みで左右1.34m、軌道基準高から1.02～3.95m、前後0.55mの箱とメッシュの三角形を照合。地面、背景、水面、架線、車止め、BatchedMesh、動く列車、別途生成する一部の専用モデルは対象外。車体内への侵入に絞った補助検査で、構造物全ペアの交差や法定建築限界全体を保証しない。
- [road.py](../../tools/run13/road.py) は verify-road-scene.ts の検出座標を全件取得し、最寄りの線路位置を4m間隔で求めて前版と照合。inside は前回の紀ノ川～和歌山市のホームを含む範囲。今回の未検出点の集計からは除外した。
- [report.py](../../tools/run13/report.py) は到着順、閉扉後の発車、ペナルティ、連写の時刻・位置の増加、描画寸法とコンテキストを検証。trace.json.gz の plan に位置・記号・枚数、frames に画面ごとの値、geometry に駅別の照合、finish に全イベントがある。stats は最小、中央値、昇順の添字 floor(0.95N)、最大。calls と tri は描画直後の renderer.info.render で複数パス合計は保証しない。submit と readback は描画要求と JPEG 取得までの経過 ms。meanY と diffY は画面横20～80%、縦25～60%の輝度平均と前コマとの差の絶対値平均。計器や窓枠も含む。
