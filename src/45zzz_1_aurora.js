'use strict';

const aurRidgeLine=[[0,72],[9,69],[17,62],[24,61],[34,52],[44,48],[52,55],[59,59],[65,68],[72,69],
  [85,64],[96,56],[100,58],[111,69],[123,72],[140,82],[154,82],[174,89],[186,80],[195,75],
  [204,71],[212,58],[222,53],[231,40],[238,43],[246,42],[253,52],[258,54],[268,69],[278,67],
  [292,61],[299,65],[306,66],[313,72],[320,74]];
const aurShore=[[0,123],[14,126],[26,131],[43,135],[61,139],[80,142],[111,145],[133,143],
  [159,146],[178,144],[196,143],[216,139],[228,139],[255,135],[281,128],[298,126],[320,121]];
const aurLake=scenePolygonClip([[[0,100],[320,100],...aurShore.slice().reverse()]]);
const aurSkyClip=scenePolygonClip([[[0,0],[320,0],...aurRidgeLine.slice().reverse()]]);
const aurSkyStops=['aurSky','aurSkyMid','aurSkyLow'];
const aurStars=[[13,12],[34,20],[51,8],[68,28],[86,12],[107,5],[123,22],[142,10],[153,31],[171,18],
  [190,7],[204,30],[219,17],[237,7],[254,24],[271,12],[287,34],[308,8],[311,23]]
  .map(([x,y],i)=>({x,y,p:i*2.17,big:i===8||i===15,opacity:i%4===0?.78:.47}));
const aurLookout=[49,152];
const aurSeats=sceneBenchSeats('aurBench',[225,246],153,167);
const aurLightLayer=makeCanvas(W,101);
const aurListen=[161,159], aurBell=[102,151];
const aurBellHit={x:94,y:126,w:17,h:22}, aurListenHit={x:151,y:133,w:20,h:27};
const aurFirs=[[3,151,39],[14,143,30],[25,139,17],[297,143,20],[309,149,35],[319,143,47]];

// A ray tapers upward. The thin violet fringe is confined to the bright lower rim.
const aurRaySprites=[
  [[0,'#4f977700'],[.25,'#479d7720'],[.63,'#40df985c'],[.83,'#85f4acbd'],[.91,'#adffc2df'],[.95,'#8aeba876'],[1,'#b492eb00']],
  [[0,'#3e948f00'],[.35,'#4ca3a326'],[.7,'#5adbbe80'],[.88,'#78f2bdc0'],[.94,'#72c6c16a'],[1,'#7b85df00']],
  [[0,'#b0597000'],[.28,'#bc668c1a'],[.68,'#65d79a7d'],[.84,'#9df5a6c4'],[.92,'#b5ffbae4'],[.96,'#c481d0ab'],[1,'#b686e500']],
].map(stops=>{
  const layer=makeCanvas(1,80),g=layer.g;
  const gradient=g.createLinearGradient(0,0,0,80);
  for(const [at,color] of stops)gradient.addColorStop(at,color);
  g.fillStyle=gradient;g.fillRect(0,0,1,80);
  return layer.c;
});

