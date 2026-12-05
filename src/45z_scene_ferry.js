'use strict';

const ferryDistantShore=[[0,77],[15,77],[29,70],[39,67],[54,71],[68,66],[84,63],[96,66],[108,68],[127,77],[152,79],[167,80],
  [180,78],[203,72],[219,65],[233,61],[247,61],[265,69],[282,63],[294,65],[304,70],[320,69]];
const ferryStoneEdge=[[0,122],[30,122],[59,128],[83,131],[119,133],[143,134],[166,136],[187,139],
  [206,141],[226,140],[251,135],[279,136],[320,132]];
const ferryLamps=[[146,130],[249,135]];
const ferryWharf={x:186,y:132,w:43};
const ferryFlag=[113,109], ferryPost=[231,140];
const ferryBellBuoy=[167,121];
const ferryFrontSeats=sceneBenchSeats('ferryFrontBench',[110,135],159,172);
const ferryPaperStation=[275,159];
const ferryPaperLaunch=[178,132];
const ferryBinoculars=[35,151];
const ferryShoreY=x=>Math.round(bambooProfile(ferryStoneEdge,x));
function ferryWaterlineY(x) {
  const {x:left,y,w}=ferryWharf;
  for(let i=0;i<5;i++){
    const stepLeft=left-i*4,stepRight=stepLeft+w+i*7;
    if(x>=stepLeft&&x<stepRight)return Math.min(y+i*4,ferryShoreY(x)-2);
  }
  return ferryShoreY(x)-2;
}

function drawFerryFlag(g) {
  const [x,y]=ferryFlag,c=PAL;
  rect(g,x,y,2,26,c.ferryTimber);
  rect(g,x-6,y,13,7,c.ferryWood);
  rect(g,x-5,y+1,11,1,c.ferryCream);
}

function buildFerryHarborMask() {
  const foreground=makeCanvas(W,H);
  for(const caster of NIGHTFERRY.casters)foreground.g.drawImage(casterHoverShape(caster),0,0);
  drawFerryFlag(foreground.g);
  const image=foreground.g.getImageData(0,0,W,H),pixels=image.data;
  const boats=new Path2D(),water=new Path2D();
  for(let x=0;x<W;x++) {
    const shore=ferryWaterlineY(x);
    let start=0;
    for(let y=0;y<=H;y++) {
      const i=(y*W+x)*4+3;
      if(y<H&&y>=shore)pixels[i]=255;
      if(y<H&&!pixels[i])continue;
      if(y>start)boats.rect(x,start,1,y-start);
      const top=Math.max(start,87);
      if(y>top)water.rect(x,top,1,y-top);
      start=y+1;
    }
  }
  foreground.g.putImageData(image,0,0);
  return {boats,water,foreground:{image:foreground.c},visible:(x,y)=>x>=0&&x<W&&y>=0&&y<H&&!pixels[(y*W+x)*4+3]};
}

function drawFerryShelter(g) {
  const c=PAL;
  const feet=[20,99];
  farmOval(g,61,140,53,5,c.ferryPierJoin);
  bambooPolygon(g,[[23,135],[97,135],[106,141],[15,141]],c.ferryPierStone);
  rect(g,15,141,92,2,c.ferryPierJoin);rect(g,16,141,90,1,c.ferryStoneShade);
  rect(g,25,101,70,28,c.ferryTimber);
  for(const [x,w] of [[27,13],[42,16],[60,16],[78,15]]) {
    rect(g,x,106,w,14,c.ferryRoofJoint);
    rect(g,x+1,107,w-2,12,c.ferryDoor);
    rect(g,x+1,107,w-2,6,c.ferryRoof);
    townPixelLine(g,x+2,111,x+5,108,c.ferryBlueRail);
    townPixelLine(g,x+4,112,x+8,108,c.ferryBlueRail);
    rect(g,x+(w>>1),106,1,14,c.ferryTimber);rect(g,x+1,113,w-2,1,c.ferryTimber);
    rect(g,x,120,w,6,c.ferryWood);rect(g,x+1,120,w-2,1,c.ferryTrim);
  }
  sceneWoodGrain(g,[26,121,68,7],909,c.ferryTimber,c.ferryTrim);
  rect(g,25,126,71,2,c.ferryTrim);
  for(const x of [43,72]) {
    rect(g,x,127,4,9,c.ferryTimber);rect(g,x+1,130,1,7,c.ferryTrim);
  }
  bambooPolygon(g,[[35,128],[80,128],[84,124],[39,124]],c.ferryTrim);
  rect(g,35,128,45,2,c.ferryWood);rect(g,38,123,45,1,c.ferryCream);
  rect(g,40,125,39,1,c.ferryWood);rect(g,44,127,34,1,c.ferryTimber);
  for(const x of feet) {
    rect(g,x,97,5,41,c.ferryTimber);rect(g,x+1,98,2,40,c.ferryWood);rect(g,x+1,132,2,6,c.ferryTrim);
    rect(g,x-2,137,9,3,c.ferryStoneShade);rect(g,x-2,137,9,1,c.ferryStone);
  }
  const leftSlope=[[77,40],[82,36],[89,28],[95,20],[99,10]];
  const rightSlope=[[77,83],[83,91],[89,97],[94,103],[99,113]];
  for(let y=77;y<=99;y++){
    const left=Math.round(bambooProfile(leftSlope,y)),right=Math.round(bambooProfile(rightSlope,y));
    rect(g,left,y,right-left+1,1,y%4===2?c.ferryRoofLit:c.ferryRoof);
    for(let i=1;i<10;i++){
      const x=lerp(left,right,i/10);
      px(g,x,y,c.ferryRoofJoint);
      if(y%4!==1&&i<6)px(g,x+1,y,c.ferryBlueRail);
    }
  }
  rect(g,39,77,46,2,c.ferryRoofJoint);rect(g,42,76,42,1,c.ferryRoofLit);
  rect(g,10,99,104,3,c.ferryTimber);rect(g,11,99,102,1,c.ferryTrim);
  rect(g,17,102,90,1,c.ferryWood);
  for(let x=24;x<107;x+=9)rect(g,x,101,2,2,c.ferryTrim);
  rect(g,43,103,35,8,c.ferryTimber);rect(g,44,104,33,1,c.ferryTrim);
  for(const [x,w] of [[47,4],[54,6],[63,4],[70,4]]) {
    rect(g,x,106,w,1,c.ferryCream);px(g,x+1,107,c.ferryLamp);
  }
  for(const [x,y] of [[34,101],[89,101]])sceneLantern(g,x,y+5,.72,c.ferryTimber,c.ferryLamp,c.ferryLight);
}

