/**
 * 通常試走の非圧縮PNGと ride.jsonl を照合。PC幅・軽量横・軽量縦、倍率1用。
 * node scripts/compare-9000-rides.cjs output/summary pc=output/pc phone=output/phone
 */
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const sharp = require(require.resolve('sharp',{paths:[path.resolve(process.env.QA_TOOLS || '.')]}));
const [out,...cases] = process.argv.slice(2);
const ride = ['run mode viewport quality weather formation coarse shadows line service stage from to selected_start capture camera eye_x eye_y eye_z view_dx view_dy view_dz vertical_fov clock state station platform doors door_timer_s open_L open_R moving_L moving_R vehicle_numbers notch notch_hud kmh speed_limit_kmh signal distance_m track_m from_departure_m stop_error_m delay_s notch_at_stop jolt ats counter_id counter_kmh counter_delta_m counter_body_gap_m counter_visible_roster counter_phase counter_station counter_open_L counter_open_R wiper_on wiper_phase wiper_angle_rad frame calls triangles cached_assets retries errors context_lost'.split(' ')];
const meter = ['run capture kmh needle_kmh delta_kmh pixels center_x center_y angle_from_zero cab_kmh cab_delta_kmh cab_pixels cab_angle_from_zero'.split(' ')];
const clock = seconds => new Date(Math.round(seconds*1000)).toISOString().slice(11,23);
const short = s => ({'commuter-9000':'9000','commuter-new':'8300','southern-12000':'12000'})[s] || s;

// 停車画面の橙色の軸から中心と外径を決める。横持ちは案内パネル幅により軸が横に移動する。
// 画面の軸を検出した後、針の色の重心を求める。ゲーム内の速度は画素の選別には使わない。
async function readNeedle(file,w,h,desk) {
  const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,w); assert.equal(info.height,h);
  let [cx,cy,size]=({1280:[1103,611,190],844:[617,312,140],393:[96,758,160]})[w];
  if (w===844) {
    let best=-1;
    for(let c=515;c<=660;c++) {
      let score=0;
      for(let y=cy-4;y<cy+4;y++) for(let x=c-4;x<c+4;x++) {
        const i=(y*w+x)*3;
        if(Math.hypot(x+.5-c,y+.5-cy)<=4 && data[i]>=170 && Math.abs(data[i+1]-176)<82 && Math.abs(data[i+2]-46)<38)
          score+=data[i]+data[i+1]-data[i+2];
      }
      if(score>best){cx=c; best=score;}
    }
  }
  const r=.39*size;
  let X=0,Y=0,pixels=0;
  for(let y=Math.floor(cy-r);y<cy+r;y++) for(let x=Math.floor(cx-r);x<cx+r;x++){
    const dx=x+.5-cx,dy=y+.5-cy,q=Math.hypot(dx,dy)/size,i=(y*w+x)*3;
    if(q<.09||q>.375||data[i]<250||Math.abs(data[i+1]-176)>=6||Math.abs(data[i+2]-46)>=8)continue;
    X+=dx; Y+=dy; pixels++;
  }
  // 速度計はゼロが135度、270度で140km/h。線区最高速度が100km/hを上回る試走に限る。
  const a=Math.atan2(Y,X)*180/Math.PI-135;
  const deg=a < -3 ? a+360 : a;
  return {cx,cy,pixels,deg,estimated:deg/270*140,cab:desk?readDesk(data,w):null};
}

// 春木下りの6両は運転台の黒い針も見える。針の色は駅の照明で変わる。
// 画面上の暗い青灰色の画素の主軸を求め、重心から遠い側を針先とする。
// 車体の揺れで軸の中心が動くため、cx・cyは探索範囲の中心にだけ使う。
function readDesk(data,w) {
  const [cx,cy,r]=w===1280?[617,627,62]:[409,340,34];
  const points=[],half=Math.floor(1.4*r);
  const matches=(i,a,b,c)=>Math.abs(data[i]-a)<=1&&Math.abs(data[i+1]-b)<=1&&Math.abs(data[i+2]-c)<=1;
  let sx=0,sy=0;
  for(let y=cy-r-5;y<cy+r+5;y++)for(let x=cx-half;x<cx+half;x++){
    const i=(y*w+x)*3;
    if(!matches(i,19,23,26)&&!matches(i,24,29,32))continue;
    points.push([x,y]);sx+=x;sy+=y;
  }
  const n=points.length;
  assert(n>=30,'運転台の速度計の針が見つからない');
  const offsets=points.map(([x,y])=>[x-sx/n,y-sy/n]);
  let xx=0,yy=0,xy=0;
  for(const [x,y] of offsets){xx+=x*x;yy+=y*y;xy+=x*y;}
  const a=.5*Math.atan2(2*xy,xx-yy);
  const along=offsets.map(([x,y])=>x*Math.cos(a)+y*Math.sin(a));
  const sign=Math.max(...along) < -Math.min(...along) ? -1 : 1;
  const raw=Math.atan2(sign*Math.sin(a),sign*Math.cos(a))*180/Math.PI-135;
  const deg=raw< -25?raw+360:raw;
  // 運転台のアナログ計は最大120 km/h。画面上の傾きは補正せず、差をそのまま記録。
  return {pixels:n,deg,estimated:deg/270*120};
}

