'use strict';

const caveBank=[[0,132],[19,131],[35,136],[53,141],[69,137],[85,139],[106,138],[120,143],[137,147],
  [154,145],[168,140],[183,141],[200,148],[222,149],[248,145],[269,149],[289,146],[320,143]];
const caveBackShore=[[0,126],[28,115],[51,108],[79,102],[106,104],[124,96],[146,88],[159,84],[177,85],
  [193,91],[212,95],[236,106],[261,113],[282,111],[298,106],[320,109]];
const caveWaterArea=[...caveBackShore,...caveBank.slice().reverse()];
const caveWaterClip=scenePolygonClip([caveWaterArea]);
const caveStone=[239,144],caveRimstone=[62,125],cavePearlPool=[118,135];
const caveDripSpire=[152,32,14,33,0,2];
const caveEchoSpire=[270,119,30,78,1,3];
const caveDrops=[[115,70,110],[152,65,108],[192,68,119]];
const caveSeats=sceneBenchSeats('caveBench',[93,113],147,159);
const caveShoreRocks=[[8,135,24,10],[33,138,19,7],[80,141,17,8],[107,142,16,6],
  [138,149,15,8],[162,147,26,9],[191,149,13,7],[217,153,24,8],[271,152,21,10],[306,147,28,13]];
const caveIslands=[[89,126,20,8],[181,120,18,9],[260,130,18,7],[292,126,26,12]];
const caveDistantArch=[[0,94],[32,77],[65,57],[91,44],[116,30],[140,27],[158,30],
  [182,36],[206,41],[227,50],[258,57],[282,69],[320,84]];
const caveCeilingEdge=[[0,96],[15,83],[30,75],[46,59],[64,54],[79,43],[95,37],[108,32],
  [128,25],[151,23],[171,21],[198,24],[217,30],[239,32],[248,40],[269,45],[286,57],[304,68],[320,78]];
const caveMouth=[[117,100],[126,73],[139,57],[155,49],[171,48],[189,54],[202,70],[211,94],[190,95],[167,87],[143,91]];

function caveCeilingY(x) {
  return Math.round(bambooProfile(caveCeilingEdge,x));
}

function drawCaveCeilingRoot(g,x,y,w) {
  const c=PAL,span=w*.74,depth=Math.max(4,Math.round(w*.37));
  const tilt=clamp((caveCeilingY(x+8)-caveCeilingY(x-8))/16,-.4,.4);
  const fit=([xx,yy])=>[xx,yy+(xx-x)*tilt];
  bambooPolygon(g,[[x-span,y-depth+1],[x-w*.41,y-depth-2],[x-w*.12,y-depth-3],
    [x+w*.23,y-depth-1],[x+span,y-depth+3],[x+w*.47,y+2],[x+w*.29,y+depth],
    [x-w*.19,y+depth+1],[x-w*.46,y+2]].map(fit),c.caveRoot);
  bambooPolygon(g,[[x-w*.54,y-depth*.46],[x-w*.25,y-depth*.71],[x+w*.08,y-depth*.48],
    [x+w*.4,y-depth*.04],[x+w*.29,y+depth],[x-w*.19,y+depth+1],[x-w*.36,y+1]].map(fit),c.caveBrow);
  const ridge=[fit([x-w*.46,y-depth*.61]),fit([x-w*.31,y-depth*.32]),fit([x-w*.17,y+2])];
  townPixelLine(g,...ridge[0],...ridge[1],c.caveBrow);
  townPixelLine(g,...ridge[1],...ridge[2],c.caveClay);
}

