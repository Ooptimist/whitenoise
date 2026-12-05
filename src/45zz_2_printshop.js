'use strict';

const printPress=[220,139],printSeats=sceneBenchSeats('inkBench',[122,143],143,157);
const printFloorRows=[119,129,143,160,180],printVanishingX=157;
const printDeskNear=138,printDeskBack=124,printDeskHeight=24;
const printDeskAnchor=[106,174];
const printStampSpot=[160,111];

function printFloorX(x,y,anchorY) {
  const scale=row=>.38+.62*(row-printFloorRows[0])/(H-printFloorRows[0]);
  return Math.round(printVanishingX+(x-printVanishingX)*scale(y)/scale(anchorY));
}

function printGroundQuad(left,right,far,near) {
  return [[printFloorX(left,far,near),far],[printFloorX(right,far,near),far],[right,near],[left,near]];
}

function drawPrintSheet(g,x,y,proof=false) {
  const c=PAL;
  bambooPolygon(g,[[x-8,y+3],[x+7,y+3],[x+10,y-4],[x-5,y-4]],c.inkNews);
  bambooPolygon(g,[[x-7,y+2],[x+6,y+2],[x+9,y-4],[x-4,y-4]],c.inkPaper);
  rect(g,x-7,y+2,13,1,c.inkNews);
  if(proof){
    rect(g,x-3,y-3,9,1,c.inkLetter);
    bambooPolygon(g,[[x-5,y+1],[x-1,y-2],[x+1,y],[x+3,y-1],[x+5,y+1]],c.inkMetal);
    px(g,x+4,y-2,c.inkRug);
  }
}

function drawPrintTypecase(g) {
  const c=PAL,x=23,y=130;
  rect(g,x+2,y-34,78,31,c.inkShadow);rect(g,x+5,y-33,71,26,c.inkWood);
  for(let i=0;i<4;i++){
    const yy=y-30+i*6;
    rect(g,x+7,yy,67,5,i%2?c.inkGrain:c.inkWood);
    rect(g,x+8,yy,65,1,c.inkCork);
    for(let j=0;j<3;j++){
      const xx=x+15+j*21;
      rect(g,xx,yy+2,9,2,c.inkBeam);rect(g,xx+2,yy+2,4,1,c.inkBrass);
      px(g,xx-2,yy+2,c.inkShadow);
    }
  }
  bambooPolygon(g,[[x-1,y-32],[x+80,y-32],[x+73,y-43],[x+7,y-43]],c.inkGrain);
  bambooPolygon(g,[[x+8,y-34],[x+58,y-34],[x+55,y-42],[x+12,y-42]],c.inkShadow);
  for(let j=0;j<9;j++)for(let row=0;row<2;row++){
    const xx=x+13+j*5-row*2,yy=y-40+row*4;
    rect(g,xx,yy,3,2,(j+row)%3?c.inkMetal:c.inkNews);
    px(g,xx+1,yy,c.inkPaper);
  }
  rect(g,x,y-33,80,3,c.inkBeam);rect(g,x+1,y-33,78,1,c.inkCork);
  rect(g,x+75,y-30,3,23,c.inkBeam);px(g,x+76,y-27,c.inkBrass);px(g,x+76,y-10,c.inkBrass);
  for(const xx of [x+8,x+67]){rect(g,xx,y-6,7,8,c.inkShadow);rect(g,xx+1,y-5,2,6,c.inkWood);}
}

