'use strict';

const bambooCopper={x:bambooHallAxis+50,y:72};
const bambooBrush={x:174,y:151,approach:{x:173,y:156},work:{x:160,y:166},pan:{x:144,y:170}};
const bambooScripture={x:201,y:137};
const bambooStele={x:288,y:168};
const bambooMat={
  x:201,y:144,facing:-1,hit:[191,139,211,147],approach:{x:200,y:148},
};
const bambooLooseLeaves=[[151,163],[153,158],[156,160],[152,170],[160,166],[163,162],[153,169],[151,168],[167,167]];

function drawBambooCopperBell(g,t,wind,ring=0) {
  const {x,y}=bambooCopper,p=PAL;
  const offset=Math.round(Math.sin(t*2.8)*wind*1.9+Math.sin(t*10)*ring*2.4);
  const cx=x+offset,clapper=cx+Math.round(Math.sin(t*3.6-.8)*wind*1.1);
  rect(g,x-1,y,3,2,p.bambooWoodDark);
  townPixelLine(g,x,y+1,cx,y+5,p.bambooBronze);
  bambooPolygon(g,[[cx-2,y+5],[cx+3,y+5],[cx+4,y+7],[cx+4,y+10],[cx+6,y+12],
    [cx-5,y+12],[cx-4,y+10],[cx-4,y+7]],p.bambooPatina);
  rect(g,cx-2,y+6,5,1,p.bambooMetalLight);
  rect(g,cx-3,y+7,2,4,p.bambooBronze);
  rect(g,cx-4,y+11,9,1,p.bambooMetalLight);
  rect(g,cx-3,y+12,7,1,p.bambooWoodDark);
  townPixelLine(g,cx,y+12,clapper,y+16,p.bambooWoodDark);
  px(g,clapper,y+16,p.bambooMetalLight);
}

function drawBambooStoneTower(g) {
  const x=187,y=114,p=PAL;
  const shade=p.trFarDeep,stone=p.trWetFar,edge=p.trFar;
  flat(g,x,y+2,11,2,p.bambooFar);
  rect(g,x-9,y-2,19,3,shade);rect(g,x-8,y-3,17,1,edge);
  rect(g,x-6,y-10,13,7,stone);rect(g,x-5,y-9,4,6,edge);
  for(const [h,w] of [[12,9],[21,7],[28,5]]) {
    rect(g,x-3,y-h-6,7,7,stone);
    rect(g,x-1,y-h-5,3,4,shade);
    bambooPolygon(g,[[x-w-1,y-h-2],[x-w+2,y-h-2],[x-3,y-h-5],
      [x+3,y-h-5],[x+w-2,y-h-2],[x+w+1,y-h-2],[x+w-1,y-h+1],[x-w+1,y-h+1]],shade);
    rect(g,x-w+2,y-h-1,w*2-3,1,edge);
  }
  rect(g,x,y-37,1,7,shade);
  rect(g,x-1,y-34,3,2,stone);
  px(g,x-1,y-34,edge);
}

function drawBambooStele(g,contact=false) {
  const {x,y}=bambooStele,p=PAL;
  if(contact)flat(g,x+1,y+1,12,2,p.bambooGrass);
  rect(g,x-10,y-4,21,4,p.bambooStoneShade);rect(g,x-9,y-4,19,1,p.bambooStoneLight);
  bambooPolygon(g,[[x-7,y-5],[x-7,y-18],[x-4,y-22],[x+4,y-23],[x+8,y-19],[x+8,y-5]],p.bambooStoneShade);
  bambooPolygon(g,[[x-7,y-6],[x-7,y-18],[x-4,y-22],[x+2,y-22],[x+5,y-19],[x+5,y-6]],p.bambooStone);
  townPixelLine(g,x-5,y-18,x-3,y-20,p.bambooStoneLight);
  for(const [dx,dy] of [[-2,-17],[1,-14],[-2,-11]]) {
    rect(g,x+dx,y+dy,3,1,p.bambooStoneShade);px(g,x+dx+1,y+dy+1,p.bambooStoneShade);
  }
  rect(g,x-7,y-7,6,2,p.bambooMoss);rect(g,x+2,y-7,4,2,p.bambooGrass);
}