function drawFerryMooring(g,x=ferryPost[0],y=ferryPost[1]) {
  const c=PAL;
  farmOval(g,x+2,y+1,8,3,c.ferryStoneShade);
  rect(g,x-3,y-11,6,12,c.ferryTimber);rect(g,x-4,y-12,8,2,c.ferryCream);
  rect(g,x-2,y-10,1,10,c.ferryTrim);
  for(let i=0;i<3;i++)rect(g,x-4+i%2,y-5-i*2,8,1,c.ferryTrim);
}

function drawFerryLamp(g,x,y,lit=false) {
  const c=PAL;
  farmOval(g,x+2,y+1,7,2,c.ferryStoneShade);
  rect(g,x-2,y-34,3,34,c.ferryTimber);rect(g,x-1,y-29,1,24,c.ferryTrim);
  rect(g,x-3,y-3,5,4,c.ferryStoneShade);
  const cy=y-35;
  rect(g,x-1,cy-6,1,5,c.ferryTimber);rect(g,x-4,cy-3,7,2,c.ferryTimber);
  sceneLantern(g,x,cy,.86,c.ferryTimber,lit?c.ferryLamp:c.ferryDoor,lit?c.ferryLight:c.ferryTrim);
}

const ferryBellBuoyY=t=>ferryBellBuoy[1]+Math.round(Math.sin(t*1.45)*1.25);
function drawFerryBellBuoy(g,t,ring=0) {
  const [x]=ferryBellBuoy,y=ferryBellBuoyY(t),c=PAL;
  const tip=x+Math.round(Math.sin(t*1.45+.8));
  bambooPolygon(g,[[x-8,y-1],[x-5,y-4],[x+5,y-4],[x+8,y-1],[x+5,y+2],[x-5,y+2]],c.ferryBuoy);
  rect(g,x-5,y-4,10,1,c.ferryBuoyTop);rect(g,x-5,y+1,10,1,c.ferryRoofJoint);
  townPixelLine(g,x-5,y-3,tip-2,y-14,c.ferryRoofJoint);
  townPixelLine(g,x+5,y-3,tip+2,y-14,c.ferryCream);
  rect(g,tip-3,y-15,7,2,c.ferryBuoy);rect(g,tip-2,y-15,5,1,c.ferryBuoyTop);
  px(g,tip,y-12,c.ferryTrim);
  const swing=Math.round(Math.sin(t*13)*ring*1.5);
  rect(g,tip-1+swing,y-11,3,3,c.ferryBuoyTop);
  rect(g,tip-2+swing,y-8,5,1,c.ferryBuoy);
  px(g,tip+swing,y-7,c.ferryBuoyTop);
  rect(g,x-4,y-1,8,1,c.ferryCream);
}