function drawPrintPress(g,angle=0,pull=0,proof=false) {
  const [x,y]=printPress,c=PAL;
  const [[backLeft,backY],[backRight],[frontRight,frontY],[frontLeft]]=printGroundQuad(x-30,x+33,y-7,y+3);
  for(const [xx,yy] of [[backLeft,backY-7],[backRight-6,backY-7],[frontLeft,frontY-7],[frontRight-6,frontY-7]]){
    rect(g,xx,yy,7,7,c.inkShadow);rect(g,xx+2,yy+1,3,6,c.inkMetal);
  }
  bambooPolygon(g,[[x-31,y-7],[x+36,y-7],[x+28,y-17],[x-24,y-17]],c.inkMetal);
  townPixelLine(g,x-25,y-15,x+28,y-15,c.inkTeal);
  rect(g,x-31,y-7,67,4,c.inkShadow);rect(g,x-29,y-7,63,1,c.inkPatina);
  rect(g,x-9,y-6,19,3,c.inkBrass);rect(g,x-7,y-5,15,1,c.inkBeam);
  bambooPolygon(g,[[x-18,y-15],[x-8,y-35],[x+15,y-35],[x+23,y-13]],c.inkMetal);
  bambooPolygon(g,[[x-13,y-16],[x-6,y-29],[x+2,y-29],[x-2,y-16]],c.inkTeal);
  townPixelLine(g,x+16,y-29,x+21,y-16,c.inkPatina);
  rect(g,x+5,y-21,8,4,c.inkIron);rect(g,x+6,y-20,6,1,c.inkBrass);
  rect(g,x-12,y-63,10,37,c.inkMetal);
  rect(g,x+9,y-63,9,37,c.inkMetal);
  for(const xx of [x-10,x+11]){rect(g,xx,y-61,2,31,c.inkPatina);px(g,xx+1,y-45,c.inkLight);}
  rect(g,x-17,y-66,41,7,c.inkShadow);rect(g,x-15,y-66,37,3,c.inkPatina);
  rect(g,x-15,y-60,38,1,c.inkBrass);
  rect(g,x-7,y-72,18,6,c.inkMetal);rect(g,x-4,y-73,12,2,c.inkBrass);
  rect(g,x+1,y-59,4,22+pull*9,c.inkIron);
  const die=y-42+Math.round(pull*8);
  rect(g,x-10,die,22,5,c.inkShadow);rect(g,x-8,die,18,1,c.inkBrass);
  rect(g,x-15,y-28,33,4,c.inkPatina);rect(g,x-16,y-26,34,2,c.inkShadow);
  for(const [dx,dy] of [[-9,-57],[15,-57],[-11,-30],[15,-29],[-25,-6],[30,-6]]) {
    px(g,x+dx,y+dy,c.inkIron);px(g,x+dx,y+dy-1,c.inkBrass);
  }
  rect(g,x-6,y-62,17,2,c.inkBrass);rect(g,x-4,y-61,13,1,c.inkIron);
  sceneReel(g,x+33,y-42,19,angle,[c.inkShadow,c.inkPatina,c.inkBrass],6);
  pixCircle(g,x+33,y-42,4,c.inkIron);pixCircle(g,x+33,y-42,2,c.inkBrass);
  townPixelLine(g,x+29,y-39,x+26,y-14,c.inkShadow);
  townPixelLine(g,x+30,y-39,x+27,y-14,c.inkIron);
  const tipX=x-35+Math.round(pull*8),tipY=y-58+Math.round(pull*19);
  townPixelLine(g,x-8,y-50,tipX,tipY+1,c.inkShadow);
  townPixelLine(g,x-8,y-51,tipX,tipY,c.inkBrass);
  rect(g,tipX-4,tipY-2,8,4,c.inkRug);rect(g,tipX-3,tipY-2,6,1,c.inkCork);
  const gripX=tipX-2,gripY=127+Math.round(pull*10);
  townPixelLine(g,tipX,tipY+2,gripX,gripY,c.inkBeam);
  townPixelLine(g,tipX+1,tipY+2,gripX+1,gripY,c.inkIron);
  rect(g,gripX-3,gripY,7,3,c.inkRug);rect(g,gripX-2,gripY,5,1,c.inkCork);
  bambooPolygon(g,[[x-26,y-24],[x-3,y-24],[x-8,y-17],[x-34,y-17]],c.inkGrain);
  townPixelLine(g,x-33,y-17,x-8,y-17,c.inkBrass);
  townPixelLine(g,x-28,y-22,x-31,y-18,c.inkShadow);
  if(proof)drawPrintSheet(g,x-20,y-21,true);
}

