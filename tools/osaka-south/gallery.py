"""Package already captured game views. Never copy photographs or user media.

Use ImageMagick 7 strictly as a WebP encoder. Each file retains exactly the
native dimensions. The portable version uses the very same bytes as local
review. No network, CDN, web server or game source is needed at review time.
"""
import argparse,base64,json,math,os,re,shutil,subprocess,sys
from functools import lru_cache
from pathlib import Path
sys.dont_write_bytecode=True
from compare import read,source,IGNORED,FIELDS,PHOTO,LIGHT
from exposure import check,SAMPLES
from register import register
from atlas import neighbourhood
from survey import CONTROL,position
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
WEB=ROOT/'docs/osaka-south'
VIEWS={'fixed':'検査用カメラ',0:'運転台',1:'車外',2:'前方斜め',3:'編成全景'}
PHOTO_URL='https://express22.xsrv.jp/maintarminal/wp-content/uploads/2018/09/'
NOTES=[
    ('粉浜駅の通過線と線間の小標','2024年10月','https://ameblo.jp/pon-918/entry-12906784427.html'),
    ('萩ノ茶屋の架線と沿線の建物','2026年6月6日','https://kannsaiphoto.blogspot.com/2026/06/20260606.html'),
    ('岸里玉出のホームの分かれ方','2024年10月','https://ameblo.jp/pon-918/entry-12912346152.html'),
    ('住ノ江駅から見た検車区','2025年11月11日','https://ameblo.jp/303-101/entry-12948838436.html')
]
LOOKUP={name:k for k,views in enumerate([
    ['kohama410','stone','kohamaStraight','kohamaGate','cab5190','cab4980'],
    ['hagiPortal','cab7850','cab8120','formation8020'],
    ['tamadeFourth','kishiTower','cab6220','cab5790'],
    ['suminoeCurve','depotEdge','cab3430','cab3670']]) for name in views}
SOURCES={
    'towerHagi':('大阪市の萩之茶屋第1住宅配置計画案',
        'https://www.city.osaka.lg.jp/nishinari/cmsfiles/contents/0000313/313493/271019zyuutakuhaitikeikkau4.pdf#page=1',
        '外壁の三つの張り出しは建替え後の都市モデルに合わせました。計画図と2017年度の航空写真には後の建物がすべては写りません。'),
    'hanazonoRail':('南海ハイライズフラット天下茶屋',
        'https://www.eheya.net/library/detail/t00895411/',
        '駅の北側の13階建てです。線路と並んで続く外廊下と階段、屋上を見比べてください。'),
    'tengaCourt':('シティーズマーク天下茶屋',
        'https://www.stepon.co.jp/mansion/library-detail/10835367/',
        '駅の西側の高い棟です。L字の建物の角と張り出し、手前の低い商業棟との高さの差を見比べてください。'),
    'kishiTower':('岸里コーポ',
        'https://www.stepon.co.jp/mansion/library-detail/11107558/',
        '東側の12階建てです。外側に見える階段、廊下と室外機の列が目印です。'),
    'tamade':('リバーガーデン岸里玉出',
        'https://www.stepon.co.jp/mansion/library-detail/12000791/',
        '20階建ての棟の上端とバルコニーを合わせ、敷地と道路に収まるように奥行きを抑えました。'),
    'parkNet':('東粉浜1公園の現地写真',
        'https://map.yahoo.co.jp/v3/place/tENJxmQ8soQ',
        '広場と防球柵がある場所です。敷地と出入口を残し、遊具の位置は推定しました。')
}
SOURCES['hagiEast']=SOURCES['towerHagi']
SOURCES['terrace']=SOURCES['parkNet']
STATIONS={8350:'新今宮南端',8120:'萩ノ茶屋北側',7850:'萩ノ茶屋南側',
          7430:'萩ノ茶屋と天下茶屋の間',7110:'天下茶屋北側',6700:'天下茶屋南側',
          6400:'松虫通の南',6220:'岸里玉出の分岐',5790:'岸里玉出南側',
          5520:'岸里玉出と南港通の間',5190:'粉浜北・東粉浜1公園付近',4980:'粉浜北端',
          4620:'粉浜南側',4390:'住吉大社北側',3990:'住吉大社南側',
          3670:'長居公園通の南',3430:'住ノ江車庫の手前'}