function drawFerrySafetyRack(g) {
  const c=PAL,y=140;
  farmOval(g,294,y,24,2,c.ferryPierJoin);
  for(const x of [280,310]) {
    rect(g,x,y-24,3,24,c.ferryTimber);rect(g,x+1,y-23,1,23,c.ferryTrim);
    rect(g,x-1,y-25,5,2,c.ferryBoatTrim);
  }
  rect(g,280,y-22,33,2,c.ferryTimber);rect(g,281,y-22,31,1,c.ferryTrim);
  rect(g,301,y-21,2,5,c.ferryBoatTrim);
  const x=302,cy=y-12;
  farmOval(g,x,cy,7,6,c.ferryBuoy);
  farmOval(g,x,cy,4,3,c.ferryRoofJoint);
  rect(g,x-2,cy-5,4,2,c.ferryCream);rect(g,x-2,cy+4,4,1,c.ferryCream);
  rect(g,x-7,cy-1,3,2,c.ferryCream);rect(g,x+5,cy-1,3,2,c.ferryCream);
  for(let i=0;i<3;i++) {
    townPixelLine(g,283+i,y-19,282+i*2,y-11,c.ferryCanvas);
    townPixelLine(g,282+i*2,y-11,287+i,y-7,c.ferryTrim);
    townPixelLine(g,287+i,y-7,287+i,y-16,c.ferryCanvas);
  }
}

function drawFerryFrontBench(g,contact=true) {
  const c=PAL;
  if(contact)farmOval(g,123,169,28,3,c.ferryPierJoin);
  rect(g,101,164,43,2,c.ferryRoofJoint);
  for(const {x} of ferryFrontSeats) {
    const profile=[[x-10,151],[x-9,147],[x-5,144],[x+5,144],[x+9,147],[x+10,151],[x+8,157],[x-8,157]];
    bambooPolygon(g,profile,c.ferryRoofJoint);
    bambooPolygon(g,[[x-8,151],[x-6,147],[x-3,146],[x+4,146],[x+8,149],[x+7,154],[x-7,154]],c.ferryBlueRail);
    townPixelLine(g,x-6,147,x-3,145,c.ferryBoatTrim);
    rect(g,x-3,145,8,1,c.ferryBoatTrim);
    for(const dx of [-4,0,4])rect(g,x+dx,149,1,4,c.ferryDoor);
    rect(g,x-8,155,16,1,c.ferryRoofLit);
    bambooPolygon(g,[[x-11,161],[x-8,156],[x+8,156],[x+12,161]],c.ferryBlueRail);
    rect(g,x-10,161,22,2,c.ferryRoofJoint);
    rect(g,x-9,160,19,1,c.ferryBoatTrim);
    for(const dx of [-8,8]){
      townPixelLine(g,x+dx,162,x+dx*1.25,168,c.ferryRoofJoint);
      px(g,x+dx,163,c.ferryBoatTrim);
      rect(g,x+dx*1.25-1,168,4,1,c.ferryPierJoin);
    }
  }
  for(const x of [98,122,147]){
    townPixelLine(g,x-2,156,x+2,154,c.ferryBoatTrim);
    rect(g,x,156,2,5,c.ferryRoofJoint);
  }
}

function drawFerryBinoculars(g,x,y,glint=false) {
  const c=PAL;
  x=Math.round(x);y=Math.round(y);
  rect(g,x-1,y-1,3,1,c.ferryTrim);
  for(const dx of [-4,2]) {
    rect(g,x+dx,y-2,3,4,c.ferryRoofJoint);
    rect(g,x+dx,y-2,3,1,c.ferryBlueRail);
    px(g,x+dx+1,y,glint?c.ferryLight:c.ferryBoatTrim);
  }
}

function drawFerryLuggage(g,contact=true) {
  const [x,y]=ferryBinoculars,c=PAL;
  if(contact)farmOval(g,x-4,y+11,21,3,c.ferryPierJoin);
  bambooPolygon(g,[[x-16,y+1],[x+9,y+1],[x+14,y-3],[x-11,y-3]],c.ferryTrim);
  rect(g,x-16,y+1,25,10,c.ferryWood);rect(g,x-15,y+1,23,1,c.ferryCanvas);
  rect(g,x-15,y+8,24,2,c.ferryTimber);
  for(const dx of [-11,4]){
    rect(g,x+dx,y+1,2,9,c.ferryTimber);px(g,x+dx+1,y+4,c.ferryBoatTrim);
  }
  rect(g,x-19,y+5,8,5,c.ferryBoatTrim);rect(g,x-19,y+5,8,1,c.ferryCream);
  rect(g,x-17,y+4,4,1,c.ferryRoofJoint);
}

function drawFerryPaperBoat(g,x,y,tip=0) {
  const c=PAL;
  bambooPolygon(g,[[x-7,y-1],[x-3,y-4],[x,y-3+tip],[x+3,y-6+tip],[x+7,y-1],[x+4,y+1],[x-4,y+1]],c.ferryCream);
  townPixelLine(g,x-7,y-1,x,y-3+tip,c.ferryBoatTrim);
  townPixelLine(g,x,y-2+tip,x+6,y-1,c.ferryCanvas);
  rect(g,x-4,y+1,9,1,c.ferryTrim);
  if(tip>=0)px(g,x+3,y-5+tip,c.ferryLight);
}

