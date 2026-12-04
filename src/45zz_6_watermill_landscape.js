'use strict';

const millFarRidge=[[0,63],[15,58],[33,62],[52,51],[75,50],[94,56],[112,56],[124,62],[142,57],[152,58],
  [166,66],[177,70],[192,70],[212,62],[232,57],[254,61],[276,53],[294,51],[307,57],[320,55]];
const millHorizon=[[0,79],[14,74],[24,66],[37,64],[47,57],[55,56],[63,50],[74,47],[85,48],[97,53],
  [106,54],[115,62],[129,67],[139,66],[153,73],[172,76],[186,72],[199,66],[211,62],[224,53],
  [236,53],[245,48],[257,49],[272,56],[284,59],[294,64],[304,62],[320,71]];
const millMidRidge=[[0,93],[20,88],[33,88],[48,82],[62,76],[76,78],[92,85],[111,83],[125,88],[146,91],
  [159,96],[181,91],[200,85],[209,79],[224,74],[237,76],[246,73],[259,75],[270,80],[286,75],[303,73],[320,80]];
const millLowHill=[[0,105],[23,102],[46,98],[69,102],[92,97],[118,102],[143,99],[164,103],
  [179,96],[192,92],[208,93],[224,91],[242,93],[264,88],[282,91],[303,85],[320,88]];
const millChannelTop=[[0,112],[20,111],[47,110],[74,114],[99,115],[121,111],[146,113],[167,105],
  [186,106],[211,109],[231,103],[253,101],[276,100],[295,95],[320,96]];
const millChannelBottom=[[0,146],[20,144],[48,144],[72,147],[96,146],[115,143],[137,148],[157,145],
  [177,139],[190,135],[199,142],[209,141],[218,134],[238,136],[258,131],[283,130],[304,125],[320,127]];
const millRiverClip=scenePolygonClip([[...millChannelTop,...millChannelBottom.slice().reverse()]]);
const millLandPath=[[0,161],[29,157],[51,160],[84,158],[113,152],[134,152],[161,156],[196,153],
  [218,152],[240,150],[264,156],[292,155],[320,148],[320,167],[293,171],[264,171],[239,164],
  [213,166],[182,169],[154,169],[128,165],[113,168],[85,174],[50,175],[23,170],[0,173]];
const millPathClip=scenePolygonClip([millLandPath]);

function paintMillValley(g,R) {
  const c=PAL;
  sceneRidge(g,millFarRidge,116,c.millRidgeMist);
  sceneRidge(g,millHorizon,114,c.millFar);
  g.save();g.clip(scenePolygonClip([[...millHorizon,[W,114],[0,114]]]));
  const stoneFaces=[
    [[4,77],[24,66],[37,64],[47,57],[55,56],[63,50],[74,47],[83,48],[77,52],[67,55],[63,63],[47,68],[44,75],[27,78],[17,87],[0,92]],
    [[76,48],[85,48],[97,53],[106,54],[116,62],[129,67],[145,69],[153,74],[132,81],[116,74],[105,71],[101,65],[91,62],[87,55]],
    [[130,68],[139,66],[153,73],[172,76],[186,72],[175,82],[156,87],[142,85],[126,83]],
    [[184,76],[199,66],[211,62],[224,53],[236,53],[245,48],[251,49],[245,54],[232,59],[226,66],[216,70],[209,71],[197,80],[184,83]],
    [[248,49],[257,49],[272,56],[284,59],[294,64],[304,62],[320,71],[320,90],[299,89],[287,84],[271,78],[263,71],[256,68],[255,60]],
  ];
  for(const [i,face] of stoneFaces.entries())bambooPolygon(g,face,i%2?c.millRidgeShade:c.millRidgeFace);
  for(const folds of [
    [[17,76],[33,68],[43,67],[55,60],[66,59],[74,54],[84,54],[76,60],[67,63],[56,68],[44,70],[32,77],[28,80]],
    [[82,55],[92,57],[97,60],[112,63],[123,69],[118,69],[105,67],[96,63],[88,63]],
    [[180,75],[199,66],[211,64],[222,57],[235,56],[246,51],[253,53],[240,57],[233,60],[224,61],[211,69],[200,70],[191,76]],
    [[250,59],[262,62],[273,64],[283,68],[293,70],[304,68],[313,73],[312,77],[303,75],[293,77],[279,74],[267,71],[257,70]],
  ])bambooPolygon(g,folds,c.millSlopeLight);
  for(const fold of [
    [[10,83],[27,79],[45,79],[58,73],[69,72],[84,66],[92,69],[75,75],[63,78],[53,86],[23,91]],
    [[186,80],[204,75],[217,73],[235,64],[243,63],[255,65],[242,69],[237,73],[218,78],[211,84],[195,87]],
    [[253,73],[265,76],[280,76],[294,83],[306,83],[320,85],[320,95],[301,91],[288,89],[274,86],[258,84]],
  ])bambooPolygon(g,fold,c.millSlopeGreen);
  for(const ledge of [
    [[35,68],[47,63],[57,60],[65,54],[74,53]],[[45,78],[58,73],[65,73],[78,67],[92,70]],
    [[103,61],[113,67],[127,72],[141,75]],[[194,78],[208,71],[219,68],[227,61],[240,57]],
    [[220,83],[234,76],[247,72],[257,72],[275,80]],[[265,60],[277,65],[292,69],[307,71]],
  ])for(let j=1;j<ledge.length;j++)townPixelLine(g,...ledge[j-1],...ledge[j],c.millRidgeFace);
  g.restore();
  sceneRidge(g,millMidRidge,121,c.millHill);
  for(const shape of [
    [[0,92],[22,86],[36,88],[48,82],[72,79],[62,88],[52,96],[30,102],[0,105]],
    [[74,88],[111,77],[126,85],[145,85],[129,93],[117,94],[110,101],[82,104]],
    [[175,92],[198,87],[215,79],[233,69],[248,76],[228,76],[217,84],[213,89],[198,100],[176,101]],
    [[252,84],[270,78],[288,67],[302,70],[320,76],[320,90],[303,83],[283,81],[270,90]],
  ])bambooPolygon(g,shape,c.millRidgeFace);
  for(let x=0;x<W;x+=3+Math.floor(R()*5)){
    const y=Math.round(bambooProfile(millMidRidge,x))+7+Math.floor(R()*8);
    sceneWoodlandFir(g,x,y,5+Math.floor(R()*7),c.millHill,c.millRidgeFace,c.millHill,x%3);
  }
  sceneRidge(g,millLowHill,125,c.millGrass);
  for(let x=-2;x<W+6;x+=7+Math.floor(R()*7)){
    const y=Math.round(bambooProfile(millLowHill,x))+7+Math.floor(R()*9),h=10+Math.floor(R()*11);
    if(x>23&&x<135&&x%3===0)continue;
    sceneWoodlandFir(g,x,y,h,c.millPine,c.millFoliage,c.millPineDark,x%4);
  }
  // The sunlit strip between the woodland and the far river bank.
  const shore=millChannelTop.map(([x,y])=>[x,y-3]);
  sceneRidge(g,shore,124,c.millTurfWarm);
  for(let x=0;x<W;x+=4+Math.floor(R()*5)){
    const y=Math.round(bambooProfile(shore,x));
    rect(g,x,y+1,2+Math.round(R()*3),1,c.millTurfShade);
  }
}

