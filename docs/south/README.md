# 南部・空港線の制作台帳

基点 fae752a。2021年度 [地理院空中写真](https://maps.gsi.go.jp/#16/34.3994265/135.2998353/&base=std&ls=std%7Cnendophoto2021&disp=11) の平面と既存の © OpenStreetMap contributors の配置を照合。各行の番号は https://cyberjapandata.gsi.go.jp/xyz/nendophoto2021/16/ の X/Y.png（主に着駅付近）。駅名・地物の順序と既存の線形を優先。写真の画素は収録しない。高さ、色、細部寸法は推定。制作済と画面検収を分ける。

|駅間|参照タイル|観察と実装・未確認|
|---|---|---|
|泉佐野〜羽倉崎|57401/26089, 57398/26091|駅南の高架と住宅地。既設JR交差を下り1190mのまま、鋼桁両面の補剛材、フランジ、下面の縦横桁をモデル化。[羽倉崎の2022年駅写真](https://ameblo.jp/sdm48hikari/entry-12777660136.html)の淡い鉄骨、波板の下面を配色の参考に、既存幅の上屋を切妻・方杖化。駅舎正面の切妻とホーム上屋の断面は別で、後者は推定。|

Blender 4.3.2 で `blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/south/build.py`。web.blend の実寸直方体の中心・寸法・色・細部フラグを south-web.json に出力。Three.js の既存バッチへ結合し、低画質・モバイルは鋲を省く。追加の外部モデル取得なし。
