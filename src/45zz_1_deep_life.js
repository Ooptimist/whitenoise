'use strict';

const deepFishPalettes={
  silver:['deepFishDark','deepTeal','deepSilver','deepLampCool'],
  blue:['deepFishDark','deepBlue','deepTeal','deepSilver'],
  coral:['deepStripe','deepCoral','deepOrange','deepLamp'],
  striped:['deepFishDark','deepJellyShade','deepJellyLit','deepMint'],
};

function drawDeepFish(g,x,y,scale,face,kind,phase) {
  const [shadow,body,edge,eye]=deepFishPalettes[kind].map(key=>PAL[key]);
  const fx=face*scale,tail=Math.sin(phase)*scale;
  const points=coords=>coords.map(([dx,dy])=>[Math.round(x+dx*fx),Math.round(y+dy*scale)]);
  const poly=(coords,color)=>bambooPolygon(g,points(coords),color);
  const dot=(dx,dy,color)=>px(g,...points([[dx,dy]])[0],color);
  const shape=kind==='silver'?1:kind==='striped'?1.55:1.24;
  poly([[-5,0],[-10,-3+tail],[-10,-1+tail],[-8,0],[-10,3+tail],[-6,2]],body);
  if(kind!=='silver'){
    poly([[-4,-1],[-2,-4*shape],[2,-3*shape],[4,-1]],shadow);
    poly([[-3,1],[-2,3*shape],[1,2*shape],[2,1]],shadow);
  }
  poly([[-7,0],[-4,-2*shape],[1,-3*shape],[5,-2*shape],[8,0],
    [6,2],[3,3*shape],[-2,2.8*shape],[-5,1.6*shape]],shadow);
  poly([[-5,0],[-3,-1.7*shape],[1,-2.4*shape],[5,-1.6*shape],[7,0],
    [4,1.6*shape],[1,2*shape],[-3,1.3*shape]],body);
  poly([[-4,-.8],[1,-1.7*shape],[5,-1],[4,0],[0,0],[-3,.5]],edge);
  if(kind==='striped'||kind==='coral'){
    for(const offset of [-3,1]){
      poly([[offset,-1.9*shape],[offset+1,-1.9*shape],[offset+2,1.5*shape],[offset+1,1.7*shape]],
        kind==='striped'?shadow:eye);
    }
  }
  if(scale>.52){dot(5,0,PAL.deepVoid);dot(4,-1,eye);}
}

function drawDeepRay(g,x,y,phase) {
  const c=PAL,wing=Math.sin(phase);
  const left=Math.round(wing*4),right=Math.round(Math.sin(phase-.6)*3);
  townPixelLine(g,x+10,y+1,x+27,y+4,c.deepFishDark);
  townPixelLine(g,x+27,y+4,x+34,y+2+right,c.deepFishDark);
  bambooPolygon(g,[[x-17,y-1],[x-9,y-4],[x-4,y-3],[x+6,y-12-left],[x+13,y-8-left],
    [x+10,y-2],[x+17,y+3],[x+12,y+6+right],[x+4,y+10+right],[x-5,y+4],[x-11,y+3]],c.deepFishDark);
  bambooPolygon(g,[[x-12,y-1],[x-3,y-2],[x+6,y-10-left],[x+11,y-7-left],
    [x+8,y-1],[x+14,y+3],[x+10,y+4+right],[x+4,y+6+right],[x-6,y+2]],c.deepBlue);
  townPixelLine(g,x-8,y,x+4,y-1,c.deepGlass);
  px(g,x-12,y,c.deepVoid);
}

