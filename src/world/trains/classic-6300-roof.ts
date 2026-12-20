import type { adder } from './common';
import type { GeoBatch } from '../batch';

// A photograph of the 6300 cab roof shows a low, round-shouldered unit in
// front of the raised pantograph. This is the nose-end unit only. The other
// coolers retain their existing layouts and variants.
// Source: https://note.com/coupy1xb/n/nd79261bf1675 (6300-series roof photos).
export function add6300NoseCooler(b:GeoBatch,add:ReturnType<typeof adder>,z:number,roof:number) {
  const panels = (w:number,d:number,r:number,y:number) => {
    const p:number[][]=[];
    for(let q=0;q<4;q++)for(let i=0;i<=4;i++){
      const a=(q+i*.25)*Math.PI*.5;
      p.push([(q===0||q===3?1:-1)*(w*.5-r)+r*Math.cos(a),roof+y,
        z+([1,1,-1,-1][q])*(d*.5-r)+r*Math.sin(a)]);
    }
    return p;
  };
  const rings=[
    panels(1.40,1.38,.09,.012),
    panels(1.35,1.34,.09,.045),
    panels(1.35,1.34,.09,.205),
    panels(1.30,1.29,.085,.278),
    panels(1.20,1.20,.078,.309),
  ];
  for(let row=1;row<rings.length;row++){
    const a=rings[row-1],c=rings[row],pos:number[]=[];
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length;
      for(const p of [a[j],c[j],c[k],a[j],c[k],a[k]])pos.push(...p);
    }
    b.addTris('paint',pos,[0,0x92999e,0xb5bbbe,0xc5c9ca,0xd2d4d3][row]);
  }
  // 実車の取付フランジは屋根に接している。曲面より上で終わると、
  // 横から見たときに先頭クーラー下へ光が抜けるので下端だけ延長。
  const bottom=panels(1.40,1.38,.09,-.090), flange=rings[0], plinth:number[]=[];
  for(let j=0;j<bottom.length;j++){
    const k=(j+1)%bottom.length;
    for(const p of [bottom[j],flange[j],flange[k],bottom[j],flange[k],bottom[k]])plinth.push(...p);
  }
  b.addTris('paint',plinth,0x878d90);
  const cap=rings.at(-1)!,top:number[]=[];
  for(let i=0;i<cap.length;i++)top.push(0,roof+.309,z,...cap[(i+1)%cap.length],...cap[i]);
  b.addTris('paint',top,0xd2d4d3);
  for(const x of [-1,1])for(const dz of [-.38,.38]){
    add(x*.674,roof+.130,z+dz,.018,.139,.33,0x3e4346);
    for(const y of [.105,.144])add(x*.686,roof+y,z+dz,.012,.012,.31,0x676d6f);
  }
}
