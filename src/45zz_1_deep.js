'use strict';

const deepBack=[72,43,248,118],deepEye=[160,80];
const deepRecordPad=[264,134];
const deepBenchOffset=[7,7];
const deepSeats=sceneBenchSeats('deepBench',[126,153],148,164);

function deepProject(x,y,scale) {
  const [cx,cy]=deepEye;
  return [Math.round(cx+(x-cx)*scale),Math.round(cy+(y-cy)*scale)];
}

function deepSidePoint(side,x,y) {
  return deepProject(side===0?deepBack[0]:deepBack[2],y,(deepEye[0]-x)/(deepEye[0]-deepBack[0]));
}

function deepBevel(x0,y0,x1,y1,r) {
  return [[x0+r,y0],[x1-r,y0],[x1,y0+r],[x1,y1-r],[x1-r,y1],[x0+r,y1],[x0,y1-r],[x0,y0+r]];
}

const deepSideBevel=(side,x0,y0,x1,y1,r)=>
  deepBevel(x0,y0,x1,y1,r).map(([x,y])=>deepSidePoint(side,x,y));
const deepPanes=[deepSideBevel(0,12,51,62,106,4),deepBevel(82,51,238,106,6),deepSideBevel(1,12,51,62,106,4)];
const deepView=scenePolygonClip(deepPanes);
const deepFloor=[[0,149],[72,117],[248,117],[320,149],[320,H],[0,H]];
const deepFloorClip=scenePolygonClip([deepFloor]);
const deepNearLamp=shape=>shape.map(([x,y])=>deepProject(x,y,1.26));
const deepLampHousings=[
  deepSideBevel(0,18,36,49,42,2),deepNearLamp(deepBevel(95,29,134,38,3)),
  deepBevel(186,29,225,38,3),deepSideBevel(1,18,36,49,42,2),
];
const deepLampLenses=[
  deepSideBevel(0,21,37,46,41,1),deepNearLamp(deepBevel(99,31,130,35,1)),
  deepBevel(190,31,221,35,1),deepSideBevel(1,21,37,46,41,1),
];
const deepLampHit=scenePolygonClip(deepLampHousings);
const deepLampCenters=deepLampLenses.map(lens=>lens.reduce(([cx,cy],[x,y])=>
  [cx+x/lens.length,cy+y/lens.length],[0,0]));
const deepHitContext=makeCanvas(1,1).g;

function drawDeepHullLights(g,level) {
  const c=PAL;
  for(let i=0;i<deepLampHousings.length;i++){
    const fitting=deepLampHousings[i],lens=deepLampLenses[i];
    bambooPolygon(g,fitting,c.deepGrate);
    bambooPolygon(g,lens,level>.55?c.deepLamp:level>.18?c.deepLampCool:c.deepLampOff);
    if(level>.55)townPixelLine(g,...lens[0],...lens[1],c.deepLampCool);
  }
}