function drawFerryPaperStation(g,contact=true) {
  const [x,y]=ferryPaperStation,c=PAL;
  if(contact)farmOval(g,x+2,y+7,22,3,c.ferryPierJoin);
  bambooPolygon(g,[[x-18,y],[x+14,y],[x+19,y-6],[x-13,y-6]],c.ferryTrim);
  rect(g,x-18,y,32,7,c.ferryWood);
  rect(g,x-17,y,30,1,c.ferryCanvas);
  for(const xx of [x-18,x+11])rect(g,xx,y+1,3,8,c.ferryTimber);
  townPixelLine(g,x+14,y,x+19,y-6,c.ferryTimber);
  rect(g,x+4,y-4,11,3,c.ferryCream);rect(g,x+5,y-5,9,1,c.ferrySalt);
  rect(g,x-10,y+2,14,3,c.ferryTimber);rect(g,x-6,y+2,6,1,c.ferryBoatTrim);
}

function drawFerryPaperDrift(g,age) {
  if(age<0||age>19)return;
  const [launchX,launchY]=ferryPaperLaunch;
  const x=launchX-age*4.1,y=launchY-age*.9+Math.sin(age*3.4)*.6;
  g.save();
  g.beginPath();
  g.rect(113,87,W-113,55);
  g.clip();
  drawFerryPaperBoat(g,x,y,Math.round(Math.sin(age*2.1)));
  rect(g,x+6,y+2,3+age*.36,1,PAL.ferryFoam);
  if(age>.32)rect(g,x+13+Math.sin(age*2),y+2,3,1,PAL.ferryLap);
  g.restore();
}

function paintFerryBoat(g,x,y) {
  const c=PAL;
  bambooPolygon(g,[[x-34,y-7],[x+35,y-7],[x+31,y-1],[x+25,y+2],[x+8,y+4],[x-23,y+3],[x-29,y]],c.ferryHull);
  bambooPolygon(g,[[x-33,y-6],[x+34,y-6],[x+28,y-3],[x-29,y-2]],c.ferryStripe);
  townPixelLine(g,x-33,y-7,x+35,y-7,c.ferryCream);
  townPixelLine(g,x-31,y-8,x+34,y-8,c.ferryBoatTrim);
  rect(g,x-26,y+1,51,1,c.ferryRoofJoint);rect(g,x-20,y+3,39,1,c.ferrySlip);
  rect(g,x-23,y-21,47,13,c.ferryTimber);
  rect(g,x-20,y-21,43,11,c.ferryCream);
  bambooPolygon(g,[[x+18,y-21],[x+24,y-21],[x+27,y-16],[x+27,y-8],[x+19,y-8]],c.ferryBoatTrim);
  rect(g,x-19,y-12,41,3,c.ferryBlueRail);
  bambooPolygon(g,[[x-23,y-24],[x+20,y-24],[x+27,y-22],[x+26,y-20],[x-25,y-20]],c.ferryRoof);
  rect(g,x-22,y-24,42,1,c.ferryRoofLit);rect(g,x-25,y-21,51,1,c.ferryRoofJoint);
  rect(g,x+6,y-31,5,7,c.ferryWood);rect(g,x+7,y-29,1,5,c.ferryTrim);
  rect(g,x+5,y-32,7,2,c.ferryTimber);
  rect(g,x-11,y-31,1,7,c.ferryBoatTrim);rect(g,x-15,y-30,4,2,c.ferryStripe);
  for(const xx of [x-18,x-9,x,x+9,x+18]) {
    rect(g,xx,y-19,7,7,c.ferryRoofJoint);
    rect(g,xx+1,y-18,5,5,c.ferryLamp);rect(g,xx+1,y-18,3,1,c.ferryLight);
    if(xx===x-9||xx===x+9)rect(g,xx+4,y-16,1,3,c.ferryTrim);
  }
  for(const [left,right] of [[x-33,x-24],[x+27,x+34]]) {
    for(let xx=left;xx<=right;xx+=4)rect(g,xx,y-12,1,5,c.ferryTimber);
    rect(g,left,y-12,right-left+1,1,c.ferryBoatTrim);
  }
  rect(g,x-13,y-9,4,2,c.ferryStripe);rect(g,x-12,y-9,2,1,c.ferryLight);
  px(g,x+33,y-8,c.ferryLight);px(g,x-29,y-8,c.ferryStripe);
}

const ferryBoatSprite=makeCanvas(71,38);
paintFerryBoat(ferryBoatSprite.g,35,33);
const ferryBoatScale=y=>lerp(.66,1,smooth01((y-93)/32));

function drawFerryBoat(g,x,y,sway=0) {
  const scale=ferryBoatScale(y),sprite=ferryBoatSprite.c;
  g.drawImage(sprite,Math.round(x-35*scale),Math.round(y+sway-33*scale),
    Math.round(sprite.width*scale),Math.round(sprite.height*scale));
}

