/** Platform-local metres. The bezel extends 1.77 m from the centre. */
export function boardBays(len:number,roof:number,pitch:number,offset:number,
                          rinku=false,openings:readonly {z:number;depth:number}[]=[]){
  const posts:number[]=[];
  if(rinku)for(let z=-78;z<=78;z+=12)posts.push(z);
  else for(let z=-roof/2+4;z<=roof/2-4;z+=pitch)posts.push(z);
  const vending=[-roof/2+3,roof/2-14];
  const boards:number[]=[];
  for(const side of [-1,1]){
    const wanted=rinku?side*60:side*offset;
    const candidates=Array.from({length:Math.ceil(len*2)},(_,i)=>wanted+(i%2?1:-1)*Math.ceil(i/2)*.5);
    const pos=candidates.find(z=>z*side>10&&Math.abs(z)<=len/2-2&&
      posts.every(p=>Math.abs(p-z)>2.35)&&vending.every(p=>Math.abs(p-z)>2.42)&&
      openings.every(o=>Math.abs(o.z-z)>o.depth/2+1.9));
    if(pos!==undefined)boards.push(pos);
  }
  return {posts,boards};
}
