"""試走記録の複製へ1か所ずつ誤りを入れ、check-rides.cjs が検出できるか調べる。

python3 scripts/fleet/test-rides.py QA_ROOT [rain-n ...]
元の画像と記録は変更しない。補助画像のある検査資料を使う。
"""
import argparse
import copy
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

tool = Path(__file__).with_name('check-rides.cjs').resolve()
cases = ['ride-pc','ride-phone','final-same','station','mix-w','rain-n','mix-n','six-n']


def trial(src, folder):
    name = src.name
    dst = folder/name
    dst.mkdir()
    rows = [json.loads(x) for x in (src/'ride.jsonl').read_text(encoding='utf-8').splitlines()]
    for path in src.glob('*.png'):
        shutil.copyfile(path,dst/path.name)
    tested = 0

    def run(label, mutation=None, damaged=False):
        nonlocal tested
        sample = copy.deepcopy(rows)
        if mutation:
            mutation(sample)
            assert sample != rows, (name,label)
        text = ''.join(json.dumps(x,ensure_ascii=False)+'\n' for x in sample)
        (dst/'ride.jsonl').write_text(text,encoding='utf-8')
        result = subprocess.run(['node',tool,folder,name],capture_output=True,text=True)
        if mutation or damaged:
            assert result.returncode and 'AssertionError' in result.stderr, (name,label,result.stderr[:620])
            tested += 1
        else:
            assert result.returncode==0,(name,label,result.stderr[:620])

    def get(log,event):
        return next(x for x in log if x['event']==event)

    def frame(log,key):
        return next(x for x in log if x['event']=='frame' and x['name']==key)

    passing = '16-station' if name=='station' else '16-pass'

    def duplicate(log):
        view = frame(log,passing)
        view['groups'] = [[c.get('n') or '-' for c in view['cars']] for _ in view['groups']]

    def invalid_gap(log):
        frame(log,passing)['counter']['gap'][0] = -1

    def extra(log, duplicate_player):
        view = frame(log,passing)
        closest = view['counter']['gap'].index(min(view['counter']['gap']))
        cars = view['groups'][closest].copy()
        if duplicate_player:
            cars[0] = next(c['n'] for c in view['cars'] if c.get('n') and c['n']!='-')
        view['groups'].append(cars)
        view['counter']['gap'].append(1200 if duplicate_player else .5)

    run('元の記録')
    run('時刻送りの記録なし',lambda log:log[-1].pop('advances'))
    run('素材の欠落',lambda log:get(log,'loaded').update(cached=45))
    run('発車時刻違い',lambda log:get(log,'selection').update(start=0))
    run('車種違い',lambda log:get(log,'selection').update(kinds=['commuter-new']))
    run('車号順の逆転',lambda log:frame(log,'09-clear')['cars'].reverse())
    run('乗降側違い',lambda log:frame(log,'09-clear')['cars'][0].update(L=0,R=4))
    run('走行中の開扉',lambda log:frame(log,'11-depart')['cars'][0].update(L=4))
    run('対向なし',lambda log:frame(log,passing).update(groups=[]))
    run('対向が自車と同じ',duplicate)
    run('負の距離',invalid_gap)
    run('1m以内に同じ列車が2本',lambda log:extra(log,False))
    run('遠方の候補にも自車の番号',lambda log:extra(log,True))
    run('補助画面の欠落',lambda log:log.remove(next(x for x in log if x.get('auxiliary'))))
    if name=='rain-n':
        run('ワイパー停止',lambda log:frame(log,'07-wiper').update(pose=frame(log,'07-cab')['pose']))
    if not rows[0]['fast']:
        run('ATS',lambda log:frame(log,'13-platform-103').update(ats='stop'))
        run('通常試走で時刻送り',lambda log:log[-1]['advances'].update(calls=1))
    with (dst/'07-cab.png').open('r+b') as image:
        image.seek(16)
        image.write(bytes(4))
    run('PNG幅0',damaged=True)
    print(name,'元の記録は正常、誤りを検出',tested,flush=True)
    return tested


if __name__=='__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('root',type=Path)
    cli.add_argument('selected',nargs='*')
    args = cli.parse_args()
    ids = args.selected or cases
    if not set(ids)<=set(cases) or len(set(ids))!=len(ids):
        cli.error('試験名が未登録または重複')
    with tempfile.TemporaryDirectory(prefix='fleet-trial-') as tmp:
        print('検出した件数',sum(trial(args.root/id_,Path(tmp)) for id_ in ids))
