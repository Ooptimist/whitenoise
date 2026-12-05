'use strict';

const springFarRidge=[[0,78],[23,69],[42,71],[63,57],[75,43],[81,41],[87,45],[96,47],[120,59],[134,55],[153,65],
  [176,48],[187,41],[194,35],[204,42],[215,49],[234,63],[247,54],[266,56],[282,67],[320,73]];
const springNearRidge=[[0,67],[19,64],[42,74],[71,81],[104,92],[137,89],[159,101],[185,98],[224,86],[254,84],[286,69],[319,63]];
const springPoolEdge=[[89,97,184],[94,73,213],[102,55,226],[112,38,245],[122,41,254],[134,57,255],[143,79,237],[151,105,211],[157,142,178]];
const springPoolRows=Array.from({length:69},(_,i)=>{
  const y=89+i;
  let j=1;
  while(j<springPoolEdge.length-1 && springPoolEdge[j][0]<y)j++;
  const [y0,l0,r0]=springPoolEdge[j-1],[y1,l1,r1]=springPoolEdge[j], u=(y-y0)/(y1-y0);
  return {y,left:Math.round(lerp(l0,l1,u)+Math.sin(y*.55)*1.3),right:Math.round(lerp(r0,r1,u)+Math.sin(y*.32)*1.8)};
});
const springPoolClip=new Path2D();
for(const {y,left,right} of springPoolRows)springPoolClip.rect(left,y,right-left+1,1);
const springBathSeats=[106,124].map((x,i)=>({x,y:152,approach:{x,y:161},facing:i?-1:1,hit:[x-7,146,x+7,157]}));
const springRestSeats=sceneBenchSeats('springBench',[270,292],162,173)
  .map(seat=>({...seat,hit:[seat.hit[0],157,seat.hit[2],166]}));
const springSoakEntries=[
  {approach:[80,163],ledge:[88,151],pool:[108,137],steps:[[94,144,12],[90,149,16],[85,154,19]],
    hit:[76,142,97,157]},
  {approach:[227,163],ledge:[221,151],pool:[205,136],steps:[[215,144,12],[220,149,16],[225,154,19]],
    hit:[213,142,235,157]},
];
const springSoakTimes={ledge:.55,wet:1.20,exit:7.4,dry:8.6,end:9.18};
const springRocks=[[124,92,10,4],[154,93,20,7],[190,96,19,8],[208,99,9,5],[222,104,17,8],[242,115,17,7],
  [252,125,23,12],[252,133,9,5],[241,141,17,7],[207,153,11,6],
  [176,157,23,9],[156,158,14,5],[133,157,17,7],[112,154,24,8],[95,151,9,5],
  [62,141,16,8],[50,136,9,6],[45,132,18,11],[37,121,19,9],[49,114,12,7],[56,110,12,6],
  [78,104,18,8],[98,98,17,8],[30,151,11,7],[282,148,15,9]];
const springLanterns=[[48,112],[242,110]];
const springInlet={x:72,y:106}, springBucket=[264,155];
const springTeaStove=[294,135];
const springInletRock=[springInlet.x-5,springInlet.y-2,20,12];
function springRockProfile(x,y,w,h) {
  const tilt=(x%7-3)*.04;
  return [[x-w*.52,y-1],[x-w*.43,y-h*.58],[x-w*(.23+tilt),y-h],[x+w*(.16+tilt),y-h+.4],
    [x+w*.42,y-h*.64],[x+w*.51,y-1],[x+w*.18,y+1],[x-w*.20,y+1]];
}
const springOpenWater=new Uint8Array(W*H);
const springUncoveredWater=(()=>{
  const ctx=document.createElement('canvas').getContext('2d');
  const rockMask=new Path2D(),water=new Path2D();
  for(const rock of [...springRocks,springInletRock]) {
    const [first,...edge]=springRockProfile(...rock);
    rockMask.moveTo(...first);
    edge.forEach(point=>rockMask.lineTo(...point));
    rockMask.closePath();
  }
  for(const entry of springSoakEntries)for(const [x,y,w] of entry.steps)rockMask.rect(x-(w>>1),y,w,5);
  for(const {y,left,right} of springPoolRows) {
    let start=left;
    for(let x=left;x<=right+1;x++) {
      if(x<=right && !ctx.isPointInPath(rockMask,x+.5,y+.5)){
        springOpenWater[y*W+x]=1;
        continue;
      }
      if(x>start)water.rect(start,y,x-start,1);
      start=x+1;
    }
  }
  return water;
})();
const springSubmerged=makeCanvas(32,20);
springSubmerged.g.fillRect(0,0,32,20);
const springTowelAnchor={
  petB:[0,0],petRabbit:[1,1],petCorgi:[3,1],petRedPanda:[4,0],
  petHedgehog:[2,3],petFerret:[4,1],petDuck:[1,0],petCapybara:[3,0],
  petPanda:[2,0],petFox:[3,0],petPenguin:[0,0],petSquirrel:[3,1],
  petOtter:[3,0],petSheep:[3,1],petFrog:[1,1],petTit:[2,0],petTurtle:[5,3],
};

