'use strict';

const hallWindows=[
  {x:64,y:99,r:25,h:72,scheme:'iris'},
  {x:160,y:103,r:29,h:86,scheme:'rose'},
  {x:256,y:99,r:25,h:72,scheme:'vine'},
];
const hallFloorY=121,hallFloorRows=[121,128,138,152,168,180],hallCenter=160;
const hallAt=(column,y,height=0)=>{
  const scale=sceneTileDepthScale(y,hallFloorY);
  return [hallCenter+column*scale,y-height*scale];
};
const hallAnchor=(x,y)=>[(x-hallCenter)/sceneTileDepthScale(y,hallFloorY),y];
const hallBenchAt=hallAnchor(84,169),hallStandAt=hallAnchor(256,153);
const hallSeats=sceneBenchSeats('hallBench',[71,97],159,174);
const hallLightFloor=makeCanvas(W,H);
const hallAngelAt=[28,143],hallOrganAt=[76,134],hallCandlesAt=[294,154];
const hallCandles=[[0,-24],[-8,-22],[8,-22],[-4,-16],[4,-16]];
const hallSconces=[112,208];
const hallSconceMountY=82;
const hallPrismPivot=[49,73];
const hallBookLeaves=[
  {color:'hallJadeGlass',accent:'hallBlue',motif:'iris'},
  {color:'hallWineGlass',accent:'hallRose',motif:'rose'},
  {color:'hallAmber',accent:'hallLeaf',motif:'vine'},
];
const hallPillars=[[16,124,91],[112,124,86],[208,124,86],[304,124,91]];
const hallPillarProfile=[[-9,1],[-7,2],[-6,6],[-5,9],[-4,11],[-4,66],[-6,75],[-7,78],[-9,82]];
const hallProjectionColors={
  hallPaleGlass:'#ecd098',hallBright:'#e5b782',hallBlue:'#689acc',hallMint:'#77b99d',
  hallJadeGlass:'#3fbaab',hallIndigoGlass:'#686dbb',hallWineGlass:'#bd659d',
  hallAmber:'#e6a756',hallRose:'#d485a2',hallGlassLight:'#ebc891',
};

function hallArch(x,y,r,h) {
  const rise=Math.min(r*1.24,h*.88),shoulder=y-h+rise,crown=[];
  const radius=r*1.62,peak=Math.acos(.62/1.62);
  for(let i=0;i<=12;i++){
    const angle=peak*i/12;
    crown.push([x+r*.62-radius*Math.cos(angle),shoulder-rise*Math.sin(angle)/Math.sin(peak)]);
  }
  return [[x-r,y],...crown,...crown.slice(0,-1).reverse().map(([u,v])=>[2*x-u,v]),[x+r,y]];
}

function hallAperture({x,y,r,h}) {
  return hallArch(x,y-1,r-2,h-3);
}

const hallWindowPaths=hallWindows.map(win=>scenePolygonClip([hallAperture(win)]));
const hallGlassGeometry=new Map(hallWindows.map(win=>{
  const parts=[];
  hallGlassTiles(win,(points,key,hasLead)=>parts.push({points,key,hasLead}));
  return [win,parts];
}));

function hallGlassTiles(win,paint) {
  const {x,y,r,h,scheme}=win,top=y-h,at=(u,v)=>[x+u*r,top+v];
  const botanical=scheme!=='rose',glass=scheme==='vine'?'hallJadeGlass':'hallIndigoGlass';
  const base=['hallPaleGlass','hallBright','hallBlue','hallMint','hallPaleGlass'];
  for(let row=0;row<5;row++){
    for(let col=0;col<5;col++){
      const u=-1+.4*col,v=7+row*(h-8)/5,z=v+(h-8)/5;
      paint([at(u,v),at(u+.4,v),at(u+.4,z),at(u,z)],base[(row+col)%base.length],row>0);
    }
  }
  for(const side of [-1,1]){
    const p=(u,v)=>at(side*u,v);
    paint([p(.81,17),p(.95,17),p(.95,h),p(.81,h)],glass,true);
    for(let j=0;j<5;j++){
      const z=24+j*(h-29)/5;
      paint([p(.74,z),p(.83,z-3),p(.92,z),p(.83,z+3)],j%2?'hallAmber':'hallGlassLight',true);
    }
  }
  const cy=top+r+(botanical?4:5),span=botanical?r*.66:r*.78;
  if(scheme==='rose'){
    const petals=['hallWineGlass','hallAmber','hallJadeGlass','hallIndigoGlass'];
    for(let i=0;i<8;i++){
      const a=i*TAU/8-Math.PI/2,b=a+TAU/8,mid=(a+b)/2;
      const p=(theta,q)=>[x+Math.cos(theta)*span*q,cy+Math.sin(theta)*span*q];
      paint([p(a,.39),p(a,.86),p(mid,1.04),p(b,.86),p(b,.39),p(mid,.51)],petals[i%4],true);
      paint([[x,cy],p(a,.38),p(mid,.51),p(b,.38)],i%2?'hallGlassLight':'hallRose',true);
    }
    paint([[x-4,cy],[x,cy-4],[x+4,cy],[x,cy+4]],'hallPaleGlass',true);
    for(const j of [-1,0,1]){
      const x0=x+j*r*.41;
      paint([[x0-4,y-12],[x0,y-17],[x0+4,y-12],[x0,y-6]],j?'hallMint':'hallWineGlass',true);
    }
  }else{
    const left=scheme==='iris'?'hallIndigoGlass':'hallJadeGlass',right=scheme==='iris'?'hallWineGlass':'hallBlue';
    paint([[x-3,y-3],[x,cy-12],[x+3,y-3]],'hallMint',true);
    for(const side of [-1,1])for(let j=0;j<3;j++){
      const xx=x+side*(j%2?2:4),yy=cy+j*9+side*2;
      paint([[x,yy+8],[xx+side*span*.48,yy+4],[xx+side*span*.79,yy-3],
        [xx+side*span*.35,yy-6],[x,yy-5]],side<0?left:right,true);
    }
    for(const [n,dx] of [-8,0,8].entries()){
      const yy=cy-11-Math.max(0,3-Math.abs(dx));
      paint([[x+dx-5,yy+4],[x+dx-3,yy-2],[x+dx,yy-6],
        [x+dx+3,yy-2],[x+dx+5,yy+4],[x+dx,yy+7]],n===1?'hallAmber':'hallRose',true);
    }
  }
}