# One running camera on each pair in each direction, plus inspection views.
FEATURED=[8120,6400,5190,4620,3670]
LANDMARKS=[
    ('hagiEast','萩ノ茶屋北側の集合住宅'),
    ('hanazonoRail','天下茶屋北側の長い外廊下'),
    ('tengaCourt','天下茶屋西側の集合住宅'),
    ('kishiTower','岸里側の外階段'),
    ('tamade','玉出の高層住宅'),
    ('terrace','東粉浜の狭小住宅'),
    ('valley','住吉大社北側の街区'),
    ('depotEdge','車庫脇と住ノ江の先'),
    ('stone','砕石・締結部・枕木'),
    ('web','架線の門形梁'),
]
LENS=[('parkNet','東粉浜1公園の広場と防球柵'),('hagiPortal','高架上の門形梁'),
      ('sumiShed','住吉大社南側の住宅'),('roadAtHagi','萩ノ茶屋の南'),
      ('roadAtMatsu','松虫通の高架下'),('matsuAbove','松虫通で並ぶ二つの高架'),
      ('roadAtNanko','南港通の高架下'),('roadAtNagai','長居公園通の既設高架')]
BRIEF={7880:'萩ノ茶屋南',6510:'松虫通',5190:'粉浜北',4490:'粉浜南',3650:'住ノ江北'}
@lru_cache(None)
def metadata(folder):
    return read(folder,'stats')
def time_string(clock):
    n=int(clock)
    return f'{n//3600}:{(n//60)%60:02d}:{n%60:02d}'

def encode(src,dst,quality):
    # Image bytes are encoded independently so a boundary in the comparison
    # slider cannot create a seam in the neighboring shot.
    if not dst.exists() or src.stat().st_mtime_ns>dst.stat().st_mtime_ns:
        subprocess.run(['magick',str(src),'-quality',str(quality),str(dst)],check=True,
                      env={**os.environ,'MAGICK_THREAD_LIMIT':'1'})

def portable(folder,path):
    text=(folder/'compare.html').read_text()
    def embed(m):
        name=m.group(1)
        content=base64.b64encode((folder/name).read_bytes()).decode('ascii')
        return '"data:image/webp;base64,'+content+'"'
    data=re.sub(r'"(shots/[a-zA-Z0-9_.-]+\.webp)"',embed,(folder/'scenes.js').read_text())
    html=text.replace('<script src="scenes.js"></script>','<script>'+data+'</script>')
    assert '<script src=' not in html and 'data:image/webp;base64,' in html
    path.write_text(html)

def bed_chart(root,case,position):
    quality='pc' if 'mid' in case else 'low'
    suffix=f'namba-izumisano-local-{quality}-bed'
    frames=[]
    for version in ['base','final']:
        section=read(root/(version+'-bed'),suffix)
        sides=[]
        for name in ['photo-13.4','photo-0']:
            cut=section['photo'][name]
            assert abs(cut['s']-position)<.005 and abs(cut['r']-cut['l']-9.4)<.0001
            assert cut['gap']>4.8 if version=='base' else cut['gap']<.05
            layers=sorted(cut['outline'],key=lambda v:[1,0,2].index(v[0]))
            assert {v[0] for v in layers}==({0} if version=='base' else {0,1,2})
            for _,a,y,b,z in layers:
                assert 0<=a<=b<=9.4 and min(y,z)>-.02 and max(y,z)<.31
            sides.append([round(cut['stone'],2),round(cut['gap'],2),layers])
        frames.append(sides)
    return frames

def aerial():
    # Keep the slider and the source link registered to the same real-world
    # anchors used for the PLATEAU/OSM comparison. Never embed map imagery.
    for y,x,s,l in CONTROL:
        lon=(114865+x/256)/2**17*360-180
        lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*(52070+y/256)/2**17))))
        target=position(lon,lat)
        assert abs(target[0]-s)<.0001 and abs(target[1]-l)<.0001
        yield [s,round(lat,7),round(lon,7)]

