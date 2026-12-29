"""Offline side-by-side review of the 16 measured cars. No server, JS or third-party images.
python3 scripts/fleet/inspect-1000.py QA_ROOT > 1000-inspect.html
"""
import base64
import csv
from html import escape
from io import BytesIO
import json
from pathlib import Path
import sys
from PIL import Image

docs = Path(__file__).resolve().parents[2] / 'docs/fleet/1000'


def table(stem):
    with (docs / (stem+'.csv')).open(encoding='utf-8') as f:
        return list(csv.DictReader(f))


def image(root, folder, frame, alt):
    # Preserve the PNG pixels. A single portable document includes 84 images.
    with Image.open(root/folder/(frame+'.png')) as raw:
        data = BytesIO()
        raw.save(data, format='WEBP', lossless=True, quality=65, method=3, exact=True)
        with Image.open(data) as check:
            assert check.convert('RGBA').tobytes() == raw.convert('RGBA').tobytes()
    encoded = base64.b64encode(data.getvalue()).decode()
    return f'<img loading="lazy" alt="{escape(alt)}" src="data:image/webp;base64,{encoded}">'


def markers(p):
    # Transform photo coordinates only. Neither the model nor its error table sets the guides.
    def x(t):
        u = (40 + t*1120/(int(p['right'])-int(p['left'])) if 'left' in p
             else 600 + (t-600)*1120/1126)
        return round(1200-u if int(p['flip']) else u, 3)

    panes = [x((int(p[f'w{k}L'])+int(p[f'w{k}R']))/2) for k in range(1, 9) if p[f'w{k}L']]
    doors = [x(int(p[f'd{k}'])+.5) for k in range(1, 5)]
    a, b = sorted([x(int(p[k])) for k in ['numL', 'numR']])
    assert len(panes) in (7, 8) and all(40 < t < 1160 for t in panes+doors)
    marks = [
        ('#036475', ''.join(f'M{v} 134v13M{v} 205v11' for v in panes)),
        ('#b74d05', ''.join(f'M{v} 113v18M{v} 247v19' for v in doors)),
        ('#10295d', f'M{a} 251V258H{b}V251'),
    ]
    paths = ''.join(f'<path stroke="#fff" stroke-width="4" d="{line}"/>'
                    f'<path stroke="{color}" stroke-width="2.5" d="{line}"/>' for color, line in marks)
    return f'<svg viewBox="0 0 1200 342" fill="none" aria-hidden="true">{paths}</svg>'


