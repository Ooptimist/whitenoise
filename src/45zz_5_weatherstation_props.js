'use strict';

const metHutWindows=[[53,101,23,16],[107,101,26,16]];

function drawMetHut(g) {
  const c=PAL;
  // A raised stone foundation, deep window reveals and a low, overhung roof.
  bambooPolygon(g,[[32,126],[139,126],[157,118],[151,131],[136,137],[36,136]],c.metStoneShade);
  bambooPolygon(g,[[36,126],[133,126],[149,118],[149,126],[135,133],[36,133]],c.metRock);
  bambooPolygon(g,[[132,94],[151,84],[151,121],[132,130]],c.metBase);
  bambooPolygon(g,[[38,91],[140,91],[136,130],[42,130]],c.metPlaster);
  bambooPolygon(g,[[40,91],[47,92],[48,127],[42,130]],c.metCream);
  const masonry=[
    [[44,121],[66,121],[71,123],[99,123],[106,121],[135,121]],
    [[43,125],[56,125],[67,126],[86,126],[92,125],[135,125]],
    [[136,119],[144,115],[152,112]],
  ];
  for(const line of masonry)for(let i=1;i<line.length;i++)townPixelLine(g,...line[i-1],...line[i],c.metBase);
  for(const [x,y,h] of [[47,123,3],[62,125,4],[73,121,3],[82,126,3],[109,125,4],[119,122,3],[129,126,3],[145,116,4]]) {
    rect(g,x,y,1,h,c.metStoneShade);
    px(g,x+1,y-1,c.metStripe);
  }
  for(const x of [43,134])rect(g,x,95,3,24,c.metTimber);
  for(const y of [94,97]){
    rect(g,39,y,98,1,y===94?c.metRust:c.metRim);
    townPixelLine(g,137,y,150,y-7,c.metRust);
  }

  // Roof observatory and low profile panel mounts.
  const dome=[[102,77],[103,69],[107,63],[115,60],[121,61],[128,66],[130,73],[129,77]];
  bambooPolygon(g,dome,c.metDark);
  bambooPolygon(g,[[104,74],[106,68],[110,64],[115,62],[121,62],[126,68],[127,72],[122,71],[115,69],[109,72]],c.metGlass);
  bambooPolygon(g,[[119,62],[123,63],[127,68],[128,72],[125,72],[123,69],[121,67]],c.metPanel);
  townPixelLine(g,109,66,119,63,c.metLumen);px(g,121,69,c.metStripe);
  rect(g,101,73,30,5,c.metRoof);rect(g,104,73,24,1,c.metRoofLit);
  rect(g,135,64,2,15,c.metDark);rect(g,136,64,1,10,c.metMetal);
  townPixelLine(g,130,67,141,67,c.metMetal);px(g,137,64,c.metOrange);
  const roof=[[31,93],[139,93],[155,84],[136,75],[57,75]];
  bambooPolygon(g,roof,c.metRoof);
  bambooPolygon(g,[[33,91],[136,91],[151,84],[136,76],[57,76]],c.metRoofLit);
  for(let x=43;x<=136;x+=10) {
    const xx=lerp(59,135,(x-43)/93);
    townPixelLine(g,xx,77,x,91,c.metRoof);
    townPixelLine(g,xx+1,78,x+2,90,c.metMetal);
  }
  rect(g,31,92,108,4,c.metDark);
  rect(g,33,93,102,1,c.metRust);
  townPixelLine(g,139,93,154,84,c.metDark);
  townPixelLine(g,138,92,152,85,c.metRim);
  for(let x=41;x<136;x+=10)px(g,x,95,c.metTimber);
  const solar=[[53,88],[100,88],[103,79],[63,79]];
  bambooPolygon(g,solar,c.metDark);
  bambooPolygon(g,[[57,86],[98,86],[101,80],[64,80]],c.metPanel);
  for(let i=0;i<6;i++)townPixelLine(g,65+i*6,80,59+i*6,86,c.metWindow);
  townPixelLine(g,62,83,99,83,c.metRoofLit);
  townPixelLine(g,58,87,99,87,c.metMetal);

  for(const metWindow of metHutWindows)drawMetWindow(g,metWindow);
  for(const [x,w] of [[47,29],[106,28]]){
    rect(g,x,99,w,2,c.metTimber);
    rect(g,x+2,99,w-4,1,c.metAmber);
    for(let xx=x+4;xx<x+w-2;xx+=5)px(g,xx,100,c.metRust);
  }
  bambooPolygon(g,[[81,100],[102,100],[101,130],[82,130]],c.metRust);
  rect(g,83,102,17,28,c.metDark);rect(g,85,103,13,25,c.metPanel);
  rect(g,87,105,9,9,c.metWindow);rect(g,87,105,8,1,c.metLumen);
  rect(g,87,118,8,1,c.metMetal);rect(g,95,119,2,4,c.metRim);
  rect(g,83,98,17,2,c.metTimber);px(g,92,99,c.metStripe);
  rect(g,101,112,4,6,c.metDark);px(g,102,113,c.metLumen);
  rect(g,84,130,17,2,c.metStoneShade);
  for(const [x,y,w] of [[80,132,25],[78,134,30],[75,136,36]]) {
    rect(g,x,y,w,2,c.metRoad);rect(g,x+1,y,w-2,1,c.metPaver);
  }
  rect(g,144,105,4,15,c.metDark);
  for(let y=107;y<119;y+=3)rect(g,145,y,3,1,c.metMetal);
}

