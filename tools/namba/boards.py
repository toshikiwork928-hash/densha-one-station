"""Japanese comparison sheets made from the exact frames in review.py.

No source photography is copied. The game captures stay intact and the
original size PNGs, hash, pose and full service metadata stay in the ZIP.
"""
import argparse,base64,hashlib,html,json,os,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
from review import CASES,MODES,TIMES,WEATHER,QUALITY,clock

# The order also determines the reference numbers in the full gallery.
# Fail on a changed name, instead of silently using a neighbouring frame.
BOARDS=[
 ('overview',895,'なんば駅の先端、道床、パークス',[
   (2,'windshield','線路側から見るホーム端','床が斜めに細くなり、黄色い帯と柵がその内側に続く。'),
   (8,'project2','分岐の先まで続く砕石','手前の線路の間から左の線路まで、灰褐色の道床にさび色の濃淡がある。'),
   (15,'jerdeaerial','北から見るなんばパークス','段々に重なる庭園の間に吹き抜けがあり、手前には広場が開ける。')]),
 ('platform',895,'なんば駅のホーム端',[
   (1,'origin','サザンの運転台','黄色い帯と柱列を、出発前の運転台から見る。'),
   (2,'windshield','実写の目線に合わせた柱と斜材','手前の柱を囲む柵、天井からの筋交いと奥の柱頭。'),
   (3,'nose','分岐側から見返す床','片側が大きく引き込まれ、乗降域の手前で幅が変わる。')]),
 ('ballast',895,'構内に続く道床と分岐',[
   (8,'project2','分岐の上を渡る架線梁','線路が離れる所にも砕石が続き、灰褐色の中にさび色の帯が残る。'),
   (10,'crossplate','交差部の鋼材','線路の交差角に合わせたガードと締結部。'),
   (11,'gravel','まくらぎの周囲','近景では、留め具の脇に角のある石を配置した。')]),
 ('parks',762,'なんばパークスの屋上庭園',[
   (14,'museum','北側からの俯瞰','公式写真の建物と屋上の位置関係を車窓の外から確認。'),
   (15,'jerdeaerial','駅と庭園の間','階ごとに幅の違う植栽と天窓が、線路の曲がりに沿う。'),
   (17,'canyon','建物の内側','石の帯が折れ、段状の庭の中央に吹き抜けが開く。')]),
 ('cinema',585,'駅から見える壁と映画館',[
   (20,'parkface','ホームから見える東面','石の横縞、丸い開口、緑の方杖を線路越しに見る。'),
   (22,'cinemaphoto','南側の歩道から','四つ一組の通気口と看板。手前の樹木と街灯は歩道上にある。')]),
 ('streets',850,'高架に沿う街並み',[
   (27,'ekikan','敷津東の通り','高架下の店舗の奥行きと、線路に並ぶ街路。'),
   (29,'loop','今宮戎の北側','南海の線路をまたぐ阪神高速。'),
   (30,'underloop','交差部の下面','高速の桁、架線と線路の高さを見比べる。'),
   (33,'school','木津中学校と恵美公園の間','南へ走る列車の周囲に校庭や公園が開ける。')]),
 ('arrival',412,'新今宮に停車したサザン',[
   (34,'station2','資料8の時刻と停車位置','3列の上屋の間に線路が見える。JRは南海の下を横切る。')]),
 ('shin',895,'新今宮の3列の上屋とJR交差',[
   (41,'shinplan','上屋の並び','ホームごとに独立した屋根と、端の位置の違い。'),
   (40,'p4','4番のりばから','線路の上には架線を支える梁が渡り、その間に空が見える。'),
   (36,'westpier','西口側の交差部','駅の下から見た橋脚、桁と中央分離帯の切れ目。')]),
 ('rain',393,'夜の雨と縦画面',[
   (48,'origin','上りの運転台','新今宮からなんばへ出発する前の視界。'),
   (50,'station2','下りの編成全景','夜間の上屋、線路の開口と街区を幅320で確認。')]),
 ('hamadera',895,'浜寺公園と同じ画質で見る',[
   (53,'origin','出発前の運転台',1),
   (54,'ham','発車後の編成全景',23),
   (55,'incoming','走行中の運転台',7)]),
 ('outbound',895,'編成全景で見る庭園とホテル',[
   (23,'walkway','なんば駅を振り返る','画面左に庭園と楕円の天窓、線路の奥に駅上の駐車場が見える。'),
   (65,'parks','約66 m進む','手前に映画館の淡い緑色の屋根が現れる。線路と建物の間にある通路も見える。'),
   (66,'gardens','さらに約73 m進む','センタラの外壁が庭園を隠す。通常の編成全景で建物を非表示にせず撮影。')]),
 ('station',895,'なんば駅の東西と駅前広場',[
   (70,'formation','出発前の編成全景','駅の上の駐車場と、その西側を通る歩行者用デッキ。'),
   (71,'post','約91 m進んだところ','手前にホーム端が入り、画面右に駅の東側の街並みが広がる。'),
   (74,'hirobawide','広場から駅の正面を見る','時計の下にアーチが並ぶ。手前は広場の段床と腰掛け。')]),
 ('kuramae',800,'難波中2交差点と駅の下の蔵前通',[
   (80,'cityref','交差点の南から','駅の曲面に沿う開口と、向かいの通りに並ぶ店。'),
   (81,'cityunder','高架下の東側','交差点から西へ、駅の下に車道と歩道が入る。'),
   (82,'cityback','高架下の西側','反対側から、車道をまたぐ桁と柱の位置を見る。')]),
 ('parking',795,'パークス北の車路と歩道',[
   (88,'driveview','駅側の駐車場から','駐車場の先がゆるく曲がり、パークスの入口につながる。'),
   (89,'driveport','入口に近づく','公開版で壁があった位置に、車線と車路の入口が続く。'),
   (90,'drivefoot','下の歩道から','公開版では旧建物の壁に近い地点。歩道の側面に柱と梁が並ぶ。')]),
 ('emi',795,'恵美公園と旧恵美小学校の跡地',[
   (91,'emiplan','二つの敷地を俯瞰する','西の公園とグラウンド、東の囲われた空き地。'),
   (92,'emiline','高架から東を望む','道路の向こうに広がる恵美公園。'),
   (93,'emiplay','遊具と四阿','大阪市の配置図と写真を基に、一時閉園前の様子を推定した。')]),
 ('entry-wide',847,'サザン0509列車でなんばから新今宮へ',[
   (57,'exit','なんばを発車','ホームの先端と分岐を正面に見る。'),
   (97,'switch','分岐を通過','線路の間に砕石が続き、分岐の上を架線梁が横切る。'),
   (98,'gardens','編成全景に切り替える','右に線路と街並み、左手前には庭園を隠すホテルの外壁が現れる。'),
   (99,'station2','新今宮に停車','戸開中の上屋とJR交差。左右の停止誤差はともに−1.81 m。')]),
 ('entry-phone',393,'スマホの乗務画面で見る上下線',[
   (58,'station2','下り　新今宮','幅393で乗務を選んだ。編成全景で3列の上屋とJRの交差位置を確かめる。'),
   (59,'arrival','上り　なんば','幅320で上りを選んだ。駅に入る列車と周囲の様子を運転情報付きで比較。'),
   (60,'exit','下り　横向き','スマホを横向きにして、なんばから発車。画面57と同じ時刻の見え方を比べる。')]),
]
INDEX=[(key,name) for _,entries in CASES for key,name,_ in entries]
CSS="""
:root{--ink:#122933;--teal:#006b68;--paper:#fafaf6;--blue:#234454}
*{margin:0;box-sizing:border-box}
body{font-family:"Noto Sans CJK JP","Noto Sans JP",sans-serif;background:var(--paper);color:var(--ink);
  font-size:var(--size);letter-spacing:.012em;font-variant-numeric:tabular-nums}
main{padding:0 var(--pad) 1.38em;border-top:.44em solid var(--teal)}
header{display:flex;align-items:center;justify-content:space-between;padding:1.24em 0 .42em;
  font-weight:700;color:var(--teal);letter-spacing:.05em}
small,footer{font-size:.90em}
b{font-weight:700}
h1{font-size:2.28em;letter-spacing:.015em;line-height:1.28;font-weight:700;margin:.09em 0 .63em}
.columns,.pictures,.compare{display:grid;grid-template-columns:var(--col) var(--col);gap:var(--gap)}
.columns>div{background:var(--blue);color:white;display:flex;justify-content:space-between;align-items:center;
  border-radius:.18em .18em 0 0;padding:.46em .8em;font-weight:700}
.columns>div:last-child{background:var(--teal)}
.columns b{font-size:.88em;letter-spacing:.04em;font-weight:500}
article{margin-bottom:1.22em}
section{display:flex;justify-content:space-between;align-items:baseline;margin:.89em 0 .48em;gap:.35em}
h2{font-size:1.15em;line-height:1.33}
.num{color:var(--teal);margin-right:.5em}
.meta{font-size:.8em;color:#405965;font-weight:500;letter-spacing:.002em}
img{width:100%;display:block;height:auto}
p{color:#284754;line-height:1.6;margin-top:.42em;font-size:.95em}
.compare{margin-top:.31em;font-size:.89em}
footer{padding-top:.76em;border-top:1px solid #97aba9;display:flex;justify-content:space-between;
  align-items:baseline;color:#3a525c;line-height:1.6;font-weight:500}
h1,header,footer,.columns>div,.meta,h2,.compare>div{white-space:nowrap}
"""

