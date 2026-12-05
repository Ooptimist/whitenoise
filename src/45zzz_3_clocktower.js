'use strict';

const towerDial=[86,64,36],towerSmallDial=[271,124,10];
const towerSeats=sceneBenchSeats('towerBench',[103,130],147,163);
const towerGears=[
  {x:184,y:63,r:22,teeth:28,ratio:1,phase:.12},
  {x:221,y:63,r:15,teeth:19,ratio:-28/19,phase:.08},
  {x:244,y:78,r:12,teeth:15,ratio:28/15,phase:.19},
  {x:254,y:53,r:15,teeth:19,ratio:-28/19,phase:.14},
  {x:194,y:95,r:12,teeth:15,ratio:-28/15,phase:.03},
];
const towerWindow=[[10,98],[10,47],[12,40],[16,35],[22,32],[27,32],[33,35],[37,40],[39,47],[39,98]];
const towerWindowClip=scenePolygonClip([towerWindow]);
const towerMullions=[[23,33,2,65],[10,58,29,3],[10,77,29,3]];
const towerLightLayer=makeCanvas(W,H);
const towerShadowLayer=makeCanvas(W,H);
const towerRoomFloor=121;
const towerFloorScale=y=>.67+(y-towerRoomFloor)*.0143;
const towerFloorX=(column,y)=>148+column*towerFloorScale(y);
const towerFloorCasters=[
  {id:'towerToolChest',y:144,windowFill:1},
  {id:'towerPartsTray',y:151,windowFill:.94},
  {id:'towerBench',y:158,windowFill:.81},
  {id:'towerWinder',y:155,windowFill:.36},
];
const towerRidges=[
  [[0,65],[17,61],[29,56],[47,63],[64,61],[84,68],[106,69],[127,58],[148,55],[166,62],
    [183,65],[201,61],[224,68],[246,63],[268,53],[283,57],[296,62],[320,68]],
  [[0,77],[25,70],[48,74],[60,69],[84,74],[110,77],[126,73],[154,76],[172,70],
    [196,75],[219,70],[242,76],[269,70],[291,75],[320,72]],
  [[0,87],[16,82],[34,79],[62,85],[82,82],[112,89],[143,84],[174,80],
    [198,86],[224,81],[249,83],[280,76],[307,83],[320,82]],
];
const towerHorizon={horizon:x=>bambooProfile(towerRidges[0],x)};
const towerVillage=[[8,89,13,6],[33,88,15,7],[57,93,17,8],[90,90,14,6],[115,98,13,6],
  [149,91,18,8],[174,94,15,7],[201,95,19,7],[236,89,14,6],[267,88,15,7],[295,96,17,8]];
const towerOutdoorTrees=[[7,100,1.03],[30,100,.84],[50,99,.91],[76,107,1.3],[108,102,.95],
  [134,99,.83],[161,108,1.25],[191,103,1.04],[220,100,.83],[254,101,.96],[285,103,1.06],[314,100,1.1]];

function drawTowerNumeral(g,text,x,y,color) {
  const widths={I:1,V:3,X:3};
  let left=Math.round(x-([...text].reduce((w,s)=>w+widths[s]+1,-1))/2);
  for(const glyph of text){
    if(glyph==='I')rect(g,left,y,1,5,color);
    if(glyph==='V'){
      townPixelLine(g,left,y,left+1,y+4,color);
      townPixelLine(g,left+2,y,left+1,y+4,color);
    }
    if(glyph==='X'){
      townPixelLine(g,left,y,left+2,y+4,color);
      townPixelLine(g,left+2,y,left,y+4,color);
    }
    left+=widths[glyph]+1;
  }
}

function drawTowerDial(g,[x,y,r],clock,seconds=null) {
  const c=PAL,large=r>20;
  pixCircle(g,x+1,y+1,r+4,c.clockShadow);
  pixCircle(g,x,y,r+3,c.clockBronze);
  pixCircle(g,x-1,y-1,r+2,c.clockGold);
  pixCircle(g,x,y,r+1,c.clockCopper);
  pixCircle(g,x,y,r,c.clockMark);
  pixCircle(g,x,y,r-2,c.clockDialShade);
  pixCircle(g,x,y-1,r-3,c.clockPaper);
  if(large){
    const radius=r-6;
    g.save();g.beginPath();g.arc(x,y,r-3,0,TAU);g.clip();
    bambooPolygon(g,[[x-radius,y-19],[x-10,y-radius],[x+18,y-radius],[x+5,y-radius+7],[x-radius,y-9]],c.clockCream);
    bambooPolygon(g,[[x+14,y+8],[x+radius,y+5],[x+radius,y+radius],[x-5,y+radius]],c.clockDialShade);
    g.restore();
    const glyphs=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    for(let i=0;i<12;i++){
      const angle=i*TAU/12;
      drawTowerNumeral(g,glyphs[i],x+Math.sin(angle)*(r-13),Math.round(y-Math.cos(angle)*(r-13)-2),c.clockMark);
    }
    for(const side of [-1,1])rect(g,x+side*4-1,y+12,3,1,c.clockCopper);
    rect(g,x-4,y+14,9,1,c.clockDialShade);
  }
  for(let i=0;i<60;i++){
    if(!large&&i%5)continue;
    const a=i*TAU/60,cs=Math.sin(a),sn=-Math.cos(a),inner=r-(i%5?5:7),outer=r-4;
    townPixelLine(g,x+cs*inner,y+sn*inner,x+cs*outer,y+sn*outer,i%5?c.clockBronze:c.clockMark);
  }
  const minute=clock%1*TAU,hour=(clock%12)/12*TAU;
  for(const [a,len,width] of [[hour,r*.47,large?2:1],[minute,r*.67,1]]){
    const u=Math.sin(a),v=-Math.cos(a),s=Math.cos(a)*width,t=Math.sin(a)*width;
    bambooPolygon(g,[[x-s-u*3,y-t-v*3],[x+s-u*3,y+t-v*3],[x+u*len,y+v*len]],c.clockMark);
    if(large)townPixelLine(g,x,y,x+u*len*.72,y+v*len*.72,c.clockShadow);
  }
  if(seconds!==null){
    const a=seconds/60*TAU;
    townPixelLine(g,x,y,x+Math.sin(a)*(r-4),y-Math.cos(a)*(r-4),c.clockCopper);
  }
  pixCircle(g,x,y,large?2:1,c.clockBronze);px(g,x-1,y-1,c.clockGold);
}

