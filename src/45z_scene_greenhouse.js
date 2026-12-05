'use strict';

const glassHouseShell = [[0,53],[42,26],[119,9],[210,9],[282,28],[320,54]];
const glassFarRidge=[[0,51],[17,46],[32,37],[48,35],[60,29],[68,29],[88,39],[101,42],[124,55],[135,58],
  [157,65],[183,52],[205,38],[217,30],[224,31],[231,27],[239,31],[255,46],[272,53],[289,57],[307,50],[320,50]];
const glassNearRidge=[[0,74],[28,62],[52,61],[79,66],[96,64],[128,81],[151,84],[171,80],[197,69],[222,71],
  [248,66],[266,58],[280,56],[296,62],[320,62]];
const glassDoorPanes=[[148,67,17,20],[167,67,17,20],[148,93,17,20],[167,93,17,20]];
const glassDoorHandles=[[160,99,4,2],[168,99,4,2]];
const glassShelfRows = [[21,93,83],[18,122,95],[220,103,82],[222,128,86]];
const glassTable = {x:123,y:135,w:70};
const glassWateringCanRest=[182,129,0,1];
const glassGrowLamps = [[87,45],[234,49]];
const glassPotA = [160,134], glassTray = [160,135];
const glassBasketPlants=[[24,67,862],[110,58,972],[209,55,312],[309,72,507]];
const glassRainBarrel=[127,127];
const glassMistDuration=1.36;
const glassBenchSeats=[51,77].map((x,i)=>({caster:'glassBench',x,y:156,approach:{x,y:170},
  hit:[x-8,150,x+8,164],facing:i?-1:1}));
const glassSeedBed=[247,151];
const glassPlantSlots=[237,245,253,261];
let glassRainArt;

function drawGlassFern(g,x,y,s,seed,variant=0) {
  const R=seeded(seed);
  const tips=variant===1 ? [PAL.glassLeafLight,PAL.glassLeafSun,PAL.glassLeaf] :
    [PAL.glassLeafDeep,PAL.glassLeaf,PAL.glassLeafLight];
  const count=variant===2 ? 4:7;
  for(let i=0;i<count;i++) {
    const side=i%2?-1:1, width=(.25+R()*.45)*s, rise=(.5+R()*.56)*s;
    const tipX=x+side*width,tipY=y-rise;
    townPixelLine(g,x,y,x+side*width*.33,y-rise*.62,tips[0]);
    townPixelLine(g,x+side*width*.33,y-rise*.62,tipX,tipY,tips[1]);
    for(let leaf=1;leaf<5;leaf++) {
      const u=leaf/5,cx=lerp(x,tipX,u),cy=y-rise*(u*.91+Math.sin(u*Math.PI)*.14);
      const spread=(1-u)*s*.27+1;
      townPixelLine(g,cx,cy,cx-side*spread,cy-2-spread*.36,tips[(leaf+i)%3]);
      townPixelLine(g,cx,cy,cx+side*spread*.92,cy+1,tips[(leaf+i+1)%3]);
      if(variant===2 && leaf%2===0 && i%2===0) {
        pixCircle(g,Math.round(cx)+1,Math.round(cy)-2,1,leaf%3 ? PAL.glassTerraLit:PAL.glassGold);
      }
    }
    px(g,tipX,tipY,tips[2]);
  }
}

function drawGlassPottedPlant(g,x,y,s,seed,kind=0) {
  const c=PAL;
  const width=Math.round(s*.55)+2;
  if(kind>=2)drawGlassBroadPlant(g,x,y-4,s,seed,kind===2);
  else drawGlassFern(g,x,y-4,s,seed,kind);
  const pottery=kind!==1&&kind!==3;
  const [dark,core,light]=pottery?[c.glassCopper,c.glassTerra,c.glassTerraLit]:[c.glassFrame,c.glassCeramic,c.glassPale];
  const left=x-(width>>1);
  farmOval(g,x,y,width*.58,2,c.glassDeep);
  rect(g,left-1,y-5,width+2,2,dark);
  rect(g,left,y-5,width-1,1,light);
  rect(g,left+2,y-5,width-4,1,c.glassTraySoil);
  for(let row=0;row<5;row++) {
    const inset=row>2?1:0,w=width-inset*2;
    rect(g,left+inset,y-3+row,w,1,core);
    px(g,left+inset,y-3+row,light);px(g,left+inset+w-1,y-3+row,dark);
  }
  rect(g,left+1,y+1,width-2,1,dark);
  if(s>=14)rect(g,left+1,y-4,3,1,light);
}