function drawBambooBook(g,turn=0) {
  const {x,y}=bambooScripture,p=PAL,top=y-12;
  bambooPolygon(g,[[x-8,top],[x-4,top-4],[x,top-3],[x+5,top-4],[x+8,top],
    [x+6,top+2],[x,top+1],[x-7,top+2]],p.bambooWoodDark);
  bambooPolygon(g,[[x-7,top],[x-4,top-4],[x,top-3],[x,top+1],[x-6,top+1]],p.frm);
  bambooPolygon(g,[[x,top-3],[x+5,top-4],[x+7,top],[x,top+1]],p.gardenPaper);
  for(const u of [-5,-3,-1,2,4])px(g,x+u,top-1,p.studyInk);
  px(g,x+1,top+1,p.rg1);
  if(turn>0&&turn<1) {
    const flap=Math.round(Math.cos(Math.PI*turn)*6),lift=Math.round(Math.sin(Math.PI*turn)*5);
    bambooPolygon(g,[[x,top-3],[x+flap,top-3-lift],[x+flap,top+1-lift],[x,top+1]],p.frm);
    px(g,x+flap,top-lift-1,p.bambooMetalLight);
  }
}

function drawBambooScriptureDesk(g,contact=false) {
  const {x,y}=bambooScripture,p=PAL;
  if(contact)flat(g,x,y,12,2,p.bambooStoneShade);
  rect(g,x-8,y-7,3,7,p.bambooWoodDark);rect(g,x+6,y-7,3,7,p.bambooWoodDark);
  rect(g,x-7,y-4,15,2,p.bambooWood);
  bambooPolygon(g,[[x-7,y-11],[x+7,y-11],[x+11,y-8],[x+11,y-6],[x-11,y-6],[x-11,y-8]],p.bambooWoodDark);
  rect(g,x-9,y-8,19,1,p.bambooWoodLight);
  drawBambooBook(g);
}

function drawBambooMat(g) {
  const {x,y}=bambooMat,p=PAL;
  flat(g,x+1,y+1,11,3,p.bambooStoneShade);
  flat(g,x,y,10,4,p.bambooBronze);
  flat(g,x,y-1,9,3,p.bambooMetalLight);
  rect(g,x-7,y-1,15,1,p.gardenPaper);
  for(const i of [-6,-3,0,3,6])px(g,x+i,y+1,p.bambooPatina);
}

function drawBambooSideSteps(g) {
  const x=bambooScripture.x,p=PAL;
  for(const [y,w] of [[137,10],[141,12],[145,13]]) {
    rect(g,x-w,y,2*w+1,4,p.bambooStoneShade);
    rect(g,x-w,y,2*w+1,1,p.bambooStoneLight);
    rect(g,x-w+1,y+1,2*w-1,1,p.bambooStone);
  }
}

function drawBambooDustpan(g,contact=false,packed=0) {
  const {x,y}=bambooBrush,p=PAL;
  if(contact)flat(g,x+2,y+1,10,2,p.bambooGrass);
  townPixelLine(g,x+3,y-4,x+7,y-17,p.bambooWoodDark);
  townPixelLine(g,x+3,y-4,x+6,y-16,p.bambooWoodLight);
  bambooPolygon(g,[[x-2,y-5],[x+9,y-5],[x+10,y-1],[x+7,y+2],[x-3,y+2]],p.bambooWoodDark);
  bambooPolygon(g,[[x-2,y-4],[x+8,y-4],[x+7,y],[x-2,y]],p.bambooBronze);
  drawBambooPanLeaves(g,x+3,y-1,packed);
  rect(g,x-2,y,10,1,p.bambooMetalLight);
}