function drawCaveSpire(g,x,y,w,h,kind=0,seed=0,far=false) {
  const c=PAL,sign=kind===1||kind===3?-1:1;
  const palette=far?[c.caveDepth,c.caveSlate,c.caveRock,c.caveShelf,c.caveRib]:
    [c.caveRock,c.caveBrow,c.caveCut,c.caveClay,c.caveIvory];
  const [shade,body,mid,light,glint]=palette;
  const R=seeded(490+seed*137),curve=(R()-.5)*w*.39,off=R()*4;
  for(let i=0;i<=h;i++) {
    const t=i/h,yy=y+sign*i,center=x+curve*Math.sin(t*Math.PI*.78)+Math.sin(i*.16+off)*w*.037*(1-t);
    const taper=kind===2?.14+.41*Math.pow(1-t,2.6)+.28*Math.pow(t,7):
      kind===3?.12+.39*Math.pow(1-t,2.5)+.1*Math.pow(t,7):
      kind===1?.44*Math.pow(1-t,.63):.48*Math.pow(1-t,1.28);
    const lip=w*(taper+.043*Math.sin(i*.43+off)*(1-t));
    const left=Math.round(center-lip),right=Math.max(left+1,Math.round(center+lip*.83));
    const breadth=right-left;
    rect(g,left,yy,breadth+1,1,shade);
    if(breadth<2){px(g,left,yy,body);continue;}
    rect(g,left+1,yy,breadth-1,1,body);
    const ridge=Math.round(left+breadth*(.33+.075*Math.sin(i*.18+off)));
    rect(g,ridge,yy,Math.max(1,Math.round(breadth*.32)),1,i%12<2?body:mid);
    const embedded=sign===1&&i<Math.max(3,w*.22);
    if(i%13!==0&&breadth>2)px(g,ridge,yy,!embedded&&i%17<8?light:mid);
    if(!embedded&&breadth>9&&i%21>15)rect(g,ridge,yy,2,1,glint);
  }
  if(kind===1||kind===3) {
    rect(g,x-Math.round(w*.43),y,Math.round(w*.78),1,c.caveWet);
    rect(g,x-Math.round(w*.19),y-1,Math.max(2,Math.round(w*.23)),1,mid);
  }
}

function drawCaveHangingSpire(g,x,y,w,h,kind,seed,includeRoot=true) {
  const rootY=Math.min(y,caveCeilingY(x)-1);
  if(includeRoot)drawCaveCeilingRoot(g,x,rootY,w);
  else {
    g.save();
    g.clip(scenePolygonClip([[...caveCeilingEdge,[W,H],[0,H]]]));
  }
  drawCaveSpire(g,x,rootY,w,h+y-rootY,kind,seed);
  if(!includeRoot)g.restore();
}

function drawCaveDrapery(g,x,y,w,h,seed) {
  const c=PAL;
  const attach=(dx,dy)=>[x+w*dx,Math.min(y+dy,caveCeilingY(x+w*dx)-2)];
  const folds=[attach(-.48,0),attach(-.24,-6),attach(.09,-7),attach(.37,-10),attach(.48,7),[x+w*.25,y+h*.48],
    [x+w*.09,y+h*.54],[x+w*.02,y+h*.76],[x-w*.09,y+h*.66],
    [x-w*.18,y+h],[x-w*.28,y+h*.57],[x-w*.45,y+h*.42]];
  drawCaveCeilingRoot(g,x,attach(0,-3)[1],w*.87);
  bambooPolygon(g,folds,c.caveBrow);
  g.save();g.clip(scenePolygonClip([folds]));
  for(let j=0;j<6;j++) {
    for(let xx=Math.round(x-w*.51);xx<x+w*.55;xx++) {
      const q=(xx-x)/w,yy=Math.round(y+j*h*.143-q*h*.58+Math.sin(q*29+seed)*h*.07);
      const attached=yy<caveCeilingY(xx)+4;
      rect(g,xx,yy,1,3,attached?c.caveBrow:j%2?c.caveClay:c.caveCut);
      if(!attached&&j%2===0&&(xx-x)%7>1)px(g,xx,yy+2,c.caveVein);
    }
  }
  for(let i=0;i<4;i++) {
    const xx=x-w*.34+i*w*.21;
    const root=attach((xx-x)/w,-5)[1];
    townPixelLine(g,xx,root+1,xx-w*.13,y+h,c.caveRock);
    townPixelLine(g,xx+2,root+7,xx-w*.13+2,y+h,c.caveCut);
  }
  g.restore();
}