function drawGlassBroadPlant(g,x,y,s,seed,blooms) {
  const c=PAL,R=seeded(seed), branches=blooms?5:8;
  for(let i=0;i<branches;i++) {
    const side=i%2?1:-1,h=s*(.47+R()*.58),w=s*(.25+R()*.48),xx=x+w*side, yy=y-h;
    const midX=x+side*w*.43,midY=y-h*.64;
    townPixelLine(g,x,y,midX,midY,c.glassLeafDeep);
    townPixelLine(g,midX,midY,xx,yy,c.glassLeafLight);
    const bend=h*.2,tipX=xx+side*s*.17;
    bambooPolygon(g,[[midX,midY],[xx-side*2,yy-bend],[tipX,yy],[xx+side,yy+bend],[midX+side*3,midY+1]],i%3?c.glassLeaf:c.glassMoss);
    townPixelLine(g,midX,midY,tipX-side,yy,c.glassLeafLight);
    if(h>9)px(g,xx,yy-2,c.glassLeafSun);
    if(blooms&&i%2===0) {
      const stem=yy-5-i%3;
      townPixelLine(g,xx,yy,xx-1,stem,c.glassLeafLight);
      farmOval(g,xx-1,stem,3,2,c.glassBloom);
      px(g,xx,stem-2,c.glassBloomPale);px(g,xx-1,stem,c.glassGold);
    }
  }
}

function drawGlassHangingBasket(g,x,y,seed) {
  const c=PAL;
  const top=y-30;
  townPixelLine(g,x,top,x,y-14,c.glassCopper);
  townPixelLine(g,x,y-14,x-7,y-2,c.glassBrass);
  townPixelLine(g,x,y-14,x+7,y-2,c.glassCopper);
  drawGlassBroadPlant(g,x,y-1,14,seed,false);
  bambooPolygon(g,[[x-9,y-2],[x+9,y-2],[x+6,y+5],[x-6,y+5]],c.glassWood);
  rect(g,x-8,y-2,17,1,c.glassTerraLit);rect(g,x-7,y+1,15,1,c.glassCopper);
  for(let i=0;i<4;i++) {
    const side=i%2?1:-1,w=7+i*2;
    townPixelLine(g,x+side*3,y-3,x+side*w,y+3+i,c.glassLeafDeep);
    farmOval(g,x+side*w,y+2+i,2,2,i%3?c.glassLeaf:c.glassLeafLight);
    px(g,x+side*w,y+i,c.glassLeafLight);
  }
}

function drawGlassFloor(g) {
  const c=PAL,yRows=[121,126,133,143,158,179];
  rect(g,0,121,W,59,c.glassSlate);
  const edges=[-125,-24,53,106,160,214,267,344,444];
  const line=(x,y)=>160+(x-160)*(y-95)/85;
  for(let r=0;r<yRows.length-1;r++) {
    const top=yRows[r],bottom=yRows[r+1];
    for(let i=1;i<edges.length;i++) {
      const a=edges[i-1],b=edges[i],center=i===4||i===5;
      const ink=center?(r+i)%2?c.glassTile:c.glassFloor:(r+i)%2?c.glassSlate:c.glassSlateWet;
      bambooPolygon(g,[[line(a,top),top],[line(b,top),top],[line(b,bottom),bottom],[line(a,bottom),bottom]],ink);
      townPixelLine(g,line(a,top),top,line(a,bottom),bottom,c.glassGrout);
      if((i+r)%3===0)townPixelLine(g,line(a,bottom)+3,bottom-2,line(b,bottom)-4,bottom-2,center?c.glassWoodTop:c.glassPaneShade);
    }
    rect(g,0,bottom,W,1,c.glassGrout);
  }
  sceneMeterSpecks(g,[125,178],583,105,[c.glassFloor,c.glassSlate,c.glassSlateWet,c.glassTile]);
  for(const [x,y,w] of [[28,150,20],[58,159,14],[270,151,25],[234,172,17],[285,167,21]]) {
    farmOval(g,x,y,w*.55,2,c.glassPaneShade);
    rect(g,x-w*.38,y-1,w*.59,1,c.glassSlateWet);
    if(y%3===0)rect(g,x-2,y+1,7,1,c.glassBasin);
  }
}

function drawGlassTable(g,withPot=true) {
  const {x,y,w}=glassTable, c=PAL;
  farmOval(g,x+w/2,y+13,w*.51,3,c.glassGrout);
  for(const foot of [x+2,x+w-6]) {
    rect(g,foot+3,y-2,3,13,c.glassWood);
    rect(g,foot,y+1,4,16,c.glassDeep);
    rect(g,foot+1,y+1,1,15,c.glassWood);
    rect(g,foot-1,y+16,7,1,c.glassGrout);
  }
  rect(g,x+3,y+10,w-8,2,c.glassWood);
  bambooPolygon(g,[[x,y],[x+w-1,y],[x+w-7,y-7],[x+7,y-7]],c.glassWoodTop);
  rect(g,x,y,w,3,c.glassWood);
  rect(g,x+1,y,w-2,1,c.glassTerraLit);
  for(const [dx,ry,size] of [[7,-2,23],[35,-3,14],[18,-5,19],[45,-1,14]])rect(g,x+dx,y+ry,size,1,c.glassCopper);
  rect(g,x+11,y+3,w-23,8,c.glassWood);
  rect(g,x+13,y+4,w-27,1,c.glassWoodTop);
  sceneWoodGrain(g,[x+13,y+4,w-27,7],414,c.glassCopper,c.glassWoodTop);
  for(const xx of [x+22,x+46]){rect(g,xx,y+6,5,1,c.glassBrass);px(g,xx+2,y+7,c.glassDeep);}
  rect(g,x+8,y-5,14,4,c.glassDeep); rect(g,x+9,y-5,12,1,c.glassEdge);
  rect(g,x+w-21,y-6,15,6,c.glassFrame);rect(g,x+w-20,y-6,13,2,c.glassEdge);
  for(const [dx,yy] of [[11,-4],[14,-3],[19,-4],[w-17,-3],[w-12,-4]])px(g,x+dx,y+yy,c.glassMoss);
  if(withPot) {
    drawGlassSeedling(g);
    paintMomentSprite(g,'wateringCan',...glassWateringCanRest);
  }
}