function drawDeepSeascape(g,R) {
  const c=PAL;
  const depthTones=[c.deepSeaLow,c.deepWater,c.deepSeaMid,c.deepSeaHigh,c.deepSeaGlow];
  const rayHeads=[[41,10,30],[114,13,38],[220,10,-36],[289,11,-24]];
  rect(g,0,0,W,H,c.deepSeaLow);
  for(let y=21;y<131;y++){
    const depth=clamp((y-25)/104,0,1);
    const shafts=rayHeads.map(([x,w,lean])=>[x+lean*depth,w*(.55+depth)*.95]);
    for(let x=0;x<W;x+=2){
      let strength=2.66*(1-depth)+.28*Math.sin(x*.017+y*.021);
      for(const [center,spread] of shafts){
        const radius=Math.abs(x-center)/spread;
        if(radius<1.8)strength+=Math.exp(-radius*radius)*1.26*(1-depth);
      }
      const tone=clamp(Math.floor(strength+R()*.53),0,4);
      if(tone)rect(g,x,y,2,1,depthTones[tone]);
    }
  }
  sceneRidge(g,[[0,84],[31,75],[50,79],[72,92],[105,97],[145,90],[181,96],[219,85],
    [254,78],[290,82],[320,76]],142,c.deepFishDark);
  sceneRidge(g,[[0,105],[21,92],[45,98],[58,89],[72,101],[103,109],[142,110],[168,102],
    [184,115],[213,108],[239,91],[270,98],[292,86],[320,92]],142,c.deepReef);
  for(const [x,y,w] of [[19,96,21],[61,98,27],[133,108,28],[179,111,26],[237,96,25],[292,95,31]]){
    for(let i=0;i<12;i++){
      const xx=x+(R()-.5)*w,yy=y+R()*15;
      rect(g,xx,yy,1+Math.round(R()*2),1,i%3?c.deepFishDark:c.deepKelp);
    }
  }
  for(const [x,y,w,h] of [[17,120,33,19],[51,115,30,17],[105,120,42,13],[163,121,29,10],
    [214,121,36,15],[265,113,42,25],[307,114,35,20]]){
    bambooPolygon(g,[[x-w/2,y+6],[x-w*.39,y-h*.5],[x-w*.12,y-h],[x+w*.21,y-h*.83],[x+w*.47,y-1],[x+w*.41,y+7]],c.deepVoid);
    bambooPolygon(g,[[x-w*.39,y-h*.5],[x-w*.12,y-h],[x+w*.21,y-h*.83],[x+w*.34,y-h*.31],[x,y-h*.48]],c.deepReef);
    townPixelLine(g,x-w*.26,y-h*.65,x-w*.13,y-h,c.deepKelp);
    townPixelLine(g,x-w*.03,y-h*.74,x+w*.19,y-h*.64,c.deepKelp);
  }
  for(const [x,start,h] of [[8,124,24],[26,117,34],[53,116,26],[65,111,20],[92,112,16],
    [115,120,13],[173,117,16],[216,118,21],[232,116,23],[266,121,27],[286,119,19],[316,124,32]]){
    const phase=x*.43;
    let last=[x,start];
    for(let i=1;i<=h;i++){
      const xx=x+Math.sin(i*.15+phase)*i*.18,y=start-i;
      townPixelLine(g,...last,xx,y,c.deepKelp);
      last=[xx,y];
      if(i%5!==2)continue;
      const dx=i%2?-1:1,len=3+(i<h*.72?2:0);
      bambooPolygon(g,[[xx,y+1],[xx+dx*2,y-3],[xx+dx*len,y-4],[xx+dx*(len-1),y-1]],c.deepKelpLit);
      px(g,xx+dx*2,y-2,c.deepKelp);
    }
  }
  for(const [x,y,color] of [[45,115,c.deepCoral],[102,111,c.deepKelpLit],[212,114,c.deepCoral],[274,109,c.deepRose],[302,118,c.deepKelpLit]]){
    for(const dx of [-6,-3,1,4,7]){
      const top=y-5-(Math.abs(dx)%4)*2,join=y-4;
      townPixelLine(g,x,y,x+dx*.6,join,color);
      townPixelLine(g,x+dx*.6,join,x+dx,top,color);
      px(g,x+dx,top-1,c.deepGlass);
    }
  }
  for(let i=0;i<108;i++){
    const x=R()*W,y=32+R()*95;
    px(g,x,y,i%12===0?c.deepGlass:i%2?c.deepFar:c.deepCurrent);
  }
}

function drawDeepFloor(g,R) {
  const c=PAL;
  bambooPolygon(g,deepFloor,c.deepFloor);
  g.save();g.clip(deepFloorClip);
  for(let y=118;y<H;y++){
    const fade=(y-118)/62;
    const back=.88*(1-smooth01(fade*2.7));
    for(let x=0;x<W;x+=2){
      if(R()<back)rect(g,x,y,2,1,c.deepWall);
    }
    for(let i=0;i<43;i++){
      const x=R()*W;
      if(R()<.13+fade*.2)rect(g,x,y,R()>.92?3:1,1,fade>.46?c.deepFloorNear:c.deepFloor);
    }
  }
  for(const [left,right] of [[96,104],[216,224]]){
    const floorPoint=(x,depth)=>deepProject(x,118,depth);
    const grate=(a,b,back,front,color)=>bambooPolygon(g,[
      floorPoint(a,back),floorPoint(b,back),floorPoint(b,front),floorPoint(a,front),
    ],color);
    grate(left,right,2.01,2.30,c.deepFloorEdge);
    grate(left+.8,right-.8,2.035,2.265,c.deepHull);
    for(const depth of [2.06,2.11,2.165,2.225]){
      townPixelLine(g,...floorPoint(left+1,depth),...floorPoint(right-1,depth),c.deepBeam);
    }
    townPixelLine(g,...floorPoint(left,2.30),...floorPoint(right,2.30),c.deepSteel);
  }
  g.restore();
}