def make(page,folder,out,data,index,lookup):
    slug,col,title,views=BOARDS[index]
    earlier=[lookup[INDEX[n-1]] for n,*_ in views
             if lookup[INDEX[n-1]]['recordedRevision']!=data['candidate']]
    if earlier:
        assert all(r['recordedRevision']==earlier[0]['recordedRevision'] and r['poleClearance']>=.5
                   for r in earlier)
        prior=earlier[0]['recordedRevision'][:8]
    control=slug=='hamadera'
    driving=slug.startswith('entry-')
    size=round(14+col*.014)
    gap=round(size*.86)
    pad=round(1.78*size)
    width=2*col+2*pad+gap
    page.set_viewport_size({'width':width,'height':760})
    label='主要3地点　資料に合わせた補助視点' if index==0 else f'景観比較　{index:02d} / {len(BOARDS)-1:02d}'
    lines=['<!doctype html><html lang="ja"><meta charset="utf-8"><style>'+CSS+'</style>',
           f'<body style="--size:{size}px;--col:{col}px;--gap:{gap}px;--pad:{pad}px"><main>',
           '<header><span>南海本線　なんば 〜 新今宮</span>',
           f'<small>{label}</small></header>',
           f'<h1>{title}</h1><div class="columns">']
    code=data['candidate'][:8]
    cols=[('浜寺公園 → 諏訪ノ森',code),('なんば → 新今宮',code)] if control else [
          ('公開版',data['reference'][:8]),('候補版',code)]
    for label,sha in cols:
        lines.append(f'<div>{label} <b>{sha}</b></div>')
    lines.append('</div>')
    def take(n):
        rec=lookup[INDEX[n-1]]
        return rec
    def image(rec,side,hud=False):
        path=(folder/rec['hud' if hud else 'photos'][side]).resolve()
        assert path.parent==folder/'images'
        raw=path.read_bytes()
        hashes=rec['hudHashes'] if hud else rec['match']['hashes']
        assert hashlib.sha256(raw).hexdigest()==hashes[side]
        assert list(struct.unpack('>II',raw[16:24]))==rec['pose']['px'],path
        return '<img src="data:image/png;base64,'+base64.b64encode(raw).decode()+'">'
    def short(rec):
        p=rec['pose']
        return html.escape(f"図{rec['no']:02d}　{rec['train']}　{rec['cars']}両　{clock(p['clock'])}")
    for no,name,heading,detail in views:
        a=take(no)
        assert a['name']==name
        first,last=(a,take(detail)) if control else (a,a)
        p=a['pose']
        if control:
            assert first['quality']==last['quality'] and p['px']==last['pose']['px']
            assert p['env']==last['pose']['env'] and p['mode']==last['pose']['mode']
            assert first['browser']==last['browser'] and first['tier']==last['tier']
        quality=QUALITY[a['quality']['quality']]
        px=' × '.join(map(str,p['px']))
        env=TIMES[p['env']['timeOfDay']]+'・'+WEATHER[p['env']['weather']]
        caption=f"{MODES[p['mode']]}　{env}　{quality}画質　{px} px"
        use_hud=driving and bool(a.get('hud'))
        if driving:
            assert a['key'].endswith('entry') and (use_hud or no in (97,98))
            if slug=='entry-wide':
                assert a['key']=='pc-downentry' and a['train']=='0509' and a['cars']==8
                metres=round(p['s']-a['startS'])
                heading+=f'　発車位置から{metres:,} m'
                caption+='　'+('運転情報あり' if use_hud else '景観のみ')
            detail=html.escape(f"{a['train']}列車　{a['cars']}両　{clock(p['clock'])}")+'　'+detail
        if slug=='arrival':
            assert a['key']=='photo-downphoto8' and int(p['clock'])==35239 and p['doors']=='open'
            lines.extend(['<article><section><h2>乗務中の表示</h2>',
                          '<div class="meta">09:47:19　戸開　停止誤差 +2.40 m</div></section>',
                          '<div class="pictures">',image(a,0,True),image(a,1,True),'</div></article>'])
            heading='同じ画面の景観'
        lines.extend(['<article><section>',f'<h2><span class="num">{no:02d}</span>{heading}</h2>',
                      f'<div class="meta">{caption}</div></section>',
                      '<div class="pictures">',image(first,int(control),use_hud),image(last,1,use_hud),'</div>'])
        if control:
            lines.append(f'<div class="compare"><div>{short(first)}</div><div>{short(last)}</div></div>')
        else:
            if len(earlier)!=len(views) and a['recordedRevision']!=data['candidate']:
                detail+='　※'
            lines.append(f'<p>{detail}</p>')
        lines.append('</article>')
    if earlier:
        mark='右列' if len(earlier)==len(views) else '※の右列'
        note=f'{mark}は {prior} で撮影。変更した配電柱は表示範囲外。'
    elif control:
        note='候補版同士の画質比較。場所・列車・時刻は異なる。'
    elif slug=='arrival':
        note='0509列車　8両　09:47:19　停止目標の2.40 m先'
    elif driving:
        note='TOPで乗務を選択。加減速には運転支援も使用。'
    elif slug=='rain':
        note='両列とも同じ描画倍率と天候'
    else:
        note='左右の視点・列車位置・時刻・天候・画質を照合済み'
    lines.append(f'<footer><span>{note}</span><span>原寸画像と撮影条件は比較集に収録</span></footer>')
    lines.append('</main></body></html>')
    page.set_content(''.join(lines),wait_until='load')
    result=page.evaluate("""async ()=>{
      await document.fonts.ready;
      for(const img of document.images)await img.decode();
      const over=[...document.querySelectorAll('header,footer,section,.columns>div,.compare>div,h1')]
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.textContent);
      return {width:document.body.scrollWidth,height:document.body.scrollHeight,over,count:document.images.length}
    }""")
    pairs=len(views)+int(slug=='arrival')
    assert not result['over'] and result['width']==width and result['count']==pairs*2,result
    target=out/f'{index:02d}-{slug}.png'
    page.screenshot(path=str(target),full_page=True)
    assert tuple(struct.unpack('>II',target.read_bytes()[16:24]))==(width,result['height'])
    print(target.name,width,result['height'],flush=True)