function drawGlassSeedling(g,bend=0) {
  const c=PAL;
  rect(g,glassTray[0]-10,glassTray[1]-4,20,3,c.glassBasin);
  rect(g,glassTray[0]-9,glassTray[1]-4,18,1,c.glassReflection);
  const x=glassPotA[0],y=glassPotA[1]-6;
  drawGlassFern(g,x+bend,y-4,17,444,1);
  rect(g,x-6,y-5,13,2,c.glassPale);
  rect(g,x-4,y-5,9,1,c.glassTraySoil);
  rect(g,x-5,y-3,11,4,c.glassFrame);
  rect(g,x-4,y-2,1,3,c.glassEdge);
}

let glassSeedlingPixels;
function glassSeedlingAt(x,y) {
  if(!glassSeedlingPixels) {
    const {g}=makeCanvas(W,H);
    drawGlassSeedling(g);
    glassSeedlingPixels=g.getImageData(0,0,W,H).data;
  }
  return glassSeedlingPixels[(y*W+x)*4+3]>127;
}

function drawGlassVent(g,angle=0) {
  const x=277,y=66,c=PAL;
  rect(g,x-14,y-13,28,26,c.glassDeep);
  rect(g,x-13,y-12,26,24,c.glassSteel);
  rect(g,x-12,y-11,24,22,c.glassFrame);
  pixCircle(g,x,y,9,c.glassDeep);pixCircle(g,x,y,8,c.glassBasin);
  for(let i=0;i<4;i++) {
    const a=angle+i*TAU/4;
    const dx=Math.cos(a),dy=Math.sin(a);
    townPixelLine(g,x+dx*2,y+dy*2,x+dx*7-dy*2,y+dy*7+dx*2,c.glassPale);
    townPixelLine(g,x+dx*3-dy,y+dy*3+dx,x+dx*7,y+dy*7,c.glassEdge);
  }
  pixCircle(g,x,y,2,c.glassFrame);px(g,x,y,c.glassPale);
  for(const dx of [-11,10])for(const dy of [-10,9])px(g,x+dx,y+dy,c.glassEdge);
}

function drawGlassIrrigation(g) {
  const c=PAL;
  rect(g,19,75,84,3,c.glassDeep);rect(g,19,75,84,1,c.glassPale);
  rect(g,52,75,4,7,c.glassSteel);rect(g,77,75,4,7,c.glassSteel);
  for(const x of [54,79])rect(g,x-3,81,6,2,c.glassTerraLit);
  townPixelLine(g,19,76,15,87,c.glassSteel);rect(g,14,87,4,10,c.glassDeep);
  rect(g,12,93,9,2,c.glassGold);
}

function glassLampShade(x,y) {
  return [[x-11,y+3],[x-7,y-4],[x+7,y-4],[x+11,y+3]];
}

function drawGlassGrowingLamp(g,x,y,on=false) {
  bambooPolygon(g,glassLampShade(x,y),PAL.glassDeep);
  townPixelLine(g,x-8,y-2,x+7,y-2,PAL.glassCopper);
  townPixelLine(g,x-8,y+1,x+8,y+1,PAL.glassBrass);
  rect(g,x-8,y+3,17,1,on?PAL.glassGold:PAL.glassWood);
  rect(g,x-6,y+4,13,1,on?PAL.glassHot:PAL.glassSteel);
}

const glassLampShapes=glassGrowLamps.map(([x,y])=>{
  const body=scenePolygonClip([glassLampShade(x,y)]);
  body.rect(x-8,y+3,17,1);body.rect(x-6,y+4,13,1);
  return body;
});
const glassHitContext=makeCanvas(1,1).g;
function glassLampAt(x,y) {
  return glassLampShapes.findIndex(shape=>glassHitContext.isPointInPath(shape,Math.floor(x)+.5,Math.floor(y)+.5));
}

function drawGlassGrowingLights(g,on=false) {
  for(const [x,y] of glassGrowLamps) {
    rect(g,x,y-26,1,24,PAL.glassFrame);
    drawGlassGrowingLamp(g,x,y,on);
  }
}

