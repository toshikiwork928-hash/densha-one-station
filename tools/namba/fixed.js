async ({ratio,filter})=>{
 const c=__densha,r=c.renderer,cam=c.camera,gl=r.getContext();
 const {nambaFrame}=await import('/src/world/namba-frame.ts');
 const n=nambaFrame(c),tr=n.track;
 const mod=performance.getEntriesByType('resource').map(e=>e.name).find(s=>s.includes('/deps/three.js'));
 const THREE=mod?await import(mod):null;
 let view=cam;
 const v=a=>a.toArray().map(x=>+x.toFixed(5));
 const defs=[
 // Inspect the 200-m board from track 9 and both sides of the west deck.
 // TOP resolves the one-stop limited selection onto the through service.
 ...(c.state.sel.service==='limited'&&c.route.id==='izumisano-namba'?[
   ['boardcab',[9745,-18,3.12],[9834,-18,2.9],44],
   ['boardfoot',[9776.7,-19.25,3.27],[9780,-21.26,1.888],46],
   ['boardrear',[9783.2,-23.2,4.46],[9780,-21.28,1.76],48],
 ]:[]),
 // The short route does not generate the small house beside this gallery.
 ...(c.route.id==='izumisano-namba'?[
   ['gallerygap',[9959.4,95.7,-1.26],[9956.47,101.86,-6.15],49],
   ['galleryroof',[9958.07,102.23,9.85],[9956.47,101.86,-6.15],35],
   ['galleryside',[9957.88,98.05,-4.59],[9956.47,101.86,-6.15],44],
 ]:[]),
 // Vertical map checks. Orthographic extents and rotation fitted to
 // visible survey features, not a drone view or a passenger camera.
 ...[
   [3,9642.22,-9.81,424.9,-.124],[4,9345.03,-10.77,381.5,.212],
   [5,9048.71,-14.39,384.7,.214],[6,8796.05,-9.48,377.6,.204],
   [7,8522.1,-6.41,371.3,.246],
 ].map(([j,s,l,h,angle])=>['map'+j,[s,l,215],[s,l,0],43,3,h,angle]),
 // Canonical north line metres, across, height above track. These are
 // supplementary inspection views. No rewriting the train position.
 ['capital',[9813,17.23,3.3],[9770,18,2.1],42],
 ['nose',[9754,13.7,6.4],[9797,16.5,2.6],44],
 ['rails',[9743,18,3.1],[9680,14,.91],38],
 ['frog',[9652,5.8,3.3],[9607,1.6,1.55],39],
 ['blade',[9630.53,6,4.82],[9630.53,6,.373],50,3,14.45,1.01],
 ['crossplate',[9641.57,7.565,1.758],[9633.05,6.307,.353],41],
 ['fanplan',[9500,-28,97],[9700,10,0],54],
 // Compare rail head separation and projected platform limit inside the
 // centre windscreen. The exterior camera does not add the cab interior.
 ['trace1',[9840,17.18,2.70],[9760,17.65,1.32],48],
 ['trace2',[9647,6.41,2.71],[9587,-2,.97],41],
 ['windshield',[9801,17.12,2.74],[9741,17.89,1.58],48],
 ['gap6',[9797.58,3.48,3.12],[9747.58,14.6,-3.55],52.4],
 ['roof6',[9801.27,-2.46,3.06],[9738,-5.41,-2.41],51.9],
 ['aisle5',[9833,14.31,3.17],[9782,13.07,3.43],56.2],
 ['sixfit',[9801.84,4.16,3.32],[9741.84,27.11978,-3.89735],66],
 ['westedge',[9786.48,-3.29,3.05],[9726.48,-18.14,2.18],49.5],
 ['lastedge',[9786.48,-15.29,3.05],[9726.48,-30.14,2.18],49.5],
 ['parkface',[9794.32,-3.74,3.11],[9734.32,-15.817,4.991],50.61],
 ['parkvents',[9751.8,-16.85,3.32],[9723.94,-33.06,8.14],49.38],
 ['parkdown',[9713,-12.477,3.07],[9676.41,-31.906,7.9],52],
 ['switchview',[9650.5,8.02,2.62],[9590.5,6.37,1.56],48],
 ['project2',[9652.7,8.1,2.702],[9593.92,7.94,.921],50.53],
 ['eastflights',[9474,38,13],[9429,60,16],53],
 ['eastgrade',[9447.4,38,-10.22],[9432,63,9.72],69],
 ['eastsky',[9460,-12,91],[9430,55,1.4],53],
 ['eaststep',[9492,37,16],[9461,57,7.2],59],
 ['nipponcourt',[9288,16.7,9.22],[9338,78.61,-5.81],53],
 ['nipponfront',[9284.21,165.14,-11.2],[9314.24,135.86,-2.54],57],
 ['nipponroof',[9358,82,124],[9358.01,82,-9.4],57,1],
 ['nippongate',[9352.4,23.7,-10.21],[9304.8,42.8,-9.33],54],
 ['roundflats',[8560.2,32,-10.17],[8597,54,10],66],
 ['tilefront',[8625.8,28,-10.21],[8606,46,5],71],
 ['towerpair',[8657,3,23],[8639,66,12],57],
 ['roofcurve',[8588,-8,118],[8626,70,1.26],55],
 ['streetcorner',[8626,77,145],[8626.01,76.96,-7],49],
 ['honmarch',[8538,-27,55],[8590,-29,-9],63],
 ['redcorner',[8600,-18,-9],[8620,-39,1.3],63],
 ['westcurb',[8586,-21.01,-10.19],[8556,-23,-9.92],62],
 ['vendorrow',[8552,-17,-10.29],[8569,-29,-8.08],69],
 ['westroof',[8600,-20,136],[8600.01,-20,-6],48],
 ['cornerphoto',[8553.66522,33.86609,-13.28888],[8596.49352,50.65111,12.29227],67.9765],
 ['bridgeface',[8458.48,-38.2,-13.28],[8484.12,-7.73,-5.46],46.69],
 ['westpier',[8461.32096,-25.64039,-13.41501],[8481.07735,-8.73816,-5.37439],56.21530],
 ['spanframe',[8461.31,-13.46,-13.33],[8468.5,6.42,-8.67],62],
 ['jrverge',[8550.82,-31.6,-13.27],[8546.62,-73.25,-10.82],59.5],
 ['tracktop',[8523,-71,22.45],[8532.3,-40.41,-11.5],50],
 ['forelock',[9771,9.6,5.6],[9786,15.3,3.1],53],
 ['r25east',[8961.5,43,-10.06],[8964,7,-6.44],58],
 ['westgrid',[9861,-230,345],[9810,-218,0],59],
 ['arena',[9884,-240,-8.5],[9838,-267,1],58],
 ['westarc',[9928,-120,65],[9896,-52,7],66],
 ['mallwest',[9706,-169,83],[9788,-236,2],58],
 ['r25plan',[8979,15,87],[8962,1,0],63],
 ['r25road',[8994,28.1,-9.75],[8956,22,-9.73],54],
 ['jrwestroad',[8478.45,-65,-12.45],[8481,-6,-9],57],
 ['r516',[9428,26.4,38],[9447,32.7,-10],61],
 ['r25west',[8955,-42,-9.63],[8969,-1,-6.24],57],
 ['gate',[8965,8,-13.2],[8977,11,-10.6],56],
 ['hoteltrace',[9802,-42.7,2.5],[10042,-9,55.9],49.6],
 ['facade',[10265,-63,28],[10155,20,8],48],
 ['hiroba',[10222.6,-28.05,20.71],[10194.8,18.21,7.4],49],
 ['clock',[10226,-3.2,-8.89],[10188,-6.71,9.41],54],
 ['northgate',[10259,22.31,-4],[10191,24.2,4],44],
 ['walkhead',[9945,-101,23],[9945,-29,1],61],
 ['approach',[10004,-157,109],[9951,-56,2],57],
 ['join',[9962,-98,1.2],[9854,-45,-1.32],54],
 ['steps',[9908,-60,-4.73],[9855,-84,-3.71],51],
 ['doorway',[9990,-55,-4.72],[9942,-56,-4.95],54],
 ['stationarc',[9868,-91,22.4],[9947,-54,1.83],54],
 ['dekplan',[9947,-74,165],[9947,-74,-12],54],
 ['corner',[10099,-132,19.2],[10049,-26,4.8],56],
 ['fins',[9767,-48,120.4],[9516,-39,88],37],
 ['forecourt',[9800,-9,13],[10060,-14,54],53],
 ['northend',[9838,-88,161],[10055,-9,21],55],
 ['eastend',[9717,147,39],[9938,72,13],55],
 ['highway',[9820,-147,49],[9941,-99,2],65],
 ['terminalplan',[9982,1,286],[9982,1,0],48,3,425,0],
 ['hallroof',[9648,-21,122],[9928,33,13],54],
 ['southernend',[9789,-46,58],[9904,24,4],58],
 ['hallroofplan',[9900,24,255],[9900,24,0],52,1],
 ['end43',[9837,18.39,2.97],[9769,17.67,1.89],48],
 ['sun43',[9828,18.32,2.71],[9751,17.56,.83],43],
 ['cross43',[9647,7.08,2.66],[9587,-1.46,.55],35],
 ['cab43',[9802,18.4,3.13],[9730,17.8,2.33],32],
 ['rail43',[9752,18.37,3.17],[9702,14.2,2.35],32],
 ['switch43',[9646,7.9,3.13],[9585,-1.2,2.21],32],
 ['south43',[9629,5.96,3.08],[9570,-1.08,2.42],37],
 ['gravel',[9735,20.6,1.78],[9725,17.5,.74],42],
 ['northpark',[9955,-78,110],[9682,-95,20],56],
 ['canyon',[9840,-81,48],[9660,-81,14],53],
 ['southbowl',[9609,-96,70],[9574,-92,18],55],
 ['entrance',[9928,-40,32],[9842,-48,0],49],
 // From the north of the garden, with the small vertical shift of
 // the architectural photo. The tower stays behind the camera.
 ['museum',[9994,-47.2053,133.1651],[9814.38034,-58.90054,100.39525],52.2254],
 ['leafbank',[9816,-65.4,37],[9724,-71.2,15.4],52],
 ['frontsteps',[9864,-79,3.1],[9812,-79,4.11],57],
 ['parksdoor',[9677,-22.3,1.84],[9712,-59.5,5.04],56],
 ['plantdeck',[9857,-22,26.71],[9797,29,9.26],62],
 ['jerdeaerial',[10044,-92,122],[9686,-97,9],56],
 ['roofpark',[9867,-60,110],[9692,-103,19],59],
 ['plan',[9710,-100,289],[9709,-100,5],59],
 ['parkseast',[9662,55,32],[9720,-91,22],60],
 ['gardenrail',[9692,-17,3.4],[9634,-55,9],51],
 ['cinemawall',[9514,26,37],[9605,-74,22],58],
 ['cinemaphoto',[9545.39622,-24.98562,-10.419884],[9564.56588,-40.91183,4.810293],63.39905],
 ['cinemaentry',[9540.72,-41.932,-8.371],[9568.1,-50.4,12.16],68.3],
 ['cinemaplan',[9635,-62,211],[9635,-62,-12],54,1],
 ['jerde',[9723,-95,345],[9723,-95,-12],48,2],
 ['hotel',[9510,75,109],[9447,-65,26],59],
 ['shikitsu',[9374,63,126],[9256,-49,4],64],
 ['hall',[9313,-57,29],[9204,-54,14],49],
 ['eastoffice',[9282,30,4.25],[9212,-32,12],51],
 ['masters',[9092,-7,37],[9176,-45,48],71],
 ['shikitsuplan',[9253,-43,214],[9253,-43,-15],65,1],
 ['ekikan',[9287,27,-10.4],[9249,14.8,-8.6],65],
 ['display',[9322,-21.66,-10.33],[9381,-19,-7.86],63],
 ['gardenhouses',[9391,24,58],[9323,-46,-1],51],
 ['street',[9286.4,-16.4,-11.5],[9227,-32,-6],64],
 ['hotelcorner',[9153,-19,-11.8],[9136,-49,2.4],60],
 ['avenuestreet',[8990,-59,-11.4],[9094,-76,8],64],
 ['boulevard',[9032,-96,43],[9109,-24,4],58],
 ['shikitsucross',[9092,-21,152],[9092,-21,-15],60,1],
 ['junction',[9228,87,85],[9091,1,7],56],
 ['flyover',[9164,3.5,4.6],[9087,8,5.3],54],
 ['loop',[9143,-9,10],[9079,12,11],40],
 ['loopback',[9053,12.2,2.78],[9085,7,5.17],48],
 ['loopplan',[9086,-16,201],[9086,-16,-15],61,1],
 ['underloop',[9128,-25,-10],[9083,17,4],61],
 ['ebisuarch',[9012,13.64,3.12],[9068,13.7,3.3],61],
 ['koyaside',[8964,-4.51,3.82],[9045,13.7,3.3],51],
 ['ebisu',[9040,0,116],[9040,0,-15],68,1],
 ['kizu',[8874,5,100],[8753,-29,-8],56],
 ['ebisuground',[8906,-13,33],[8794,50,0],54],
 ['pool',[8772,-15,17],[8861,-35,-11],45],
 ['court',[8768,12,21],[8836,58,-6],56],
 ['gym',[8857,66,34],[8804,-65,-6],51],
 ['schooltrace',[8823,-5,195],[8823,-5,-15],57,1],
 // Camera altitude is relative to the track, 12 m at Parks and 15 m at Emi.
 ['driveview',[9874,-39,13],[9821,-50,-2.1],46],
 ['driveport',[9825.3,-49.74,.066],[9807.1,-50.28,-.27],58],
 ['drivefoot',[9838,-49.76,-10.15],[9812,-45.23,-9.83],51],
 ['driveplan',[9822,-51,98],[9822,-51,-1],47,3,100,0],
 // Plan angle and alignment from Osaka City's pre-renovation layout.
 ['emiplan',[8846,101,132],[8846,101,-15],43,3,130,-.23775],
 ['emiline',[8792,20,11.8],[8826,52,-9],50],
 ['emiplay',[8819.27,32.1,-13.05],[8817.1,44,-13.38],61],
 ['emihall',[8821.8,43,-9.25],[8839,35,-11],54],
 ['emipitch',[8847,43,-11.9],[8887,51,-11.5],52],
 ['emifence',[8796.8,116,-12.96],[8808,165,-13.02],52],
 ['schoolplan',[8808,6,149],[8808,6,-15],65,1],
 ['shinplan',[8530,2,232],[8530,2,-15],62,1],
 ['jrwest',[8564,-82,21],[8524,4,-6],50],
 ['jrfront',[8632,65,53],[8507,35,-5],48],
 ['jrgarden',[8548,4,48],[8586,136,16],61],
 ['jrair',[8634,248,115],[8524,-16,4],57],
 ['jreast',[8589,165,70],[8529,29,-6],56],
 ['roof',[8663,53,95],[8532,6,0],54],
 ['stationedge',[8637,-6,3.2],[8580,-2,2.6],51],
 ['gallery',[8605,-36,9],[8515,-3,6],56],
 ['p4',[8449,-2.84,3.13],[8542,.6,3.64],50],
 ['p3',[8519,6.98,3.27],[8460,3.8,3.06],51],
 ['overhead',[8428,-17,27],[8532,11,2],50],
 ['underside',[8574,-2,2.9],[8480,0,4.3],48],
 ['loopwest',[8550,-90,16],[8528,24,-5],49],
 ['transfer',[8486,-31,-12.3],[8505,4,-6.7],53],
 ['jrcanopy',[8533,174,3.2],[8528,60,-4.7],52],
 ['jrtracks',[8513,-146,19],[8527,-4,-7],50],
 ['westentrance',[8478,-42,-12],[8507,-7,-8],56],
 ['eastwalk',[8495,58,2],[8521,20,-2],53],
 ['stationstreet',[8465,-37,-12.5],[8524,-9,-8],57],
 ['westcross',[8501,-17,-12.6],[8438,-25,-2.14],56],
 ['southhotel',[8483,-14,-12.91],[8431,-27,4.22],53],
 ['stationfront',[8487,-78,-10.48],[8476,21,-7.21],59],
 ['railend',[8432,23,63],[8490,-26,-6],61],
 ['cityside',[8441,-109,47],[8512,-12,-5],58],
 ['shinnorth',[8527,-35,57],[8592,-24,-7],57],
 ['eastmarket',[8440,108,39],[8523,28,-7],60],
 ['neardesk',[8488,53,-12.12],[8518,26,-7.21],60],
 // Look back at the station from across the road. At the former
 // elevated observer the hotel facade occupied the entire image.
 ['stationaisle',[8474,25.28,-13.06],[8487.7,16.2,-10.85],56],
 ['ticketapproach',[8479,27.24,-12.11],[8488.74,7.92,-10.21],57],
 ['platformline',[8446,6,2.79],[8547,4,1.9],57],
 ['lowertransfer',[8533,95,-2.61],[8532,14,-4.3],53],
 ['westfleet',[10014,-84,-9.3],[9970,-84,-9.1],63],
 ['deckedge',[9854,-101,3.65],[9873,-83,-4.17],57],
 ['overpark',[9823,-163,56],[9850,-64,1.53],55],
 ['hanazono',[8476.81532,-1.30273,-13.7],[8448.68614,-23.76935,-12.52630],72.93605],
 ['curbside',[8467.48941,-10.4,-12.78],[8438.74042,-32.06785,-6.75971],88.60357],
 ['innrow',[8459.69054,41.3062,-13.22],[8488.5338,55.16499,-7.13632],77.76968],
 ['foodlane',[8549.38,10.45,-13.24],[8564.6,13.85,-11.44],62],
 ['yatai',[8556.48,18.49,-13.47],[8571.04,17.32,-12.65],66],
 ['sankaku',[8570,29.27,-12.65],[8558,16.21,-11.31],59],
 ['eastwall',[8619.16,27.28,-12.54],[8661.41,18.91,-9.72],53],
 ['crossunder',[8627.6,32.4,-11.1],[8614,3.55,-10.25],62],
 ['southcourt',[8422,-96,43],[8376,-65,-7],61],
 ['westtaxi',[8473.2,-36.2,-12.36],[8507,-57,-3],61],
 ['wedge',[8481,-120,50],[8510,-36,-8.6],60],
 // Namba Hiroba, looking obliquely towards the clock and colonnade.
 ['hirobaref',[10236,-17.03209,28.48381],[10181.25324,19.82971,25.77495],74.49394],
 ['nansan',[10029,94.54,-9.16],[10153,98.33,3.6],64],
 ['nansanplan',[10118,176,210],[10046,70,8],55],
 ['midosuji',[10013,-165,120],[10174,-66,8],58],
 ['frontplan',[10143,0,238],[10143,0,0],49,3,359,0],
 ['northwalk',[10193,13,-7.82],[10242,33,.9],66],
 ['arcadefront',[10212,99,-7.54],[10217.3,119,-3.2],58],
 // A second fit includes the two subway exits and the planted seats.
 // Independent offsets account for the perspective-corrected building.
 ['hirobawide',[10233.95,-.87,28.56],[10179.40156,36.28465,27.68449],98.7468],
 ['eventgate',[10232.6,36.8,-9.75],[10191,24.2,5],62],
 ['plazatree',[10223.4,-2.8,-9.98],[10213.4,23.7,-8.78],61],
 ['skyref',[9815,-63,12],[9880.66424,-56.35107,27.31006],65.0211],
 ['skypedestal',[9954.81,-59.14,-4.84],[9998.51,-48.4,9.02],56.3],
 // Nambanaka 2: the angular shopfront, the rounded entry opposite
 // and the public road crossing beneath the platform floor.
 ['cityunder',[9802.31,97.01,-10.22],[9825.27,51.23,-8.62],53],
 ['cityback',[9883.19,-72.6,-10.37],[9861.94,-23.3,-8.67],52],
 ['citystreet',[9794.26,82.18,-10.36],[9846,85.49,-2.51],51.8],
 ['cityref',[9800.54731,82.3896,-10.04],[9859.91808,91.05631,-1.57874],40.13384],
 ['cityinside',[9837.19,42.62,-10.44],[9860.57,-20.75,-9.08],63],
 ['cityroof',[9814,71.4,127],[9863.51,146.89,-5.83],61],
 ['cityblocks',[9924.33,85.75,-10.08],[9826.81,95.4,-3.42],56],
 ];
 const names=new Set();
 for(const [name] of defs){
   if(names.has(name))throw Error('duplicate camera '+name);
   names.add(name);
 }
 if(filter)for(const target of filter.split(',')){
   if(!defs.some(a=>a[0]===target))throw Error('missing camera '+target);
 }
 c.actions.cycleCamera(); c.actions.cycleCamera();
 window.tick();
 r.setPixelRatio(ratio);r.setSize(innerWidth,innerHeight,false);
 const call=window.nambaRender;
 const draws=new Set();
 const draw=window.nambaDraw;
 r.renderBufferDirect=function(camera,scene,g,m,o,...args){
   const before=r.info.render.triangles;
   const result=draw.call(this,camera,scene,g,m,o,...args);
   if(camera===view&&r.info.render.triangles>before)for(let p=o;p;p=p.parent){
    if(p.name&&/^(NM_|Canopy_|Namba|nmb-|station-hall|running-rails|North_)/.test(p.name))draws.add(p.name)
   }
   return result;
 };
 window.fixedNamba=i=>{
   const [name,eye,aim,fov,plan,meters,angle]=defs[i];
   cam.up.set(0,1,0);
   if(plan){
     const axis=tr.trackAt(9420);
     const d=plan===3?angle:plan===2?2.692:0;
     cam.up.set(axis.rx*Math.sin(d)+axis.rz*Math.cos(d),0,axis.rz*Math.sin(d)-axis.rx*Math.cos(d));
   }
   if(cam.view?.enabled)cam.clearViewOffset();
   cam.aspect=innerWidth/innerHeight;
   if(name==='museum'){
     if(innerWidth!==762||innerHeight!==799)throw Error('Use the museum device for this reference');
     cam.setViewOffset(762,799,0,205.175,762,799);
   }
   if(name==='hanazono'||name==='curbside'){
     if(innerWidth!==494||innerHeight!==742)throw Error('Use facade for the corner reference');
     cam.setViewOffset(494,742,0,name==='hanazono'?-297.65594:-237.32062,494,742);
   }
   if(name==='innrow'){
     if(innerWidth!==1000||innerHeight!==666)throw Error('Use plaza for the lodging row');
     cam.setViewOffset(1000,666,0,-147.66754,1000,666);
   }
   if(name==='hirobaref'){
     if(innerWidth!==1000||innerHeight!==666)throw Error('Use plaza for the north facade');
     cam.setViewOffset(1000,666,0,183.28515,1000,666);
   }
   if(name==='hirobawide'){
     if(innerWidth!==1000||innerHeight!==666)throw Error('Use plaza for the square');
     cam.setViewOffset(1000,666,89.33501,177.2271,1000,666);
   }
   if(name==='skyref'){
     if(innerWidth!==494||innerHeight!==742)throw Error('Use facade for the office');
     cam.setViewOffset(494,742,0,92.05017,494,742);
   }
   if(name==='cityref'){
     if(innerWidth!==800||innerHeight!==421)throw Error('Use naka for the Nambanaka crossing');
     cam.setViewOffset(800,421,0,-24.51335,800,421);
   }
   if(name==='cornerphoto'){
     if(innerWidth!==540||innerHeight!==720)throw Error('Use brick for the south balcony reference');
     cam.setViewOffset(540,720,0,21.16,540,720);
   }
   cam.position.copy(tr.at(...eye));cam.lookAt(tr.at(...aim));cam.fov=fov;
   if(name==='cinemaphoto')cam.rotateZ(4.55794661*Math.PI/180);
   cam.near=.095;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   c.events.emit('frame',{time:0,dt:0,state:c.state.state});
   for(const o of c.scene.children)if(o.name==='cab')o.visible=false;
   draws.clear();
   view=cam;
   if(meters){
     const h=meters/2,w=h*cam.aspect;
     view=new THREE.OrthographicCamera(-w,w,h,-h,cam.near,cam.far);
     view.position.copy(cam.position);view.quaternion.copy(cam.quaternion);
     view.updateMatrixWorld(true);
   }
   call.call(r,c.scene,view);
   gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
   const st=c.state;
   let boardMount;
   if(name.startsWith('board')){
     // Query the mounted board after choosing the real limited service.
     // The construction kit is no longer present at this point.
     const axis=tr.trackAt(9780);
     const posts=c.scene.getObjectByName('stopSigns').children.map(group=>{
       const p=group.getWorldPosition(cam.position.clone());
       const x=p.x-axis.x,z=p.z-axis.z,[board,post]=group.children;
       return {s:9780+x*axis.rz-z*axis.rx,l:x*axis.rx+z*axis.rz,
         plate:p.y-axis.y+board.position.y,width:board.geometry.parameters.width,
         foot:p.y-axis.y+post.position.y-post.geometry.parameters.height/2};
     }).filter(p=>Math.abs(p.s-9780)<.005&&p.l<-18);
     if(posts.length!==1)throw Error('expected one 200 m marker at platform 9');
     [boardMount]=posts;
   }
   return {name,boardMount,ebisuClock:c.scene.getObjectByName('nmb-ebisu-clock')?.material.map.userData.minute,up:v(cam.up),...shotLocation(view),mode:meters?'map':'fixed',meters,shift:cam.view?.enabled?{...cam.view}:null,s:st.train.s,v:st.train.v,t:st.t,clock:c.route.startClock+st.t,
     env:c.envState,px:[r.domElement.width,r.domElement.height],lost:gl.isContextLost(),rotation:v(cam.quaternion),doors:st.doors,eye:v(cam.position),direction:v(cam.getWorldDirection(cam.position.clone())),aim:v(tr.at(...aim)),fov:meters?null:fov,
     api:{calls:r.info.render.calls,triangles:r.info.render.triangles},draws:[...draws],image:r.domElement.toDataURL().split(',')[1]};
 };
 return defs.map(([name],i)=>[i,name,9]).filter(a=>filter?filter.split(',').includes(a[1]):
    !a[1].startsWith('map')&&!['hirobaref','arcadefront','stationaisle','ticketapproach',
      'hirobawide','eventgate','plazatree','skyref','skypedestal','cityref',
      'citystreet','cityunder','cityback','cityinside','cityroof','cityblocks',
      'hanazono','curbside','innrow','foodlane','yatai','sankaku','eastwall',
      'crossunder','southcourt','westtaxi','wedge','eastflights','eastgrade','eastsky','eaststep',
      'roundflats','tilefront','towerpair','roofcurve','streetcorner',
      'honmarch','redcorner','westcurb','vendorrow','westroof','cornerphoto',
      'bridgeface','westpier','spanframe','jrverge','tracktop','nipponcourt','nipponfront','nipponroof','nippongate']
      .includes(a[1])&&(a[1]!=='museum'||innerWidth===762&&innerHeight===799));
}
