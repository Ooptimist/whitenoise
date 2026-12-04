'use strict';

const millWindows=[[51,99,17,16],[114,99,16,16]];
const millRoofFace=[[27,91],[139,91],[129,67],[54,67]];

function drawMillWindow(g,[x,y,w,h],lit=false) {
  const c=PAL;
  rect(g,x-2,y-2,w+4,h+4,c.millTileShade);
  rect(g,x,y,w,h,c.millTimber);
  rect(g,x+2,y+2,w-4,h-4,lit?c.millWindow:c.millDeep);
  if(lit)rect(g,x+3,y+4,w-6,3,c.millCanvas);
  else {
    bambooPolygon(g,[[x+3,y+3],[x+10,y+3],[x+3,y+h-4]],c.millTin);
    px(g,x+w-4,y+4,c.millStoneLit);
  }
  rect(g,x+((w-1)>>1),y+1,1,h-2,c.millTimber);rect(g,x+1,y+7,w-2,1,c.millTimber);
  rect(g,x-3,y+h,w+6,2,c.millBoard);rect(g,x-2,y+h,w+4,1,c.millGrain);
}

function drawMillHouse(g) {
  const c=PAL;
  bambooPolygon(g,[[35,119],[139,119],[152,113],[151,122],[137,130],[36,129]],c.millStoneDark);
  bambooPolygon(g,[[137,92],[151,83],[151,118],[137,125]],c.millWall);
  rect(g,37,87,103,39,c.millStucco);
  rect(g,37,115,102,11,c.millSill);
  for(const y of [116,121,125]){
    rect(g,37,y,103,1,c.millStoneDark);
    for(let x=40+y%3*5;x<138;x+=13)rect(g,x,y-3,1,4,c.millStoneDark);
  }
  for(const x of [40,72,111,136]){
    rect(g,x,91,3,33,c.millTimber);
    rect(g,x+1,93,1,24,c.millBoard);
    px(g,x+1,94,c.millGrain);px(g,x+1,117,c.millGrain);
  }
  rect(g,40,95,98,2,c.millTimber);rect(g,39,119,102,3,c.millTimber);
  townPixelLine(g,42,98,51,105,c.millBoard);
  townPixelLine(g,73,106,82,97,c.millBoard);
  townPixelLine(g,130,103,136,98,c.millBoard);
  townPixelLine(g,141,111,148,106,c.millTimber);
  for(let y=97;y<117;y+=4)townPixelLine(g,141,y,150,y-5,c.millSill);

  const chimney=[[105,66],[105,56],[115,53],[121,55],[121,70],[113,73]];
  bambooPolygon(g,chimney,c.millBrick);
  bambooPolygon(g,[[114,55],[121,55],[121,70],[113,73]],c.millTileShade);
  rect(g,104,54,17,3,c.millTimber);rect(g,105,54,16,1,c.millBrickLit);
  for(const [x,y] of [[107,59],[108,63],[107,67]])rect(g,x,y,5,1,c.millBrickLit);
  bambooPolygon(g,[[28,92],[138,92],[157,81],[136,65],[55,65]],c.millTileShade);
  bambooPolygon(g,millRoofFace,c.millRoofLit);
  g.save();g.clip(scenePolygonClip([millRoofFace]));
  for(let y=69;y<91;y+=4) {
    rect(g,24,y,122,1,c.millTile);
    for(let x=27+y%3*2;x<143;x+=8) {
      rect(g,x,y-2,1,2,c.millRoof);
      if((x+y)%5>1)rect(g,x+1,y-2,3,1,c.millTileHighlight);
    }
  }
  for(const [x,y,w] of [[51,72,13],[89,75,17],[112,83,13],[36,88,18],[74,86,15]])rect(g,x,y,w,1,c.millTileWarm);
  g.restore();
  for(const [x,y] of [[132,69],[139,73],[145,77],[152,81]])townPixelLine(g,x,y,x-7,y+8,c.millRoofLit);
  rect(g,52,64,86,2,c.millRoof);
  for(let x=55;x<136;x+=6)rect(g,x,64,4,1,c.millTileHighlight);
  rect(g,27,90,112,4,c.millTimber);rect(g,30,90,108,1,c.millGrain);
  townPixelLine(g,139,92,157,81,c.millRoof);
  townPixelLine(g,140,91,154,82,c.millTileHighlight);
  for(const [x,w] of [[49,21],[113,20]]) {
    rect(g,x,97,w,2,c.millBoard);rect(g,x+2,97,w-4,1,c.millGrain);
  }
  for(const window of millWindows)drawMillWindow(g,window);
  bambooPolygon(g,[[83,100],[109,100],[108,126],[84,126]],c.millTimber);
  bambooPolygon(g,[[87,104],[105,104],[104,124],[87,124]],c.millBoard);
  rect(g,86,100,20,2,c.millGrain);rect(g,89,103,14,3,c.millDeep);
  for(const x of [91,96,101])rect(g,x,106,1,17,c.millTimber);
  rect(g,88,117,15,1,c.millGrain);px(g,101,114,c.millGrainGold);
  rect(g,80,125,32,2,c.millStoneDark);rect(g,78,127,37,2,c.millPath);
  rect(g,79,127,32,1,c.millStoneLit);
  rect(g,119,117,11,8,c.millBoard);rect(g,120,116,9,2,c.millGrain);
  for(const x of [121,124,127])px(g,x,121,c.millTimber);
  // Axle socket and timber bearing connected directly to the mill wall.
  rect(g,139,103,9,14,c.millTimber);rect(g,141,104,5,10,c.millTin);
}