function towerBolt(g,x,y,color=PAL.clockPatinaLight) {
  rect(g,x-1,y-1,3,3,PAL.clockNavy);px(g,x-1,y-1,color);px(g,x+1,y+1,PAL.clockBronze);
}

function drawTowerGear(g,def,angle) {
  const c=PAL,{x,y,r,teeth,ratio,phase}=def,a=angle*ratio+phase;
  const toothDepth=Math.max(2,r*.13),pitch=TAU/teeth;
  const point=(d,s)=>[x+Math.cos(s)*d,y+Math.sin(s)*d];
  pixCircle(g,x+1,y+1,r-1,c.clockShadow);
  for(let i=0;i<teeth;i++){
    const u=a+i*pitch;
    bambooPolygon(g,[point(r-toothDepth,u-pitch*.45),point(r+1,u-pitch*.29),
      point(r+1,u+pitch*.24),point(r-toothDepth,u+pitch*.42)],i%4===0?c.clockBrass:c.clockBronze);
  }
  pixCircle(g,x,y,r-toothDepth,c.clockCopper);
  pixCircle(g,x,y,r-toothDepth-1,c.clockGold);
  pixCircle(g,x,y,r-toothDepth-3,c.clockBronze);
  pixCircle(g,x,y,r-toothDepth-4,c.clockNavy);
  const spokes=r>20?6:5;
  for(let i=0;i<spokes;i++){
    const u=a+i*TAU/spokes,d=r-toothDepth-3;
    bambooPolygon(g,[point(3,u-.37),point(d,u-.18),point(d,u+.14),point(3,u+.35)],c.clockBronze);
    townPixelLine(g,...point(4,u-.08),...point(d-.5,u-.07),c.clockBrass);
    if(r>20)px(g,...point(d-1,u+.14),c.clockGold);
  }
  pixCircle(g,x,y,r>20?5:4,c.clockShadow);
  pixCircle(g,x,y,r>20?4:3,c.clockPatina);
  towerBolt(g,x,y,c.clockGold);
}

function drawTowerFrame(g) {
  const c=PAL;
  bambooPolygon(g,[[144,40],[150,31],[277,31],[288,41],[288,115],[280,125],[148,125],[144,118]],c.clockShadow);
  rect(g,150,37,132,84,c.clockNavy);
  rect(g,155,43,122,74,c.clockShadow);
  for(const x of [162,178,194,210,226,242,258,274]){
    rect(g,x,44,1,72,c.clockNavy);
    for(const y of [46,112])px(g,x+1,y,c.clockBronze);
  }
  for(const x of [153,279]){
    rect(g,x,35,5,87,c.clockIron);rect(g,x,37,1,83,c.clockPatinaLight);
    for(const y of [39,76,116])towerBolt(g,x+2,y);
  }
  for(const y of [37,116]){
    rect(g,148,y,138,5,c.clockIron);rect(g,150,y,132,1,c.clockPatina);
  }
  bambooPolygon(g,[[160,64],[174,58],[225,58],[247,71],[273,74],[273,78],[245,78],
    [224,65],[175,65],[160,68]],c.clockPatina);
  bambooPolygon(g,[[181,65],[189,65],[199,98],[207,108],[205,111],[193,101]],c.clockIron);
  bambooPolygon(g,[[222,65],[226,60],[251,49],[273,44],[273,49],[252,55]],c.clockIron);
  bambooPolygon(g,[[211,74],[216,71],[228,82],[229,89],[223,92],[220,85]],c.clockIron);
  rect(g,221,86,10,5,c.clockPatina);
  towerBolt(g,221,86,c.clockBrass);
  towerBolt(g,230,87,c.clockBrass);
  for(const [x,drop] of [[265,98],[274,110]]){
    townPixelLine(g,x,76,x,drop,c.clockMetal);
    for(let y=79;y<drop;y+=3)px(g,x+1,y,c.clockCopper);
    bambooPolygon(g,[[x-3,drop],[x+3,drop],[x+4,drop+4],[x+3,drop+8],[x-3,drop+8],[x-4,drop+4]],c.clockBronze);
    rect(g,x-2,drop+1,2,6,c.clockBrass);
  }
  rect(g,161,108,18,5,c.clockBronze);rect(g,162,109,15,3,c.clockCopper);
  rect(g,164,109,7,1,c.clockGold);px(g,176,110,c.clockGold);
  rect(g,147,123,138,2,c.clockBronze);
}

