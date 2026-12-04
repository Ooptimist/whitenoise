'use strict';

const bambooPondProfile = [[135,29,49],[138,18,65],[144,7,76],[150,-2,83],
  [156,-5,86],[162,-6,83],[168,-8,76],[174,-8,72],[180,-8,73]];
const bambooPondTop=bambooPondProfile[0][0];
const bambooPondClip=new Path2D();
const bambooPondRows=Array.from({length:H-bambooPondTop},(_,i)=>{
  const y=bambooPondTop+i;
  let j=1;
  while(y>bambooPondProfile[j][0])j++;
  const [a,left,right]=bambooPondProfile[j-1], [b,endLeft,endRight]=bambooPondProfile[j];
  const t=smooth01((y-a)/(b-a));
  const row={y,left:Math.round(lerp(left,endLeft,t)),right:Math.round(lerp(right,endRight,t))};
  bambooPondClip.rect(row.left,y,row.right-row.left+1,1);
  return row;
});
const bambooPondObstacles=Array.from({length:Math.ceil(bambooPondRows.length/7)},(_,i)=>{
  const band=bambooPondRows.slice(i*7,i*7+7);
  return {x:0,y:band[0].y,w:Math.max(...band.map(r=>r.right+2)),h:band.length-1};
});

function bambooPondHit(x,y) {
  const row=bambooPondRows[y-bambooPondTop];
  return !!row&&x>=row.left&&x<=row.right;
}

function drawBambooPondMask(g) {
  g.fillStyle='#fff';g.fill(bambooPondClip);
}

function drawBambooPondBed(g) {
  for(const {y,left,right} of bambooPondRows) {
    rect(g,left-4,y,right-left+9,1,PAL.bambooGrass);
    rect(g,left-2,y,right-left+5,1,PAL.bambooStoneShade);
    rect(g,left,y,right-left+1,1,PAL.bambooWaterRim);
    const depth=y-bambooPondTop;
    if(depth>1)rect(g,left+2,y,right-left-4,1,depth<9||depth>32?PAL.bambooWater:PAL.bambooWaterDeep);
    if(depth>2&&y%4!==0) {
      rect(g,right-3,y,3,1,PAL.bambooWater);
      rect(g,left+1,y,2,1,PAL.bambooWater);
    }
  }
}

function drawBambooPondRim(g) {
  const banks=[[18,144,9,4],[28,139,7,3],[51,139,9,4],[66,142,8,3],[76,148,7,4],
    [81,154,8,5],[86,159,4,2],[81,165,4,3],[75,169,6,3],[73,175,7,3],[71,180,5,2],[4,152,8,5]];
  for(const [x,y,w,h] of banks)bambooRock(g,x,y,w,h,true);
  for(const [x,y,h] of [[15,147,8],[23,144,5],[68,144,7],[87,156,7],[83,168,6],[75,179,8]]) {
    bambooFern(g,x,y,h);
  }

  bambooRock(g,34,139,10,7,true);
  rect(g,32,132,3,7,PAL.bambooDeep);
  townPixelLine(g,31,130,44,137,PAL.bambooDeep);
  townPixelLine(g,31,129,44,136,PAL.bambooCulm);
  townPixelLine(g,33,129,43,134,PAL.bambooCulmLight);
  px(g,38,133,PAL.bambooDeep);px(g,42,135,PAL.bambooLeafLight);
  rect(g,44,135,2,3,PAL.bambooDeep);px(g,44,135,PAL.bambooCulmLight);
}

const bambooPads=[[18,156,5],[25,159,4],[52,150,4],[59,154,6],[68,157,4],
  [14,173,5],[31,175,7],[40,171,5],[61,173,4]];
const bambooWaterLanding={x:46,y:145};
const bambooPondGlints=(()=>{
  const R=seeded(214);
  const first=145-bambooPondTop;
  return Array.from({length:25},()=>{
    const row=bambooPondRows[first+Math.floor(R()*(bambooPondRows.length-first))];
    return {y:row.y,x:Math.round(lerp(row.left+6,row.right-6,R())),phase:R()*TAU,length:2+Math.floor(R()*6)};
  });
})();