function drawCaveBoulder(g,x,y,w,h) {
  const c=PAL,k=((x|0)%5-2)*.035;
  const at=(dx,dy)=>[x+w*dx,y-h*dy];
  const points=[at(-.54,.04),at(-.51,.3),at(-.34,.82),at(-.1+k,1),
    at(.23,.9+k),at(.41,.63),at(.51,.21),at(.39,0),at(-.32,-.04)];
  bambooPolygon(g,points,c.caveWet);
  bambooPolygon(g,[points[1],points[2],points[3],points[4],at(.15,.61),at(-.23,.42)],c.caveShelf);
  bambooPolygon(g,[at(-.35,.77),points[3],at(.12,.9),at(-.04,.74),at(-.24,.64)],c.caveRib);
  bambooPolygon(g,[at(.08,.61),points[4],points[5],points[6],at(.32,.16),at(.18,.26)],c.caveSlate);
  if(w>13)townPixelLine(g,...at(-.46,.27),...at(-.14,.32),c.caveMoss);
  if(w>19)townPixelLine(g,...at(-.27,.79),...at(-.05,.88),c.caveCut);
}

function drawCaveStone(g) {
  const [x,y]=caveStone;
  drawCaveBoulder(g,x,y,33,10);
  drawCaveSpire(g,x+4,y-3,23,32,1,16);
  drawCaveSpire(g,x-8,y-3,13,17,1,11);
  drawCaveSpire(g,x+12,y-2,8,12,1,32);
}

function drawCaveLantern(g,lit=false) {
  const c=PAL,x=45,y=127;
  drawCaveBoulder(g,x,141,18,7);
  rect(g,x-4,y+9,9,2,c.cavePlank);
  townPixelLine(g,x-3,y,x-2,y-3,c.caveVoid);
  townPixelLine(g,x-2,y-3,x+2,y-3,c.caveCopper);
  townPixelLine(g,x+2,y-3,x+3,y,c.caveVoid);
  sceneLantern(g,x,y+1,1,c.caveAbyss,lit?c.caveCandle:c.caveRock,lit?c.caveLamp:c.caveStone);
  px(g,x,y+2,lit?c.caveIvory:c.caveSlate);
}

function drawCaveGuideLantern(g,lit=false) {
  const c=PAL,x=287,y=135;
  drawCaveBoulder(g,x-1,y+12,22,8);
  townPixelLine(g,x,y+1,x-6,y+8,c.caveAbyss);
  townPixelLine(g,x,y+1,x+6,y+9,c.caveAbyss);
  townPixelLine(g,x,y+2,x+1,y+8,c.caveCopper);
  rect(g,x-4,y-5,8,7,c.caveVoid);rect(g,x-2,y-4,6,5,c.caveCopper);
  rect(g,x-1,y-3,5,3,lit?c.caveLamp:c.caveSlate);px(g,x,y-3,lit?c.caveIvory:c.caveRib);
  townPixelLine(g,x-3,y-5,x+3,y-5,c.caveSlat);
}

function drawCaveBench(g) {
  const c=PAL;
  drawCaveBoulder(g,84,153,12,8);drawCaveBoulder(g,122,153,12,8);
  bambooPolygon(g,[[79,146],[126,146],[121,140],[84,140]],c.caveSlat);
  townPixelLine(g,82,143,124,143,c.cavePlank);
  rect(g,79,146,47,3,c.cavePlank);rect(g,81,146,44,1,c.caveCopper);
  for(const x of [85,118])px(g,x,142,c.caveAbyss);
}