function drawDeepJelly(g,x,y,size,phase,rose=false) {
  const c=PAL,pulse=(1+Math.sin(phase))*0.5;
  const width=size*(1-.15*pulse),height=size*(.58+.12*pulse);
  const points=coords=>coords.map(([dx,dy])=>[Math.round(x+dx),Math.round(y+dy)]);
  for(const [i,f] of [-.71,-.43,-.16,.16,.43,.72].entries()){
    let last=[x+f*width,y+1];
    const length=size*(1.52+(1-Math.abs(f))*.46)+(i%3)*1.2;
    for(let step=1;step<=6;step++){
      const q=step/6;
      const pose=[x+f*width+Math.sin(phase*.86-q*4+i*.81)*q*size*.34,
        y+1+q*length-pulse*2*q];
      townPixelLine(g,...last,...pose,step<3?(rose?c.deepRose:c.deepMint):c.deepJellyShade);
      last=pose;
    }
  }
  bambooPolygon(g,points([[-width,0],[-width*.84,-height*.56],[-width*.45,-height],
    [width*.26,-height],[width*.67,-height*.71],[width*.93,-height*.35],[width,1],
    [width*.55,2],[width*.1,1],[-width*.43,2]]),c.deepJellyShade);
  bambooPolygon(g,points([[-width+1,-1],[-width*.69,-height*.54],[-width*.39,-height+.5],
    [width*.26,-height+.5],[width*.68,-height*.5],[width-1,0],[width*.3,1],[-width*.55,1]]),
    rose?c.deepRose:c.deepJelly);
  townPixelLine(g,x-width*.49,y-height*.73,x+width*.25,y-height*.78,c.deepJellyLit);
  for(const f of [-.44,-.1,.27,.63])px(g,x+f*width,y+1,rose?c.deepJellyLit:c.deepMint);
  px(g,x-width*.38,y-height*.5,c.deepBody);
}

function drawDeepWildlife(g,t,environment,bubbles) {
  const c=PAL,u=environment.currentAge;
  for(const [shoal,[base,y,speed,size]] of [[51,60,5.2,.36],[207,81,4.3,.42],[298,54,3.1,.32]].entries()){
    for(let i=0;i<8;i++){
      const offset=i*5+(i%3)*3;
      const x=(base+u*speed+offset)%(W+44)-22;
      drawDeepFish(g,x,y+(i*11)%13+Math.sin(t*1.36+i*.3+shoal)*1.3,size+(i%4)*.035,1,'silver',t*5+i);
    }
  }
  const rayX=W+38-(u*4.25+214)%(W+83);
  drawDeepRay(g,rayX,85+Math.sin(t*.91)*3,t*1.27);
  const reading=(t-environment.guideAt)/8.5;
  if(environment.guidePage===1&&reading>0&&reading<1){
    const x=279-reading*218,y=78+Math.sin(reading*TAU)*5;
    drawDeepRay(g,x,y,t*1.37);
  }
  for(const [i,[base,y,speed,size,kind,face]] of [
    [43,97,6,.79,'coral',1],[61,90,6,.59,'coral',1],[116,65,8,1,'blue',1],
    [263,96,4,.82,'striped',-1],[279,91,4,.68,'striped',-1],[318,53,5,.73,'blue',-1],
  ].entries()){
    const x=((base+u*speed*face)%(W+44)+W+44)%(W+44)-22;
    drawDeepFish(g,x,y+Math.sin(t*.97+i*.45)*2,size,face,kind,t*4.4+i);
  }
  const jellyAt=environment.guidePage===0?Math.max(environment.jellyAt,environment.guideAt):environment.jellyAt;
  const notice=smooth01((t-jellyAt)/1.55)*smooth01((8+jellyAt-t)/1.9);
  for(const [i,[base,y,size]] of [[96,73,5],[162,74,7],[206,60,9],[258,63,6]].entries()){
    const shift=i===0?notice*19:notice*(58+11*i);
    const x=lerp(base+Math.sin(t*.36+i)*8,229+(i-1.5)*16,Math.min(.84,shift/84));
    drawDeepJelly(g,x,y+Math.sin(t*.83+i*.95)*6-notice*(i%2)*4,size,t*1.65+i*.9,i%2===0);
  }
  if(bubbles>.04)for(let i=0;i<13;i++){
    const q=(t*(.17+i%3*.023)+i*.14)%1;
    const x=35+Math.sin(t*1.2+i*.84+q*5)*4+q*4,y=118-q*88;
    if(i%4===0&&bubbles>.35){
      px(g,x-1,y,c.deepFar);px(g,x+1,y,c.deepGlass);
      px(g,x,y+1,c.deepFar);px(g,x,y-1,c.deepBody);
    }else px(g,x,y,i%3?c.deepFar:c.deepBubble);
  }
}

const deepDroneDuration=11.5,deepCrabDuration=7.5;