function paintHallGlass(g,win,project,color,lead,opening=0) {
  const aperture=hallAperture(win).map(project);
  const outline=scenePolygonClip([aperture]);
  g.save();g.clip(outline);
  g.fillStyle=color('hallPaleGlass');g.fill(outline);
  for(const {points,key,hasLead} of hallGlassGeometry.get(win)){
    const shape=points.map(project);
    bambooPolygon(g,shape,color(key));
    if(hasLead){
      for(let i=0;i<shape.length;i++)townPixelLine(g,...shape[i],...shape[(i+1)%shape.length],lead);
    }
  }
  if(opening>.05){
    const {x,y,r}=win,right=x+r-5,edge=lerp(right,x+5,opening*.65);
    const gap=[[x+3,y-24],[right,y-24],[right,y-3],[x+3,y-3]].map(project);
    bambooPolygon(g,gap,color('hallBlue'));
    townPixelLine(g,...gap[0],...gap[1],color('hallPaleGlass'));
    townPixelLine(g,...gap[2],...gap[3],lead);
    const wing=[[x+3,y-24],[edge,y-21],[edge,y-6],[x+3,y-3]].map(project);
    bambooPolygon(g,wing,color('hallMint'));
    townPixelLine(g,...wing[0],...wing[1],lead);townPixelLine(g,...wing[1],...wing[2],lead);
    townPixelLine(g,...wing[0],...wing[3],color('hallGlassLight'));
    const [a,b]=[lerp(x+4,edge,.64),y-14];
    bambooPolygon(g,[[a-2,b],[a,b-3],[a+2,b],[a,b+3]].map(project),color('hallGlassLight'));
  }
  g.restore();
}

function hallFestivalGlassTone(color,fest) {
  const palette=sceneFestivalColors[fest];
  if(!palette)return color;
  const [main,shade,light]=palette;
  const accents={hallWineGlass:main,hallRose:light,hallAmber:main,hallIndigoGlass:shade};
  return key=>accents[key]??color(key);
}

function drawHallWindow(g,win,opening=0,fest='none') {
  const c=PAL,{x,y,r,h}=win;
  bambooPolygon(g,hallArch(x,y+4,r+7,h+11),c.hallStoneDark);
  bambooPolygon(g,hallArch(x-1,y+2,r+6,h+8),c.hallWallLit);
  bambooPolygon(g,hallArch(x,y+2,r+3,h+5),c.hallMoulding);
  bambooPolygon(g,hallArch(x,y+1,r+1,h+1),c.hallLead);
  for(const side of [-1,1]){
    rect(g,x+side*(r+3)-1,y-h+r,2,h-r,c.hallShade);
    rect(g,x+side*(r+5)-1,y-h+r+1,1,h-r,c.hallIvory);
  }
  paintHallGlass(g,win,p=>p,hallFestivalGlassTone(key=>c[key],fest),c.hallLead,opening);
  townPixelLine(g,x,y-h+6,x,y-h+15,c.hallGold);
  bambooPolygon(g,[[x,y-h+7],[x+2,y-h+10],[x,y-h+13],[x-2,y-h+10]],c.hallIvory);
  bambooPolygon(g,[[x-r-5,y],[x+r+5,y],[x+r+8,y+3],[x+r+6,y+6],[x-r-6,y+6],[x-r-8,y+3]],c.hallShade);
  rect(g,x-r-6,y+1,r*2+12,1,c.hallWallLit);rect(g,x-r-5,y+3,r*2+10,1,c.hallGold);
}

function drawHallBay(g,x,middle) {
  const c=PAL,y=113,h=middle?118:109;
  bambooPolygon(g,hallArch(x,y,47,h),c.hallNiche);
  bambooPolygon(g,hallArch(x,y+1,43,h-6),c.hallMoulding);
  bambooPolygon(g,hallArch(x,y+2,39,h-10),c.hallWall);
  rect(g,x-38,y-16,76,15,c.hallWall);
  const crown=hallArch(x,y,47,h).slice(1,-1);
  for(let i=1;i<crown.length;i+=3){
    const [u,v]=crown[i];
    townPixelLine(g,u,v,x+(u-x)*.91,v+4,c.hallStoneDark);
    px(g,x+(u-x)*.97,v+1,c.hallIvory);
  }
  bambooPolygon(g,[[x,y-h],[x+4,y-h+5],[x,y-h+11],[x-4,y-h+5]],c.hallIvory);
}

function drawHallPillar(g,[x,y,h]) {
  const c=PAL,top=y-h;
  bambooPolygon(g,hallPillarProfile.map(([u,v])=>[x+u,lerp(top,y,v/82)])
    .concat(hallPillarProfile.slice().reverse().map(([u,v])=>[x-u,lerp(top,y,v/82)])),c.hallStoneDark);
  rect(g,x-3,top+11,7,h-20,c.hallMoulding);rect(g,x-4,top+11,3,h-20,c.hallIvory);
  rect(g,x,top+12,1,h-22,c.hallWallLit);rect(g,x+3,top+12,1,h-22,c.hallShade);
  for(const [z,width] of [[top,19],[top+6,15],[y-8,16],[y-3,20]]){
    rect(g,x-width/2,z,width,3,c.hallMoulding);
    rect(g,x-width/2,z,width,1,c.hallIvory);
    rect(g,x-width/2+1,z+2,width-2,1,c.hallShade);
  }
  for(const side of [-1,1]){
    townPixelLine(g,x+side*3,top+6,x+side*7,top+2,c.hallWallLit);
    px(g,x+side*7,top+6,c.hallGold);
  }
}

