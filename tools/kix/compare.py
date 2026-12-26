"""Compare unchanged route states, camera positions and clearance reports."""
import json,sys
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageStat
root=Path(sys.argv[1])
out=Path(sys.argv[2])
out.mkdir(exist_ok=True,parents=True)
def sheet(file,title,rows,w,h):
    font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',22)
    heights=[min(h,Image.open(root/a).height) for _,a,b in rows]
    page=Image.new('RGB',(w*2+36,54+sum(heights)+45*len(rows)),'#142534')
    draw=ImageDraw.Draw(page)
    draw.text((12,8),title,font=font,fill='white')
    for j,(name,a,b) in enumerate(rows):
        y=55+sum(heights[:j])+j*45
        draw.text((12,y),name,font=font,fill='#bcece6')
        for i,path in enumerate((a,b)):
            im=Image.open(root/path)
            assert max(ImageStat.Stat(im).stddev)>5,path
            im.thumbnail((w,h))
            page.paste(im,(12+(w+12)*i+(w-im.width)//2,y+35))
    page.save(out/(file+'.jpg'),quality=89,subsampling=0)
def pair(name,key):
    return (name,'old/airport-'+key+'.jpg','final/airport-'+key+'.jpg')
def views(folder):
    return {r['key']:r for r in map(json.loads,(root/folder/'views.jsonl').read_text().splitlines())}
old,new=views('old'),views('final')
for k,r in new.items():
    if k not in old:continue
    for x in ['cam','trainS','v','fov','light']:assert old[k][x]==r[x],(k,x)
print('fixed pairs',len(old.keys()&new.keys()))
sheet('approach','関西空港へ　　左 68ea5d2　／　右 修正後',[
    pair('島内道路の下へ　7954 m','13-1152'),pair('駐車場線直下　8060 m','1-1152'),
    pair('掘割の出口側　8290 m','3-1152'),pair('人工地盤の下へ　8690 m','5-1152')],720,405)
sheet('signs','りんくうタウン　　左 68ea5d2　／　右 修正後',[
    pair('旧位置の柱　1944 m','0-1152'),pair('1番側　1950 m','12-1152'),
    pair('内側ホームから　1950 m','15-1152'),pair('反対の島　2070 m','16-1152'),
    pair('外側ホームから　2070 m','17-1152')],630,354)
sheet('rain','夜雨　　左 68ea5d2　／　右 修正後',[
    pair('駅名標','12-1152-rain'),pair('道路下の入口','13-1152-rain'),
    pair('箱内','14-1152-rain'),pair('人工地盤の手前','5-1152-rain')],600,338)
sheet('benchmark','同じ運転台高で比較　　左 浜寺の基準画像　／　右 関空の掘割',[
    (name,'../sakura/hamadera/shiokaze-0-1152'+k+'.jpg','final/airport-3-1152'+k+'.jpg')
    for name,k in [('昼',''),('夜雨','-rain')]],640,360)
if 'pc' in sys.argv:sys.exit()
sheet('mobile','低画質　　左 68ea5d2　／　右 修正後',[
    pair('393 px　駅名標','20-393'),pair('320 px　道路下の入口','13-320'),
    pair('393 px　夜雨の掘割','3-393-rain')],393,852)
for id in ['airport-up','airport']:
    def report(ver):
        return sorted(s for s in (root/'reg'/(ver+'-'+id)).read_text().splitlines() if s.startswith('  s '))
    assert report('kix-old')==report('kix') and report('kix')
    print(id,'clearance unchanged',len(report('kix')))
    key=id+'-low'
    def run(folder):return json.loads((root/folder/(key+'.json')).read_text())
    a,b=run('published'),run('runs')
    assert a['state']==b['state']=='result' and not b['errors']
    for k in ('setup','rows','frames'):assert a[k]==b[k],k
    assert len(a['frames'])==(14 if id.endswith('up') else 18)
    assert len({tuple(r['pos']) for r in b['frames']})==len(b['frames'])
    print(id,'matched frames',len(b['frames']),b['rows'][-1])
    for view in ('cab','outside'):
        rows=[]
        for index,r in enumerate(b['frames']):
            if not r['name'].endswith(view):continue
            if id=='airport-up' and index<8:
                src,dst='settle-8960','camera'
                for folder in [src,dst]:
                    actual=run(folder)['frames'][index]
                    assert actual['s']==r['s']
                    if index==1 and folder=='camera':
                        assert actual['pos']==r['pos'] or abs(actual['pos'][1]-r['pos'][1]+.72)<.01
                    else:assert actual['pos']==r['pos']
            else:src,dst='published','runs'
            rows.append((f"{view}　{r['s']:.1f} m",src+'/'+r['name']+'.jpg',dst+'/'+r['name']+'.jpg'))
        sheet(id+'-'+view,id+'　左 旧 ／ 右 修正後',rows,238,516)
sheet('chase','なんば行　俯瞰追従　左 旧 ／ 右 修正後',[
    (name,'settle-8960/airport-up-low-'+str(i)+'-outside.jpg','camera/airport-up-low-'+str(i)+'-outside.jpg')
    for i,name in [(0,'人工地盤下　カメラ補正あり'),(1,'人工地盤を出て'),(2,'道路の下へ'),(3,'次の停車駅まで約 5624 m')]],393,852)