function drawDeepCeiling(g) {
  const c=PAL;
  const [x0,y0,x1]=deepBack;
  bambooPolygon(g,[[0,0],[W,0],[W,13],[x1,y0],[x0,y0],[0,13]],c.deepHull);
  bambooPolygon(g,[[48,0],[272,0],[220,28],[100,28]],c.deepPanel);
  bambooPolygon(g,[[54,0],[266,0],[225,25],[95,25]],c.deepGrate);
  for(const scale of [1.36,1.76]){
    const [a,y]=deepProject(x0,42,scale),[b]=deepProject(x1,42,scale);
    rect(g,a,y,b-a,4,c.deepPanel);
    rect(g,a,y,b-a,1,c.deepBeam);rect(g,a,y+3,b-a,1,c.deepHull);
    for(const side of [0,1]){
      const outer=deepProject(side?x1:x0,42,scale),inner=deepProject(side?x1-9:x0+9,42,scale);
      townPixelLine(g,...outer,...inner,c.deepSteel);
    }
  }
  for(const x of [133,187]){
    townPixelLine(g,...deepProject(x,42,1.0),...deepProject(x,42,2.15),c.deepWall);
    townPixelLine(g,...deepProject(x+2,42,1.0),...deepProject(x+2,42,2.15),c.deepPanel);
  }
  rect(g,x0,39,x1-x0,4,c.deepBeam);
  rect(g,x0,40,x1-x0,1,c.deepTrim);
  drawDeepVent(g);
  drawDeepHullLights(g,0);
}

function drawDeepFrames(g) {
  const c=PAL;
  for(const [shape,inset] of [
    [deepSideBevel(0,7,46,68,111,5),deepSideBevel(0,9,48,66,109,4)],
    [deepBevel(76,45,244,112,8),deepBevel(79,48,241,109,7)],
    [deepSideBevel(1,7,46,68,111,5),deepSideBevel(1,9,48,66,109,4)],
  ]){
    bambooPolygon(g,shape,c.deepHull);bambooPolygon(g,inset,c.deepSteel);
  }
  for(const side of [0,1]){
    const a=deepSidePoint(side,0,118),b=deepSidePoint(side,72,118);
    const p=deepSidePoint(side,0,112),q=deepSidePoint(side,72,112);
    bambooPolygon(g,[a,b,q,p],c.deepFloorEdge);
    townPixelLine(g,...p,...q,c.deepSteel);
    for(const x of [6,66]){
      const [a,y]=deepSidePoint(side,x,113);
      rect(g,a-1,y,3,2,c.deepTrim);
    }
  }
  rect(g,72,113,176,5,c.deepFloorEdge);rect(g,72,113,176,1,c.deepSteel);
  for(const x of [69,245]){
    rect(g,x,41,6,78,c.deepHull);rect(g,x+1,42,2,75,c.deepSteel);
    for(const y of [45,69,95,113])px(g,x+2,y,c.deepTrim);
  }
}