function drawPrintLamp(g,on=false) {
  const c=PAL;
  farmOval(g,129,107,8,2,c.inkShadow);
  rect(g,123,106,12,1,c.inkTeal);rect(g,128,103,3,4,c.inkMetal);
  townPixelLine(g,129,105,126,89,c.inkShadow);townPixelLine(g,130,104,127,89,c.inkBrass);
  townPixelLine(g,127,89,139,82,c.inkShadow);townPixelLine(g,128,89,138,83,c.inkBrass);
  pixCircle(g,127,89,2,c.inkMetal);px(g,127,88,c.inkBrass);
  bambooPolygon(g,[[136,86],[139,80],[145,81],[149,86],[150,92],[139,93]],c.inkShadow);
  bambooPolygon(g,[[137,86],[140,82],[145,83],[149,90],[139,91]],c.inkTeal);
  townPixelLine(g,139,91,148,90,on?c.inkLight:c.inkPatina);
  townPixelLine(g,141,83,145,84,c.inkPatina);
  if(on)rect(g,141,91,6,2,c.inkPaper);
}

function drawPrintBench(g) {
  const c=PAL;
  const far=144,near=151,left=110,right=154,top=8;
  const feet=printGroundQuad(left,right,far,near);
  for(const [x,y] of feet){
    rect(g,x,y-top+2,4,top-2,c.inkShadow);rect(g,x+1,y-top+1,2,top-2,c.inkGrain);
  }
  const seat=printGroundQuad(left-4,right+6,far,near).map(([x,y])=>[x,y-top]);
  bambooPolygon(g,seat,c.inkWood);
  rect(g,106,143,54,3,c.inkBeam);rect(g,109,142,48,1,c.inkCork);
  for(const x of [115,139]){rect(g,x,138,13,4,c.inkRugShade);rect(g,x+1,138,11,2,c.inkRugEdge);}
}

function drawPrintRug(g) {
  const c=PAL,quad=printGroundQuad(96,258,148,175);
  bambooPolygon(g,quad,c.inkRugShade);
  for(const [left,right,back,front,color] of [[99,255,149,174,c.inkRugEdge],[102,252,151,172,c.inkRug],
    [108,246,153,169,c.inkRugShade],[111,243,154,168,c.inkRug]]) {
    bambooPolygon(g,printGroundQuad(left,right,back,175).map(([x,y],i)=>i<2?[x,y]:[printFloorX(x,front,175),front]),color);
  }
  for(let x=100;x<255;x+=4) {
    rect(g,x,175,1,x%3===0?3:2,c.inkRugEdge);
    px(g,printFloorX(x,147,175),147,c.inkRugEdge);
  }
  const point=(x,y)=>printFloorX(x,y,175);
  for(const x of [124,150,177,204,231]) {
    const diamond=[[point(x,155),155],[point(x+10,161),161],[point(x,167),167],[point(x-10,161),161]];
    bambooPolygon(g,diamond,c.inkRugShade);
    for(let i=0;i<4;i++)townPixelLine(g,...diamond[i],...diamond[(i+1)%4],c.inkRugEdge);
    px(g,point(x,161),161,c.inkPaper);
  }
}

function printDeskTop() {
  return printGroundQuad(...printDeskAnchor,printDeskBack,printDeskNear).map(([x,y])=>[x,y-printDeskHeight]);
}

function paintPrintStamp(g,drop=0) {
  const [x,y]=printStampSpot,c=PAL,yy=y+Math.round(drop*4);
  farmOval(g,x,y+1,5,2,c.inkShadow);
  rect(g,x-4,yy-3,9,3,c.inkRugShade);rect(g,x-3,yy-3,7,1,c.inkRugEdge);
  rect(g,x-1,yy-7,3,4,c.inkBrass);farmOval(g,x,yy-8,3,2,c.inkGrain);
  px(g,x-1,yy-9,c.inkCork);
}