function hallFurnitureFace(g,anchor,points,color) {
  bambooPolygon(g,points.map(([x,y,z])=>hallAt(anchor[0]+x,anchor[1]+y,z)),color);
}

function drawHallBench(g) {
  const c=PAL,a=hallBenchAt,face=(points,color)=>hallFurnitureFace(g,a,points,color);
  for(const u of [-33,33]){
    face([[u-3,0,0],[u-3,-8,0],[u-3,-8,16],[u-3,0,10]],c.hallBronze);
    face([[u-4,0,0],[u+4,0,0],[u+3,0,12],[u-3,0,12]],c.hallOak);
    face([[u-4,0,0],[u+4,0,0],[u+4,0,2],[u-4,0,2]],c.hallBronze);
  }
  face([[-37,-8,11],[37,-8,11],[37,-8,26],[33,-8,28],[-33,-8,28],[-37,-8,26]],c.hallBronze);
  face([[-36,-8,26],[36,-8,26],[33,-8,28],[-33,-8,28]],c.hallOakLit);
  for(const u of [-17,17]){
    const arch=(radius,height,color)=>face(hallArch(u,-14,radius,height).map(([x,y])=>[x,-8,-y]),color);
    arch(13,11,c.hallOakLit);arch(11,10,c.hallOak);
    face([[u-1,-8,14],[u+1,-8,14],[u+1,-8,21],[u-1,-8,21]],c.hallBronze);
  }
  face([[-37,-8,12],[37,-8,12],[37,1,12],[-37,1,12]],c.hallOakLit);
  face([[-37,1,8],[37,1,8],[37,1,12],[-37,1,12]],c.hallBronze);
  for(const [a0,b] of [[-29,-4],[3,30]]){
    face([[a0,-6,12],[b,-6,12],[b,-1,12],[a0,-1,12]],c.hallFabric);
    face([[a0,-1,12],[b,-1,12],[b,0,12],[a0,0,12]],c.hallFabricLight);
  }
  for(const u of [-35,35]){
    face([[u-2,-8,12],[u+2,-8,12],[u+2,-8,24],[u,-8,29],[u-2,-8,24]],c.hallOakLit);
    face([[u-2,1,8],[u+2,1,8],[u+2,1,14],[u-2,1,14]],c.hallOak);
    face([[u-2,-5,17],[u+2,-5,17],[u+2,1,14],[u-2,1,14]],c.hallOakLit);
  }
}

function drawHallAngel(g) {
  const [x,y]=hallAngelAt,c=PAL;
  const face=(points,color)=>bambooPolygon(g,points.map(([u,v])=>[x+u,y+v]),color);
  face([[-11,-2],[-8,-6],[8,-6],[11,-3],[11,0],[-11,0]],c.hallStoneDark);
  rect(g,x-10,y-4,19,2,c.hallWallLit);
  rect(g,x-7,y-10,14,6,c.hallMoulding);
  rect(g,x-8,y-11,16,2,c.hallIvory);
  rect(g,x-6,y-8,11,3,c.hallStone);
  for(const side of [-1,1]){
    const wing=points=>points.map(([u,v])=>[u*side,v]);
    face(wing([[3,-31],[7,-32],[12,-36],[13,-34],[12,-28],[9,-22],[7,-20],[4,-18],[3,-22]]),c.hallShade);
    face(wing([[3,-31],[7,-31],[12,-35],[11,-30],[9,-27],[7,-23],[4,-22]]),c.hallIvory);
    for(const [u,v] of [[11,-32],[10,-29],[8,-26]]){
      townPixelLine(g,x+side*u,y+v,x+side*(u-4),y+v+4,c.hallMoulding);
    }
  }
  face([[-4,-31],[2,-31],[5,-26],[4,-20],[7,-11],[-7,-11],[-4,-20],[-6,-25]],c.hallStone);
  face([[-4,-29],[-1,-27],[-2,-20],[-5,-12],[-1,-12],[1,-21],[3,-22],[4,-13],[6,-12],
    [3,-20],[4,-28],[2,-30]],c.hallMoulding);
  townPixelLine(g,x-3,y-21,x-6,y-12,c.hallIvory);
  townPixelLine(g,x+1,y-19,x,y-12,c.hallIvory);
  face([[-4,-35],[-2,-39],[2,-39],[4,-36],[3,-32],[1,-30],[-2,-32]],c.hallMoulding);
  face([[-3,-36],[0,-38],[3,-36],[3,-33],[1,-31],[-2,-33]],c.hallIvory);
  px(g,x+1,y-35,c.hallStoneDark);
  face([[-5,-26],[-1,-27],[1,-26],[4,-27],[5,-23],[1,-21],[-4,-23]],c.hallStoneDark);
  face([[-5,-27],[-1,-27],[1,-25],[4,-28],[5,-25],[1,-23],[-4,-24]],c.hallIvory);
  px(g,x-5,y-24,c.hallStone);px(g,x+5,y-25,c.hallStone);
}

function drawHallRelief(g,glancingLight=0) {
  const x=254,y=114,c=PAL;
  const frame=[[x-23,y-4],[x-20,y-6],[x+20,y-6],[x+23,y-4],[x+23,y+3],[x-23,y+3]];
  bambooPolygon(g,frame,c.hallShade);
  rect(g,x-21,y-5,42,1,c.hallIvory);rect(g,x-21,y-4,42,6,c.hallMoulding);
  const edge=glancingLight>.22?c.hallIvory:c.hallWallLit;
  for(const side of [-1,1]){
    for(const [u,v] of [[0,0],[6,-1],[12,0],[18,-1]]){
      const a=x+u*side,b=y+v;
      townPixelLine(g,a,b,a+side*6,b+(v?-1:1),c.hallStoneDark);
      bambooPolygon(g,[[a,b],[a+3*side,b-4],[a+6*side,b-3],[a+4*side,b],[a+3*side,b+1]],c.hallStone);
      townPixelLine(g,a+side,b-1,a+side*4,b-3,edge);
      if(u===6||u===12){
        px(g,a,b+1,c.hallShade);px(g,a+side,b+2,c.hallStoneDark);px(g,a+2*side,b+1,edge);
      }
    }
  }
  bambooPolygon(g,[[x,y-4],[x+2,y-2],[x,y+1],[x-2,y-2]],edge);
}