function drawFerryFarBank(g,R) {
  const c=PAL;
  sceneRidge(g,ferryDistantShore,87,c.ferryFar);
  for(let x=0;x<W;x++) {
    const ridge=bambooProfile(ferryDistantShore,x);
    const y=Math.min(85,Math.round(ridge+6+Math.sin(x*.062)*3+Math.sin(x*.25)*1.4));
    rect(g,x,y,1,87-y,c.ferryHill);
    const fringe=81+Math.round(Math.sin(x*.044)*2+Math.sin(x*.081)*2);
    if(fringe>y)rect(g,x,fringe,1,87-fringe,c.ferrySlip);
  }
  for(const [left,right] of [[13,66],[114,157],[168,206],[242,317]]) {
    for(let x=left;x<right;x+=5+Math.floor(R()*5)) {
      const w=4+Math.floor(R()*4),base=85-(R()*2|0),h=2+(R()*3|0);
      rect(g,x,base-h,w,h,c.ferryVillage);
      bambooPolygon(g,[[x-1,base-h],[x+((w-1)>>1),base-h-2],[x+w,base-h]],c.ferryRoof);
      if(R()>.42)px(g,x+1+(w>>1),base-2,c.ferryLamp);
    }
  }
  for(const x of [18,68,133,207,273])rect(g,x,87,2,1,c.ferryPink);
}

function drawFerryPier(g,R) {
  const c=PAL;
  for(let x=0;x<W;x++) {
    const y=ferryShoreY(x),u=x%17;
    rect(g,x,y-1,1,H-y+1,c.ferryBank);
    rect(g,x,y-2,1,2,c.ferrySlip);
    rect(g,x,y,1,4,u===0?c.ferryPierJoin:c.ferryWetStone);
    rect(g,x,y+4,1,3,u<2?c.ferryPierJoin:c.ferryPierStone);
    if(u>2&&u<15)px(g,x,y+4,c.ferrySalt);
    px(g,x,y+7,c.ferryPierJoin);
  }
  // The slabs grow wider and deeper toward the foreground.
  let near=142;
  for(const [far,spacing,shift] of [[149,21,0],[157,26,10],[168,35,0],[180,43,19]]) {
    for(let x=-spacing+shift;x<W;x+=spacing) {
      const lean=Math.round((x-160)*(far-near)*.009);
      const topInset=(x<160?-1:1);
      bambooPolygon(g,[[x+topInset,near+1],[x+spacing-2,near+1],[x+spacing+lean-3,far-1],[x+lean,far-1]],
        R()<.57?c.ferryPierStone:c.ferryWetStone);
      if(R()>.32)rect(g,x+3,near+1,spacing*.48,1,c.ferrySalt);
      if(R()>.40)rect(g,x+3+lean,far-1,spacing*.55,1,c.ferryStoneShade);
    }
    near=far;
  }
  const {x,y,w}=ferryWharf;
  for(let i=0;i<5;i++) {
    const row=y+i*4,l=x-i*4,n=w+i*7;
    rect(g,l,row,n,3,i%2?c.ferryPierStone:c.ferryStone);
    rect(g,l,row,n-1,1,c.ferryStoneLit);rect(g,l,row+3,n,1,c.ferryPierJoin);
    for(let j=10+(i%2)*5;j<n-3;j+=13)rect(g,l+j,row+1,1,2,c.ferryStoneShade);
  }
  sceneMeterSpecks(g,[150,179],665,125,[c.ferryStoneShade,c.ferryStone,c.ferrySalt]);
  for(const [x,y,w] of [[21,155,19],[57,173,25],[110,164,21],[160,173,24],[250,157,16],[294,166,23]]) {
    farmOval(g,x,y,w*.52,2.4,c.ferrySlip);
    rect(g,x-w*.28,y-1,w*.52,1,c.ferryRoof);rect(g,x-w*.46,y,w*.22,1,c.ferrySalt);
  }
}

function paintFerryLanding(g,R,_dry,only) {
  const c=PAL;
  if(only==='shelter'){drawFerryShelter(g);return;}
  if(only==='mooring'){drawFerryMooring(g);return;}
  if(only==='safetyRack'){drawFerrySafetyRack(g);return;}
  if(only==='ferryFrontBench'){drawFerryFrontBench(g,false);return;}
  if(only==='paperStation'){drawFerryPaperStation(g,false);return;}
  if(only==='ferryLuggage'){drawFerryLuggage(g,false);return;}
  if(only==='lamp0'||only==='lamp1'){drawFerryLamp(g,...ferryLamps[Number(only.at(-1))]);return;}
  if(only&&only!=='mask')return;
  rect(g,0,87,W,93,c.ferryDeep);
  drawFerryFarBank(g,R);
  for(let i=0;i<143;i++) {
    const x=Math.round(R()*W),y=89+Math.round(R()*54);
    if(y>=ferryShoreY(x)-3)continue;
    rect(g,x,y,1+Math.round((y-85)*R()*.55),1,i%5?c.ferryWater:c.ferryLap);
  }
  drawFerryPier(g,R);
  drawFerryShelter(g);
  ferryLamps.forEach(([xx,yy])=>drawFerryLamp(g,xx,yy));
  drawFerryMooring(g);
  drawFerryFlag(g);
  drawFerrySafetyRack(g);
  for(const [xx,yy,w,h] of [[270,141,13,8],[282,143,11,6],[298,138,16,11]]) {
    farmOval(g,xx+4,yy+h,10,2,c.ferryPierJoin);
    bambooPolygon(g,[[xx-2,yy],[xx+w-2,yy],[xx+w+1,yy-3],[xx+2,yy-3]],c.ferryTrim);
    rect(g,xx-2,yy,w,h,c.ferryWood);rect(g,xx+w-2,yy-1,3,h,c.ferryTimber);
    rect(g,xx-2,yy,w,1,c.ferryCanvas);rect(g,xx-2,yy+h-1,w,1,c.ferryTimber);
    townPixelLine(g,xx,yy+1,xx+w-4,yy+h-2,c.ferryTrim);
    rect(g,xx-1,yy+3,w-2,1,c.ferryTimber);
  }
  drawFerryFrontBench(g);
  drawFerryPaperStation(g);
  drawFerryLuggage(g);
}