function paintAurora(g,t,light) {
  const {g:layer,c}=aurLightLayer;
  layer.clearRect(0,0,W,101);
  layer.globalCompositeOperation='lighter';
  for(const [i,count] of [[1,339],[0,455]]){
    for(let j=0;j<=count;j++){
      const q=j/count,along=q*TAU,angle=along*(i?.79:1.18),drift=t*.095;
      const fade=smooth01(q/.12)*smooth01((1-q)/.13);
      const fold=angle-drift*.79+i;
      const x=lerp(-30,349,q)+Math.sin(fold)*7+Math.sin(fold*2.1+.73)*4;
      const bottom=(i?61:45)+Math.sin(fold+.43)*(i?8:13)+Math.sin(fold*2.08-1.4)*(i?5:9)
        +Math.sin(along*.66+drift*.68)*4+(i?0:(.4-q)*11+Math.sin(fold*3.73+.41)*2.6);
      const rays=.64+.24*Math.sin(j*.21-drift*2.2)+.12*Math.sin(j*1.72+.6);
      const wave=.61+.39*Math.sin(along*1.67-drift*1.85+Math.sin(along*2.1))**2;
      const height=(i?31:51)*(.76+.32*Math.sin(along*.8+.49+i)**2)*(.71+.29*rays);
      layer.globalAlpha=fade*(i?.37:.83)*(.38+.62*rays)*wave;
      const violet=i===0&&rays*wave>.63&&q>.27&&q<.78;
      layer.drawImage(aurRaySprites[violet?2:i],x,bottom-height,1.58,height);
    }
  }
  layer.globalAlpha=1;layer.globalCompositeOperation='source-over';
  g.save();g.clip(aurSkyClip);g.globalCompositeOperation='screen';
  g.globalAlpha=light;g.drawImage(c,0,0);g.restore();
  g.save();g.clip(aurLake);g.globalCompositeOperation='screen';
  const floor=101;
  for(let y=101;y<146;y++){
    const q=(y-floor)/45,sy=Math.round(93-q*90);
    const shift=Math.sin(y*.87+t*.7)*1.2+Math.sin(y*.18)*2.7;
    g.globalAlpha=light*(.37-q*.22)*(y%4===0?.65:1);
    g.drawImage(c,0,sy,W,2,shift,y,W,1);
  }
  g.restore();
}

function drawAurMountains(g) {
  const c=PAL;
  sceneRidge(g,aurRidgeLine,101,c.aurRidge);
  for(const [x,y,scale] of [[44,48,1],[96,56,.62]]){
    const face=(points,color)=>bambooPolygon(g,points.map(([u,v])=>[x+u*scale,y+v*scale]),color);
    face([[0,0],[5,9],[11,12],[16,20],[33,35],[45,47],[27,43],[13,34],[7,39],[-1,27],[-3,15]],c.aurRock);
    face([[0,0],[-10,4],[-21,13],[-28,15],[-38,24],[-44,28],[-24,25],[-12,20],[-16,30],[-4,21],
      [3,31],[7,28],[12,35],[7,19],[13,20],[9,13],[5,9]],c.aurSnowFace);
    face([[0,0],[5,9],[9,13],[13,20],[7,18],[11,26],[7,28],[3,22],[-1,11]],c.aurSnowBlue);
    face([[-5,6],[-14,11],[-25,17],[-17,15],[-12,15],[-16,22],[-7,16],[-5,13]],c.aurPeak);
    face([[-7,19],[-8,27],[-19,33],[-22,38],[-33,42],[-20,39],[-14,34],[-6,30],[-3,23]],c.aurFacet);
    face([[4,24],[3,35],[10,40],[15,46],[19,47],[12,38],[8,36]],c.aurSnowBlue);
    face([[17,24],[24,29],[26,35],[34,39],[30,35],[27,30]],c.aurFacet);
  }
  const rightFaces=[
    [c.aurRock,[[210,62],[231,40],[238,43],[246,42],[253,52],[258,54],[268,69],[280,73],[296,89],
      [271,91],[260,85],[252,84],[244,74],[238,79],[225,65]]],
    [c.aurSnowBlue,[[209,66],[231,40],[239,43],[246,42],[251,51],[257,55],[263,65],[270,72],[278,76],
      [266,73],[259,66],[253,66],[249,57],[243,54],[240,55],[234,48],[227,57],[221,61]]],
    [c.aurSnowFace,[[231,40],[238,43],[246,42],[249,49],[241,49],[237,46],[232,47],[229,52],[222,57],
      [221,63],[214,65],[207,71],[196,76],[207,66],[212,58],[222,53]]],
    [c.aurPeak,[[229,44],[231,41],[238,44],[245,43],[246,45],[238,46],[233,44],[225,52],[221,53]]],
    [c.aurFacet,[[231,53],[234,57],[235,66],[241,70],[242,77],[251,83],[242,82],[234,73],[228,70],[231,64],[225,62]]],
    [c.aurSnowBlue,[[216,69],[214,78],[205,82],[196,86],[210,83],[218,80],[220,73],[224,72],[226,67]]],
    [c.aurFacet,[[280,66],[292,61],[299,65],[306,66],[313,72],[320,74],[320,89],[304,83],[301,76],[295,73],[292,68],[287,68],[281,72],[267,77]]],
    [c.aurSnowFace,[[273,70],[292,61],[299,65],[306,66],[310,70],[304,70],[300,68],[294,67],[287,69],[283,69],[275,74],[269,74]]],
  ];
  for(const [color,points] of rightFaces)bambooPolygon(g,points,color);
  sceneRidge(g,[[0,88],[12,87],[29,83],[41,86],[62,88],[78,84],[95,87],[109,91],[125,91],[147,96],
    [164,96],[190,94],[209,90],[225,91],[244,85],[260,88],[275,86],[292,88],[312,84],[320,85]],101,c.aurRange);
  sceneRidge(g,[[0,94],[31,90],[55,93],[73,90],[100,94],[131,97],[164,98],[190,95],[212,93],
    [229,94],[247,90],[265,92],[292,90],[320,93]],101,c.aurFell);
}