def production(page,folder,out,revision):
    """One chronological record per viewport. No cross-build camera claim."""
    labels={'top':'路線を選ぶ','menu':'なんばからサザンに乗る','closed':'戸閉を確認',
            'moving':'力行して発車','outside':'車外へ切り替え','paused':'一時停止'}
    width=1666
    page.set_viewport_size({'width':width,'height':760})
    lines=['<!doctype html><html lang="ja"><meta charset="utf-8"><style>'+CSS+
           '.mobile{display:grid;grid-template-columns:370px 370px 393px 393px;gap:20px}'+
           '.mobile h2{margin:.6em 0 .38em}</style>',
           '<body style="--size:24px;--col:783px;--gap:20px;--pad:40px"><main>',
           '<header><span>南海本線　なんば 〜 新今宮</span>',
           f'<small>通常起動　19　候補版 {revision[:8]}</small></header>',
           '<h1>配布用ビルドで、なんばから発車する</h1>']
    for w,h,keys in [(1100,650,['top','menu','moving','outside']),
                     (320,690,['closed','moving']),(393,798,['outside','paused'])]:
        d=folder/str(w)
        r=json.loads((d/'built.json').read_text())
        assert r['success'] and not r['errors'] and not r['reference'] and r['size']==[w,h]
        assert r['menu']==['namba-izumisano','southern','なんば','天下茶屋']
        assert any(a.startswith('namba-city') and s==200 for a,s in r['assets'])
        assert [s['state'] for s in r['states']]==['top','menu','dwell','closed','moving','outside','paused']
        states={s['state']:s for s in r['states']}
        assert states['closed']['doorLamp']=='戸閉' and states['closed']['notches .on']=='B4'
        assert states['moving']['notches .on']=='P3' and states['moving']['nextSta']=='新今宮'
        assert int(states['moving']['routeDistance'].split()[0])<r['departureDistance']-3
        if w==1100:
            lines.append('<section><h2>PC　1,100 × 650</h2><span>キーボード操作</span></section><article class="pictures">')
        elif w==320:
            lines.append('<section><h2>スマホ幅　320 × 690 と 393 × 798</h2><span>タッチ操作</span></section><article class="mobile">')
        for key in keys:
            raw=(d/(key+'.png')).read_bytes()
            assert struct.unpack('>II',raw[16:24])==(w,h)
            caption=(f'{w}　' if w!=1100 else '')+labels[key]
            lines.extend([f'<div><section><h2>{caption}</h2></section>',
                          '<img src="data:image/png;base64,'+base64.b64encode(raw).decode()+'"></div>'])
        if w!=320:lines.append('</article>')
    lines.extend(['<footer><span>画面幅ごとに別の乗務。時刻と列車位置は画面ごとに異なる。</span>',
                  '<span>ローカル配信　運転支援・時刻操作なし</span></footer></main></body></html>'])
    page.set_content(''.join(lines),wait_until='load')
    measured=page.evaluate("""async ()=>{
      await document.fonts.ready;
      for(const img of document.images)await img.decode();
      return [document.body.scrollWidth,document.images.length,
              [...document.querySelectorAll('section,h2,header,footer,h1')].some(el=>el.scrollWidth>el.clientWidth+1)]
    }""")
    assert measured==[width,8,False],measured
    target=out/'19-production.png'
    page.screenshot(path=str(target),full_page=True)
    print(target.name,*struct.unpack('>II',target.read_bytes()[16:24]),flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('gallery',type=Path)
    parser.add_argument('output',type=Path)
    selection=parser.add_mutually_exclusive_group()
    selection.add_argument('--production-only',type=Path,help='built.py result directory for the candidate ride sheet')
    selection.add_argument('--only',choices=[v[0]for v in BOARDS],nargs='+')
    args=parser.parse_args()
    folder=args.gallery.resolve()
    data=json.loads((folder/'shots.json').read_text())
    lookup={(r['key'],r['name']):r for r in data['frames']}
    assert len(lookup)==len(data['frames'])
    args.output.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'))
        page=b.new_page(locale='ja-JP',device_scale_factor=1)
        faults=[]
        page.on('pageerror',lambda e:faults.append(str(e)))
        page.on('request',lambda r:faults.append(r.url))
        if args.production_only:
            production(page,args.production_only,args.output,data['candidate'])
        else:
            for i,(slug,*_) in enumerate(BOARDS):
                if args.only and slug not in args.only:continue
                make(page,folder,args.output,data,i,lookup)
        b.close()
        assert not faults,faults

if __name__=='__main__':
    main()
