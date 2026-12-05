'use strict';

const laundryLostBasket={x:37,y:162};
const laundryLostStop={x:laundryLostBasket.x+21,y:laundryLostBasket.y+13};
const laundryFoldStop={x:235,y:165}, laundryDrinkStop={x:269,y:154};
const laundrySockColors=['washCoral','washMint','washSteelLight','washOak'];
const laundrySockSpots=[[82,170],[99,165],[109,169],[72,174]];
const laundryFoldBounds=[211,149,37,16], laundryLostBounds=[laundryLostBasket.x,laundryLostBasket.y,18,13];
const laundryTray=[261,137,27,5];
const laundryVendDropStart=.22, laundryVendDropTime=.72;
const laundryTakeTime=.36, laundrySipTimes=[.85,1.49,2.13];
const laundryFoldSounds=[
  {at:.43,offset:.22,duration:.43,gain:2.9},
  {at:1.1,offset:.93,duration:.65,gain:.59},
];

function laundryVendDropProgress(age) {
  return clamp((age-laundryVendDropStart)/(laundryVendDropTime-laundryVendDropStart),0,1);
}

function createLaundryPlay() {
  return {
    jobs:{sock:null,fold:null,drink:null},
    lost:{sock:null,wait:3.1,found:[],pair:0},
    fold:{ready:false,rest:0,color:0},
    walker:null,walkerWait:6.3,splashes:[],
  };
}

function startLaundryJob(fx,kind,stop) {
  const play=fx.environment.play,pet=activePet();
  if (!pet || play.jobs[kind] || Object.values(play.jobs).some(job=>job?.pet===pet)) return;
  if (!petNavigation.route(pet.seat?.approach??pet,stop).length) return;
  standPet(pet);
  pet.laundryShelf=null;
  pet.react=0;
  pet.routeTarget=null;
  pet.target=stop;
  play.jobs[kind]={pet,stop,phase:'approach',age:0};
  return play.jobs[kind];
}

function startLaundrySock(fx) {
  const sock=fx.environment.play.lost.sock;
  if (!sock) return;
  const job=startLaundryJob(fx,'sock',{x:sock.x-6,y:sock.y+2});
  if (job) job.sock=sock;
}

function poseLaundryJob(pet,fx,dt) {
  const job=Object.values(fx.environment.play.jobs).find(job=>job?.pet===pet);
  if (!job || pet.target || pet.seat || Math.hypot(pet.x-job.stop.x,pet.y-job.stop.y)>1) return false;
  pet.state='idle';
  pet.react=0;
  pet.anim+=dt*.55;
  return true;
}

function finishLaundryJob(jobs,kind) {
  const {pet,stop}=jobs[kind];
  if (pet.target===stop) pet.target=null;
  pet.timer=1.2;
  jobs[kind]=null;
}

function updateLaundryPlay(fx,dt,vendor) {
  const play=fx.environment.play, {jobs,lost,fold}=play;
  if (!lost.sock && (lost.wait-=dt)<=0) {
    const [x,y]=laundrySockSpots[Math.floor(Math.random()*laundrySockSpots.length)];
    const last=lost.found.at(-1);
    const color=last!==undefined&&Math.random()<.6?last:Math.floor(Math.random()*laundrySockColors.length);
    lost.sock={x,y,color};
  }
  lost.pair=Math.max(0,lost.pair-dt);
  if (fold.ready && !jobs.fold && (fold.rest-=dt)<=0) {
    fold.ready=false;
    fold.color=(fold.color+1)%laundrySockColors.length;
  }

  for (const [kind,job] of Object.entries(jobs)) {
    if (!job) continue;
    const {pet,phase}=job;
    const walking=phase==='approach'||phase==='carry';
    if (!pet.on||pet.seat||pet.laundryShelf||(pet===dragPet&&moved)||
      (pet.target&&pet.target!==job.stop)||
      (kind==='drink'&&!vendor.on&&(phase!=='drink'||job.age<laundryTakeTime))) {
      finishLaundryJob(jobs,kind);
      continue;
    }
    const previous=job.age;
    job.age+=dt;
    if (walking) {
      if (pet.target) continue;
      if (Math.hypot(pet.x-job.stop.x,pet.y-job.stop.y)>1) {
        finishLaundryJob(jobs,kind);
        continue;
      }
      if (kind==='drink'&&job.age<.83) continue;
      job.phase=kind==='sock'?(phase==='carry'?'stash':'pick'):kind;
      job.age=0;
    }
    if (job.phase==='pick') {
      pet.facing=1;
      if (job.age>=.48) {
        job.phase='carry';
        job.stop=laundryLostStop;
        job.age=0;
        pet.routeTarget=null;
        pet.target=job.stop;
      }
    } else if (job.phase==='stash') {
      pet.facing=-1;
      if (job.age>=.66) {
        if (lost.found.at(-1)===job.sock.color) lost.pair=1.3;
        lost.found=[...lost.found.slice(-1),job.sock.color];
        lost.sock=null;
        lost.wait=rand(36,61);
        finishLaundryJob(jobs,kind);
      }
    } else if (job.phase==='fold') {
      pet.facing=-1;
      for (const foldSound of laundryFoldSounds) {
        if (!walking&&previous<foldSound.at&&job.age>=foldSound.at) {
          playScenePropSound({id:'laundry-towel-fold-01',...foldSound},null,AE.bus);
        }
      }
      if (job.age>=2.2) {
        fold.ready=true;
        fold.rest=15;
        finishLaundryJob(jobs,kind);
      }
    } else if (job.phase==='drink') {
      pet.facing=1;
      if (job.age>=2.94) finishLaundryJob(jobs,kind);
    }
  }
  updateLaundryWalker(play,dt,fx.rainI);
}