function drawGlassLampSpill(g,fx,items,t,dn) {
  const power=items.grow.vis*(.7+.3*dn.dark);
  if(power<.035)return;
  g.save();
  g.globalCompositeOperation='screen';
  for(const [x,y] of glassGrowLamps) {
    const cone=g.createLinearGradient(0,y,0,y+101);
    cone.addColorStop(0,`rgba(255,193,114,${power*.22})`);
    cone.addColorStop(.42,`rgba(255,187,100,${power*.058})`);
    cone.addColorStop(1,'rgba(255,187,100,0)');
    g.fillStyle=cone;g.beginPath();g.moveTo(x-8,y+4);g.lineTo(x+8,y+4);
    g.lineTo(x+44,y+101);g.lineTo(x-41,y+101);g.closePath();g.fill();
    const halo=g.createRadialGradient(x,y+5,1,x,y+5,26);
    halo.addColorStop(0,`rgba(255,195,119,${power*.24})`);
    halo.addColorStop(1,'rgba(255,195,119,0)');
    g.fillStyle=halo;g.fillRect(x-26,y-21,52,52);
  }
  g.globalAlpha=power*.23;
  for(const [x,y,n] of [[59,148,22],[68,152,15],[128,157,19],[143,163,26],[219,149,16],[235,145,29],[270,160,16]]) {
    const flicker=Math.round(Math.sin(t*.82+x*.17)*2);
    rect(g,x+flicker,y,n,1,PAL.glassWoodTop);
    rect(g,x+6,y+3,Math.floor(n*.52),1,PAL.glassGold);
    px(g,x+n+2,y+2,PAL.glassPale);
  }
  g.restore();
}

function drawGlassRainBarrel(g,contact=true) {
  const [x,y]=glassRainBarrel,c=PAL;
  rect(g,x-3,94,7,2,c.glassCopper);
  for(let yy=95;yy<y-9;yy+=4) {
    rect(g,x-1,yy,3,3,c.glassCopper);px(g,x-1,yy,c.glassBrass);px(g,x+1,yy+2,c.glassWood);
  }
  if(contact)farmOval(g,x+1,y+6,11,2,c.glassGrout);
  bambooPolygon(g,[[x-10,y-10],[x+10,y-10],[x+8,y+5],[x-7,y+5]],c.glassWood);
  for(const dx of [-8,-4,1,6])rect(g,x+dx,y-8,1,12,dx>0?c.glassCopper:c.glassWoodTop);
  farmOval(g,x,y-10,10,4,c.glassCopper);
  farmOval(g,x,y-10,8,2,c.glassBasin);
  rect(g,x-9,y-6,18,1,c.glassSteel);rect(g,x-8,y+1,16,2,c.glassFrame);
  rect(g,x+4,y-3,5,2,c.glassBrass);rect(g,x+7,y-2,2,2,c.glassCopper);
}

function drawGlassSeedDrawer(g) {
  const c=PAL,x=86,y=137;
  farmOval(g,x+10,y+3,12,2,c.glassGrout);
  rect(g,x,y-7,23,7,c.glassCopper);
  for(const [dx,h,ink] of [[2,8,c.glassPale],[8,10,c.glassBloom],[14,8,c.glassLeafSun]]) {
    rect(g,x+dx,y-4-h,6,h,ink);rect(g,x+dx+1,y-4-h,4,1,c.glassPale);
    px(g,x+dx+2,y-1-h,c.glassMoss);px(g,x+dx+3,y-h,c.glassMoss);
  }
  rect(g,x,y-5,23,7,c.glassWood);rect(g,x,y-5,23,1,c.glassWoodTop);
  rect(g,x+7,y-2,8,2,c.glassBrass);rect(g,x+9,y-2,4,1,c.glassDeep);
}

function drawGlassStool(g,x,contact=true) {
  const c=PAL;
  if(contact)farmOval(g,x+1,165,10,2,c.glassGrout);
  for(const side of [-1,1]) {
    const inner=x+side*4,foot=x+side*7;
    townPixelLine(g,inner,155,foot,165,c.glassDeep);
    townPixelLine(g,inner+1,157,foot+1,164,c.glassSteel);
    rect(g,foot-1,165,3,1,c.glassFrame);
  }
  townPixelLine(g,x-5,161,x+5,163,c.glassFrame);
  farmOval(g,x,155,9,4,c.glassDeep);
  farmOval(g,x,153,9,3,x<60?c.glassCopper:c.glassBasin);
  rect(g,x-6,151,12,1,x<60?c.glassWoodTop:c.glassEdge);
  rect(g,x-5,154,10,1,x<60?c.glassWood:c.glassSteel);
  px(g,x-6,156,c.glassBrass);px(g,x+6,156,c.glassBrass);
}

function drawGlassBench(g,contact=true) {
  for(const {x} of glassBenchSeats)drawGlassStool(g,x,contact);
}