function drawTowerPendulum(g,phase=0) {
  const c=PAL,pivotX=225,pivotY=91;
  const a=Math.sin(phase)*.22,x=pivotX+Math.sin(a)*43,y=pivotY+Math.cos(a)*43;
  bambooPolygon(g,[[217,89],[229,89],[231,92],[228,94],[221,94],[218,93]],c.clockIron);
  towerBolt(g,pivotX,pivotY,c.clockGold);
  townPixelLine(g,pivotX,pivotY+2,x,y,c.clockCopper);
  townPixelLine(g,pivotX-1,pivotY+3,x-1,y,c.clockBrass);
  pixCircle(g,x+1,y+1,7,c.clockShadow);pixCircle(g,x,y,7,c.clockBronze);
  pixCircle(g,x-1,y-1,6,c.clockGold);pixCircle(g,x,y,5,c.clockBrass);
  rect(g,x-3,y-4,3,1,c.clockCream);rect(g,x-3,y-2,1,3,c.clockGold);
  px(g,x+2,y+3,c.clockCopper);
}

function drawTowerWinder(g,small=0,winding=0) {
  const c=PAL;
  for(const x of [245,291]){
    bambooPolygon(g,[[x-2,144],[x+3,144],[x+3,150],[x+4,155],[x-2,155],[x-3,151]],c.clockShadow);
    rect(g,x-1,145,2,9,c.clockWood);rect(g,x-3,154,7,1,c.clockOakDark);
  }
  bambooPolygon(g,[[241,141],[248,135],[289,135],[299,141],[296,147],[242,147]],c.clockBeam);
  bambooPolygon(g,[[241,141],[248,135],[289,135],[299,141],[296,143],[242,143]],c.clockOakLight);
  rect(g,244,143,50,2,c.clockWood);rect(g,259,145,22,5,c.clockOakDark);
  rect(g,260,146,20,3,c.clockWood);px(g,268,147,c.clockBrass);px(g,272,147,c.clockBrass);
  bambooPolygon(g,[[255,137],[255,122],[260,114],[265,110],[277,110],[282,113],[287,121],
    [287,137],[290,138],[290,140],[252,140],[252,138]],c.clockShadow);
  bambooPolygon(g,[[257,137],[257,122],[261,116],[266,112],[276,112],[282,117],[285,122],[285,136]],c.clockWood);
  townPixelLine(g,258,124,260,118,c.clockEnd);rect(g,264,112,13,1,c.clockGold);
  drawTowerDial(g,towerSmallDial,small,small*3600%60);
  rect(g,258,136,26,2,c.clockCopper);rect(g,263,136,16,1,c.clockGold);
  const x=286,y=134,xx=x+Math.cos(winding)*5,yy=y+Math.sin(winding)*4;
  pixCircle(g,x,y,2,c.clockBronze);
  townPixelLine(g,x,y,xx,yy,c.clockGold);rect(g,xx-1,yy-1,3,2,c.clockCopper);
  bambooPolygon(g,[[245,139],[247,137],[253,137],[252,140],[245,141]],c.clockPaper);
  townPixelLine(g,247,138,251,138,c.clockCopper);
  rect(g,292,133,3,5,c.clockPatina);rect(g,293,130,1,4,c.clockBronze);px(g,294,130,c.clockGold);
}

function drawTowerBench(g) {
  const c=PAL;
  for(const x of [95,139]){
    bambooPolygon(g,[[x-2,147],[x+4,147],[x+3,154],[x+4,158],[x-3,158],[x-3,154]],c.clockShadow);
    rect(g,x-1,149,2,7,c.clockOakLight);
  }
  rect(g,100,154,39,2,c.clockBeam);
  bambooPolygon(g,[[90,148],[94,142],[104,140],[133,140],[143,142],[148,148],[147,152],[91,152]],c.clockOakDark);
  bambooPolygon(g,[[91,147],[95,143],[104,141],[133,141],[142,143],[146,146],[143,149],[95,149]],c.clockCloth);
  townPixelLine(g,96,144,104,142,c.clockClothLit);rect(g,105,142,27,1,c.clockClothLit);
  for(const x of [101,109,117,125,133,141])px(g,x,147,c.clockLabel);
  rect(g,93,149,52,2,c.clockWood);rect(g,95,150,48,1,c.clockEnd);
}