def draw(root):
    photos = {(r['car'], r['view']):r for key in ('observed', 'panorama') for r in table(key)}
    errors = {(r['car'], r['view']):r for key in ('comparison', 'panorama-comparison')
              for r in table(key) if r['quality'] == 'mid'}
    letters = {(r['car'], r['face']):r for r in table('digits')}
    assert len(photos) == len(errors) == 32 and len(letters) == 40
    cars = json.loads((root/'ink/report.json').read_text())['cars']
    assert len(cars) == len({c['number'] for c in cars}) == 16
    css = [Path(__file__).with_suffix('.css').read_text()]
    controls, rows, cards = [], [], []
    for i, c in enumerate(cars):
        no, key, unit = c['number'], c['key'], c['unit']
        assert no.isdecimal() and len(no) == 4
        selected = ' checked' if i == 0 else ''
        controls.append(f'<input id="fv-{no}" type="radio" name="fv-number"{selected}>')
        if i in (0, 8):
            row_title = '自車' if i == 0 else '対向'
            rows.append(f'<div class="fv-row"><b>{row_title}</b>')
        rows.append(f'<label for="fv-{no}">{no}</label>')
        if i in (7, 15):
            rows.append('</div>')
        css.append(f'#fv-{no}:checked~.fv-{no}{{display:block}}'
                   f'#fv-{no}:checked~.fv-row label[for="fv-{no}"]{{background:#164580;color:white;border-color:#164580}}'
                   f'#fv-{no}:focus-visible~.fv-row label[for="fv-{no}"]{{outline:3px solid #e57e1d}}')
        if unit != '1002F':
            css.append(f'#fv-{no}:checked~.fv-tools label[for="fv-old"]{{display:none}}')
        top, bottom = [], []
        for side,view,label,where in [('a','sea','海側','左'), ('b','hill','山側','右')]:
            p, m, n = photos[no, view], errors[no, view], letters[no, view]
            assert p['source'].startswith('https://') and n['read'] == no
            delta = float(m.get('maxWindowDx') or m['max_window'])
            alt = f'{no}号　{label}'
            full = image(root,'mid',key+'-'+side,alt)
            detail = image(root,'ink',n['image'],alt+'の車番')
            previous = ''
            if unit == '1002F':
                old = image(root,'before',f'1000-{i+1}-{side}',f'変更前の{i+1}両目')
                previous = f'<div class="fv-before"><strong>変更前　同じ位置の車両</strong>{old}</div>'
            top.append(f'''<div class="fv-{side}">
<div class="fv-title"><b>{unit}　{no}号　{label}</b>
<span>難波方が{where}</span><a href="{escape(p['source'])}" rel="noreferrer noopener" target="_blank">実写を見る ↗</a></div>
<div class="fv-scroll" tabindex="0" aria-label="{alt}の比較"><div class="fv-stage">
<div class="fv-canvas">{full}{markers(p)}</div>{previous}</div></div>
<div class="fv-metrics"><span>客窓{m['windows']}枚の横ずれ　最大 <b>{delta:.3f}px</b></span>
<span>車番中心の横ずれ　<b>{float(n['absXpx']):.3f}px</b>（拡大時の測定）</span></div></div>''')
            bottom.append(f'''<div class="fv-{side}"><div class="fv-caption">側面の車番　{label}　{n['widthMm']} × {n['heightMm']} mm</div>
<div class="fv-ink">{detail}</div></div>''')
        if (no, 'front') in letters:
            n = letters[no,'front']
            assert n['read'] == no
            img = image(root,'faces',n['image'],no+'号の正面の車番')
            bottom.append(f'''<div><div class="fv-caption">前面の車番　{n['widthMm']} × {n['heightMm']} mm</div>
<div class="fv-face">{img}</div></div>''')
        cards.append(f'<div class="fv-case fv-{no}">'+''.join(top)+'<div class="fv-numbers">'+''.join(bottom)+'</div></div>')
    body = '''<fieldset class="fv"><legend>車番を選ぶ</legend>'''+''.join(controls)+'''
<input id="fv-sea" type="radio" name="fv-view" checked><input id="fv-hill" type="radio" name="fv-view">
<input id="fv-guides" type="checkbox" checked><input id="fv-zoom" type="checkbox"><input id="fv-old" type="checkbox">
'''+''.join(rows)+'''
<div class="fv-tools"><label for="fv-sea">海側</label><label for="fv-hill">山側</label>
<label for="fv-guides">測点</label><label for="fv-zoom">原寸</label><label for="fv-old">変更前も表示</label></div>
<div class="fv-legend"><span>客窓の中心</span><span>戸当たり</span><span>車番の両端</span></div>
'''+''.join(cards)+'''</fieldset>
<p class="fv-note">自車・対向とも難波方からの順。先頭から6両と増結の2両を組み合わせた。測点は実車写真から横位置を読み取り、外板長を1,120pxにそろえた。寸法は拡大画像から求めたゲーム上の換算値。正面は連結相手を隠して撮影した。自車1002Fの6両は変更前も同じ位置で比べられる。変更前は6両単独で、6両目の隣に増結車が見えるのは候補だけ。原寸では横にスクロールできる。</p>'''
    return '\n'.join(css), body


if __name__ == '__main__':
    style, main = draw(Path(sys.argv[1]))
    print('''<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>南海1000系　車番別の比較</title><style>
body{max-width:1200px;margin:1.75rem auto;padding:0 1rem;background:#f4f6f9;color:#162f47;font:16px/1.8 sans-serif}
h1{font-size:clamp(1.2rem,3vw,1.9rem)}
'''+style+'</style></head><body><h1>南海1000系　車番別の比較</h1>'+main+'</body></html>')