function drawGlassSeedBed(g,contact=true) {
  const [x,y]=glassSeedBed,c=PAL;
  if(contact)farmOval(g,x+3,y+12,25,3,c.glassGrout);
  for(const xx of [x-17,x+19]) {
    rect(g,xx,y+1,4,12,c.glassDeep);rect(g,xx+1,y+3,1,9,c.glassCopper);
  }
  bambooPolygon(g,[[x-20,y+2],[x+24,y+2],[x+20,y-9],[x-17,y-9]],c.glassCopper);
  bambooPolygon(g,[[x-17,y],[x+20,y],[x+17,y-7],[x-15,y-7]],c.glassTraySoil);
  for(const xx of glassPlantSlots) {
    rect(g,xx-2,y-5,5,2,c.glassWood);px(g,xx,y-5,c.glassDeep);
    rect(g,xx-2,y-1,5,1,c.glassWood);
  }
  rect(g,x-20,y+2,44,4,c.glassWood);
  rect(g,x-20,y+2,44,1,c.glassWoodTop);rect(g,x-18,y+4,40,1,c.glassCopper);
  for(const dx of [-15,16]) {
    rect(g,x+dx,y-12,1,7,c.glassWoodTop);rect(g,x+dx-2,y-13,5,3,c.glassPale);
  }
}

function drawGlassHouseInterior(g,includeSeedling=false) {
  const c=PAL;
  // Horizontal mullions meet the side rails at the same depth.
  for(const y of [53,92,120]) {
    rect(g,0,y,W,4,c.glassFrame);
    rect(g,0,y,W,1,c.glassEdge);
  }
  for(const [x,y] of glassHouseShell) {
    if(x>=W)continue;
    rect(g,x-2,y,4,123-y,c.glassFrame);rect(g,x+1,y,1,121-y,c.glassEdge);
  }
  for(let i=1;i<glassHouseShell.length;i++) {
    const [x,y]=glassHouseShell[i-1],[b,d]=glassHouseShell[i];
    townPixelLine(g,x,y,b,d,c.glassDeep);
    townPixelLine(g,x,y+2,b,d+2,c.glassEdge);
    townPixelLine(g,x,y+4,b,d+4,c.glassSteel);
  }
  for(const [x,y,u,v] of [[-7,18,119,12],[47,-1,120,12],[109,-4,146,13],[207,12,272,-4],[208,13,323,20],
    [42,29,72,52],[96,19,107,52],[230,18,224,52],[280,30,253,52]]) {
    townPixelLine(g,x,y,u,v,c.glassDeep);townPixelLine(g,x,y+1,u,v+1,c.glassSteel);
  }
  for(const [x,y] of [[42,26],[120,10],[210,10],[282,28]]) {
    rect(g,x-3,52,7,8,c.glassDeep);rect(g,x-2,53,5,1,c.glassBrass);
    px(g,x-1,57,c.glassEdge);px(g,x+2,57,c.glassEdge);
    townPixelLine(g,x-1,63,x-9,54,c.glassFrame);
    townPixelLine(g,x+2,62,x+9,54,c.glassSteel);
  }
  for(const [x,y,w,h,color] of [[139,60,50,62,c.glassDeep],[141,61,47,59,c.glassSteel],[144,64,41,55,c.glassFrame]]) {
    const casing=new Path2D();
    casing.rect(x,y,w,h);
    for(const pane of glassDoorPanes)casing.rect(...pane);
    g.fillStyle=color;g.fill(casing,'evenodd');
  }
  rect(g,142,60,45,2,c.glassBrass);
  for(const x of [146,165,184])rect(g,x,65,2,52,c.glassEdge);
  for(const [x,w] of [[148,17],[167,17]]) {
    rect(g,x,87,w,3,c.glassDeep);rect(g,x,88,w,1,c.glassSteel);
    townPixelLine(g,x+2,83,x+5,81,c.glassPineFar);
    townPixelLine(g,x+2,108,x+6,105,c.glassPineFar);
    rect(g,x,113,w,3,c.glassSteel);
  }
  for(const handle of glassDoorHandles)rect(g,...handle,c.glassBrass);
  bambooPolygon(g,[[135,122],[195,122],[188,117],[141,117]],c.glassSteel);
  rect(g,136,121,57,2,c.glassSlate);
  rect(g,152,62,25,3,c.glassCopper);rect(g,153,62,23,1,c.glassBrass);
  for(const [x,y,seed] of glassBasketPlants)drawGlassHangingBasket(g,x,y,seed);
  for(const [x,y,w] of glassShelfRows) {
    const n=Math.floor(w/15), R=seeded(x+y);
    for(const leg of [x+2,x+w-5]) {
      rect(g,leg,y-8,3,140-y,c.glassDeep);rect(g,leg+1,y-2,1,139-y,c.glassSteel);
      if(y>110)rect(g,leg-1,138,5,2,c.glassGrout);
    }
    bambooPolygon(g,[[x-2,y],[x+w+2,y],[x+w-2,y-4],[x+4,y-4]],c.glassWoodTop);
    rect(g,x-2,y,w+4,5,c.glassFrame);rect(g,x-2,y,w+4,1,c.glassPale);
    rect(g,x+2,y+2,w-4,1,c.glassCopper);
    for(let i=0;i<n;i++) {
      const xx=x+7+i*15+Math.round(R()*2), s=8+Math.round(R()*11);
      drawGlassPottedPlant(g,xx,y-2,s,Math.floor(R()*894),(i+Math.floor(y/4))%4);
      if(i%2===1)rect(g,xx+2,y+2,4,1,c.glassPale);
    }
    if(y>110)townPixelLine(g,x+5,138,x+w-5,y+4,c.glassDeep);
  }
  drawGlassIrrigation(g);
  drawGlassGrowingLights(g);
  drawGlassVent(g);
  for(const [x,y,s,k] of [[11,143,26,3],[303,144,25,3],[285,143,17,2],[207,141,16,0],[29,142,14,1]]) {
    farmOval(g,x+1,y+4,Math.round(s*.38),2,c.glassGrout);
    drawGlassPottedPlant(g,x,y,s,x*11,k);
  }
  for(const [x,y,w] of [[39,136,24],[244,143,23]]) {
    rect(g,x,y-7,w,9,c.glassWood);rect(g,x,y-7,w,2,c.glassCopper);
    sceneWoodGrain(g,[x,y-5,w,6],x*17,c.glassTraySoil,c.glassCopper);
    rect(g,x,y+1,w,1,c.glassDeep);rect(g,x+8,y-3,w-16,2,c.glassDeep);
  }
  drawGlassSeedDrawer(g);
  drawGlassRainBarrel(g);
  drawGlassTable(g,includeSeedling);
  drawGlassBench(g);
  drawGlassSeedBed(g);
}