function springWaterAt(x,y) {
  x=Math.floor(x);y=Math.floor(y);
  return x>=0&&x<W&&y>=0&&y<H&&springOpenWater[y*W+x]===1;
}

function springDropTouchesPool(x,y,sprite) {
  const row=springPoolRows[y-springPoolEdge[0][0]];
  if(row&&x>=row.left&&x<=row.right)return true;
  const half=sprite.width>>1;
  // The held sprite is lifted five pixels above the pointer.
  for(let yy=y-5-sprite.height;yy<=y-5;yy++) {
    for(let xx=x-half;xx<x-half+sprite.width;xx++) {
      if(springWaterAt(xx,yy))return true;
    }
  }
  return false;
}

function springDropTarget(p,x,y) {
  x=Math.floor(x);y=Math.floor(y);
  if(x<0||x>=W||y<0||y>=H)return null;
  const sprite=SPR[p.spr][0];
  if(!springDropTouchesPool(x,y,sprite)||(!springWaterAt(x,y)&&petSeatAt(x,y,p)))return null;
  const occupied=pets.filter(q=>q!==p&&q!==dragPet&&q.on&&q.interaction?.kind==='soak').map(q=>{
    const pose=springSoakPose(q),job=q.interaction;
    return pose?.depth?[pose.x,pose.waterline]:job.drop?.position??job.prop.entry.pool;
  });
  const radius=Math.max(4,Math.round(sprite.width*.4));
  const fits=(xx,yy)=>springWaterAt(xx-radius,yy)&&springWaterAt(xx,yy)&&springWaterAt(xx+radius,yy)&&
    springWaterAt(xx,yy+3)&&!occupied.some(([ax,ay])=>Math.hypot(xx-ax,yy-ay)<19);
  let position=fits(x,y)?[x,y]:null,best=position?0:Infinity;
  for(const {y:yy,left,right} of springPoolRows) {
    const vertical=(yy-y)**2;
    if(vertical>=best)continue;
    const range=Math.floor(Math.sqrt(best-vertical));
    const low=Math.max(left+radius,x-range),high=Math.min(right-radius,x+range);
    for(let xx=low;xx<=high;xx++) {
      const distance=vertical+(xx-x)**2;
      if(distance>=best||!fits(xx,yy))continue;
      best=distance;position=[xx,yy];
    }
  }
  if(!position)return null;
  const distance=entry=>Math.hypot(entry.pool[0]-position[0],entry.pool[1]-position[1]);
  const entry=springSoakEntries.reduce((a,b)=>distance(b)<distance(a)?b:a);
  return {entry,position};
}

function finishSpringPetDrag(p,point,_fx,moved) {
  const bath=p.interaction?.holdForDrag?p.interaction:null;
  if(!moved||!point){
    if(!bath)return false;
    [p.x,p.y]=bath.prop.entry.approach;
    p.state='idle';
    return true;
  }
  const drop=springDropTarget(p,point.x,point.y);
  if(!drop){
    if(bath)interruptPetInteractions(p);
    return false;
  }
  const prop=HOTSPRING.petProps.find(candidate=>candidate.entry===drop.entry);
  standPet(p);
  [p.x,p.y]=drop.entry.approach;
  p.target=p.routeTarget=p.seatTarget=null;
  p.route=[];
  p.stuck=0;
  p.state='idle';
  p.facing=drop.position[0]<W/2?1:-1;
  makePetInteraction(p,'soak',Infinity,{prop,drop,manual:true,holdForDrag:true});
  return true;
}

function springSoakPose(p) {
  if(p===dragPet&&moved) {
    const drop=springDropTarget(p,state.px,state.py);
    if(drop) {
      const [x,y]=drop.position;
      return {x,y,overWater:true,shadow:false};
    }
    if(p.interaction?.holdForDrag)return null;
  }
  const job=p.interaction;
  if(!p.on||job?.kind!=='soak'||job.stop)return null;
  const {age}=job,{ledge,wet,exit,dry}=springSoakTimes;
  if(job.drop) {
    const [x,y]=job.drop.position;
    const immersion=smooth01(age/.48);
    const surface=y+Math.sin(age*4)*.55*immersion;
    const depth=Math.round(SPR[p.spr][0].height*.43*immersion);
    return {x,y:surface+depth-(1-immersion)*5,
      waterline:Math.round(surface),depth,overWater:true,shadow:false};
  }
  const {ledge:[lx,ly],pool:[wx,wy]}=job.prop.entry;
  const approach=age<wet?age:age>exit?wet*(1-clamp((age-exit)/(dry-exit),0,1)):wet;
  const onStep=smooth01(approach/ledge);
  const inWater=smooth01((approach-ledge)/(wet-ledge));
  const surface=lerp(lerp(p.y,ly,onStep),wy,inWater)+Math.sin(age*4)*.55*inWater;
  const sprite=SPR[p.spr][0],depth=Math.round(sprite.height*.43*inWater);
  const shaking=age>dry?Math.sin((age-dry)*38)*Math.max(0,1-(age-dry)*2):0;
  const x=lerp(lerp(p.x,lx,onStep),wx,inWater)+shaking;
  const y=surface+depth-Math.sin(inWater*Math.PI)*2;
  return {x,y,waterline:Math.round(surface),depth,overWater:depth>0,shadow:depth===0};
}