function drawPrintDesk(g,stamp=0,sealed=false,lampOn=false) {
  const c=PAL,top=printDeskTop();
  const feet=printGroundQuad(printDeskAnchor[0]+3,printDeskAnchor[1]-3,printDeskBack,printDeskNear);
  for(const [i,[x,y]] of feet.entries()) {
    const yy=Math.max(y-printDeskHeight-1,top[3][1]+2-((i<2)?5:0));
    rect(g,x-1,yy,4,y-yy,c.inkShadow);rect(g,x,yy,2,y-yy-1,c.inkWood);
    px(g,x,y-2,c.inkGrain);
  }
  townPixelLine(g,feet[3][0],130,feet[2][0],130,c.inkBeam);
  bambooPolygon(g,top,c.inkGrain);
  g.save();g.clip(scenePolygonClip([top]));
  sceneWoodGrain(g,[105,99,69,15],717,c.inkWood,c.inkCork);
  g.restore();
  const [left,right]=printDeskAnchor;
  rect(g,left,114,right-left+1,5,c.inkBeam);
  rect(g,left,114,right-left+1,1,c.inkCork);
  rect(g,left+7,116,22,1,c.inkWood);rect(g,left+15,116,6,1,c.inkBrass);
  rect(g,right-25,116,19,1,c.inkWood);rect(g,right-18,116,6,1,c.inkBrass);
  drawPrintSheet(g,144,109,true);
  drawPrintSheet(g,160,106,false);
  if(sealed){pixCircle(g,162,105,2,c.inkRugShade);px(g,162,104,c.inkRugEdge);}
  rect(g,122,109,8,3,c.inkTeal);rect(g,123,108,6,1,c.inkPatina);
  townPixelLine(g,133,109,140,105,c.inkBrass);
  paintPrintStamp(g,stamp);
  drawPrintLamp(g,lampOn);
}

function drawPrintClock(g,clock=15.8,pendulumAngle=0) {
  const c=PAL,x=171,y=42;
  bambooPolygon(g,[[x-10,y+3],[x+10,y+3],[x+11,y+27],[x+7,y+32],[x-7,y+32],[x-11,y+27]],c.inkShadow);
  bambooPolygon(g,[[x-8,y+7],[x+8,y+7],[x+8,y+27],[x+6,y+29],[x-6,y+29],[x-8,y+27]],c.inkWood);
  rect(g,x-5,y+14,11,11,c.inkTeal);
  const pendulum=Math.round(Math.sin(pendulumAngle)*3);
  townPixelLine(g,x,y+14,x+pendulum,y+22,c.inkBrass);
  pixCircle(g,x+pendulum,y+23,2,c.inkBrass);px(g,x+pendulum-1,y+22,c.inkLight);
  pixCircle(g,x,y,12,c.inkShadow);pixCircle(g,x,y,11,c.inkGrain);
  pixCircle(g,x,y,9,c.inkBrass);pixCircle(g,x,y,8,c.inkPaper);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    px(g,x+Math.sin(a)*7,y-Math.cos(a)*7,i%3===0?c.inkLetter:c.inkNews);
  }
  for(const [a,length] of [[clock*TAU/12,4],[clock%1*TAU,6]]) {
    townPixelLine(g,x,y,x+Math.sin(a)*length,y-Math.cos(a)*length,c.inkLetter);
  }
  px(g,x,y,c.inkBrass);
}

function drawPrintPaperRack(g) {
  const c=PAL;
  for(const [i,[x,y,w,h]] of [[231,34,15,21],[252,35,16,24],[274,35,14,20],[291,36,11,18]].entries()) {
    rect(g,x+1,y+1,w,h,c.inkShadow);rect(g,x,y,w,h,c.inkPaper);
    rect(g,x+1,y+h-2,w-2,2,c.inkNews);rect(g,x+w-2,y+2,1,h-4,c.inkNews);
    rect(g,x+2,y+3,w-5,1,c.inkLetter);rect(g,x+3,y+5,w-7,1,c.inkLetter);
    if(i%2===0) {
      bambooPolygon(g,[[x+3,y+13],[x+7,y+7],[x+10,y+12],[x+w-3,y+13]],c.inkTeal);
      px(g,x+w-5,y+8,c.inkRug);
    } else for(let dy=8;dy<h-3;dy+=3)rect(g,x+3,y+dy,w-6-dy%4,1,c.inkNews);
    rect(g,x+((w-2)>>1),y-2,2,4,c.inkBrass);
  }
}