function paintGlassLandscape(g,R) {
  const c=PAL;
  sceneRidge(g,glassFarRidge,120,c.glassHillFar);
  bambooPolygon(g,[[17,46],[32,37],[48,35],[60,29],[68,29],[79,34],[58,34],[53,42],[48,40],[40,49]],c.glassHillLight);
  bambooPolygon(g,[[68,29],[88,39],[101,42],[122,55],[136,63],[83,62],[92,51],[77,44]],c.glassHillShade);
  bambooPolygon(g,[[183,52],[205,38],[217,30],[224,31],[231,27],[239,31],[225,33],[216,41],[212,38],[205,47]],c.glassHillLight);
  bambooPolygon(g,[[231,27],[239,31],[255,46],[272,53],[289,57],[301,69],[247,70],[252,57],[241,48]],c.glassHillShade);
  sceneRidge(g,glassNearRidge,120,c.glassHillNear);
  for(let x=0;x<W;x+=3+(R()*9|0)) {
    const y=bambooProfile(glassNearRidge,x)+3+Math.round(R()*13);
    rect(g,x,y,2+(R()*7|0),1,c.glassPineFar);
  }
  for(let x=-2;x<W+10;x+=4+(R()*6|0)) {
    const y=101+Math.round(R()*6);
    sceneWoodlandFir(g,x,y,13+Math.round(R()*12),c.glassPineFar,c.glassHillNear,c.glassPineFar,x%5);
  }
  for(let x=-5;x<W+15;x+=8+(R()*12|0)) {
    const y=114+Math.round(R()*8),h=(x>112&&x<204?13:23)+Math.round(R()*16);
    sceneWoodlandFir(g,x,y,h,c.glassPine,c.glassPineLight,c.glassPineDeep,x%5);
  }
}

function paintGlassHouse(g,R,dry,only) {
  if(only==='table'){drawGlassTable(g,false);return;}
  if(only==='glassBench'){drawGlassBench(g,false);return;}
  if(only==='seedBed'){drawGlassSeedBed(g,false);return;}
  if(only&&only!=='mask')return;
  paintGlassLandscape(g,R);
  drawGlassFloor(g);
  drawGlassHouseInterior(g);
}