function drawTowerToolChest(g) {
  const c=PAL;
  bambooPolygon(g,[[7,135],[12,129],[32,128],[40,132],[38,143],[10,144]],c.clockShadow);
  bambooPolygon(g,[[9,135],[13,130],[33,129],[38,132],[36,137],[13,138]],c.clockOakLight);
  rect(g,12,137,24,6,c.clockWood);
  for(const x of [13,31])rect(g,x,136,2,7,c.clockBronze);
  rect(g,21,137,7,3,c.clockLabel);rect(g,22,138,5,1,c.clockMark);
}

function drawTowerPartsTray(g) {
  const c=PAL;
  bambooPolygon(g,[[44,141],[49,136],[61,135],[69,139],[67,150],[44,151]],c.clockBeam);
  bambooPolygon(g,[[44,141],[48,136],[62,135],[69,138],[65,143],[47,143]],c.clockOakLight);
  bambooPolygon(g,[[47,140],[49,137],[60,136],[65,138],[62,141],[49,142]],c.clockShadow);
  for(const [x,y] of [[51,139],[56,138],[61,139]]){
    pixCircle(g,x,y,2,c.clockBrass);px(g,x,y,c.clockNavy);
  }
  rect(g,46,144,19,2,c.clockWood);rect(g,46,147,19,1,c.clockGrain);
  rect(g,49,150,14,1,c.clockBronze);
}

function drawTowerLamp(g,x,y) {
  const c=PAL;
  rect(g,x-6,y+4,13,2,c.clockOakDark);rect(g,x-6,y+3,13,1,c.clockEnd);
  rect(g,x-1,y-14,2,18,c.clockShadow);
  bambooPolygon(g,[[x-5,y-14],[x-4,y-17],[x+4,y-17],[x+6,y-14],[x+4,y-13],[x-4,y-13]],c.clockBronze);
  bambooPolygon(g,[[x-4,y-13],[x+4,y-13],[x+3,y-5],[x-3,y-5]],c.clockGlass);
  rect(g,x-2,y-12,4,6,c.clockPaper);rect(g,x-1,y-10,2,5,c.clockGold);
  rect(g,x-4,y-5,8,2,c.clockBronze);
}

function drawTowerWindowFrame(g) {
  const c=PAL;
  bambooPolygon(g,[[6,99],[6,46],[9,38],[14,32],[21,28],[28,28],[35,32],[40,38],[43,46],[43,99]],c.clockShadow);
  bambooPolygon(g,[[8,98],[8,46],[11,39],[15,33],[22,30],[27,30],[34,33],[38,39],[41,46],[41,98]],c.clockOakLight);
  g.save();g.globalCompositeOperation='destination-out';g.fill(towerWindowClip);g.restore();
  drawTowerMullions(g,key=>c[key]);
  bambooPolygon(g,[[8,97],[41,97],[44,100],[42,104],[5,104],[4,100]],c.clockShadow);
  rect(g,6,99,36,2,c.clockOakLight);rect(g,8,101,31,1,c.clockBeam);
}

function drawTowerMullions(g,tone) {
  for(const [x,y,w,h] of towerMullions){
    rect(g,x,y,w,h,tone('clockBeam'));
    rect(g,x,y,w>h?w:1,w>h?1:h,tone('clockOakLight'));
  }
}

function drawTowerSky(g,dn,t,tone) {
  const {warm,sun}=dn;
  const sky=g.createLinearGradient(0,0,0,HORIZON+13);
  sky.addColorStop(0,tone([108,169,190],[25,41,67],'sky'));
  sky.addColorStop(.58,tone([161,195,199],[49,65,96],'sky'));
  sky.addColorStop(1,tone([222,215,174],[85,95,123],'sky'));
  g.fillStyle=sky;g.fillRect(0,0,W,H);
  if(warm>.02){
    const glow=g.createRadialGradient(sun.x,HORIZON,0,sun.x,HORIZON,75);
    glow.addColorStop(0,`rgba(255,156,107,${warm*.70})`);
    glow.addColorStop(1,'rgba(255,156,107,0)');
    g.fillStyle=glow;g.fillRect(0,0,W,HORIZON+13);
  }
  drawSkyBodies(g,towerHorizon,dn,t);
  FARM.paintClouds(g,t,dn,0);
}

function drawTowerWindowTree(g,dn,[x,y,s],i,tone) {
  const {season,snowCover}=dn;
  const branches=[[-5,-12],[-2,-16],[3,-16],[5,-11]],bark=tone([92,102,83],[43,55,70]);
  townPixelLine(g,x,y,x+s,y-17*s,bark);
  for(const [j,[dx,dy]] of branches.entries()){
    const u=x+dx*s,v=y+dy*s,leaves=1-smooth01((snowCover-.16-j*.08)/.58);
    townPixelLine(g,x,y-8*s,u,v+2,bark);
    if(leaves>.03){
      const leaf=tone(j%2?[110,148,95]:[83,129,96],[44,70,73],'green');
      g.globalAlpha=leaves;farmOval(g,u,v,4.4*s,3.3*s,leaf);
      if((i+j)%2===0){
        g.globalAlpha=leaves*season.spring;
        rect(g,u-2,v-2,3,1,tone([226,177,171],[111,83,108]));px(g,u+2,v-1,tone([235,207,185],[130,95,113]));
      }
      g.globalAlpha=1;
    }
    if(snowCover>.2)seasonSnowLedge(g,u-2,v+1,5,1,snowCover,farmSeasonTone(dn,'farmSnow'),farmSeasonTone(dn,'farmSnowSlope'));
  }
}