function drawDeepConsole(g,level=0,t=0,patrolling=false,fest='none') {
  const c=PAL;
  const [padX,padY]=deepRecordPad;
  bambooPolygon(g,[[250,117],[261,123],[261,144],[250,139]],c.deepHull);
  bambooPolygon(g,[[251,120],[259,125],[259,139],[251,135]],c.deepGrate);
  townPixelLine(g,251,120,259,125,c.deepSteel);
  townPixelLine(g,251,122,251,134,c.deepBeam);
  for(const y of [129,132])townPixelLine(g,253,y,257,y+2,c.deepHull);
  townPixelLine(g,251,136,259,140,c.deepBolt);
  bambooPolygon(g,[[250,137],[260,142],[260,144],[251,140]],c.deepHull);
  bambooPolygon(g,[[260,123],[296,123],[296,140],[293,144],[260,144]],c.deepPanel);
  rect(g,261,141,31,3,c.deepHull);rect(g,264,132,28,1,c.deepSteel);
  for(const x of [271,275,279])rect(g,x,135,2,4,c.deepGrate);
  for(const x of [263,290]){px(g,x,137,c.deepTrim);px(g,x,140,c.deepBolt);}
  rect(g,263,143,7,2,c.deepGrate);rect(g,284,143,7,2,c.deepGrate);
  bambooPolygon(g,[[246,116],[283,113],[298,122],[295,126],[257,126]],c.deepBeam);
  bambooPolygon(g,[[250,116],[282,114],[293,121],[258,122]],c.deepSteel);
  townPixelLine(g,258,125,295,125,c.deepHull);
  for(const [x,y] of [[259,119],[263,118],[284,120],[288,120]])px(g,x,y,c.deepGrate);
  for(const [x,y] of [[263,119],[282,119]])px(g,x,y,c.deepLampCool);
  const [buttonX,buttonY]=deepDroneButton;
  rect(g,buttonX-3,buttonY-2,6,3,c.deepHull);
  rect(g,buttonX-2,buttonY-1,4,1,patrolling?c.deepLampCool:c.deepBook);
  bambooPolygon(g,[[259,95],[285,94],[290,96],[290,113],[263,116],[258,113]],c.deepHull);
  bambooPolygon(g,[[259,95],[285,94],[287,96],[286,112],[262,114],[259,112]],c.deepBeam);
  const screenY=x=>99-Math.floor((x-263)/9);
  const holiday=sceneFestivalColors[fest];
  for(let x=262;x<=284;x++){
    const y=screenY(x);
    rect(g,x,y,1,11,c.deepVoid);
    px(g,x,y+8,c.deepReef);
    if(x%6===0)rect(g,x,y+1,1,8,c.deepReef);
    if(x<264||x>282)continue;
    const hum=level*(Math.sin(x*.85-t*4)*1.5+Math.sin(x*1.74-t*2.4));
    px(g,x,y+5+Math.round(hum),holiday?holiday[0]:level>.16?c.deepLampCool:c.deepKelp);
  }
  if(holiday){
    const [ink,dark,lit]=holiday;
    const sweep=263+Math.floor(t*8)%20;
    rect(g,sweep,screenY(sweep)+1,1,8,ink);
    rect(g,265,101,9,7,c.deepVoid);
    sceneFestivalMark(g,269,104,fest,1,lit);
    rect(g,277,100,5,2,dark);
    px(g,277,100,lit);
  }
  px(g,261,112,c.deepTrim);px(g,285,109,c.deepTrim);
  rect(g,padX-4,padY-2,8,4,c.deepHull);
  rect(g,padX-3,padY-1,6,2,level>.5?c.deepLamp:c.deepAmber);
}

function drawDeepValve(g,angle=0) {
  const c=PAL;
  rect(g,31,103,10,33,c.deepGrate);rect(g,33,102,5,32,c.deepSteel);
  rect(g,27,131,19,7,c.deepHull);rect(g,28,131,16,2,c.deepBeam);
  for(const y of [104,122]){
    rect(g,29,y,14,5,c.deepPanel);rect(g,30,y,11,1,c.deepTrim);
  }
  sceneReel(g,43,114,8,angle,[c.deepGrate,c.deepRed,c.deepAmber],4);
  rect(g,40,113,5,3,c.deepHull);
}

function drawDeepBench(g) {
  const c=PAL;
  g.save();g.translate(...deepBenchOffset);
  for(const x of [106,154]){
    bambooPolygon(g,[[x,141],[x+5,142],[x+6,150],[x+2,152],[x-1,150]],c.deepGrate);
    rect(g,x+1,144,2,6,c.deepSteel);
    rect(g,x-2,150,10,2,c.deepPanel);
  }
  bambooPolygon(g,[[98,138],[103,125],[108,123],[157,123],[163,126],[167,138]],c.deepHull);
  for(const x of [105,132]){
    bambooPolygon(g,[[x-1,136],[x+1,126],[x+23,126],[x+26,136]],c.deepSeat);
    rect(g,x+2,126,21,1,c.deepSeatLit);
  }
  bambooPolygon(g,[[96,141],[102,135],[162,135],[170,141],[166,145],[101,145]],c.deepWall);
  for(const x of [102,133]){
    bambooPolygon(g,[[x,141],[x+3,136],[x+25,136],[x+30,141],[x+28,143],[x+1,143]],c.deepSeat);
    rect(g,x+3,141,24,1,c.deepSeatLit);
  }
  rect(g,100,144,67,2,c.deepGrate);
  for(const [x,arm] of [[97,100],[165,168]]){
    townPixelLine(g,x,132,arm,141,c.deepSteel);
    rect(g,arm-1,132,4,2,c.deepTrim);
  }
  g.restore();
}