function drawGlassHouseRain(raw,t,amount,day,snowfall) {
  if(amount<.015 && snowfall<.035)return;
  if(!glassRainArt) {
    const drops=makeCanvas(W,H),mask=makeCanvas(W,H);
    drawGlassHouseInterior(mask.g,true);
    rect(mask.g,0,121,W,59,PAL.glassDeep);
    const clip=new Path2D();clip.rect(1,11,W-2,109);
    const R=seeded(842);
    glassRainArt={drops,mask,clip,streaks:Array.from({length:89},()=>[R()*W,R(),R(),R()])};
  }
  const {drops,mask,clip,streaks}=glassRainArt,g=drops.g;
  g.clearRect(0,0,W,H);
  if(snowfall>.035)drawSceneSnowfall(g,state.dn,t,snowfall*.8,clip);
  for(const [x,a,b,c] of streaks) {
    const phase=(a+t*(.53+b*.77))%1,y=Math.floor(phase*126)-6;
    const xx=Math.round((x-4*phase+W)%W);
    g.globalAlpha=amount*(.10+c*.21)*(.72+.28*day);
    townPixelLine(g,xx,y,xx-1,y+3+Math.round(b*5),c>.74?PAL.glassReflection:PAL.glassPale);
  }
  // Slow beads cling to glass in between the faster rain streaks.
  for(const [x,a,b,c] of streaks.slice(0,29)) {
    const phase=(a+t*(.086+b*.071))%1,y=Math.floor(phase*119)+5;
    const fade=smooth01(phase*9)*smooth01((1-phase)*8);
    g.globalAlpha=amount*fade*(.23+c*.22);
    rect(g,x,y-6,1,6,PAL.glassReflection);
    px(g,x,y,PAL.glassPale);px(g,x-1,y-1,PAL.glassSteel);
  }
  g.globalAlpha=1;g.globalCompositeOperation='destination-out';g.drawImage(mask.c,0,0);
  g.globalCompositeOperation='source-over';
  raw.drawImage(drops.c,0,0);
}