function bambooLeafGathered(packed,i) {
  return smooth01((packed-i*.037)/.68);
}

function drawBambooPanLeaves(g,x,y,packed,dir=1) {
  for(let i=0;i<bambooLooseLeaves.length;i++) {
    if(bambooLeafGathered(packed,i)<.99)continue;
    px(g,x+dir*(i%4-2),y+Math.floor(i/4)-1,i%3?PAL.bambooMetalLight:PAL.bambooLeafLight);
  }
}

function drawBambooWorkingPan(g,x,y,dir,packed,contact=false) {
  const p=PAL;
  if(contact)flat(g,x,y+2,8,1,p.bambooGrass);
  g.save();
  g.translate(Math.round(x),Math.round(y));g.scale(dir,1);
  townPixelLine(g,-5,-1,-11,-5,p.bambooWoodDark);
  townPixelLine(g,-6,-2,-10,-4,p.bambooWoodLight);
  bambooPolygon(g,[[-6,-2],[-3,-4],[5,-3],[7,1],[3,3],[-6,2]],p.bambooWoodDark);
  bambooPolygon(g,[[-4,-2],[-2,-3],[5,-2],[6,1],[3,2],[-4,1]],p.bambooBronze);
  drawBambooPanLeaves(g,1,0,packed);
  townPixelLine(g,5,-2,6,1,p.bambooMetalLight);
  townPixelLine(g,-4,2,3,2,p.bambooPatina);
  g.restore();
}

function drawBambooBroom(g,handX,handY,tipX,tipY) {
  const p=PAL,dx=tipX-handX,dy=tipY-handY;
  const length=Math.hypot(dx,dy)||1,ux=dx/length,uy=dy/length;
  const bx=tipX-ux*5,by=tipY-uy*5;
  townPixelLine(g,handX,handY,bx,by,p.bambooWoodDark);
  townPixelLine(g,handX+1,handY,bx+1,by,p.bambooWoodLight);
  for(let i=-3;i<=3;i++) {
    townPixelLine(g,bx-uy*i*.27,by+ux*i*.27,tipX-uy*i,tipY+ux*i,
      i%2?p.bambooBronze:p.bambooMetalLight);
  }
  townPixelLine(g,bx-uy,by+ux,bx+uy,by-ux,p.rg8);
}

function drawBambooSweeping(g,e) {
  const phase=e.sweep?.phase,parked=!phase||phase==='fetch';
  const {x:panX,y:panY}=bambooBrush.pan;
  if(parked) {
    drawBambooDustpan(g,true,e.leavesPacked);
    drawBambooBroom(g,bambooBrush.x-6,bambooBrush.y-27,bambooBrush.x-7,bambooBrush.y);
  } else if(phase==='sweep')drawBambooWorkingPan(g,panX,panY,1,e.leavesPacked,true);
  for(const [i,[x,y]] of bambooLooseLeaves.entries()) {
    const pack=bambooLeafGathered(e.leavesPacked,i);
    if(pack>=.99)continue;
    const p=phase==='sweep'?pack:0,lip=smooth01((p-.71)/.29);
    const midX=Math.max(x,panX+7),midY=lerp(y,panY,p);
    const drop=Math.sin(Math.PI*lip)*1.6;
    const xx=Math.round(lerp(lerp(midX,panX+6,p),panX+i%4-1,lip));
    const yy=Math.round(lerp(midY,panY+Math.floor(i/4)-1,lip)-drop);
    townPixelLine(g,xx,yy,xx+2,yy-(i%2),i%3?PAL.bambooMetalLight:PAL.bambooLeafLight);
  }
}