function drawAurFir(g,x,y,h,variant=0,far=false) {
  const c=PAL,tip=y-h,side=variant%2?1:-1;
  rect(g,x-1,y-h*.45,h>=24?2:1,h*.45,c.aurBark);
  const fir=far?c.aurTimberline:c.aurFir,lit=far?c.aurRange:c.aurConifer;
  const tiers=h>22?6:4;
  for(let i=0;i<tiers;i++){
    const top=tip+i*h*.118,mid=top+h*.31,w=h*(.086+i*.027),a=x+side*Math.round(i*.2);
    bambooPolygon(g,[[x,top],[a+Math.max(1,w*.52),mid-3],[a+w+1,mid],[a+w*.5,mid-1],[a+1,mid+2],
      [a-w*.3,mid+1],[a-w-1,mid+2],[a-w*.53,mid-3]],fir);
    bambooPolygon(g,[[x,top+1],[a,mid-1],[a-w-1,mid+1],[a-w*.54,mid-3]],lit);
    if(!far||h>10){
      const line=a-w*.67;
      townPixelLine(g,Math.round(lerp(x,line,.47)),mid-3,line,mid-1,far?c.aurTimberline:c.aurNeedle);
      if(h>14&&(i+variant)%3!==1){
        rect(g,line-1,mid-2,Math.max(2,w*.59),1,c.aurSnowFace);
        if(w>5)rect(g,a+2,mid,Math.max(1,w*.43),1,c.aurSnowBlue);
      }
    }
  }
  if(h>22){rect(g,x-2,y-3,4,2,c.aurIceDeep);rect(g,x-4,y-1,9,1,c.aurWhite);}
}

function drawAurBench(g) {
  const c=PAL;
  farmOval(g,235,159,29,3,c.aurSnowShade);
  for(const x of [211,256]){
    rect(g,x,146,4,14,c.aurFrame);rect(g,x+1,148,2,10,c.aurWood);
  }
  rect(g,211,143,49,5,c.aurWood);rect(g,212,143,46,1,c.aurPeak);
  bambooPolygon(g,[[208,153],[212,149],[256,149],[262,153],[260,156],[210,156]],c.aurWoodLit);
  rect(g,210,154,50,2,c.aurFrame);rect(g,214,150,39,1,c.aurWhite);
}

