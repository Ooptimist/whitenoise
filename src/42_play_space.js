'use strict';

const spaceRailSpots = [{x:79,y:130,dx:8},{x:194,y:130,dx:-8}];
const spaceCargoDock = {x:281,y:52};
const spaceCargoHome = {x:258,y:102};
const spaceDrinkStop = {x:170,y:155};
const spacePickupBounds = [151,138,17,13];
const spaceGardenRadius = 11;

function createSpacePlay() {
  return {
    ball:{x:104,y:132,vx:4,vy:-2,mode:'float',sample:null,owner:null,receiver:null,age:0,cooldown:0},
    cargo:{...spaceCargoHome,mode:'float',age:0,origin:null,armFrom:null},
    garden:{on:false,light:0,age:0,touch:null,touchAge:0,wait:0},
    rails:spaceRailSpots.map(spot=>({...spot,owner:null,request:null,stop:{x:spot.x,y:spot.y+11}})),
    coffee:null,
  };
}

function spaceInBox(x,y,[left,top,w,h]) { return x>=left && x<left+w && y>=top && y<top+h; }
function spaceNear(x,y,p,r) { return Math.hypot(x-p.x,y-p.y)<=r; }
function spaceBusy(pet,state) {
  return !pet?.on || pet===dragPet || pet.spaceRail || pet.spacePush || state.coffee?.pet===pet;
}

function spaceBallHand(pet) {
  const x=pet.x+pet.facing*11;
  return {x:x<10||x>310 ? pet.x-pet.facing*11 : x,y:pet.y-6+petFloatBob(pet)};
}

function catchSpaceBall(ball,pet) {
  ball.mode='hold'; ball.owner=pet; ball.receiver=null; ball.vx=ball.vy=0;
  const hand=spaceBallHand(pet); ball.x=hand.x; ball.y=hand.y;
}

function updateSpaceBall(ball,state,dt) {
  ball.cooldown=Math.max(0,ball.cooldown-dt);
  if (ball.mode==='drag') return;
  if (ball.mode==='hold') {
    if (ball.owner.on) {
      const hand=spaceBallHand(ball.owner); ball.x=hand.x; ball.y=hand.y;
      return;
    }
    ball.mode='float'; ball.owner=null; ball.vx=7; ball.vy=-4;
  }
  if (ball.mode==='pass') {
    if (!ball.receiver?.on) { ball.receiver=null; ball.mode='float'; ball.vx=9; ball.vy=4; return; }
    const hand=spaceBallHand(ball.receiver), p=clamp((ball.age+=dt)/ball.duration,0,1);
    ball.x=lerp(ball.origin.x,hand.x,smooth01(p)); ball.y=lerp(ball.origin.y,hand.y,smooth01(p))-Math.sin(p*Math.PI)*8;
    if (p===1) catchSpaceBall(ball,ball.receiver);
    return;
  }
  if (ball.mode==='pickup') {
    const pet=ball.receiver;
    if (spaceBusy(pet,state) || pet.target && pet.target!==ball.stop) {
      ball.mode='float'; ball.receiver=null; ball.vx=5; ball.vy=-3;
    } else if (!pet.target) {
      if (spaceNear(pet.x,pet.y,ball.stop,1)) {
        pet.facing=ball.x<pet.x ? -1 : 1;
        catchSpaceBall(ball,pet);
      } else { ball.receiver=null; ball.mode='float'; }
    }
    return;
  }
  ball.x+=ball.vx*dt; ball.y+=ball.vy*dt;
  if (ball.x<12 || ball.x>308) { ball.x=clamp(ball.x,12,308); ball.vx=-ball.vx*.84; }
  if (ball.y<25 || ball.y>164) { ball.y=clamp(ball.y,25,164); ball.vy=-ball.vy*.84; }
  const drag=Math.exp(-dt*.30);
  ball.vx*=drag; ball.vy*=drag;
  if (ball.mode==='thrown' && !ball.cooldown) {
    const pet=pets.find(p=>!spaceBusy(p,state)&&spaceNear(ball.x,ball.y,{x:p.x,y:p.y-6},9));
    if (pet) catchSpaceBall(ball,pet);
  }
}