const millWoodland=[
  [186,23,8],[209,24,3],[226,21,6],[258,25,4],[279,24,10],
  [5,27,11],[18,22,7],[198,28,13],[216,15,9],[241,28,2],[271,13,1],[291,32,5],[309,29,15],[318,22,19],
];
const millWoodlandLayer=makeCanvas(W,H);
let millWoodlandKey;

function drawMillSeasonalWoodland(target,dn) {
  const winter=dn.season.winter,key=Math.round(dn.h*6)+'|'+dn.season.key+'|'+Math.round(dn.snowCover*40);
  const {c,g}=millWoodlandLayer;
  if(millWoodlandKey!==key){
    millWoodlandKey=key;
    g.clearRect(0,0,W,H);
    const bark=farmSeasonTone(dn,'millTimber'),barkLit=farmSeasonTone(dn,'millBoard');
    const leaf=farmSeasonTone(dn,'millFoliage'),sun=farmSeasonTone(dn,'millFoliageLit'),
      shade=farmSeasonTone(dn,'millPineDark'),snow=farmSeasonTone(dn,'farmSnowSlope');
    for(const [x,h,seed] of millWoodland) {
      const ground=Math.round(bambooProfile(millChannelTop,x))-4;
      drawMillBroadleaf(g,x,ground,h,seed,winter,dn.snowCover,[bark,barkLit,leaf,sun,shade,snow]);
    }
  }
  target.drawImage(c,0,0);
}

