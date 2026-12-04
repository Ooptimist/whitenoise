'use strict';

function sceneRidge(g, profile, bottom, color) {
  for(let x=0;x<W;x++) {
    const top=Math.round(bambooProfile(profile,x));
    if(top<bottom)rect(g,x,top,1,bottom-top,color);
  }
}

function sceneMealSmokeLevel(clock) {
  const rise=(start,end)=>smooth01((clock-start)/.17)*(1-smooth01((clock-end)/.17));
  return Math.max(rise(11.33,13),rise(17.25,19));
}

function sceneWoodlandFir(g,x,y,h,leaf,light,shade,variant=0) {
  const r=Math.max(2,Math.round(h*.2)),top=y-h;
  rect(g,x,y-Math.round(h*.3),1,Math.round(h*.3),shade);
  townPixelLine(g,x,top,x,y-3,leaf);
  for(let tier=0;tier<4;tier++) {
    const yy=top+Math.floor(h*(.19+tier*.17)),w=Math.max(1,Math.round(r*(.38+tier*.21)));
    const left=w+(variant+tier)%2,right=w+(variant+tier+1)%2;
    bambooPolygon(g,[[x,yy-Math.max(2,Math.round(h*.18))],[x-right,yy+3],
      [x-left-1,yy+5],[x-1,yy+4],[x+1,yy+5],[x+right+2,yy+5],[x+right,yy+2]],leaf);
    townPixelLine(g,x-1,yy,x-left,yy+3,light);
    if(w>2)townPixelLine(g,x+2,yy+3,x+right-1,yy+4,shade);
  }
}

function sceneLantern(g,x,y,fit,frame,glass,bright) {
  const w=Math.max(3,Math.round(7*fit)),h=Math.max(4,Math.round(8*fit));
  rect(g,x-1,y-4,3,3,frame);
  rect(g,x-(w>>1),y-1,w,2,frame);
  rect(g,x-(w>>1),y+1,w,h,frame);
  rect(g,x-(w>>1)+1,y+2,w-2,h-2,glass);
  rect(g,x-(w>>1)+1,y+2,2,h-3,bright);
  rect(g,x-(w>>1)-1,y+h,w+2,2,frame);
}

function sceneMeterSpecks(g,y,seed,count,colors,span=[0,W]) {
  const R=seeded(seed);
  for(let i=0;i<count;i++) {
    const x=Math.round(lerp(span[0],span[1],R())),row=Math.round(lerp(y[0],y[1],R()));
    rect(g,x,row,i%11===0?3:1,1,colors[i%colors.length]);
  }
}

function sceneWoodGrain(g,[x,y,w,h],seed,shade,light) {
  const R=seeded(seed);
  for(let i=0;i<Math.ceil(w*h/29);i++) {
    const run=Math.min(w-2,2+(R()*10|0)),row=y+(R()*Math.max(1,h-2)|0)+1;
    const start=x+1+(R()*Math.max(1,w-run-1)|0);
    rect(g,start,row,run,1,i%4?shade:light);
    if(run>5 && i%3===0)px(g,start+run,row-1,shade);
  }
}

function sceneChipShading(g,[x,y,w,h],seed,count,tones) {
  const R=seeded(seed);
  for(let i=0;i<count;i++) {
    const run=1+(R()*4|0),xx=x+(R()*Math.max(1,w-run)|0),yy=y+(R()*h|0);
    rect(g,xx,yy,run,1,tones[i%tones.length]);
    if(i%6===0&&yy>y)rect(g,xx+1,yy-1,run-1,1,tones[(i+1)%tones.length]);
  }
}

function scenePlayMoment(id, label, hit, outline) {
  return {name:label,hit:typeof hit==='function'?hit:(x,y)=>x>=hit[0]&&x<=hit[2]&&y>=hit[1]&&y<=hit[3],
    tip:()=> '点击让宠物互动',outline,
    activate:()=>showMomentResult(startSceneMoment(sceneMoments[scene.id].find(def=>def.id===id)))};
}

function sceneBenchSeats(caster,xs,y,approachY) {
  const middle=Math.floor((xs[0]+xs[1])/2);
  return xs.map((x,i)=>({caster,x,y,facing:i?-1:1,approach:{x,y:approachY},
    hit:[i?middle+1:x-13,y-13,i?x+13:middle,y+2]}));
}

function sceneBenchActions(seats,outline,name='坐到长凳上') {
  return seats.map(seat=>({
    name,
    hit:(x,y)=>x>=seat.hit[0]&&x<=seat.hit[2]&&y>=seat.hit[1]&&y<=seat.hit[3],
    tip:()=> '点击或拖动宠物入座',
    outline:g=>outline(g,seat),
    activate(){
      const p=activePet();
      if(!p||p.seat===seat||!petCanInteract(p,true)||!petSeatAvailable(seat,p))return;
      if(!petNavigation.route(p.seat?.approach??p,seat.approach).length)return;
      interruptPetInteractions(p);
      standPet(p);
      p.seatTarget=seat;
      p.target=seat.approach;
      p.routeTarget=null;
    },
  }));
}