function drawMillWheel(g,angle=0) {
  const c=PAL,[x,y]=millWheelCenter,r=19;
  rect(g,141,106,x-138,7,c.millTimber);
  townPixelLine(g,143,107,x+3,108,c.millGrain);
  const spokes=Array.from({length:12},(_,i)=>{
    const a=i*TAU/12+angle,dx=Math.cos(a),dy=Math.sin(a);
    return {x:x+dx*r,y:y+dy*r,dx,dy};
  });
  const ring=(ox,oy,color)=>{
    for(const [i,a] of spokes.entries()){
      const b=spokes[(i+1)%spokes.length];
      townPixelLine(g,a.x+ox,a.y+oy,b.x+ox,b.y+oy,color);
    }
  };
  ring(4,-3,c.millTimber);
  ring(3,-2,c.millTileShade);
  for(const spoke of spokes) {
    const {x:a,y:b,dx,dy}=spoke,tx=-dy*3,ty=dx*3;
    bambooPolygon(g,[[a-tx,b-ty],[a+tx,b+ty],[a+tx+4,b+ty-3],[a-tx+4,b-ty-3]],c.millTimber);
    townPixelLine(g,a-tx+1,b-ty-1,a+tx+2,b+ty-1,c.millGrain);
  }
  ring(0,0,c.millBoard);
  for(let i=0;i<spokes.length;i+=2) {
    const a=spokes[i];
    townPixelLine(g,x,y,x+a.dx*(r-1),y+a.dy*(r-1),c.millTimber);
    townPixelLine(g,x+1,y-1,a.x+a.dy,a.y-a.dx,c.millGrain);
    px(g,a.x,a.y,c.millGrainGold);
  }
  pixCircle(g,x,y,5,c.millTimber);pixCircle(g,x,y,3,c.millIron);px(g,x-1,y-1,c.millStoneLit);
}

function millBridgeLeft(y){return lerp(89,104,(y-millBridgeFar)/(millBridgeNear-millBridgeFar));}
function millBridgeRight(y){return lerp(124,145,(y-millBridgeFar)/(millBridgeNear-millBridgeFar));}
const millRailPosts=[129,138,150];
const millBridgeRails=[millBridgeLeft,millBridgeRight];
const millBridgeMasks=[];
const millRailScratch=makeCanvas(1,1);

function millRailY(y) {
  return lerp(122,141,(y-129)/21);
}

function drawMillRailPost(g,side,y) {
  const c=PAL,x=side(y);
  rect(g,x-1,y-9,3,10,c.millTimber);
  rect(g,x,y-9,1,8,c.millBoard);
  px(g,x,y-9,c.millGrain);
}

function drawMillRailPart(g,side,start,end) {
  const c=PAL;
  townPixelLine(g,side(start),millRailY(start)+1,side(end),millRailY(end)+1,c.millBoard);
  townPixelLine(g,side(start),millRailY(start),side(end),millRailY(end),c.millGrain);
}