function drawTowerExteriorWorld(g,dn,t) {
  const {day,lit,season,snowCover}=dn;
  const tone=(a,b,role='distance')=>seasonOutsideColor(day,a,b,role,season);
  drawTowerSky(g,dn,t,tone);
  const slopes=[
    [[162,183,184],[70,88,117]],[[132,164,147],[52,76,101]],[[110,148,117],[43,66,82]],
  ];
  const ridgeLit=tone([190,202,191],[81,101,113]);
  for(const [i,ridge] of towerRidges.entries()){
    sceneRidge(g,ridge,H,tone(...slopes[i],i===2?'ground':'distance'));
    if(i<2)for(let x=0;x<W;x++){
      if(x%3!==0)px(g,x,bambooProfile(ridge,x),ridgeLit);
    }
  }
  const lane=tone([177,163,134],[66,74,91],'soil');
  bambooPolygon(g,[[167,84],[174,85],[155,92],[125,98],[79,105],[44,114],[25,124],[17,141],[0,145],
    [11,132],[29,120],[50,109],[79,102],[124,95],[155,89]],lane);
  const wall=tone([204,177,137],[80,80,91]),roof=tone([135,108,104],[64,60,81]);
  const glass=tone([116,146,144],[49,64,82]),snow=farmSeasonTone(dn,'farmSnow');
  for(const [x,y,w,h] of towerVillage){
    rect(g,x,y,w,6,wall);
    bambooPolygon(g,[[x-1,y],[x+2,y-h],[x+w-2,y-h],[x+w+1,y+1]],roof);
    for(let u=x+2;u<x+w-2;u+=5)rect(g,u,y+2,2,3,lit>.52?PAL.clockGold:glass);
    if(snowCover>.06){
      g.globalAlpha=snowCover;
      townPixelLine(g,x-1,y,x+2,y-h,snow);
      townPixelLine(g,x+2,y-h,x+w-2,y-h,snow);
      g.globalAlpha=1;
    }
  }
  towerOutdoorTrees.forEach((tree,i)=>drawTowerWindowTree(g,dn,tree,i,tone));
  if(snowCover>.09)drawSceneSnowfall(g,dn,t,snowCover*.50);
}

function drawTowerExterior(g,dn,t) {
  // The frame crops the same scene coordinates used by the outdoor sky.
  g.save();g.clip(towerWindowClip);
  drawTowerExteriorWorld(g,dn,t);
  g.globalAlpha=.15+dn.day*.08;
  townPixelLine(g,12,51,13,46,dn.day>.4?'#edf2dc':'#97b2d3');
  townPixelLine(g,14,45,18,41,dn.day>.4?'#edf2dc':'#97b2d3');
  g.globalAlpha=1;
  drawTowerMullions(g,key=>farmSeasonTone(dn,key));
  g.restore();
}

function drawTowerBlueprint(g) {
  const c=PAL;
  rect(g,295,70,19,27,c.clockShadow);rect(g,296,71,17,25,c.clockOakLight);
  rect(g,298,73,13,21,c.clockGlass);rect(g,299,74,11,1,c.clockGlassTint);
  pixCircle(g,304,81,4,c.clockGlassTint);pixCircle(g,304,81,3,c.clockGlass);
  townPixelLine(g,304,77,304,85,c.clockGlassTint);rect(g,300,81,9,1,c.clockGlassTint);
  rect(g,300,89,8,1,c.clockGlassTint);rect(g,300,91,5,1,c.clockGlassTint);
}

function drawTowerCeiling(g) {
  const c=PAL,center=160,front=(x,y)=>center+(x-center)*(1+(21-y)*.018);
  rect(g,0,0,W,22,c.clockCeiling);
  for(const y of [4,9,15]){
    rect(g,0,y,W,1,c.clockCeilingInset);rect(g,0,y+1,W,1,c.clockCeilingEdge);
  }
  for(const [i,x] of [-6,42,90,135,182,232,281,322].entries()){
    const width=i===3||i===6?8:5;
    bambooPolygon(g,[[front(x-width-1,0),0],[front(x+width+2,0),0],[x+width+2,20],[x-width-1,20]],c.clockCeilingInset);
    bambooPolygon(g,[[front(x-width,0),0],[front(x+width,0),0],[x+width,20],[x-width,20]],c.clockBeam);
    bambooPolygon(g,[[front(x-width,0),0],[front(x-width+3,0),0],[x-width+3,20],[x-width,20]],c.clockOakLight);
    townPixelLine(g,front(x+width-1,1),1,x+width-1,18,c.clockOakDark);
    townPixelLine(g,front(x-1,3),3,x-1,17,c.clockCeilingEdge);
  }
  rect(g,0,18,W,9,c.clockShadow);
  rect(g,0,18,W,5,c.clockOakDark);rect(g,0,19,W,1,c.clockBeamEnd);
  rect(g,0,23,W,3,c.clockBeam);rect(g,0,24,W,1,c.clockEnd);
  for(const x of [13,62,108,153,205,255,305]){
    rect(g,x-4,20,9,3,c.clockCeilingEdge);
    px(g,x-3,21,c.clockBronze);px(g,x+3,21,c.clockBronze);
  }
  for(const x of [3,135,294,317]){
    bambooPolygon(g,[[x-4,25],[x+9,25],[x+5,29],[x+2,35],[x-1,35]],c.clockBeam);
    townPixelLine(g,x+8,26,x+1,33,c.clockBeamEnd);
    towerBolt(g,x+1,28,c.clockBrass);
  }
}