function drawPrintPaperStack(g,x,y,w,h) {
  const c=PAL;
  bambooPolygon(g,[[x-3,y],[x+w+1,y],[x+w,y-6],[x+1,y-6]],c.inkShadow);
  rect(g,x,y-h+1,w,h-1,c.inkNews);rect(g,x,y-h+1,w-3,h-1,c.inkPaper);
  for(let yy=y-h+4;yy<y;yy+=2)rect(g,x,yy,w,1,c.inkNews);
  bambooPolygon(g,[[x,y-h+1],[x+w,y-h+1],[x+w-4,y-h-4],[x+4,y-h-4]],c.inkPaper);
  townPixelLine(g,x+6,y-h-2,x+w-6,y-h-2,c.inkNews);
}

function paintPrintshop(g,_random,_dry,only) {
  const c=PAL;
  if(only==='inkPress'){drawPrintPress(g);return;}
  if(only==='inkType'){drawPrintTypecase(g);return;}
  if(only==='inkBench'){drawPrintBench(g);return;}
  if(only==='inkDesk'){drawPrintDesk(g);return;}
  if(only==='inkCrates'){drawPrintCrates(g);return;}
  if(only&&only!=='mask')return;
  rect(g,0,0,W,121,c.inkWall);
  rect(g,0,0,W,14,c.inkBeam);
  for(const [i,y] of [1,5,10].entries()) {
    rect(g,0,y,W,1,c.inkWood);
    for(let x=24+i*39;x<W;x+=91)rect(g,x,y,2,4,c.inkShadow);
  }
  sceneWoodGrain(g,[0,0,W,14],755,c.inkShadow,c.inkGrain);
  for(const x of [8,149,307]) {
    rect(g,x,2,8,15,c.inkShadow);rect(g,x+1,2,3,12,c.inkGrain);
    rect(g,x-2,11,12,2,c.inkBrass);
  }
  rect(g,0,15,W,79,c.inkPlaster);
  for(let y=28;y<92;y+=9) {
    rect(g,0,y,W,1,c.inkWall);
    for(let x=(y%2)*13;x<W;x+=33)rect(g,x,y-8,1,8,c.inkWall);
  }
  for(const y of [14,18,95,101,113]){
    rect(g,0,y,W,3,c.inkBeam);rect(g,0,y,W,1,c.inkGrain);
  }
  sceneMeterSpecks(g,[25,91],971,62,[c.inkWall,c.inkPlaster,c.inkCork]);
  for(const x of [8,308]){
    rect(g,x,18,6,101,c.inkBeam);rect(g,x,20,2,96,c.inkGrain);
    for(const y of [23,65,109])px(g,x+3,y,c.inkBrass);
  }
  for(let x=19;x<309;x+=11) {
    rect(g,x,105,1,12,c.inkBeam);
    if(x%3===2)rect(g,x+1,107,1,7,c.inkGrain);
  }
  drawPrintWindowFrame(g);
  rect(g,193,29,29,31,c.inkShadow);
  rect(g,195,30,25,28,c.inkGrain);rect(g,197,32,21,24,c.inkPaper);
  rect(g,200,34,15,4,c.inkLetter);rect(g,203,35,9,1,c.inkPaper);
  bambooPolygon(g,[[199,49],[205,41],[208,47],[211,44],[216,51],[199,51]],c.inkTeal);
  rect(g,202,53,12,1,c.inkLetter);
  townPixelLine(g,227,30,302,33,c.inkShadow);
  for(const x of [227,302]){rect(g,x,29+(x===302?3:0),3,3,c.inkBrass);}
  drawPrintPaperRack(g);
  rect(g,269,97,32,7,c.inkBeam);rect(g,271,97,29,2,c.inkGrain);
  rect(g,270,104,3,9,c.inkShadow);rect(g,296,104,3,9,c.inkShadow);
  for(const [i,[x,y,w,h]] of [[272,88,8,9],[282,85,7,12],[292,90,5,7]].entries()) {
    const ink=[c.inkTeal,c.inkRugShade,c.inkMetal][i];
    rect(g,x,y,w,h,ink);rect(g,x+1,y-2,w-2,3,c.inkShadow);
    rect(g,x+1,y+3,w-2,3,c.inkNews);px(g,x+1,y,c.inkPatina);
  }
  sceneTileFloor(g,printFloorRows,printVanishingX,44,[c.inkBeam,c.inkWood,c.inkGrain,c.inkShadow]);
  sceneMeterSpecks(g,[123,177],773,49,[c.inkWood,c.inkBeam,c.inkGrain]);
  drawPrintRug(g);
  farmOval(g,224,141,34,4,c.inkBeam);
  farmOval(g,63,132,36,3,c.inkBeam);
  farmOval(g,130,152,24,2,c.inkRugShade);
  farmOval(g,144,137,36,3,c.inkBeam);
  farmOval(g,285,149,27,4,c.inkBeam);
  drawPrintTypecase(g);
  drawPrintCrates(g);
}