function drawLaundrySock(g,x,y,color) {
  const fill=PAL[laundrySockColors[color]];
  rect(g,x-1,y-3,4,4,PAL.washInk);
  rect(g,x+1,y-1,4,3,PAL.washInk);
  rect(g,x,y-2,2,2,fill);
  rect(g,x+1,y,3,1,fill);
  rect(g,x,y-2,2,1,PAL.washPorcelain);
}

function laundryLooseSock(play) {
  const job=play.jobs.sock;
  return (!job||job.phase==='approach'||job.phase==='pick'&&job.age<.24)?play.lost.sock:null;
}

function drawLaundryLostBasket(g,shadow=true) {
  const p=PAL;
  g.save();
  g.translate(laundryLostBasket.x,laundryLostBasket.y);
  if (shadow) flat(g,9,12,11,1.5,p.washSteelDark);
  laundryFacet(g,[[0,2],[3,0],[16,0],[18,2],[16,11],[3,11]],p.washOakDark);
  rect(g,2,1,14,3,p.washInk);
  rect(g,1,4,16,2,p.washOak);
  rect(g,3,7,13,1,p.washOak);rect(g,4,9,11,1,p.washOak);
  for (const x of [4,7,11,14]) rect(g,x,6,1,5,p.washOak);
  rect(g,6,5,7,5,p.washPorcelain);
  rect(g,8,6,2,3,p.washMintDeep);px(g,10,8,p.washMintDeep);
  g.restore();
}

function drawLaundryFoldTable(g,shadow=true) {
  const p=PAL;
  if (shadow) flat(g,229,163,21,1.5,p.washSteelDark);
  rect(g,213,154,3,7,p.washOakDark);rect(g,242,154,3,7,p.washOakDark);
  rect(g,215,158,29,2,p.washMintDeep);
  rect(g,211,155,3,8,p.washOakDark);rect(g,244,155,3,8,p.washOakDark);
  px(g,212,162,p.washInk);px(g,245,162,p.washInk);
  laundryFacet(g,[[216,150],[244,150],[248,154],[248,157],[210,157],[210,154]],p.washOakDark);
  laundryFacet(g,[[216,150],[244,150],[247,154],[211,154]],p.washPorcelain);
  rect(g,211,154,36,2,p.washOak);
  rect(g,215,155,29,1,p.washCushion);
}

function drawLaundryTowel(g,fold,job) {
  const p=PAL,age=job?.phase==='fold'?job.age:0;
  const side=fold.ready?1:smooth01((age-.28)/.64);
  const front=fold.ready?1:smooth01((age-.97)/.66);
  const cloth=p[laundrySockColors[fold.color]],frontEdge=154-Math.round(front*2);
  rect(g,217,153,13,2,p.washMintDeep);rect(g,219,152,12,2,p.washMintPale);
  rect(g,218,152,10,1,p.washSteelLight);
  laundryFacet(g,[[227,149],[235,149],[237,frontEdge],[225,frontEdge]],cloth);
  if (front<=0) {
    const edge=219+Math.round(side*12),lift=Math.round(3*Math.sin(side*Math.PI));
    laundryFacet(g,[[edge+2,149-lift],[227,149],[225,154],[edge,154-lift]],cloth);
    rect(g,Math.min(225,edge)+1,153-lift,Math.max(1,Math.abs(225-edge)-1),1,p.washPorcelain);
  } else {
    const roll=154-Math.round(front*4+Math.sin(front*Math.PI));
    laundryFacet(g,[[226,152],[236,152],[237,roll],[225,roll]],cloth);
    rect(g,226,roll,10,1,p.washPorcelain);
    rect(g,226,152,10,1,p.washSteelLight);
  }
}