function drawTowerArchitecture(g,R) {
  const c=PAL;
  rect(g,0,0,W,H,c.clockPlaster);
  rect(g,0,24,W,7,c.clockPlasterShade);
  for(let y=33,i=0;y<117;y+=9,i++){
    rect(g,0,y,W,1,c.clockWall);rect(g,0,y+1,W,1,c.clockOakLight);
    for(let x=-12+(i%2)*12;x<W;x+=28){
      rect(g,x,y+2,1,7,c.clockPlasterShade);
      const u=x+4+R()*13,v=y+3+R()*3;
      rect(g,u,v,2+R()*4,1,i%3?c.clockPanel:c.clockOakLight);
    }
  }
  for(const x of [2,133,292,317]){
    rect(g,x,19,7,103,c.clockShadow);rect(g,x+1,20,5,101,c.clockBeam);
    rect(g,x+1,21,1,98,c.clockOakLight);
    for(const y of [29,60,91,114])towerBolt(g,x+4,y,c.clockBrass);
  }
  drawTowerCeiling(g);
  rect(g,0,115,W,7,c.clockBeam);rect(g,0,115,W,1,c.clockEnd);rect(g,0,120,W,2,c.clockShadow);
  // Riveted timber frame around the large dial.
  bambooPolygon(g,[[42,65],[45,45],[56,30],[71,23],[99,23],[117,33],[127,50],[130,67],
    [127,84],[117,99],[101,105],[71,105],[55,99],[44,85]],c.clockOakDark);
  for(const [x,y] of [[49,46],[59,97],[111,33],[124,80]])towerBolt(g,x,y,c.clockBrass);
  drawTowerWindowFrame(g);drawTowerBlueprint(g);
}

function drawTowerRug(g) {
  const c=PAL,left=5,right=56,far=149,near=173;
  const farScale=towerFloorScale(far),nearScale=towerFloorScale(near);
  const point=(x,depth)=>{
    const y=lerp(far,near,depth*farScale/lerp(nearScale,farScale,depth));
    return [towerFloorX(x,y),y];
  };
  const weave=(points,color)=>bambooPolygon(g,points.map(([x,depth])=>point(x,depth)),color);
  const border=(left,right,top,bottom,color)=>weave([[left,top],[right,top],[right,bottom],[left,bottom]],color);
  border(left,right,0,1,c.clockRug);
  border(left+1.6,right-1.6,.085,.915,c.clockRugPattern);
  border(left+3,right-3,.15,.85,c.clockRug);
  for(const [x,depth] of [[18,.37],[43,.37],[18,.66],[43,.66],[30.5,.52]]){
    const width=x===30.5?4:3,radius=x===30.5?.14:.10;
    weave([[x-width,depth],[x,depth-radius],[x+width,depth],[x,depth+radius]],c.clockRugPattern);
    px(g,...point(x,depth),c.clockRugEdge);
  }
  for(let x=left+1;x<right;x+=2.1){
    townPixelLine(g,...point(x,1),...point(x,1.073),c.clockRugEdge);
  }
}

function drawTowerFloor(g,R) {
  const c=PAL;
  rect(g,0,towerRoomFloor,W,H-towerRoomFloor,c.clockFloor);
  const tones=[c.clockFloorLight,c.clockWood,c.clockFloor,c.clockGrain,c.clockWood];
  for(let j=-12;j<12;j++){
    const col=j*31,a=towerRoomFloor;
    let y=a;
    do{
      const next=Math.min(H,y+(y===a?9:23)+R()*19);
      const color=tones[Math.floor(R()*tones.length)];
      for(let row=Math.round(y);row<Math.round(next);row++){
        const left=Math.round(towerFloorX(col,row)),right=Math.round(towerFloorX(col+31,row));
        rect(g,left,row,right-left,1,color);
      }
      if(next<H){
        const left=Math.round(towerFloorX(col,next)),right=Math.round(towerFloorX(col+31,next));
        rect(g,left+1,Math.round(next)-1,right-left-1,1,next<140?c.clockFloor:c.clockFloorJoint);
      }
      for(let i=0;i<2;i++){
        const at=col+4+R()*20,top=y+3+R()*7,end=Math.min(next-2,top+3+R()*6);
        if(end>top)townPixelLine(g,towerFloorX(at,top),top,towerFloorX(at,end),end,i?c.clockGrain:c.clockFloor);
      }
      y=next;
    }while(y<H);
    for(let row=a;row<H;row++)px(g,Math.round(towerFloorX(col,row)),row,row<133?c.clockFloor:c.clockFloorJoint);
  }
  drawTowerRug(g);
}