function drawSpringBathTowel(g,p,_fx,img) {
  const job=p.interaction;
  if(job?.kind!=='soak'||job.stop||(p===dragPet&&moved))return;
  const fadeOut=job.drop?1:smooth01((springSoakTimes.dry+.26-job.age)/.33);
  const amount=smooth01(job.age/(job.drop ? .24 : .38))*fadeOut;
  if(amount<=0)return;
  const [headX,headY]=springTowelAnchor[p.spr]??[0,0];
  const w=clamp(Math.round(img.width*.45),5,7),x=headX-(w>>1);
  const y=-img.height+headY;
  g.save();g.globalAlpha*=amount;
  rect(g,x+1,y-1,w-2,1,PAL.farmSnow);
  rect(g,x,y,w,1,PAL.w);
  rect(g,x,y+1,w,1,PAL.springSnowTint);
  px(g,x+w-1,y+2,PAL.springSteam);
  g.restore();
}

function springSoakMasks(p) {
  const pose=springSoakPose(p);
  if(!pose?.depth)return [];
  const x=Math.round(pose.x)-16,y=pose.waterline;
  return [{image:springSubmerged.c,x,y,bounds:{left:x,top:y,right:x+31,bottom:y+19},alphaAt:()=>255}];
}

function drawSpringSoakEffects(g,p) {
  if(p===dragPet)return;
  const pose=springSoakPose(p);
  if(!pose)return;
  const {age}=p.interaction,{wet,exit,dry}=springSoakTimes;
  const drop=p.interaction.drop;
  const {x,waterline,depth}=pose;
  g.save();
  if(depth>0) {
    g.globalAlpha=.57;
    const span=Math.ceil(SPR[p.spr][0].width*.47);
    rect(g,x-span,waterline,span*2,1,PAL.springShallow);
    const phase=(age*.74)%1;
    const spread=span+phase*5;
    g.globalAlpha=(1-phase)*.75;
    rect(g,x-spread-3,waterline+1+phase*2,4+phase*3,1,PAL.springRipple);
    rect(g,x+spread-1,waterline+1+phase*2,4+phase*3,1,PAL.springRipple);
    if(age>wet+.9&&(drop||age<exit-.3)) {
      const steam=(age*.71)%1,fade=Math.sin(steam*Math.PI);
      g.globalAlpha=fade*.7;
      px(g,x+9+steam*3,waterline-11-steam*9,PAL.springSteam);
      rect(g,x+13+steam*2,waterline-10-steam*7,2,1,PAL.springSteam);
    }
  }
  for(const beat of drop?[.22]:[wet-.14,exit,dry]) {
    const t=(age-beat)/.48;
    if(t<0||t>=1)continue;
    g.globalAlpha=(1-t)*.86;
    for(const side of [-1,1])for(let i=0;i<3;i++){
      px(g,x+side*(4+(5+i*2)*t),waterline-Math.sin(t*Math.PI)*(4+i*1.5),i===0?PAL.springSteam:PAL.springRipple);
    }
  }
  g.restore();
}

function drawSpringPine(g,x,base,h,tone) {
  const c=PAL;
  const colors=tone===0?[c.springMid,c.springFar,c.springHill]:tone===1?[c.springFir,c.springFirLit,c.springHill]:
    [c.springFirDark,c.springFir,c.springFirLit];
  rect(g,x-1,base-h+5,3,h-4,c.springStoneDark);
  for(let r=0;r<h;r++) {
    const y=base-h+r, tier=r%Math.max(4,Math.floor(h/5)), width=Math.round(1+r*.19+tier*.41);
    const left=x-width+Math.round(Math.sin(x+r*.33)),right=x+width-(r%3===0?1:0);
    rect(g,left,y,right-left+1,1,colors[0]);
    if(r%6<4)rect(g,left+1,y,Math.max(1,Math.round(width*.84)),1,colors[1]);
    if(r%8===4)px(g,right-1,y,colors[2]);
  }
}

function drawSpringRock(g,x,y,w,h) {
  const c=PAL;
  const [left,shoulder,top,crest,slope,right,base,heel]=springRockProfile(x,y,w,h);
  const facet=[x+w*.06,y-h*.39];
  farmOval(g,x+1,y+1,w*.57,2,c.springStoneDark);
  bambooPolygon(g,[left,shoulder,top,crest,slope,right,base,heel],c.springStoneDark);
  bambooPolygon(g,[left,shoulder,facet,heel],x%3?c.springRockMoss:c.springStoneSeam);
  bambooPolygon(g,[shoulder,top,crest,slope,facet],x%4?c.springStone:c.springStoneWarm);
  bambooPolygon(g,[slope,right,base,facet],c.springStoneSeam);
  townPixelLine(g,...shoulder,...top,c.springStoneLit);
  townPixelLine(g,...top,crest[0]-1,crest[1],c.springStoneLit);
  if(w>=14) {
    townPixelLine(g,top[0]+2,top[1]+2,facet[0],facet[1]-1,c.springStoneWarm);
    rect(g,x+w*.14,y-h*.39,Math.floor(w*.23),1,c.springRockMoss);
  }
}

