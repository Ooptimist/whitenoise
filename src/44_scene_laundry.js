'use strict';

const laundryShelfSpacing=17;

function finishLaundryPetDrag(pet,point,fx,moved) {
  if (!moved) return !!pet.laundryShelf;
  pet.laundryShelf=null;
  if (!point) return false;
  const shelf=laundryShelves.find(s=>laundryInBox(point.x,point.y,s.hit));
  if (!shelf) return false;
  const others=pets.filter(p=>p!==pet&&p.on&&p.laundryShelf?.shelf===shelf);
  const desired=clamp(point.x,shelf.left,shelf.right);
  const slots=[desired,shelf.left,shelf.right,...others.flatMap(({x})=>[x-laundryShelfSpacing,x+laundryShelfSpacing])];
  const available=slots.filter(x=>x>=shelf.left&&x<=shelf.right&&others.every(p=>Math.abs(p.x-x)>=laundryShelfSpacing-.01));
  if (!available.length) return false;
  pet.x=available.reduce((best,x)=>Math.abs(x-desired)<Math.abs(best-desired)?x:best);
  pet.y=settle(pet.x,154).y;
  pet.laundryShelf={shelf,pause:.38};
  pet.facing=pet.x<(shelf.left+shelf.right)/2?1:-1;
  pet.target=pet.routeTarget=pet.seatTarget=null;
  pet.route=[];
  pet.stuck=pet.react=0;
  pet.state='idle';
  return true;
}

function poseLaundryPet(pet,fx,dt) {
  const job=pet.laundryShelf;
  if (!job) return false;
  if (pet.target) { pet.laundryShelf=null;return false; }
  if (job.pause>0) {
    job.pause-=dt;
    pet.state='idle';
    pet.anim+=dt*.65;
    return true;
  }
  const {shelf}=job, facing=pet.facing;
  let end=facing<0?shelf.left:shelf.right;
  for (const p of pets) {
    if (p===pet||!p.on||p.laundryShelf?.shelf!==shelf||(p===dragPet&&moved)||
      (p.x-pet.x)*facing<=0) continue;
    const limit=p.x-facing*laundryShelfSpacing;
    end=facing<0?Math.min(pet.x,Math.max(end,limit)):Math.max(pet.x,Math.min(end,limit));
  }
  let step=pet.x+facing*15.5*dt;
  if ((step-end)*facing>=0) {
    step=end;
    pet.facing=-facing;
    job.pause=.5;
  }
  pet.x=step;
  pet.y=walkable(pet.x,154)?154:settle(pet.x,154).y;
  pet.anim+=dt;
  pet.state=job.pause>0?'idle':'walk';
  return true;
}

function laundryPetPose(pet) {
  if (dragPet===pet&&moved) return {x:clamp(state.px,8,312),y:clamp(state.py,21,176),shadow:false};
  const shelf=pet.laundryShelf?.shelf;
  return shelf ? {x:pet.x,y:shelf.y,shadow:false} : null;
}

const laundryFloorOccluders=[
  {depth:172+laundryClothesBasketOffset.y,bounds:{
    left:11+laundryClothesBasketOffset.x,right:44+laundryClothesBasketOffset.x,
    top:145+laundryClothesBasketOffset.y,bottom:173+laundryClothesBasketOffset.y,
  },paint:g=>drawLaundryBasket(g,false)},
  {depth:160,bounds:{left:116,right:204,top:154,bottom:175},paint:drawLaundryBench},
  {depth:laundryLostBasket.y+12,bounds:{
    left:laundryLostBasket.x,right:laundryLostBasket.x+18,
    top:laundryLostBasket.y,bottom:laundryLostBasket.y+11,
  },paint:g=>drawLaundryLostBasket(g,false)},
  {depth:164,bounds:{left:210,right:248,top:149,bottom:163},paint:g=>drawLaundryFoldTable(g,false)},
];

function laundryPetForeground(fx,pet,box) {
  if(pet.laundryShelf)return [];
  const visible=[];
  for(const prop of laundryFloorOccluders) {
    if(pet.y>=prop.depth || (pet.seat&&prop.paint===drawLaundryBench) || !petMaskIntersects(prop,box))continue;
    if(!prop.mask) {
      const {c,g}=makeCanvas(W,H);
      prop.paint(g);
      const pixels=g.getImageData(0,0,W,H).data;
      prop.mask={image:c,bounds:prop.bounds,alphaAt:(x,y)=>pixels[(y*W+x)*4+3]};
    }
    visible.push(prop.mask);
  }
  return visible;
}

const laundryBenchActions=laundrySeats.map(seat=>({
  name:'长凳座位',
  hit:(x,y)=>x>=seat.hit[0]&&x<=seat.hit[2]&&y>=seat.hit[1]&&y<=seat.hit[3],
  tip:()=>petSeatAvailable(seat,activePet())?'点击让宠物坐下':'这个座位有人了',
  activate() {
    const pet=activePet();
    if(!pet||!petSeatAvailable(seat,pet))return;
    standPet(pet);
    if(!petNavigation.route(pet,seat.approach).length)return;
    pet.laundryShelf=null;
    pet.react=0;
    pet.seatTarget=seat;
    pet.target=seat.approach;
  },
  outline:g=>drawLaundrySeat(g,seat.x),
}));