function drawMetWindow(g,[x,y,w,h],lit=false) {
  const c=PAL;
  bambooPolygon(g,[[x-3,y-2],[x+w+4,y-2],[x+w+1,y+h+3],[x-1,y+h+3]],c.metRust);
  rect(g,x,y,w,h,c.metDark);
  rect(g,x+2,y+2,w-4,h-4,lit?c.metAmber:c.metPanel);
  if(lit){
    rect(g,x+3,y+5,w-6,3,c.metStripe);
    rect(g,x+w-8,y+8,4,3,c.metLumen);
  }else{
    bambooPolygon(g,[[x+3,y+3],[x+11,y+3],[x+3,y+h-3]],c.metWindow);
    townPixelLine(g,x+w-7,y+4,x+w-3,y+3,c.metGlass);
  }
  rect(g,x+Math.floor(w*.53),y+2,1,h-4,c.metDark);
  rect(g,x-2,y+h,w+5,2,c.metTimber);
  rect(g,x-1,y+h,w+3,1,c.metRim);
}

const metTowerFrontLeft=[[250,48],[243,130]],metTowerFrontRight=[[268,48],[275,130]];
const metTowerBackLeft=[[257,44],[254,124]],metTowerBackRight=[[275,44],[286,124]];

function drawMetTower(g) {
  const c=PAL;
  const xAt=(rail,y)=>lerp(rail[0][0],rail[1][0],(y-rail[0][1])/(rail[1][1]-rail[0][1]));
  for(const [x,y] of [[254,124],[286,124],[243,130],[275,130]]) {
    bambooPolygon(g,[[x-6,y],[x+5,y],[x+7,y-3],[x-3,y-3]],c.metRock);
    rect(g,x-6,y,11,2,c.metStoneShade);
    px(g,x-1,y-2,c.metStripe);
  }
  for(const rail of [metTowerBackLeft,metTowerBackRight])townPixelLine(g,...rail[0],...rail[1],c.metDark);
  const levels=[50,65,83,104,126];
  for(let i=0;i<levels.length;i++) {
    const y=levels[i],left=xAt(metTowerFrontLeft,y),right=xAt(metTowerFrontRight,y),back=xAt(metTowerBackRight,y-5);
    townPixelLine(g,left,y,right,y,c.metDark);
    townPixelLine(g,right,y,back,y-5,c.metBlueTrim);
    if(i<levels.length-1){
      const next=levels[i+1],a=xAt(metTowerFrontLeft,next),b=xAt(metTowerFrontRight,next),bb=xAt(metTowerBackRight,next-5);
      townPixelLine(g,left,y,b,next,c.metMetal);
      townPixelLine(g,right,y,a,next,c.metRoof);
      townPixelLine(g,back,y-5,b,next,c.metRoof);
      townPixelLine(g,right,y,bb,next-5,c.metBlueTrim);
    }
  }
  for(const rail of [metTowerFrontLeft,metTowerFrontRight]){
    townPixelLine(g,...rail[0],...rail[1],c.metDark);
    townPixelLine(g,rail[0][0]+1,rail[0][1],rail[1][0]+1,rail[1][1],c.metGlass);
  }
  for(const y of [65,83,104,126])for(const rail of [metTowerFrontLeft,metTowerFrontRight])px(g,xAt(rail,y)+1,y,c.metStripe);
  townPixelLine(g,262,51,263,127,c.metDark);townPixelLine(g,266,51,268,127,c.metDark);
  for(let y=58;y<126;y+=5)rect(g,263,y,4+(y>91),1,c.metRim);

  bambooPolygon(g,[[246,50],[273,50],[281,45],[254,45]],c.metRoofLit);
  rect(g,246,50,28,3,c.metDark);rect(g,247,51,25,1,c.metMetal);
  townPixelLine(g,274,51,281,46,c.metDark);
  for(const [x,y] of [[247,48],[273,48],[279,44]])rect(g,x,y-5,1,5,c.metDark);
  townPixelLine(g,247,43,273,43,c.metMetal);
  townPixelLine(g,273,43,279,39,c.metMetal);
  rect(g,257,34,4,14,c.metDark);rect(g,258,35,1,11,c.metGlass);
  rect(g,275,31,1,13,c.metBlueTrim);rect(g,274,31,3,2,c.metOrange);
  rect(g,250,106,10,12,c.metDark);rect(g,251,107,8,9,c.metPanel);
  for(const y of [109,111,113])rect(g,252,y,5,1,c.metWindow);
  rect(g,253,117,4,1,c.metLumen);
  townPixelLine(g,254,117,254,129,c.metDark);
}