function drawSpringLodge(g) {
  const c=PAL;
  rect(g,230,73,90,44,c.springCedarDark);
  rect(g,235,78,85,35,c.springCedar);
  sceneWoodGrain(g,[235,81,85,32],303,c.springCedarDark,c.springCedarLit);
  bambooPolygon(g,[[231,110],[320,110],[320,118],[221,118]],c.springDeckFace);
  rect(g,222,118,98,3,c.springStoneDark);rect(g,225,118,95,1,c.springStoneLit);
  rect(g,220,121,100,2,c.springStoneSeam);
  for(const x of [234,273,310]) {
    rect(g,x,76,5,40,c.springCedarDark);rect(g,x+1,79,2,34,c.springCedarLit);
    rect(g,x,112,5,3,c.springStoneSeam);
  }
  for(const [x,y,w] of [[242,84,27],[287,83,16]]) {
    rect(g,x-2,y-2,w+4,24,c.springCedarDark);rect(g,x,y,w,20,c.springScreen);
    rect(g,x,y,w,3,c.springCedarLit);
    for(let xx=x+4;xx<x+w;xx+=5)rect(g,xx,y,1,20,c.springCedar);
    for(const yy of [y+6,y+12,y+17])rect(g,x,yy,w,1,c.springCedar);
    rect(g,x-4,y+21,w+8,1,c.springCedarLit);rect(g,x-3,y+22,w+6,1,c.springCedarDark);
  }
  rect(g,277,87,8,26,c.springRoofJoint);
  rect(g,278,90,6,19,c.springCedar);rect(g,278,108,6,2,c.springCedarLit);px(g,282,101,c.springPebble);
  const roof=[[55,247],[61,241],[70,231],[75,223],[77,216]];
  for(let y=55;y<=78;y++) {
    const left=Math.round(bambooProfile(roof,y)),offset=(y-55)*.8;
    rect(g,left,y,W-left,1,y%4===1?c.springRoofLit:c.springRoof);
    for(let x=251-offset;x<W;x+=8)if(x>=left)px(g,x,y,c.springRoofJoint);
  }
  townPixelLine(g,244,55,249,52,c.springRoofLit);
  rect(g,249,52,71,3,c.springRoofJoint);rect(g,251,52,69,1,c.springRoofLit);
  townPixelLine(g,216,76,236,79,c.springRoofLit);rect(g,235,78,85,2,c.springRoofJoint);
  rect(g,226,80,94,2,c.springCedarDark);
  for(const x of [237,303]) {
    rect(g,x,78,1,4,c.springStoneDark);
    sceneLantern(g,x,83,.68,c.springStoneDark,c.springCedarLit,c.springScreen);
  }
}

function drawSpringStoneLamp(g,x,y,lit=false) {
  const c=PAL;
  farmOval(g,x+1,y+2,8,2,c.springStoneDark);
  rect(g,x-5,y-1,11,2,c.springStone);
  rect(g,x-3,y-13,6,12,c.springStoneDark);rect(g,x-2,y-12,2,11,c.springStoneLit);
  rect(g,x-6,y-20,13,8,c.springStone);
  rect(g,x-3,y-19,7,5,lit?c.glassHot:c.springStoneDark);
  bambooPolygon(g,[[x-9,y-20],[x-5,y-23],[x-1,y-25],[x+2,y-25],[x+5,y-22],[x+9,y-20]],c.springStoneLit);
  rect(g,x-7,y-20,15,1,c.springStoneDark);
}

function drawSpringBucket(g,x=springBucket[0],y=springBucket[1]) {
  const c=PAL;
  farmOval(g,x+1,y+1,9,3,c.springStoneDark);
  rect(g,x-7,y-8,15,8,c.springCedar);
  rect(g,x-6,y-9,13,2,c.springCedarLit);rect(g,x-5,y-8,11,2,c.springWaterDeep);
  for(const dx of [-4,0,3])rect(g,x+dx,y-6,1,5,c.springCedarLit);
  rect(g,x-7,y-4,15,1,c.springStoneDark);
  townPixelLine(g,x+6,y-7,x+11,y-16,c.springCedarLit);rect(g,x+9,y-15,6,2,c.springCedar);
}

