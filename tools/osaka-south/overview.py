"""Contact sheet of the five southbound pairs. No HUD, cropping or web assets."""
from base64 import b64encode
from pathlib import Path
import argparse,os,sys
from playwright.sync_api import sync_playwright
sys.dont_write_bytecode=True
from compare import compare,source

SECTIONS=[
    ('新今宮','天下茶屋','萩ノ茶屋の住宅と高架','cab8120','formation8020'),
    ('天下茶屋','岸里玉出','松虫通で分かれる高架','cab6400','matsuAbove'),
    ('岸里玉出','粉浜','南港通と東粉浜の住宅','cab5190','formation5250'),
    ('粉浜','住吉大社','点検帯と沿線の集合住宅','cab4620','formation4410'),
    ('住吉大社','住ノ江','長居公園通から車庫の方へ','cab3670','angle3870')
]
HEADER="""<!doctype html><html lang="ja"><meta charset="utf-8">
<title>新今宮から住ノ江へ</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f7f7f4;color:#102d36;font:28px/1.4 "Noto Sans CJK JP",sans-serif}
header,footer,h2{display:flex;align-items:center;justify-content:space-between}
header{background:#102d36;color:white;padding:30px 44px;border-top:10px solid #dc8754}
h1{font-size:58px;margin:0;letter-spacing:.04em}
header small{color:#aadcd5;font-size:27px;font-weight:700;display:block;text-align:right}
main{padding:0 40px}
.strip{display:grid;grid-template-columns:repeat(4,682px);gap:16px}
.labels{margin:32px 0 18px;color:#345d65;font-size:32px}
.labels b{border-left:9px solid #8ca3a5;padding-left:17px}
.labels b:nth-child(even){border-color:#de8150;color:#075966}
h2{margin:0;font-size:32px;height:78px;line-height:1.35}
h2 span{color:#43666b;font-size:26px;font-weight:400}
h2 em{font:700 29px monospace;margin-right:20px;color:#127277}
img{width:682px;height:403px;display:block;background:#193339;object-fit:contain}
footer{font-size:23px;color:#35555b;padding:34px 40px}
</style>
<header><h1>新今宮から住ノ江へ</h1>
<div><small>南海本線　下り5駅間</small>普通6841列車　昼・晴れ　通常画質</div></header>
<main><div class="strip labels">
<b>運転台　変更前</b><b>運転台　修正候補</b>
<b>車外　変更前</b><b>車外　修正候補</b></div>"""
FOOT="""</main><footer>
<div>左右の各組は同じ時刻・位置・視線。運転台と車外は駅間内の別地点。松虫通の俯瞰は検査用カメラ。</div>
<div>© OpenStreetMap contributors（ODbL）　国土交通省 PLATEAU 大阪市 2025年度を加工</div>
</footer></html>"""

def overview(root,out):
    cases=['pc-downentry','pc-downseam','trace-downlensfixed']
    reports={case:{r[1]:r for r in compare(root,case,'final')} for case in cases}
    parts=[HEADER]
    for i,(start,end,what,cab,exterior) in enumerate(SECTIONS,1):
        parts.append(f'<h2><div><em>0{i}</em>{start} → {end}</div><span>{what}</span></h2><div class="strip">')
        for case,view in [(cases[0],cab),(cases[2] if exterior=='matsuAbove' else cases[1],exterior)]:
            row=reports[case][view]
            assert row[2:4]==['6841','mid']
            assert row[7] in ([0] if view==cab else [2,3,'fixed'])
            for tag in ['base','final']:
                file=source(root,tag,case)/(view+'.png')
                url='data:image/png;base64,'+b64encode(file.read_bytes()).decode('ascii')
                parts.append(f'<img src="{url}" alt="{view} {tag}">')
        parts.append('</div>')
    parts.append(FOOT)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'))
        page=browser.new_page(viewport={'width':2856,'height':1200},device_scale_factor=1)
        page.set_content(''.join(parts),timeout=120000)
        page.evaluate('async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))}')
        assert page.evaluate('document.documentElement.scrollWidth===2856 && document.images.length===20')
        assert page.evaluate('[...document.images].every(i=>i.naturalWidth>=i.width && i.naturalHeight>=i.height)')
        page.screenshot(path=str(out),full_page=True,timeout=120000)
        browser.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('qa',type=Path)
    ap.add_argument('png',type=Path)
    args=ap.parse_args()
    assert args.png.suffix=='.png'
    overview(args.qa,args.png)
