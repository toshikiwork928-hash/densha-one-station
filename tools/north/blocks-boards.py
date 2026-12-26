"""Compare unmodified Chromium output from blocks.py and review.py."""
import sys
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
before,after,up0,up1,ref,down0,down1,out=map(Path,sys.argv[1:9])
out.mkdir(parents=True,exist_ok=True)
labels='堺 七道 住ノ江 住吉大社 粉浜 岸里玉出 天下茶屋 新今宮 なんば'.split()
districts='--districts' in sys.argv
dest=Path('docs/north/districts' if districts else 'docs/north/blocks')
if '--finish-ground' in sys.argv:
    dest=Path('docs/north/ground')
def sheet(filename,title,items,w,h,cols=1,group='左  5a5a77f     /     右  地域候補'):
    if '--finish-ground' in sys.argv:filename=filename.replace('Osaka-','Osaka-Final-')
    if districts:group=group.replace('5a5a77f','公開版 77af46f')
    col=w*2+26;pitch=h+73
    page=Image.new('RGB',(col*cols+14,pitch*((len(items)+cols-1)//cols)+109),'#eff3f4')
    draw=ImageDraw.Draw(page)
    def text(x,y,label,size=23,color='#102635'):
        draw.text((x,y),label,font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',size),anchor='lt',fill=color)
    draw.rectangle((0,0,page.width,93),fill='#112937')
    text(22,16,title,32,'white');text(22,62,group+'    ・    ゲーム内の定点比較',19,'#8edfc8')
    for i,(label,src,dst) in enumerate(items):
        x=16+i%cols*col;y=106+i//cols*pitch
        text(x,y,label)
        for j,f in enumerate([src,dst]):
            img=Image.open(f)
            assert abs(img.width/img.height-w/h)<.01
            page.paste(img.resize((w,h),Image.Resampling.LANCZOS),(x+j*(w+5),y+40))
    page.save(out/f'{filename}.jpg',quality=94,subsampling=0)
    page.save(dest/f'{filename}.webp',quality=87)
def pair(label,k):
    return label,before/(k+'.jpg'),after/(k+'.jpg')
def seg(i):
    return labels[i]+' → '+labels[i+1]
if districts:
    if '--night' in sys.argv:
        sheet('Osaka-Check-393','堺 → なんば　393px　夜・雨',
              [(seg(i),up0/f'{i}-393.jpg',up1/f'{i}-393.jpg') for i in range(8)],294,639,4)
    elif '--reverse' in sys.argv:
        for tag in ['mid','arrival']:
            sheet('Osaka-Reverse-'+tag,'なんば → 堺　320px　昼・晴天　'+('中間' if tag=='mid' else '到着側'),[(labels[i+1]+' → '+labels[i],down0/f'{i}-namba-up-320-{tag}.jpg',down1/f'{i}-namba-up-320-{tag}.jpg') for i in reversed(range(8))],240,517,4)
    elif '--ground' in sys.argv:
        before,after=down0,down1
        sheet('Osaka-Ground','住ノ江〜岸里玉出　地上からの確認',
              [pair(label,key) for key,label in [('nagao','長居公園通付近'),('west','住ノ江〜住吉大社　東側'),('sumiyoshi','住吉大社〜粉浜　西側'),('junction','住吉大社〜粉浜　東側'),('kohama','粉浜〜岸里玉出　西側'),('east','粉浜〜岸里玉出　東側')]],640,360,2)
    elif '--sides' in sys.argv:
        for side,name in [('L','左'),('R','右')]:
            sheet('Osaka-Blocks-'+side,'中間の街区　堺 → なんば　'+name+'側',[pair(seg(i),str(i)+side) for i in range(8)],660,371,2)
        if '--finish-ground' in sys.argv:
            sheet('Osaka-Field','浜寺と高架沿いの街区　線路からの高さと注視方向を固定',
                  [(seg(i)+'  '+name,ref/(side+'.jpg'),after/(str(i)+side+'.jpg')) for i,side,name in [(0,'L','左'),(2,'R','右'),(3,'L','左'),(4,'R','右')]],820,461,group='左  浜寺公園〜諏訪ノ森    /    右  大阪北部')
            sys.exit()
        sheet('Osaka-Crossings','道路の実座標　上下線の共有桁・折返しと橋脚',
              [pair(label,key) for key,label in [('road','勇橋　中央側に出ていた高欄'),('pier','大和川北側　高速の合流部'),('approach','岸里玉出の南東　急角度の折り返し')]],880,495)
        sheet('Osaka-Facades','七道となんば　街路と建物の端部',
              [pair(label,key) for key,label in [('1L','七道　モール前の植栽と歩道'),('end','なんば　南側の段状の壁面')]],960,540)
        sheet('Osaka-Field','浜寺の住宅と高架沿線　同じ注視方向・高さ',
              [(seg(i)+'  '+name,ref/(side+'.jpg'),after/(str(i)+side+'.jpg')) for i,side,name in [(2,'L','左'),(3,'L','左'),(4,'R','右')]],870,489,group='左  浜寺公園〜諏訪ノ森    /    右  大阪北部')
    else:
        for width,w,h,cols,note in [(960,600,375,2,'PC　昼・晴天'),(320,240,517,4,'320px　昼・晴天'),(393,294,639,4,'393px　夜・雨')]:
            sheet('Osaka-Check-'+str(width),'堺 → なんば　'+note,[(seg(i),up0/f'{i}-{width}.jpg',up1/f'{i}-{width}.jpg') for i in range(8)],w,h,cols)
    sys.exit()
sheet('Osaka-Streets','沿線と街区　堺 → なんば　昼・晴天',[pair(seg(i),str(i)) for i in range(8)],640,360,2)
sheet('Osaka-Halls','覆屋・採光部と段状の屋上　昼・晴天',[pair(label,key) for label,key in [('天下茶屋','hallA'),('新今宮','hallB'),('なんば　天窓','sky'),('なんば　屋上緑化','garden')]],960,540)
sheet('Osaka-Reference','浜寺の公開モデルと北部　960 × 540　昼・晴天',[(label,ref/(k+'.jpg'),after/(j+'.jpg')) for label,k,j in [('街区　同じ注視距離と高さ','residential','0'),('高架沿いの住宅','residential','5'),('ホーム　同じ注視距離と高さ','roof','hallA')]],900,506,group='左  浜寺公園〜諏訪ノ森     /     右  大阪北部')
for width,w,h,cols,note in [(960,600,375,2,'PC　昼・晴天'),(320,240,517,4,'320px　昼・晴天'),(393,294,639,4,'393px　夜・雨')]:
    sheet('Osaka-Route-'+str(width),'堺 → なんば　'+note,[(seg(i),up0/f'{i}-{width}.jpg',up1/f'{i}-{width}.jpg') for i in range(8)],w,h,cols)
for tag in ['mid','arrival']:
    sheet('Osaka-Reverse-'+tag,'なんば → 堺　320px　昼・晴天　'+('中間' if tag=='mid' else '到着側'),[(labels[i+1]+' → '+labels[i],down0/f'{i}-namba-up-320-{tag}.jpg',down1/f'{i}-namba-up-320-{tag}.jpg') for i in reversed(range(8))],240,517,4)
if len(sys.argv)>9:
    adjusted=Path(sys.argv[9])
    sheet('Osaka-Shichido','七道　配置修正後の確認　昼・晴天',
          [('座面と脚、柱との間隔',adjusted/'seat.jpg',adjusted/'bench.jpg'),
           ('ホームと線路',adjusted/'platform.jpg',after/'1.jpg')],800,450,
          group='地域候補    ・    七道の専用席と駅北側')