def package(root,out,full,photo_only,pair,exposure=False,focus=False):
    shots=out/'shots'
    shots.mkdir(parents=True,exist_ok=True)
    scenes=[]
    measured=SAMPLES[:1] if photo_only else ['photo-photo','photo-photomid','photo-photocab'] if focus else SAMPLES
    if exposure:
        for case in measured:assert list(check(root,case))
    fixed_stations={r[0]:r[1][0] for spec in ['views.json','lens.json']
                    for r in json.loads((HERE/spec).read_text())}
    def capture(case,name,heading,title,versions=('base','first','final'),note='',trace=None):
        if pair:versions=('base','final')
        folders=[source(root,tag,case) for tag in versions]
        base=folders[0]
        rows=[]
        is_photo=case in PHOTO
        meta=metadata(base)['meta']
        for folder,version in zip(folders,versions):
            record=metadata(folder)
            assert not record['errors'] and not record['warnings'],folder
            assert read(base,'journey')==read(folder,'journey'),(case,version,'movement')
            for k in FIELDS:
                assert meta.get(k)==record['meta'].get(k),(case,version,k)
            row,=[r for r in record['stats'] if r['name']==name]
            if rows:
                for k in (rows[0].keys()|row.keys())-IGNORED:
                    assert rows[0].get(k)==row.get(k),(case,name,version,k)
            rows.append(row)
        row=rows[0]
        fixed=row['mode']=='fixed'
        label=row['env']
        detail=[{'low':'軽量','mid':'通常','high':'高画質'}.get(meta.get('quality'),'通常'),
            '夜・雨' if label['weather']=='rain' else {'morning':'朝・晴','evening':'夕・晴'}.get(label['timeOfDay'],'昼・晴'),
            VIEWS[row['mode']]]
        if not fixed:detail+=[f"普通 {meta['train']} 列車",time_string(row['clock']),f"{int(row['v']*3.6)} km/h"]
        summary={'group':heading,'name':title,'tags':detail,'size':row['px'],'view':name,'case':case,
            'eye':row['eye'],'direction':row['direction'],'fov':row['fov'],'stages':[]}
        if meta.get('route') in ['namba-izumisano','izumisano-namba']:
            summary['map']='up' if meta['route']=='izumisano-namba' else 'down'
        if row.get('canonical') and not fixed:summary['s']=round(row['canonical'],2)
        if is_photo:summary['bed']=bed_chart(root,case,summary['s'])
        if fixed:summary['inspectAt']=fixed_stations[name]
        if trace:
            summary.update(photo=PHOTO_URL+trace['file']+'.jpg',contours=trace['contours'],
                points=trace['measurements'],mean=trace['mean'],worst=trace['worst'])
        if name in LOOKUP:summary['reference']=NOTES[LOOKUP[name]]
        if name in SOURCES:summary['landmark']=SOURCES[name]
        if exposure and case in measured:
            visible=read(root/'visibility'/case,name+'-visible')
            # A view through cab glass can mix front and rear colours.
            # Do not present partial IDs as a count of visible homes.
            if visible['total']==visible['changed']:
                summary['visible']=[i for i,shell,detail,*_ in visible['rows'] if shell+detail>=16]
        if note:summary['note']=note
        for version,folder,r in zip(versions,folders,rows):
            filename=name+('-hud' if is_photo else '')+'.png'
            asset=shots/(case+'-'+name+'-'+version+'.webp')
            encode(folder/filename,asset,92 if is_photo else 86 if full else 82)
            summary['stages'].append([version,asset.relative_to(out).as_posix(),r['api']['calls'],r['api']['triangles']])
        scenes.append(summary)
        print(len(scenes),case,name,len(versions),flush=True)
    capture('photo-photo','kohama410','粉浜まで410 m','前方斜め・和歌山市行き4両・軽量',
      ('base','first','revision','final'),
      '天下茶屋から走行して撮影。右手の公園は残し、前後の住宅と遠景の高さを調整。線間の砕石は点検帯の蓋と側壁の手前で止まります。')
    if not photo_only:
        capture('photo-photomid','kohama410','粉浜まで410 m','前方斜め・和歌山市行き4両・通常',
                ('base','final'),'同じ列車と時刻、位置、方向で通常画質を選択。近くの窓枠や配管、側面の陰影を軽量画質と見比べられます。')
        assert all(scenes[0][k]==scenes[1][k] for k in ['size','eye','direction','fov','s'])
        for case,quality in [('photo-photocab','軽量'),('photo-photocabmid','通常')]:
            capture(case,'kohama410','粉浜まで410 m','運転台・和歌山市行き4両・'+quality,('base','final'),
                    '前方斜めと同じ普通6821列車で、同じ時刻と位置を運転台から見た場面です。線路脇に並ぶ低い屋根と、その先の集合住宅を見比べてください。')
        assert all(scenes[2][k]==scenes[3][k] for k in ['size','eye','direction','fov','s'])
        assert scenes[0]['s']==scenes[2]['s'] and scenes[0]['eye']!=scenes[2]['eye']
        for case,direction in [('pc-downentry','下り運転台'),('pc-up','上り運転台')]:
            marks=list(STATIONS) if full else FEATURED[:]
            if case=='pc-up':marks.reverse()
            for s in marks:capture(case,'cab'+str(s),direction,STATIONS[s])
        for info in register(root/'calibration.json',metadata(root/'base/trace-downlensfixed')):
            capture('trace-downlensfixed',info['name'],'実写との照合',info['title'],note=info['note'],trace=info)
        capture('trace-downlensfixed','towerHagi','沿線の近景','萩ノ茶屋の市営住宅の段差')
        for n,label in LANDMARKS:capture('trace-downfixed',n,'沿線の近景',label)
        for n,label in LENS:capture('trace-downlensfixed',n,'公園と高架',label)
        for number,label in [('formation9180','なんばから新今宮へ'),
                ('cab8530','新今宮の上屋から南へ'),('formation8460','新今宮の屋根へ'),
                ('formation8020','萩ノ茶屋を通過'),('formation6990','天下茶屋北側の集合住宅'),
                ('angle5510','南港通と粉浜方面'),('formation5250','東粉浜の低層住宅'),
                ('angle4890','粉浜駅の北側'),('formation4410','住吉大社の北側'),
                ('angle3870','長居公園通の高架'),('formation3230','住ノ江の構内'),
                ('cab3170','住ノ江から七道へ'),('cab3010','住ノ江南側'),('cab2600','七道方面')]:
            capture('pc-downseam',number,'前後のつながり',label)
        if not focus:
            for number,label in [('cab8400','新今宮に進入'),('formation8460','新今宮の屋根へ')]:
                capture('pc-upseam',number,'前後のつながり',label)
        for case,direction in [('phone-downentry','下り'),('phone-upentry','上り')]:
            marks=list(STATIONS) if full else FEATURED[:]
            if case=='phone-upentry':marks.reverse()
            for s in marks:
                capture(case,'cab'+str(s),'スマホ幅393 px',direction+'・'+STATIONS[s],
                        ('base','first','final') if case=='phone-downentry' else ('base','final'))
        if full and not focus:
            for device,variant,group in [('small','','スマホ幅320 px'),('wide','','横向き844 px'),
                                         ('phone','mid','スマホ幅393 px・通常画質'),('pc','low','PC・軽量画質')]:
                for direction,caption in [('down','下り'),('up','上り')]:
                    marks=list(BRIEF)
                    if direction=='up':marks.reverse()
                    for s in marks:
                        capture(device+'-'+direction+variant+'brief','cab'+str(s),group,
                                caption+'・'+BRIEF[s],('base','final'))
        for case in [] if focus else LIGHT:
            caption=('PC' if case.startswith('pc-') else '393 px')+('・上り' if '-up' in case else '・下り')
            marks=list(BRIEF) if full else [5190]
            if '-up' in case:marks.reverse()
            for s in marks:
                capture(case,'cab'+str(s),'夕方の光' if 'evening' in case else '高画質',caption+'・'+BRIEF[s],('base','final'))
        for case,caption in [] if focus else [('small-upnightbrief','320 px・上り'),('pc-downnightbrief','PC・下り'),
                             ('pc-upnightbrief','PC・上り'),('phone-downnightbrief','393 px・下り')]:
            marks=list(BRIEF) if full else [5190]
            if '-up' in case:marks.reverse()
            for s in marks:
                capture(case,'cab'+str(s),'夜の雨',caption+'・'+BRIEF[s],('base','final'))
        for case,caption in [('pc-hamaderaforward','浜寺公園→諏訪ノ森'),('pc-hamaderareturn','諏訪ノ森→浜寺公園')]:
            for mark in ['bridge','ham']:
                capture(case,mark,'浜寺の対照',caption+'・'+('阪堺電車の跨線橋' if mark=='bridge' else '踏切付近'),
                        ('base','final'),'同じ普通列車・昼の晴天・通常画質。対象から離れた浜寺で、元の部材と街並みが保たれているかを確認。')
    text='const views=[\n'+',\n'.join(json.dumps(row,separators=(',',':'),ensure_ascii=False) for row in scenes)+'\n];\n'
    text+='const diagram='+json.dumps(neighbourhood(root),separators=(',',':'))+';\n'
    text+='const aerial='+json.dumps(list(aerial()),separators=(',',':'))+';\n'
    (out/'scenes.js').write_text(text)
    if WEB.resolve()!=out.resolve():shutil.copyfile(WEB/'compare.html',out/'compare.html')
    print('total',len(scenes),sum(len(s['stages']) for s in scenes))

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('qa',type=Path)
    ap.add_argument('out',type=Path)
    ap.add_argument('--full',action='store_true')
    ap.add_argument('--focus',action='store_true',help='Daylight trips, exterior views, Kohama and Hamadera controls')
    ap.add_argument('--photo-only',action='store_true')
    ap.add_argument('--exposure',action='store_true',help='also verify and show the rendered lot IDs')
    ap.add_argument('--pair',action='store_true',help='Compare a fresh base/final capture without superseded prototypes.')
    ap.add_argument('--portable',type=Path)
    args=ap.parse_args()
    package(args.qa,args.out,args.full,args.photo_only,args.pair,args.exposure,args.focus)
    if args.portable:portable(args.out,args.portable)
