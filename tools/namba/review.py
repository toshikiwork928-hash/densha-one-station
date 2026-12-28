"""Build a local, network-free review folder from matched browser frames.

Run after matrix.py. Only game screenshots are copied. External reference
photos, local pathnames and personal data are not included in the folder.
"""
import argparse,csv,hashlib,json,os,zipfile
from pathlib import Path
from compare import compare,png,read

BASE='249f8edfa39d7e8a2853ac66241a10cf766485c0'
CASES=[
  ('なんば駅',[
    ('pc-down','origin','5番線から見た柱列と梁'),
    ('record-downshortfixed','windshield','資料1に合わせたホーム端'),
    ('pc-downshortfixed','nose','線路から見返す先細りの床'),
    ('pc-downhallfixed','sixfit','6番線の両側の柱と筋交い'),
    ('pc-downshortfixed','hallroofplan','駅上の駐車場と冷却設備'),
    ('393-down','end','構内から明るい空の下へ'),
  ]),
  ('分岐と道床',[
    ('pc-down','switch','運転台から見る構内の分岐'),
    ('record-downshortfixed','project2','資料2の構図で見るトラスと砕石'),
    ('record-downshorteveningfixed','project2','同じ構図で夕方の見え方を確認'),
    ('pc-downdetailfixed','crossplate','交差部のガードと締結部'),
    ('pc-downshortfixed','gravel','道床の粒とまくらぎ'),
    ('pc-downshortfixed','fanplan','複数の線路をつなぐ道床'),
    ('393-down','switch','縦画面で見る分岐'),
  ]),
  ('なんばパークス',[
    ('museum-downshortfixed','museum','パークス公式俯瞰に合わせた北側の眺め'),
    ('record-downshortfixed','jerdeaerial','設計者の航空写真に合わせた建物と広場'),
    ('map-downshortfixed','map3','資料3の向きで見る映画館とホテル'),
    ('pc-downshortfixed','canyon','谷状に開いた建物の内側'),
    ('museum-downshortfixed','leafbank','傾斜した屋上の植栽'),
    ('pc-downshortfixed','gardenrail','線路と屋上庭園の境'),
    ('pc-downhallfixed','parkface','ホームから見える東側の壁'),
    ('pc-downhallfixed','parkvents','格子と緑色の方杖'),
    ('brick-downshortfixed','cinemaphoto','南から見上げた映画館の外壁'),
    ('pc-down','walkway','なんば発車後の編成全景'),
    ('pc-up','ridge','新今宮から入る編成全景'),
    ('320-up','terraces','幅320の上りから見る庭園'),
  ]),
  ('敷津東と今宮戎',[
    ('map-downshortfixed','map4','資料4の向きで見る高架沿いの街区'),
    ('pc-downshortfixed','ekikan','高架に沿う通りと建物'),
    ('map-downshortfixed','map5','資料5の向きで見る阪神高速と地上道路'),
    ('pc-down','loop','線路を横切る高速道路'),
    ('pc-downshortfixed','underloop','道路の桁と線路の間'),
    ('pc-downshortfixed','ebisuarch','今宮戎駅の桁とガード下'),
    ('map-downshortfixed','map6','資料6の向きで見る木津中学校付近'),
    ('pc-down','school','学校と公園が並ぶ沿線'),
  ]),
  ('新今宮とJR交差',[
    ('photo-downphoto8','station2','資料8の停車位置と時刻での上屋'),
    ('map-downshortfixed','map7','資料7の向きで見る南海線とJR線の交差'),
    ('plaza-downshortfixed','westpier','西口側の橋脚と桁'),
    ('plaza-downshortfixed','tracktop','JR側の配線と島式ホーム'),
    ('pc-downshortfixed','stationedge','新今宮の北端から見る上屋'),
    ('pc-downshortfixed','overhead','線路の上が開いた3つの上屋'),
    ('pc-downshortfixed','p4','4番のりばから見える上屋と架線'),
    ('record-downshortfixed','shinplan','南海とJRのホームを真上から確認'),
    ('pc-downshortfixed','transfer','乗換通路付近の断面'),
    ('pc-downshortfixed','westcross','西側の交差点から見た高架'),
    ('brick-downshortfixed','cornerphoto','戎本町の街角'),
    ('pc-down','station2','PCから見た停車中の全景'),
  ]),
  ('時間帯と画面幅',[
    ('pc-downeveninglite','switch','夕方の出発'),
    ('pc-downhighlite','tip','高画質の構内'),
    ('393-upnight','origin','夜雨の新今宮から上り出発'),
    ('320-downnightlitenative','switch','幅320の夜雨と分岐'),
    ('320-downroofnightnative','station2','夜雨の新今宮上屋'),
    ('land-downlitenative','loop','横画面の高速道路'),
    ('pc-up','arrival','なんばへ進入する上り'),
  ]),
  ('浜寺公園〜諏訪ノ森',[
    ('pc-hamadera','origin','PCの同じ画質で比べる浜寺公園'),
    ('pc-hamadera','ham','浜寺公園を出た編成全景'),
    ('pc-hamadera','incoming','諏訪ノ森へ向かう運転台'),
    ('393-hamadera','ham','幅393で比べる沿線の密度'),
  ]),
  ('通常の入口から乗務',[
    ('pc-downentry','exit','PCでノッチを操作した後のなんば駅'),
    ('393-downentry','station2','幅393で乗務を始めた列車の新今宮停車'),
    ('320-upentry','arrival','幅320で上りを選んでなんばに進入'),
    ('land-downentry','exit','横向きのタッチ操作でなんばを出発'),
  ]),
  ('比較区間を上下に走る',[
    ('pc-hamaderaforward','bridge','浜寺公園から諏訪ノ森へ　阪堺跨線橋の手前'),
    ('pc-hamaderaforward','crossing','浜寺公園から諏訪ノ森へ　3号踏切の手前'),
    ('pc-hamaderareturn','crossing','諏訪ノ森から浜寺公園へ　3号踏切の手前'),
    ('pc-hamaderareturn','bridge','諏訪ノ森から浜寺公園へ　阪堺跨線橋の手前'),
  ]),
  ('列車から見る庭園の移り変わり',[
    ('pc-down','parks','画面23から約66 m進み、映画館の屋根が入る'),
    ('pc-down','gardens','画面23から約139 m進み、ホテルが庭園を隠す'),
  ]),
  ('9番線の距離標',[
    ('pc-upshortlimitedfixed','boardcab','空港特急の進入方向から見た200 m標'),
    ('pc-upshortlimitedfixed','boardfoot','点字ブロックと標柱の足元'),
    ('pc-upshortlimitedfixed','boardrear','先細りの床の上で距離標を裏側から見る'),
  ]),
  ('編成全景で見るなんばの駅ビル',[
    ('pc-downformation','formation','停車中の列車の真上にある駐車場'),
    ('pc-downformation','post','約91 m進んだ地点から駅の東西を見比べる'),
    ('393-downformation','formation','幅393で出発前のなんばを見下ろす'),
    ('393-downformation','post','幅393で発車後の街路とホームを見る'),
  ]),
  ('なんば広場となんさん通り',[
    ('plaza-downnorthfixed','hirobawide','百貨店の正面と時計、広場の段差'),
    ('plaza-downnorthfixed','eventgate','時計の下の出入口'),
    ('plaza-downnorthfixed','plazatree','広場の樹木と腰掛け'),
    ('plaza-downfrontfixed','nansan','なんさん通りを北へ'),
    ('plaza-downfrontfixed','arcadefront','なんば南海通のアーケード'),
    ('facade-downnorthfixed','skyref','デッキ側からスカイオを見上げる'),
  ]),
  ('難波中2交差点と蔵前通',[
    ('naka-downshortcityfixed','cityref','交差点を南から見たカーブと開口'),
    ('pc-downshortgatefixed','cityunder','東側から見た高架下の入口'),
    ('pc-downshortgatefixed','cityback','西側から見た通りと歩道'),
    ('pc-downshortgatefixed','cityroof','駅と東側の街区の位置関係'),
    ('320-downshortgatenightfixed','cityinside','夜雨の高架下の歩道と通路灯'),
  ]),
  ('新今宮の駅下',[
    ('pc-downshortgatefixed','stationaisle','道路から見た高架下の入口'),
    ('pc-downshortgatefixed','ticketapproach','道路に沿う柱と庇'),
  ]),
  ('なんばパークス北の車路と歩道',[
    ('pc-downshortparkfixed','driveplan','庭園と屋上駐車場をつなぐ車路'),
    ('pc-downshortparkfixed','driveview','駅側から車路と入口を見る'),
    ('pc-downshortparkfixed','driveport','カーブの先の入口と庇'),
    ('pc-downshortparkfixed','drivefoot','車路の下を通る歩道'),
  ]),
  ('恵美公園と旧校地',[
    ('pc-downshortparkfixed','emiplan','公園と旧校地の囲いを上から見る'),
    ('pc-downshortparkfixed','emiline','南海の高架から見た恵美公園'),
    ('pc-downshortparkfixed','emiplay','遊具と四阿'),
    ('pc-downshortparkfixed','emihall','会館とその前の広場'),
    ('pc-downshortparkfixed','emipitch','グラウンドから見た外周の設備'),
    ('pc-downshortparkfixed','emifence','旧校地の東側'),
  ]),
  ('通常の入口から乗務　画面57の続き',[
    ('pc-downentry','switch','0509列車でなんばの分岐を通過'),
    ('pc-downentry','gardens','編成全景でホテルとパークスの境を通過'),
    ('pc-downentry','station2','同じ乗務で新今宮に停車'),
  ])
]
MODES={0:'運転台',1:'俯瞰追従',2:'前方斜め',3:'編成全景',4:'ホーム定点','fixed':'検査用固定視点','map':'検査用正投影'}
QUALITY={'mid':'中','low':'低','high':'高'}
TIMES={'noon':'昼','evening':'夕','morning':'朝','night':'夜'}
WEATHER={'clear':'晴','rain':'雨','snow':'雪'}