function drawPrintCrates(g) {
  const c=PAL;
  for(const [x,y,w,h] of [[269,139,23,14],[278,148,26,13]]){
    const [backLeft,backRight]=printGroundQuad(x,x+w,y-8,y);
    bambooPolygon(g,[[x,y-h],[x+w,y-h],[backRight[0],y-h-8],[backLeft[0],y-h-8]],c.inkGrain);
    bambooPolygon(g,[[x+w,y],[x+w,y-h],[backRight[0],y-h-8],[backRight[0],y-8]],c.inkShadow);
    rect(g,x,y-h,w,h,c.inkBeam);rect(g,x+1,y-h+2,w-2,h-4,c.inkWood);
    rect(g,x,y-h,w,2,c.inkCork);rect(g,x+2,y-2,w-4,1,c.inkGrain);
    const label=x+Math.round(w*.49);
    rect(g,label-5,y-9,11,5,c.inkNews);rect(g,label-2,y-7,5,1,c.inkLetter);
    for(const xx of [x+2,x+w-3])px(g,xx,y-4,c.inkBrass);
    drawPrintPaperStack(g,x+3,y-h-2,w-5,h===13?6:8);
  }
}

const printInteractionMasks=new Map();
function printArtHit(paint,x,y) {
  if(!printInteractionMasks.has(paint)) {
    const {g}=makeCanvas(W,H);
    paint(g);
    printInteractionMasks.set(paint,g.getImageData(0,0,W,H).data);
  }
  return printInteractionMasks.get(paint)[(y*W+x)*4+3]>127;
}

function drawPrintLampLight(g,power,dn) {
  if(power<.01)return;
  const bulbX=144,bulbY=92;
  const pulse=power*(.74+.26*dn.dark);
  g.save();
  g.globalCompositeOperation='screen';
  const cone=g.createLinearGradient(bulbX,bulbY,154,116);
  cone.addColorStop(0,'rgba(255,220,149,'+(.26*pulse)+')');
  cone.addColorStop(.4,'rgba(255,198,119,'+(.13*pulse)+')');
  cone.addColorStop(1,'rgba(255,189,107,0)');
  bambooPolygon(g,[[139,92],[149,91],[169,115],[129,115]],cone);
  g.save();
  g.clip(scenePolygonClip([printDeskTop()]));
  g.translate(152,108);g.scale(1,.32);
  const pool=g.createRadialGradient(0,0,1,0,0,24);
  pool.addColorStop(0,'rgba(255,219,158,'+(.49*pulse)+')');
  pool.addColorStop(.49,'rgba(248,184,108,'+(.23*pulse)+')');
  pool.addColorStop(1,'rgba(244,160,80,0)');
  g.fillStyle=pool;g.fillRect(-24,-24,48,48);
  g.restore();
  const halo=g.createRadialGradient(bulbX,bulbY,0,bulbX,bulbY,8);
  halo.addColorStop(0,'rgba(255,238,184,'+(.31*pulse)+')');halo.addColorStop(1,'rgba(255,211,151,0)');
  g.fillStyle=halo;g.fillRect(bulbX-8,bulbY-8,16,16);
  g.restore();
}

