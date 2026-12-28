"""Draw photographed and projected positions over verified game frames.

Only the game images are embedded. Keep the projection data and image
hashes together, so a later capture cannot silently move the view.
"""
import argparse,base64,hashlib,html,json,math,os
from pathlib import Path
from playwright.sync_api import sync_playwright

# frame number, heading, crop in comparison pixels, labels and leader offsets
PANELS={
 'windshield':(2,'資料1　ホームの斜辺と柱列',(594,258,900,616),[
    ('先端の角',-62,-55),('手前の縁',68,13),('柱の足元',64,-40),
    ('左レール',-63,41),('右レール',66,44)]),
 'project2':(9,'資料2　架線梁と道床',(565,129,900,616),[
    ('左レール',-67,-16),('右レール',63,-27),
    ('梁の中心 1',-65,-28),('梁の中心 2',65,-33),
    ('梁の中心 3',-68,12),('梁の中心 4',64,32)]),
 'museum':(14,'パークス公式　北から南を望む',(0,0,762,799),[
    ('高層棟の頂部 A',3,67),('高層棟の頂部 B',70,20),
    ('高層棟の下部 A',-48,57),('高層棟の下部 B',64,38),
    ('庭園側の上',-65,26),('庭園側の下',-59,32),
    ('屋上の角 A',-50,-48),('屋上の角 B',55,-45)]),
 'cinemaphoto':(22,'映画館　歩道側の壁の上端',(0,0,377,503),[
    ('左の角',35,39),('右の角',40,39)]),
}
CSS="""
*{box-sizing:border-box;margin:0}
body{width:1560px;font-family:"Noto Sans CJK JP","Noto Sans JP",sans-serif;
  background:#f9faf6;color:#132d38;font-feature-settings:"tnum";border-top:14px solid #076b67;padding:46px 54px 40px}
header,article,footer,.key,.line,.cap{display:flex;align-items:center;justify-content:space-between}
header{font-size:22px;color:#006a64;font-weight:700;letter-spacing:.06em}
h1{font-size:50px;line-height:1.4;margin:16px 0}
h2{font-size:29px;line-height:1.45}
p{font-size:22px;line-height:1.75;max-width:1170px}
.key{gap:24px;font-size:20px;white-space:nowrap;margin-left:18px}
.key svg{vertical-align:middle;margin-right:5px}
section{border-top:2px solid #c8d6d2;padding:22px 0 33px;margin-top:22px}
.line{margin-bottom:18px}
.line span{font-size:21px;color:#496675}
article{align-items:flex-start;gap:34px}
figure{position:relative;isolation:isolate;overflow:hidden;background:#e0e4dc;flex:none}
figure img,figure svg{position:absolute;display:block}
details{display:block}
aside{flex:1}
table{border-collapse:collapse;width:100%;font-size:20px;font-variant-numeric:tabular-nums}
td,th{padding:14px 6px 14px 0;text-align:right;white-space:nowrap;border-bottom:1px solid #ccdad6}
th{font-size:18px;color:#295469;padding-top:6px}
td:first-child,th:first-child{text-align:left}
td:last-child{font-weight:700;color:#006a64}
i{display:inline-block;width:26px;text-align:center;background:#153e50;color:#fff;
  border-radius:50%;font-style:normal;font-size:16px;line-height:26px;margin-right:9px}
aside p{margin-top:18px;font-size:19px;color:#374e59;line-height:1.7}
footer{border-top:2px solid #476276;padding-top:21px;font-size:19px;color:#345665}
"""
NAMES=[
 ('17-platform-trace','なんば駅　実写に合わせた位置の照合',['windshield','project2']),
 ('18-parks-trace','なんばパークス　建物の角の照合',['museum','cinemaphoto']),
]
NOTES={
 'windshield':'手前の縁は上から643 px、レールは700 pxの高さで左右の位置を測定。先端の角と柱は二次元の距離を示す。',
 'project2':'梁は左から1,024 pxの縦線に沿って、手前から順に中心を測定。レールは上から698 pxの位置で測定。',
 'museum':'高層棟の正面と庭園側の角、低層棟の屋上を照合。庭木に隠れた下端も立体の頂点から算出した。視点の推定と敷地の寸法の差をともに含む。',
 'cinemaphoto':'映画館の角を歩道から見た構図。ゲームの画像は540 × 720 px。資料を読み取った377 × 503 pxに換算して表示。'
}


def glyph(ref):
    if ref:
        return ('<path d="M-10 0 H10 M0 -10 V10" stroke="#07191c" stroke-width="6"/>'
                '<path d="M-10 0 H10 M0 -10 V10" stroke="#ffdc58" stroke-width="3"/>')
    return ('<circle r="6" fill="none" stroke="#07191c" stroke-width="5"/>'
            '<circle r="6" fill="none" stroke="#55fff4" stroke-width="2.7"/>')