function drawAurLookout(g) {
  const [x,y]=aurLookout,c=PAL;
  farmOval(g,x,y,17,3,c.aurSnowShade);
  bambooPolygon(g,[[x-13,y-1],[x-13,y-10],[x-8,y-14],[x+10,y-14],[x+15,y-10],[x+14,y-1]],c.aurWood);
  rect(g,x-12,y-11,25,2,c.aurWoodLit);rect(g,x-10,y-6,20,1,c.aurFrame);
  for(const dx of [-9,10])rect(g,x+dx,y-8,2,7,c.aurFrame);
  rect(g,x-11,y-14,15,2,c.aurWhite);
  rect(g,x+6,y-24,3,11,c.aurFrame);rect(g,x+5,y-24,5,2,c.aurWoodLit);
  rect(g,x+7,y-21,1,6,c.aurAmber);
}

function drawAurLantern(g) {
  const c=PAL;
  farmOval(g,278,150,10,3,c.aurStone);
  sceneLantern(g,278,135,.85,c.aurFrame,c.aurWoodLit,c.aurAmber);
  rect(g,273,144,11,2,c.aurWhite);
}

function drawAurListener(g) {
  const [x,y]=aurListen,c=PAL;
  farmOval(g,x+1,y,12,2,c.aurSnowShade);
  rect(g,x-9,y-3,18,4,c.aurFrame);
  rect(g,x-7,y-13,14,10,c.aurWood);
  bambooPolygon(g,[[x-9,y-13],[x-5,y-17],[x+9,y-17],[x+6,y-13]],c.aurWoodLit);
  rect(g,x-6,y-16,14,1,c.aurWhite);
  rect(g,x-5,y-12,7,5,c.aurFrame);rect(g,x-4,y-11,5,3,c.aurGlass);
  rect(g,x+3,y-11,2,2,c.aurCopper);rect(g,x-5,y-6,10,1,c.aurCopper);
  rect(g,x+6,y-25,2,10,c.aurFrame);rect(g,x+5,y-25,4,1,c.aurRime);
  townPixelLine(g,x-1,y-2,x-14,y+1,c.aurFirLit);
}

function drawAurBellFrame(g) {
  const [x,y]=aurBell,c=PAL;
  farmOval(g,x+1,y,11,2,c.aurSnowShade);
  rect(g,x-6,y-22,3,21,c.aurFrame);rect(g,x-5,y-20,1,18,c.aurWoodLit);
  rect(g,x-7,y-23,16,3,c.aurWood);rect(g,x-7,y-24,15,1,c.aurWhite);
  for(const dx of [-1,5])rect(g,x+dx,y-20,1,4,c.aurFrame);
}

function drawAurBell(g,hang=0) {
  const [x,y]=aurBell,c=PAL;
  for(const [dx,h,swing] of [[-1,6,hang],[5,5,-hang]]){
    const end=x+dx+swing;
    townPixelLine(g,x+dx,y-17,end,y-14,c.aurFrame);
    rect(g,end-1,y-15,3,h,c.aurCopper);rect(g,end-1,y-14,1,h-1,c.aurAmber);
    rect(g,end-2,y-16+h,5,1,c.aurWood);px(g,end,y-15+h,c.aurFrame);
  }
}

function drawAurTrailPost(g,x,y) {
  const c=PAL;
  farmOval(g,x,y,6,1,c.aurSnowShade);
  rect(g,x-1,y-9,2,9,c.aurBark);rect(g,x-2,y-9,4,2,c.aurRime);
  rect(g,x-1,y-7,2,1,c.aurRust);
  px(g,x,y-4,c.aurWoodLit);
}

function drawAurShelterKit(g) {
  const c=PAL,x=267,y=162;
  farmOval(g,x,y,11,2,c.aurSnowShade);
  bambooPolygon(g,[[x-10,y-7],[x-6,y-11],[x+7,y-11],[x+11,y-7],[x+9,y],[x-9,y]],c.aurWood);
  rect(g,x-9,y-7,19,2,c.aurWoodLit);rect(g,x-7,y-3,14,1,c.aurFrame);
  rect(g,x-6,y-13,5,6,c.aurRust);rect(g,x-5,y-15,3,2,c.aurCopper);
  rect(g,x+2,y-10,5,3,c.aurGlass);px(g,x+7,y-9,c.aurRime);
}