function clickSpaceBall(fx) {
  const state=fx.environment.play, ball=state.ball;
  if (ball.mode==='hold') {
    const owner=ball.owner, chosen=activePet();
    const candidates=pets.filter(p=>p!==owner&&!spaceBusy(p,state));
    const receiver=candidates.includes(chosen) ? chosen : candidates.sort((a,b)=>
      Math.hypot(a.x-owner.x,a.y-owner.y)-Math.hypot(b.x-owner.x,b.y-owner.y))[0];
    if (!receiver) { ball.mode='thrown'; ball.owner=null; ball.vx=owner.facing*24; ball.vy=-9; ball.cooldown=.45; return; }
    owner.facing=receiver.x<owner.x ? -1 : 1;
    receiver.facing=owner.x<receiver.x ? -1 : 1;
    ball.mode='pass'; ball.receiver=receiver; ball.owner=null; ball.origin={x:ball.x,y:ball.y}; ball.age=0;
    ball.duration=clamp(Math.hypot(receiver.x-ball.x,receiver.y-ball.y)/70,.38,1.6);
    return;
  }
  const pet=activePet();
  if (!['float','thrown'].includes(ball.mode)||spaceBusy(pet,state)) return;
  const stop=settle(ball.x-9,ball.y+6);
  if (!petNavigation.route(pet,stop).length) return;
  pet.react=0; pet.target=stop; pet.routeTarget=null;
  ball.mode='pickup'; ball.receiver=pet; ball.stop=stop;
}

function moveSpaceBall(fx,point) {
  const b=fx.environment.play.ball;
  const x=clamp(point.x,12,308), y=clamp(point.y,25,164), now=performance.now();
  if (b.mode!=='drag') {
    if (b.mode==='pickup'&&b.receiver.target===b.stop) b.receiver.target=null;
    b.mode='drag'; b.owner=b.receiver=null; b.sample=null; b.vx=b.vy=0;
  }
  if (b.sample) {
    const elapsed=Math.max(.012,(now-b.sample)/1000);
    b.vx=lerp(b.vx,clamp((x-b.x)/elapsed,-100,100),.62);
    b.vy=lerp(b.vy,clamp((y-b.y)/elapsed,-100,100),.62);
  }
  b.x=x; b.y=y; b.sample=now;
}

function releaseSpaceBall(fx,point) {
  const state=fx.environment.play,b=state.ball;
  if (b.mode!=='drag') return;
  if (!point || performance.now()-b.sample>140) b.vx=b.vy=0;
  if (point) {
    const pet=pets.find(p=>!spaceBusy(p,state)&&spaceNear(point.x,point.y,{x:p.x,y:p.y-6},11));
    if (pet) { catchSpaceBall(b,pet); return; }
    const speed=Math.hypot(b.vx,b.vy);
    if (speed>92) { b.vx*=92/speed; b.vy*=92/speed; }
  }
  b.mode=point?'thrown':'float'; b.cooldown=.27; b.sample=null;
}

function paintSpaceBall(g,b) {
  const x=Math.round(b.x),y=Math.round(b.y);
  pixCircle(g,x,y,5,'#203550'); pixCircle(g,x,y,4,'#4d9db1');
  pixCircle(g,x-1,y-1,3,'#8be1db'); rect(g,x-2,y-1,3,1,'#d7f9df');
  rect(g,x-2,y+2,5,1,'#447892'); px(g,x+3,y,'#eed399');
}

function beginSpaceCargo(fx,point) {
  const c=fx.environment.play.cargo;
  if (c.mode!=='drag') return;
  c.mode='float';
  if (point) { c.x=clamp(point.x,10,310); c.y=clamp(point.y,18,164); }
  if (!point || Math.hypot(point.x-300,point.y-38)>31 || point.x>295) return;
  c.mode='reach'; c.age=0; c.origin={x:c.x,y:c.y}; c.armFrom=spaceArmTip(time,itemById.arm);
}

function spaceCargoGoal(c) {
  if (c.mode==='reach') {
    const p=smooth01(c.age/.66);
    return {x:lerp(c.armFrom.x,c.origin.x,p),y:lerp(c.armFrom.y,c.origin.y,p)};
  }
  if (c.mode==='carry') {
    const p=smooth01(c.age/1.08);
    return {x:lerp(c.origin.x,spaceCargoDock.x,p),y:lerp(c.origin.y,spaceCargoDock.y,p)-Math.sin(p*Math.PI)*6,grip:true};
  }
  if (c.mode==='release') {
    const p=smooth01(c.age/.55);
    return {x:lerp(spaceCargoDock.x,c.armFrom.x,p),y:lerp(spaceCargoDock.y,c.armFrom.y,p)};
  }
  return null;
}

