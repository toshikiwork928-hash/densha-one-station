/** 固定撮影の抜粋。外部のsharpを使用。転載画像・テクスチャの入力は含めない。 */
const path=require('node:path');
const fs=require('node:fs');
const sharp=require(require.resolve('sharp',{paths:[path.resolve(process.env.QA_TOOLS||'.')]}));
const source=process.env.QA_OUT||'node_modules/.cache/fleet-captures';
const target=process.env.QA_PLATES||'docs/fleet/assets';
const report=JSON.parse(fs.readFileSync(path.join(source,'report.json'),'utf8'));
const table=[
  ['8300','7100','7169','50000','2300'],
  ['10000','9000','12000','8000','1000'],
  ['2000','6300','30000','jr225','jr281'],
];
const headers=['前位側面 A','前位側面 B','前面','後面','後位側面 B'];
const w=[690,690,177,177,690],left=[157,851,1545,1726,1907];
const names={'7169':'7100 復元','jr225':'JR 225','jr281':'JR 281'};
async function sheet(ids,index) {
  const width=2614,height=126+ids.length*203;
  const layers=[],notes=[];
  const put=(x,y,size,text,fill='#123750')=>notes.push(
    '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'">'+text+'</text>');
  put(20,46,33,'収録車両の外観調査　'+(index+1)+' / '+table.length);
  put(1860,45,23,'dfd9109　・　車体長 1,120 px の原図を縮小　・　中画質');
  headers.forEach((t,j)=>put(left[j]+5,94,23,t));
  for(const [i,id] of ids.entries()){
    const form=report.forms.find(f=>f.id===id);
    const last=form.units[0];
    const y=110+i*203;
    put(18,y+86,24,names[id]||id);
    put(18,y+122,20,last+'両','#4d6d7e');
    const ends=['1-a','1-b','front','rear',last+'-b'];
    for(const [j,suffix] of ends.entries()){
      const file=path.join(source,id+'-'+suffix+'.png');
      const input=await sharp(file).resize(w[j],198,{fit:'contain',background:'#e4eaee'}).png().toBuffer();
      layers.push({input,left:left[j],top:y});
    }
  }
  const label=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height
    +'"><g font-family="Noto Sans CJK JP, sans-serif">'+notes.join('')+'</g></svg>');
  await sharp({create:{width,height,channels:3,background:'#f7f9fb'}})
    .composite([{input:label,left:0,top:0},...layers]).webp({quality:90}).toFile(path.join(target,'audit-'+(index+1)+'.webp'));
}
fs.mkdirSync(target,{recursive:true});
(async()=>{for(const [i,ids] of table.entries())await sheet(ids,i);})().catch(e=>{console.error(e);process.exitCode=1;});