function paintCaveVault(g,R) {
  const c=PAL;
  rect(g,0,0,W,H,c.caveAbyss);
  sceneRidge(g,caveDistantArch,132,c.caveDepth);
  bambooPolygon(g,caveMouth,c.caveAbyss);
  bambooPolygon(g,[[125,90],[131,69],[145,57],[160,53],[169,53],[154,60],[146,72],[143,90]],c.caveWet);
  bambooPolygon(g,[[191,63],[201,75],[207,91],[196,92],[193,78],[185,68]],c.caveDepth);
  bambooPolygon(g,[[5,107],[39,75],[76,62],[100,59],[123,46],[151,36],[178,38],[197,50],[214,57],[252,66],[288,79],
    [320,100],[320,118],[258,107],[209,91],[187,61],[167,52],[148,52],[130,65],[113,90],[75,100],[39,115],[0,126]],c.caveSlate);
  bambooPolygon(g,[[0,111],[26,91],[56,82],[84,77],[109,59],[129,48],[150,42],[170,39],[185,46],[160,46],
    [136,57],[125,71],[107,76],[77,87],[59,95],[30,97],[0,120]],c.caveShelf);
  bambooPolygon(g,[[182,42],[208,57],[237,65],[261,70],[288,87],[320,101],[320,112],[294,98],
    [277,94],[247,78],[221,76],[207,63]],c.caveRock);
  const wallLedges=[
    [[-6,111],[38,94],[68,92],[90,84],[110,82],[126,64]],
    [[4,123],[30,107],[48,105],[73,96],[103,90],[114,77]],
    [[204,67],[229,72],[249,80],[267,80],[285,91],[319,99]],
    [[199,77],[219,87],[235,87],[250,93],[276,100],[295,110],[320,116]],
    [[4,100],[31,81],[48,78],[72,71],[100,67],[114,54]],
  ];
  for(const [j,ledge] of wallLedges.entries())for(let i=1;i<ledge.length;i++) {
    const [x,y]=ledge[i-1],[a,b]=ledge[i];
    townPixelLine(g,x,y+2,a,b+2,c.caveWet);
    townPixelLine(g,x,y,a,b,j%2?c.caveRib:c.caveShelf);
  }
  for(const form of [[109,103,13,22,1,8],[125,95,15,31,1,2],[174,85,9,19,1,8],[204,99,17,30,1,13],
    [218,101,13,19,1,32],[298,114,25,33,1,11],[18,125,27,41,1,18],[77,106,12,20,1,26]])drawCaveSpire(g,...form,true);
  bambooPolygon(g,[[0,0],[W,0],...caveCeilingEdge.slice().reverse()],c.caveRock);
  bambooPolygon(g,[[0,0],[W,0],[W,35],[305,35],[283,28],[254,23],[236,16],[205,19],[185,11],[151,12],
    [124,15],[94,22],[73,25],[59,34],[34,42],[15,61],[0,65]],c.caveBrow);
  for(const [x,y,w,h] of [[19,47,23,46],[45,41,30,46],[99,26,32,43],[178,20,25,38],[231,31,33,35],[301,48,31,34]]) {
    drawCaveDrapery(g,x,y,w,h,Math.round(R()*12));
  }
  bambooPolygon(g,[[0,11],[25,12],[42,5],[69,6],[96,0],[127,0],[118,10],[98,16],[76,17],[55,22],
    [36,31],[14,34],[0,39]],c.caveRock);
  bambooPolygon(g,[[177,0],[215,2],[234,2],[261,10],[285,11],[320,21],[320,31],[298,27],
    [277,24],[249,20],[223,14],[190,11]],c.caveRock);
  for(const form of [[47,35,34,75,2,19],[61,43,19,45,0,2],[73,42,17,42,0,8],[115,29,14,41,0,52],
    [129,27,19,31,0,14],caveDripSpire,[192,28,13,40,0,13],[214,32,16,34,0,2],[244,33,14,41,0,10],
    [264,37,23,50,0,15],[292,51,16,48,0,4],[316,63,28,47,0,32]])drawCaveHangingSpire(g,...form);
  for(const [cx,cy,span] of [[83,40,23],[137,31,17],[202,33,22],[234,38,17],[288,58,24]]) {
    drawCaveCeilingRoot(g,cx,Math.min(cy,caveCeilingY(cx)-2),span*.79);
    for(let x=cx-span/2;x<cx+span/2;x+=2+Math.round(R()*4)) {
      const stem=7+Math.round(R()*24),y=cy+Math.round(R()*4),root=Math.min(y,caveCeilingY(x)-1);
      const lightStart=Math.min(y+stem-1,Math.max(root+4,caveCeilingY(x)+3));
      rect(g,x,root,2,y+stem-root,c.caveBrow);
      rect(g,x,lightStart,1,y+stem-lightStart,stem>18?c.caveVein:c.caveClay);
      px(g,x,y+stem,c.caveRib);
    }
  }
  for(const [x,y,w,h] of [[0,18,47,10],[58,14,64,9],[129,10,56,7],[213,13,55,13],[281,22,47,10]]) {
    for(let i=0;i<8;i++) {
      const xx=x+Math.round(R()*w),yy=y+Math.round(R()*h),len=2+Math.round(R()*8);
      townPixelLine(g,xx,yy,xx+len,yy+Math.round((x-148)/110),i%3?c.caveCut:c.caveClay);
    }
  }
  drawCaveSpire(g,...caveEchoSpire);
  drawCaveSpire(g,277,119,16,32,1,9);
}