function paintClockTower(g,R,_dry,only) {
  if(only==='towerGear'){drawTowerFrame(g);towerGears.forEach(def=>drawTowerGear(g,def,0));return;}
  if(only==='towerPendulum'){drawTowerPendulum(g);return;}
  if(only==='towerWinder'){drawTowerWinder(g);return;}
  if(only==='towerBench'){drawTowerBench(g);return;}
  if(only==='towerToolChest'){drawTowerToolChest(g);return;}
  if(only==='towerPartsTray'){drawTowerPartsTray(g);return;}
  if(only==='towerLamp'){drawTowerLamp(g,145,97);drawTowerLamp(g,303,118);return;}
  if(only&&only!=='mask')return;
  drawTowerArchitecture(g,R);drawTowerFloor(g,R);
  farmOval(g,24,144,19,2,PAL.clockFloorJoint);
  farmOval(g,57,151,15,2,PAL.clockFloorJoint);
  farmOval(g,118,158,30,3,PAL.clockFloorJoint);
  farmOval(g,271,154,27,3,PAL.clockFloorJoint);
  drawTowerFrame(g);drawTowerToolChest(g);drawTowerPartsTray(g);drawTowerBench(g);drawTowerLamp(g,145,97);drawTowerLamp(g,303,118);
}

function towerLightVector(body) {
  // A high pane needs longer rays to reach the floor than the sill.
  const bearing=.39+(W/2-body.x)/W*1.83;
  const travel=1/Math.tan(.06+Math.max(0,body.alt)*.98);
  return {dx:Math.sin(bearing)*travel*.91,dy:Math.cos(bearing)*travel*.76};
}

function projectTowerWindow(light,points) {
  const {dx,dy}=light;
  return points.map(([x,y])=>[x+(towerRoomFloor-y)*dx,towerRoomFloor+(towerRoomFloor-y)*dy]);
}

function projectTowerCaster(g,caster,{dx,dy}) {
  const base=caster.y;
  g.save();
  g.transform(1,0,-dx,-dy,base*dx,base*(1+dy));
  g.drawImage(casterHoverShape(caster),0,0);
  g.restore();
}

function drawTowerWindowShadows(g,casters,ray,power,day) {
  const {g:layer,c}=towerShadowLayer;
  // Indirect window light softens distant shadows along the same ray.
  const reach=Math.min(1,1.75/Math.max(.01,Math.abs(ray.dx)),1.25/ray.dy);
  const softened={dx:ray.dx*reach,dy:ray.dy*reach};
  layer.clearRect(0,0,W,H);
  for(const caster of casters){
    layer.globalAlpha=caster.windowFill;
    projectTowerCaster(layer,caster,softened);
  }
  layer.globalAlpha=1;
  layer.save();
  layer.globalCompositeOperation='source-in';
  rect(layer,0,towerRoomFloor,W,H-towerRoomFloor,day?'#554552':'#566989');
  layer.globalCompositeOperation='destination-out';
  for(const caster of casters)layer.drawImage(casterHoverShape(caster),0,0);
  layer.restore();
  g.save();g.globalCompositeOperation='multiply';
  g.globalAlpha=power*(day?.44:.42);
  g.filter=day?'blur(0.65px)':'blur(1px)';
  g.drawImage(c,0,0);g.restore();
}

function drawTowerFloorLight(g,_fx,_items,_t,dn) {
  const daylight=dn.sun.k*dn.day*smooth01((dn.sun.alt-.06)/.23);
  const moonlight=dn.moon.k*dn.dark*smooth01((dn.moon.alt-.06)/.26)*.24;
  const day=daylight>=moonlight,k=Math.max(daylight,moonlight);
  const {g:layer,c}=towerLightLayer;
  layer.clearRect(0,0,W,H);
  if(k<.018){towerShadowLayer.g.clearRect(0,0,W,H);return;}
  const ray=towerLightVector(day?dn.sun:dn.moon);
  const casters=towerFloorCasters.filter(caster=>caster.own);
  layer.save();layer.beginPath();layer.rect(0,towerRoomFloor,W,H-towerRoomFloor);layer.clip();
  const field=layer.createLinearGradient(0,towerRoomFloor,0,H);
  field.addColorStop(0,day?'#ffe0a8':'#a9c9ee');
  field.addColorStop(1,day?'#f3be8abb':'#8db7e68c');
  bambooPolygon(layer,projectTowerWindow(ray,towerWindow),field);
  layer.globalCompositeOperation='destination-out';
  for(const [x,y,w,h] of towerMullions){
    const bar=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
    bambooPolygon(layer,projectTowerWindow(ray,bar),'#000');
  }
  for(const caster of casters){
    layer.drawImage(casterHoverShape(caster),0,0);
    projectTowerCaster(layer,caster,ray);
  }
  layer.restore();
  g.save();g.beginPath();g.rect(0,towerRoomFloor,W,H-towerRoomFloor);g.clip();
  g.globalCompositeOperation='screen';g.globalAlpha=k*.37;g.filter='blur(0.63px)';
  g.drawImage(c,0,0);g.restore();
  drawTowerWindowShadows(g,casters,ray,k,day);
}