const GREENHOUSE={
  id:'greenhouse',name:'雨夜玻璃温室',seed:211,pageBg:'#3e6961',defaultClock:20.4,
  daynight:true,indoor:true,nightMax:.44,wetBg:true,groundY:121,castShadows:false,stream:false,
  skyGradient:{dry:['glassSky','glassHillLight','glassHillFar'],wet:['glassStorm','glassTwilight','glassHillFar'],y1:105},
  horizon:x=>bambooProfile(glassFarRidge,x),
  paintClouds(g,t,dn,cover){FARM.paintClouds(g,t,dn,cover);},
  nightC:{glassSky:'#3b587c',glassStorm:'#323c59',glassGlass:'#42676f',glassLeafDeep:'#214942',
    glassTwilight:'#46566e',glassHillFar:'#4b5d78',glassHillLight:'#65768d',glassHillShade:'#40516e',
    glassHillNear:'#3e5965',glassPineFar:'#3b5563',glassPineDeep:'#203a43',glassPine:'#2d4b52',glassPineLight:'#456569',
    glassLeaf:'#3e775d',glassLeafLight:'#629964',glassWoodTop:'#ae8059',glassGold:'#ffd995',glassHot:'#fff2c1',
    glassBrass:'#a88a65'},
  walkBehind:true,walk:{x0:7,y0:135,x1:312,y1:175},
  obstacles:[{x:122,y:142,w:13,h:8},{x:182,y:142,w:13,h:8},{x:86,y:135,w:23,h:6},
    {x:44,y:156,w:14,h:9},{x:70,y:156,w:14,h:9},{x:228,y:152,w:42,h:10},
    {x:5,y:140,w:15,h:4},{x:294,y:140,w:18,h:5}],
  casters:[{id:'table',y:151},{id:'glassBench',y:166},{id:'seedBed',y:163}],petOcclusion:{},
  pets:scenePetSpawns([99,159],[207,163],[52,169],[277,166],[126,172],[219,151],[35,169],[175,157],[287,174]),
  paint:paintGlassHouse,
  seats:glassBenchSeats,
  subs:{rain:['雨打玻璃','温室放晴']},
  hitShapes:{
    rainBarrel:(x,y)=>(x>=124&&x<=131&&y>=94&&y<114)||(x>=117&&x<=137&&y>=114&&y<=131),
    rain:(x,y)=>glassDoorPanes.some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h)&&
      !glassDoorHandles.some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h)&&!glassSeedlingAt(x,y),
    grow:(x,y)=>glassLampAt(x,y)!==-1,
  },
  hoverShapes:{
    rain:g=>{for(const pane of glassDoorPanes)rect(g,...pane,PAL.w);},
    vent:g=>drawGlassVent(g), drip:g=>drawGlassFern(g,245,99,16,303,1), mist:drawGlassIrrigation,
    grow(g,it){
      const lamp=glassGrowLamps[glassLampAt(state.px,state.py)];
      if(lamp)drawGlassGrowingLamp(g,...lamp,it.vis>.1);
    },
    rainBarrel:g=>drawGlassRainBarrel(g,false),
  },
  sources:[
    {id:'vent',name:'循环风机',x:277,y:66,r:139,base:.45,bed:['fan'],accents:[],hit:{x:263,y:53,w:28,h:26},color:'#8cb9a7',fade:1.1},
    {id:'drip',name:'叶尖滴水',x:245,y:95,r:120,base:.41,bed:[],accents:[{type:'glassLeafDrip',every:2.4}],hit:{x:231,y:82,w:31,h:25},color:'#87c3a3',petReact:false},
    {id:'mist',name:'喷雾阀',x:69,y:78,r:131,base:.4,bed:[],accents:[{type:'greenhouseMist',every:15,recordingOffset:.12}],hit:{x:15,y:73,w:87,h:11},color:'#c6e1ce',petReact:false},
    {id:'grow',name:'育苗灯',x:87,y:46,r:142,base:.17,bed:['hum'],accents:[],hit:{x:73,y:39,w:29,h:12},color:'#f1bc7d',ripple:false},
    {id:'rainBarrel',name:'雨链落水',x:127,y:122,r:115,base:.28,bed:[],accents:[{type:'glassChainDrop',every:3.4}],
      activeWhen:fx=>fx.rainI>.20,color:'#81b8a9',petReact:false,ripple:false},
    {id:'rain',name:'雨打玻璃',x:160,y:44,ambient:true,base:.63,bed:['glassRain'],accents:[],color:'#95b1d1',fade:.8},
  ],
  actions:[
    scenePlayMoment('water-seedling','给育苗盆浇水',(x,y)=>glassSeedlingAt(x,y)||(x>=146&&x<=175&&y>=113&&y<=135),
      g=>drawGlassSeedling(g)),
    scenePlayMoment('sow-seeds','在育苗箱播种',[227,138,270,158],g=>drawGlassSeedBed(g,false)),
    ...sceneBenchActions(glassBenchSeats,(g,seat)=>drawGlassStool(g,seat.x,false),'坐到园艺凳上'),
  ],
  lights:[...glassGrowLamps.map(([x,y])=>({x,y:y+57,r:92,rx:81,ry:97,item:'grow',a:.96,soft:true,halo:true,haloA:.28})),
    {x:157,y:127,r:77,rx:77,ry:58,item:'grow',a:.79,soft:true,halo:true,haloA:.14}],
  environment:{
    create(){return {fan:0,cloudCover:1,plantedAt:null};},
    update(dt,fx,items){const e=fx.environment;e.fan=(e.fan+dt*items.vent.vis*6)%TAU;
      e.cloudCover=lerp(e.cloudCover,items.rain.on?1:0,1-Math.exp(-dt*.9));},
    glow:drawGlassLampSpill,
  },
  overlay(g,layer,{t,fx,dn,byId,raw}) {
    if(layer!=='back')return false;
    drawGlassHouseRain(raw,t,fx.rainI,dn.day,fx.season.snowfall);
    if(byId.grow.vis>.1)drawGlassGrowingLights(g,true);
    drawGlassVent(g,fx.environment.fan);
    const job=fx.moment;
    const watering=job?.playing && job.def.id==='water-seedling'?job.age/job.def.duration:0;
    const pouring=watering>.42&&watering<.66;
    drawGlassSeedling(g,pouring?Math.round(Math.sin(t*11)):0);
    if(watering<.27||watering>.82)paintMomentSprite(g,'wateringCan',...glassWateringCanRest);
    const plantedAt=fx.environment.plantedAt;
    if(plantedAt!==null)for(const [i,x] of glassPlantSlots.entries()) {
      const y=glassSeedBed[1]-3,age=t-plantedAt-i*.37;
      const stem=Math.floor(smooth01(age/5)*5);
      if(stem===0)continue;
      rect(g,x,y-stem,1,stem,PAL.glassLeafLight);
      if(stem>=2)px(g,x-1,y-stem+1,PAL.glassLeaf);
      if(stem>=4)rect(g,x+1,y-stem,2,1,PAL.glassLeafSun);
    }
    const drip=byId.drip.vis;
    if(drip>.06)for(const [i,[x,y]] of [[243,95],[236,90],[62,83],[264,114]].entries()) {
      const v=(t*(.41+i*.032)+i*.27)%1;
      if(v>.35 && v<.8)px(g,x,y+Math.round(14*((v-.35)/.45)**2),i%2?PAL.glassPale:PAL.glassReflection);
      if(v>.8)rect(g,x-1,y+14,3,1,PAL.glassBasin);
    }
    const mist=byId.mist;
    if(mist.on&&mist.vis>.14&&mist.bT>0) {
      const strength=mist.vis*smooth01(mist.bT/.55);
      for(const [i,x] of [54,79].entries())for(let j=0;j<32;j++) {
        const spread=((t*.75+j*.17+i*.35)%1);
        const y=84+spread*21,dx=Math.sin(j*8.13)*spread*12;
        if((j%11)*.08<strength)px(g,x+dx,y,j%2?PAL.glassPale:PAL.glassReflection);
      }
    }
    const barrel=byId.rainBarrel;
    if(barrel.vis>.12&&fx.rainI>.20) {
      const [x,y]=glassRainBarrel,fall=(t*.68)%1,impact=1-barrel.aT/.65;
      if(fall<.82)px(g,x+1,97+Math.round(fall*fall*27),PAL.glassReflection);
      const ripple=barrel.aT>0?impact:Math.max(0,(fall-.82)/.18);
      if(ripple>0&&ripple<.88) {
        const width=2+Math.floor(ripple*11);
        rect(g,x-(width>>1),y-10,width,1,ripple<.42?PAL.glassReflection:PAL.glassCeramic);
        if(ripple<.4)px(g,x+2,y-12,PAL.glassPale);
      }
    }
    return true;
  },
};