function paintAuroraLake(g,R,_dry,only) {
  const c=PAL;
  if(only==='aurBench'){drawAurBench(g);return;}
  if(only==='aurLookout'){drawAurLookout(g);return;}
  if(only==='aurLantern'){drawAurLantern(g);return;}
  if(only==='aurListen'){drawAurListener(g);return;}
  if(only==='aurBell'){drawAurBellFrame(g);return;}
  if(only==='aurKit'){drawAurShelterKit(g);return;}
  if(only?.startsWith('aurFir')){
    const i=Number(only.slice(6));
    drawAurFir(g,...aurFirs[i],i);return;
  }
  if(only&&only!=='mask')return;
  drawAurMountains(g);
  for(let x=-2;x<W;x+=5){
    const h=5+R()*7+Math.abs(x-160)*.022;
    drawAurFir(g,x+Math.round(R()*4),100,h,x,true);
  }
  const forest=[[0,93],[16,94],[38,92],[70,97],[96,97],[122,100],[157,101],[180,100],[211,98],[240,94],
    [257,95],[283,92],[306,94],[320,93]];
  sceneRidge(g,forest,102,c.aurFirLit);
  for(let x=-3;x<W;x+=6){
    if(x>110&&x<194&&R()<.68)continue;
    const h=4+R()*6+Math.abs(x-160)*.043,y=Math.min(102,Math.round(bambooProfile(forest,x))+5);
    drawAurFir(g,x+Math.round(R()*4),y,h,x,h<9);
  }
  const farShore=forest.map(([x,y])=>[x,Math.min(103,y+6)]);
  sceneRidge(g,farShore,105,c.aurTarn);
  rect(g,0,104,W,43,c.aurIce);
  g.save();g.clip(aurLake);
  for(let x=-6;x<W;x+=6){
    rect(g,x,103,4+R()*7,1,c.aurIceDeep);
    rect(g,x+R()*3,104,2+R()*5,1,c.aurTimberline);
    if(R()>.44)rect(g,x+1,106+R()*2,4+R()*12,1,c.aurIceDeep);
  }
  for(const [x,y,w] of [[-14,111,99],[42,115,102],[152,112,95],[238,119,100],[13,129,91],[127,137,130],[252,127,81]]){
    bambooPolygon(g,[[x,y],[x+w*.65,y-2],[x+w,y-1],[x+w*.57,y+1],[x+w*.23,y+2]],c.aurIceMid);
    rect(g,x+w*.2,y,Math.round(w*.38),1,c.aurIceEdge);
  }
  for(const [x,y,w] of [[31,119,22],[111,132,30],[217,121,27],[277,114,19]]){
    const end=x+w;
    townPixelLine(g,x,y,x+8,y+2,c.aurIceEdge);
    townPixelLine(g,x+8,y+2,end,y-1,c.aurIceDeep);
    townPixelLine(g,x+8,y+2,x+12,y+5,c.aurIceEdge);
    px(g,x+1,y+3,c.aurBubble);px(g,x+4,y+4,c.aurIceEdge);
  }
  g.restore();
  sceneRidge(g,aurShore,H,c.aurRime);
  sceneRidge(g,aurShore.map(([x,y])=>[x,y+2]),H,c.aurSnowShade);
  sceneRidge(g,aurShore.map(([x,y])=>[x,y+4]),H,c.aurSnow);
  for(const [x,y,w] of [[11,146,26],[61,158,23],[130,168,34],[192,150,19],[259,175,38],[308,155,30],[19,174,30]]){
    farmOval(g,x+1,y,w,3,c.aurSnowShade);
    farmOval(g,x-2,y-2,w-3,3,c.aurSnowFace);
    rect(g,x-w*.46,y-3,w*.64,1,c.aurPeak);
  }
  for(const [x,y,w] of [[20,151,13],[77,149,7],[195,163,12],[291,151,9]]){
    bambooPolygon(g,[[x-w,y],[x-w+3,y-4],[x+1,y-6],[x+w-2,y-4],[x+w,y],[x+3,y+2]],c.aurStone);
    bambooPolygon(g,[[x-w+2,y-3],[x+1,y-7],[x+w-3,y-5],[x+w-2,y-3],[x+1,y-2],[x-5,y-3]],c.aurWhite);
    rect(g,x-w+3,y+2,w*1.65,1,c.aurSnowShade);
  }
  for(const [x,y] of [[123,149],[145,151],[185,151],[293,135]])drawAurTrailPost(g,x,y);
  aurFirs.forEach(([x,y,h],i)=>{
    farmOval(g,x,y,h*.29,3,c.aurSnowShade);drawAurFir(g,x,y,h,i);
  });
  drawAurLookout(g);drawAurBench(g);drawAurLantern(g);
  drawAurBellFrame(g);drawAurListener(g);drawAurShelterKit(g);
}