def mark(i,pt,leader):
    x,y=pt['reference'];u,v=pt['model'];a,b=x+leader[0],y+leader[1]
    assert math.isclose(pt['delta'],math.hypot(u-x,v-y))
    return f"""
    <path d="M{x} {y} L{a} {b}" stroke="#153e50" stroke-width="4"/>
    <path d="M{x} {y} L{a} {b}" stroke="white" stroke-width="1.7"/>
    <circle cx="{a}" cy="{b}" r="14" fill="#153e50" stroke="#fff" stroke-width="2"/>
    <text x="{a}" y="{b+6}" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">{i}</text>
    <g transform="translate({x} {y})">{glyph(True)}</g>
    <g transform="translate({u} {v})">{glyph(False)}</g>"""


def panel(view,survey,files):
    n,title,(x,y,w,h),labels=PANELS[view]
    points=survey['points']
    path,recorded=files[view]
    raw=path.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==survey['sha256']
    src='data:image/png;base64,'+base64.b64encode(raw).decode()
    u,v=survey['size']
    scale=1.4 if view=='cinemaphoto' else 1
    units='全体' if (w,h)==(u,v) else '中央部'
    rows=[];marks=[]
    for i,(p,(label,dx,dy)) in enumerate(zip(points,labels,strict=True),1):
        tx,ty=p['reference']
        assert x+15<tx+dx<x+w-15 and y+15<ty+dy<y+h-15
        marks.append(mark(i,p,(dx,dy)))
        r,s=p['model']
        rows.append(f'<tr><td><i>{i}</i>{label}</td><td>{tx}, {ty}</td><td>{r:.1f}, {s:.1f}</td><td>{p["delta"]:.1f}</td></tr>')
    return f"""
    <section><div class="line"><h2>{title}</h2><span>撮影 {recorded[:8]}　／　比較画面 {n:02}　{units}　／　照合寸法 {u} × {v} px</span></div>
    <article><figure style="width:{w*scale}px;height:{h*scale}px">
    <img src="{src}" style="width:{u*scale}px;height:{v*scale}px;top:{-y*scale}px;left:{-x*scale}px">
    <svg width="100%" height="100%" viewBox="{x} {y} {w} {h}">{''.join(marks)}</svg>
    </figure><aside><table>
    <tr><th>測定箇所</th><th>資料の座標</th><th>模型の座標</th><th>差 px</th></tr>
    {''.join(rows)}</table><p>{NOTES[view]}</p></aside></article></section>"""


def draw(points,files,revision,out):
    out.mkdir(exist_ok=True,parents=True)
    faults=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'))
        page=browser.new_page(viewport=dict(width=1560,height=920),locale='ja-JP',device_scale_factor=1)
        page.on('pageerror',lambda e:faults.append(str(e)))
        page.on('request',lambda r:faults.append(r.url))
        for slug,title,keys in NAMES:
            legend=''.join(f'<span><svg width="28" height="28" viewBox="-14 -14 28 28">{glyph(i==0)}</svg>{s}</span>'
                           for i,s in enumerate(['写真の読取位置','模型の投影位置']))
            panels=''.join(panel(k,points[k],files) for k in keys)
            page.set_content(f"""<!doctype html><html lang="ja"><meta charset="utf-8"><style>{CSS}</style>
            <header><span>なんば ― 新今宮　景観照合</span><span>写真と模型　／　{slug[:2]}</span></header>
            <h1>{title}</h1>
            <div class="cap"><p>写真の目印に合わせた補助視点で、ゲーム内の立体を画面に投影。<br>
            座標は左上から右・下の順で、単位は画素です。</p><div class="key">{legend}</div></div>
            {panels}<footer><span>写真を使って画角を推定したため、差は構図の目安です。現地の測量精度は表しません。</span>
            <span>候補版　{html.escape(revision[:10])}</span></footer></html>""")
            page.evaluate('async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))}')
            assert page.evaluate('''()=>document.documentElement.scrollWidth===1560&&
                [...document.querySelectorAll("table")].every(t=>t.getBoundingClientRect().right<=1507)&&
                [...document.images].length===2'''),slug
            page.screenshot(path=str(out/(slug+'.png')),full_page=True)
        browser.close()
    assert not faults,faults


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('review',type=Path)
    ap.add_argument('points',type=Path)
    ap.add_argument('output',type=Path)
    args=ap.parse_args()
    data=json.loads((args.review/'shots.json').read_text())
    files={}
    for name,(n,*_) in PANELS.items():
        row=data['frames'][n-1]
        assert row['no']==n and row['name']==name
        files[name]=(args.review/row['photos'][1],row['recordedRevision'])
    draw(json.loads(args.points.read_text()),files,data['candidate'],args.output)