function drawBambooLotus(g,t,wind) {
  for(const [i,[x,y,w]] of bambooPads.entries()) {
    const lean=Math.round(Math.sin(t*.87+i*.72)*wind*.9);
    flat(g,x+lean+1,y+1,w,Math.max(1,Math.round(w*.37)),PAL.pondPadShade);
    flat(g,x+lean,y,w,Math.max(1,Math.round(w*.38)),i%3?PAL.pondPad:PAL.bambooLeaf);
    for(let j=0;j<3;j++) {
      px(g,x+lean-w+1+j,y-1-(j===2?1:0),PAL.pondPadLight);
    }
    townPixelLine(g,x+lean+1,y,x+lean+w,y+1,PAL.bambooWaterDeep);
    px(g,x+lean,y,PAL.bambooLeafLight);
    if(i===3||i===6) {
      const cx=x+lean-1,shade=i===3?PAL.pondPetal:PAL.rg7, light=i===3?PAL.sp3:PAL.frm;
      bambooPolygon(g,[[cx-5,y-5],[cx-2,y-4],[cx-3,y-7],[cx,y-6],
        [cx+1,y-8],[cx+2,y-5],[cx+5,y-6],[cx+3,y-2],[cx-2,y-2]],shade);
      rect(g,cx-2,y-5,4,2,light);px(g,cx,y-4,PAL.br1);
      px(g,cx-3,y-3,shade);px(g,cx+2,y-4,light);
    }
  }
}

function drawBambooKoi(g,t) {
  for(const [i,phase] of [[0,0],[1,2]]) {
    const age=t*(i?.29:.24)+phase, sign=Math.cos(age)>0?1:-1;
    const x=Math.round(42+Math.sin(age)*(i?22:19));
    const y=Math.round(162+Math.cos(age*1.15+phase)*(i?7:5));
    const flick=Math.round(Math.sin(t*5+i));
    const tone=i?PAL.ck1:PAL.bambooMetalLight;
    flat(g,x,y+1,4,1,PAL.bambooWater);
    rect(g,x-3,y-1,7,2,tone);
    rect(g,x-1,y-1,2,2,i?PAL.bambooWood:PAL.rg7);
    px(g,x+sign*3,y-1,PAL.bambooPatina);
    townPixelLine(g,x-sign*3,y,x-sign*6,y+flick,PAL.bambooBronze);
    px(g,x+sign,y-2,PAL.bambooWaterRim);
  }
}

function drawBambooInlet(g,travel,strength) {
  if(strength<.025)return;
  const landing=bambooWaterLanding;
  for(let y=137;y<landing.y;y++) {
    const t=(y-137)/(landing.y-137),x=Math.round(45+t*t);
    const gleam=Math.sin((y-travel)*1.45)*strength;
    rect(g,x,y,t>.72&&strength>.64?2:1,1,gleam>.19?PAL.bambooWaterLight:PAL.bambooWaterRim);
    if(gleam>.71)px(g,x,y,PAL.trRim);
  }
  rect(g,landing.x-1,landing.y,3,1,strength>.41?PAL.bambooWaterLight:PAL.bambooWaterRim);
  for(let i=0;i<2;i++) {
    const p=(travel*.115+i*.5)%1;
    if(p>.67||strength<.34)continue;
    const side=i===0?-1:1;
    px(g,landing.x+side*Math.round(1+p*6),landing.y-Math.round(11*p*(1-p)),PAL.bambooWaterLight);
  }
}

function drawBambooInletRipples(g,travel,strength) {
  const {x,y}=bambooWaterLanding;
  for(let i=0;i<3;i++) {
    const phase=(travel*.046+i/3)%1;
    const energy=(1-phase)*strength;
    if(energy<.14)continue;
    const rx=2+phase*22,ry=1+phase*7;
    const color=energy>.60?PAL.bambooWaterLight:energy>.26?PAL.bambooWaterRim:PAL.bambooWater;
    for(const [first,last] of [[.09,1.26],[1.46,2.95],[3.20,4.13],[4.62,5.91]]) {
      const steps=Math.max(2,Math.ceil((last-first)*rx*.65));
      for(let j=0;j<=steps;j++) {
        const angle=lerp(first,last,j/steps);
        px(g,Math.round(x+Math.cos(angle)*rx),Math.round(y+Math.sin(angle)*ry),color);
      }
    }
  }
}

