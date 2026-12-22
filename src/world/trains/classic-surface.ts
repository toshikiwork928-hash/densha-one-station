// Original procedural artwork. Retains the original boards, number sheets and
// passenger openings; never bakes a photograph, third-party texture or letters onto mirrored sides.
import type { SheetMaps } from './common';
import { Y0 } from './common';
import { HW,YTOP,paintCommuterSide } from './commuter';
import { paint7100Cab } from './c7100-cab';
import { BLUE_7100, FRONT_BLUE_7100, paint7100Side } from './c7100-side';
import type { ClassicVariant } from './classic-body';
import { CLASSIC_WINDSCREENS, classicDoorStations, classicSideWindows } from './classic-windows';

type Ink=CanvasRenderingContext2D;
function pane(c:Ink,x:number,y:number,w:number,h:number,r:number,seed:number,cab:number|null){
  const box=(xx:number,yy:number,ww:number,hh:number,col:string)=>{
    c.fillStyle=col;c.fillRect(xx,yy,ww,hh);
  };
  c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();
  c.translate(x,y);c.scale(w,h);
  // A distant lit window seen through a dim interior, with a different
  // inner outline from the window in front. No assumed view outside.
  const grad=c.createLinearGradient(0,.04,.22,1);
  const front=cab!==null;
  grad.addColorStop(0,front?'#4d605c':'#637976');
  grad.addColorStop(.42,front?'#76847a':'#7b8a80');
  grad.addColorStop(.65,front?'#636f66':'#69786b');
  grad.addColorStop(1,front?'#303e3d':'#394d49');
  c.fillStyle=grad;c.fillRect(0,0,1,1);
  const shift=(seed%4)*.044;
  if(front){
    box(0,0,1,.13,'rgba(30,38,38,.58)');
    // Different real spaces behind each pane: control stand, gangway and
    // opposite crew position. One set of three identical receding rectangles
    // reads like three extra panes stuck to the outside.
    if(cab===-1){
      const side=c.createLinearGradient(0,0,.62,.44);
      side.addColorStop(0,'#7f9690');side.addColorStop(1,'#536a65');
      c.fillStyle=side;c.fillRect(0,.13,.34,.53);
      box(.335,.1,.045,.7,'#414e49');box(.39,.13,.14,.48,'#596758');
      c.fillStyle='#36423d'; c.beginPath();c.roundRect(.64,.38,.215,.44,.065);c.fill();
      box(.74,.76,.047,.18,'#404941');
      c.fillStyle='#43534e';c.beginPath();c.moveTo(-.05,.70);c.lineTo(.45,.68);c.lineTo(1,.83);c.lineTo(1,1);c.lineTo(0,1);c.fill();
      box(.09,.60,.17,.12,'#38433e');box(.103,.615,.139,.083,'#7d8b81');
      box(.34,.648,.098,.075,'#38423e'); box(.35,.659,.075,.040,'#70827e');
    } else if (cab===0){
      // Through-door view, offset jamb and rear glazing at another depth.
      box(0,.13,1,.78,'#44514b');box(.15,0,.063,.93,'#38423d');
      box(.47,.16,.43,.49,'#657d75');box(.68,.14,.027,.53,'#40534d');
      box(.455,.49,.448,.030,'#42514b');box(.88,.14,.033,.74,'#525d51');
    } else {
      // Passenger-side partition and handle, not a second driver's desk.
      box(0,.12,.56,.54,'#718980');box(.545,.11,.035,.69,'#52625a');
      box(.60,.13,.38,.57,'#526257');box(.78,.32,.097,.18,'#737b69');
      box(.024,.73,.93,.055,'#617167');box(.052,.784,.91,.17,'#434f49');
    }
    // Long reflected roof light and platform window; the tint follows the
    // angle of the pane and does not obscure the wiper or interior silhouettes.
    const reflection=c.createLinearGradient(0,0,.77,.68);
    reflection.addColorStop(0,'rgba(213,227,222,.39)');
    reflection.addColorStop(1,'rgba(156,188,179,.10)');
    c.fillStyle=reflection;c.beginPath();c.moveTo(0,.04);c.lineTo(1,.04);
    c.lineTo(1,cab===0?.36:.53);c.lineTo(0,cab===0?.63:.36);c.closePath();c.fill();
  }else{
    box(.04+shift,.18,.86-shift,.50,'rgba(50,65,57,.46)');
    box(.07+shift,.23,.77-shift,.38,'rgba(143,154,133,.55)');
    box(.29+shift,.19,.032,.44,'rgba(59,72,63,.62)');
    box(0,.12,1,.054,'rgba(193,190,158,.30)');
    box(.82-shift,0,.021,.76,'rgba(208,210,183,.45)');
    box(0,.81,1,.12,'rgba(52,66,65,.72)');
  }
  // One broad soft highlight, not identical diagonal stripes on every pane.
  const shine=c.createLinearGradient(0,0,.90,.66);
  shine.addColorStop(0,'rgba(195,215,214,.22)');shine.addColorStop(.43+shift,'rgba(206,220,213,.16)');
  shine.addColorStop(.51+shift,'rgba(199,220,214,.05)');shine.addColorStop(1,'rgba(70,98,92,.04)');
  c.fillStyle=shine;c.fillRect(0,0,1,1);
  box(0,.0,1,.04,'rgba(20,34,33,.64)');box(0,.965,1,.035,'rgba(26,37,34,.72)');
  c.restore();
}
export function paintClassicFace(v:ClassicVariant,n?:string):SheetMaps {
  const m=paint7100Cab(HW,YTOP,v==='7169F',v==='6300'?'':n??(v==='7169F'?'7169':'7157'),v==='6300');
  const ca=m.map.image as HTMLCanvasElement,c=ca.getContext('2d')!,w=ca.width,h=ca.height;
  const X=(u:number)=>(HW-u)/(2*HW)*w,Y=(y:number)=>(YTOP-y)/(YTOP-Y0)*h;
  if(v==='6300'){
    // The new pressed profiles supply the six flutes in relief. Remove the
    // old painted surrogate here so it cannot read as a second set of ribs.
    c.fillStyle=BLUE_7100;
    for(const [l,r] of [[-HW,-.47],[.47,HW]])c.fillRect(X(r),Y(FRONT_BLUE_7100[1]),X(l)-X(r),Y(FRONT_BLUE_7100[0])-Y(FRONT_BLUE_7100[1]));
    // The stainless cars carry raised metallic numerals on a blue metal plate.
    c.fillStyle=BLUE_7100;c.fillRect(X(.248),Y(1.982),X(-.248)-X(.248),Y(1.789)-Y(1.982));
    c.font='600 '+(h*.057)+'px serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#687073';c.fillText(n??'6301',X(0)+1,Y(1.881)+1);
    c.fillStyle='#bec4c4';c.fillText(n??'6301',X(0),Y(1.889));
  }
  if(v==='6300'){
    // A smooth pressed collar reflects a light streak as the camera moves.
    // Alter only roughness/metalness, never paint a stripe onto the photograph's position.
    const rm=(m.rm.image as HTMLCanvasElement).getContext('2d')!;
    for(const sign of [-1,1]){
      const inX=X(sign*1.214),outX=X(sign*HW),grad=rm.createLinearGradient(inX,0,outX,0);
      grad.addColorStop(0,'rgba(0,70,175,0)');grad.addColorStop(.42,'rgba(0,52,194,.88)');
      grad.addColorStop(1,'rgba(0,56,196,.90)');
      rm.fillStyle=grad;rm.fillRect(Math.min(inX,outX),Y(3.42),Math.abs(outX-inX),Y(1.97)-Y(3.42));
    }
  }
  for(const {centre,half,bottom,top,radius} of CLASSIC_WINDSCREENS){
    const x=X(centre+half),y=Y(top),pw=X(centre-half)-x,ph=Y(bottom)-y;
    const side=Math.sign(centre);
    pane(c,x,y,pw,ph,radius*h/3,side+1,side);
    // This is the same aperture as the base mask, with no independent edge.
    const rm=(m.rm.image as HTMLCanvasElement).getContext('2d')!;
    rm.fillStyle='rgb(0,101,12)';rm.beginPath();rm.roundRect(x,y,pw,ph,radius*h/3);rm.fill();
  }
  // Roof cap shades the front crown, waist rolls into a distinct floor line.
  for(const [y0,y1,a] of [v==='6300'?[3.47,3.72,.040]:[3.52,3.72,.12],[Y0,1.18,.17]]){
    const g=c.createLinearGradient(0,Y(y0),0,Y(y1));
    g.addColorStop(0,'rgba(34,37,34,'+a+')');g.addColorStop(1,'rgba(34,37,34,0)');
    c.fillStyle=g;c.fillRect(0,Y(y1),w,Y(y0)-Y(y1));
  }
  m.rm.needsUpdate=m.map.needsUpdate=true;return m;
}
export function paintClassicSide(v:ClassicVariant,len:number,head:boolean,open=false):SheetMaps {
  const ss=v==='6300',green=v==='7169F',m=ss?paintCommuterSide('old',len,head,open,true):paint7100Side(len,YTOP,head,open,green);
  const ca=m.map.image as HTMLCanvasElement,c=ca.getContext('2d')!,w=ca.width,h=ca.height;
  const X=(z:number)=>(z/len+.5)*w,Y=(y:number)=>(YTOP-y)/(YTOP-Y0)*h;
  if(ss&&head){
    const rm=(m.rm.image as HTMLCanvasElement).getContext('2d')!,a=X(-len/2),b=X(-len/2+.27);
    const edge=rm.createLinearGradient(a,0,b,0);
    edge.addColorStop(0,'rgba(0,56,196,.90)');edge.addColorStop(.75,'rgba(0,59,193,.72)');
    edge.addColorStop(1,'rgba(0,69,192,0)');
    rm.fillStyle=edge;rm.fillRect(a,Y(3.42),b-a,Y(1.97)-Y(3.42));m.rm.needsUpdate=true;
  }
  const doors=classicDoorStations(len,head,ss),wins=classicSideWindows(len,head,open,ss);
  // Broad baked shading keeps rolled lower body visible on a phone with no
  // dynamic shadows. Applies across (not instead of) the existing livery.
  const floor=c.createLinearGradient(0,Y(1.34),0,Y(Y0));floor.addColorStop(0,'rgba(50,52,45,0)');floor.addColorStop(1,'rgba(50,52,45,.20)');
  c.fillStyle=floor;c.fillRect(0,Y(1.34),w,Y(Y0)-Y(1.34));
  for(let i=0;i<wins.length;i++){
    const {kind,centre,half,bottom,top,radius}=wins[i];
    if(kind==='crew')continue; // Narrow crew-doors have no passenger-seat reflection.
    const x=X(centre-half),y=Y(top),ww=X(centre+half)-x,hh=Y(bottom)-y;
    pane(c,x,y,ww,hh,radius*h/3,i,null);
    c.fillStyle='rgba(210,212,202,.78)';
    c.fillRect(x+1,Y(bottom)-.10,ww-2,1.15);
    // The same lower sash rail on both series, never on the door windows.
    if(kind==='saloon') {c.fillStyle='rgba(96,111,102,.64)';c.fillRect(x+1,Y(bottom+.115),ww-2,1.33);}
  }
  if(open) for(const z of doors){
    // A glimpse of the far wall beyond an open threshold, drawn behind the edges.
    const x=X(z-.46),y=Y(2.78),ww=X(z+.46)-x,hh=Y(1.44)-y;
    c.save();c.beginPath();c.rect(x,y,ww,hh);c.clip();
    c.fillStyle='#525952';c.fillRect(x,y,ww,hh);
    c.fillStyle='#687067';c.fillRect(x+.04*ww,y+.08*hh,.85*ww,.45*hh);
    c.fillStyle='#81867a';c.fillRect(x+.08*ww,y+.11*hh,.39*ww,.33*hh);
    c.fillStyle='#424a46';c.fillRect(x,y+.71*hh,ww,.21*hh);
    c.fillStyle='#aba998';c.fillRect(x+.80*ww,y,1.5,hh);
    c.restore();
  }
  m.map.needsUpdate=true;return m;
}
