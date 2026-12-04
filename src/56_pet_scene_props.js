'use strict';

function petProp(name, kind, x, y, hit, options = {}) {
  const [left, top, right, bottom] = hit;
  return {
    name, kind, at: { x,y }, duration: 1.8,
    hit: (px,py) => px >= left && px <= right && py >= top && py <= bottom,
    outline: g => rect(g,left,top,right-left+1,bottom-top+1,PAL.w),
    activate() { return startPetProp(activePet(),this,true); },
    tip: () => '让宠物' + name,
    ...options,
  };
}

function petCasterOutline(id) {
  return g => {
    const caster=scene.casters?.find(c=>c.id===id);
    if(caster)g.drawImage(casterHoverShape(caster),0,0);
  };
}

function petPropAt(x,y,dragging = false) {
  return scene.petProps?.find(prop => (dragging || !prop.dragOnly) &&
    prop.enabled?.(fx)!==false && prop.hit(x,y));
}

function petWaterAccess(name,x,y,waterX,waterY,hit,options) {
  return petProp(name,'water',x,y,hit,{water:[waterX,waterY],duration:1.62,...options});
}

FARM.seats = [{caster:'house',x:51,y:95,approach:{x:51,y:100},hit:[43,91,60,98],facing:1}];
FARM.petProps = [
  petProp('进狗屋睡觉','shelter',107,132,[98,114,117,129],{
    duration:6.5,door:[108,127],shelter:true,dragOnly:true,outline:petCasterOutline('dog'),
  }),
  petProp('打水喝','drink',159,132,[147,102,174,128],{
    duration:2.55,water:[161,116],lookX:161,dragOnly:true,outline:petCasterOutline('well'),
    paint(g,{age}) {
      const up=Math.min(smooth01(age/.6),smooth01((2.55-age)/.6));
      const y=126-Math.round(up*12);
      rect(g,161,104,1,y-103,PAL.wd1);
      rect(g,158,y,7,4,PAL.wd3);rect(g,159,y+1,5,2,PAL.T);rect(g,158,y,7,1,PAL.frm);
    },
  }),
  petProp('在篱笆前跳一下','hop',250,110,[232,92,316,104],{duration:.82,outline:petCasterOutline('fence')}),
  petProp('刨刨花盆边的土','dig',33,102,[22,87,42,96],{duration:1.45,dragOnly:true,paint:drawPetDirt}),
  petProp('偷吃两粒鸡食','dig',280,118,[275,106,285,113],{
    duration:1.42,dragOnly:true,enabled:()=>itemById.hen.on,
    eventAt:.80,event(fx,p) {
      const hen=itemById.hen;
      const chicken=hen.npcs.reduce((closest,n)=>Math.abs(n.x-p.x)<Math.abs(closest.x-p.x)?n:closest);
      const feed=fx.farm.yard.feed;
      if(!feed.visitor && !chicken.worm) {
        feed.index=0;
        feed.wait=Math.min(feed.wait,0);
        claimFarmFeed(chicken,feed);
      }
    },
  }),
];

TOWN.petProps = [
  petProp('给邮筒投信','mail',178,127,[175,106,187,123],{
    lookX:townPostbox.x, duration:townPostage.done, outline:petCasterOutline('postbox'),
    offset:townPostPetOffset, paint:drawTownPostedLetter,
  }),
  petProp('在雨棚下避雨','shelter',154,128,[136,82,174,99],{
    enabled:fx=>fx.rainI>.18,shelter:true,rainOnly:true,duration:6,
    outline:petCasterOutline('benchShelter'),
  }),
  petProp('看看菜单','look',39,112,[townMenu.x-6,townMenu.y-17,townMenu.x+7,townMenu.y-4],{
    enabled:()=>itemById.cafe.on,outline:g=>drawTownMenu(g,townMenu,true),
  }),
  petWaterAccess('踩一下井盖边的水',townManhole.x, townManhole.y+1,townManhole.x,townManhole.y,
    [133,146,149,154],{enabled:fx=>fx.rainI>.4}),
];

CAMP.petProps = [
  ...campTents.map(tent=>petProp('进帐篷睡觉','shelter',tent.x,tent.y+8,
    [tent.x-9,tent.y-17,tent.x+9,tent.y+1],{
      duration:8,door:[tent.x,tent.y-1],shelter:true,lookX:tent.x+2,
      outline:g=>drawCampDoor(g,tent,PAL.w),
      paint(g,{age,duration}) {
        const lift=Math.min(smooth01(age/.42),smooth01((duration-age)/.42));
        rect(g,tent.x-4,tent.y-16-Math.round(lift*3),9,2,PAL[tent.seam]);
        px(g,tent.x-5,tent.y-14-Math.round(lift*3),PAL[tent.panel]);
      },
    })),
  ...[94,221].map(x=>petWaterAccess('在溪岸拨水',x,Math.min(CAMP.walk.y1,campBankY(x)-4),
    x,campBankY(x)+2,[x-8,campBankY(x)-4,x+8,campBankY(x)+3],{
      dragOnly:true,outline:g=>rect(g,x-5,campBankY(x),11,1,PAL.X),
    })),
  petProp('倒水喝','drink',180,141,[171,113,191,137],{
    outline:petCasterOutline(campKettle.id),duration:2.8,
    paint(g,{age}) {
      if(age<.25||age>.96)return;
      const y=campKettle.y-13;
      townPixelLine(g,183,y-4,179,y+3,PAL.X);
    },
  }),
];