function drawMetCups(g,angle=0) {
  const c=PAL,positions=Array.from({length:3},(_,i)=>{
    const a=angle+i*TAU/3;
    return [259+Math.cos(a)*11,33+Math.sin(a)*3];
  }).sort((a,b)=>a[1]-b[1]);
  for(const [x,y] of positions){
    townPixelLine(g,259,33,x,y,c.metDark);
    farmOval(g,x,y,2,2,c.metPanel);px(g,x-1,y-1,c.metGlass);
  }
  rect(g,258,31,3,4,c.metMetal);px(g,259,31,c.metLumen);
}

function metSockSections(t,wind) {
  return Array.from({length:9},(_,i)=>{
    const u=i/8;
    const x=184+lerp(11,43,wind)*u;
    const y=55+lerp(25,4,wind)*u*u+Math.sin(t*(1.6+wind)-u*5)*u*(1+wind*1.3);
    const r=lerp(5.3,1.5,u)*(1+.09*Math.cos(t*2-u*5));
    return [[x,y-r],[x,y+r]];
  });
}

const metSockHitContext=makeCanvas(1,1).g;
function metSockHit(x,y,t) {
  if(x>=177&&x<=181&&y>=51&&y<=128)return true;
  const sections=metSockSections(t,itemById.wind.vis);
  const outline=scenePolygonClip([[...sections.map(edge=>edge[0]),...sections.map(edge=>edge[1]).reverse()]]);
  return metSockHitContext.isPointInPath(outline,x+.5,y+.5);
}

function drawMetSock(g,t=0,wind=0) {
  const c=PAL,sections=metSockSections(t,wind);
  drawMetStone(g,179,128,12,4);
  rect(g,177,53,3,74,c.metDark);rect(g,178,53,1,72,c.metMetal);
  pixCircle(g,178,51,2,c.metDark);px(g,178,50,c.metGlass);
  townPixelLine(g,179,53,183,54,c.metDark);
  for(let i=0;i<sections.length-1;i++) {
    const [top,bottom]=sections[i],[nextTop,nextBottom]=sections[i+1],orange=i%4<2;
    bambooPolygon(g,[top,nextTop,nextBottom,bottom],orange?c.metOrange:c.metStripe);
    const edge=(a,b)=>[a[0],lerp(a[1],b[1],.68)];
    bambooPolygon(g,[edge(top,bottom),edge(nextTop,nextBottom),nextBottom,bottom],orange?c.metRust:c.metPebble);
    townPixelLine(g,top[0],top[1]+1,nextTop[0],nextTop[1]+1,orange?c.metRim:c.metPlaster);
    if(i%2===0)townPixelLine(g,...top,...bottom,orange?c.metRust:c.metPaver);
  }
  farmOval(g,184,55,2,5,c.metRust);farmOval(g,184,55,1,3,c.metDark);
  px(g,184,51,c.metStripe);
}

