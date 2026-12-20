# 車両の方向幕・LEDの資料と採用範囲

実車写真は観察のみ。写真、BVEや市販の画像／モデルはビルドと検収画像に入れない。表示器は既存の車体メッシュ上で輪郭を切り、斜めから見たときも空中や外板へ抜け出さない構造。担当者から新しい1505黒面の開口を受領した合成候補は、開口のゲーム内の座標で合わせている。写真の画素比は実車の実寸ではない。テクスチャで指定する急行 `#E8350F`、特急 `#E0121D`、準急 `#0069EA` はユーザー指定sRGB。撮影・画面全体の色を規定する値ではない。種別と行先、編成、時刻表、停止位置は既存のまま。

## 実車と突き合わせた表示

| 種別・車種 | 撮影素材（リンクのみ） | 反映内容と限界 |
| --- | --- | --- |
| 1000系1505・1509、1000系更新車 | ユーザー提供の1505の実写（撮影時期不明、低いほぼ正面、特急／和歌山市）。[1509・急行 和歌山市 2022年（斜め前）](https://kh2931.hatenablog.com/entry/2022/09/09/120000)、[1000系更新車の実写 全4言語・なんば／関西空港 2017〜2025年](https://yohei223-1000.hatenablog.jp/entry/20180927/p1)、[南海電鉄・1006の正面](https://www.nankai.co.jp/traffic/museum/muse/ji0003.html) | 1505の赤い発光部は399px画像でざっと35×18px。暗い窓の奥に日英2行を入れ、横長に潰さない。特急は写真照合用で、現行ゲームへ特急運用を新設しない。空港急行は暗地に小さい「空港」・大きい「急行」・橙の英字帯。関空行にだけ飛行機。ゲームは読める日英フレームを選択。実物にある漢字・ひらがな／中国語／韓国語全ローテーションまでは未再現。 |
| 9000系9501以降更新車 | [9501・斜め前・空港急行 関西空港 2025年](https://ameblo.jp/express22/entry-12950078184.html)、[実車のLEDアップ・側面、2022年 新今宮／天下茶屋](https://yohei223-1000.hatenablog.jp/entry/2019/05/19/000000)、[9501編成の側面](https://railfile.jp/nankai/formation/2024/07/9501f.html) | 前面は貫通扉の上の一体型。小さな橙帯の英字は Airport / Exp. の2行。関空行の右下に飛行機と KANSAI- / AIRPORT。前面の左右比は近い実車写真・側面の近接写真を併用した推定。 |
| 2000系2039・2024 | [2039の実車前頭／屋上](https://note.com/coupy1xb/n/n1e389722dd74)、[2039 2025年1月24日・編成山側](https://railfile.jp/nankai/formation/2025/01/2189f.html)、[南海電鉄・2024の快急 なんば、正面](https://www.nankai.co.jp/traffic/museum/muse/ji0003.html)、[区急・白文字緑地と英字](https://kokugo-railway-news.blog.jp/archives/19185766.html) | LEDドットではなく幕式の独立二面。実運用で出ない優等をモデル検査に与えても、運用は増えない。 |
| 8000系8007〜8013のゲーム代表 | [8005・8008・8011、2023年11月、空港急行の斜め前](https://db251db252.livedoor.blog/archives/23261479.html)、[側面表示 8000/8300の別画像](https://ameblo.jp/nakarapi/entry-11866986315.html)、[8000前面・サザン、2011年](https://ameblo.jp/5980041/entry-11005415750.html) | 8000の空急は前面（8011の写真）は橙の英字帯付き日英併記、側面は日本語の灰色と英語の橙の別コマ。前面のうち特急サザン種別は日英の別コマを使う。全言語・全行先での明滅周期は現物を測っていない。ゲームの切替3.5秒は見やすさ重視の近似。 |
| 7100／7169 | [南海電鉄の復元塗装](https://www.nankai.co.jp/news/240718.html)、[7169＋7159、2025年・側面](https://railfile.jp/nankai/formation/2025/02/7169f_7159f.html)、[7100系の実車前面](https://ktr.euphonydigital.com/vehicles/nankai/nk7100/nk7100.html) | 実物の幕式の台座を使用し、写真と作者再現を突き合わせて空港急行の文字・下部橙帯・関空行の小さな飛行機を描き分け。復元帯を着色し直しただけではない。 |
| 6300系6301・6351 | [南海電鉄・6300系](https://www.nankai.co.jp/traffic/museum/muse/ji0003.html)、[6351の実車側面](https://toyokeizai.net/articles/photo/915720?pn=48) と [6300系の幕の作者再現](https://nankai-web-lab.blogspot.com/p/train-rolling.html) | 7100と窓の輪郭を合わせ、波板と灯具は6300固有。区急の緑地と英語。表示枠の幕構造をLED用に置換しない。 |
| 2300系2352 | [製造元・総合車両製作所の側面](https://www.j-trec.co.jp/media/2025/08/nankai-2300-02.jpg)、[前面・運転台・行先の実写](https://ameblo.jp/hakodateline-711/entry-12124346324.html) | 分割の幕式。左右の窓と形を専用化。営業しない優等を追加していない。 |
| 10000系10909 | [南海電鉄・実車正面](https://www.nankai.co.jp/sites/default/files/2022-06/vehicle3_10000.jpg)、[座席指定車の側面幕の実写 相違例](https://yokohamawestern1125.blog.jp/archives/32009926.html) | 中央の横並び幕。左のサザンと右の行先。側面の車号と行先の別表示は既存用途を維持。 |
| 12000系12101・12102 | [12101・難波6番線 サザン 和歌山市 2011年、正面日英の連続写真](https://ameblo.jp/5980041/entry-11005415750.html)、[12101の側面](https://railfile.jp/nankai/car/2011/07/12101.html) | 左1箱は2段。上段の赤地に「特急サザン」、黒地の下段に行先。日英を分けて描く。側面は実車機器に合わせLEDで、連結した自由席車の車種は従来どおり。 |
| 30000系30001 | [実車の側面](https://railfile.jp/nankai/car/1983/05/30001.html)、[南海電鉄・こうや正面](https://www.nankai.co.jp/traffic/museum/muse/ji0003.html) | 固有のこうや・りんかんの装置を維持。資料サイトの「特急（推測）」は採用しない。 |
| 8300・50000（既承認で凍結） | [南海電鉄・8300系と50000系](https://www.nankai.co.jp/traffic/museum/muse/ji0003.html)、[8310・側面](https://railfile.jp/nankai/formation/2024/07/8310f.html)、[50506編成・側面](https://railfile.jp/nankai/formation/2024/07/50506f.html) | 既承認の造形・車内・表示の実装を維持。固定カメラで旧候補とPNG一致。 |

## 同梱したCC0の図柄

[なんかいウェブ研究所のライセンス表示](https://nankai-web-lab.blogspot.com/p/train-led.html) に従い、発光・幕の写真ではなく、作者自身が再現した必要な表示面の図柄だけを格納。Canvas生成に必要な透明度を2bitのパレットに圧縮し、ユーザー指定の背景色を該当面にのみ置換。実行時にサイトへの通信はない。下は置換前の、ページ内の原PNGのSHA-256。幕ページは参照のみ。同梱なし。

| 車種 | 表示とフレーム | 原PNG SHA-256 | 実装 |
| --- | --- | --- | --- |
| [1000系](https://nankai-web-lab.blogspot.com/p/nankai-1000-led.html) | 急行 (all) | `3fd9dc6e4943e9a20f8a1f5a2ba57ed103c30e076322f193b14e560214a9a62c` | 背景を `#E8350F` へ |
| [1000系](https://nankai-web-lab.blogspot.com/p/nankai-1000-led.html) | 準急 (all) | `4b5197942a41cd166ee670f3587a15a7684a47584eeae6e0c38c04b834ed84c8` | 背景を `#0069EA` へ |
| [1000系](https://nankai-web-lab.blogspot.com/p/nankai-1000-led.html) | 空港急行 (all) | `e5ce64bc362521ad8775755ef47e43494295948a446972456e54ebf1fa567450` | 原パレットを維持 |
| [1000系](https://nankai-web-lab.blogspot.com/p/nankai-1000-led.html) | 関西空港 (1000 系) (en) | `58dd3a6553188a47b0132db1e172a702955750f797416073125a1d06dc5455b3` | 原パレットを維持 |
| [1000系](https://nankai-web-lab.blogspot.com/p/nankai-1000-led.html) | なんば (1000 系) (en) | `ed61be80f9524de4a2a7bb0f67a663a958ba56216e3c836edf478dbc6bb36318` | 原パレットを維持 |
| [8000系](https://nankai-web-lab.blogspot.com/p/nankai-8000-led.html) | 空港急行 (ja) | `7fdf29cdd419e740555ae1906609e2d1a21bc903e2a32adba24d14b8610e7498` | 原パレットを維持 |
| [8000系](https://nankai-web-lab.blogspot.com/p/nankai-8000-led.html) | 空港急行 (en) | `4825932d1b7fbc80bee7dea4b18247c6e484bee584475341b4d02408953d60ec` | 原パレットを維持 |
| [8000系](https://nankai-web-lab.blogspot.com/p/nankai-8000-led.html) | 特急サザン (ja) | `3ec10629625f6dba84dd1c471769f8ca91a11afe7e40bd9425b3781a2f866826` | 背景を `#E0121D` へ |
| [8000系](https://nankai-web-lab.blogspot.com/p/nankai-8000-led.html) | 特急サザン (en) | `e041f772516f49eea3caf09b84d769d0856019292852507bcc65b144fe798eb2` | 背景を `#E0121D` へ |
| [8000系](https://nankai-web-lab.blogspot.com/p/nankai-8000-led.html) | 急行 (ja) | `a23095678289e45ad48e4aeddf11919caa36eec9048b76696c9ca3a9b134260f` | 背景を `#E8350F` へ |
| [8000系](https://nankai-web-lab.blogspot.com/p/nankai-8000-led.html) | 準急 (ja) | `b18c14068e7953ad2fff8c51b520931a5bc638e0f236a353039d240d89d8a97b` | 背景を `#0069EA` へ |
| [8000系](https://nankai-web-lab.blogspot.com/p/nankai-8000-led.html) | 関西空港 (ja) | `db3d1b04e0de217cfc806a0b19faf2562bdef55a550fca93b4977fe22fe8ce7b` | 原パレットを維持 |
| [8000系](https://nankai-web-lab.blogspot.com/p/nankai-8000-led.html) | 関西空港 (en) | `975ea0b8c27a70418c3b675d3b7c59017b81f077a5b2cc6e8fa5f6676ccb9430` | 原パレットを維持 |