SEA.petProps = [
  petWaterAccess('在潮池拨水',40,137,36,137,[24,131,49,142],{
    duration:2.1,splash(fx) {
      const crab=fx.environment.crab;
      if(crab.phase!=='hide' && Math.hypot(crab.x-36,crab.y-137)<16)shoreCrabPhase(crab,'return');
    },
  }),
  petProp('在遮阳伞下打盹','nap',47,170,[33,149,68,165],{
    duration:5,enabled:fx=>fx.season.winter<.35 && state.dn?.day>.55,outline:petCasterOutline(seaParasol.id),
  }),
  petProp('趴在冲浪板上','nap',241,159,[seaSurfboard.x-9,seaSurfboard.y-15,seaSurfboard.x+12,seaSurfboard.y+2],{
    duration:3,outline:drawSeaSurfboard,surface:()=>[seaSurfboard.x,seaSurfboard.y-3],
  }),
  petProp('扒两下沙堡','dig',77,151,[68,132,86,146],{duration:1.35,outline:drawSeaSandcastle,paint:drawPetDirt}),
];

CABIN.petProps = [
  petProp('在暖气片旁取暖','nap',78,142,[54,99,104,131],{
    duration:5,dragOnly:true,enabled:()=>itemById.radiator.on,outline:g=>drawCabinRadiator(g,itemById.radiator.vis),
  }),
  petProp('探探雪地靴','sniff',38,148,[29,128,46,142],{duration:1.3}),
];

GARDEN.petProps = [
  petProp('从石钵喝水','drink',299,114,[295,92,312,105],{
    duration:2.55,water:[304,100],lookX:304,dragOnly:true,outline:drawGardenRainChain,
  }),
  petWaterAccess('在池边拨水',99,131,99,137,[90,129,109,139],{
    dragOnly:true,outline:g=>rect(g,93,135,13,2,PAL.X),splash(fx) {
      for(const fish of fx.koi)if(Math.hypot(fish.x-99,fish.y-137)<15)fish.a=Math.atan2(fish.y-137,fish.x-99);
    },
  }),
  petProp('看看陶狸','look',242,110,[237,84,249,102],{outline:drawGardenTanuki}),
];

STUDY.seats = studyDesks.map((desk,i)=>({
  caster:desk.id,x:desk.chair,y:113,facing:i ? -1 : 1,
  approach:{x:desk.chair,y:154},hit:[desk.chair-10,98,desk.chair+10,116],
}));
STUDY.petProps = [
  petProp('翻一下书','dig',93,154,[75,110,109,121],{
    duration:1.2,dragOnly:true,enabled:()=>itemById.book.on,outline:drawStudyOpenBook,
    enter(){itemById.book.pageT=.7;},
  }),
  petProp('倒一杯水喝','drink',223,154,[217,104,252,121],{
    duration:3.85,dragOnly:true,cupAt:2.35,
    outline:STUDY.actions[0].outline,enter(fx){startStudyPour(fx.environment);},
  }),
  petProp('在窗边晒太阳','nap',206,163,[194,153,220,172],{
    duration:5,at:studyPetSunStop,
    hit(x,y){const p=studyPetSunStop();return !!p && ((x-p.x)/12)**2+((y-p.y)/5)**2<=1;},
    outline(g){const p=studyPetSunStop();if(p)farmOval(g,p.x,p.y,12,5,PAL.w);},
    enabled:fx=>fx.rainI<.2 && !fx.environment.blind.lowered && state.dn?.sun.alt>.55 && studyPetSunStop()!==null,
    surface:()=>{const p=studyPetSunStop();return p ? [p.x,p.y] : [206,163];},
  }),
];

POND.petProps = [
  petWaterAccess('在甲板边拨水',143,166,143,154,[137,151,149,166],{
    outline:g=>rect(g,139,154,9,2,PAL.X),splash(fx){fx.environment.fishScatterAge=0;},
  }),
  petProp('看水车转','look',274,165,[260,91,289,133],{
    duration:1.34,dragOnly:true,enabled:()=>itemById.wheel.on,lookX:274,
  }),
  petProp('扑一下蜻蜓','hop',137,166,[132,137,142,146],{
    duration:.83,paint(g,{age}) {
      const u=smooth01(age/.9),x=137+u*13,y=143-Math.sin(u*Math.PI)*9-u*4;
      rect(g,x-1,y,4,1,PAL.c);px(g,x,y-1,PAL.X);
    },
  }),
  petProp('坐到木船上','nap',263,166,[246,134,281,151],{
    duration:4,dragOnly:true,
    surface:fx=>{const boat=pondBoatPose(time,fx.environment.barkSway);return [boat.x,boat.y-2];},
    outline:g=>drawPondBoat(g,pondBoatPose(time,fx.environment.barkSway)),
  }),
];