function aurShoreHeight(x) { return bambooProfile(aurShore,x); }

function aurOnIce(x,y) {
  return y>=109&&y<aurShoreHeight(x)-.5;
}

function updateAuroraTracks(dt,fx,_items,scenePets) {
  const e=fx.environment;
  e.tracks=e.tracks.filter(print=>print.age+dt<(print.ice?3.5:13));
  for(const print of e.tracks)print.age+=dt;
  for(const pet of scenePets){
    const moment=momentPose(pet),pose=moment??pet,ice=aurOnIce(pose.x,pose.y);
    const last=e.feet.get(pet);
    if(!pet.on||(!moment&&pet.state!=='walk'&&pet.state!=='glide')){e.feet.delete(pet);continue;}
    if(last&&last.ice===ice&&Math.hypot(pose.x-last.x,pose.y-last.y)<(ice?3.1:4.4))continue;
    const side=last?-last.side:1;
    e.feet.set(pet,{x:pose.x,y:pose.y,side,ice});
    const v=pet.aurGlide;
    e.tracks.push({x:pose.x,y:pose.y,side,ice,age:0,vx:v?.x??0,vy:v?.y??0});
  }
}

function aurPetWalked(p,_fx,dt,startX,startY) {
  if(!aurOnIce(p.x,p.y)||p.seatTarget||p.stuck){p.aurGlide=null;return;}
  const dx=p.x-startX,dy=p.y-startY,distance=Math.hypot(dx,dy);
  if(distance<.001)return;
  const previous=p.aurGlide?Math.hypot(p.aurGlide.x,p.aurGlide.y):0;
  const speed=clamp(Math.max(distance/dt,previous),13,31);
  p.aurGlide={x:dx/distance*speed,y:dy/distance*speed};
  p.state='glide';
}

function coastAurPet(p,_fx,dt) {
  const v=p.aurGlide;
  if(!v)return false;
  if(p.state!=='glide'||p.seat||p.react>0||p.interaction||momentPose(p)||!aurOnIce(p.x,p.y)){
    p.aurGlide=null;return false;
  }
  if(p.target)return false;
  const x=p.x+v.x*dt,y=p.y+v.y*dt;
  if(Math.hypot(v.x,v.y)<2.1||!aurOnIce(x,y)||!walkable(x,y)){
    p.aurGlide=null;return false;
  }
  p.state='glide';p.x=x;p.y=y;
  const friction=Math.exp(-dt*2.15);
  v.x*=friction;v.y*=friction;
  return true;
}