const printWindowLight=makeCanvas(W,H);
let printWindowLightKey;
function drawPrintWindowLight(g,fx,dn) {
  const moon=dn.shadow.src==='moon',body=moon?dn.moon:dn.sun;
  const strength=body.k*(1-fx.environment.cloudCover*.9)*(moon?.11:.36*dn.day);
  if(strength<.02)return;
  const ray=lightVector(dn.shadow),dx=Math.round(ray.kx*32);
  const key=dx+'|'+moon+'|'+Math.round(dn.warm*6);
  if(key!==printWindowLightKey) {
    printWindowLightKey=key;
    const layer=printWindowLight.g;
    layer.clearRect(0,0,W,H);
    const light=layer.createLinearGradient(72,117,72+dx,178);
    const hue=moon?'156,184,236':dn.warm>.4?'249,178,115':'245,219,165';
    light.addColorStop(0,'rgba('+hue+',.56)');light.addColorStop(.68,'rgba('+hue+',.29)');
    light.addColorStop(1,'rgba('+hue+',0)');
    for(const [x,w] of [[30,49],[84,51]]) {
      bambooPolygon(layer,[[x+dx*.28,119],[x+w+dx*.28,119],[x+w+dx+9,178],[x+dx-8,178]],light);
    }
    layer.globalCompositeOperation='destination-out';
    layer.fillStyle='#000';
    for(const caster of PRINTSHOP.casters) {
      const {y,xs,ys}=caster;
      for(let i=0;i<xs.length;i++) {
        const z=y-ys[i];
        if(z>0)layer.fillRect(xs[i]+Math.round(z*(dx/56)),y+Math.round(z*.35),1,1);
      }
      layer.drawImage(casterHoverShape(caster),0,0);
    }
    layer.globalCompositeOperation='source-over';
  }
  g.save();
  g.globalAlpha=strength;g.globalCompositeOperation='screen';
  g.drawImage(printWindowLight.c,0,0);
  g.restore();
}