CARRIAGE.petProps = [55,153,232].map(x=>petProp('在车窗旁看风景','look',x,160,
  [x-7,59,x+7,76],{
    duration:2.8,dragOnly:true,enabled:()=>itemById.rail.on,lookX:x+3,
    outline:g=>rect(g,x-6,62,13,13,PAL.w),
  }));

HOTSPRING.petProps = springSoakEntries.map(entry=>{
  const prop=petProp('下水泡温泉','soak',...entry.approach,entry.hit,{
    entry,duration:springSoakTimes.end,lookX:entry.pool[0],auto:false,dragOnly:true,dropOverSeat:true,
    hit:(x,y)=>!!dragPet&&springDropTarget(dragPet,x,y)?.entry===entry,
    outline(g){
      const drop=dragPet&&springDropTarget(dragPet,state.px,state.py);
      if(drop)farmOval(g,...drop.position,8,3,PAL.w);
    },
    activate(){
      const pet=activePet(),job=pet?.interaction;
      if(job?.kind==='soak') {
        if(!job.holdForDrag&&!job.stop&&job.age>=springSoakTimes.wet&&job.age<springSoakTimes.exit)job.age=springSoakTimes.exit;
        return;
      }
      startPetProp(pet,this,true);
    },
    tip(){
      const job=activePet()?.interaction;
      if(job?.holdForDrag)return '拖动宠物上岸';
      return job?.kind==='soak'?'点击台阶上岸':'点击台阶或把宠物拖进水里';
    },
  });
  const [left,top,right,bottom]=entry.hit;
  HOTSPRING.actions.push({
    name:prop.name,tip:prop.tip,outline:g=>drawSpringBathSteps(g,entry,false),
    hit:(x,y)=>x>=left&&x<=right&&y>=top&&y<=bottom,
    activate:()=>prop.activate(),
  });
  return prop;
});

function studyPetSunStop() {
  const sun=state.dn?.sun;
  if(!sun)return null;
  const ray=studySunRay(sun);
  const [x,y,w,h]=studyPanes[1];
  for(const yy of [y+3,y+7,y+h*.5]) {
    const depth=studySunFloorY-yy;
    const point={x:x+w*.5+depth*ray.x,y:studySunFloorY+depth*ray.y};
    if(walkable(point.x,point.y))return point;
  }
  return null;
}

function drawPetDirt(g,{age,duration},p) {
  const phase=(age*2.8)%1;
  g.save();g.globalAlpha=(1-phase)*Math.min(1,(duration-age)*5)*.72;
  for(let i=-1;i<=1;i++)px(g,p.x+p.facing*(5+i+phase*(4+i)),
    p.y-Math.sin(phase*Math.PI)*(3+i),i===0?PAL.T:PAL.wd2);
  g.restore();
}

// Per-map water geometry stays with the artwork. Footfall timing and splash drawing are shared.
FARM.wetSpots={puddles:FARM.puddles,layer:fx=>fx.farm,levels:layer=>layer.puddles,size:.55,min:.08};
TOWN.wetSpots={puddles:streetPuddles,layer:fx=>fx.environment,levels:layer=>layer.water,size:.60,min:.12};
CAMP.wetSpots={puddles:campPuddles,layer:fx=>fx.environment,levels:layer=>layer.puddles,size:.62,min:.12};
SEA.wetSpots={layer:fx=>fx.environment,wetAt:p=>{
  if(inSeaTidepool(p.x,p.y))return .43;
  return p.y<=Math.min(shoreWaterY(p.x,time,itemById.waves.vis),shoreEdgeY(p.x)+6) ? .65 : 0;
}};

function updatePetWetSteps(dt) {
  const spots=scene.wetSpots;
  if(!spots)return;
  const layer=spots.layer(fx);
  const levels=spots.levels?.(layer);
  const wetAt=spots.wetAt ?? (p=>{
    for(const [i,[x,y,w,h]] of spots.puddles.entries()) {
      const wet=levels[i],size=lerp(spots.size,1,wet);
      if(wet>spots.min && ((p.x-x)/(w*size))**2+((p.y-y)/(h*size))**2<=1) {
        return scene===FARM ? .4+wet*.6 : wet*.75;
      }
    }
    return 0;
  });
  addWetSteps(pets,wetAt,layer.splashes,dt);
}