function drawMillBridgeRails(g) {
  for(const side of millBridgeRails){
    for(const y of millRailPosts)drawMillRailPost(g,side,y);
    for(let start=129;start<150;start+=4)drawMillRailPart(g,side,start,Math.min(150,start+4));
  }
}

function millBridgeForeground(pet,box) {
  if(millBridgeMasks.length===0){
    const add=(depth,draw)=>{
      const left=85,top=118,layer=makeCanvas(64,34);
      millBridgeMasks.push(drawPetOccluder(millRailScratch.g,layer,left,top,depth,g=>{
        g.translate(-left,-top);draw(g);g.translate(left,top);
      }));
    };
    for(const side of millBridgeRails){
      for(const y of millRailPosts)add(y,g=>drawMillRailPost(g,side,y));
      for(let start=129;start<150;start+=4){
        const end=Math.min(150,start+4);
        add(end,g=>drawMillRailPart(g,side,start,end));
      }
    }
  }
  return millBridgeMasks.filter(mask=>pet.y<mask.depth&&petMaskIntersects(mask,box));
}

function drawMillBridgeSnow(g,cover) {
  if(cover<.06)return;
  const snow=PAL.farmSnow,shade=PAL.farmSnowSlope;
  for(let y=millBridgeFar;y<=millBridgeNear;y++){
    const reach=Math.round(smooth01((cover-.15)/.72)*(3.8+Math.sin(y*.53)*1.9));
    if(reach>0){
      rect(g,Math.ceil(millBridgeLeft(y))+1,y,reach,1,y%4===0?shade:snow);
      rect(g,Math.floor(millBridgeRight(y))-reach,y,reach,1,y%3===0?shade:snow);
      if(cover>.6&&y%4===0)rect(g,Math.round(lerp(millBridgeLeft(y),millBridgeRight(y),.68)),y,reach,1,shade);
    }
  }
  for(const side of millBridgeRails) {
    for(const y of millRailPosts)seasonSnowLedge(g,Math.round(side(y))-1,y-10,4,2,cover,snow,shade);
    for(let y=130;y<=150;y++)if(cover>.22+.17*Math.sin(y*1.3))
      px(g,side(y),millRailY(y)-1,y%3?snow:shade);
  }
}

function drawMillFootbridge(g) {
  const c=PAL,left=millBridgeLeft,right=millBridgeRight;
  for(const [x,y] of [[left(130),130],[right(130),130],[left(150),150],[right(150),150]]){
    rect(g,x,y-1,3,6,c.millTimber);rect(g,x+1,y,1,4,c.millBoard);
  }
  bambooPolygon(g,[[left(128),128],[right(128),128],[right(151),151],[left(151),151]],c.millBoard);
  for(let y=129;y<151;y+=3){
    rect(g,left(y),y,right(y)-left(y),1,c.millTimber);
    rect(g,left(y)+3,y+1,right(y)-left(y)-6,1,c.millGrain);
    px(g,left(y)+2,y+1,c.millTileShade);px(g,right(y)-3,y+1,c.millTileShade);
  }
  rect(g,left(151),151,right(151)-left(151),3,c.millTimber);
  drawMillBridgeRails(g);
}

function drawMillQuay(g) {
  const c=PAL;
  bambooPolygon(g,[[27,115],[140,115],[148,121],[144,129],[130,133],[48,135],[30,130]],c.millStoneDark);
  bambooPolygon(g,[[29,117],[139,116],[145,123],[134,129],[48,132],[31,127]],c.millSill);
  for(let i=0;i<13;i++){
    const x=33+i*8,y=126+Math.round(Math.sin(i*.7)*2.2);
    rect(g,x,y,5+i%3,2,i%3?c.millStoneLit:c.millShore);
    if(i%2===0)rect(g,x+2,y+2,5,1,c.millTurfShade);
  }
  townPixelLine(g,30,130,48,134,c.millMud);townPixelLine(g,48,134,128,133,c.millMud);
}

function drawMillGateFrame(g) {
  const c=PAL;
  for(const [x,y] of [[191,143],[211,143]])drawMillStone(g,x,y,10,6);
  for(const x of [189,211]){
    rect(g,x,119,5,24,c.millTimber);rect(g,x+1,120,2,20,c.millBoard);
    rect(g,x+1,122,3,2,c.millTin);px(g,x+2,122,c.millStoneLit);
  }
  rect(g,187,117,31,5,c.millTimber);rect(g,188,117,29,1,c.millGrain);
}