const ferryMistVeils=Array.from({length:11},(_,i)=>[i*53,71+i*4.7,22+i%4*11,.54+i%3*.25]);

function drawFerryMist(g,t,fog,shade,harbor) {
  if(fog<.02)return;
  g.save();
  g.clip(harbor.boats);
  g.beginPath();g.rect(0,62,W,64);g.clip();
  for(const [x,y,w,speed] of ferryMistVeils) {
    const xx=((x+t*speed+75)%(W+150))-75;
    const yy=y+Math.round(Math.sin((x+t)*.037)*2);
    const a=fog*(.045+(1-(y-71)/58)*.15)*(.70+.3*shade);
    g.globalAlpha=a*.44;
    farmOval(g,xx-12,yy+1,w,3,PAL.ferryMist);
    farmOval(g,xx+17,yy+2,w*.87,3,PAL.ferryMist);
    g.globalAlpha=a*.7;
    farmOval(g,xx,yy,w*.67,2.4,PAL.ferryMist);
  }
  g.restore();
}

function ferryTripPose(travel) {
  const u=travel%43;
  if(u<12)return {x:lerp(347,217,smooth01(u/12)),y:lerp(99,125,smooth01(u/12)),velocity:Math.sin(u/12*Math.PI)};
  if(u<24)return {x:217,y:125,velocity:0};
  const leave=smooth01((u-24)/18);
  return {x:lerp(217,-53,leave),y:lerp(125,93,leave),velocity:Math.sin(leave*Math.PI)};
}

function playFerryCue(item,type) {
  if(!item.on||!item.src||!AE.ctx)return;
  ACCENTS[type](type==='ferryCall'?AE.bus:item.src.gain,AE.ctx.currentTime+.028);
}

