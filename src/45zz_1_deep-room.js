'use strict';

const deepTorchDock=[84,130],deepSampleSlot=[217,123],deepCableHub=[62,154];
const deepGuideOffset=[45,18];
const deepDroneButton=[290,121];

function drawDeepTorch(g,x,y,angle=0) {
  const c=PAL;
  g.save();g.translate(Math.round(x),Math.round(y));g.rotate(angle);
  rect(g,-5,-2,10,4,c.deepHull);
  rect(g,-5,-1,7,2,c.deepOchre);rect(g,-4,-2,5,1,c.deepPaper);
  rect(g,2,-3,3,6,c.deepTool);rect(g,4,-2,2,4,c.deepLamp);
  px(g,-2,-2,c.deepCopper);
  g.restore();
}

function drawDeepDivingCabinet(g,stowed=true) {
  const c=PAL;
  for(const x of [57,85]){
    rect(g,x,136,4,5,c.deepHull);rect(g,x+1,137,2,3,c.deepSteel);
  }
  bambooPolygon(g,[[51,106],[57,111],[57,137],[51,132]],c.deepHull);
  rect(g,57,109,34,29,c.deepPanel);
  bambooPolygon(g,[[51,106],[55,102],[84,102],[92,107],[90,111],[57,111]],c.deepSteel);
  townPixelLine(g,55,105,87,105,c.deepTrim);
  rect(g,59,112,16,22,c.deepHull);
  rect(g,76,112,13,22,c.deepGrate);
  rect(g,59,135,30,1,c.deepBolt);
  for(const y of [115,123,130])rect(g,53,y,2,1,c.deepTool);
  rect(g,61,113,12,1,c.deepTool);px(g,67,114,c.deepPaper);
  bambooPolygon(g,[[63,116],[66,115],[69,115],[72,117],[74,124],[71,125],
    [70,121],[70,132],[67,132],[67,125],[66,132],[63,132],[63,122],[60,124],[59,122]],c.deepBook);
  townPixelLine(g,67,116,67,124,c.deepSeatLit);
  rect(g,63,118,2,5,c.deepOchre);px(g,70,120,c.deepPaper);
  farmOval(g,82,117,5,4,c.deepOchre);
  farmOval(g,83,117,3,2,c.deepHull);
  farmOval(g,83,117,2,1,c.deepGlass);
  rect(g,77,121,10,1,c.deepPaper);
  rect(g,77,124,11,1,c.deepSteel);
  rect(g,79,129,10,4,c.deepHull);rect(g,79,132,10,1,c.deepTrim);
  if(stowed)drawDeepTorch(g,...deepTorchDock);
}

function drawDeepGuide(g,page=0,turn=0) {
  const c=PAL;
  g.save();g.translate(...deepGuideOffset);
  for(const x of [185,208]){
    rect(g,x,145,4,6,c.deepGrate);rect(g,x+1,145,2,5,c.deepTool);
  }
  bambooPolygon(g,[[176,142],[183,133],[209,133],[216,142],[213,146],[178,146]],c.deepBook);
  rect(g,178,144,35,2,c.deepHull);
  px(g,179,145,c.deepTrim);px(g,211,145,c.deepTrim);
  g.translate(0,5);
  bambooPolygon(g,[[179,137],[184,129],[196,129],[197,137],[208,129],[213,137],[210,139],[183,139]],c.deepCopper);
  bambooPolygon(g,[[181,137],[185,128],[195,129],[197,132],[198,129],[208,128],[212,136],[207,137],[197,138]],c.deepPaper);
  townPixelLine(g,197,130,197,137,c.deepOchre);
  for(const [x,y,w] of [[186,130,6],[184,135,9],[200,130,6],[200,136,8]])rect(g,x,y,w,1,c.deepOchre);
  if(page===0){
    farmOval(g,202,132,3,1,c.deepStripe);
    for(const x of [201,203,205])px(g,x,134,c.deepStripe);
  }else{
    bambooPolygon(g,[[200,133],[202,131],[204,132],[207,130],[206,133],[203,134]],c.deepBlue);
    px(g,208,133,c.deepBlue);
  }
  if(turn>.001){
    const rise=Math.round(turn*9);
    bambooPolygon(g,[[197,130],[203-turn*13,128-rise],[209-turn*16,132-rise],[197,137]],c.deepLamp);
    townPixelLine(g,197,130,203-turn*13,128-rise,c.deepOchre);
  }
  g.restore();
}

function drawDeepSampleBottle(g,x,y,kind=0) {
  const c=PAL,content=[c.deepSilt,c.deepCoral,c.deepOrange][kind];
  rect(g,x-3,y-4,7,2,c.deepHull);
  bambooPolygon(g,[[x-2,y-3],[x+3,y-3],[x+4,y],[x+4,y+5],[x-4,y+5],[x-4,y]],c.deepGlass);
  rect(g,x-3,y+2,6,2,content);
  px(g,x-2,y+1,content);
  rect(g,x-3,y,1,4,c.deepLampCool);
  rect(g,x-3,y+5,7,1,c.deepGrate);
  rect(g,x-2,y-4,5,1,c.deepOchre);
}