def clock(seconds):
    h,s=divmod(int(seconds),3600)
    return f'{h:02}:{s//60:02}:{s%60:02}'

def copy_frame(source,dest,hashcode):
    data=source.read_bytes()
    assert hashlib.sha256(data).hexdigest()==hashcode
    dest.write_bytes(data)

def check_review_modes(report):
    # compare() has already verified every photograph including the full
    # pose. Mode cycling is a separate input test and supplies no photographs.
    changes=[r['mode'] for r in report['manualCameraChanges']]
    if not changes:return
    assert report['route']=='namba-izumisano' and report['id'].endswith('-downentry')
    assert changes==[1,2]
    assert all(r['mode'] in (0,3) for r in report['pairs']),report['id']

def prepare(root,out,tag,reference,revision,only=None):
    records=[]
    sessions={}
    counts={}
    for section,views in CASES:
        for key,name,title in views:
            if only and key not in only:
                continue
            folders=[root/tagname/key for tagname in (reference,tag)]
            if key not in sessions:
                report=compare(*folders,require_city=True)
                a=read(folders[0])[0]
                m,_,frames=read(folders[1])
                assert m['qualityProbe']==a['qualityProbe']
                check_review_modes(report)
                sessions[key]=m,frames,report['pairs']
                counts[key]={k:v for k,v in report.items() if k!='pairs'}
            m,frames,pairs=sessions[key]
            row=next(x for x in frames if x['name']==name)
            pair=next(x for x in pairs if x['name']==name)
            assert row['mode']==pair['mode'] and row['s']==pair['train']
            assert all(row[k]==pair[k] for k in ('eye','direction','clock','px'))
            no=len(records)+1
            photos=[]
            for i,folder in enumerate(folders):
                path=Path('images')/(f'{no:02d}-'+('before' if not i else 'after')+'.png')
                copy_frame(folder/(name+'.png'),out/path,pair['hashes'][i])
                photos.append(path.as_posix())
            quality=m['qualityProbe']['quality']
            weather=TIMES[row['env']['timeOfDay']]+WEATHER[row['env']['weather']]
            desc=' ・ '.join([MODES[row['mode']],weather,'画質 '+QUALITY[quality],
                          ' × '.join(map(str,row['px']))+' px'])
            direction=' → '.join(m['stops'])
            info=f"選択区間　{direction}　{m['train']}　{m['cars']}両　{clock(row['clock'])}"
            r=dict(no=no,key=key,section=section,name=name,title=title,recordedRevision=revision,
                description=desc,info=info,photos=photos,match=pair,quality=m['qualityProbe'],
                route=m['route'],service=m['service'],train=m['train'],car=m['car'],cars=m['cars'],
                stops=m["stops"],destination=m["destination"],tier=m['assetTier'],browser=m['version'])
            if key.endswith('entry'):
                assert m['start']==m['controls']['initial']['s']
                r['startS']=m['start']
            if m['end'] and name in ('origin','station','station2','exit','incoming','arrival','start','formation'):
                # A second print of the same frozen frame, with the game's
                # own buttons and indicators. No reference photographs.
                r['hud']=[]
                r['hudHashes']=[]
                for folder,source in zip(folders,photos,strict=True):
                    original=folder/(name+'-hud.png')
                    h=png(original,row['px'])
                    path=source.removesuffix('.png')+'-hud.png'
                    copy_frame(original,out/path,h)
                    r['hud'].append(path)
                    r['hudHashes'].append(h)
            r['pose']={k:row[k] for k in ['mode','realMode','cameraMode','s','v','t','clock','doors',
              'canonical','eye','direction','rotation','fov','env','targets','px','aim','shift','meters']
              if k in row}
            records.append(r)
    assert len(set((r['key'],r['name']) for r in records))==len(records)>0
    return dict(reference=BASE,candidate=revision,frames=records,sessions=counts)

