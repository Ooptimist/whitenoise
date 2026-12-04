'use strict';

const millRiverLayer=makeCanvas(W,H);
const millRiverTop=Array.from({length:W},(_,x)=>bambooProfile(millChannelTop,x));
const millRiverDepth=millRiverTop.map((y,x)=>bambooProfile(millChannelBottom,x)-y);
const millCurrentThreads=(()=>{
  const R=seeded(245);
  return Array.from({length:65},()=>[R(),.13+R()*.76,3.6+R()*3.4,R()*TAU]);
})();
let millRiverSurface,millRiverPixels;

function millRiverY(x,p){
  const column=clamp(Math.round(x),0,W-1);
  return millRiverTop[column]+millRiverDepth[column]*p;
}

function paintMillRiver(g) {
  const c=PAL;
  g.save();g.clip(millRiverClip);
  rect(g,0,93,W,55,c.millRiver);
  for(let x=0;x<W;x++) {
    const pulse=Math.sin(x*.064)*.05+Math.cos(x*.167)*.02;
    const far=millRiverY(x,.12+pulse),near=millRiverY(x,.62+pulse),rim=millRiverY(x,.88+pulse);
    rect(g,x,millRiverTop[x],1,far-millRiverTop[x],c.millWaterLit);
    rect(g,x,far,1,near-far,c.millDeep);
    rect(g,x,rim,1,millRiverY(x,1)-rim,c.millWaterLit);
    if(x%13>2)px(g,x,millRiverY(x,.96),c.millEddy);
  }
  for(const [x,y,w,h,ground] of [[11,115,23,16,0],[63,128,48,13,1],[99,129,49,13,1],[156,126,21,13,1],[211,111,20,18,0],
    [253,105,26,18,0],[278,104,28,17,0],[304,100,20,17,0]]) {
    for(let i=0;i<h;i++){
      const f=i/h,span=Math.round(w*(1-f*.76)*(.64+.19*Math.cos(i*1.74+x)));
      if(i%5===4||span<2)continue;
      const xx=x+Math.sin(i*.83+x)*2.4-i*.13;
      rect(g,xx-span/2,y+i,span,1,i%3===0?c.millDeep:c.millRippleShade);
      if(i%4===1&&f<.76)rect(g,xx-span/4,y+i,span*.48,1,ground?c.millTin:c.millWaterLit);
    }
  }
  g.restore();
  for(let x=0;x<W;x+=3){
    const top=Math.round(millRiverY(x,0)),bottom=Math.round(millRiverY(x,1));
    if(x%9!==0)rect(g,x,top,2,1,c.millShore);
    if(x%17<10)rect(g,x,bottom-1,2,1,c.millFoam);
  }
}

function drawMillRiverOutline(g) {
  if(!millRiverSurface){
    millRiverSurface=makeCanvas(W,H);
    workshopWaterOutline(millRiverSurface.g,millRiverClip,layer=>{
      drawMillQuay(layer);drawMillHouse(layer);drawMillFootbridge(layer);drawMillWheel(layer);drawMillGate(layer);
    });
    millRiverPixels=millRiverSurface.g.getImageData(0,0,W,H).data;
  }
  g.drawImage(millRiverSurface.c,0,0);
}

function millRiverHit(x,y) {
  if(!millRiverSurface)drawMillRiverOutline(millRiverLayer.g);
  return millRiverPixels[(y*W+x)*4+3]>127;
}

function drawMillRipple(g,x,y,u,color=PAL.millFoam) {
  if(u<0||u>=1)return;
  const r=2+Math.round(u*8),h=Math.max(1,Math.round(r*.25));
  rect(g,x-Math.round(r*.6),y+h,Math.max(2,Math.round(r*1.1)),1,u<.64?color:PAL.millWaterLit);
  rect(g,x-Math.round(r*.46),y-h,Math.max(2,Math.round(r*.93)),1,PAL.millEddy);
  px(g,x-r,y,PAL.millWaterLit);px(g,x+r,y,PAL.millWaterLit);
}