function drawDeepSampleRack(g,stowed=true) {
  const c=PAL;
  for(const x of [200,230]){
    rect(g,x,109,3,21,c.deepHull);rect(g,x+1,110,1,17,c.deepSteel);
    px(g,x+1,111,c.deepTrim);px(g,x+1,127,c.deepTrim);
  }
  bambooPolygon(g,[[195,112],[201,108],[232,108],[236,112],[233,115],[197,115]],c.deepSteel);
  for(const [x,y,kind] of [[204,106,1],[214,105,2],[225,106,1]])drawDeepSampleBottle(g,x,y,kind);
  rect(g,197,113,36,2,c.deepPanel);rect(g,197,113,36,1,c.deepTrim);
  bambooPolygon(g,[[205,128],[210,123],[229,123],[234,128],[232,131],[207,131]],c.deepSteel);
  townPixelLine(g,204,119,207,127,c.deepTool);
  townPixelLine(g,231,118,232,127,c.deepTool);
  rect(g,210,126,15,2,c.deepHull);
  if(stowed)drawDeepSampleBottle(g,...deepSampleSlot);
  rect(g,207,129,25,2,c.deepPanel);rect(g,208,129,23,1,c.deepTrim);
}

function drawDeepCableCart(g,rotation=0) {
  const c=PAL;
  farmOval(g,47,172,4,3,c.deepHull);farmOval(g,75,172,4,3,c.deepHull);
  for(const x of [47,75])farmOval(g,x,172,2,1,c.deepSteel);
  for(const x of [45,74]){
    rect(g,x,161,4,11,c.deepTool);rect(g,x,163,1,9,c.deepHull);
  }
  bambooPolygon(g,[[41,163],[48,158],[80,158],[84,163],[80,167],[44,167]],c.deepGrate);
  townPixelLine(g,44,163,82,163,c.deepTool);
  townPixelLine(g,45,159,39,150,c.deepSteel);
  townPixelLine(g,39,150,43,148,c.deepTrim);
  bambooPolygon(g,[[49,157],[53,149],[59,149],[57,159]],c.deepCopper);
  sceneReel(g,...deepCableHub,10,rotation,[c.deepHull,c.deepOchre,c.deepTool],4);
  farmOval(g,...deepCableHub,4,2,c.deepCopper);
  const [x,y]=deepCrankPoint(rotation);
  townPixelLine(g,...deepCableHub,x,y,c.deepPaper);
  rect(g,x-1,y-1,3,2,c.deepCopper);
  rect(g,72,154,10,9,c.deepBook);
  rect(g,73,153,8,2,c.deepSeatLit);rect(g,75,151,4,2,c.deepTool);
  rect(g,72,157,10,1,c.deepHull);px(g,77,157,c.deepPaper);
}

function deepCrankPoint(angle) {
  return [deepCableHub[0]+Math.round(5*Math.cos(angle)),deepCableHub[1]+Math.round(4*Math.sin(angle))];
}

const deepRoomProps=[
  {id:'deepGear',y:141,shadow:[72,138,22,3],block:{x:52,y:132,w:39,h:7},paint:drawDeepDivingCabinet},
  {id:'deepGuide',y:170,shadow:[242,169,21,3],block:{x:222,y:160,w:39,h:8},paint:drawDeepGuide},
  {id:'deepSamples',y:132,paint:drawDeepSampleRack},
  {id:'deepCart',y:173,shadow:[62,172,25,3],block:{x:45,y:164,w:36,h:7},paint:drawDeepCableCart},
];

function deepPropAction(id,name,prop) {
  return scenePlayMoment(id,name,(x,y)=>sceneWorkshopCasterHit(DEEP_TUNNEL,prop.id,x,y),g=>prop.paint(g));
}

function drawDeepVent(g,angle=0,power=0) {
  const c=PAL;
  bambooPolygon(g,deepBevel(142,29,178,39,2),c.deepPanel);
  rect(g,145,31,30,6,c.deepHull);
  for(const x of [152,166]){
    for(let i=0;i<3;i++){
      const a=angle+i*TAU/3;
      townPixelLine(g,x,34,x+Math.cos(a)*4,34+Math.sin(a)*2,power>.2?c.deepTrim:c.deepTool);
    }
    px(g,x,34,c.deepSteel);
  }
  for(let x=147;x<=170;x+=4)rect(g,x,31,1,6,c.deepGrate);
  rect(g,145,31,28,1,c.deepSteel);rect(g,145,37,28,1,c.deepHull);
  px(g,174,34,power>.17?c.deepLampCool:c.deepLampOff);
}