function drawSpringTeaStove(g,heat=0,t=0,contact=true) {
  const [x,y]=springTeaStove,c=PAL;
  if(contact)farmOval(g,x+1,y+2,16,3,c.springDeckShade);
  rect(g,x-13,y-2,26,4,c.springCedarDark);rect(g,x-12,y-2,24,1,c.springStoneLit);
  bambooPolygon(g,[[x-8,y-2],[x-7,y-9],[x+7,y-9],[x+9,y-2]],c.springStoneSeam);
  rect(g,x-5,y-7,10,4,c.springCedarDark);
  if(heat>.12) {
    rect(g,x-4,y-5,8,2,c.duneCrease);
    const ember=x-3+Math.round(Math.sin(t*4)*2);
    rect(g,ember,y-5,4,1,c.duneClothLit);px(g,ember+1,y-6,c.glassHot);
  }
  farmOval(g,x,y-11,8,5,c.springCedarDark);
  farmOval(g,x-1,y-12,6,4,c.springCedar);
  rect(g,x-5,y-15,10,1,c.springCedarLit);rect(g,x-2,y-17,4,2,c.springCedarDark);
  townPixelLine(g,x-5,y-14,x-4,y-21,c.springCedarDark);
  rect(g,x-4,y-21,9,2,c.springCedarDark);rect(g,x-3,y-21,7,1,c.springCedarLit);
  townPixelLine(g,x+4,y-20,x+6,y-14,c.springCedarDark);
  townPixelLine(g,x+5,y-11,x+12,y-16,c.springCedar);
  rect(g,x+11,y-16,3,2,c.springCedarDark);px(g,x+11,y-16,c.springStoneLit);
  rect(g,x-15,y-3,5,2,c.springCedarLit);rect(g,x-14,y-4,3,1,c.springScreen);
}

function drawSpringTowelRack(g) {
  const c=PAL,x=19,y=149;
  farmOval(g,x+1,y+1,14,2,c.springDeckShade);
  for(const dx of [-10,9]) {
    rect(g,x+dx,y-17,3,18,c.springCedarDark);rect(g,x+dx+1,y-16,1,15,c.springCedarLit);
    rect(g,x+dx-1,y,5,1,c.springStone);
  }
  rect(g,x-11,y-16,25,2,c.springCedar);rect(g,x-11,y-16,25,1,c.springCedarLit);
  for(const [dx,w,ink] of [[-7,7,c.springPebble],[2,8,c.springStoneLit]]) {
    rect(g,x+dx,y-17,w,11,ink);rect(g,x+dx+w-2,y-16,2,10,c.springStoneWarm);
    rect(g,x+dx,y-9,w,1,c.springCedarLit);rect(g,x+dx+1,y-6,w-2,1,c.springPebble);
  }
}

function drawSpringBathSteps(g,entry,contact=true) {
  const c=PAL;
  for(const [x,y,w] of entry.steps){
    const left=x-(w>>1);
    if(contact)farmOval(g,x+1,y+4,w*.54,2,c.springStoneSeam);
    rect(g,left,y,w,4,c.springStone);
    rect(g,left+1,y,w-2,2,c.springStoneLit);
    rect(g,left+1,y+3,w-2,1,c.springStoneDark);
    rect(g,left+3,y+1,w-7,1,c.springStoneWarm);
    px(g,left+w-4,y+2,c.springRockMoss);
  }
}

function drawSpringRestBench(g,contact=true) {
  const c=PAL;
  if(contact)farmOval(g,281,170,28,3,c.springDeckShade);
  for(const [x,dx] of [[262,-1],[298,1]]) {
    bambooPolygon(g,[[x-5,170],[x-4,166],[x-2,164],[x+4,164],[x+6,168],[x+4,171]],c.springStoneSeam);
    rect(g,x-3+dx,165,8,2,c.springStoneWarm);
    rect(g,x-3,169,7,1,c.springRockMoss);
  }
  bambooPolygon(g,[[255,161],[259,158],[298,157],[304,159],[307,162],[304,167],[259,167],[255,165]],c.springCedarDark);
  bambooPolygon(g,[[255,161],[259,158],[298,157],[304,159],[304,162],[290,163],[258,163]],c.springCedarLit);
  townPixelLine(g,258,160,289,158,c.springDeckFace);
  townPixelLine(g,264,162,293,161,c.springCedar);
  rect(g,261,164,39,1,c.springCedar);
  farmOval(g,303,163,3,4,c.springCedar);
  farmOval(g,303,162,2,2,c.springDeckFace);
  px(g,303,162,c.springCedarDark);
  rect(g,280,159,6,2,c.springPebble);px(g,281,158,c.springStoneLit);
}

function drawSpringFence(g) {
  const c=PAL;
  for(const [x,y] of [[17,110],[46,104],[76,99],[107,96],[137,93],[166,93],[195,96],[225,102],[254,107],[285,113],[314,111]]) {
    rect(g,x,y-10,3,13,c.springStoneDark);rect(g,x,y-10,2,1,c.springCedarLit);
  }
  for(const [[x,y],[xx,yy]] of [[[16,103],[76,92]],[[76,92],[136,86]],[[136,86],[195,89]],[[195,89],[254,100]],[[254,100],[319,105]]]) {
    townPixelLine(g,x,y,xx,yy,c.springCedar);townPixelLine(g,x,y+4,xx,yy+4,c.springCedarLit);
  }
}

