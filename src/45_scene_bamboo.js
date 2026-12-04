'use strict';

const bambooBuildings={
  pavilion:drawBambooPavilion,
  hall:drawBambooTemple,
  stairLeft:g=>drawBambooStairCheek(g,false),
  stairRight:g=>drawBambooStairCheek(g,true),
  lantern:drawBambooStoneLantern,
  censer:drawBambooCenser,
  muyu:drawBambooMuyu,
  scripture:drawBambooScriptureDesk,
  stele:drawBambooStele,
};
const bambooEdgePainters=Object.fromEntries(bambooFrontStalks.map(stalk=>
  [stalk.id,(g,sway)=>bambooCulm(g,stalk,bambooNearTones,sway)]));
const bambooNightTones=Object.keys(PAL).filter(key=>key.startsWith('bamboo'));

const BAMBOO={
  id:'bamboo',name:'竹林寺院',seed:139,pageBg:'#648970',
  wind:false,rain:false,stream:false,daynight:true,groundY:bambooGroundY,dynamicHover:true,
  skyGradient:{...FARM.skyGradient,y1:101},
  horizon:x=>bambooProfile(bambooRidges[0],x),
  paintClouds(g,t,dn){FARM.paintClouds(g,t,dn,0);},
  nightC:Object.assign(dimAll(bambooNightTones,.54),{
    lt:'#ffd98a',bm1:'#46604c',bambooHaze:'#425f66',bambooRidge:'#385860',bambooFar:'#304e56',
    bambooWater:'#254754',bambooWaterDeep:'#1b3747',bambooWaterRim:'#2e5360',bambooWaterLight:'#527779',
    bambooRoof:'#222d40',bambooRoofEdge:'#19243a',bambooRoofLight:'#3e4e60',
  }),
  environment:{
    create:createBambooEffects,update:updateBambooEffects,ground:drawBambooRearShadows,
    posePet:poseBambooSweepPet,drawPetAccessory:drawBambooSweepAccessory,
    glow:(g,fx,items,t,dn)=>drawBambooGlow(g,fx,t,dn),
  },
  seats:[bambooMat],actions:bambooPlayActions,
  npcSprites:{bambooJadeBird:bambooBirdSprite,bambooRustBird:bambooBirdSprite},
  walkBehind:true,
  walk:{x0:8,y0:123,x1:312,y1:176},
  obstacles:[
    {x:0,y:115,w:109,h:16},
    {x:bambooHallAxis-61,y:114,w:122,h:8},
    {x:bambooHallAxis-63,y:124,w:31,h:16},
    {x:bambooHallAxis+32,y:124,w:31,h:16},
    {x:bambooHallAxis-49,y:139,w:15,h:12},
    {x:bambooHallAxis+34,y:139,w:15,h:12},
    ...bambooPondObstacles,
    {x:bambooCenser.x-8,y:bambooCenser.y-5,w:16,h:4},
    {x:bambooLantern.x-6,y:bambooLantern.y-3,w:12,h:2},
    {x:bambooMuyu.x-10,y:bambooMuyu.y-6,w:20,h:5},
    {x:bambooBrush.x-7,y:bambooBrush.y-4,w:17,h:5},
    {x:bambooStele.x-9,y:bambooStele.y-4,w:18,h:3},
    ...bambooFrontStalks.map(({x,w,base})=>({x:x-1,y:base-1,w:w+1,h:1})),
  ],
  casters:[
    {id:'hall',y:125},{id:'pavilion',y:133},
    {id:'stairLeft',y:151},{id:'stairRight',y:151},
    {id:'lantern',y:bambooLantern.y},{id:'censer',y:bambooCenser.y},{id:'muyu',y:bambooMuyu.y},
    {id:'scripture',y:bambooScripture.y},{id:'stele',y:bambooStele.y},
    ...bambooFrontStalks.map(({id,base})=>({id,y:base})),
  ],
  petOcclusion:bambooEdgePainters,
  moonShadow:bambooMoonShadow,
  lights:[
    {x:bambooLantern.x,y:bambooLantern.y-22,r:43,rx:40,ry:32,a:.94,halo:true,haloA:.24,dark:true,soft:true,
      strength:fx=>fx.environment.lampGlow},
    ...bambooTempleLanterns.map(x=>({x,y:bambooHallLanternTop+7,r:32,rx:32,ry:37,halo:true,haloA:.22,dark:true,soft:true})),
    {x:bambooHallAxis,y:102,r:42,rx:44,ry:31,halo:true,haloA:.13,dark:true,soft:true},
  ],
  subs:{wind:['竹叶沙沙','风静了']},
  hitShapes:{
    bell(x,y,item) {
      const pose=bambooBellPose(item);
      return y>=89&&y<119&&Math.abs(x-pose.x)<=bambooBellHalfWidth(y)||
        y>=108&&y<=114&&x>=81-pose.striker&&x<=110-pose.striker;
    },
    stream:bambooPondHit,
    birds:()=>false,
    chant(x,y){return !!BAMBOO.casters[0].own?.[y*W+x];},
    wind(x,y){return bambooWindLayer(fx.petSway??0).pixels[(y*W+x)*4+3]>=128;},
  },
  hoverShapes:{
    bell(g,item){drawBambooBell(g,bambooBellPose(item));},
    stream:drawBambooPondMask,
    incense:g=>drawBambooCenser(g),
    muyu:g=>drawBambooMuyu(g),
    chime(g,item,fx,t){drawBambooCopperBell(g,t,fx.windI*item.vis,fx.environment.chimeRing);},
    book:g=>drawBambooScriptureDesk(g),
    chant:drawBambooTemple,
    wind(g,item,fx){g.drawImage(bambooWindLayer(fx.petSway??0).c,0,0);},
  },
  paint(g,R,dry,only) {
    if(only&&only!=='mask') {
      if(bambooBuildings[only])bambooBuildings[only](g);
      else bambooEdgePainters[only]?.(g,0);
      return;
    }
    drawBambooBackdrop(g);
    drawBambooGround(g);
    drawBambooPondBed(g);
    drawBambooTempleBase(g);
    drawBambooSideSteps(g);
    drawBambooTemple(g);
    drawBambooStairCheek(g,false);
    drawBambooStairCheek(g,true);
    drawBambooPavilion(g);
    bambooBuildings.lantern(g);
    drawBambooCenser(g,true);
    drawBambooMuyu(g,true);
    drawBambooScriptureDesk(g,true);
    drawBambooMat(g);
    drawBambooStele(g,true);
    if(only==='mask')g.drawImage(bambooWindLayer(0).c,0,0);
  },
  overlay(g,layer,{t,byId,fx,dn}) {
    if(layer!=='back')return false;
    drawBambooRoofSnow(g,dn.season.winter);
    drawBambooWater(g,t,fx,byId.stream.vis);
    const bell=bambooBellPose(byId.bell);
    drawBambooBell(g,bell);
    drawBambooStriker(g,bell);
    drawBambooMallet(g,byId.muyu);
    const e=fx.environment;
    drawBambooCopperBell(g,t,fx.windI*byId.chime.vis,e.chimeRing);
    if(byId.book.pageT>0)drawBambooBook(g,1-clamp(byId.book.pageT/.7,0,1));
    drawBambooSweeping(g,e);
    if(e.lampGlow*(.35+.65*dn.lit)>.44)drawBambooStoneLantern(g,true);
    if(byId.incense.vis>.1)for(const [i,dx] of [-3,1,4].entries()){
      px(g,bambooCenser.x+dx,bambooCenser.y-22-(i===1?2:0)+(i===2?1:0),i===1?PAL.y:PAL.e);
    }
    if(dn.lit>.2) {
      bambooTempleLanterns.forEach(x=>drawBambooPaperLantern(g,x,bambooHallLanternTop,true));
      drawBambooHallDoors(g,true);
    }
    drawBambooLeaves(g,fx,dn);
    g.drawImage(bambooWindLayer(fx.petSway??0).c,0,0);
    return true;
  },
  sources:[
    {id:'bell',name:'大钟',x:bambooBellX,y:107,r:120,base:.65,bed:[],accents:[{type:'temple',every:38}],color:'#bc9d65',
      fade:.2,tip:['点击让钟声停下','点击敲钟']},
    {id:'muyu',name:'木鱼',x:bambooMuyu.x,y:bambooMuyu.y-12,r:90,base:.55,bed:[],accents:[],knock:1.1,knockAcc:'muyu',
      color:'#c98b5e',hit:{x:bambooMuyu.x-11,y:bambooMuyu.y-24,w:30,h:25},tip:['点击让木鱼停下','点击敲木鱼']},
    {id:'stream',name:'溪水',x:48,y:150,r:90,base:.55,bed:['stream'],accents:[],color:'#75b9b1',
      fade:.7,tip:['点击让溪水停住','点击让溪水流起来']},
    {id:'birds',name:'鸟鸣',x:bambooBellX,y:55,r:130,base:.6,bed:[],accents:[{type:'bird',every:3.6}],
      color:'#8db9ad',npc:{kind:'bird',at:bambooBirdHomes},tip:['点击让它们入睡','点击叫醒它们']},
    {id:'incense',name:'香炉',x:bambooCenser.x,y:bambooCenser.y-14,r:80,base:.3,bed:[],accents:[{type:'crackle',every:1.4}],
      color:'#e597a8',hit:{x:bambooCenser.x-10,y:bambooCenser.y-23,w:20,h:24},
      steam:[bambooCenser.x+1,bambooCenser.y-23],fade:.3,tip:['点击把香熄了','点击上一炷香']},
    {id:'chime',name:'檐角铜铃',x:bambooCopper.x,y:bambooCopper.y+9,r:76,base:.42,bed:[],accents:[],
      color:'#bc9d65',hit:{x:bambooCopper.x-8,y:bambooCopper.y+3,w:17,h:15},fade:.55,ripple:false,
      tip:['点击让铜铃安静','点击开启铜铃']},
    {id:'book',name:'经卷翻页',x:bambooScripture.x,y:bambooScripture.y-10,r:52,base:.35,bed:[],
      accents:[{type:'page',every:12}],defaultOn:false,color:'#d2ba8b',
      hit:{x:bambooScripture.x-11,y:bambooScripture.y-19,w:23,h:18},fade:.24,ripple:false,
      tip:['点击让经卷安静','点击听翻页声']},
    {id:'chant',name:'远处诵经',x:bambooHallAxis,y:108,ambient:true,base:.55,bed:[],accents:[{type:'chant',every:12}],
      color:'#b96d52',fade:.8,tip:['点击让诵经声停下','点击听诵经']},
    {id:'wind',name:'风吹竹叶',x:161,y:59,ambient:true,base:.45,bed:['wind'],accents:[],color:'#8da77d',
      fade:.9,tip:['点击让风停下','点击起风']},
  ],
  pets:scenePetSpawns([123,165],[169,172],[97,170],[247,144],[132,150],[160,155],[213,169],[274,164],[305,174]),
};
SCENES.push(BAMBOO);
