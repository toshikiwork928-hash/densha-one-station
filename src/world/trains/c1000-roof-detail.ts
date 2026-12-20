import type { GeoBatch } from '../batch';

// 1010編成1510号および同型1506号の斜め前写真。パンタのない先頭車で
// 写真に写る連続カバーだけ。上面の見えない機器や他車の配置は推定しない。
// https://2nd-train.net/formations/data/id/6426/
// https://blog.uswapa.com/entry/2019/12/13/233136
export function add1000TrailerCabCooler(b: GeoBatch, length: number, roof: number) {
  type P = [number,number,number];
  const half = length * .276, center = length * .007;
  const ring = (y:number,w:number,l:number): P[] => [
    [w,roof+y,center+l],[w,roof+y,center-l],[-w,roof+y,center-l],[-w,roof+y,center+l],
  ];
  const quad=(a:P,d:P,e:P,f:P,color:number)=>b.addTris('paint',[...a,...d,...e,...a,...e,...f],color);
  const shape=[ring(-.034,.90,half),ring(.016,.90,half),ring(.074,.884,half),
    ring(.321,.760,half-.265),ring(.374,.699,half-.365)];
  const colors=[0x7f8385,0xbdc0bb,0xcfcec3,0xdad9d1];
  for(let j=1;j<shape.length;j++)for(let i=0;i<4;i++){
    const n=(i+1)%4;
    quad(shape[j-1][i],shape[j-1][n],shape[j][n],shape[j][i],colors[j-1]);
  }
  quad(shape[4][0],shape[4][1],shape[4][2],shape[4][3],0xcdccc4);

  // 実写に見える通風窓は一枚の連続したカバーの側面に並ぶ。
  const pane=(side:number,z:number,w:number,a:number,d:number,c:number,lift=0)=>{
    const pos=(h:number,v:number):P=>[side*(.884 + (.760-.884)*(h-.074)/(.321-.074)+.0025+lift),roof+h,center+v];
    const lead=z+side*w/2,tail=z-side*w/2;
    quad(pos(a,lead),pos(a,tail),pos(d,tail),pos(d,lead),c);
  };
  for(const side of [-1,1])for(const f of [-.75,-.65,-.40,-.18,.10,.20,.45,.67]){
    const z=f*half;
    pane(side,z,.345,.121,.290,0x777970);
    pane(side,z,.300,.140,.276,0x454949,.0015);
    for(const h of [.17,.201,.232,.263])pane(side,z,.296,h,h+.005,0x62635d,.003);
  }
}