function drawBambooWater(g,t,fx,stream) {
  const e=fx.environment,wind=fx.windI,winter=fx.season.snowCover;
  g.save();g.clip(bambooPondClip);
  if(winter>.25)for(const {y,left,right} of bambooPondRows) {
    const reach=Math.round(winter*(1.7+1.1*Math.sin(y*.73)));
    if(y%7<5)rect(g,right-reach,y,reach,1,PAL.farmSnowSlope);
    if(y%6<4)rect(g,left,y,reach,1,PAL.farmSnowSlope);
  }
  for(const [i,x] of [6,15,28,54,68,79].entries()) {
    for(let y=140;y<170-i%3*4;y++) {
      if((y+i*5)%8>5)continue;
      const bend=Math.round(Math.sin(y*.37+t*.63+i)*(wind*.8+.5));
      rect(g,x+bend,y,i%3?1:2,1,i%2?PAL.bambooWater:PAL.bambooDeep);
    }
  }
  // Broad reflections stay anchored in the pond while their lengths breathe independently.
  for(const mark of bambooPondGlints) {
    const pulse=.5+.5*Math.sin(t*.68+mark.phase);
    const width=Math.max(1,Math.round(mark.length*(.43+pulse*.57)));
    const drift=Math.round(Math.sin(t*.76+mark.phase*1.3)*wind*.9);
    rect(g,mark.x+drift-(width>>1),mark.y,width,1,pulse>.63?PAL.bambooWaterRim:PAL.bambooWater);
  }
  drawBambooInletRipples(g,e.waterTravel,stream);
  drawBambooKoi(g,t);
  drawBambooLotus(g,t,wind);
  g.restore();
  drawBambooPondRim(g);
  drawBambooInlet(g,e.waterTravel,stream);
}

function bambooBellPose(bell) {
  const age=clamp(3.2-(bell?.on?bell.annT:0),0,3.2);
  const fade=1-smooth01(age/3.2);
  return { x:bambooBellX+Math.round(Math.sin(age*5.8)*3*fade),
    striker:Math.round(Math.sin(age*12)*7*Math.exp(-age*2.1)*fade) };
}

function bambooBellHalfWidth(y) {
  return y<93?4:y<99?7:y<111?8+Math.floor((y-99)/4):y<116?12:13;
}

function drawBambooBell(g,pose) {
  const {x}=pose;
  townPixelLine(g,bambooBellX,80,x,89,PAL.bambooWoodDark);
  rect(g,x-3,88,7,4,PAL.bambooPatina);
  for(let y=92;y<118;y++) {
    const hw=bambooBellHalfWidth(y);
    rect(g,x-hw,y,hw*2+1,1,PAL.bambooBronze);
    rect(g,x-hw,y,2,1,PAL.bambooPatina);
    px(g,x-hw+2,y,PAL.bambooMetalLight);
    rect(g,x+hw-2,y,3,1,PAL.bambooPatina);
  }
  for(const y of [99,110,114]) {
    const hw=bambooBellHalfWidth(y);
    rect(g,x-hw,y,hw*2+1,1,PAL.bambooPatina);
    rect(g,x-hw+2,y+1,hw*2-3,1,PAL.bambooMetalLight);
  }
  for(const dx of [-5,0,5]) {
    rect(g,x+dx,103,2,3,PAL.bambooPatina);
    px(g,x+dx,103,PAL.bambooMetalLight);
  }
  rect(g,x-13,116,27,2,PAL.bambooMetalLight);
  rect(g,x-13,118,27,1,PAL.bambooWoodDark);
  rect(g,x-1,119,3,2,PAL.bambooWoodDark);
}

function drawBambooStriker(g,pose) {
  const x=83-pose.striker;
  townPixelLine(g,85,80,x+3,111,PAL.bambooWoodDark);
  townPixelLine(g,96,80,x+25,111,PAL.bambooWoodDark);
  bambooPolygon(g,[[x,108],[x+25,108],[x+27,110],[x+25,114],[x,114],[x-2,111]],PAL.bambooWoodDark);
  rect(g,x+1,109,24,3,PAL.bambooWood);
  rect(g,x+3,109,21,1,PAL.bambooWoodLight);
  rect(g,x+4,108,2,6,PAL.bambooPatina);
  rect(g,x+21,108,2,6,PAL.bambooPatina);
}