function releaseAurPet(p,point,_fx,moved) {
  if(!moved)return false;
  p.aurGlide=null;
  if(!point||!aurOnIce(point.x,point.y)||!walkable(point.x,point.y))return false;
  const dx=point.x-downPos.x,dy=point.y-downPos.y,distance=Math.max(1,Math.hypot(dx,dy));
  let vx=dx/distance*24,vy=dy/distance*24;
  if(!aurOnIce(point.x+vx*.23,point.y+vy*.23)||!walkable(point.x+vx*.23,point.y+vy*.23)){
    vx=point.x<W/2?19:-19;vy=0;
  }
  p.x=point.x;p.y=point.y;p.aurGlide={x:vx,y:vy};
  p.target=p.routeTarget=p.seatTarget=null;p.route=[];p.timer=rand(2,4);p.react=0;
  if(Math.abs(vx)>1)p.facing=Math.sign(vx);
  p.state='glide';
  return true;
}

const aurSkateAction={
  name:'冰湖滑行',
  hit:(x,y)=>aurOnIce(x,y)&&walkable(x,y)&&!((x<31||x>289)&&y>bambooProfile(aurShore,x)-7)&&
    ![aurBellHit,aurListenHit].some(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h),
  tip:()=> '点击让宠物上冰，也可以拖到冰面',
  outline(g){
    const {px:x,py:y}=state;
    townPixelLine(g,x-6,y+1,x+1,y-2,PAL.w);
    townPixelLine(g,x-2,y+3,x+5,y,PAL.w);
  },
  activate(_fx,point){
    const p=activePet();
    if(!p||!petCanInteract(p,true)||!petNavigation.route(p.seat?.approach??p,point).length)return;
    interruptPetInteractions(p);standPet(p);p.aurGlide=null;p.target=point;p.react=0;
  },
};

function aurBellSwing(item,t) {
  return Math.round(Math.sin(t*6.3)*Math.max(item.vis*.7,item.aT*1.35));
}

