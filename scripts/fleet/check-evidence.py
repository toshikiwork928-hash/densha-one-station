"""展開した1000系の検査資料を候補のコードで再計測する。ブラウザ・ゲーム起動・通信は不要。

例　python3 scripts/fleet/check-evidence.py 展開先
展開先は読み取り専用。元画像の同名コピーは専用の一時フォルダーに作る。
"""
import argparse
import csv
from hashlib import sha256
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

scripts = Path(__file__).resolve().parent
root = scripts.parents[1]
docs = root/'docs/fleet'


def columns(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        yield from csv.DictReader(stream)


def inside(folder, name):
    path = PurePosixPath(name)
    if not path.parts or path.is_absolute() or '..' in path.parts or '\\' in name or ':' in name:
        raise ValueError(name)
    item = folder.joinpath(*path.parts)
    if not item.resolve().is_relative_to(folder) or item.is_symlink():
        raise ValueError(name)
    return item


def manifest(folder):
    verified = {}
    for row in columns(folder/'manifest.csv'):
        name = row['file']
        src = inside(folder,name)
        if name in verified or src.stat().st_size != int(row['bytes']):
            raise ValueError(name)
        actual = sha256(src.read_bytes()).hexdigest()
        if row['sha256'] != actual:
            raise ValueError('格納した内容と不一致 '+name)
        verified[name] = actual
    for file in docs.rglob('*'):
        if file.suffix not in ('.csv','.json','.webp'):
            continue
        name = 'plates/'+file.name if file.suffix=='.webp' else 'records/'+file.relative_to(docs).as_posix()
        if verified.get(name) != sha256(file.read_bytes()).hexdigest():
            raise ValueError('手元の候補と不一致 '+name)
    if 'frames.csv' not in verified:
        raise ValueError('画像の参照表がない')
    print(f'一覧との一致　{len(verified)}ファイル',flush=True)
    return verified


def prepare(folder, work, verified):
    def copy(name, local):
        dst = inside(work,local)
        dst.parent.mkdir(parents=True,exist_ok=True)
        with inside(folder,name).open('rb') as src, dst.open('xb') as f:
            shutil.copyfileobj(src,f)

    for name in verified:
        if name.endswith(('/report.json','/ride.jsonl')) or name.startswith('experiments/'):
            copy(name,name)
    total = {'captures':0,'rides':0}
    for row in columns(folder/'frames.csv'):
        name, origin = row['stored'],row['original']
        section = origin.split('/')[0]
        if section not in total or not origin.endswith('.png') or not name.endswith('.png'):
            raise ValueError(origin)
        if verified.get(name) != row['sha256']:
            raise ValueError('同一画像の参照先を確認 '+name)
        copy(name,origin)
        total[section] += 1
    rides = json.loads((docs/'1000/rides.json').read_text(encoding='utf-8'))
    if total != {'captures':1836,'rides':sum(r['screens'] for r in rides)}:
        raise ValueError(total)
    print(f"固定撮影 {total['captures']}枚、試走 {total['rides']}枚",flush=True)


def check(work):
    def run(program,*args,record=None):
        binary = 'node' if program.endswith('.cjs') else sys.executable
        result = subprocess.run([binary,scripts/program,*args],cwd=root,stdout=subprocess.PIPE,check=True)
        if record and result.stdout != (docs/'1000'/record).read_bytes():
            raise ValueError('再計測の不一致 '+record)
        print(program,record or '', 'OK',flush=True)

    shots, drafts = work/'captures',work/'experiments'
    mid, low = shots/'mid', shots/'low'
    for suffix in ('','-low'):
        name = 'guard'+suffix+'.csv'
        run('guard.cjs',shots/('before'+suffix),shots/('after'+suffix),'1000',work/name)
        if (work/name).read_bytes() != (docs/name).read_bytes():
            raise ValueError(name)
    run('digits-1000.py',shots,record='digits.csv')
    run('reflect-1000.py',shots/'reflection',record='reflection.csv')
    run('compare-1000.py',mid,low,'--before',shots/'pre-window',record='comparison.csv')
    run('panorama-1001.py','compare',mid,low,record='panorama-comparison.csv')
    run('front-1000.py',mid,low)
    run('underframe-1000.py','draft',drafts/'equipment-before')
    run('underframe-1000.py','compare',mid,low,record='underframe.csv')
    run('running-gear-1000.py','draft',drafts/'truck-before',record='gear-draft.csv')
    run('running-gear-1000.py','delta',drafts/'truck-before',mid)
    run('running-gear-1000.py','compare',mid,low,record='running-gear.csv')
    run('check-rides.cjs',work/'rides',record='rides.json')
    run('platform-digits.py',shots,'--rides',work/'rides',record='platform-digits.csv')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('folder',type=Path)
    cli.add_argument('--files-only',action='store_true',help='格納ファイルと候補の比較まで行う。Python標準機能だけで実行可能。')
    args = cli.parse_args()
    folder = args.folder.resolve()
    verified = manifest(folder)
    if not args.files_only:
        os.environ.pop('PYTHONOPTIMIZE',None)
        with TemporaryDirectory(prefix='fleet-1000-') as temp:
            work=Path(temp).resolve()
            prepare(folder,work,verified)
            check(work)


if __name__=='__main__':
    main()
