/** 写真を再配布せず、採寸値とゲームの実メッシュを照合。リポジトリのルートから実行。 */
const {buildSync} = require('esbuild');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const id = process.argv[2] ?? '1000';
if (!/^[a-z0-9-]+$/.test(id)) throw Error('シリーズ識別子を確認してください');
const entry = 'scripts/fleet/verify-' + id + '.ts';
if (!fs.existsSync(entry)) throw Error('専用検査がありません ' + entry);
const outfile = path.resolve('node_modules/.cache/verify-fleet-' + id + '.mjs');
buildSync({entryPoints:[entry],bundle:true,platform:'node',format:'esm',external:['three'],loader:{'.css':'empty'},outfile});
const result = spawnSync(process.execPath, [outfile], {stdio:'inherit'});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