function deepDronePose(age) {
  const u=age/deepDroneDuration;
  if(u<0||u>=1)return null;
  const x=-20+u*(W+42),y=67+Math.sin(u*Math.PI)*10+Math.sin(u*TAU*2)*3;
  return [Math.round(x),Math.round(y)];
}

function drawDeepDrone(g,x,y,t) {
  const c=PAL,sweep=Math.sin(t*1.4)*11;
  for(let rise=2;rise<25;rise++){
    const fade=1-rise/26,start=x+9+rise*.52+sweep*rise*.035,spread=.92+rise*.23;
    for(let dx=-Math.ceil(spread);dx<=spread;dx++){
      const noise=((Math.round(start)+dx)*13+(y+rise)*19)%17/17;
      if(noise<fade*.35)px(g,start+dx,y+rise,fade>.65?c.deepSeaGlow:c.deepSeaHigh);
    }
  }
  for(const dx of [-7,4]){
    rect(g,x+dx-2,y-2,5,6,c.deepHull);rect(g,x+dx-1,y-2,3,1,c.deepTool);
  }
  bambooPolygon(g,[[x-10,y-4],[x-7,y-7],[x+7,y-7],[x+11,y-4],[x+10,y+3],[x-8,y+4]],c.deepFishDark);
  bambooPolygon(g,[[x-9,y-4],[x-6,y-6],[x+7,y-6],[x+9,y-3],[x+5,y],[x-8,y]],c.deepOchre);
  rect(g,x-6,y-5,11,1,c.deepPaper);
  rect(g,x-7,y+1,14,2,c.deepSteel);
  rect(g,x+5,y-3,5,4,c.deepHull);rect(g,x+6,y-2,3,2,c.deepMint);
  px(g,x+10,y+1,c.deepLamp);
  px(g,x-9,y-1,Math.sin(t*4)>.1?c.deepOrange:c.deepCopper);
  townPixelLine(g,x-8,y+3,x-5,y+6,c.deepTool);
  townPixelLine(g,x+6,y+3,x+8,y+6,c.deepTool);
  rect(g,x-6,y+6,16,1,c.deepFishDark);
}

function drawDeepReefLife(g,t,environment) {
  const c=PAL;
  for(const [x,y,size] of [[28,110,1],[57,107,.81],[116,105,1],[151,106,.75],[197,104,.9],[287,109,1]]){
    farmOval(g,x,y,Math.round(6*size),2,c.deepReef);
    farmOval(g,x,y-1,Math.round(4*size),1,c.deepStripe);
    for(let i=-3;i<=3;i++){
      const h=(3+Math.abs((x+i*7)%5))*size;
      const tip=x+i*1.55+Math.sin(environment.currentAge*1.9-i*.63+x)*1.4;
      const ty=y-h;
      townPixelLine(g,x+i,y-1,x+i*1.4,ty+2,i%2?c.deepCoral:c.deepJellyShade);
      townPixelLine(g,x+i*1.4,ty+2,tip,ty,i%2?c.deepCoral:c.deepJellyShade);
      px(g,tip,ty,i%2?c.deepRose:c.deepMint);
    }
  }
  const phase=(t-environment.crabAt)/deepCrabDuration;
  if(phase<0||phase>=1)return;
  const path=smooth01((phase-.06)/.87),x=Math.round(94+78*path),y=103+Math.round(Math.sin(path*Math.PI)*1.7);
  const shellScale=smooth01(phase/.12)*smooth01((1-phase)/.13);
  if(shellScale<.3)return;
  const bob=Math.round(Math.sin(t*12)*.55);
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const step=Math.sin(t*17+i*1.9+side)*1.3;
    townPixelLine(g,x+side*(1+i),y-1,x+side*(2+i)+step,y,c.deepOrange);
  }
  farmOval(g,x-2,y-3+bob,Math.round(5*shellScale),Math.max(1,Math.round(3*shellScale)),c.deepCopper);
  townPixelLine(g,x-4,y-4+bob,x,y-4+bob,c.deepSilt);
  px(g,x-2,y-3+bob,c.deepOchre);
  rect(g,x+1,y-2,4,2,c.deepOrange);
  px(g,x+4,y-3,c.deepVoid);px(g,x+6,y-3+(Math.floor(t*3)%2),c.deepCoral);
}