function drawMillGateMechanism(g,pull=0) {
  const c=PAL;
  const y=132-Math.round(pull*7);
  rect(g,194,y,17,9,c.millBoard);
  rect(g,194,y,17,2,c.millTin);
  for(const x of [197,202,207])rect(g,x,y+2,1,7,c.millTimber);
  rect(g,194,y+7,17,1,c.millGrain);rect(g,201,120,2,y-119,c.millIron);
  for(let yy=123;yy<y;yy+=2)px(g,202,yy,c.millStoneLit);
  townPixelLine(g,201,121,217+pull*3,126+pull*7,c.millTimber);
  rect(g,214+pull*3,126+pull*7,7,3,c.millGrain);
}

function drawMillGate(g,pull=0) {
  drawMillGateFrame(g);
  drawMillGateMechanism(g,pull);
}

function drawMillBench(g) {
  const c=PAL;
  g.save();g.translate(millBenchOffset,0);
  for(const [x,y] of [[59,158],[103,158],[55,163],[104,163]]) {
    rect(g,x,y-12,3,12,c.millTimber);rect(g,x+1,y-11,1,10,c.millBoard);
  }
  rect(g,57,141,47,6,c.millTimber);rect(g,58,141,45,1,c.millGrain);
  for(const x of [58,102])px(g,x,144,c.millGrainGold);
  bambooPolygon(g,[[52,153],[109,153],[104,147],[57,147]],c.millBoard);
  townPixelLine(g,55,150,107,150,c.millGrain);
  rect(g,52,153,57,3,c.millTimber);
  rect(g,53,153,54,1,c.millGrain);
  g.restore();
}

function drawMillSacks(g) {
  const c=PAL;
  bambooPolygon(g,[[269,153],[307,153],[302,147],[273,147]],c.millBoard);
  rect(g,269,153,38,3,c.millTimber);rect(g,270,153,36,1,c.millGrain);
  for(const [i,[x,y,w,h]] of [[278,147,15,15],[297,149,17,17],[286,153,17,14]].entries()) {
    bambooPolygon(g,[[x-w*.5,y-1],[x-w*.45,y-h*.64],[x-4,y-h+2],[x-3,y-h],[x+4,y-h],
      [x+w*.43,y-h*.56],[x+w*.48,y-2],[x+w*.25,y+1],[x-w*.29,y+1]],c.millTimber);
    bambooPolygon(g,[[x-w*.42,y-2],[x-w*.32,y-h*.61],[x-3,y-h+2],[x+3,y-h+2],[x+w*.35,y-h*.53],
      [x+w*.38,y-2],[x+w*.21,y-1],[x-w*.22,y-1]],c.millSack);
    townPixelLine(g,x-3,y-h+4,x+4,y-h+4,c.millGrain);
    townPixelLine(g,x-3,y-h+6,x-4,y-3,c.millCanvas);
    townPixelLine(g,x+w*.33,y-h*.49,x+w*.35,y-2,c.millGrainGold);
    rect(g,x-3,y-6,7,2,i%2?c.millLeaf:c.millBrick);
    px(g,x,y-5,c.millCanvas);
  }
}

function drawMillFeedBasket(g) {
  const c=PAL,[x,y]=millFeedBasket;
  drawMillStone(g,x,y+2,18,4);
  farmOval(g,x,y-5,7,3,c.millTimber);
  bambooPolygon(g,[[x-7,y-5],[x+7,y-5],[x+5,y+1],[x-4,y+1]],c.millBoard);
  for(const dy of [-4,-2,0])rect(g,x-5+Math.max(0,dy/2),y+dy,10,1,c.millGrain);
  farmOval(g,x,y-6,6,2,c.millGrainGold);
  for(const [dx,dy] of [[-3,-6],[-1,-5],[1,-7],[2,-6],[4,-5]])px(g,x+dx,y+dy,c.millCanvas);
  townPixelLine(g,x+3,y-5,x+10,y-10,c.millTimber);
  rect(g,x+8,y-10,3,1,c.millGrain);
}