function paintDeepTunnel(g,R,_dry,only) {
  const c=PAL;
  if(only==='deepConsole'){drawDeepConsole(g);return;}
  if(only==='deepValve'){drawDeepValve(g);return;}
  if(only==='deepBench'){drawDeepBench(g);return;}
  const prop=deepRoomProps.find(item=>item.id===only);
  if(prop){prop.paint(g);return;}
  if(only&&only!=='mask')return;
  rect(g,0,0,W,H,c.deepWall);
  for(const side of [0,1]){
    const wall=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]].map(([x,y])=>deepSidePoint(side,x,y));
    bambooPolygon(g,wall(0,72,42,118),c.deepPanel);
    bambooPolygon(g,wall(0,72,106,118),c.deepBeam);
    const seamA=deepSidePoint(side,0,114),seamB=deepSidePoint(side,72,114);
    townPixelLine(g,...seamA,...seamB,c.deepTrim);
    const capA=deepSidePoint(side,4,45),capB=deepSidePoint(side,4,115);
    townPixelLine(g,...capA,...capB,c.deepGrate);
  }
  drawDeepFloor(g,R);drawDeepFrames(g);drawDeepCeiling(g);
  g.save();g.clip(deepView);drawDeepSeascape(g,R);g.restore();
  farmOval(g,141,157,38,4,c.deepFloorEdge);
  farmOval(g,275,144,24,4,c.deepFloorEdge);
  farmOval(g,36,139,11,3,c.deepFloorEdge);
  for(const prop of deepRoomProps)if(prop.shadow)farmOval(g,...prop.shadow,c.deepFloorEdge);
  drawDeepBench(g);
}

function drawDeepLighting(g,light) {
  const power=light.vis;
  if(power<.01)return;
  g.save();g.clip(deepFloorClip);
  g.globalCompositeOperation='screen';
  for(const [x,y,rx,ry] of [[75,150,91,24],[245,150,91,24],[160,129,109,20]]){
    g.save();g.translate(x,y);g.scale(1,ry/rx);
    const glow=g.createRadialGradient(0,0,0,0,0,rx);
    glow.addColorStop(0,`rgba(181,219,210,${power*.23})`);
    glow.addColorStop(.48,`rgba(169,217,214,${power*.09})`);
    glow.addColorStop(1,'rgba(169,217,214,0)');
    g.fillStyle=glow;g.fillRect(-rx,-rx,2*rx,2*rx);
    g.restore();
  }
  g.restore();
  g.save();g.clip(deepView);
  for(const [x,y,len] of [[37,43,17],[91,52,29],[192,56,26],[270,43,16]]){
    g.globalAlpha=power*.16;
    townPixelLine(g,x,y,x+len,y+1,PAL.deepLampCool);
    g.globalAlpha=power*.09;
    townPixelLine(g,x+2,y+2,x+len-2,y+3,PAL.deepLamp);
  }
  g.restore();
}

function deepLaunchDrone(e,t) {
  if(deepDronePose(t-e.droneAt))return;
  e.droneAt=t;
  e.droneNext=t+rand(62,95);
  e.droneHeard=false;
}

function deepUpdateEffects(dt,fx,byId) {
  const e=fx.environment;
  e.currentAge+=dt*(.49+.51*byId.current.vis);
  e.valve=(e.valve+dt*byId.pump.vis*.55)%TAU;
  e.vent=(e.vent+dt*byId.vent.vis*9.2)%TAU;
  if(time>=e.droneNext)deepLaunchDrone(e,time);
  const drone=deepDronePose(time-e.droneAt);
  if(drone&&drone[0]>209&&drone[0]<280&&!e.droneHeard&&byId.sonar.on){
    e.droneHeard=true;
    sceneMomentAccent('deepDronePass',byId.sonar);
  }
  if(time>=e.crabNext){
    e.crabAt=time;
    e.crabNext=time+rand(39,68);
  }
}