function illuminateLaundry(g,fx,items,t,dn) {
  const power=items.light.vis, dark=dn.lit;
  drawLaundryRoomLighting(g,fx,dn,laundryDoorShape(fx.environment.doorTime),power);
  if(power>.015) {
    g.save();
    g.globalCompositeOperation='screen';
    for (const [x,w] of laundryFixtures) {
      const cx=x+w/2, halo=g.createRadialGradient(cx,9,3,cx,9,57);
      halo.addColorStop(0,'rgba(235,249,230,'+power*(.21+.28*dark)+')');
      halo.addColorStop(.47,'rgba(228,249,234,'+power*(.06+.12*dark)+')');
      halo.addColorStop(1,'rgba(228,249,234,0)');
      g.fillStyle=halo;g.fillRect(cx-57,0,114,65);
      g.globalAlpha=power;
      rect(g,x+1,9,w-2,2,'#f2f6e7');
      rect(g,x+4,9,w-8,1,'#fffce5');
      g.globalAlpha=1;
    }
    g.restore();
  }
  if(items.coin.on&&dark>.025) {
    const glow=g.createRadialGradient(273,108,3,273,108,34);
    glow.addColorStop(0,'rgba(217,238,235,'+.20*dark+')');
    glow.addColorStop(1,'rgba(217,238,235,0)');
    g.fillStyle=glow;g.fillRect(251,86,54,47);
  }
}

const laundryLightMask=g=>{
  for(const [x,w] of laundryFixtures)rect(g,x-3,6,w+6,7,PAL.washSteel);
};
const laundryBellBadge=g=>rect(g,81,19,8,5,PAL.washOak);
const laundryDoorAction={
  name:'玻璃门',
  hit(x,y,fx) {
    const [[left,top]]=laundryDoorShape(fx.environment.doorTime);
    return laundryInBox(x,y,[left,top,39,118]);
  },
  tip:()=>'点击打开滑门',
  activate(fx) {
    const bell=itemById.bell,e=fx.environment;
    if(e.doorTime>.04)return;
    e.doorTime=laundryDoorDuration;
    if(bell.on)triggerItem(bell,true);
  },
  outline:(g,fx)=>drawLaundryDoor(g,laundryDoorShape(fx.environment.doorTime),true),
};

