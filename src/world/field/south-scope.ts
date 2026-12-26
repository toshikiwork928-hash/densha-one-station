import type { Route } from '../../route/types';

const names=new Set('泉佐野 羽倉崎 吉見ノ里 岡田浦 樽井 尾崎 鳥取ノ荘 箱作 淡輪 みさき公園 孝子 和歌山大学前 紀ノ川 和歌山市 和歌山港 りんくうタウン 関西空港'.split(' '));
export function southName(name:string){return names.has(name)}

export function litConcourse(route:Route,name:string){
  return southName(name)&&!!releaseExtent(route)&&name!=='紀ノ川'&&name!=='和歌山市';
}

export function releaseExtent(route:Route){
  const selected=route.stations.filter(s=>southName(s.name));
  if(selected.length<2)return;
  return {from:selected[0].platform.from,to:selected.at(-1)!.platform.to};
}