function drawHallOrgan(g) {
  const [x,y]=hallOrganAt,c=PAL;
  bambooPolygon(g,hallArch(x,y-12,17,27),c.hallBronze);
  bambooPolygon(g,hallArch(x,y-13,16,25),c.hallOakLit);
  bambooPolygon(g,hallArch(x,y-14,14,23),c.hallOak);
  bambooPolygon(g,hallArch(x,y-16,12,19),c.hallDark);
  for(let i=-4;i<=4;i++){
    const u=x+i*3,h=19-2*Math.abs(i),top=y-16-h;
    rect(g,u-1,top+1,3,h-1,c.hallShade);rect(g,u-1,top+1,1,h-1,c.hallStone);
    rect(g,u-1,top+Math.round(h*.7),2,1,c.hallDark);
    rect(g,u-1,top,3,1,c.hallCopper);
  }
  for(const side of [-1,1]){
    const u=x+side*15;
    rect(g,u-1,y-27,3,17,c.hallOak);
    rect(g,u-1,y-27,1,12,c.hallOakLit);
    townPixelLine(g,u,y-23,u,y-18,c.hallCopper);
    px(g,x+side*5,y-35,c.hallCopper);
  }
  rect(g,x-16,y-16,32,15,c.hallOak);
  rect(g,x-17,y-17,34,1,c.hallCopper);
  rect(g,x-16,y-11,32,2,c.hallOakLit);
  for(const u of [-9,0,9]){
    bambooPolygon(g,hallArch(x+u,y-3,3,5),c.hallBronze);
    px(g,x+u,y-7,c.hallCopper);
  }
  rect(g,x-18,y-2,36,2,c.hallBronze);
  rect(g,x-16,y-2,32,1,c.hallOakLit);
  drawHallOrganKeys(g);
}

function drawHallOrganKeys(g,pressed=false) {
  const [x,y]=hallOrganAt,c=PAL;
  rect(g,x-14,y-15,28,4,c.hallDark);
  for(let i=0;i<13;i++){
    const down=pressed&&(i===3||i===6||i===9),u=x-13+i*2;
    rect(g,u,y-15+Number(down),1,3,down?c.hallGold:c.hallIvory);
    if(i%7!==2&&i%7!==6)px(g,u+1,y-15,c.hallLead);
  }
}

function drawHallCandleRack(g) {
  const [x,y]=hallCandlesAt,c=PAL;
  for(const side of [-1,1]){
    const path=[[0,-8],[5,-13],[9,-13],[11,-16],[11,-19]];
    for(let i=1;i<path.length;i++){
      const [u,v]=path[i-1], [a,b]=path[i];
      townPixelLine(g,x+side*u,y+v,x+side*a,y+b,c.hallBronze);
      if(i<4)townPixelLine(g,x+side*u,y+v-1,x+side*a,y+b-1,c.hallCopper);
    }
  }
  bambooPolygon(g,[[x-2,y-20],[x+2,y-20],[x+2,y-8],[x+4,y-3],[x+9,y-2],
    [x+10,y],[x-10,y],[x-9,y-2],[x-4,y-3],[x-2,y-8]],c.hallBronze);
  rect(g,x-1,y-17,1,11,c.hallCopper);
  rect(g,x-5,y-6,10,1,c.hallCopper);
  rect(g,x-8,y-2,16,1,c.hallCopper);
  for(const [v,w] of [[-18,26],[-12,18]]){
    bambooPolygon(g,[[x-w/2,y+v],[x+w/2,y+v],[x+w/2-2,y+v+2],[x-w/2+2,y+v+2]],c.hallBronze);
    rect(g,x-w/2+1,y+v,w-2,1,c.hallCopper);
  }
  for(const [u,v] of hallCandles){
    rect(g,x+u-2,y+v,4,3,c.hallIvory);
    rect(g,x+u+1,y+v+1,1,2,c.hallGold);
    rect(g,x+u-2,y+v+3,4,1,c.hallBronze);
    px(g,x+u,y+v-1,c.hallLead);
  }
}

function drawHallCandleFlames(g,e,t) {
  const [x,y]=hallCandlesAt,c=PAL;
  for(const [i,[u,v]] of hallCandles.entries()){
    if(i>=e.candleCount)continue;
    const flicker=Math.sin(t*9+i*2.4)+.5*Math.sin(t*14-i);
    const tip=x+u+(flicker>.67?1:0);
    bambooPolygon(g,[[x+u-1,y+v-2],[tip,y+v-5],[x+u+2,y+v-2],[x+u+1,y+v-1]],c.hallAmber);
    px(g,x+u,y+v-2,c.hallIvory);
  }
}

function drawHallStand(g) {
  const c=PAL,a=hallStandAt,face=(points,color)=>hallFurnitureFace(g,a,points,color);
  for(const u of [-16,16]){
    face([[u-3,-7,0],[u+3,-7,0],[u+3,-7,23],[u-3,-7,23]],c.hallBronze);
    face([[u+3,0,0],[u+3,-7,0],[u+3,-7,23],[u+3,0,23]],c.hallBronze);
    face([[u-4,0,0],[u+4,0,0],[u+3,0,23],[u-3,0,23]],c.hallOak);
    face([[u-2,0,4],[u,0,4],[u,0,19],[u-2,0,19]],c.hallOakLit);
    face([[u-4,0,0],[u+4,0,0],[u+4,0,2],[u-4,0,2]],c.hallBronze);
  }
  face([[-17,0,14],[-11,0,14],[-7,0,19],[0,0,22],[7,0,19],[11,0,14],
    [17,0,14],[17,0,23],[-17,0,23]],c.hallOak);
  face([[-17,0,21],[17,0,21],[17,0,23],[-17,0,23]],c.hallBronze);
  face([[-21,0,23],[21,0,23],[21,0,26],[-21,0,26]],c.hallBronze);
  face([[-21,0,25],[21,0,25],[21,0,26],[-21,0,26]],c.hallCopper);
  face([[-21,-9,26],[21,-9,26],[21,0,26],[-21,0,26]],c.hallOakLit);
  face([[-18,-8,26],[14,-8,26],[14,-1,26],[-18,-1,26]],c.hallFabric);
}