function startBambooSweep(fx) {
  const e=fx.environment,p=activePet(),target=bambooBrush.approach;
  if(e.sweep||!p||!petNavigation.route(p.seat?.approach??p,target).length)return;
  standPet(p);
  p.target=target;p.routeTarget=null;p.react=0;
  e.sweep={pet:p,target,phase:'fetch',age:0,stroke:0,initial:e.leavesPacked};
}

function poseBambooSweepPet(pet,fx,dt) {
  const sweep=fx.environment.sweep;
  if(sweep?.pet!==pet||!['place','sweep','retrieve'].includes(sweep.phase)||pet.target)return false;
  pet.facing=-1;pet.state='idle';pet.react=0;pet.anim+=dt;
  return true;
}

function drawBambooSweepAccessory(g,pet,fx) {
  const sweep=fx.environment.sweep;
  if(sweep?.pet!==pet||sweep.phase==='fetch'||pet===dragPet)return;
  const {phase,age}=sweep,packed=fx.environment.leavesPacked;
  const placed=phase==='place'?smooth01(age/.48):phase==='retrieve'?1-smooth01(age/.44):0;
  if(phase!=='sweep') {
    const reach=(bambooBrush.pan.x-pet.x)*pet.facing;
    drawBambooWorkingPan(g,lerp(-4,reach,placed),lerp(-6,bambooBrush.pan.y-pet.y,placed),
      phase==='place'||phase==='retrieve'?pet.facing:-1,packed);
  }
  const cycle=phase==='sweep'?(age/.72)%1:0;
  const push=cycle<.63?smooth01(cycle/.63):1-smooth01((cycle-.63)/.37);
  const lift=cycle>.63?Math.sin((cycle-.63)/.37*Math.PI)*3:0;
  drawBambooBroom(g,3,-10,8+push*8,Math.round(push*3-lift));
  px(g,4,-8,petStyles[pet.spr].paw);
}

function updateBambooSweep(e,dt,wind) {
  const job=e.sweep;
  if(!job) {
    e.leavesRest=Math.max(0,e.leavesRest-dt);
    if(e.leavesRest===0)e.leavesPacked=Math.max(0,e.leavesPacked-dt*wind*.11);
    return;
  }
  const p=job.pet;
  if(!p.on||p===dragPet||p.seat||(p.target&&p.target!==job.target)) {
    if(p.target===job.target)p.target=null;
    if(job.phase==='sweep')e.leavesPacked=job.initial;
    e.sweep=null;
    return;
  }
  if(job.phase==='place'||job.phase==='retrieve') {
    job.age+=dt;
    if(job.phase==='place'&&job.age>=.48) {
      job.phase='sweep';job.age=0;
    } else if(job.phase==='retrieve'&&job.age>=.44) {
      job.phase='return';job.target=bambooBrush.approach;
      p.target=job.target;p.routeTarget=null;
    }
    return;
  }
  if(job.phase==='sweep') {
    job.age+=dt;
    const progress=job.age/.72,strokeIndex=Math.floor(progress);
    const strokeFill=smooth01((progress-strokeIndex)/.63);
    e.leavesPacked=lerp(job.initial,1,clamp((strokeIndex+strokeFill)/3,0,1));
    const stroke=Math.max(0,Math.floor((job.age-.21)/.72)+1);
    if(stroke>job.stroke&&stroke<=3&&AE.ctx) {
      const t=AE.ctx.currentTime+.02;
      burst(AE.bus,t,.17,.042,1320,.8);
      burst(AE.bus,t+.07,.11,.027,2350,.85);
    }
    job.stroke=stroke;
    if(job.age<2.34)return;
    job.phase='retrieve';job.age=0;
    return;
  }
  if(p.target)return;
  if(Math.hypot(p.x-job.target.x,p.y-job.target.y)>1) {e.sweep=null;return;}
  if(job.phase==='fetch') {
    job.phase='carry';job.target=bambooBrush.work;
    p.target=job.target;p.routeTarget=null;
  } else if(job.phase==='carry') {
    job.phase='place';job.age=0;p.facing=-1;
  } else {
    p.timer=2;e.leavesRest=18;e.sweep=null;
  }
}

