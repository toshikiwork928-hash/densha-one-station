import type { TrainKind } from './types';

/** 公開編成表を2026-12-20に照合。個別ページの記載順（難波方→和歌山市方）。
 * https://unyohub.2pd.jp/railroad_nankai/formations/ （下記 ID の各詳細）
 * 2026-12-07の組成例とも照合。実際の当日配車を再現するものではない。
 * https://southern-ltd-exp.hateblo.jp/entry/2026/12/07/174500 */
const ROSTER = {
  '7157F': ['7157','7887','7888','7158'],
  '7153F': ['7153','7885','7886','7154'],
  '7129F': ['7129','7873','7874','7130'],
  '7165F': ['7165','7891','7892','7166'],
  '7177F': ['7177','7897','7898','7178'],
  '7181F': ['7181','7843','7844','7182'],
  '7189F': ['7189','7847','7848','7190'],
  '7169F': ['7169','7893','7894','7170'],
  '7159F': ['7159','7960'],
  '7179F': ['7179','7965'],
  '7131F': ['7131','7953'],
  '7135F': ['7135','7954'],
  '7143F': ['7143','7956'],
  '7155F': ['7155','7959'],
} as const;
type UnitId=keyof typeof ROSTER;
export type Fleet7100Car={readonly unit:UnitId; readonly number:string};

/** 自車の候補は交通用と重ねない。番号を付けるだけで、系式・両数や自車選択を変えない。 */
const OWN4=['7157F','7153F'] as const, OWN2=['7159F','7179F'] as const;
const OTHER4=['7129F','7165F','7177F','7181F','7189F'] as const, OTHER2=['7131F','7135F','7143F','7155F'] as const;
export const usesFleet7100=(kinds:readonly TrainKind[]):boolean=>kinds.some(k=>k==='commuter-old'||k==='commuter-7100-restored');

/** 同じ列番は、時刻表による対向と接続イベントでも同じ編成候補を引く。
 * 5×4の有限キーで対応し、列番そのものをキャッシュキーにして車両メッシュを増やさない。 */
export function fleet7100Slot(identity:string):number {
  const key=identity.replace(/^(?:counter:|encounter:)+/,'').trim();
  let n=2166136261;
  for(let i=0;i<key.length;i++)n=Math.imul(n^key.charCodeAt(i),16777619);
  return (n>>>0)%(OTHER4.length*OTHER2.length);
}

/** units/kinds は既存ロジックで進行方向に整列した配列。
 * 難波方からユニットを選び、区間を逆向きに運転する場合には各ユニット内の車番も逆に並べる。 */
export function fleet7100ForFormation(units:readonly number[],kinds:readonly TrainKind[],nambaFirst:boolean,slot:number,own=false){
  const result:(readonly Fleet7100Car[]|undefined)[]=units.map(()=>undefined);
  let n4=0,n2=0,usedRestored=false;
  for(let j=0;j<units.length;j++){
    const i=nambaFirst?j:units.length-1-j,k=kinds[i],len=units[i];
    if(k!=='commuter-old'&&k!=='commuter-7100-restored')continue;
    let id:UnitId|undefined;
    if(k==='commuter-7100-restored'&&len===4&&!usedRestored){id='7169F';usedRestored=true;}
    else if(k==='commuter-old'){
      if(len===4){id=own?OWN4[n4]:n4<OTHER4.length?OTHER4[(slot+n4)%OTHER4.length]:undefined;n4++;}
      if(len===2){id=own?OWN2[n2]:n2<OTHER2.length?OTHER2[(slot+n2)%OTHER2.length]:undefined;n2++;}
    }
    if(!id)continue; // 未確認の車番や両数には架空番号を振らない。
    const numbers=ROSTER[id].map(number=>({unit:id!,number}));
    result[i]=nambaFirst?numbers:numbers.reverse();
  }
  return result;
}