function hallBookPoint(x,y,z=0) {
  return hallAt(hallStandAt[0]+x,hallStandAt[1]+y,27+z);
}

const hallBookCover=[[-15,-8],[-7,-9],[0,-8],[9,-9],[11,-1],[0,0],[-13,0]];
const hallBookPath=scenePolygonClip([hallBookCover.map(p=>hallBookPoint(...p))]);

function drawHallBook(g,page=0,turn=1) {
  const c=PAL,{color,accent,motif}=hallBookLeaves[page];
  const face=(points,key)=>bambooPolygon(g,points.map(p=>hallBookPoint(...p)),c[key]);
  const line=(a,b,key)=>townPixelLine(g,...hallBookPoint(...a),...hallBookPoint(...b),c[key]);
  face(hallBookCover,'hallOak');
  face([[-14,-8],[0,-8],[0,-1],[-12,-1]],'hallPaper');
  face([[0,-8],[8,-9],[10,-2],[0,-1]],'hallIvory');
  line([0,-8],[0,-1],'hallCopper');
  if(motif==='rose'){
    face([[-10,-5],[-7,-8],[-4,-6],[-4,-4],[-7,-2],[-10,-3]],color);
    px(g,...hallBookPoint(-7,-5),c[accent]);
  }else if(motif==='iris'){
    face([[-12,-3],[-10,-7],[-7,-8],[-4,-6],[-3,-3]],color);
    line([-7,-7],[-7,-3],accent);
  }else{
    line([-11,-3],[-4,-7],accent);
    for(const [x,y] of [[-10,-4],[-8,-6],[-6,-4],[-4,-6]])px(g,...hallBookPoint(x,y),c[color]);
  }
  line([2,-7],[6,-7],accent);line([2,-5],[7,-5],'hallCopper');line([2,-3],[8,-3],'hallGold');
  if(turn<1){
    const angle=turn*Math.PI,edge=8*Math.cos(angle),lift=8*Math.sin(angle);
    face([[0,-8],[edge,-9,lift],[edge+1,-2,lift],[0,-1]],'hallIvory');
    line([edge,-9,lift],[edge+1,-2,lift],'hallGold');
    line([edge*.25,-5,lift*.25],[edge*.75,-5,lift*.75],accent);
  }
}

const hallSconcePaths=hallSconces.map(x=>scenePolygonClip([[
  [0,-23],[2,-20],[2,-17],[5,-14],[6,-9],[5,-4],[4,-2],[2,0],[2,3],
  [0,5],[-2,3],[-2,0],[-4,-2],[-5,-4],[-6,-9],[-5,-14],[-2,-17],[-2,-20],
].map(([u,v])=>[x+u,hallSconceMountY+v])]));

const hallSconcePanes=hallSconces.map(x=>scenePolygonClip([[
  [0,-15],[3,-11],[4,-8],[2,-5],[-2,-5],[-4,-8],[-3,-11],
].map(([u,v])=>[x+u,hallSconceMountY+v])]));

function drawHallSconce(g,i) {
  const x=hallSconces[i],y=hallSconceMountY,c=PAL;
  const face=(points,color)=>bambooPolygon(g,points.map(([u,v])=>[x+u,y+v]),color);
  g.fillStyle=c.hallBronze;g.fill(hallSconcePaths[i]);
  face([[0,-18],[4,-13],[5,-9],[3,-4],[-3,-4],[-5,-9],[-4,-13]],c.hallCopper);
  g.fillStyle=c.hallDark;g.fill(hallSconcePanes[i]);
  townPixelLine(g,x,y-15,x,y-10,c.hallBronze);
  townPixelLine(g,x-4,y-8,x-2,y-5,c.hallBronze);
  townPixelLine(g,x+4,y-8,x+2,y-5,c.hallBronze);
  rect(g,x-3,y-4,6,1,c.hallCopper);
  rect(g,x-1,y-2,2,5,c.hallCopper);
  px(g,x,y-20,c.hallGold);
}

function hallSconceGradient(g,x,y,rx,ry,rgb,stops) {
  g.save();
  g.translate(x,y);g.scale(rx,ry);
  const falloff=g.createRadialGradient(0,0,0,0,0,1);
  for(const [radius,opacity] of stops)falloff.addColorStop(radius,`rgba(${rgb},${opacity})`);
  g.fillStyle=falloff;g.fillRect(-1,-1,2,2);
  g.restore();
}

const hallSconceWallLight=hallSconces.map((x,i)=>{
  const width=116,top=5,bottom=hallFloorY+23,left=x-width/2,y=hallSconceMountY-9;
  const {g,c}=makeCanvas(width,bottom-top);
  const stone=new Path2D();
  stone.rect(left,top,width,bottom-top);
  for(const pane of hallWindowPaths)stone.addPath(pane);
  stone.addPath(hallSconcePaths[i]);
  g.translate(-left,-top);g.clip(stone,'evenodd');
  hallSconceGradient(g,x,y+7,56,62,'234,143,74',[[0,.42],[.38,.28],[.76,.11],[1,0]]);
  hallSconceGradient(g,x,y-8,29,39,'247,175,97',[[0,.29],[.42,.13],[1,0]]);
  hallSconceGradient(g,x-2,y+9,15,48,'255,196,125',[[0,.45],[.38,.25],[1,0]]);
  hallSconceGradient(g,x,hallFloorY+4,34,18,'238,163,93',[[0,.19],[.46,.095],[1,0]]);
  g.globalCompositeOperation='destination-out';
  hallSconceGradient(g,x+1,y+14,3,9,'0,0,0',[[0,.66],[.5,.22],[1,0]]);
  return {c,left,top};
});