function updateSpaceCargo(c,dt) {
  if (c.mode==='stowed') { c.age+=dt; return; }
  if (!['reach','carry','release'].includes(c.mode)) return;
  c.age+=dt;
  if (c.mode==='reach' && c.age>=.66) { c.mode='carry'; c.age=0; }
  if (c.mode==='carry') {
    const point=spaceCargoGoal(c); c.x=point.x; c.y=point.y;
    if (c.age>=1.08) { c.mode='release'; c.age=0; }
  }
  if (c.mode==='release' && c.age>=.55) { c.mode='stowed'; c.age=0; }
}

function spaceCargoPosition(c,t) {
  return c.mode==='float' ? {x:c.x+Math.sin(t*.67)*2,y:c.y+Math.sin(t*.81)*2} : c;
}

function paintSpaceCargo(g,point) {
  const x=Math.round(point.x),y=Math.round(point.y);
  spacePlate(g,[x-7,y-5,14,10,2],'#25354c'); rect(g,x-5,y-4,11,7,'#766488');
  rect(g,x-5,y-4,11,1,'#b7a7ad'); rect(g,x+4,y-3,2,6,'#544d69');
  rect(g,x-4,y-2,2,6,'#c9a078'); rect(g,x+1,y-2,2,6,'#c9a078'); px(g,x-1,y-1,'#e3d0a0');
}

function spaceRailAt(rails,point) {
  return point && rails.find(rail=>Math.abs(point.x-rail.x)<12&&point.y>=rail.y-5&&point.y<=rail.y+14);
}

function latchSpaceRail(rail,pet) {
  rail.owner=pet; rail.request=null; pet.spaceRail=rail; pet.x=rail.stop.x; pet.y=rail.stop.y;
  pet.target=pet.routeTarget=null; pet.react=0; pet.facing=Math.sign(rail.dx); pet.state='sit';
}

function releaseSpaceRail(pet,push) {
  const rail=pet.spaceRail;
  if (!rail) return;
  rail.owner=null; pet.spaceRail=null; pet.timer=1.5;
  if (push) {
    const to=settle(rail.stop.x+rail.dx,rail.stop.y+22);
    pet.target=null;
    pet.spacePush={from:{x:pet.x,y:pet.y},to,age:0};
  }
}

function activateSpaceRail(fx,rail) {
  if (!rail) return;
  if (rail.owner) { releaseSpaceRail(rail.owner,true); return; }
  const pet=activePet(), state=fx.environment.play;
  if (pet?.spaceRail) releaseSpaceRail(pet,false);
  if (spaceBusy(pet,state)||!petNavigation.route(pet,rail.stop).length) return;
  pet.react=0; pet.target=rail.stop; pet.routeTarget=null; rail.request=pet;
}

function finishSpacePetDrag(pet,point,fx,moved) {
  const state=fx.environment.play;
  if (!moved) {
    if (point && pet.spaceRail) { releaseSpaceRail(pet,true); return true; }
    return state.coffee?.pet===pet;
  }
  releaseSpaceRail(pet,false); pet.spacePush=null;
  if (state.coffee?.pet===pet) state.coffee=null;
  const rail=spaceRailAt(state.rails,point);
  if (!rail||rail.owner) return false;
  latchSpaceRail(rail,pet);
  return true;
}

function paintSpaceRail(g,rail) {
  rect(g,rail.x-7,rail.y-2,15,5,'#1b2b44');
  rect(g,rail.x-6,rail.y-1,3,4,'#839fb4'); rect(g,rail.x+4,rail.y-1,3,4,'#839fb4');
  rect(g,rail.x-4,rail.y-2,9,2,'#b5c9c9'); rect(g,rail.x-4,rail.y-2,9,1,'#d9e0d2');
  px(g,rail.x-6,rail.y+2,'#d8ad73'); px(g,rail.x+6,rail.y+2,'#d8ad73');
}

function spaceGardenPosition(t) { return {x:Math.round(52+Math.sin(t*.45)*2),y:Math.round(124+Math.sin(t*.56+1)*3)}; }