function drawMetBoard(g) {
  const c=PAL;
  for(const [x,y,h] of [[139,145,16],[163,145,16],[130,154,14],[167,154,14]]) {
    rect(g,x,y-h,3,h,c.metDark);rect(g,x+1,y-h,1,h-1,c.metMetal);
    rect(g,x-1,y-1,5,2,c.metStoneShade);
  }
  townPixelLine(g,133,151,167,151,c.metBlueTrim);
  bambooPolygon(g,[[125,141],[171,141],[165,130],[134,130]],c.metTimber);
  bambooPolygon(g,[[127,140],[169,140],[164,131],[135,131]],c.metRim);
  rect(g,125,141,46,4,c.metDark);rect(g,127,141,43,1,c.metMetal);
  townPixelLine(g,130,139,166,139,c.metTimber);
  rect(g,136,144,20,2,c.metBlueTrim);rect(g,142,142,7,1,c.metAmber);
  bambooPolygon(g,[[131,138],[143,138],[145,130],[135,130]],c.metDark);
  bambooPolygon(g,[[133,136],[142,136],[143,131],[136,131]],c.metPanel);
  rect(g,137,132,5,1,c.metLumen);px(g,135,135,c.metStripe);
  bambooPolygon(g,[[145,139],[160,139],[164,133],[149,133]],c.metStoneShade);
  bambooPolygon(g,[[145,138],[159,138],[162,132],[149,132]],c.metStripe);
  for(const [x,y,w] of [[150,133,9],[149,135,9],[148,137,7]])rect(g,x,y,w,1,c.metRock);
  townPixelLine(g,161,138,167,134,c.metRust);px(g,166,134,c.metAmber);
}

function drawMetBoardMarks(g,mark) {
  for(let i=0;i<mark;i++)px(g,151+i*3,136-i%2,PAL.metOrange);
}

function drawMetReadout(g,t,wind,active) {
  const c=PAL;
  bambooPolygon(g,[[133,136],[142,136],[143,131],[136,131]],c.metPanel);
  rect(g,136,134,6,1,c.metBlueTrim);
  for(let i=0;i<3;i++){
    const level=Math.round(wind*(1+Math.sin(t*(active?3.2:1.3)+i))*.85);
    rect(g,136+i*2,134-level,1,level+1,i===2?c.metAmber:c.metLumen);
  }
}

function drawMetStool(g) {
  const c=PAL;
  for(const [x,y,h] of [[173,155,6],[182,154,7],[171,160,10],[183,160,10]]){
    rect(g,x,y-h,2,h,c.metDark);px(g,x,y-1,c.metMetal);
  }
  townPixelLine(g,172,157,182,156,c.metRoof);
  bambooPolygon(g,[[168,151],[181,151],[186,148],[173,147]],c.metTimber);
  bambooPolygon(g,[[170,150],[181,150],[183,148],[174,148]],c.metRim);
  rect(g,168,151,14,2,c.metDark);townPixelLine(g,182,152,185,149,c.metRust);
}

function drawMetBench(g) {
  const c=PAL;
  g.save();g.translate(metBenchShift,0);
  for(const [x,y,h] of [[191,158,17],[229,158,17],[187,164,14],[235,164,14]]){
    rect(g,x,y-h,3,h,c.metDark);rect(g,x+1,y-h,1,h-1,c.metMetal);
    rect(g,x-1,y-1,5,2,c.metStoneShade);
  }
  for(const x of [192,231])rect(g,x,135,2,15,c.metRoof);
  const back=[[189,135],[235,135],[233,138],[189,138]];
  bambooPolygon(g,back,c.metTimber);rect(g,190,135,44,1,c.metRim);
  rect(g,189,140,45,3,c.metTimber);rect(g,190,140,43,1,c.metRim);
  for(const x of [192,230]){px(g,x,136,c.metAmber);px(g,x,141,c.metAmber);}
  const seat=[[185,151],[240,151],[235,146],[191,146]];
  bambooPolygon(g,seat,c.metTimber);
  townPixelLine(g,190,147,235,147,c.metRim);
  townPixelLine(g,188,150,237,150,c.metRim);
  rect(g,185,151,55,3,c.metDark);rect(g,187,151,51,1,c.metMetal);
  for(const x of [188,235]){
    rect(g,x,145,2,7,c.metDark);rect(g,x,144,4,2,c.metMetal);
  }
  g.restore();
}