function drawMillShoal(g,t,fx) {
  const c=PAL,age=t-fx.environment.feedAt;
  const gather=smooth01(age/1.1)*smooth01((4.8-age)/1.5),xFeed=millFeedBasket[0]-4;
  for(const [i,[x,y]] of [[213,121],[249,120],[264,116],[231,115]].entries()) {
    const a=t*(.55+i*.089)+i*1.6,xx=lerp(x,xFeed+(i-1.5)*3,gather)+Math.sin(a)*(3+i),
      yy=lerp(y,126+i%2*3,gather)+Math.cos(a*.8)*2;
    const face=Math.cos(a)>0?1:-1;
    rect(g,xx-2,yy,5,1,c.millRippleShade);rect(g,xx-1,yy+1,2,1,c.millEddy);
    px(g,xx+face*2,yy,c.millWaterLit);
    px(g,xx-face*3,yy+Math.round(Math.sin(t*7+i)),c.millEddy);
    if(gather>.5&&i%2===0)drawMillRipple(g,xx,yy,(age*.68+i*.28)%1,c.millEddy);
  }
  if(age>=0&&age<1.7)for(let i=0;i<3;i++)drawMillRipple(g,xFeed+i*3,129-i%2*3,age/1.35-i*.12);
}

function paintMillRiverMotion(target,t,fx,byId) {
  const {c,g}=millRiverLayer,p=PAL,e=fx.environment;
  g.clearRect(0,0,W,H);
  if(byId.river.vis>.03)for(const [offset,depth,speed,phase] of millCurrentThreads) {
    const progress=(offset+e.flow*speed/328)%1,x=323-progress*328;
    const crest=Math.sin(e.flow*.76+phase),width=Math.round((3+depth*8+crest*2)*byId.river.vis);
    if(width<2||progress<.013||progress>.985)continue;
    const a=millRiverY(x,depth),b=millRiverY(x-width,depth);
    townPixelLine(g,x,a,x-width,b,crest>.72?p.millWaterLit:p.millEddy);
    if(crest>.94&&width>5)px(g,x-width+1,b,p.millFoam);
  }
  drawMillShoal(g,t,fx);
  if(byId.wheel.vis>.035&&byId.river.vis>.035) {
    for(let i=0;i<10;i++){
      const progress=(e.flow*.42+i*.17)%1,x=millWheelCenter[0]+3-progress*21,y=128+i%3*2;
      if(progress<.87) {
        rect(g,x,y,2+progress*5,1,progress<.45?p.millFoam:p.millWaterLit);
        if(i%3===0&&progress<.25)px(g,x+1,y-2,p.millWaterLit);
      }
    }
  }
  if(e.gate>.08&&byId.river.vis>.035)for(let i=0;i<8;i++){
    const u=(e.flow*(1.18+e.gate*.57)+i*.14)%1;
    rect(g,204-u*20+i%4,132+i%3*2+u*2,2+u*5,1,u<.4?p.millFoam:p.millWaterLit);
  }
  g.globalCompositeOperation='destination-in';
  drawMillRiverOutline(g);
  g.globalCompositeOperation='source-over';
  target.drawImage(c,0,0);
}

function millBoatPose(job) {
  if(!job?.playing||job.def.id!=='mill-launch-boat')return [...millBoatRest,0];
  const u=job.age/job.def.duration;
  if(u<.31)return [millBoatRest[0],lerp(millBoatRest[1],140,smooth01((u-.16)/.15)),0];
  if(u>.85)return [millBoatRest[0],lerp(140,millBoatRest[1],smooth01((u-.85)/.15)),0];
  const a=(u-.31)/.54*TAU;
  return [millBoatRest[0]+(1-Math.cos(a))*10,140-Math.sin(a*.5)*5+Math.sin(a)*2,Math.sin(a)*.12];
}

function drawMillBoat(g,job) {
  const c=PAL,[x,y,tilt]=millBoatPose(job);
  g.save();g.translate(Math.round(x),Math.round(y));g.rotate(tilt);
  bambooPolygon(g,[[-6,-1],[6,-1],[3,2],[-3,2]],c.millTimber);
  rect(g,-4,-1,8,1,c.millGrain);
  rect(g,-1,-7,1,6,c.millBoard);
  bambooPolygon(g,[[-1,-7],[3,-2],[-1,-2]],c.millCanvas);
  px(g,0,-6,c.millBrickLit);g.restore();
}
