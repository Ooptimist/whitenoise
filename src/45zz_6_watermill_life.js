'use strict';

const millRoadLamps=[{x:16,y:151,top:132,id:'millRoadLampA'},{x:252,y:148,top:128,id:'millRoadLampB'}];

function drawMillRoadLamp(g,{x,y,top}) {
  const c=PAL;
  drawMillStone(g,x,y,10,4);
  rect(g,x-1,top-6,3,y-top+5,c.millTimber);
  rect(g,x,top-6,1,y-top+3,c.millGrain);
  townPixelLine(g,x,top-6,x+5,top-6,c.millIron);
  rect(g,x+4,top-6,2,4,c.millIron);
  sceneLantern(g,x+4,top,1,c.millTimber,c.millTin,c.millCanvas);
  rect(g,x-2,y-5,5,2,c.millIron);
}

function millRoadLampAt(x,y) {
  return millRoadLamps.findIndex(({id})=>sceneWorkshopCasterHit(WATERMILL,id,x,y));
}

function drawMillRoadLampFlame(g,{x,top},t) {
  const c=PAL;
  rect(g,x+2,top+1,5,6,c.millWindow);
  rect(g,x+3,top+2,2,4,c.millGrainGold);
  px(g,x+4,top+4+(Math.sin(t*6+x)>.1),c.millCanvas);
}

function updateMillCookSmoke(e,dt,t,clock) {
  const rate=sceneMealSmokeLevel(clock);
  if(rate>.04&&(e.cookSmokeWait-=dt*rate)<=0){
    e.cookSmoke.push({x:112+rand(-1,1),y:53,age:0,life:rand(3.2,4.1),rise:rand(4.9,6.4),phase:rand(TAU)});
    e.cookSmokeWait=rand(.45,.68);
  }
  if(rate<=.04)e.cookSmokeWait=0;
  for(const puff of e.cookSmoke){
    puff.age+=dt;puff.y-=puff.rise*dt;
    puff.x+=(1.7+(.95+puff.age*.38)*Math.sin(puff.phase+t*1.3))*dt;
  }
  e.cookSmoke=e.cookSmoke.filter(puff=>puff.age<puff.life);
}

function drawMillCookSmoke(g,puffs,dn) {
  const ink=farmSeasonTone(dn,'millRidgeMist'),edge=farmSeasonTone(dn,'millCanvas');
  g.save();
  for(const puff of puffs){
    const u=puff.age/puff.life,x=Math.round(puff.x),y=Math.round(puff.y),width=2+Math.round(u*4.5);
    const strength=.63*smooth01(puff.age/.19)*(1-smooth01((u-.17)/.83));
    g.globalAlpha=strength;
    rect(g,x-width,y,width*2+1,1,edge);
    rect(g,x-Math.round(width*.48),y+1,width+1,1,ink);
    g.globalAlpha=strength*.68;
    rect(g,x-width+2,y-1,Math.round(width*1.3),1,ink);
    if(u>.23)px(g,x+width-1,y-2,edge);
  }
  g.restore();
}
