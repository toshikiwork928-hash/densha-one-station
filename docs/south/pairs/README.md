# 旧版と地域版の運転台比較

各リンクは左が fae752a、右が ed400c8。昼晴れ800×450、昼晴れ320×568、夜雨393×852。全て低画質、強度0.6。上下は各コースの走行方向で対象位置の55m前。区間の代表点で、駅の外観すべてを写したものではない。

|駅間|方向|走行位置 m|昼800|昼320|夜雨393|
|---|---|---:|---|---|---|
|泉佐野〜羽倉崎|下り|1135|[800](izumisano-misaki-0-800.jpg)|[320](izumisano-misaki-0-320.jpg)|[393](izumisano-misaki-0-393.jpg)|
|泉佐野〜羽倉崎|上り|17235.0|[800](izumisano-misaki-up-0-800.jpg)|[320](izumisano-misaki-up-0-320.jpg)|[393](izumisano-misaki-up-0-393.jpg)|
|羽倉崎〜吉見ノ里|下り|2595|[800](izumisano-misaki-1-800.jpg)|[320](izumisano-misaki-1-320.jpg)|[393](izumisano-misaki-1-393.jpg)|
|羽倉崎〜吉見ノ里|上り|15775.0|[800](izumisano-misaki-up-1-800.jpg)|[320](izumisano-misaki-up-1-320.jpg)|[393](izumisano-misaki-up-1-393.jpg)|
|吉見ノ里〜岡田浦|下り|4241|[800](izumisano-misaki-2-800.jpg)|[320](izumisano-misaki-2-320.jpg)|[393](izumisano-misaki-2-393.jpg)|
|吉見ノ里〜岡田浦|上り|14129.0|[800](izumisano-misaki-up-2-800.jpg)|[320](izumisano-misaki-up-2-320.jpg)|[393](izumisano-misaki-up-2-393.jpg)|
|岡田浦〜樽井|下り|5595|[800](izumisano-misaki-3-800.jpg)|[320](izumisano-misaki-3-320.jpg)|[393](izumisano-misaki-3-393.jpg)|
|岡田浦〜樽井|上り|12775.0|[800](izumisano-misaki-up-3-800.jpg)|[320](izumisano-misaki-up-3-320.jpg)|[393](izumisano-misaki-up-3-393.jpg)|
|樽井〜尾崎|下り|8172|[800](izumisano-misaki-4-800.jpg)|[320](izumisano-misaki-4-320.jpg)|[393](izumisano-misaki-4-393.jpg)|
|樽井〜尾崎|上り|10198.0|[800](izumisano-misaki-up-4-800.jpg)|[320](izumisano-misaki-up-4-320.jpg)|[393](izumisano-misaki-up-4-393.jpg)|
|尾崎〜鳥取ノ荘|下り|9915|[800](izumisano-misaki-5-800.jpg)|[320](izumisano-misaki-5-320.jpg)|[393](izumisano-misaki-5-393.jpg)|
|尾崎〜鳥取ノ荘|上り|8455.0|[800](izumisano-misaki-up-5-800.jpg)|[320](izumisano-misaki-up-5-320.jpg)|[393](izumisano-misaki-up-5-393.jpg)|
|鳥取ノ荘〜箱作|下り|11795|[800](izumisano-misaki-6-800.jpg)|[320](izumisano-misaki-6-320.jpg)|[393](izumisano-misaki-6-393.jpg)|
|鳥取ノ荘〜箱作|上り|6575.0|[800](izumisano-misaki-up-6-800.jpg)|[320](izumisano-misaki-up-6-320.jpg)|[393](izumisano-misaki-up-6-393.jpg)|
|箱作〜淡輪|下り|12845|[800](izumisano-misaki-7-800.jpg)|[320](izumisano-misaki-7-320.jpg)|[393](izumisano-misaki-7-393.jpg)|
|箱作〜淡輪|上り|5525.0|[800](izumisano-misaki-up-7-800.jpg)|[320](izumisano-misaki-up-7-320.jpg)|[393](izumisano-misaki-up-7-393.jpg)|
|淡輪〜みさき公園|下り|16682|[800](izumisano-misaki-8-800.jpg)|[320](izumisano-misaki-8-320.jpg)|[393](izumisano-misaki-8-393.jpg)|
|淡輪〜みさき公園|上り|1688.0|[800](izumisano-misaki-up-8-800.jpg)|[320](izumisano-misaki-up-8-320.jpg)|[393](izumisano-misaki-up-8-393.jpg)|

[計測値](measurements.json) の ms はソフトウェア描画1回と JPEG 読出しを含む待ち時間。各条件18地点の分布であり連続走行のフレーム時間・実機FPSではない。呼び出し・三角形は renderer.info.render。画素差には動く物体や天候も含む。

|幅|版|呼出し中央値|三角形中央値|待ち時間中央値 ms|同 p95 ms|
|---|---|---:|---:|---:|---:|
|800|before|337.5|898881.0|5435.0|20393|
|800|after|339.0|933049.0|4573.0|18961|
|320|before|305.0|875807.5|2353.0|9820|
|320|after|305.5|910686.5|2532.0|3942|
|393|before|308.0|887632.5|4440.5|29422|
|393|after|309.0|921978.5|4924.0|25606|