function createBambooInteractions() {
  return {lampOn:true,lampGlow:1,chimeRest:3.5,chimeRing:0,bookOpen:false,
    sweep:null,leavesPacked:0,leavesRest:0};
}

function updateBambooInteractions(e,dt,byId,wind) {
  e.lampGlow=lerp(e.lampGlow,e.lampOn?1:0,1-Math.exp(-dt/.36));
  e.chimeRing=Math.max(0,e.chimeRing-dt);
  const chime=byId.chime;
  if(chime.on&&wind>.24&&(e.chimeRest-=dt*wind)<=0) {
    e.chimeRest=rand(9,20);
    if(chime.src&&accentPower(chime)>.05) {
      const t=AE.ctx.currentTime+.02,f=rand(1250,1450);
      tone(chime.src.gain,t,f,1.1,.115,[1,2.55,4.62],.4);
      if(wind>.72)tone(chime.src.gain,t+.22,f*1.035,.87,.078,[1,2.55,4.62],.4);
      e.chimeRing=.84;
    }
  }
  const book=byId.book;
  if(book.on&&!e.bookOpen&&book.src) {
    triggerItem(book,true);
    const accent=book.src.acc[0];
    accent.next=Math.max(accent.next,AE.ctx.currentTime+accent.every);
  }
  e.bookOpen=book.on;
  updateBambooSweep(e,dt,wind);
}

function drawBambooStoneLantern(g,lit=false) {
  const {x,y}=bambooLantern;
  stoneLantern(g,x,y);
  rect(g,x-3,y-23,5,4,lit?PAL.y:PAL.bambooPatina);
  if(lit)rect(g,x-2,y-22,3,2,PAL.f);
}

const bambooPlayActions=[
  {name:'竹帚和簸箕',hit(x,y,fx) {
    const phase=fx.environment.sweep?.phase;
    if(phase==='sweep')return Math.abs(x-bambooBrush.pan.x)<=7&&Math.abs(y-bambooBrush.pan.y)<=4;
    return (!phase||phase==='fetch')&&Math.abs(x-bambooBrush.x+1)<=10&&y>=123&&y<=152;
  },
    tip:fx=>fx.environment.sweep?'宠物正在扫叶':'点击让宠物扫竹叶',
    activate:startBambooSweep,
    outline(g,fx) {
      const phase=fx.environment.sweep?.phase;
      if(phase==='sweep')drawBambooWorkingPan(g,bambooBrush.pan.x,bambooBrush.pan.y,1,0);
      else if(!phase||phase==='fetch') {
        drawBambooDustpan(g);
        drawBambooBroom(g,bambooBrush.x-6,bambooBrush.y-27,bambooBrush.x-7,bambooBrush.y);
      }
    }},
  {name:'蒲团',hit:(x,y)=>Math.abs(x-bambooMat.x)<=10&&y>=139&&y<=146,
    tip:()=>petSeatAvailable(bambooMat,activePet())?'点击让宠物坐下':'蒲团上有宠物',
    activate() {
      const pet=activePet();
      if(!pet||!petSeatAvailable(bambooMat,pet)||!petNavigation.route(pet.seat?.approach??pet,bambooMat.approach).length)return;
      standPet(pet);pet.react=0;pet.seatTarget=bambooMat;pet.target=bambooMat.approach;
    },outline:drawBambooMat},
  {name:'石灯笼',hit:(x,y)=>Math.abs(x-bambooLantern.x)<=8&&y>=bambooLantern.y-33&&y<bambooLantern.y,
    tip:fx=>fx.environment.lampOn?'点击熄灭石灯笼':'点击点亮石灯笼',
    activate:fx=>{fx.environment.lampOn=!fx.environment.lampOn;},
    outline:g=>drawBambooStoneLantern(g)},
];
