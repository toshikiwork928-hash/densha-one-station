"""Place four original in-game screenshots on a single review sheet.

Keep the browser's lossless PNG pixels, including all HUD elements. The
four input files come from two independent menu runs of each version.
"""
import argparse
from base64 import b64encode
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

sys.dont_write_bytecode=True
from compare import compare,source

HEAD="""<!doctype html><html lang="ja"><meta charset="utf-8">
<title>岸里玉出から粉浜へ</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f7f7f4;color:#102d36;font:29px/1.45 "Noto Sans CJK JP",sans-serif}
header,footer,figcaption{display:flex;align-items:center;justify-content:space-between}
header{height:192px;background:#102d36;color:white;padding:28px 38px;border-top:10px solid #dc8754}
h1{font-size:62px;margin:0;letter-spacing:.04em;line-height:1.25}
small{color:#aadcd5;font-size:28px;font-weight:700}
header strong{font-size:37px;letter-spacing:.04em}
header p{margin:4px 0 0;text-align:right;color:#dbe8e9}
main{display:grid;grid-template-columns:repeat(2,1129px);gap:4px 22px;padding:4px 34px 0}
figure{margin:0}
figcaption{height:78px;font-weight:700;font-size:35px}
figcaption b{border-left:10px solid #8ca3a5;padding-left:17px}
figcaption span{font-size:27px;color:#365961}
figure:nth-child(even) b{border-color:#de8150;color:#075966}
img{display:block;width:1129px;height:938px}
footer{font-size:23px;color:#35555b;padding:23px 34px 27px}
</style>
<header>
 <div><small>南海本線　岸里玉出 → 粉浜</small><h1>粉浜まで410 m</h1></div>
 <div><strong>普通6821列車　和歌山市行き　4両</strong>
 <p>朝 7:39:22　　71 km/h　　晴れ　　軽量画質</p></div>
</header><main>"""
FOOT="""</main><footer>
 <span>各画面 1129 × 938 px　　画面中央の 0 km/h は停車目標</span>
 <span>© OpenStreetMap contributors（ODbL）　国土交通省 PLATEAU 大阪市 2025年度を加工</span>
</footer></html>"""

def draw(root,out):
    images=[]
    pieces=[HEAD]
    for case,label in [('photo-photo','前方斜め'),('photo-photocab','運転台')]:
        row,=compare(root,case,'final')
        assert row[3]=='low' and row[8:10]==[1129,938]
        for tag,caption in [('base','変更前'),('final','修正候補')]:
            fn=source(root,tag,case)/'kohama410-hud.png'
            images.append(fn)
            url='data:image/png;base64,'+b64encode(fn.read_bytes()).decode('ascii')
            pieces.append(f'<figure><figcaption><b>{caption}</b><span>{label}</span></figcaption>'
                          f'<img alt="{label}・{caption}" src="{url}"></figure>')
    pieces.append(FOOT)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                            args=['--disable-dev-shm-usage'])
        page=b.new_page(viewport={'width':2348,'height':1080},device_scale_factor=1)
        page.set_content(''.join(pieces),timeout=120000)
        page.evaluate('async()=>{await document.fonts.ready; await Promise.all([...document.images].map(i=>i.decode()))}')
        assert page.evaluate('document.documentElement.scrollWidth===2348')
        points=page.evaluate('''()=>[...document.images].map(i=>{
          const r=i.getBoundingClientRect();
          return [r.x,r.y,r.width,r.height,i.naturalWidth,i.naturalHeight];
        })''')
        assert len(points)==4
        page.screenshot(path=str(out),full_page=True,timeout=120000)
        b.close()
    with TemporaryDirectory() as d:
        env={**os.environ,'MAGICK_THREAD_LIMIT':'1'}
        for png,(x,y,w,h,n,m) in zip(images,points):
            assert x==int(x) and y==int(y) and w==n==1129 and h==m==938
            tile=Path(d)/'tile.png'
            subprocess.run(['magick',out,'-crop',f'{w}x{h}+{x}+{y}','+repage',tile],env=env,check=True)
            score=subprocess.run(['magick','compare','-metric','AE',png,tile,'null:'],
                                 check=True,env=env,stderr=subprocess.PIPE,text=True)
            print(png,x,y,'different pixels',score.stderr.strip())

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('qa',type=Path)
    parser.add_argument('out',type=Path)
    args=parser.parse_args()
    assert args.out.suffix=='.png'
    draw(args.qa.resolve(),args.out.resolve())