function drawLaundryCan(g,x,y,tilt=false) {
  const p=PAL;
  if (tilt) {
    rect(g,x-1,y-1,5,3,p.washMint);
    rect(g,x-1,y-1,1,3,p.washSteelLight);
    rect(g,x+3,y-1,1,3,p.washSteel);
  } else {
    rect(g,x-1,y-2,5,3,p.washMint);
    rect(g,x,y-3,3,1,p.washSteelLight);
    rect(g,x,y+1,3,1,p.washSteel);
  }
  px(g,x+1,y-1,p.washPorcelain);
  px(g,x+2,y,p.washPorcelain);
}

function drawLaundryPlay(g,play) {
  const {lost,fold,jobs}=play, sock=laundryLooseSock(play);
  if (sock) {
    flat(g,sock.x+1,sock.y+2,4,1,'rgba(41,50,54,.30)');
    drawLaundrySock(g,sock.x,sock.y,sock.color);
  }
  const {x,y}=laundryLostBasket;
  lost.found.forEach((color,i)=>drawLaundrySock(g,x+4+i*6,y+1,color));
  if (lost.pair>0) {
    const sparkle=y-4-Math.round((1.3-lost.pair)*3);
    rect(g,x+9,sparkle-1,1,3,PAL.A);rect(g,x+8,sparkle,3,1,PAL.A);
    px(g,x+14,sparkle-1,PAL.washPorcelain);
  }
  drawLaundryTowel(g,fold,jobs.fold);
  const drink=jobs.drink;
  if (drink&&(drink.phase==='approach'&&drink.age>laundryVendDropStart||drink.phase==='drink'&&drink.age<laundryTakeTime)) {
    const drop=drink.phase==='drink'?1:laundryVendDropProgress(drink.age);
    g.save();
    g.beginPath();g.rect(...laundryTray);g.clip();
    drawLaundryCan(g,270+Math.round(4*drop),135+Math.round(drop*5),drop>.35&&drop<.87);
    g.restore();
  }
}

function drawLaundryPetAccessory(g,pet,fx) {
  const {jobs}=fx.environment.play;
  const sock=jobs.sock,drink=jobs.drink;
  if (pet===dragPet&&moved) return;
  if (sock?.pet===pet && !laundryLooseSock(fx.environment.play)) {
    const reach=sock.phase==='stash'?smooth01(sock.age/.61):0;
    drawLaundrySock(g,6+6*reach,-5-8*reach,sock.sock.color);
  }
  if (drink?.pet===pet&&drink.phase==='drink') {
    const {age}=drink;
    if (age<laundryTakeTime) return;
    const carry=smooth01((age-laundryTakeTime)/.34);
    const sip=laundrySipTimes.find(start=>age>=start&&age<start+.42);
    const lift=sip===undefined?0:Math.sin(Math.PI*(age-sip)/.42);
    const x=lerp(274-pet.x,6,carry),y=lerp(140-pet.y,-4-2*lift,carry);
    g.save();
    g.globalAlpha*=1-smooth01((age-2.72)/.22);
    drawLaundryCan(g,x,y,lift>.51);
    g.restore();
  }
}

const laundryPuddles=[[18,139,5],[33,141,7],[53,139,5],[77,141,4],[96,140,5]];
const laundryUmbrellas=[
  {rim:'#694a59',canopy:'#be7587',light:'#dfa2a3',boots:'#595162',
    look:{coat:'#b98b5c',trim:'#f2cf9f',hair:'#4c3434',skin:'#edbd95',head:'beanie',hat:'#995563'}},
  {rim:'#41646c',canopy:'#679d9d',light:'#a5c5b7',boots:'#4d5869',
    look:{coat:'#857497',trim:'#e5babe',hair:'#493338',skin:'#dca785',head:'ponytail'}},
  {rim:'#745c46',canopy:'#c8a065',light:'#e1c293',boots:'#4f5a60',
    look:{coat:'#6e8b7e',trim:'#d8ca9f',hair:'#383845',skin:'#f0c4a1',head:'cap',hat:'#5d7973'}},
];
const laundryWalkerFeet=[[-2,1],[-4,3],[-1,1],[2,-3]];
const laundryWalkerSprite=makeCanvas(24,31);