function drawSpringMountains(g,R) {
  const c=PAL;
  sceneRidge(g,springFarRidge,115,c.springFar);
  for(const [peak,span,height] of [[81,46,31],[194,55,38],[247,28,17]]) {
    for(let x=peak-span;x<=peak+span;x++) {
      const y=Math.round(bambooProfile(springFarRidge,x));
      const offset=x-peak;
      const depth=Math.max(0,Math.round(height*(1-Math.abs(offset)/span)));
      if(!depth)continue;
      const fold=peak+Math.round((y-bambooProfile(springFarRidge,peak))*.46);
      const lit=x<fold;
      rect(g,x,y,1,depth,lit?c.springPeakLight:c.springPeakShade);
      const tooth=2*Math.sin(x*.68)+Math.sin(x*.27)*5;
      const cap=Math.min(depth,Math.floor((depth+tooth)*(lit?.34:.23)));
      if(cap>=2)rect(g,x,y,1,cap,lit?c.springSteam:c.springSnowTint);
      if(depth>16 && x%12<4)px(g,x,y+cap+3+Math.abs(offset)%4,lit?c.springSnowTint:c.springFar);
    }
  }
  sceneRidge(g,springNearRidge,119,c.springHill);
  for(let x=0;x<W+11;x+=6+Math.round(R()*8)) {
    const foot=Math.round(bambooProfile(springNearRidge,x))+12+R()*15;
    drawSpringPine(g,x,foot,10+Math.round(R()*19),0);
  }
  for(let x=3;x<W;x+=12+Math.round(R()*14)) {
    const foot=x<68||x>248?113:104;
    drawSpringPine(g,x,foot,19+Math.round(R()*25),x<63||x>283?2:1);
  }
}

function paintMountainSpring(g,R,_dry,only) {
  const c=PAL;
  if(only==='lodge'){drawSpringLodge(g);return;}
  if(only==='bucket'){drawSpringBucket(g);return;}
  if(only==='teaStove'){drawSpringTeaStove(g);return;}
  if(only==='towels'){drawSpringTowelRack(g);return;}
  if(only==='springBench'){drawSpringRestBench(g,false);return;}
  if(only==='lantern0'||only==='lantern1'){
    drawSpringStoneLamp(g,...springLanterns[Number(only.at(-1))]);return;
  }
  if(only&&only!=='mask')return;
  drawSpringMountains(g,R);
  rect(g,0,110,W,70,c.springSoil);
  bambooPolygon(g,[[0,138],[53,141],[108,148],[171,155],[228,147],[274,143],[320,127],[320,180],[0,180]],c.springDeck);
  bambooPolygon(g,[[0,172],[47,164],[111,155],[171,159],[246,152],[286,143],[320,145],[320,151],
    [285,152],[254,163],[180,171],[116,168],[61,172],[0,180]],c.springDeckFace);
  sceneMeterSpecks(g,[113,178],265,247,[c.springDeckShade,c.springGrass,c.springPebble,c.springSoil]);
  for(const [x,y,w] of [[20,151,19],[43,165,16],[63,157,18],[277,154,19],[304,139,20],[294,173,20],[232,156,15],[20,177,18]]) {
    farmOval(g,x,y,w,4,c.springRockMoss);
    sceneChipShading(g,[x-w*.8,y-2,w*1.6,4],x,11,[c.springSoil,c.springGrass,c.springJuniper]);
    for(let i=0;i<8;i++)townPixelLine(g,x-i*2,y,x-i*3+1,y-3-((i+x)%4),i%2?c.springFir:c.springGrass);
    if(x%3===0)px(g,x-6,y-5,c.springScreen);
  }
  drawSpringTowelRack(g);
  drawSpringFence(g);
  drawSpringLodge(g);
  for(const {y,left,right} of springPoolRows) {
    const width=right-left+1;
    const shelf=Math.round(Math.min(width*.26,12+4*Math.sin(y*.27)+3*Math.sin(y*.61)));
    const depth=Math.round(Math.min(width*.36,shelf+5+3*Math.sin(y*.15)));
    rect(g,left-4,y,width+8,1,c.springRockMoss);
    rect(g,left-1,y,width+2,1,c.springStoneSeam);
    rect(g,left,y,width,1,c.springWaterShelf);
    rect(g,left+shelf,y,width-shelf*2,1,c.springWater);
    rect(g,left+depth+2,y,width-depth*2,1,c.springWaterDeep);
    const edge=Math.max(left+depth+2,92+Math.round(6*Math.sin(y*.25)+(y-109)**2*.24));
    const end=Math.min(right-depth+2,192);
    if(edge<end)rect(g,edge,y,end-edge,1,c.springWaterShadow);
    if(y%3) {
      rect(g,left+1,y,1+(y%4),1,c.springShallow);
      rect(g,right-1-(y%5),y,2+(y%4),1,c.springShallow);
    }
    if(y%5===0) {
      rect(g,left+5+Math.round(2*Math.sin(y*.4)),y,Math.min(shelf,9),1,c.springWaterEdge);
      rect(g,right-10,y,5,1,c.springWaterEdge);
    }
  }
  g.save();g.clip(springUncoveredWater);
  for(let i=0;i<95;i++) {
    const {y,left,right}=springPoolRows[1+Math.floor(R()*65)];
    const x=lerp(left+5,right-7,R());
    rect(g,x,y,2+Math.floor(R()*12),1,i%8===0?c.springShallow:c.springWaterShelf);
  }
  g.restore();
  for(const rock of springRocks)drawSpringRock(g,...rock);
  for(const entry of springSoakEntries)drawSpringBathSteps(g,entry);
  drawSpringRock(g,...springInletRock);
  rect(g,springInlet.x-7,springInlet.y-7,16,3,c.springCedar);
  rect(g,springInlet.x-5,springInlet.y-7,14,1,c.springCedarLit);
  for(const [x,y] of springLanterns)drawSpringStoneLamp(g,x,y);
  drawSpringBucket(g);
  drawSpringRestBench(g);
}