function paintCaveFloor(g,R) {
  const c=PAL,profile=dy=>caveBank.map(([x,y])=>[x,y+dy]);
  sceneRidge(g,caveBank,H,c.caveWet);
  sceneRidge(g,profile(4),H,c.caveRock);
  sceneRidge(g,profile(8),H,c.caveShelf);
  bambooPolygon(g,[[0,151],[30,149],[60,155],[102,156],[134,155],[162,152],[202,160],[245,157],[269,159],
    [296,155],[320,156],[320,171],[287,174],[243,172],[204,178],[160,172],[112,173],[83,179],[37,170],[0,170]],c.caveStone);
  for(let x=0;x<W;x+=3+Math.round(R()*6)) {
    const y=Math.round(bambooProfile(caveBank,x));
    rect(g,x,y+2,2+Math.round(R()*4),1,c.caveRib);
    rect(g,x+2,y+6,1+Math.round(R()*4),1,c.caveMoss);
  }
  for(let i=0;i<69;i++) {
    const x=Math.round(R()*W),y=150+Math.round(R()*29),w=1+Math.round(R()*7);
    rect(g,x,y,w,1,i%5===0?c.caveRib:c.caveShelf);
    if(i%9===0)px(g,x+1,y-1,c.caveClay);
  }
  for(const [x,y,w,h] of [[39,151,8,3],[64,151,10,4],[130,159,7,3],[181,165,9,3],
    [203,152,11,4],[253,158,9,3],[281,165,8,3]])drawCaveBoulder(g,x,y,w,h);
  for(const rock of [...caveShoreRocks,[11,177,21,9],[307,176,21,8]])drawCaveBoulder(g,...rock);
}

function paintKarst(g,R,_dry,only) {
  const casters={caveStone:drawCaveStone,caveLantern:drawCaveLantern,caveBench:drawCaveBench,
    caveSurvey:drawCaveSurvey,caveCrystals:drawCaveCrystals,caveTrailMarker:drawCaveTrailMarker,
    caveGuideLantern:drawCaveGuideLantern};
  if(only==='mask'){rect(g,0,0,W,H,PAL.caveAbyss);return;}
  if(only){casters[only]?.(g);return;}
  paintCaveVault(g,R);
  paintCaveRiver(g);
  paintCaveFloor(g,R);
  paintCaveRiverObstacles(g);
  drawCaveBench(g);
  drawCaveSurvey(g);
  drawCaveCrystals(g);
  drawCaveTrailMarker(g);
}