function laundryWalkerStep(walker) {
  return Math.floor(walker.age*walker.speed/3);
}

function updateLaundryWalker(play,dt,rain) {
  if (!play.walker&&rain>.32&&(play.walkerWait-=dt)<=0) {
    const dir=Math.random()<.5?1:-1;
    play.walker={dir,x:dir>0?-12:116,y:140,age:0,speed:rand(14,19),
      style:pick(laundryUmbrellas)};
  }
  const walker=play.walker;
  if (walker) {
    const lastStep=laundryWalkerStep(walker);
    walker.age+=dt;
    walker.x+=walker.dir*walker.speed*dt;
    const step=laundryWalkerStep(walker);
    if (lastStep!==step&&step%2===1&&rain>.32) {
      const foot=walker.x+walker.dir*(Math.max(...laundryWalkerFeet[step%4])+1);
      const puddle=laundryPuddles.find(([x,,w])=>Math.abs(x-foot)<w);
      if (puddle) play.splashes.push({x:foot,y:puddle[1],age:0});
    }
    if (walker.x<-13||walker.x>117) {
      play.walker=null;
      play.walkerWait=rand(29,52);
    }
  }
  for (const splash of play.splashes) splash.age+=dt;
  play.splashes=play.splashes.filter(splash=>splash.age<.42);
}

function drawLaundryWalkerHead(g,look) {
  const {hair,skin,head,hat}=look;
  if (head==='ponytail') {
    rect(g,-6,-14,3,4,hair);
    rect(g,-7,-11,4,2,hair);
    px(g,-4,-14,look.trim);
  }
  rect(g,-3,-17,7,2,hair);
  rect(g,-4,-15,9,5,hair);
  rect(g,-3,-10,6,1,hair);
  rect(g,-2,-14,6,4,skin);
  rect(g,-1,-10,5,2,skin);
  rect(g,3,-13,2,3,skin);
  px(g,5,-11,skin);
  rect(g,-3,-15,7,1,hair);
  rect(g,-3,-14,4,1,hair);
  rect(g,-3,-13,2,2,hair);
  px(g,3,-14,hair);
  px(g,0,-12,PAL.dk2);px(g,3,-12,PAL.dk2);
  px(g,1,-10,'#be806e');
  if (head==='beanie') {
    rect(g,-2,-19,5,1,hat);
    rect(g,-4,-18,9,3,hat);
    rect(g,-3,-16,7,1,'#cf8590');
  } else if (head==='cap') {
    rect(g,-2,-18,5,1,hat);
    rect(g,-3,-17,7,2,hat);
    rect(g,-3,-15,9,1,'#496260');
  } else {
    rect(g,-2,-16,3,1,'#795657');
  }
}

function drawLaundryWalkerSprite(g,walker,dn,rain) {
  const {c,g:person}=laundryWalkerSprite;
  const {style,dir,age}=walker;
  const step=laundryWalkerStep(walker)%4,bob=step===2?1:0;
  person.clearRect(0,0,c.width,c.height);
  person.save();
  person.translate(10,29);
  const [back,front]=laundryWalkerFeet[step];
  townPixelLine(person,-1,-5,back+1,-2,PAL.dk2);
  rect(person,back,-2,3,2,PAL.dk2);
  townPixelLine(person,1,-5,front+1,-2,style.boots);
  rect(person,front,-2,3,2,style.boots);
  px(person,front+1,-2,PAL.washSteelDark);

  person.translate(0,-bob);
  rect(person,-3,-8,7,6,style.look.coat);
  rect(person,-3,-7,1,5,PAL.dk2);
  rect(person,-2,-8,5,2,style.look.trim);
  px(person,0,-5,style.look.trim);
  px(person,0,-3,style.look.trim);
  drawLaundryWalkerHead(person,style.look);
  const canopyY=-28+(step===3?1:0);
  townPixelLine(person,4,canopyY+5,4,-5,PAL.wd3);
  px(person,3,-5,PAL.br1);
  px(person,4,-6,style.look.skin);

  person.translate(1,canopyY);
  rect(person,-1,0,4,1,style.rim);
  rect(person,-4,1,10,1,style.rim);
  rect(person,-7,2,16,2,style.rim);
  rect(person,-9,4,20,3,style.rim);
  rect(person,-4,2,9,1,style.light);
  rect(person,-6,3,14,2,style.canopy);
  rect(person,-8,5,18,1,style.canopy);
  rect(person,-3,3,1,2,style.light);
  rect(person,5,3,3,2,style.rim);
  px(person,8,5,style.rim);
  px(person,0,3,style.light);
  person.restore();

  if (dn.lit>.01) {
    person.save();
    person.globalCompositeOperation='source-atop';
    person.globalAlpha=dn.lit*.46;
    rect(person,0,0,c.width,c.height,'#263952');
    person.restore();
  }
  g.save();
  g.translate(Math.round(walker.x),walker.y);g.scale(dir,1);
  g.drawImage(c,-10,-29);
  for (const edge of [-8,11]) {
    const drop=(age*1.55+(edge>0?.43:0))%1;
    if (drop>.78) continue;
    g.globalAlpha=rain*(1-drop)*(.69-.20*dn.lit);
    px(g,edge+Math.sign(edge)*Math.round(drop*2),canopyY+7-bob+Math.round(drop*drop*23),'#c1d2cf');
  }
  g.restore();
}