async function collect(name,dir) {
  const lines=fs.readFileSync(path.join(dir,'ride.jsonl'),'utf8').trim().split('\n').map(x=>JSON.parse(x));
  const all=event=>lines.filter(x=>x.event===event);
  const start=all('start')[0],sel=all('selection')[0],result=lines.at(-1);
  assert.equal(result.event,'PASS',name);
  assert(!all('FAIL').length && !result.errors.length);
  const {width:w,height:h}=start, retries=all('retry').length;
  const formation=sel.units.map((n,i)=>short(sel.kinds[i]??sel.kinds[0])+'('+n+')').join(' + ');
  const expectedDoors=sel.units.flatMap((n,i)=>sel.kinds[i]==='southern-12000'?[1,2,2,1]:Array(n).fill(4));
  const seen=new Map(), errors=[],cabErrors=[];
  for(const f of all('frame')) {
    const file=path.join(dir,f.name+'.png');
    assert(!seen.has(f.name) && fs.existsSync(file),name+'/'+f.name);
    seen.set(f.name,f);
    const opened=side=>f.cars.reduce((n,c)=>n+c[side],0),moving=side=>f.cars.filter(c=>c.moving===side).length;
    const left=opened('L'),right=opened('R');
    assert.equal(f.cars.length,expectedDoors.length);
    const notch=f.notch;
    assert.equal(f.hud.notch,notch===-9?'EB':notch<0?'B'+(-notch):notch>0?'P'+notch:'N');
    assert(!f.lost && (!left||!right) && (!(left||right)||f.v===0));
    if(f.state==='run')assert(!left&&!right&&!moving('L')&&!moving('R'));
    if(['08-open','09-platform','22-arrival','23-arrival-platform','24-arrival-exterior'].includes(f.name)) {
      assert.equal(f.platform,left?'L':'R');
      assert.deepEqual(f.cars.map(c=>c[f.platform]),expectedDoors,name+'/'+f.name);
    }
    if(['10-closing','25-close'].includes(f.name))assert(f.v===0 && f.doors==='closing' && moving(f.platform)===f.cars.length);
    const stop=f.stops.at(-1)??{}, c=f.counter??{}, gap=c.gap?.length?Math.min(...c.gap):null;
    const otherOpen=side=>c.stand?.cars.reduce((n,v)=>n+v[side],0);
    if(f.name==='16-pass')assert(c.id===(start.meet??'2194') && f.kmh>0 && c.kmh>0 && c.d<0 && gap!=null && gap<1 && f.groups.length);
    if(f.name==='16-station'||f.name==='17-joined'){
      assert(c.id==='2132' && f.kmh>0 && c.kmh===0 && c.d<0 && gap!=null && gap<1);
      assert(c.stand.phase==='stopped' && c.stand.station==='春木');
      assert.equal(c.stand.cars.map(v=>v.n).join(' '),'9501 9001 9002 9502 9509 9009 9010 9510');
      assert(c.stand.cars.every(v=>v.L===4 && !v.R && !v.moving));
    }
    if(c.stand && c.kmh>0)assert(c.stand.cars.every(v=>!v.L && !v.R && !v.moving));
    if(start.meet==='2132' && f.name==='22-arrival'){
      assert(c.id==='2132' && c.stand?.phase==='cruise' && c.kmh>0);
      assert.equal(c.stand.cars.map(v=>v.n).join(' '),'9501 9001 9002 9502 9509 9009 9010 9510');
    }
    if(f.name==='22-arrival')assert(stop.kind==='stop' && Math.abs(stop.err)<5);
    if(f.name==='26-closed')assert(f.doors==='closed' && !left && !right);
    ride.push([name,start.fast?'quick':'buttons',w+'x'+h,sel.quality,sel.settings.weather,formation,+sel.coarse,+sel.shadows,
      sel.route,sel.svc,sel.stage,sel.from,sel.to,clock(sel.start),f.name,f.camera,...f.view,...f.look,f.fov,clock(f.clock),
      f.state,f.station,f.platform,f.doors,Math.max(0,f.closing),left,right,moving('L'),moving('R'),
      f.cars.map(x=>x.n||'-').join(' '),f.notch,f.hud.notch,f.kmh,f.limit,f.signal,f.d,f.s,f.s-seen.get('07-cab').s,
      stop.err,stop.delay,stop.notchAtStop,stop.jolt,f.ats,
      c.id,c.kmh,c.d,gap,f.groups.map(g=>g.join(' ')).join(' / '),c.stand?.phase,c.stand?.station,otherOpen('L'),otherOpen('R'),
      f.wiper,f.pose?.phase,f.pose?.angle,
      f.frame,f.draws,f.triangles,result.loadedFromCache,retries,result.errors.length,+f.lost]);
    if(f.camera==='cab' && sel.kinds[0]==='commuter-9000' && ['airport','express'].includes(sel.svc)) {
      const desk=w>h && sel.from==='春木' && sel.route==='namba-izumisano' && sel.units[0]===6;
      const m=await readNeedle(file,w,h,desk),error=m.estimated-f.kmh;
      assert(m.pixels>=24 && Math.abs(error)<1.2,name+'/'+f.name+' '+JSON.stringify(m));
      errors.push(Math.abs(error));
      const cabError=m.cab?m.cab.estimated-f.kmh:null;
      if(cabError!==null) {
        assert(Math.abs(cabError)<2,name+'/'+f.name+' 運転台 '+JSON.stringify(m.cab));
        cabErrors.push(Math.abs(cabError));
      }
      meter.push([name,f.name,f.kmh,m.estimated,error,m.pixels,m.cx,m.cy,m.deg,
        m.cab?.estimated,cabError,m.cab?.pixels,m.cab?.deg]);
    }
  }
  const required=['07-cab','08-open','09-platform'];
  if(start.rain) {
    const a=seen.get('07-cab'),b=seen.get('07-wiper');
    assert(a?.wiper&&b?.wiper && a.v===0 && b.v===0);
    assert(Math.abs(a.pose.angle-b.pose.angle)>.005,name+' ワイパーの角度');
  }
  if(start.platformRoll) {
    const fixed=seen.get('09-platform').view;
    for(const d of [19,31,50,86,103]) {
      const f=seen.get('13-platform-'+d);
      assert(f && f.camera==='ホーム定点' && f.state==='run' && f.kmh>0);
      assert(Math.hypot(...f.view.map((x,i)=>x-fixed[i]))<.001,name+' platform camera moved');
    }
  }
  required.push('10-closing','11-depart','13-coast','19-brake','21-stop-guide','22-arrival','23-arrival-platform','24-arrival-exterior');
  if(start.meet==='2132'||(start.meet==='2137'&&start.form==='same'))required.push('17-chase','17-platform');
  if(start.meet==='2132')required.push('16-station','17-pass-exterior','17-joined');
  else if(['airport','express'].includes(sel.svc))required.push('16-pass','17-pass-exterior');
  else required.push('14-route','17-run-exterior');
  required.forEach(k=>assert(seen.has(k),name+' missing '+k));
  const stop=seen.get('22-arrival')?.stops.at(-1);
  console.log(name,formation,seen.size,retries,'stop',stop?.err.toFixed(3),stop?.delay.toFixed(3),'meter',errors.length,
    errors.length?Math.max(...errors).toFixed(3):'-','cab',cabErrors.length,cabErrors.length?Math.max(...cabErrors).toFixed(3):'-');
}

async function run() {
  assert(out && cases.length);
  const names=new Set();
  for(const arg of cases) {
    const i=arg.indexOf('='),name=arg.slice(0,i);
    assert(i>0 && !names.has(name));
    names.add(name);
    await collect(name,arg.slice(i+1));
  }
  fs.mkdirSync(out,{recursive:true});
  const cell=v=>{
    const s=String(typeof v==='number'?Number(v.toFixed(3)):(v??''));
    return /[",\n\r]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
  };
  for(const [key,rows] of Object.entries({ride,meter})) {
    assert(rows.every(r=>r.length===rows[0].length));
    fs.writeFileSync(path.join(out,key+'.csv'),rows.map(r=>r.map(cell).join(',')).join('\n')+'\n');
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