const NIGHTFERRY={
  id:'nightferry',name:'凌晨夜渡码头',seed:327,pageBg:'#526981',defaultClock:4.95,
  daynight:true,groundY:132,walkBehind:true,nightMax:.58,stream:false,
  skyGradient:{dry:['ferrySky','ferryDusk','ferryHaze'],wet:['ferrySky','ferryDusk','ferryHaze'],y1:93},
  horizon:x=>bambooProfile(ferryDistantShore,x),paintClouds:FARM.paintClouds,
  nightC:{ferrySky:'#273b62',ferryDusk:'#746988',ferryHaze:'#9c8898',ferryFar:'#4a617e',
    ferryDeep:'#294760',ferryWater:'#3e5e78',ferryLap:'#577a94',ferryLamp:'#ffcb86',ferryLight:'#ffedb0',
    ferryPierStone:'#43576d',ferryWetStone:'#374a63',ferryBank:'#354760',ferrySalt:'#50647a',
    ferryRoof:'#334d68',ferryRoofLit:'#45637e',ferryBoatTrim:'#6f8191',ferryBlueRail:'#476677',
    ferryBuoy:'#965955',ferryBuoyTop:'#be9b79'},
  walk:{x0:7,y0:143,x1:312,y1:174},
  obstacles:[{x:224,y:134,w:12,h:11},{x:244,y:130,w:9,h:9},{x:265,y:141,w:14,h:9},{x:296,y:141,w:13,h:9},
    {x:95,y:158,w:56,h:8},{x:257,y:159,w:30,h:7},{x:16,y:153,w:29,h:8}],
  casters:[{id:'shelter',y:139},{id:'mooring',y:141},{id:'lamp0',y:131},{id:'lamp1',y:136},
    {id:'safetyRack',y:140},{id:'ferryFrontBench',y:167},{id:'paperStation',y:166},{id:'ferryLuggage',y:161}],petOcclusion:{},
  pets:scenePetSpawns([64,147],[185,158],[31,161],[225,171],[78,162],[291,170],[86,173],[157,167],[274,172]),
  seats:[...[54,71].map((x,i)=>({x,y:126,approach:{x,y:146},hit:[x-7,119,x+7,133],facing:i?-1:1,caster:'shelter'})),...ferryFrontSeats],
  paint:paintFerryLanding,
  movingSources:['ferry'],
  subs:{ferry:['雾中渡船','只剩岸边水声']},
  hitShapes:{
    bellBuoy(x,y){
      const dy=y-ferryBellBuoyY(time),dx=Math.abs(x-ferryBellBuoy[0]);
      return (dx<=9&&dy>=-5&&dy<=3)||(dx<=5&&dy>=-15&&dy<-5);
    },
    water:(x,y)=>y>=87&&fx.environment.harbor.visible(x,y),
    ferry(x,y){
      if(!fx.environment.harbor.visible(x,y))return false;
      const p=ferryTripPose(fx.environment.travel);
      const scale=ferryBoatScale(p.y),dx=(x-p.x)/scale,dy=(y-p.y-Math.sin(time*1.3)*1.05)/scale;
      return (dx>=-34&&dx<=35&&dy>=-12&&dy<=4)||
        (dx>=-25&&dx<=27&&dy>=-24&&dy<-12)||
        (dx>=-15&&dx<=12&&dy>=-32&&dy<-24);
    },
    fog:(x,y)=>y>=21&&y<=73,
  },
  hoverShapes:{
    bellBuoy:(g,it,fx,t)=>drawFerryBellBuoy(g,t,Math.max(0,it.aT)*it.vis),
    water:g=>{g.fillStyle=PAL.w;g.fill(fx.environment.harbor.water);},
    ferry(g,it,fx,t){
      const p=ferryTripPose(fx.environment.travel);
      g.save();g.clip(fx.environment.harbor.boats);
      drawFerryBoat(g,p.x,p.y,Math.sin(t*1.3)*1.05);
      g.restore();
    },
    fog:g=>{for(const [x,y,w] of [[60,68,47],[157,73,49],[256,68,42]])farmOval(g,x,y,w,4,PAL.w);},
    rope:g=>drawFerryMooring(g),lamp:g=>drawFerryLamp(g,...ferryLamps[0],true),
  },
  hoverOcclusion:{ferry:()=>[fx.environment.harbor.foreground],water:()=>[fx.environment.harbor.foreground]},
  actions:[
    scenePlayMoment('signal-night-ferry','提灯迎接渡船',[107,106,120,135],g=>{
      rect(g,113,109,2,26,PAL.w);rect(g,107,109,13,7,PAL.w);
    }),
    scenePlayMoment('launch-paper-boat','放一只纸船',[257,149,290,164],g=>drawFerryPaperStation(g,false)),
    scenePlayMoment('watch-ferry-binoculars','用望远镜看渡船',[19,146,44,160],g=>{
      drawFerryLuggage(g,false);drawFerryBinoculars(g,...ferryBinoculars);
    }),
    ...sceneBenchActions(ferryFrontSeats,g=>drawFerryFrontBench(g,false),'坐到候船椅上'),
  ],
  sources:[
    {id:'rope',name:'缆绳与浮桥',x:231,y:136,r:127,base:.44,bed:[],accents:[{type:'dockRope',every:8.6}],hit:{x:225,y:123,w:13,h:20},color:'#c7ad98',ripple:false},
    {id:'lamp',name:'码头雾灯',x:146,y:99,r:125,base:.15,bed:['hum'],accents:[],hit:{x:138,y:88,w:14,h:19},color:'#f1bd82',ripple:false},
    {id:'bellBuoy',name:'浮标低铃',x:167,y:121,r:184,base:.3,bed:[],accents:[{type:'ferryBuoyBell',every:11.2}],
      color:'#cba282',petReact:false,ripple:false,playOnEnable:true},
    {id:'ferry',name:'往返渡船',x:218,y:109,r:174,base:.37,bed:['motor'],accents:[],color:'#9eb6c9',fade:1.8,ripple:false,petReact:false,
      activeWhen:fx=>{const p=ferryTripPose(fx.environment.travel);return p.x>-20&&p.x<W+20&&p.velocity>.06;}},
    {id:'water',name:'水拍石阶',x:167,y:131,ambient:true,base:.65,bed:['dockWater'],accents:[],color:'#93b5c5',fade:1.4},
    {id:'fog',name:'雾里的微风',x:160,y:50,ambient:true,base:.27,bed:['air'],accents:[],color:'#a7b9cc',fade:2.7},
  ],
  lights:[...ferryLamps.map(([x,y])=>({x,y:y-27,r:69,rx:60,ry:73,item:'lamp',a:.92,halo:true,haloA:.24,soft:true})),
    {x:55,y:121,r:69,rx:66,ry:52,dark:true,halo:true,haloA:.22,soft:true}],
  environment:{
    create:()=>({travel:7.5,fog:.82,boatGain:1,paperBoatAt:null,harbor:buildFerryHarborMask()}),
    update(dt,fx,byId){
      const e=fx.environment, it=byId.ferry,before=e.travel%43;
      e.travel+=dt*it.vis;
      e.boatGain=lerp(e.boatGain,it.vis,Math.min(1,dt*3));
      e.fog=lerp(e.fog,byId.fog.vis,Math.min(1,dt*.44));
      const pose=ferryTripPose(e.travel);
      it.def.x=pose.x;it.def.y=pose.y-8;
      const after=e.travel%43;
      if(before<11.8&&after>=11.8){playFerryCue(it,'ferryCall');playFerryCue(byId.rope,'dockRope');}
      if(before<24&&after>=24)playFerryCue(byId.rope,'dockRope');
    },
    front(g,fx,byId,t,dn){drawFerryMist(g,t,fx.environment.fog,dn.dark,fx.environment.harbor);},
  },
  overlay(g,layer,{t,dn,byId,fx}) {
    if(layer!=='back')return false;
    const e=fx.environment, p=ferryTripPose(e.travel),bob=Math.sin(t*1.3)*1.05;
    const scale=ferryBoatScale(p.y);
    if(!fx.moment?.playing||fx.moment.def.id!=='launch-paper-boat'){
      drawFerryPaperBoat(g,ferryPaperStation[0]-5,ferryPaperStation[1]-3);
    }
    if(!fx.moment?.playing||fx.moment.def.id!=='watch-ferry-binoculars'){
      drawFerryBinoculars(g,...ferryBinoculars);
    }
    g.save();g.clip(e.harbor.water);
    for(let i=0;i<88;i++) {
      const x=(i*41+19)%W,y=88+(i*53)%55;
      const phase=(Math.sin(t*.8+i*1.73)+1)*.5;
      const w=Math.floor((3+i%11)*phase);
      if(phase<.43||byId.water.vis<.06)continue;
      rect(g,x+Math.round(Math.sin(t+i)*2),y,w,1,phase>.94?PAL.ferryFoam:PAL.ferryLap);
    }
    if(e.boatGain>.075) {
      const waterY=p.y+Math.round(bob);
      for(const xx of [-15,-6,3,12,21])for(let j=0;j<7;j++) {
        const phase=t*1.5+j*.81+xx*.32;
        const x=Math.round(p.x+scale*(xx+Math.sin(phase)*(1+j*.43)));
        const y=waterY+Math.round((4+j*2)*scale),width=Math.max(1,Math.round((2+j%3)*scale));
        if(Math.sin(phase+.9)<-.25)continue;
        rect(g,x,y,width,1,j<2?PAL.ferryLamp:j<4?PAL.ferryStripe:PAL.ferryLap);
      }
      if(p.velocity>.03)for(let i=0;i<8;i++) {
        const x=p.x+scale*(15+i*5+Math.sin(t*2+i)*4),y=waterY+1+i%3;
        const width=Math.round(p.velocity*scale*(6+i%3));
        rect(g,x,y,width,1,PAL.ferryFoam);
      }
    }
    const [buoyX]=ferryBellBuoy,buoyY=ferryBellBuoyY(t);
    const ripplePhase=(t*.56)%1;
    for(const side of [-1,1]) {
      const x=buoyX+side*(6+ripplePhase*8);
      rect(g,x-2,buoyY+2+Math.floor(ripplePhase*3),3,1,PAL.ferryLap);
    }
    if(e.paperBoatAt!==null)drawFerryPaperDrift(g,t-e.paperBoatAt);
    if(dn.lit>.05&&byId.lamp.vis>.12) {
      for(const [lampX,lampY] of ferryLamps)for(let i=0;i<10;i++) {
        const phase=t*1.35+i*.75+lampX;
        const y=lampY-22+i*2,x=lampX+Math.sin(phase)*(2+i*.68)-3, width=2+i%5;
        if(Math.sin(phase+.8)>-.30){
          rect(g,x,y,width,1,i<3?PAL.ferryTrim:i%3?PAL.ferryLamp:PAL.ferryLight);
        }
      }
    }
    g.restore();
    g.save();g.clip(e.harbor.boats);
    if(e.boatGain>.075) {
      if(p.velocity===0&&byId.rope.vis>.07)townPixelLine(g,p.x+28,p.y-6+bob,229,133+Math.sin(t*1.6),PAL.ferryTimber);
      drawFerryBoat(g,p.x,p.y,bob);
    }
    drawFerryBellBuoy(g,t,Math.max(0,byId.bellBuoy.aT)*byId.bellBuoy.vis);
    g.restore();
    if(byId.lamp.vis>.15)ferryLamps.forEach(([x,y])=>drawFerryLamp(g,x,y,true));
    if(dn.snowCover>.3) {
      const spread=smooth01((dn.snowCover-.3)/.62);
      rect(g,279,115,4*spread,1,PAL.farmSnow);
      rect(g,282,118,27*spread,1,PAL.farmSnowSlope);
      rect(g,309,115,5*spread,1,PAL.farmSnow);
      for(const {x} of ferryFrontSeats)rect(g,x-5,144,10*spread,1,PAL.farmSnow);
      rect(g,22,148,11*spread,1,PAL.farmSnowSlope);
    }
    return true;
  },
};