const LAUNDRY={
  id:'laundry',name:'自助洗衣店',seed:127,pageBg:'#778a83',
  rain:false,wind:false,wetBg:false,weather:'rain',
  daynight:true,groundY:laundryFloorY,indoor:true,nightMax:.56,dynamicHover:true,
  nightC:Object.assign(dimAll(['washPorcelain','washGrout','washTile','washMint','washMintDeep','washMintPale',
    'washInk','washSteel','washSteelDark','washSteelLight','washGlass','washGlassLight','washCoral','washCoralDeep',
    'washOak','washOakDark','washFloor','washFloorLight','washCushion','washCushionLight','trCream','q'],.66),
    {A:'#ffd98a',o:'#1a1c2c',N:'#10142a'}),
  subs:{rain:['雨打玻璃','窗外放晴']},
  walkBehind:true,walk:{x0:8,y0:154,x1:312,y1:176},
  obstacles:[
    {x:17+laundryClothesBasketOffset.x,y:158+laundryClothesBasketOffset.y,w:23,h:11},
    {x:119,y:160,w:81,h:10},
    {x:laundryLostBasket.x+1,y:laundryLostBasket.y+4,w:16,h:6},
    {x:211,y:154,w:36,h:8},
  ],
  seats:laundrySeats,
  actions:[laundryDoorAction,...laundryBenchActions,...laundryPlayActions],
  environment:{
    create() {
      return {drumAngles:{drum:.7,spin:1.1,dryer:2.1},doorTime:0,bellPulse:0,cloudCover:1,
        ...createLaundryGlassWeather(),play:createLaundryPlay()};
    },
    update(dt,fx,byId,allPets) {
      const e=fx.environment,pulse=byId.bell.doorT;
      if(pulse>e.bellPulse+.02&&e.doorTime<=0)e.doorTime=laundryDoorDuration;
      e.bellPulse=pulse;
      e.doorTime=Math.max(0,e.doorTime-dt);
      const raining=byId.rain.on;
      e.cloudCover=lerp(e.cloudCover,raining?1:0,1-Math.exp(-dt/(raining?1.65:2.5)));
      updateLaundryGlassWeather(e,dt,fx.rainI);
      for(const {id,kind} of laundryMachines) {
        const angle=fx.environment.drumAngles;
        angle[id]=(angle[id]+dt*byId[id].vis*(kind==='wash'?1.7:kind==='spin'?12:6.7))%TAU;
      }
      for(const pet of allPets) if (!pet.on) pet.laundryShelf=null;
      updateLaundryPlay(fx,dt,byId.coin);
    },
    posePet:(pet,fx,dt)=>poseLaundryJob(pet,fx,dt)||poseLaundryPet(pet,fx,dt),
    petPose:laundryPetPose,finishPetDrag:finishLaundryPetDrag,drawPetAccessory:drawLaundryPetAccessory,
    petForeground:laundryPetForeground,
    glow:illuminateLaundry,
  },
  lights:[
    {x:63,y:70,r:91,rx:90,ry:105,item:'light',a:.92,soft:true},
    {x:157,y:73,r:102,rx:110,ry:115,item:'light',a:.94,soft:true},
    {x:258,y:73,r:98,rx:103,ry:112,item:'light',a:.94,soft:true},
    {x:68,y:100,rx:54,ry:66,a:.31},
    {x:273,y:113,r:51,item:'coin',halo:true,haloA:.105,a:.4},
  ],
  hitShapes:{
    rain:(x,y)=>laundryInBox(x,y,laundryWindow),
    bell:(x,y)=>laundryInBox(x,y,[81,18,9,8]),
    light:(x,y)=>laundryFixtures.some(([left,w])=>laundryInBox(x,y,[left-3,6,w+6,7])),
  },
  hoverShapes:{
    rain:g=>rect(g,...laundryWindow,'#fff'),
    bell:laundryBellBadge,
    light:laundryLightMask,
    drum:g=>drawLaundryMachine(g,116,'wash'),
    spin:g=>drawLaundryMachine(g,161,'spin'),
    dryer:g=>drawLaundryMachine(g,206,'dry'),
    coin:drawLaundryVendor,
  },
  paint(g,R,dry,only) {
    if (only&&only!=='mask')return;
    drawLaundryRoom(g,R);
    drawLaundryStorefront(g);
    drawLaundryNotices(g);
    drawLaundryShelves(g);
    drawLaundryClock(g);
    for(const {x,kind} of laundryMachines)drawLaundryMachine(g,x,kind);
    drawLaundryVendor(g);
    drawLaundryBench(g);
    drawLaundryProps(g);
    drawLaundryLostBasket(g);
    drawLaundryFoldTable(g);
  },
  overlay(g,layer,{raw,t,byId,fx,dn,clock}) {
    if(layer!=='back')return false;
    const {doorTime,play,cloudCover}=fx.environment,door=laundryDoorShape(doorTime);
    drawLaundryStreet(raw,t,dn,fx.rainI,play,cloudCover,fx.season.snowfall);
    drawLaundryGlass(raw,fx.environment,door);
    rect(g,6,83,55,2,PAL.washSteelDark);rect(g,7,83,53,1,PAL.washSteelLight);
    drawLaundrySill(g);
    drawLaundryDoor(g,door);
    for(const m of laundryMachines)drawLaundryDrum(g,m,byId[m.id],fx.environment.drumAngles[m.id],t);
    drawLaundryClockHands(g,clock);
    drawLaundryVendMotion(g,byId.coin,!play.jobs.drink);
    drawLaundryPlay(g,play);
    return true;
  },
  sources:[
    {id:'drum',name:'滚筒洗衣机',x:137,y:122,r:92,base:.6,bed:['washer'],accents:[],color:'#76a3ad',hit:{x:115,y:83,w:44,h:68},fade:1.6,tip:['点击让洗衣机停下','点击开始洗']},
    {id:'spin',name:'甩干',x:182,y:122,r:92,base:.6,bed:['spin'],accents:[],color:'#a7b5b6',hit:{x:160,y:83,w:44,h:68},fade:2.6,tip:['点击停止甩干','点击开始甩干']},
    {id:'dryer',name:'烘干机',x:227,y:122,r:92,base:.55,bed:['dryer'],accents:[],color:'#b47065',hit:{x:205,y:83,w:44,h:68},fade:2,tip:['点击关掉烘干机','点击打开烘干机']},
    {id:'rain',name:'雨打玻璃',x:40,y:86,ambient:true,base:.55,bed:['rain'],accents:[{type:'drop',every:1.2}],color:'#73a0c0',fade:.9,tip:['点击让雨停下','点击开始下雨']},
    {id:'light',name:'日光灯',x:160,y:10,ambient:true,base:.4,bed:['hum'],accents:[],color:'#f4f4f4',fade:.5,tip:['点击关灯','点击开灯']},
    {id:'bell',name:'门铃',x:84,y:100,r:100,base:.55,bed:[],accents:[{type:'bell',every:11}],color:'#ffcd75',fade:.2,tip:['点击让门铃安静','点击听门铃响']},
    {id:'coin',name:'自动售货机',x:277,y:122,r:92,base:.4,bed:['hum'],
      accents:[{type:'vend',every:17,recording:trainVendorDispense,recordingOffset:.57}],color:'#b47065',hit:{x:252,y:82,w:55,h:69},fade:.6,tip:['点击关掉售货机','点击打开售货机']},
  ],
  pets:scenePetSpawns([92,168],[264,168],[73,172],[226,167],
    [69,156],[112,172],[209,173],[287,164],[309,174]),
};
SCENES.push(LAUNDRY);
