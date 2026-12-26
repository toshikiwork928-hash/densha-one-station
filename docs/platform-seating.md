# 共通ホームの成形ベンチ

[コトブキ「駅とともに歩んだコトブキのベンチ」](https://townscape.kotobuki.co.jp/sp/station.html) の初期の設置写真を参照。座と背の連続曲面、縁の立上り、背中合わせの支持梁と柱脚、床の取付金具を観察した。南海各駅の製品・年代・寸法は特定できていない。写真の転載はない。4席、54cm間隔、座面中央約44cm、背上端約90cm、脚心間152cmは既存設置範囲に合わせた推定。既存の青・橙・ベージュと向きはホームごとに引き継ぐ。

## 浜寺の工程

Blender 4.3.2 で tools/hamadera/hamadera.blend の Harbour_Atlas と Shell/Detail 構成を確認。既存の build.py の幾何関数、塗装鋼材と無地のセル、UV、法線、BVH による頂点 AO、GLB 出力を使う。座席専用分岐では未使用セルを空白にしてアトラスを半解像度にする。引数なしの浜寺の生成物は変更しない。

```sh
blender --background --factory-startup -t 1 --python-exit-code 1 --python tools/hamadera/build.py -- --seating
python3 tools/hamadera/verify.py --seating
npm run verify:seating
```

- tools/hamadera/seating.py の断面を変更し、元の platform-bench.blend と src/world/field/platform-bench{,-lite}.glb.gz を同時に再生成する。軽量版は同じ AO とシェルを保ち、ボルト等の近接金具と法線画像を省く。
- Three.js は浜寺と同じ読込関数と品質指定を使用する。座面は粗さ0.37、金属度0.025、支持部は0.55と0.47。既存の駅色は座面だけに掛ける。通常版は近接金具112m、本体185mを床ごとの包含球から判定し、接地影は85m。動的影は軽量時無効。
- 通常の相対式・島式ホームとなんば専用ホームが対象。山間の木製待合や駅外のベンチは別形状のため対象外。床の傾きに追従させ、各床に収まらない候補、柱や階段等と重なる候補は出さない。読込に失敗したときは従来形状。乗客や時刻表の処理は変更しない。
- verify:seating は配信 GLB をロードして各経路の駅・架線柱・なんば専用ホームを生成する。各フレームの脚底、障害物と席の外形、歩行検査に渡る占有範囲、両品質の数と金具の有無を検査。Node では画像デコードを代用し、実ゲームで別途確認する。駅設備バッチと床に属する構造物および架線柱が対象。道路・橋・地形の相互貫通は各地域固有の検査が別途必要。これだけで駅間全体の完成としない。