const springVapors=(()=>{
  const R=seeded(723);
  return Array.from({length:18},(_,i)=>[71+(i*23)%163,105+(i*13)%43,R(),R()]);
})();
function drawSpringSteam(g,t,strength) {
  if(strength<.03)return;
  for(const [x,y,seed,speed] of springVapors) {
    const u=(seed+t*(.07+speed*.065))%1;
    const width=7+u*22, height=1.6+u*3;
    const xx=x+u*18+Math.sin(u*5+seed*TAU)*3,yy=y-u*22;
    const alpha=Math.sin(u*Math.PI)**1.5*strength*.38;
    for(const [offset,radius,opacity] of [[-7,1.12,.35],[0,.87,.70],[9,.67,.32]]) {
      g.globalAlpha=alpha*opacity;
      farmOval(g,xx+offset,yy+offset*.18,width*radius,height,PAL.springSteam);
    }
  }
  g.globalAlpha=1;
}

const HOTSPRING={
  id:'hotspring',name:'山间露天温泉',seed:303,pageBg:'#617e72',defaultClock:17.35,
  daynight:true,groundY:111,walkBehind:true,stream:false,nightMax:.61,
  skyGradient:{dry:['springSky','V','springFar'],wet:['springSky','V','springFar'],y1:103},
  horizon:x=>Math.min(bambooProfile(springFarRidge,x),bambooProfile(springNearRidge,x)),paintClouds:FARM.paintClouds,
  nightC:{springSky:'#243b56',springFar:'#526d81',springWater:'#3a747c',springWaterDeep:'#294e65',
    springShallow:'#528987',springScreen:'#ffd195',springSteam:'#bacbc7'},
  walk:{x0:7,y0:158,x1:312,y1:175},
  obstacles:[{x:134,y:149,w:67,h:10},{x:257,y:150,w:16,h:6},{x:256,y:161,w:49,h:8}],
  casters:[{id:'lodge',y:116},{id:'lantern0',y:112},{id:'lantern1',y:110},{id:'bucket',y:156},
    {id:'teaStove',y:137},{id:'towels',y:150},{id:'springBench',y:169}],petOcclusion:{},
  pets:scenePetSpawns([69,163],[226,168],[55,148],[263,169],[88,175],[201,162],[25,164],[312,171],[139,169]),
  seats:[...springBathSeats,...springRestSeats],
  paint:paintMountainSpring,
  subs:{current:['泉水缓流','泉面安静']},
  hitShapes:{current:(x,y)=>springPoolClip&&springPoolRows.some(row=>row.y===y&&x>row.left&&x<row.right),bubbles:(x,y)=>y>=109&&y<=133&&x>=132&&x<=179},
  hoverShapes:{
    current:g=>g.fill(springPoolClip),
    bubbles:g=>{for(const [x,y] of [[144,118],[151,114],[160,121]])pixCircle(g,x,y,3,PAL.w);},
    bucket:g=>drawSpringBucket(g),steam:g=>farmOval(g,101,112,30,9,PAL.w),teaStove:g=>drawSpringTeaStove(g,0,0,false),
  },
  actions:[
    scenePlayMoment('bath-and-towel','坐到石沿泡脚',[98,149,132,157],g=>drawSpringRock(g,114,156,28,7)),
    ...sceneBenchActions(springRestSeats,g=>drawSpringRestBench(g,false),'坐到池边木凳上'),
  ],
  sources:[
    {id:'teaStove',name:'茶炉轻沸',x:294,y:126,r:130,base:.28,bed:['springKettle'],
      accents:[{type:'springKettleBubble',every:5.4}],hit:{x:278,y:113,w:30,h:25},color:'#ca9674',petReact:false,ripple:false,fade:.95},
    {id:'bubbles',name:'泉底冒泡',x:151,y:120,r:109,base:.37,bed:[],accents:[{type:'springBubble',every:3.1}],color:'#9acdb8',petReact:false},
    {id:'bucket',name:'木桶碰水',x:265,y:148,r:116,base:.38,bed:[],accents:[{type:'bathBucket',every:12}],hit:{x:255,y:135,w:22,h:22},color:'#d8b78c'},
    {id:'steam',name:'岩缝蒸汽',x:102,y:108,r:119,base:.2,bed:[],accents:[{type:'greenhouseMist',every:18}],hit:{x:78,y:100,w:39,h:15},color:'#c3dcd4',fade:1.4},
    {id:'current',name:'泉水入池',x:114,y:119,ambient:true,base:.61,bed:['bathCurrent'],accents:[],color:'#86c4bf',fade:1.2},
  ],
  lights:[...springLanterns.map(([x,y])=>({x,y:y-12,r:59,rx:56,ry:51,dark:true,halo:true,haloA:.20,soft:true})),
    {x:274,y:101,r:55,rx:59,ry:48,dark:true,halo:true,haloA:.16,soft:true},
    {x:294,y:131,r:24,rx:25,ry:19,item:'teaStove',dark:true,flicker:true,halo:true,haloA:.12,soft:true}],
  environment:{
    create:()=>({leafDrift:0}),
    update(dt,fx,byId){fx.environment.leafDrift=(fx.environment.leafDrift+dt*byId.current.vis*.021)%1;},
    petPose:springSoakPose,
    petForeground(fx,p){return springSoakMasks(p);},
    finishPetDrag:finishSpringPetDrag,
    drawPetAccessory:drawSpringBathTowel,
    front(g,fx,byId,t,dn){
      drawSpringSteam(g,t,(.42+byId.steam.vis*.58)*(.73+.27*(dn?.lit??0)));
      for(const p of pets)drawSpringSoakEffects(g,p);
      if(byId.teaStove.vis<.04)return;
      const [x,y]=springTeaStove;
      g.save();
      for(let i=0;i<5;i++) {
        const u=(t*.68+i*.22)%1;
        g.globalAlpha=byId.teaStove.vis*Math.sin(u*Math.PI)*(.28+.13*byId.teaStove.aT);
        farmOval(g,x+12+u*7+Math.sin(t*1.8+i)*u*1.7,y-17-u*14,1+u*3,1+u*.8,PAL.springSteam);
      }
      g.restore();
    },
  },
  overlay(g,layer,{t,dn,byId,fx}) {
    if(layer!=='back')return false;
    const flow=byId.current.vis;
    g.save();g.clip(springUncoveredWater);
    if(flow>.04)for(let i=0;i<70;i++) {
      const x=45+(i*47)%208,y=95+(i*29)%57;
      const q=.5+.5*Math.sin(t*(.55+i%3*.05)+i*1.77);
      if(q<.43)continue;
      rect(g,x+Math.sin(t*.94+i*.43)*3,y,Math.round(2+q*(i%9)),1,q>.94?PAL.springRipple:i%4?PAL.springWaterShelf:PAL.springShallow);
    }
    for(const [x,y] of springLanterns)if(dn.lit>.25) {
      for(let j=0;j<10;j++) {
        const xx=x+Math.sin(t*1.3+j*.94)*(1+j*.63)-4;
        rect(g,xx,y+j*2,6-j%4,1,j<4?PAL.springScreen:j%2?PAL.springWaterEdge:PAL.springShallow);
      }
    }
    if(byId.bubbles.vis>.05)for(const [i,[x,y]] of [[144,119],[154,116],[161,123]].entries()) {
      const u=(t*(.32+i*.06)+i*.29)%1;
      if(u<.60)px(g,x+Math.sin(u*8)*2,y-u*6,PAL.springRipple);
      else if(u<.86)rect(g,x-2-(u-.6)*12,y-7,4+Math.round((u-.6)*20),1,PAL.springRipple);
    }
    if(dn.snowCover<.33)for(let i=0;i<4;i++) {
      const u=(fx.environment.leafDrift+i*.29)%1;
      if(u<.07||u>.91)continue;
      const x=lerp(86,217,u)+Math.sin(t*.65+i)*2,y=107+u*29+i*2+Math.sin(t*.8+i)*1.3;
      const autumn=dn.season.autumn>.45;
      rect(g,x-1,y+1,4,1,PAL.springWaterShadow);
      rect(g,x,y,3,1,autumn?PAL.duneClothLit:PAL.springGrass);
      px(g,x+1,y-1,autumn?PAL.duneRugStripe:PAL.springRockMoss);
    }
    g.restore();
    drawSpringTeaStove(g,byId.teaStove.vis,t);
    if(flow>.04) {
      for(let n=0;n<5;n++) {
        const u=(t*1.4+n*.23)%1;
        rect(g,springInlet.x+8+u*2,springInlet.y-6+u*u*12,n%2?2:1,2,n%2?PAL.springRipple:PAL.springShallow);
      }
    }
    if(dn.lit>.14)springLanterns.forEach(([x,y])=>drawSpringStoneLamp(g,x,y,true));
    const cover=dn.snowCover;
    if(cover>.2) {
      const spread=smooth01((cover-.18)/.71);
      for(const [x,y,w,h] of springRocks) {
        const width=Math.floor(w*.49*spread);
        rect(g,x-(width>>1),y-h,width,1,PAL.farmSnow);
        if(cover>.75 && w>14)rect(g,x-(width>>1)+1,y-h+1,width-1,1,PAL.farmSnowSlope);
      }
      rect(g,8,132,5*spread,1,PAL.farmSnow);
      rect(g,13,131,15*spread,1,PAL.farmSnow);
      rect(g,28,132,4*spread,1,PAL.farmSnowSlope);
      rect(g,259,159,12*spread,1,PAL.farmSnowSlope);
      rect(g,287,158,14*spread,1,PAL.farmSnow);
    }
    return true;
  },
};
SCENES.push(GREENHOUSE,DESERT,HOTSPRING,NIGHTFERRY);