function drawMillBroadleaf(g,x,y,h,seed,winter,snowCover,[bark,barkLit,leaf,sun,shade,snow]) {
  const R=seeded(730+seed*17),w=Math.max(4,Math.round(h*(seed%2?.23:.32))),lean=(seed%5-2)*.84;
  const point=(dx,dy)=>[x+dx*w+lean*dy,y-h*dy];
  townPixelLine(g,...point(0,0),...point(-.16,.55),bark);
  townPixelLine(g,...point(.13,.03),...point(.02,.54),barkLit);
  townPixelLine(g,...point(-.16,.55),...point(.03,.89),bark);
  const branches=[
    [[-.08,.36],[-.46,.54],[-.91,.70]],[[0,.43],[.42,.58],[.89,.73]],
    [[-.15,.56],[-.45,.73],[-.61,.88]],[[.0,.64],[.36,.80],[.56,.92]],
    [[0,.68],[.02,.83],[.08,1.01]],[[0,.31],[-.29,.43],[-.78,.52]],
  ];
  for(const [i,path] of branches.entries()){
    const [stem,bend,tip]=path.map(([dx,dy])=>point(dx,dy));
    townPixelLine(g,...stem,...bend,bark);
    townPixelLine(g,...bend,...tip,i%2?bark:barkLit);
    const side=i%2?1:-1;
    townPixelLine(g,...bend,...point(path[1][0]+side*.31,path[2][1]-.02),bark);
    if(snowCover>.36)px(g,tip[0]-1,tip[1]+1,snow);
  }
  for(const [i,path] of branches.entries()){
    const [cx,cy]=point(...path[2]),radius=(.49+R()*.28)*w;
    const leaves=1-smooth01((winter-(i%3)*.07-.11)/.64);
    if(leaves<.04)continue;
    const r=Math.max(1,Math.round(radius*leaves)),rh=Math.max(1,Math.round(r*.70));
    g.globalAlpha=leaves;
    farmOval(g,cx,cy,r,rh,shade);
    farmOval(g,cx-1,cy-1,Math.max(1,r-1),Math.max(1,rh-1),leaf);
    if(r>2)rect(g,cx-r+1,cy-rh+1,r,1,sun);
    g.globalAlpha=1;
  }
  seasonSnowLedge(g,x-3,y,7,1,snowCover,snow,barkLit);
}

function drawMillStone(g,x,y,w,h) {
  const c=PAL;
  farmOval(g,x+1,y+1,w*.54,1.5,c.millTurfShade);
  const a=[x-w*.52,y],b=[x-w*.31,y-h*.71],peak=[x+w*.07,y-h],
    d=[x+w*.43,y-h*.52],e=[x+w*.51,y];
  bambooPolygon(g,[a,b,peak,d,e,[x+w*.22,y+1],[x-w*.18,y+1]],c.millStoneDark);
  bambooPolygon(g,[a,b,peak,d,[x+w*.14,y-h*.33],[x-w*.18,y-h*.24]],c.millSill);
  townPixelLine(g,...b,...peak,c.millStoneLit);
  if(w>11)rect(g,x-4,y-2,4,1,c.millLeaf);
}

function drawMillRushes(g,x,y,seed,flower=false) {
  const c=PAL,R=seeded(seed);
  for(let i=0;i<7;i++) {
    const a=x+Math.round(R()*13),b=y+Math.round(R()*3),h=3+Math.round(R()*7),lean=Math.round(R()*6)-3;
    townPixelLine(g,a,b,a+lean,b-h,i%3?c.millTurfShade:c.millPine);
    townPixelLine(g,a,b-2,a+lean+2,b-h+3,c.millFoliage);
    if(i%3===0)px(g,a+lean,b-h,flower?c.millCanvas:c.millGrain);
  }
}

function paintMillNearBank(g,R) {
  const c=PAL,offset=d=>millChannelBottom.map(([x,y])=>[x,y+d]);
  sceneRidge(g,millChannelBottom,H,c.millMud);
  sceneRidge(g,offset(3),H,c.millTurfShade);
  sceneRidge(g,offset(7),H,c.millGrass);
  bambooPolygon(g,millLandPath,c.millPath);
  g.save();g.clip(millPathClip);
  bambooPolygon(g,[[0,166],[34,161],[64,166],[106,156],[139,157],[158,162],[217,158],
    [239,156],[271,161],[298,162],[320,155],[320,163],[287,168],[234,162],[186,165],[156,166],[117,164],
    [93,170],[59,171],[28,166],[0,170]],c.millMud);
  for(let i=0;i<81;i++){
    const x=Math.round(R()*W),y=147+Math.round(R()*32);
    rect(g,x,y,1+Math.round(R()*5),1,i%4?c.millPath:c.millStoneLit);
  }
  g.restore();
  for(let i=0;i<48;i++){
    const x=Math.round(R()*W),y=Math.round(bambooProfile(millChannelBottom,x))+3+Math.round(R()*8);
    rect(g,x,y,1+Math.round(R()*5),1,i%3?c.millTurfWarm:c.millShore);
  }
  for(const [x,y,w,h] of [[11,149,15,6],[33,148,13,5],[49,151,10,4],[72,146,10,5],
    [160,150,15,5],[175,143,12,5],[223,138,14,5],[255,136,13,6],[271,134,13,4],
    [305,132,18,7],[312,155,16,5],[25,177,16,5],[143,175,11,5],[220,177,13,4]])drawMillStone(g,x,y,w,h);
  for(const [i,[x,y]] of [[0,149],[39,154],[62,151],[147,150],[169,150],[217,145],[248,141],[259,136],
    [274,145],[302,137],[309,152],[37,176],[188,176],[272,177]].entries())drawMillRushes(g,x,y,544+i*29,i%3===0);
}