def add_alignment(data,points,partial=False):
    # Private source photographs stay out of the archive. A local file can
    # only be paired with the view measured from that exact photograph.
    sources=[
        ('record-downshortfixed','windshield','54de9f9143a1'),
        ('record-downshorteveningfixed','project2','0a743b1264bc'),
        ('map-downshortfixed','map3','ce2deffff2eb'),
        ('map-downshortfixed','map4','c9a33c5afee5'),
        ('map-downshortfixed','map5','ff05a3cb993e'),
        ('map-downshortfixed','map6','7f16614577d2'),
        ('map-downshortfixed','map7','94efdb0b911a'),
    ]
    rows={(v['key'],v['name']):v for v in data['frames']}
    for n,(key,view,source) in enumerate(sources,1):
        if partial and (key,view) not in rows:continue
        record=rows[(key,view)]
        scan=points[view]
        assert record['match']['hashes'][1]==scan['sha256'],view
        assert record['pose']['px']==scan['size'] and scan['points'],view
        record['trace']=dict(number=n,digest=source,points=scan['points'])
    # Image 8 is the phone screen, including the browser bars. The
    # gameplay rectangle starts at row 235 and ends before row 2012.
    key=('photo-downphoto8','station2')
    if key in rows or not partial:
        record=rows[key]
        assert record['pose']['px']==[412,794] and len(record['hud'])==2
        record['trace']=dict(number=8,digest='cd6920e05725',points=[],viewport=[922,2048,235])

