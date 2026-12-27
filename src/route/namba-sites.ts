// Visual footprints only, in canonical 堺→なんば metres. The transverse
// line is background scenery. No player or AI path uses these coordinates.
export const JR_CROSSING = {
  s0:8530, angle:93*Math.PI/180, half:400, deckTop:6.6, railTop:7.07,
  hw:10.5, hwSta:14.2, sta:{t0:60,t1:220}, gapFrom:-28, gapTo:44,
};

// Visual edges shared by the structures and exterior views.
export const NAMBA_HALL_EDGE = 9760;
// Western setback between the roof plant and the outside platform.
export const NAMBA_WEST_EAVE = { from:9820, lat:-8.86 };
export const NAMBA_FAN_START = 9426;
export const IMAMIYA_LOOP_AXIS = 9093.3;

// Use short steps to follow the rail corridor. Leave the public streets
// beneath the elevated spans and the roads along its two outside edges.
function crossingFootprint() {
  const j=JR_CROSSING, slope=1/Math.tan(j.angle);
  const zones=[];
  for(let l=-j.half;l<j.half;l+=50){
    const d=(l>=-50&&l<300?j.hwSta:j.hw)+1.2;
    zones.push({from:j.s0+(l+50)*slope-d,to:j.s0+l*slope+d,
      lat0:l-1,lat1:l+51,keepRoads:true});
  }
  return zones;
}
export const NAMBA_SITES = [
  ...crossingFootprint(),
  {from:8514,to:8555,lat0:-12,lat1:27,keepRoads:true,noPiers:true},
  {from:8486,to:8516,lat0:-10,lat1:29,keepRoads:true},
  {from:9552,to:9770,lat0:-190,lat1:-24,keepRoads:true},
  {from:9770,to:9865,lat0:-178,lat1:-42,keepRoads:true},
];