const DEEP_TUNNEL={
  id:'deep',name:'深海海底隧道',seed:418,pageBg:'#3c636e',defaultClock:20.25,daynight:true,
  subs:{current:['深海暗流','静水观察']},
  indoor:true,nightMax:.37,castShadows:false,groundY:124,stream:false,
  nightC:{
    deepVoid:'#142a40',deepWater:'#1b495e',deepCurrent:'#296073',deepBody:'#b3e3e0',deepFar:'#43808c',
    deepSeaLow:'#1a374f',deepSeaMid:'#23556a',deepSeaHigh:'#2a6578',deepSeaGlow:'#35798a',
    deepReef:'#224c5b',deepKelp:'#316a6c',deepKelpLit:'#498983',deepCoral:'#a77085',deepGlass:'#78aeb6',
    deepBubble:'#83c4c9',deepJelly:'#a39dcc',deepJellyShade:'#657ca5',deepJellyLit:'#cebae7',deepRose:'#ae84ac',
    deepMint:'#82c6b7',deepOrange:'#d79576',deepSilver:'#97c7d1',deepFishDark:'#2e5873',
    deepTeal:'#4099a4',deepBlue:'#4978a7',deepStripe:'#77597d',
    deepHull:'#1c2c42',deepPanel:'#294157',deepWall:'#314b66',deepBeam:'#436276',deepSteel:'#507482',
    deepTrim:'#7196a0',deepGrate:'#202e45',deepBolt:'#7894a5',deepRed:'#b36d6a',deepAmber:'#f1bd81',
    deepFloor:'#354c60',deepFloorNear:'#405c68',deepFloorEdge:'#273c51',
    deepSeat:'#3b697a',deepSeatLit:'#6b969e',deepLamp:'#efedce',deepLampCool:'#afe1dd',deepLampOff:'#4b6471',
    deepOchre:'#ae8058',deepCopper:'#8b6256',deepPaper:'#b5ae9c',deepBook:'#518079',
    deepRubber:'#323a46',deepSilt:'#a18e80',deepTool:'#647a8b',
  },
  walk:{x0:7,y0:142,x1:313,y1:175},walkBehind:true,
  obstacles:[{x:103,y:149,w:74,h:10},{x:246,y:137,w:50,h:8},
    ...deepRoomProps.flatMap(prop=>prop.block?[prop.block]:[])],
  casters:[{id:'deepConsole',y:145},{id:'deepValve',y:139},{id:'deepBench',y:160},
    ...deepRoomProps.map(({id,y})=>({id,y}))],petOcclusion:{},
  pets:scenePetSpawns([28,155],[198,165],[116,166],[269,157],[109,172],[184,151],[199,173],[291,168],[37,173]),
  seats:deepSeats,paint:paintDeepTunnel,
  actions:[
    scenePlayMoment('log-deep-jelly','记录发光水母',[260,132,268,136],g=>rect(g,deepRecordPad[0]-4,deepRecordPad[1]-2,8,4,PAL.w)),
    deepPropAction('deep-try-torch','试用潜水手电',deepRoomProps[0]),
    deepPropAction('deep-read-guide','翻一页海洋图鉴',deepRoomProps[1]),
    deepPropAction('deep-inspect-sample','查看海底样本',deepRoomProps[2]),
    deepPropAction('deep-coil-cable','两只宠物一起收线',deepRoomProps[3]),
    {
      name:'巡检机器人',
      hit:(x,y)=>Math.abs(x-deepDroneButton[0])<=3&&Math.abs(y-deepDroneButton[1])<=2,
      tip:()=>deepDronePose(time-fx.environment.droneAt)?'正在窗外巡检':'点击呼叫巡检机器人',
      outline:g=>rect(g,deepDroneButton[0]-3,deepDroneButton[1]-2,6,3,PAL.w),
      activate:()=>deepLaunchDrone(fx.environment,time),
    },
    ...sceneBenchActions(deepSeats,drawDeepBench),
  ],
  hitShapes:{
    light:(x,y)=>deepHitContext.isPointInPath(deepLampHit,x,y),
    vent:(x,y)=>x>=142&&x<178&&y>=29&&y<39,
    sonar:(x,y)=>y<125&&sceneWorkshopCasterHit(DEEP_TUNNEL,'deepConsole',x,y),
    pump:(x,y)=>sceneWorkshopCasterHit(DEEP_TUNNEL,'deepValve',x,y),
    bubble:(x,y)=>x>=32&&x<=42&&y>=61&&y<=99&&deepHitContext.isPointInPath(deepView,x,y),
    current:(x,y)=>deepHitContext.isPointInPath(deepView,x,y),
  },
  hoverShapes:{
    light:g=>{g.fillStyle=PAL.w;g.fill(deepLampHit);},
    vent:(g,_it,fx)=>drawDeepVent(g,fx.environment.vent,1),
    sonar:g=>drawDeepConsole(g,1),pump:(g,_it,fx)=>drawDeepValve(g,fx.environment.valve),
    bubble:g=>farmOval(g,37,80,5,17,PAL.w),
    current:g=>workshopWaterOutline(g,deepView,layer=>{
      drawDeepConsole(layer);drawDeepValve(layer);drawDeepDivingCabinet(layer);drawDeepSampleRack(layer);
    }),
  },
  sources:[
    {id:'light',name:'舱顶照明',x:160,y:32,ambient:true,base:.085,bed:['hum'],accents:[],color:'#e5e6c5',fade:.48,
      tip:['点击关灯','点击开灯'],ripple:false},
    {id:'vent',name:'舱顶换气',x:160,y:33,ambient:true,base:.19,bed:['fan'],accents:[],color:'#82a4ac',fade:.65,
      tip:['点击关闭风机','点击开启风机'],ripple:false},
    {id:'sonar',name:'水听回声',x:272,y:106,base:.26,r:150,bed:[],accents:[{type:'deepSonar',every:12}],
      hit:{x:246,y:94,w:51,h:31},color:'#92c6bf',petReact:false,ripple:false},
    {id:'pump',name:'循环泵鸣',x:43,y:114,base:.29,r:130,bed:['motor'],accents:[],
      hit:{x:26,y:102,w:26,h:36},color:'#c68577',ripple:false},
    {id:'bubble',name:'气泡浮升',x:37,y:80,base:.33,r:144,bed:[],accents:[{type:'springBubble',every:4.4}],
      hit:{x:32,y:61,w:10,h:38},color:'#7dbebd',petReact:false},
    {id:'current',name:'深海暗流',x:155,y:74,base:.63,ambient:true,bed:['deepCurrents'],accents:[],color:'#5f9bad',fade:1.8},
  ],
  lights:[
    ...deepLampCenters.map(([x,y])=>({x,y,r:55,rx:59,ry:40,item:'light',a:.75,halo:true,haloA:.14,soft:true})),
    {x:158,y:142,r:120,rx:130,ry:44,item:'light',a:.7,soft:true},
    {x:275,y:120,r:31,item:'sonar',a:.44,halo:true,haloA:.1,soft:true},
  ],
  environment:{
    create:()=>({currentAge:0,valve:0,vent:0,jellyAt:-100,guideAt:-100,guidePage:0,
      droneAt:-Infinity,droneNext:time+15,droneHeard:false,crabAt:-Infinity,crabNext:time+8.5}),
    update:deepUpdateEffects,
    glow(g,_fx,byId){drawDeepLighting(g,byId.light);},
  },
  overlay(g,layer,{t,fx,byId}){
    if(layer!=='back')return false;
    const e=fx.environment,drone=deepDronePose(t-e.droneAt);
    g.save();g.clip(deepView);
    if(drone)drawDeepDrone(g,...drone,t);
    drawDeepWildlife(g,t,e,byId.bubble.vis);
    drawDeepReefLife(g,t,e);
    g.restore();
    const job=fx.moment,action=job?.playing?job.def.id:null,u=action?job.age/job.def.duration:0;
    const turning=action==='deep-read-guide'?smooth01((u-.20)/.19)*smooth01((.65-u)/.20):0;
    drawDeepSampleRack(g,action!=='deep-inspect-sample'||u<.23||u>=.88);
    drawDeepValve(g,e.valve);
    drawDeepDivingCabinet(g,action!=='deep-try-torch'||u<.19||u>=.93);
    drawDeepConsole(g,Math.max(byId.sonar.vis*.6,smooth01((5+e.jellyAt-t)/1.2)),t,!!drone,activeSceneFestival('deep'));
    drawDeepGuide(g,e.guidePage,turning);
    drawDeepCableCart(g,action==='deep-coil-cable'?deepCableWork(u)*TAU*3:0);
    drawDeepHullLights(g,byId.light.vis);
    drawDeepVent(g,e.vent,byId.vent.vis);
    return true;
  },
};
SCENES.push(DEEP_TUNNEL);