def with_previous_poles(data,path):
    """Only retain earlier fixed shots for which both pole assemblies were culled."""
    with path.open(encoding='utf-8-sig',newline='') as f:
        rows=list(csv.DictReader(f))
    by_key={row['case']:row for row in rows}
    assert len(by_key)==len(rows)>0
    for r in data['frames']:
        item=by_key.get(r['key'])
        if not item:continue
        assert item['route']==r['route'] and item['repeat']in ('True','False')
        assert r['pose']['mode'] in ('map','fixed') and 'fixed' in r['key']
        if item['repeat']=='True':continue
        gap=float(item['min_bound_m'])
        assert gap>=.5
        r['recordedRevision']='b8a1278abd4cde361e8b323f2f1f67a1cf4f70f3'
        r['poleClearance']=gap

def write_files(out,data):
    records=data['frames']
    payload=json.dumps(data,ensure_ascii=False,indent=1,allow_nan=False)
    (out/'shots.json').write_text(payload+'\n')
    with (out/'frames.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.writer(f)
        writer.writerow(['番号','区間','画面','撮影条件','運行','列車位置 m','カメラ原点 XYZ','方向 XYZ',
                         'FOV','変更前の三角形','候補の三角形','変更前の呼び出し','候補の呼び出し',
                         '変更前PNG','候補PNG','変更前SHA256','候補SHA256',
                         '変更前の操作画面','候補の操作画面','変更前の操作画面SHA256','候補の操作画面SHA256','候補側の撮影コミット','変更した柱の表示範囲からの余裕 m'])
        for r in records:
            p=r['pose']
            writer.writerow([r['no'],r['section'],r['title'],r['description'],r['info'],p['s'],
               p['eye'],p['direction'],p['fov'],*r['match']['triangles'],*r['match']['calls'],
               *r['photos'],*r['match']['hashes'],*r.get('hud',['','']),*r.get('hudHashes',['','']),
               r['recordedRevision'],r.get('poleClearance','')])
    template=Path(__file__).with_name('review.html').read_text()
    page=template.replace('/*MATCHED*/',payload.replace('<',r'\u003c'))
    (out/'index.html').write_text(page)
    with zipfile.ZipFile(out.with_suffix('.zip'),'w') as z:
        for path in sorted(out.rglob('*')):
            if path.is_file():
                z.write(path,str(path.relative_to(out.parent)),
                        compress_type=zipfile.ZIP_STORED if path.suffix=='.png' else zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(out.with_suffix('.zip')) as z:
        count=sum(2+len(r.get('hud',[])) for r in records)
        assert z.testzip() is None and len(z.namelist())==3+count

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('out',type=Path,help='new review directory, outside the game build')
    ap.add_argument('revision',help='full candidate revision of the recorded build')
    ap.add_argument('--tag',default='candidate')
    ap.add_argument('--reference',default='public')
    ap.add_argument('--survey',type=Path,help='points.json from projection.py on these exact images')
    ap.add_argument('--previous-poles',type=Path,help='pole_views.py CSV, only for mixed capture sets including b8a1278')
    ap.add_argument('--only',nargs='+',help='include selected capture folders only')
    args=ap.parse_args()
    assert len(args.revision)==40 and all(c in '0123456789abcdef' for c in args.revision)
    assert not args.out.with_suffix('.zip').exists()
    args.out.mkdir(parents=True)
    (args.out/'images').mkdir()
    data=prepare(Path(os.environ['QA_OUT']),args.out,args.tag,args.reference,args.revision,args.only)
    if args.previous_poles:with_previous_poles(data,args.previous_poles)
    if args.survey:add_alignment(data,json.loads(args.survey.read_text()),bool(args.only))
    write_files(args.out,data)
    print(len(data['frames']),'matched pairs,',len(data['sessions']),'cases',args.out)