function paintSpaceGarden(g,point,garden,shapeOnly=false,season=null) {
  const {x,y}=point;
  pixCircle(g,x,y,spaceGardenRadius,'#253951');
  if (shapeOnly) return;
  pixCircle(g,x,y,spaceGardenRadius-1,'#789ea9');
  pixCircle(g,x,y,spaceGardenRadius-2,'#2c495c');
  rect(g,x-5,y+8,11,1,'#536f80');
  rect(g,x-7,y+5,15,2,'#597987');
  rect(g,x-6,y+3,13,2,'#6c5245');
  rect(g,x-5,y+3,11,1,'#a47a5b');
  if (garden.light>.02) {
    const pulse=garden.touch?Math.sin(Math.PI*clamp(garden.touchAge/.64,0,1)):0;
    g.save();
    g.globalAlpha=garden.light*(.40+.22*pulse);
    pixCircle(g,x,y-1,8,'#71bd91');
    g.restore();
  }
  const winter=season?.winter??0, autumn=season?.autumn??0, spring=season?.spring??0, summer=season?.summer??1;
  const height=Math.round(6+summer*2-winter*5), top=y+3-height;
  const leaf=autumn>.43?'#b68e58':winter>.45?'#839883':'#8fc78e';
  townPixelLine(g,x-3,y+3,x-5,top+2,leaf);
  townPixelLine(g,x+2,y+3,x+3,top,leaf);
  if(winter<.72) {
    rect(g,x-6,top+2,3,1,leaf);rect(g,x-3,top+4,2,1,leaf);
    rect(g,x+1,top+3,3,1,leaf);rect(g,x+3,top+1,3,1,leaf);
  }
  g.save();
  g.globalAlpha=spring;
  rect(g,x+2,top-1,3,1,'#ffc3dd');px(g,x+3,top,'#f4da8d');
  px(g,x-5,top+1,'#f5c9df');
  g.globalAlpha=summer;
  px(g,x+3,top,'#c5e4aa');px(g,x+5,top+1,'#b8db8e');
  g.globalAlpha=autumn;
  rect(g,x+3,top,2,2,'#e99777');px(g,x-4,top+3,'#e8c391');
  g.globalAlpha=winter;
  rect(g,x-2,y+1,4,1,'#aead88');px(g,x+5,y+1,'#adc4a4');
  g.restore();
  rect(g,x-3,y-8,7,2,'#506c79');
  rect(g,x-2,y-7,5,1,'#9bbcc0');
  px(g,x-6,y-5,'#abcdce'); rect(g,x-7,y-4,1,2,'#86aeb9');
  px(g,x+7,y+2,'#6d96a3'); px(g,x-4,y+7,'#bbbc87');
  if (garden.light>.02) {
    g.save();
    g.globalAlpha=garden.light;
    rect(g,x-2,y-7,5,1,'#cef0aa');
    for (let i=0;i<4;i++) {
      const p=(garden.age*.62+i*.26)%1;
      const dx=Math.round(lerp(i-2,i*3-5,p));
      px(g,x+dx,y-5+Math.round(p*7),i%2?'#daedbe':'#94cbbb');
    }
    g.restore();
  }
}

function startSpaceCoffee(fx) {
  const state=fx.environment.play, pet=activePet();
  if (!itemById.coffee.on || state.coffee || spaceBusy(pet,state) || !petNavigation.route(pet,spaceDrinkStop).length) return;
  pet.react=0; pet.target=spaceDrinkStop; pet.routeTarget=null;
  state.coffee={pet,phase:'approach',age:0};
}

function updateSpaceCoffee(state,dt) {
  const job=state.coffee;
  if (!job) return;
  const {pet}=job;
  if (!pet.on || pet.spaceRail || (dragPet===pet&&moved) || pet.target&&pet.target!==spaceDrinkStop) { state.coffee=null; return; }
  if (job.phase==='approach') {
    if (!itemById.coffee.on) {
      if (pet.target===spaceDrinkStop) pet.target=null;
      state.coffee=null;
    } else if (!pet.target) {
      if (!spaceNear(pet.x,pet.y,spaceDrinkStop,1)) { state.coffee=null; return; }
      job.phase='dispense'; job.age=0; pet.facing=-1;
      triggerItem(itemById.coffee);
    }
    return;
  }
  job.age+=dt;
  if (job.phase==='dispense' && job.age>=.99) { job.phase='drink'; job.age=0; }
  if (job.phase==='drink' && job.age>=3.0) { state.coffee=null; pet.timer=1.5; }
}

