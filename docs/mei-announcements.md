# 日本語の放送音源
日本語は車内・構内とも HTS Voice "Mei"（© 2009–2013 Nagoya Institute of Technology / MMDAgent Project Team、[モデル利用条件](https://github.com/r9y9/pyopenjtalk/blob/master/pyopenjtalk/htsvoice/LICENSE_mei_normal.htsvoice)、[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）からローカル生成。元の放送文・駅名をキーにし、読みはひらがなの別原稿で指定する。番号付きの駅の発車案内は既存の Mei 音源をそのまま使用。収録音声が使えないときはひらがなを端末の日本語音声に渡す。英語、音量の区別、構内にだけかける残響は維持する。

## 再生成
Node で既存の構内文と、全コース・ダイヤ・停車駅組み合わせの文面を抽出する。Python 3、pyopenjtalk-plus 0.4.1.post10（辞書を含む）、NumPy と FFmpeg で読みの調整・音量補正を施した MP3 を生成する。
```sh
mkdir -p output/mei
node_modules/.bin/esbuild scripts/platform-phrases.ts --bundle --platform=node --format=esm --outfile=output/mei/platform.mjs
node output/mei/platform.mjs > output/mei/old-platform.json
node_modules/.bin/esbuild scripts/mei-phrases.ts --bundle --platform=node --format=esm --external:three --outfile=output/mei/phrases.mjs
node output/mei/phrases.mjs output/mei/old-platform.json > output/mei/phrases.json
python3 scripts/build-mei-voice.py output/mei/phrases.json --supplement
npm run verify:announcements
```
両音源は 22.05 kHz・モノラル。JSON の値は開始サンプルとサンプル数。新しい文言が既存の音源にない場合、ビルドの放送テストで検知する。


追加の終着・待避放送は `mei-cab-extra` と `mei-platform-extra` にだけ生成する。`--supplement` は基準音源の既存キーを除外するので、従来の録音・番号付き発車放送・英語は更新しない。待避の文面と音量は [放送仕様](waiting-announcements.md) を参照。