function drawBambooMallet(g,item) {
  const phase=item?.on&&item.vis>.37?item.kph/item.def.knock:1;
  const y=bambooMuyu.y-16-Math.round(Math.sin(clamp(phase,0,1)*Math.PI)*6);
  const x=bambooMuyu.x+1;
  townPixelLine(g,x+15,y-7,x+1,y,PAL.bambooWoodLight);
  flat(g,x,y,3,2,PAL.bambooWoodDark);
  rect(g,x-1,y-1,2,1,PAL.bambooWoodLight);
}

function createBambooEffects() {
  return {cloudCover:0,waterTravel:0,leafTravel:0,bellOn:true,...createBambooInteractions()};
}

function updateBambooEffects(dt,fx,byId,allPets,t) {
  const e=fx.environment,wind=fx.windI;
  e.waterTravel+=dt*byId.stream.vis*17;
  e.leafTravel+=dt*(.45+wind*.55);
  fx.petSway=clamp(Math.round((Math.sin(t*.86)*1.5+Math.sin(t*.32+.7)*.77)*wind),-2,2);
  const bell=byId.bell;
  if(bell.on&&!e.bellOn&&bell.src) {
    triggerItem(bell,true);
    const accent=bell.src.acc[0];
    accent.next=Math.max(accent.next,AE.ctx.currentTime+accent.every);
  }
  e.bellOn=bell.on;
  updateBambooInteractions(e,dt,byId,wind);
  updateBambooBirds(byId.birds,dt);
}

const bambooWindLayers=new Map();
function bambooWindLayer(sway) {
  if(bambooWindLayers.has(sway))return bambooWindLayers.get(sway);
  const {c,g}=makeCanvas(W,H);
  for(const stalk of bambooFrontStalks)bambooCulm(g,stalk,bambooNearTones,sway);
  const layer={c,pixels:g.getImageData(0,0,W,H).data};
  bambooWindLayers.set(sway,layer);
  return layer;
}

function drawBambooLeaves(g,fx,dn) {
  const e=fx.environment;
  if(fx.windI<.14)return;
  for (let i=0;i<8;i++) {
    const p=(e.leafTravel*.057+i*.173)%1;
    const x=Math.round(22+(i*63)%247+p*21+Math.sin(p*TAU*1.3+i)*7);
    const y=Math.round(10+(i*19)%36+p*104);
    if(p>.92||y>130)continue;
    px(g,x,y,i%3?PAL.bambooLeafLight:PAL.bambooMetalLight);
    px(g,x+(i%2?1:-1),y+1,PAL.bambooLeaf);
  }
}

function drawBambooGlow(g,fx,t,dn) {
  if(dn.lit<.03)return;
  const lantern=fx.environment.lampGlow;
  drawBambooLanternFloor(g,lantern*dn.lit);
  g.save();
  g.globalCompositeOperation='screen';
  for(const [x,y,radius,power] of [
    [bambooLantern.x,bambooLantern.y-21,32,.25*lantern],
    ...bambooTempleLanterns.map(x=>[x,bambooHallLanternTop+7,25,.21]),
    [bambooGate.x+bambooGate.w/2,100,35,.10],
  ]) {
    const halo=g.createRadialGradient(x,y,1,x,y,radius);
    halo.addColorStop(0,`rgba(255,187,105,${power*dn.lit})`);
    halo.addColorStop(1,'rgba(255,187,105,0)');
    g.fillStyle=halo;g.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  for(let i=0;i<9;i++) {
    const phase=t*.62+i*1.9, x=Math.round(15+(i*37)%299+Math.sin(phase)*6);
    const y=Math.round(119+(i*23)%49+Math.sin(phase*1.4)*5);
    const alpha=smooth01((Math.sin(phase*2+i)+.2)/1.1)*dn.lit*.77;
    if(alpha>.11)rect(g,x,y,1,1,`rgba(255,230,140,${alpha})`);
  }
  g.restore();
}