function paintSpacePouch(g,x,y,held=false) {
  x=Math.round(x); y=Math.round(y);
  spacePlate(g,[x-3,y-4,7,8,2],'#52394a');
  rect(g,x-2,y-3,5,6,'#ceaa86'); rect(g,x-2,y-2,4,1,'#e5d5aa');
  px(g,x+1,y+1,'#ad775a'); px(g,x+1,y-4,'#e7ddc2');
  if (held) px(g,x,y-4,'#cde5d4');
}

function poseSpacePet(pet,fx,dt) {
  if (pet.spaceRail && !pet.target) { pet.state='sit'; return true; }
  if (pet.spacePush) {
    if (pet.target) { pet.spacePush=null; return false; }
    const push=pet.spacePush, p=clamp((push.age+=dt)/1.12,0,1), eased=1-(1-p)**2;
    pet.x=lerp(push.from.x,push.to.x,eased); pet.y=lerp(push.from.y,push.to.y,eased);
    pet.state='idle';
    if (p===1) pet.spacePush=null;
    return true;
  }
  const job=fx.environment.play.coffee;
  if (job?.pet===pet && job.phase!=='approach' && !pet.target) { pet.state='idle'; pet.facing=-1; return true; }
  return false;
}

function drawSpacePetPlay(g,pet,fx) {
  const state=fx.environment.play, fur=petStyles[pet.spr].paw;
  if (pet.spaceRail) {
    px(g,-4,-11,fur); px(g,4,-11,fur);
  }
  if (pet.spacePush?.age<.18) {
    rect(g,-4,-1,3,1,fur); rect(g,2,-1,3,1,fur);
    px(g,-5,-3,'#86bbc9'); px(g,5,-3,'#86bbc9');
  }
  if (state.ball.owner===pet) {
    const side=Math.sign((spaceBallHand(pet).x-pet.x)*pet.facing);
    rect(g,side>0?6:-8,-7,3,2,fur); px(g,9*side,-7,fur);
  }
  const job=state.coffee;
  if (job?.pet!==pet||job.phase!=='drink'||dragPet===pet) return;
  const s=smooth01(job.age/.38);
  const sip=job.age>.45 ? Math.max(0,Math.sin((job.age-.45)*8)) : 0;
  const height=lerp(-9,-4-sip*1.4,s);
  const px0=lerp(12,8,s);
  paintSpacePouch(g,px0,height,true);
}

function updateSpacePlay(state,dt,t) {
  for (const rail of state.rails) {
    if (rail.owner && (!rail.owner.on || (dragPet===rail.owner&&moved) || rail.owner.target)) releaseSpaceRail(rail.owner,false);
    const pet=rail.request;
    if (!pet) continue;
    if (spaceBusy(pet,state)||pet.target&&pet.target!==rail.stop) rail.request=null;
    else if (!pet.target) {
      rail.request=null;
      if (!rail.owner&&spaceNear(pet.x,pet.y,rail.stop,1)) latchSpaceRail(rail,pet);
    }
  }
  updateSpaceBall(state.ball,state,dt);
  updateSpaceCargo(state.cargo,dt);
  updateSpaceCoffee(state,dt);
  const garden=state.garden;
  garden.light=lerp(garden.light,garden.on?1:0,1-Math.exp(-dt*5)); garden.age+=dt;
  if (garden.touch && ((garden.touchAge+=dt)>.64 || !garden.touch.on || garden.touch===dragPet)) garden.touch=null;
  garden.wait=Math.max(0,garden.wait-dt);
  if (garden.on&&!garden.touch&&garden.wait===0) {
    const pos=spaceGardenPosition(t);
    const pet=pets.find(p=>!spaceBusy(p,state)&&spaceNear(p.x,p.y+petFloatBob(p)-4,pos,spaceGardenRadius+8));
    if (pet) { garden.touch=pet; garden.touchAge=0; garden.wait=3.8; pet.facing=pos.x<pet.x ? -1 : 1; }
  }
}