const AURORA_LAKE={
  id:'aurora',name:'极光冰湖',seed:572,pageBg:'#32405e',defaultClock:22.2,daynight:true,groundY:143,
  subs:{wind:['湖上的雪风','冰湖静夜']},
  nightMax:.31,stream:false,walkBehind:true,horizon:x=>bambooProfile(aurRidgeLine,x),
  stars:aurStars,starColor:'#b3c3e2',skyGradient:{dry:aurSkyStops,wet:aurSkyStops,y1:93},
  nightC:{aurSky:'#0b1232',aurSkyMid:'#17234a',aurSkyLow:'#333f62',aurRidge:'#3d4966',aurRange:'#4c6179',
    aurFell:'#354b65',aurRock:'#334057',aurFacet:'#516785',aurPeak:'#9cb6ce',aurSnowFace:'#778fae',
    aurSnowBlue:'#637d9e',aurTarn:'#4d6d88',aurTimberline:'#3c586e',aurFir:'#172b43',aurFirLit:'#566e88',
    aurConifer:'#29475a',aurNeedle:'#59818d',aurBark:'#424656',aurGlass:'#648993',aurIce:'#314f6c',
    aurIceDeep:'#294261',aurIceMid:'#3f6681',aurIceEdge:'#537e97',aurBubble:'#85a9c1',aurRime:'#88abc1',
    aurSnow:'#8ca7c6',aurSnowShade:'#586e91',aurWhite:'#c7dfef',aurWood:'#625769',aurWoodLit:'#8e8690',
    aurAmber:'#ffe19b',aurRust:'#81524f',aurCopper:'#a3785c'},
  walk:{x0:9,y0:109,x1:310,y1:175},obstacles:[{x:36,y:145,w:28,h:7},{x:208,y:153,w:54,h:7},
    {x:151,y:154,w:19,h:5},{x:94,y:145,w:6,h:6},{x:258,y:158,w:18,h:4},{x:273,y:145,w:10,h:5},
    ...aurFirs.map(([x,y])=>({x:x-2,y:y-3,w:4,h:4}))],
  casters:[{id:'aurLookout',y:152},{id:'aurBench',y:160},{id:'aurLantern',y:150},{id:'aurListen',y:159},
    {id:'aurBell',y:151},{id:'aurKit',y:162},...aurFirs.map(([,y],i)=>({id:`aurFir${i}`,y}))],petOcclusion:{},
  pets:scenePetSpawns([92,159],[196,165],[65,170],[284,159],[24,169],[138,171],[264,171],[173,154],[111,172]),
  seats:aurSeats,paint:paintAuroraLake,
  actions:[scenePlayMoment('follow-snow-prints','沿雪岸散步',[35,131,64,153],drawAurLookout),
    ...sceneBenchActions(aurSeats,drawAurBench),aurSkateAction],
  projectPetDrag:point=>settle(point.x,point.y),
  hitShapes:{wind:(x,y)=>y<bambooProfile(aurRidgeLine,x)},
  hoverShapes:{wind:g=>{g.fillStyle=PAL.w;g.fill(aurSkyClip);},ice:drawAurListener,shelter:drawAurLantern,
    trailBell(g){drawAurBellFrame(g);drawAurBell(g,aurBellSwing(itemById.trailBell,time));}},
  sources:[
    {id:'wind',name:'冰湖雪风',x:159,y:98,base:.59,ambient:true,bed:['iceWind'],accents:[{type:'snowDust',every:11.5,recording:auroraDustRecording}],color:'#b0c8e2',fade:1.4},
    {id:'ice',name:'冰层低鸣',x:161,y:148,base:.33,ambient:true,bed:[],accents:[{type:'iceGroan',every:24}],
      hit:aurListenHit,color:'#8dabe0',ripple:false,petReact:false},
    {id:'shelter',name:'雪岸灯火',x:278,y:137,base:.17,r:108,bed:['fire'],accents:[],hit:{x:270,y:130,w:16,h:17},color:'#ffcd93',ripple:false},
    {id:'trailBell',name:'雪岸铜铃',x:102,y:135,base:.31,r:81,bed:[],accents:[{type:'aurTrailBell',every:9}],
      hit:aurBellHit,color:'#f1ba82',ripple:false,defaultOn:false},
  ],
  lights:[{x:278,y:145,r:66,rx:77,ry:46,item:'shelter',soft:true,halo:true,haloA:.24,flicker:true}],
  environment:{create:()=>({tracks:[],feet:new Map()}),update:updateAuroraTracks,
    posePet:coastAurPet,petWalked:aurPetWalked,finishPetDrag:releaseAurPet,
    roamPoint(p){
      const x=rand(19,301),y=!aurOnIce(p.x,p.y)&&Math.random()<.22?rand(114,130):rand(153,175);
      return settle(x,y);
    }},
  overlay(g,layer,{raw,t,fx,dn,byId}){
    if(layer!=='back')return false;
    const night=smooth01(((dn?.dark??1)-.48)/.49);
    if(night>.01)paintAurora(raw,t,night);
    drawAurBell(g,aurBellSwing(byId.trailBell,t));
    for(const {x,y,side,ice,age,vx,vy} of fx.environment.tracks){
      if(ice){
        const speed=Math.hypot(vx,vy);
        if(speed>2){
          const dx=vx/speed,dy=vy/speed;
          townPixelLine(g,x-dx*4+dy,y-dy*4-dx,x+dy,y-dx,age>.6?PAL.aurIceMid:PAL.aurIceEdge);
          if(side>0&&age<1.1)px(g,x-dy*2,y+dx*2,PAL.aurRime);
        }
        continue;
      }
      const color=age>9?PAL.aurSnow:age>5?PAL.aurFacet:PAL.aurSnowShade;
      if(age<11.6){px(g,x-1,y+side,color);rect(g,x,y+1+side,2,1,color);}
    }
    if(byId.wind.vis>.15)for(let i=0;i<7;i++){
      const x=(i*49+t*(5+i%3))%W,y=113+(i*13)%58;
      if(Math.sin(t*.73+i)>.78)rect(g,x,y,4+i%3*2,1,aurOnIce(x,y)?PAL.aurIceEdge:PAL.aurSnowFace);
    }
    return true;
  },
};
SCENES.push(AURORA_LAKE);