function hallFlameNoise(t,seed) {
  const step=Math.floor(t);
  const sample=n=>{
    const hash=Math.sin(n*12.9898+seed*78.233)*43758.5453;
    return hash-Math.floor(hash);
  };
  return 2*lerp(sample(step),sample(step+1),smooth01(t-step))-1;
}

function drawHallSconceLight(g,e,dn,t) {
  for(const [i,x] of hallSconces.entries()){
    const power=e.sconcePower[i];
    if(power<.004)continue;
    const sway=hallFlameNoise(t*2.6,i+3),flutter=hallFlameNoise(t*7.3,i+7);
    const wall=power*(.83+.115*sway+.055*flutter);
    const flame=power*(.89+.065*sway+.045*flutter);
    const y=hallSconceMountY-9,{c,left,top}=hallSconceWallLight[i];
    g.save();
    g.globalCompositeOperation='screen';
    g.globalAlpha=wall*lerp(.46,1,dn.dark);
    g.drawImage(c,left,top);
    g.globalAlpha=flame;
    g.save();
    g.clip(hallSconcePanes[i]);
    hallSconceGradient(g,x,y+1,6,7,'255,156,65',[[0,.86],[.52,.64],[1,.16]]);
    g.globalCompositeOperation='source-over';
    g.globalAlpha=flame*.95;
    const tipX=x+1.6*sway+.6*flutter,tipY=y-2.6-1.1*sway-.65*flutter;
    bambooPolygon(g,[[x-1,y+3],[x-2,y+1],[tipX,tipY],[x+1.4,y],[x+2,y+3],[x,y+4]],'#ffc477');
    rect(g,x,y+(flutter>.15?0:1),1,flutter>.15?4:3,'#fff0bd');
    g.restore();
    g.globalCompositeOperation='source-over';
    g.globalAlpha=flame*.43;
    townPixelLine(g,x-3,y+2,x-2,y+4,'#f0af64');
    rect(g,x-2,y+5,4,1,'#f0af64');
    g.restore();
  }
}

function hallPrismAngle(e,t) {
  const elapsed=t-e.prismAt;
  return elapsed<3.45?.55*Math.sin(elapsed*7.6)*Math.exp(-elapsed*1.15)*smooth01((3.45-elapsed)/.6):0;
}

function hallPrismPoint(angle,x,y) {
  return [hallPrismPivot[0]+x*Math.cos(angle)+y*Math.sin(angle),
    hallPrismPivot[1]+y*Math.cos(angle)-x*Math.sin(angle)];
}

function drawHallPrism(g,angle=0) {
  const c=PAL,point=(x,y)=>hallPrismPoint(angle,x,y);
  const face=(points,key)=>bambooPolygon(g,points.map(p=>point(...p)),c[key]);
  rect(g,hallPrismPivot[0]-2,hallPrismPivot[1]-1,5,2,c.hallCopper);
  townPixelLine(g,...hallPrismPivot,...point(0,9),c.hallLead);
  px(g,...point(0,5),c.hallGold);
  face([[0,8],[5,13],[0,20],[-5,13]],'hallLead');
  face([[0,9],[0,18],[-4,13]],'hallPaleGlass');
  face([[0,9],[4,13],[0,18]],'hallJadeGlass');
  face([[0,13],[4,13],[0,18]],'hallIndigoGlass');
  townPixelLine(g,...point(0,9),...point(-3,13),c.hallIvory);
}

function drawHallPrismSpectrum(g,project,angle) {
  const [x,y]=project(hallPrismPoint(angle,0,14)),sway=Math.sin(angle);
  g.save();g.globalAlpha=.9;
  const colors=['#d8729d','#e3a255','#eac770','#62cca1','#549fdb','#8677d2'];
  for(const [i,color] of colors.entries()){
    const near=x+sway*10+(i-2.5)*1.25,far=x-8+sway*24+(i-2.5)*3.5;
    bambooPolygon(g,[[near,y],[near+1.4,y],[far+3.4,y+16],[far,y+17]],color);
  }
  g.restore();
}

function drawHallArchitecture(g,R) {
  const c=PAL;
  rect(g,0,0,W,H,c.hallWall);
  rect(g,0,0,W,25,c.hallVault);
  for(const [x,y,direction] of [[16,35,1],[112,40,1],[208,40,-1],[304,35,-1]]){
    const rib=[[x-3,y],[x-1,y-12],[x+direction*9,y-25],[x+direction*24,-1],
      [x+direction*31,-1],[x+direction*13,y-24],[x+3,y-10],[x+3,y]];
    bambooPolygon(g,rib,c.hallVaultTint);
    townPixelLine(g,...rib[2],...rib[3],c.hallWallLit);
  }
  for(let i=0;i<10;i++){
    const y=22+i*9;
    rect(g,0,y,W,1,c.hallMoulding);rect(g,0,y+1,W,1,c.hallWallLit);
    for(let x=(i%2)*13;x<W;x+=27)rect(g,x,y+1,1,8,c.hallMoulding);
    for(let j=0;j<4;j++){
      const x=R()*W,u=y+2+R()*4;
      rect(g,x,u,2+R()*4,1,i%3?c.hallStone:c.hallWallLit);
    }
  }
  for(const [i,win] of hallWindows.entries())drawHallBay(g,win.x,i===1);
  rect(g,0,110,W,11,c.hallCap);rect(g,0,110,W,1,c.hallIvory);rect(g,0,119,W,2,c.hallStoneDark);
  for(const win of hallWindows)drawHallWindow(g,win);
  drawHallRelief(g);
}

