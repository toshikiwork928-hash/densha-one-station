# 全線の独立樹木と空港島の草地

[実ゲーム画像と回帰・負荷](results.md)　[駅間別の検査結果](coverage.md)

初回の比較元は `68ea5d2`。庭木と外構の差分は後述の `f215cb9` が基準。車両・線形・ダイヤ・駅名標・トンネル・島の構造は対象外。駅間別の資料は[既存の実施表](../scenery-coverage.md)に従う。

## どこに何を描くか

- [地理院地図の2021年度空中写真](https://cyberjapandata.gsi.go.jp/xyz/nendophoto2021/16/57391/26082.png) と周囲のタイル（ズーム16、列57388〜57393、行26082〜26083）を参照。関西空港から連絡橋へ向かう区間に、連続する舗装、造成地、道路脇の帯状の緑がある。島じゅうに丸い低木を等密度で置く根拠はない。写真は配置の照合専用。2021年度の舗装境界と現在の一致や個別の植栽の有無は保証しない。
- ゲーム内の境界は同梱の OpenStreetMap データ（© OpenStreetMap contributors、ODbL 1.0）に従う。空港線は `src/data/osm/airport.json`（2026-11-22 取得）。建物を除外する指定を山林と解釈していたため、空港線ではこの補完木を無効化。島と橋には独立木の追加を止める。既存の草地ポリゴンだけに地表の細粒と色むらを入れ、既存の道路桁・脚位置から接触陰影を与える。施工年や草丈は推定しない。草は地表材質で、密集した立体草ではない。
- 浜寺公園では `sakai-izumiotsu.json`（2026-11-07 取得）の大きな公園・森林域に松と広葉樹を混ぜる。個々の樹種と色調は演出。市街の住宅・河岸・駅前は従来の敷地と高さの指定を使う。専用の桜、今回の4部品以外で建物や屋上と一体の植栽、遠景一体の樹林は従来の個別資産を保持する。

## 素材と負荷

[高野線の生成手順](../koya/README.md) を共用。`tools/hamadera/grove.py` から作った `tools/koya/koya.blend`、`build.py` と `leaves.py` が原本。既存の GLB とマスクを再利用し、複製なし。高野線以外の追加転送量の上限目安は通常 248,685 バイト、軽量 129,012 バイト（GLB gzip 1個と WebP 2個のファイルサイズ合計、キャッシュなし）。駅舎や谷の追加キットは植生のために読み込まない。読込失敗時は既存の代替表示を使用。

街路や庭の独立樹木を、親グループ・樹種・156m 区画別にまとめる。従来の根元と樹冠の許容範囲を使い、親座標を世界座標に戻し、舗装の登録後に再検査。幹と葉の組から同じ根元の交差面へ排他的に切り替える。区画の外接球までの距離で通常 122m、軽量 66m、遠景の上限は 635m と 425m。低木は 140m、戻り側の余裕は 14m。葉は高野線と同じ透過しきい値 0.34、深度書込みあり。軽量では葉の面数を減らす。高野線の専用山林は以前と同じ距離設定。空港島の地表には 512角の接触マスクを追加する。

## 再現

リポジトリ直下から次を実行する。配置検査はゲームの地図・道路予約・高野線 GLB を読む。描画しないため Canvas、画像復号と外部背景モデルはスタブまたは既存の代替寸法。無関係の街区メッシュの出力は省略する。

```sh
bash tools/vegetation/lod.sh
bash tools/vegetation/audit.sh pc >docs/vegetation/pc.jsonl
bash tools/vegetation/audit.sh low >docs/vegetation/low.jsonl
python3 tools/vegetation/report.py
python3 tools/koya/verify.py
```

[駅間別集計](coverage.md)は全登録コースの静的配置。軌道は根元を最近点へ投影し、残差 0.8m 未満、高低差 4m 未満で軌道外側から 1.9m 以内を検出。舗装は新しい共通樹木の樹冠と既存高野線専用樹林の根元で検出。空港島・連絡橋は独立木の根元を検査。道路生成前に羽倉崎側で選ばれた植栽も、最終の舗装判定で取り除く。全建築物の三角形同士の衝突検査や全駅間の動画確認は含まない。

Vite で基点と候補をそれぞれ起動し、次のポート・タグを対応するものに変えて両方で実行する。Chromium の場所は CHROMIUM、ゲーム自身の静的資産キャッシュは QA_CACHE、出力先は QA_OUT で変更できる。

```sh
node tools/vegetation/views.cjs 4865 phone kit normal
node tools/vegetation/views.cjs 4865 phone kit night
node tools/vegetation/views.cjs 4865 pc kit normal
node tools/vegetation/views.cjs 4865 pc kit park
```

通常入口は保存済みの選択から開始ボタンを押し、戸閉後に P3 と俯瞰追従を選ぶ。実時間のずれを避けるため、途中の描画を省き固定刻みで走行する。撮影時だけ残距離・速度・時刻を指示画像に合わせる。夜雨は同じ時計で環境を切り替えた比較。浜寺の木立は開発用の点検視点で、通常運転の画角とは異なる。検査環境のソフトウェア描画に限り読込タイムアウトを延長。

48駅間の[近景比較](results.md#全48駅間の近景再点検)では実行時コードの基点が `68ea5d2`、植生候補が `82cd7a5`。検査用スクリプトは比較を保存した版から使う。先に泉佐野の短区間、最後になんば発泉佐野行を撮る。コース順を変えると短区間の視点原票が未作成になる。両方の Vite に同じブラウザーとゲーム用キャッシュを使う。

```sh
for route in izumisano izumisano-misaki shiokaze namba kishiwada airport misaki-wakayamako mountain sakuragaoka namba-izumisano
do
  node tools/vegetation/survey.cjs 4865 kit "$route" && node tools/vegetation/survey.cjs 4866 base "$route" || exit 1
done
python3 tools/vegetation/sheets.py
```

## 空港構造との統合時の注意

基点 `68ea5d2`、植生 `82cd7a5`、空港構造 `scenery/kix-approach` の `99992b4` で `git merge-tree --write-tree` を使って照合した。作業ブランチの `1ef6be1` に `99992b4` を取り込んだ。次回の統合でも以下の両方の指定が残っているか照合する。

|対象|残す処理と確認点|
|---|---|
|`src/world/osm-town.ts`|同じ行の競合。空港側の `kixCenter` と `onCut` による立体交差の二重描画防止、`islandLot` の駐車場指定を残す。草地は先に `type==='grass'?'mapped-grass'` を選び、次に `(islandLot\|\|midLot\|\|senshuParcel(q)) && type==='lot'` で `minato-lot` を選ぶ。植生側の `meadow` 判定を保ち、島の草地に空港側の明度係数 0.78 を重ねない。浜寺の松と空港線の補完木除外も残す。|
|`src/world/terrain.ts`|自動結合可能。空港側の駅中心から 948m 以内の盛土除外と、植生側の `fieldSkin` 後の `islandSoil` をともに残す。地形の切り口と桁下の影を上下線で点検する。|
|`src/world/field/rinku-ground.ts`|この時点の空港側に変更なし。りんくう用と島用のマスクは座標原点・倍率が異なる。道路桁・脚位置の入力を各マスクへ一度ずつ渡す。|
|`src/world/town-jp.ts`|空港側の `route.airportBridge` による駐車場の UV と、植生側の `mapped-grass` の世界座標、樹冠の許容幅を共存させる。|
|`src/world/field/south.ts`|空港側の GLB と坑口部材の傾斜を保持。共通化は独立した Tree・Spire・Bush に限定し、坑口や柱を振り分けない。|
|`docs/engineering`|機能仕様・設計・回帰表の末尾が競合する。空港構造と植生の F09 記録を両方残す。|

統合後は空港駅の掘割〜連絡橋の上下両方、残り5624mの俯瞰で、駐車場と草地の境界、桁影、道路の重なり、孤立した木の再発を確認する。[今回の差分検証と限界](results.md#空港構造との統合検査)を参照。

## 庭木と外構の差分検査

比較元は空港構造を統合した `f215cb9`。[修正後の画像と判断記録](results.md#庭木の配分と外構) を参照。比較に用いる座標はゲームの既存配置から採取した値で、樹木の現地測量ではない。

- `src/data/garden-plots.json` は `f215cb9` の短区間で庭木として選ばれた58組、204本の候補。元コースごとに「組の中心距離、各木の距離・横位置・樹高の繰返し」をm単位で記録する。旧乱数の再抽選を避ける。鶴原〜泉佐野で軒や排水帯に掛かる候補は10コースを重ねて空く場所を探し、22本を0.5m刻み、半径3.6m以内で調整した。元の比較対象の根は移していない。
- 短区間の駅中心と列車の方向を使って位置を変換する。同じ敷地でも別コースの住宅補完、道路、線路、駅、排水溝・縁石、水辺を優先する。元の道と建物を無理に動かさない。宅地の一律8m格子を近くの庭木には使わず、建物角度と軒の余裕0.75mを加味する。植栽を決めてから、最後に道路への枝先の干渉も確認する。
- 森林や公園など地図の樹木・庭木・街路樹で共有する枠は150本/km、最大2,400本。枠が埋まっていたら、庭木とりんくう本土側の近景に必要な数を、線路から離れた密な樹林から振り分ける。160m区画の本数・離隔で優先順位を決める。高野の専用樹林、山地補完、駅や花壇の独立した部材はこの枠の外。外構から分離した生け垣の株数を2,400本と直接比較しない。
- 泉州の Garden・Border、南部の Yard・Hedge は Blender 側で土台・壁・排水溝・門を残し、元の植栽部分を除いて再ベイクした。親の行列を使って `plantBeds` から共通の枝葉に渡す。自動生成住宅の近い生け垣は300mに12面まで、1面につき最大14株。従来の進入路と刈り込みの下部を維持。南部で高木の両脇に置いていた単独の散布低木は廃止した。

### 外構の再生成と座標照合

同梱の Blender 生成処理が .blend と .glb を元ディレクトリに、通常・軽量の .glb.gz をゲーム側に出力する。検証だけの場合は `python3 tools/vegetation/check_edges.py` から始める。基準コミットがローカルに必要。

```sh
blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/senshu/build.py
blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/south/edges.py
python3 tools/vegetation/check_edges.py
python3 tools/senshu/verify.py
bash tools/vegetation/lod.sh
node_modules/.bin/esbuild scripts/verify-house-parcels.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=node_modules/.cache/check-plot-housing.mjs
node node_modules/.cache/check-plot-housing.mjs
```

続けて上の配置検査と `report.py` を実行する。比較対象は `plotsAtIharanosato` の2区間。各コースで `planned` は各種除外の後に採用した本数、`drawn` は実際の幹の描画行列と水平距離1cm未満で一致した庭木の元座標。軽量と標準を突き合わせ、短区間と長距離の両方で基準木が残ることを検査する。実際の画面で見えるかは次の撮影で別に調べる。

`report.py` は短区間から減った全候補を、ゲーム内での干渉を記録した [除外台帳](plots-allocation.jsonl) と照合する。台帳の `house` はゲームの補完住宅と軒、`bed` は植え込み・排水帯。地図や外構を変える場合は、`osm-town.ts` の庭木候補で最小樹冠の占有と植え込みの位置を再確認して台帳を更新する。上限調整は `before − excess + plots + street` と実際の上限を照合する。`before` は間引く前の地図上の候補で、描画数とは異なる。以前の台帳で `street` がないものは0本。

### 庭木の撮影

基準を4868、候補を4865で起動した例。検査スクリプトだけは候補版を使用。短区間の原票 `near.jsonl` から両方の同じ地点へカメラを変換し、アングル・画角・日時・品質を揃える。撮影は Chromium の WebGL。端末の寸法は CSS px で指定する。

```sh
for tag in base fixed; do
  port=4868
  if test "$tag" = fixed; then port=4865; fi
  QA_LINKS=phone QA_OUT=out/gardens/phone node tools/vegetation/survey.cjs "$port" "$tag" izumisano namba-izumisano airport-namba izumisano-up izumisano-namba airport-namba-up izumisano-misaki
  QA_LINKS=pc QA_OUT=out/gardens/pc node tools/vegetation/survey.cjs "$port" "$tag" izumisano namba-izumisano airport-namba-up izumisano-misaki
  QA_LINKS=front QA_OUT=out/gardens/front node tools/vegetation/survey.cjs "$port" "$tag" izumisano-misaki
  QA_OUT=out/gardens node tools/vegetation/views.cjs "$port" phone "$tag" plots
  QA_OUT=out/gardens node tools/vegetation/views.cjs "$port" pc "$tag" plots
done
python3 tools/vegetation/plots.py out/gardens
```

`views.cjs` の `plots` は通常の本線メニューから鶴原と泉佐野を選び、内蔵の運転検証処理で進める。検査時だけブラウザーの時計を50ms刻みにし、通常の描画ループで追従カメラとLODを毎回更新する。途中のGPU描画を省き、発車時の位置からスマホ幅は510・540・1,470・1,500m、横に広いPCは606・628・1,550・1,568mを過ぎたときに俯瞰とHUDを記録する。前後の比較はそれぞれの端末幅の中で行う。駅や速度を撮影位置へ直接書き換えない。連続描画のFPS試験とは区別する。

負荷の比較だけを単独で行う場合は、同じ `survey.cjs` に `QA_FRAMES=20 QA_LINKS=phone QA_OUT=out/gardens/bench` を指定する。対象は `namba-izumisano`、`izumisano`、`airport-namba-up`、`izumisano-misaki`。1経路ずつ基準・候補を続けて測り、2経路目と4経路目は順を逆にする。最後に `python3 tools/vegetation/plots.py out/gardens` で前後の位置・注視点・画角を照合し、比較原票を更新する。各視点は初期描画後に2回慣らし、20回の描画直後に1画素を同期読み出しする。HUDの描画やゲーム計算、画面更新間隔、実機の発熱を含めたFPSには換算しない。通常の撮影時に同時記録した3回分は動作確認用。

### りんくう本土側の追加検査

泉佐野の6両の基準停止位置から、りんくう本土側の公園の格子と幹線沿いの候補をそろえる。列車の編成に合わせて変わる発車位置は使わない。橋、空港島、駅施設の保留地には植えない。公園や街路樹のある経路で草地だけを数えて欠落を見逃さないよう、[台帳](mainland.jsonl) は共通座標の根元を記録する。静的検査は外部の景観モデルを代用するため、登録した4地点は実際のブラウザの描画行列でも照合する。座標はゲームの `airport` の線路方向と横方向、単位はm。道路・構造・地図の改訂時は旧地点が実際に安全か再確認する。

- `src/world/index.ts` と同じ順で空港設備を街並みより先に構築する。以前の簡易検査と入口の建物・道路の条件が変わるので、旧版の配置にも同じ条件を適用してから比較する。
- りんくう公園は地図の草地と専用の立体地面が重なる。公園上面の地上高と内海の輪郭を `rinkuLawn` から読み、上りでも同じ座標系に戻して判定する。植生以外の位置や寸法を変えない。道路高架とは別に、実際の歩行者デッキの傾き・手すり・柱も樹冠との干渉検査に含める。
- `report.py` は各コースの駅間で根元が0に戻ると停止する。この場合は短区間と同じ地点を確認し、土地利用が変わった場合は根拠とともに検査対象も見直す。合格させるためだけに木は追加しない。

比較元 `58e28ee` を4869、作業候補を4865で起動し、同じゲームの既存素材キャッシュを使用する。固定画角で撮る検査と、ゲームの通常メニューから始める空港島の検査を分ける。計測中はブラウザを1つだけ立ち上げてベンチマークと別の重い処理を同時に走らせない。

```sh
export QA_SHORE=1
for tag in base fixed; do
  port=4869
  if test "$tag" = fixed; then port=4865; fi
  QA_FRAMES=20 QA_LINKS=phone QA_OUT=out/shore/phone node tools/vegetation/survey.cjs "$port" "$tag" airport-namba-up
  QA_LINKS=pc QA_OUT=out/shore/pc node tools/vegetation/survey.cjs "$port" "$tag" airport-namba
done
QA_LINKS=phone QA_OUT=out/shore/phone node tools/vegetation/survey.cjs 4865 fixed airport-up airport-through-up
QA_LINKS=pc QA_OUT=out/shore/pc node tools/vegetation/survey.cjs 4865 fixed airport airport-through
python3 tools/vegetation/shore.py out/shore
unset QA_SHORE
QA_OUT=out/shore node tools/vegetation/views.cjs 4865 phone coast-final normal
```

`shore.py` は直通の旧版と候補でカメラの位置・注視点・画角を照合し、該当する実際の樹木の描画を確認する。短区間・岸和田始終着とは駅基準の同じ撮影点を比較する。公園の旧地点は格子内の抽選位置が変わるので、旧地点自体の木は必須にせず、線路側と園内から別途共通の木を確認する。生の時刻列を含む記録は [描画記録](mainland-views.json) を参照。