const CLOCK_TOWER={
  id:'clocktower',name:'老钟塔机芯阁',pageBg:'#655247',seed:638,defaultClock:16.05,daynight:true,indoor:true,
  subs:{pendulum:['钟摆滴答','阁楼片刻安静']},
  stream:false,walkBehind:true,nightMax:.41,groundY:towerRoomFloor,castShadows:false,
  nightC:{clockWall:'#67534f',clockPanel:'#6e5b56',clockPlaster:'#75605a',clockPlasterShade:'#5c4e50',
    clockOakLight:'#946e60',clockWood:'#765b52',clockBrass:'#ad895f',clockPaper:'#ac9b87',
    clockGold:'#edc386',clockCream:'#d0b78e',clockFloor:'#494346',clockFloorLight:'#67504f',
    clockRug:'#594454',clockIron:'#46505f',clockGlassTint:'#798496',clockPatina:'#4c656f',
    clockCeiling:'#47404a',clockCeilingEdge:'#61504f',clockCeilingInset:'#393340',clockBeamEnd:'#95725e'},
  walk:{x0:9,y0:145,x1:311,y1:175},obstacles:[{x:45,y:145,w:22,h:6},{x:90,y:147,w:58,h:10},{x:241,y:144,w:57,h:10}],
  casters:[{id:'towerGear',y:125,petOcclusion:false},{id:'towerPendulum',y:141},
    ...towerFloorCasters,{id:'towerLamp',y:103,petOcclusion:false}],
  petOcclusion:{},seats:towerSeats,paint:paintClockTower,
  pets:scenePetSpawns([74,157],[202,166],[27,161],[161,167],[305,164],[98,172],[257,168],[221,153],[54,173]),
  actions:[scenePlayMoment('wind-the-small-clock','给小钟上弦',[242,110,298,150],g=>drawTowerWinder(g)),...sceneBenchActions(towerSeats,drawTowerBench)],
  hitShapes:{
    gears:(x,y)=>towerGears.some(m=>Math.hypot(x-m.x,y-m.y)<=m.r+1),
    pendulum:(x,y)=>{
      const phase=fx.environment.pendulum,a=Math.sin(phase)*.22;
      const u=225+Math.sin(a)*43,v=91+Math.cos(a)*43;
      return Math.hypot(x-u,y-v)<=8||y>=91&&y<v&&Math.abs(x-225-(u-225)*(y-91)/(v-91))<2.5;
    },
    beams:(x,y)=>y>=24&&y<=114&&x>=133&&x<=139,
  },
  hoverShapes:{
    gears(g){
      const def=towerGears.find(m=>Math.hypot(state.px-m.x,state.py-m.y)<=m.r+2);
      if(def)drawTowerGear(g,def,fx.environment.angle);
    },
    pendulum:g=>drawTowerPendulum(g,fx.environment.pendulum),
    beams:g=>rect(g,133,24,7,91,PAL.w),
  },
  sources:[
    {id:'gears',name:'铜齿轮轻啮',x:208,y:78,r:152,base:.30,bed:[],accents:[{type:'clockTeeth',every:6}],color:'#e0af77',petReact:false},
    {id:'pendulum',name:'钟摆滴答',x:225,y:123,r:160,base:.21,bed:[],accents:[{type:'clockBeat',every:1.1}],color:'#d1b593',ripple:false},
    {id:'beams',name:'老木梁轻响',x:136,y:53,r:174,base:.14,bed:[],accents:[{type:'creak',every:15}],color:'#ad9189',petReact:false,ripple:false},
  ],
  lights:[{x:145,y:88,r:81,rx:70,ry:66,halo:true,haloA:.20,soft:true},
    {x:303,y:108,r:47,rx:45,ry:57,halo:true,haloA:.14,soft:true}],
  environment:{create:()=>({angle:0,pendulum:0,smallStarted:false,smallTime:3.25}),
    ground:drawTowerFloorLight,update(dt,fx,byId){
      const e=fx.environment;e.angle+=dt*byId.gears.vis*.30;
      e.pendulum=(e.pendulum+dt*byId.pendulum.vis*2.8)%TAU;
      if(e.smallStarted)e.smallTime=(e.smallTime+dt/3600)%12;
    }},
  overlay(g,layer,{raw,t,fx,dn,clock}){
    if(layer!=='back')return false;
    drawTowerExterior(raw,dn,t);
    drawWeatherWindow(raw,scene,fx,dn,t);
    const e=fx.environment;
    drawTowerDial(g,towerDial,clock);
    towerGears.forEach(def=>drawTowerGear(g,def,e.angle));
    drawTowerPendulum(g,e.pendulum);
    const winding=sceneWorkshopPull(fx,'wind-the-small-clock',.16,.36,.69,.87);
    drawTowerWinder(g,e.smallTime,winding*t*3.8);
    return true;
  },
};
SCENES.push(CLOCK_TOWER);