function drawHallFloor(g) {
  const c=PAL;
  sceneTileFloor(g,hallFloorRows,hallCenter,50,[c.hallMarbleCool,c.hallSlab,c.hallMarble,c.hallGrout]);
  for(const y of hallFloorRows.slice(1,-1))rect(g,0,y,W,1,c.hallStone);
}

const hallFloorProps=[
  {id:'hallOrgan',at:hallOrganAt,shadow:17,draw:drawHallOrgan},
  {id:'hallAngel',at:hallAngelAt,shadow:12,draw:drawHallAngel},
  {id:'hallStand',at:[256,153],shadow:19,draw:drawHallStand},
  {id:'hallCandles',at:hallCandlesAt,shadow:13,draw:drawHallCandleRack},
  {id:'hallBench',at:[84,169],shadow:32,draw:drawHallBench},
];

function paintGlassHall(g,R,_dry,only) {
  const c=PAL;
  if(only&&only!=='mask'){
    hallFloorProps.find(prop=>prop.id===only)?.draw(g);
    return;
  }
  drawHallArchitecture(g,R);drawHallFloor(g);
  for(const {at:[x,y],shadow} of hallFloorProps)farmOval(g,x,y,shadow,2,c.hallGrout);
  hallPillars.forEach(p=>drawHallPillar(g,p));
  for(const i of hallSconces.keys())drawHallSconce(g,i);
  for(const {draw} of hallFloorProps)draw(g);
}

function hallLightRay(body) {
  const az=.09+(W/2-body.x)/W*1.68;
  const length=1/Math.tan(.07+Math.max(0,body.alt)*.98);
  return {dx:Math.sin(az)*length,dy:Math.cos(az)*length*.79};
}

function drawHallWindowLight(g,dn,opening,prismAngle,fest) {
  const sun=dn.day*dn.sun.k*smooth01((dn.sun.alt-.08)/.29);
  const moon=dn.dark*dn.moon.k*smooth01((dn.moon.alt-.09)/.27)*.20;
  const day=sun>=moon,power=Math.max(sun,moon);
  const {g:light,c}=hallLightFloor;
  light.clearRect(0,0,W,H);
  if(power<.02)return;
  const ray=hallLightRay(day?dn.sun:dn.moon);
  const project=([x,y])=>[x+(hallFloorY-y)*ray.dx,hallFloorY+(hallFloorY-y)*ray.dy];
  light.save();light.beginPath();light.rect(0,hallFloorY,W,H-hallFloorY);light.clip();
  const tone=hallFestivalGlassTone(key=>day?hallProjectionColors[key]:farmSeasonTone(dn,key),fest);
  for(const win of hallWindows)paintHallGlass(light,win,project,tone,day?'#807887':'#4b6080',win===hallWindows[2]?opening:0);
  if(day)drawHallPrismSpectrum(light,project,prismAngle);
  light.globalCompositeOperation='destination-out';
  for(const caster of GLASS_HALL.casters){
    if(!caster.own)continue;
    const image=casterHoverShape(caster),base=caster.y;
    light.drawImage(image,0,0);
    light.save();
    light.transform(1,0,-ray.dx,-ray.dy,base*ray.dx,base*(1+ray.dy));
    light.drawImage(image,0,0);
    light.restore();
  }
  light.restore();
  g.save();g.beginPath();g.rect(0,hallFloorY,W,H-hallFloorY);g.clip();
  g.filter='blur(0.42px)';
  if(day){g.globalAlpha=power*.24;g.drawImage(c,0,0);}
  g.globalAlpha=power*(day?.35:.44);g.globalCompositeOperation='screen';
  g.drawImage(c,0,0);g.restore();
}

const hallSconceActions=hallSconces.map((_,i)=>({
  name:i?'右侧壁灯':'左侧壁灯',
  hit:(px,py)=>hallLightFloor.g.isPointInPath(hallSconcePaths[i],px+.5,py+.5),
  tip:fx=>fx.environment.sconceOn[i]?'点击熄灭壁灯':'点击点亮壁灯',
  outline:g=>drawHallSconce(g,i),
  activate(){const on=fx.environment.sconceOn;on[i]=!on[i];},
}));

function hallPropHit(id,x,y) {
  const caster=GLASS_HALL.casters.find(prop=>prop.id===id);
  return !!caster.own?.[y*W+x];
}

const hallPrismAction={
  name:'左窗棱镜',
  hit(x,y,fx){
    const [cx,cy]=hallPrismPoint(hallPrismAngle(fx.environment,time),0,14);
    return Math.abs(x-cx)/6+Math.abs(y-cy)/7<=1.15;
  },
  tip:()=>'点击拨动棱镜',
  outline:g=>drawHallPrism(g,hallPrismAngle(fx.environment,time)),
  activate(){fx.environment.prismAt=time;playScenePropSound({id:'deep-sample-jar-01',gain:.15},null,AE.bus);},
};

const hallOrganAction={
  name:'小型管风琴',
  hit:(x,y)=>hallPropHit('hallOrgan',x,y),
  tip:()=>'点击弹奏一段和弦',
  outline:drawHallOrgan,
  activate(){
    const e=fx.environment;
    if(time-e.organAt<.65)return;
    e.organAt=time;
    playScenePropSound({id:'glasshall-small-organ-chord-01',gain:0.63},null,AE.bus);
  },
};

const hallCandleAction={
  name:'奉献烛架',
  hit:(x,y)=>hallPropHit('hallCandles',x,y),
  tip:fx=>fx.environment.candleCount===hallCandles.length?'点击熄灭烛火':'点击点亮一支蜡烛',
  outline(g,fx){
    drawHallCandleRack(g);
    drawHallCandleFlames(g,fx.environment,time);
  },
  activate(){
    const e=fx.environment;
    e.candleCount=(e.candleCount+1)%(hallCandles.length+1);
  },
};

