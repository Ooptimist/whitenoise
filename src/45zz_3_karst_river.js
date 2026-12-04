'use strict';

const caveRiverLayer=makeCanvas(W,H);
const caveRiverTop=Array.from({length:W},(_,x)=>bambooProfile(caveBackShore,x));
const caveRiverDepth=caveRiverTop.map((top,x)=>bambooProfile(caveBank,x)-top);
const caveRiverThreads=(()=>{
  const R=seeded(753);
  return Array.from({length:52},(_,i)=>({
    x:R(),depth:.13+R()*.77,speed:2.9+R()*3,phase:R()*TAU,left:i<13,
  }));
})();
let caveRiverSurface;

function caveRiverY(x,depth) {
  const column=clamp(Math.round(x),0,W-1);
  return caveRiverTop[column]+caveRiverDepth[column]*depth;
}

function paintCaveRiver(g) {
  const c=PAL;
  g.save();g.clip(caveWaterClip);
  rect(g,0,83,W,68,c.caveDeepWater);
  for(let x=0;x<W;x++){
    const w=.05*Math.sin(x*.078)+.025*Math.sin(x*.34);
    const top=caveRiverTop[x],far=caveRiverY(x,.17+w),near=caveRiverY(x,.61+w),shallows=caveRiverY(x,.85+w);
    rect(g,x,top,1,far-top,c.cavePool);
    rect(g,x,far,1,near-far,c.caveWaterShade);
    rect(g,x,near,1,shallows-near,c.caveWater);
    rect(g,x,shallows,1,caveRiverY(x,1)-shallows,c.caveWaterLight);
    if(x%11<7)px(g,x,near+1,c.caveWater);
    if(x%14>4)px(g,x,caveRiverY(x,.96),c.caveSilt);
  }
  for(const [x,y,w,h] of [[38,113,29,17],[67,108,15,19],[117,102,16,23],[153,90,11,19],
    [189,93,13,24],[265,117,29,23],[303,111,21,26]]) {
    for(let i=0;i<h;i++) {
      const u=i/h,mid=x+Math.sin(i*.98+x)*2.3+u*6;
      const span=Math.round((1-u*.88)*w*(.6+.22*Math.sin(i*1.7)));
      if(i%6===4||span<2)continue;
      rect(g,mid-span*.5,y+i,span,1,i%3?c.caveSilt:c.cavePool);
      if(u<.7&&i%4===2)rect(g,mid-span*.23,y+i,Math.max(1,span*.31),1,c.caveReflect);
    }
  }
  const R=seeded(671);
  for(let i=0;i<65;i++) {
    const x=Math.round(R()*319),v=.84+R()*.14,y=caveRiverY(x,v),span=1+Math.round(R()*3);
    rect(g,x,y,span,1,i%4===0?c.caveReflect:c.caveSilt);
  }
  g.restore();
}

function paintCaveRiverObstacles(g) {
  for(const rock of caveIslands)drawCaveBoulder(g,...rock);
  drawCaveSpire(g,...caveEchoSpire);
  drawCaveSpire(g,277,119,16,32,1,9);
  drawCaveRimstone(g);
  drawCaveStone(g);
  drawCaveLantern(g);
  drawCavePearlPool(g);
  drawCaveGuideLantern(g);
}

function drawCaveRiverOutline(g) {
  if(!caveRiverSurface) {
    caveRiverSurface=makeCanvas(W,H);
    workshopWaterOutline(caveRiverSurface.g,caveWaterClip,layer=>{
      for(const rock of caveShoreRocks)drawCaveBoulder(layer,...rock);
      paintCaveRiverObstacles(layer);
    });
  }
  g.drawImage(caveRiverSurface.c,0,0);
}

