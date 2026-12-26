// Keep the road sampler unchanged. Attach nearest route coordinates to every hit.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const outfile=resolve('node_modules/.cache/inspect-north-'+process.pid+'.mjs');
await build({entryPoints:['scripts/verify-road-scene.ts'],outfile,bundle:true,external:['three'],format:'esm',platform:'node',loader:{'.css':'empty'},
 plugins:[{name:'diagnose',setup(b){
  b.onLoad({filter:/verify-road-scene\.ts$/},({path})=>({loader:'ts',contents:
    ("import {sectionFrame} from '../src/world/section-frame'; import {namba} from '../src/route/routes/namba';"+readFileSync(path,'utf8')).replace('return holes.length + blocks.length;',`
      const line=Array.from({length:Math.ceil(track.length/2)},(_,i)=>track.trackAt(i*2));
      const rows=[...holes.map(point=>({point,blocker:'hole'})),...blocks].map(({point:p,blocker})=>{
        let s=0,d=Infinity;
        line.forEach((q,i)=>{const r=(p.x-q.x)**2+(p.z-q.z)**2;if(r<d){d=r;s=i*2}});
        const q=track.trackAt(s),l=(p.x-q.x)*q.rx+(p.z-q.z)*q.rz;
        return [id,s,+l.toFixed(2),+p.x.toFixed(3),+p.y.toFixed(3),+p.z.toFixed(3),p.label,blocker];
      });
      writeFileSync(process.env.OUT+'/'+id+'.json',JSON.stringify(rows));
      const northFrame=sectionFrame(namba,route)!;
      // Sample both banks of the lane in metres normal to the actual
      // road chord. A displacement along s is not perpendicular here.
      const a=track.at(northFrame.mapS(5836),northFrame.mapL(149.3),0);
      const b=track.at(northFrame.mapS(5831.7),northFrame.mapL(169.1),0);
      const dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz);
      let missing=0,blocked=0,checked=0;
      for(let k=0;k<=40;k++)for(const d of [-2,0,2]){
        const s=5836-4.3*k/40,l=149.3+19.8*k/40;
        const p=track.at(northFrame.mapS(s),northFrame.mapL(l),0);
        p.x=a.x+k/40*dx+d*dz/L;
        p.z=a.z+k/40*dz-d*dx/L;
        p.y=T.terrainY(northFrame.mapS(s),northFrame.mapL(l))+.102;
        const y=road.at(p,.45);checked++;
        if(y===undefined)missing++;
        else if(clearance.find({...p,y,label:'Tamade east'}))blocked++;
      }
      console.log('Tamade east',id,JSON.stringify({checked,missing,blocked}));
      const tamade=missing+blocked;
      checked=missing=blocked=0;
      for(const lane of [0,1])for(let k=0;k<=74;k++){
        const l=k*.5-6;
        const center=t=>track.at(northFrame.mapS(lane?3721.1+(t-1.7)*(t<1.7?18.6/32.4:57.5/121.6):3716.9+(t+32.1)*46/97.3),northFrame.mapL(t),0);
        const u=center(l-.1),v=center(l+.1),dx=v.x-u.x,dz=v.z-u.z,L=Math.hypot(dx,dz);
        for(const d of [-2,0,2]){
          const p=center(l);
          p.x+=d*dz/L;p.z-=d*dx/L;
          p.y=T.terrainY(northFrame.mapS(3731.5),northFrame.mapL(l))+.102;
          const y=road.at(p,.45); checked++;
          if(y===undefined)missing++;
          else if(clearance.find({...p,y,label:'Nagai'}))blocked++;
        }
      }
      console.log('Nagai',id,JSON.stringify({checked,missing,blocked}));
      const nagai=missing+blocked;
      checked=missing=blocked=0;
      // Independent ground-truth points, even when a road was clipped
      // before entering the road mesh sampler.
      for(const line of [
        [[3743.9,25.9],[3767.6,24.7],[3818.3,26.5],[4050.5,23.2],[4189.2,28]],
        [[5592.3,20.9],[5518.2,21.3],[5404.3,26],[5297.2,22.1]],
        [[5445.6,24.2],[5407.6,38.3]]
      ])for(let i=1;i<line.length;i++){
        const [s0,l0]=line[i-1],[s1,l1]=line[i],steps=Math.ceil(Math.hypot(s1-s0,l1-l0)/.5);
        for(let j=0;j<=steps;j++){
          const s=northFrame.mapS(s0+(s1-s0)*j/steps),l=northFrame.mapL(l0+(l1-l0)*j/steps);
          const p=track.at(s,l,0);p.y=T.terrainY(s,l)+.09;
          let y=road.at(p,.45);checked++;
          // At a terminal edge, allow 1 mm for the Float32 vertex
          // round trip at kilometre-scale coordinates. Log every use.
          if(y===undefined&&(j===0||j===steps)){
            const t=(j===0?1:-1)*.001/Math.hypot(s1-s0,l1-l0);
            const q=track.at(northFrame.mapS((j===0?s0:s1)+t*(s1-s0)),northFrame.mapL((j===0?l0:l1)+t*(l1-l0)),0);
            q.y=p.y;
            y=road.at(q,.45);
            console.log('Endpoint 1mm',id,s,l,y);
          }
          if(y===undefined){console.log('Side missing',id,s,l,j,steps);missing++;}
          else if(clearance.find({...p,y,label:'East street'}))blocked++;
        }
      }
      console.log('Side roads',id,JSON.stringify({checked,missing,blocked}));
      return holes.length+blocks.length+tamade+nagai+missing+blocked;`)}));
 }}]});
await import(outfile);