function drawLaundryUmbrellaWalker(g,play,dn,rain) {
  if (!play) return;
  g.save();
  for (const [x,y,w] of laundryPuddles) {
    g.globalAlpha=rain*(.35+.20*dn.day);
    rect(g,x-w,y,w*2,1,'#819f9d');
    rect(g,x-w+2,y+1,w*2-4,1,'#66868c');
  }
  const walker=play.walker;
  g.globalAlpha=1;
  if (walker) {
    flat(g,Math.round(walker.x),walker.y,6,1,'rgba(34,49,65,.38)');
    drawLaundryWalkerSprite(g,walker,dn,rain);
  }
  for (const {x,y,age} of play.splashes) {
    const life=age/.42, spread=Math.round(life*6), rise=Math.round(13*life*(1-life));
    g.globalAlpha=(1-life)*rain*.8;
    px(g,x-spread,y-rise,'#b8d3d2');px(g,x+spread,y-rise-1,'#b8d3d2');
    rect(g,x-spread,y,Math.max(1,2*spread),1,'#93b6b6');
  }
  g.restore();
}

const laundryPlayActions=[
  {name:'落单的袜子',
    hit:(x,y,fx)=>{
      const sock=laundryLooseSock(fx.environment.play);
      return !!sock&&laundryInBox(x,y,[sock.x-3,sock.y-5,10,9]);
    },
    tip:()=> '点击让宠物捡起袜子',
    activate:startLaundrySock,
    outline(g,fx) {
      const sock=laundryLooseSock(fx.environment.play);
      if (sock) drawLaundrySock(g,sock.x,sock.y,sock.color);
    }},
  {name:'失物招领篮',hit:(x,y)=>laundryInBox(x,y,laundryLostBounds),
    tip:fx=>fx.environment.play.lost.sock?'点击让宠物把袜子放回篮子':'有时会在地上找到落单的袜子',
    activate:startLaundrySock,outline:g=>drawLaundryLostBasket(g,false)},
  {name:'折衣台',hit:(x,y)=>laundryInBox(x,y,laundryFoldBounds),
    tip:()=> '点击让宠物叠毛巾',
    activate(fx) {
      const fold=fx.environment.play.fold;
      if (startLaundryJob(fx,'fold',laundryFoldStop)&&fold.ready) {
        fold.ready=false;
        fold.color=(fold.color+1)%laundrySockColors.length;
      }
    },
    outline:g=>drawLaundryFoldTable(g,false)},
  {name:'售货机取饮',hit:(x,y)=>laundryInBox(x,y,[259,136,31,8]),
    tip:()=>itemById.coin.on?'点击让宠物取一罐饮料':'点击售货机面板开启',
    activate(fx) {
      const vendor=itemById.coin;
      if (!vendor.on||!startLaundryJob(fx,'drink',laundryDrinkStop)) return;
      const accent=vendor.src?.acc[0];
      if (accent) accent.next=Math.max(accent.next,AE.ctx.currentTime+5);
      triggerItem(vendor,true);
      vendor.vendT=0;
    },
    outline:g=>rect(g,...laundryTray,PAL.washInk)},
];