function paintCaveFish(g,t) {
  const c=PAL;
  for(const [j,x,y,w] of [[0,201,120,5],[1,229,127,7],[2,135,111,4]]) {
    const phase=t*(.34+j*.022)+j*4,travel=Math.sin(phase);
    const xx=Math.round(x+travel*(8+j*3)),yy=Math.round(y+Math.sin(phase*1.7+.5)*2);
    const face=Math.cos(phase)>0?1:-1;
    rect(g,xx-(w>>1),yy,w,1,c.caveReflect);
    rect(g,xx-1,yy+1,2,1,c.caveSilt);
    px(g,xx+face*Math.floor(w/2),yy,c.caveRim);
    const tail=xx-face*Math.ceil(w/2);
    px(g,tail,yy+(Math.sin(t*7+j)>.1?1:-1),c.caveSilt);
  }
}

function paintCaveRiverMotion(target,t,fx,byId) {
  const {c,g}=caveRiverLayer,p=PAL,flow=fx.environment.flow;
  g.clearRect(0,0,W,H);
  paintCaveFish(g,t);
  if(byId.water.vis>.025)for(const thread of caveRiverThreads) {
    const span=thread.left?118:211,origin=thread.left?-8:117;
    const progress=(thread.x+flow*thread.speed/span)%1;
    const x=origin+span*progress;
    const ripple=Math.sin(flow*.87+thread.phase);
    const fade=smooth01(progress*8)*smooth01((1-progress)*10)*smooth01(byId.water.vis*2);
    const w=Math.round(fade*(2+thread.depth*7+ripple*1.7));
    if(w<2)continue;
    const a=caveRiverY(x,thread.depth),b=caveRiverY(x+w,thread.depth);
    townPixelLine(g,x,a,x+w,b,ripple>.76&&w>5?p.caveReflect:p.caveWaterLight);
    if(ripple>.79&&w>5)px(g,x+w-2,b,p.caveRim);
  }
  if(byId.drips.vis>.08)for(const [i,[x,,y]] of caveDrops.entries()) {
    const q=caveDripPhase(t,i);
    if(q>.70)paintCaveRipple(g,x,y,(q-.70)/.30);
  }
  const echo=t-fx.environment.echoAt;
  if(echo<2)for(let i=0;i<3;i++)paintCaveRipple(g,230-i*8,134-i*3,echo/1.35-i*.2);
  if(byId.lantern.vis>.12)for(const [x,y] of [[43,128],[285,140]]) {
    for(let i=0;i<4;i++) {
      const u=Math.sin(t*1.6+i*2.4),w=2+Math.round((u+1)*byId.lantern.vis*2.5);
      rect(g,x+Math.round(u*3)-w/2,y-2-i*3,w,1,i===0?p.caveCopper:p.caveReflect);
    }
  }
  g.globalCompositeOperation='destination-in';
  drawCaveRiverOutline(g);
  g.globalCompositeOperation='source-over';
  target.drawImage(c,0,0);
}

function paintCaveRipple(g,x,y,u) {
  if(u<0||u>=1)return;
  const c=PAL,r=1+Math.round(u*9),v=Math.ceil(r*.26);
  const color=u<.48?c.caveGlint:c.caveReflect,edge=u<.7?c.caveRim:c.caveWaterLight;
  rect(g,x-Math.round(r*.56),y-v,Math.max(1,Math.round(r*.95)),1,edge);
  rect(g,x-Math.round(r*.61),y+v,Math.max(1,Math.round(r*1.1)),1,color);
  px(g,x-r,y,edge);px(g,x+r,y,edge);
}

function caveDripPhase(t,i) {
  return (t*(.34+i*.039)+i*.37)%1;
}

function paintCaveDrips(g,t,power) {
  if(power<.08)return;
  for(const [i,[x,start,y]] of caveDrops.entries()) {
    const q=caveDripPhase(t,i);
    if(q>.70)continue;
    const fall=clamp((q-.17)/.53,0,1),yy=start+(y-start)*fall*fall;
    px(g,x,yy,q<.15?PAL.caveReflect:PAL.caveGlint);
    if(fall>.55)px(g,x,yy-1,PAL.caveRim);
  }
}