const spacePlayActions = [
  {
    name:'失重软球',
    hit(x,y,fx) { return spaceNear(x,y,fx.environment.play.ball,6); },
    tip(fx) { return fx.environment.play.ball.owner?'点击传给另一只宠物':'拖动后松手抛球 · 点击让宠物去接'; },
    activate:clickSpaceBall, drag:{move:moveSpaceBall,end:releaseSpaceBall},
    outline(g,fx) { paintSpaceBall(g,fx.environment.play.ball); },
  },
  {
    name:'补给箱',
    hit(x,y,fx) {
      const c=fx.environment.play.cargo,p=spaceCargoPosition(c,time);
      return (c.mode==='float'||c.mode==='stowed') && Math.abs(x-p.x)<=7&&Math.abs(y-p.y)<=5;
    },
    tip(fx) { return fx.environment.play.cargo.mode==='stowed'?'点击取出补给箱':'拖到机械臂旁的对接灯'; },
    activate(fx) {
      const c=fx.environment.play.cargo;
      if (c.mode==='stowed') Object.assign(c,spaceCargoHome,{mode:'float',age:0});
    },
    drag:{
      move(fx,point) {
        const c=fx.environment.play.cargo;
        c.mode='drag'; c.x=clamp(point.x,10,310); c.y=clamp(point.y,18,164);
      },
      end:beginSpaceCargo,
    },
    outline(g,fx) { paintSpaceCargo(g,spaceCargoPosition(fx.environment.play.cargo,time)); },
  },
  ...spaceRailSpots.map((_,i)=>({
    name:'舷窗扶手',
    hit(x,y,fx) {
      const rail=fx.environment.play.rails[i];
      return Math.abs(x-rail.x)<=8&&Math.abs(y-rail.y)<=3;
    },
    tip(fx) { return fx.environment.play.rails[i].owner?'点击松手漂出去':'点击或拖宠物到扶手上'; },
    activate(fx) { activateSpaceRail(fx,fx.environment.play.rails[i]); },
    outline(g,fx) { paintSpaceRail(g,fx.environment.play.rails[i]); },
  })),
  {
    name:'微型温室',
    hit(x,y) { return spaceNear(x,y,spaceGardenPosition(time),spaceGardenRadius); },
    tip(fx) { return fx.environment.play.garden.on?'点击关掉生长灯':'点击开启生长灯与水循环'; },
    activate(fx) { const garden=fx.environment.play.garden; garden.on=!garden.on; garden.age=0; },
    outline(g,fx) { paintSpaceGarden(g,spaceGardenPosition(time),fx.environment.play.garden,true); },
  },
  {
    name:'太空咖啡取饮口',
    hit(x,y) { return spaceInBox(x,y,spacePickupBounds); },
    tip(fx) { return fx.environment.play.coffee?'正在出饮或饮用':itemById.coffee.on?'点击让宠物拿咖啡':'先打开咖啡机'; },
    activate:startSpaceCoffee,
    outline(g) { rect(g,151,138,17,13,'#24334b'); },
  },
];

function drawSpacePlay(g,state,t,front,season) {
  if (front) {
    paintSpaceBall(g,state.ball);
    for (const pet of pets) if (pet.spacePush?.age<.21) {
      const {x,y}=pet.spacePush.from, spread=Math.round(pet.spacePush.age*15);
      rect(g,x-7-spread,y-11,3,1,'#a8c9cb'); rect(g,x+5+spread,y-11,3,1,'#a8c9cb');
    }
    return;
  }
  const cargo=state.cargo;
  const x=spaceCargoDock.x,y=spaceCargoDock.y;
  rect(g,x-10,y+5,21,3,'#14253b'); rect(g,x-8,y+5,17,1,'#718597');
  const locked=cargo.mode==='stowed', flashing=cargo.mode==='release'||locked&&cargo.age<.9;
  px(g,x+9,y+5,flashing&&Math.floor(t*11)%2===0?'#c6f2b8':locked?'#78aa89':'#486675');
  if (cargo.mode==='drag') {
    g.save(); g.globalAlpha=.62+Math.sin(t*11)*.20;
    const ink=Math.hypot(cargo.x-300,cargo.y-38)<=31 && cargo.x<=295?'#baf0b4':'#94cee0';
    for (const [x,y] of [[264,34],[275,34],[264,45],[275,45]]) {
      rect(g,x-1,y,3,1,ink); px(g,x,y+1,ink);
    }
    g.restore();
  }
  paintSpaceCargo(g,spaceCargoPosition(cargo,t));
  for (const rail of state.rails) paintSpaceRail(g,rail);
  paintSpaceGarden(g,spaceGardenPosition(t),state.garden,false,season);
  const job=state.coffee;
  if (job?.phase==='dispense' && job.age>.20) paintSpacePouch(g,157,139+smooth01((job.age-.20)/.64)*7);
}