const KARST={
  id:'karst',name:'钟乳石洞与地下河',seed:452,pageBg:'#3c5660',defaultClock:18.6,daynight:true,indoor:true,groundY:145,
  subs:{water:['地下河缓流','洞底静水']},
  castShadows:false,nightMax:.23,stream:false,walkBehind:true,
  nightC:{caveAbyss:'#18202e',caveVoid:'#242838',caveFar:'#394453',caveDepth:'#2a3b50',caveSlate:'#414a5d',
    caveShelf:'#515565',caveRock:'#433c50',caveBrow:'#645567',caveRoot:'#55485b',caveStone:'#646579',caveRib:'#77727e',
    caveCut:'#8f7381',caveVein:'#ad8982',caveClay:'#927570',caveIvory:'#bfa493',cavePearl:'#b7b8b1',
    caveDeepWater:'#183746',cavePool:'#274552',caveWaterShade:'#204855',caveWater:'#265763',caveWaterLight:'#316970',
    caveRim:'#347579',caveReflect:'#4d7e7f',caveGlint:'#79b9b6',caveSilt:'#40606c',
    caveWet:'#364450',caveCopper:'#936f59',cavePlank:'#77564b',caveSlat:'#9b785d',caveLamp:'#ffda94'},
  walk:{x0:11,y0:150,x1:311,y1:175},
  obstacles:[{x:78,y:147,w:49,h:7},{x:154,y:147,w:31,h:8},{x:133,y:148,w:16,h:7},
    {x:228,y:137,w:22,h:7},{x:9,y:171,w:14,h:8},{x:299,y:171,w:15,h:8}],
  casters:[{id:'caveStone',y:144},{id:'caveLantern',y:141},{id:'caveBench',y:153},{id:'caveSurvey',y:155},
    {id:'caveCrystals',y:155},{id:'caveTrailMarker',y:144},{id:'caveGuideLantern',y:147}],petOcclusion:{},
  pets:scenePetSpawns([61,161],[205,165],[117,163],[270,160],[35,168],[99,173],[154,168],[246,174],[293,170]),
  paint:paintKarst,seats:caveSeats,
  actions:[scenePlayMoment('tap-karst','敲一敲石钟',(x,y)=>sceneWorkshopCasterHit(KARST,'caveStone',x,y),drawCaveStone),
    scenePlayMoment('karst-pearls','观察水里的洞珠',(x,y)=>caveArtHit(drawCavePearlPool,x,y),g=>drawCavePearlPool(g)),
    scenePlayMoment('karst-survey-map','翻看洞穴图',(x,y)=>sceneWorkshopCasterHit(KARST,'caveSurvey',x,y),g=>drawCaveSurvey(g)),
    ...sceneBenchActions(caveSeats,drawCaveBench)],
  hitShapes:{
    water:(x,y)=>caveArtHit(drawCaveRiverOutline,x,y),
    drips:(x,y)=>caveArtHit(drawCaveDripSpire,x,y),echo:(x,y)=>caveArtHit(drawCaveEchoSpire,x,y),
    lantern:(x,y)=>caveArtHit(drawCaveLantern,x,y)||caveArtHit(drawCaveGuideLantern,x,y),
    rims:(x,y)=>caveArtHit(drawCaveRimstone,x,y),
  },
  hoverShapes:{water:drawCaveRiverOutline,drips:drawCaveDripSpire,
    lantern:g=>state.px<150?drawCaveLantern(g):drawCaveGuideLantern(g),
    echo:drawCaveEchoSpire,rims:drawCaveRimstone},
  sources:[
    {id:'drips',name:'钟乳石滴水',x:152,y:65,base:.36,r:150,bed:[],accents:[{type:'caveDrip',every:3.6}],color:'#bfa093',petReact:false,ripple:false},
    {id:'lantern',name:'洞灯火苗',x:45,y:132,base:.16,r:108,bed:['fire'],accents:[],color:'#ffbc7d',ripple:false},
    {id:'echo',name:'洞壁回响',x:270,y:85,base:.22,r:146,bed:[],accents:[{type:'caveStoneTap',every:18.9}],color:'#9884a8',petReact:false,ripple:false},
    {id:'rims',name:'石池漫水',x:62,y:125,base:.27,r:115,bed:['caveTrickle'],accents:[],color:'#87b8ac',fade:1,ripple:false},
    {id:'water',name:'地下河缓流',x:169,y:119,ambient:true,base:.58,bed:['caveFlow'],accents:[],color:'#659a9d',fade:1.15},
  ],
  lights:[{x:45,y:133,r:63,rx:71,ry:51,item:'lantern',soft:true,halo:true,haloA:.20,flicker:true},
    {x:289,y:132,r:51,rx:59,ry:51,item:'lantern',soft:true,halo:true,haloA:.23,flicker:true}],
  environment:{
    create:()=>({flow:0,echoAt:-100}),
    update(dt,fx,byId){fx.environment.flow+=dt*byId.water.vis;},
  },
  overlay(g,layer,{t,fx,byId}) {
    if(layer!=='back')return false;
    paintCaveRiverMotion(g,t,fx,byId);
    paintCaveDrips(g,t,byId.drips.vis);
    paintCaveRimstoneMotion(g,t,byId.rims.vis);
    drawCaveLantern(g,byId.lantern.vis>.12);
    drawCaveGuideLantern(g,byId.lantern.vis>.12);
    const job=fx.moment;
    if(job?.playing&&job.def.id==='karst-survey-map')drawCaveSurvey(g,job.age/job.def.duration);
    return true;
  },
};
const caveMaskCache=new Map();
function caveArtHit(draw,x,y) {
  if(!caveMaskCache.has(draw)) {
    const layer=makeCanvas(W,H);
    draw(layer.g);
    caveMaskCache.set(draw,layer.g.getImageData(0,0,W,H).data);
  }
  return caveMaskCache.get(draw)[(y*W+x)*4+3]>127;
}

function drawCaveDripSpire(g){drawCaveHangingSpire(g,...caveDripSpire,false);}
function drawCaveEchoSpire(g){drawCaveSpire(g,...caveEchoSpire);}
SCENES.push(KARST);