const GLASS_HALL={
  id:'glasshall',name:'彩窗光廊',pageBg:'#a4acb2',seed:682,defaultClock:14.65,daynight:true,indoor:true,
  subs:{air:['彩窗与穿堂风','彩窗静影']},
  nightMax:.42,castShadows:false,groundY:hallFloorY,stream:false,walkBehind:true,
  nightC:{hallIvory:'#c8ccd8',hallStone:'#a3a9b6',hallRose:'#906982',hallMint:'#5c817e',hallAmber:'#b69674',
    hallBlue:'#56718b',hallBright:'#aaa0a0',hallFloor:'#777386',hallSlab:'#888398',
    hallVault:'#687689',hallVaultTint:'#8290a1',hallWall:'#a1a8b8',hallWallLit:'#bdc4ce',hallShade:'#81899c',
    hallStoneDark:'#757c90',hallMoulding:'#979fb0',hallNiche:'#7e899c',hallPaleGlass:'#9582a5',
    hallJadeGlass:'#427b83',hallIndigoGlass:'#4b5a8d',hallWineGlass:'#805d96',hallGlassLight:'#a48b9c',
    hallMarble:'#aeb2bc',hallMarbleCool:'#8494a2',hallGrout:'#7b8696',hallCap:'#959faf',
    hallBronze:'#615952',hallCopper:'#9c8565',hallOak:'#604b49',hallOakLit:'#806258',
    hallFabric:'#66505f',hallFabricLight:'#906876'},
  walk:{x0:9,y0:142,x1:310,y1:177},
  obstacles:[{x:53,y:161,w:64,h:8},{x:17,y:139,w:22,h:4},
    {x:281,y:147,w:26,h:7},{x:240,y:146,w:32,h:7}],
  casters:hallFloorProps.map(({id,at})=>({id,y:at[1]})),
  petOcclusion:{},
  pets:scenePetSpawns([138,156],[210,166],[48,166],[257,167],[21,169],[96,175],[281,170],[185,151],[304,174]),
  seats:hallSeats,paint:paintGlassHall,
  actions:[...hallSconceActions,hallPrismAction,hallCandleAction,hallOrganAction,
    scenePlayMoment('browse-stained-glass-book','翻阅彩窗图谱',
      (x,y)=>hallLightFloor.g.isPointInPath(hallBookPath,x,y),g=>drawHallBook(g)),
    scenePlayMoment('follow-stained-light','找一块彩色阳光',[134,143,193,164],g=>{
    bambooPolygon(g,[[137,149],[168,145],[191,155],[162,163]],PAL.hallIvory);
  }),...sceneBenchActions(hallSeats,drawHallBench)],
  hitShapes:{
    air:(x,y)=>hallLightFloor.g.isPointInPath(hallWindowPaths[1],x,y),
    window:(x,y)=>hallLightFloor.g.isPointInPath(hallWindowPaths[2],x,y),
  },
  hoverShapes:{
    air:g=>drawHallWindow(g,hallWindows[1]),
    window:g=>drawHallWindow(g,hallWindows[2],fx.environment.opening),
    echo:g=>drawHallPillar(g,hallPillars[0]),
  },
  sources:[
    {id:'air',name:'长廊过风',x:161,y:75,base:.48,ambient:true,bed:['air'],accents:[],fade:1.1,color:'#b8b4c9'},
    {id:'window',name:'彩窗轻响',x:260,y:81,r:127,base:.22,bed:[],accents:[{type:'kiteLine',every:16}],color:'#ce91a1',ripple:false},
    {id:'echo',name:'脚步回声',x:16,y:102,r:144,base:.24,bed:[],accents:[{type:'hallEcho',every:13}],hit:{x:7,y:34,w:18,h:90},color:'#b9a794',petReact:false},
  ],
  lights:[{x:294,y:131,r:50,rx:48,ry:39,halo:true,haloA:.21,soft:true,flicker:true,
      strength:fx=>Math.sqrt(fx.environment.candlePower/hallCandles.length)}],
  environment:{create:()=>({opening:0,sconceOn:[true,true],sconcePower:[1,1],bookPage:0,
    bookFlipAt:-Infinity,prismAt:-Infinity,organAt:-Infinity,candleCount:1,candlePower:1}),update(dt,fx,byId){
    const e=fx.environment;
    e.opening=lerp(e.opening,byId.window.vis,1-Math.exp(-dt*2.4));
    for(const i of hallSconces.keys())e.sconcePower[i]=lerp(e.sconcePower[i],+e.sconceOn[i],1-Math.exp(-dt*6.5));
    e.candlePower=lerp(e.candlePower,e.candleCount,1-Math.exp(-dt*5));
  },glow(g,fx,_byId,t,dn){
    drawHallSconceLight(g,fx.environment,dn,t);
  }},
  overlay(g,layer,{raw,fx,dn,t}){
    if(layer!=='back')return false;
    const e=fx.environment,opening=e.opening*(.72+.18*Math.sin(t*.75)),angle=hallPrismAngle(e,t);
    const fest=activeSceneFestival('glasshall');
    drawHallWindowLight(raw,dn,opening,angle,fest);
    if(fest!=='none'){
      drawHallWindow(g,hallWindows[0],0,fest);
      drawHallWindow(g,hallWindows[1],0,fest);
    }
    if(opening>.05||fest!=='none')drawHallWindow(g,hallWindows[2],opening,fest);
    drawHallPrism(g,angle);
    const reliefLight=dn.day*dn.sun.k*smooth01((dn.sun.x-150)/95);
    if(reliefLight>.22)drawHallRelief(g,reliefLight);
    drawHallCandleFlames(g,e,t);
    if(t-e.organAt<.83)drawHallOrganKeys(g,true);
    const turn=smooth01((t-e.bookFlipAt)/.94),page=(e.bookPage+(turn<.5?hallBookLeaves.length-1:0))%hallBookLeaves.length;
    drawHallBook(g,page,turn);
    return true;
  },
};
SCENES.push(GLASS_HALL);