const PRINTSHOP={
  id:'printshop',name:'老式印刷工坊',seed:435,pageBg:'#84665c',defaultClock:15.8,daynight:true,indoor:true,
  subs:{rain:['雨敲窗棂','街巷晴朗'],press:['试印中','印版就绪']},
  groundY:119,castShadows:false,nightMax:.38,stream:false,walkBehind:true,
  nightC:{inkGlass:'#334960',inkLight:'#f4c87e',inkPaper:'#c8aa84',inkMetal:'#3b504b',
    inkPlaster:'#675353',inkWall:'#5b494b',inkBeam:'#433337',inkGrain:'#715041',inkCork:'#986c53',
    inkRug:'#65454b',inkWood:'#674840',inkTeal:'#305459'},
  walk:{x0:7,y0:132,x1:312,y1:175},
  obstacles:[{x:26,y:127,w:74,h:7},{x:106,y:125,w:68,h:14},{x:106,y:141,w:54,h:10},
    {x:189,y:128,w:77,h:15},{x:269,y:131,w:35,h:18}],
  casters:[{id:'inkType',y:132},{id:'inkDesk',y:138},{id:'inkPress',y:142},
    {id:'inkCrates',y:148},{id:'inkBench',y:151}],petOcclusion:{},
  pets:scenePetSpawns([68,154],[222,162],[151,157],[266,170],[22,164],[113,170],[198,174],[298,164],[86,159]),
  seats:printSeats,paint:paintPrintshop,
  actions:[scenePlayMoment('print-a-proof','试印一张画',(x,y)=>x>=173&&x<198&&
    sceneWorkshopCasterHit(PRINTSHOP,'inkPress',x,y),g=>drawPrintPress(g)),
    scenePlayMoment('stamp-a-proof','给校样盖章',(x,y)=>printArtHit(paintPrintStamp,x,y),g=>paintPrintStamp(g)),
    printToyAction('print-roll-paper','拨一拨纸团',drawPrintScrap),
    printToyAction('print-stack-type','玩活字积木',drawPrintBlocks),
    printToyAction('print-paper-bird','逗一逗折纸鸟',drawPrintPaperBird),
    ...sceneBenchActions(printSeats,drawPrintBench)],
  hitShapes:{
    press:(x,y)=>sceneWorkshopCasterHit(PRINTSHOP,'inkPress',x,y),
    type:(x,y)=>sceneWorkshopCasterHit(PRINTSHOP,'inkType',x,y),
    paper:(x,y)=>printArtHit(drawPrintPaperRack,x,y),
    lamp:(x,y)=>printArtHit(drawPrintLamp,x,y),
    clock:(x,y)=>printArtHit(drawPrintClock,x,y),
    rain:(x,y)=>printWindowPanes.some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h),
  },
  hoverShapes:{
    press:g=>drawPrintPress(g),type:drawPrintTypecase,paper:drawPrintPaperRack,lamp:drawPrintLamp,
    clock:g=>drawPrintClock(g,state.clock),rain:g=>{g.fillStyle=PAL.w;g.fill(printWindowPath);},
  },
  sources:[
    {id:'press',name:'印刷机节拍',x:249,y:105,base:.36,r:144,bed:['pressRhythm'],accents:[],hit:{x:228,y:65,w:46,h:67},color:'#b89668',petReact:false,fade:.65},
    {id:'type',name:'活字碰响',x:65,y:95,base:.3,r:117,bed:[],accents:[{type:'pressType',every:6}],hit:{x:28,y:85,w:73,h:35},color:'#978277'},
    {id:'paper',name:'晾纸沙沙',x:268,y:48,base:.26,r:141,bed:[],accents:[{type:'page',every:7.5}],color:'#cabb93',petReact:false},
    {id:'lamp',name:'老台灯低鸣',x:144,y:91,base:.145,r:115,bed:['hum'],accents:[],color:'#e9ba76',ripple:false},
    {id:'clock',name:'摆钟滴答',x:171,y:49,base:.19,r:122,bed:[],accents:[{type:'tick',every:.5/.85,steady:true}],color:'#ba9a6d',ripple:false},
    {id:'rain',name:'雨敲窗棂',x:80,y:52,base:.44,ambient:true,bed:['glassRain'],accents:[],color:'#9bbccb',fade:1,defaultOn:false},
  ],
  lights:[{x:151,y:109,r:26,rx:30,ry:16,item:'lamp',soft:true,a:.65}],
  environment:{
    create:()=>({reel:0,proof:false,sealed:false,pendulum:0,cloudCover:0}),
    update(dt,fx,byId){
      const e=fx.environment;
      e.reel=(e.reel+dt*byId.press.vis*2.3)%TAU;
      e.pendulum=(e.pendulum+dt*TAU*.85*byId.clock.vis)%TAU;
      e.cloudCover=lerp(e.cloudCover,byId.rain.on?1:0,1-Math.exp(-dt*.86));
    },
    ground(g,fx,byId,t,dn){drawPrintWindowLight(g,fx,dn);},
    glow(g,fx,byId,t,dn){drawPrintLampLight(g,byId.lamp.vis,dn);},
    petForeground(fx,pet,box){
      return fx.environment.toyMasks?.filter(mask=>pet.y<mask.depth&&petMaskIntersects(mask,box));
    },
  },
  overlay(g,layer,{t,fx,byId,dn,clock,raw}){
    if(layer!=='back')return false;
    const e=fx.environment,c=PAL;
    drawPrintshopExterior(raw,t,dn,fx);
    drawPrintClock(g,clock,e.pendulum);
    drawPrintDesk(g,sceneWorkshopPull(fx,'stamp-a-proof',.25,.48,.53,.72)*.68,e.sealed,byId.lamp.vis>.12);
    drawPrintPress(g,e.reel,sceneWorkshopPull(fx,'print-a-proof',.25,.45,.61,.82),e.proof);
    drawPrintBench(g);
    if(byId.paper.vis>.1)for(const [i,[x,y,w]] of [[231,54,15],[252,58,16],[274,54,14],[291,53,11]].entries()){
      const corner=Math.round(Math.sin(t*1.6+i*.8)*byId.paper.vis*1.25);
      townPixelLine(g,x,y,x+w-2,y-corner,c.inkNews);
    }
    paintPrintToys(g,fx);
    return true;
  },
};
SCENES.push(PRINTSHOP);
