'use strict';

const metBenchShift=6;
const metBenchSeats=sceneBenchSeats('metBench',[201+metBenchShift,224+metBenchShift],151,166);
const metStoolSeat={caster:'metStool',x:177,y:151,facing:-1,approach:{x:176,y:164},hit:[168,146,186,156]};
const metSkyStops=['metSkyHigh','metSky','metSkyHaze'];

function paintWeatherstation(g,R,_dry,only) {
  const casters={metHut:drawMetHut,metTower:g=>{drawMetTower(g);drawMetCups(g);},
    metSock:drawMetSock,metBoard:drawMetBoard,metBench:drawMetBench,metStool:drawMetStool};
  if(only&&only!=='mask'){casters[only]?.(g);return;}
  paintMetMountains(g);
  paintMetGround(g,R);
  const c=PAL;
  // Power and data conduit follows the ground behind the work area.
  const conduit=[[144,126],[150,131],[169,133],[191,135],[220,132],[242,132],[251,127]];
  for(let i=1;i<conduit.length;i++){
    const [a,b]=conduit[i-1],[x,y]=conduit[i];
    townPixelLine(g,a,b+1,x,y+1,c.metTurfDark);
    townPixelLine(g,a,b,x,y,c.metRoad);
  }
  for(const [x,y] of [[151,131],[189,135],[219,132],[242,132]])px(g,x,y-1,c.metMetal);
  drawMetHut(g);
  drawMetTower(g);
  drawMetBoard(g);
  drawMetStool(g);
  drawMetBench(g);
}

const WEATHERSTATION={
  id:'weatherstation',name:'高原气象站',seed:509,pageBg:'#89a7ad',defaultClock:10.6,daynight:true,groundY:128,
  subs:{wind:['山风掠过','风势平缓']},nightMax:.54,stream:false,walkBehind:true,
  skyGradient:{dry:metSkyStops,wet:metSkyStops,y1:106},
  horizon:x=>bambooProfile(metDistant,x),paintClouds:FARM.paintClouds,
  nightC:{metSkyHigh:'#253e64',metSky:'#33537b',metSkyHaze:'#627c95',metFar:'#485b75',metPeak:'#8a9db5',
    metGlacier:'#829db0',metSnowLight:'#a8bdcb',metRidgeFog:'#6d8298',metBlue:'#435675',
    metFoothill:'#465f73',metAlpineShade:'#364858',metTurfDark:'#394c53',metTurfGold:'#646a57',
    metPlaster:'#a59887',metRust:'#68454d',metWindow:'#344e69',metGlass:'#7e9eab',metPanel:'#294560',
    metLumen:'#95d8d6',metAmber:'#e3bb8b',metTimber:'#715a52'},
  walk:{x0:8,y0:137,x1:311,y1:176},
  obstacles:[{x:126,y:144,w:42,h:7},{x:170,y:152,w:13,h:5},{x:185+metBenchShift,y:152,w:54,h:9}],
  casters:[{id:'metHut',y:137},{id:'metTower',y:132},{id:'metSock',y:129},{id:'metBoard',y:154},
    {id:'metStool',y:161},{id:'metBench',y:165}],petOcclusion:{},
  pets:scenePetSpawns([92,156],[246,165],[177,173],[52,162],[24,150],[119,171],[273,154],[290,172],[70,171]),
  paint:paintWeatherstation,seats:[...metBenchSeats,metStoolSeat],
  actions:[
    scenePlayMoment('record-alpine-weather','记录风速',(x,y)=>sceneWorkshopCasterHit(WEATHERSTATION,'metBoard',x,y),
      g=>drawMetBoard(g)),
    ...sceneBenchActions(metBenchSeats,drawMetBench),
    ...sceneBenchActions([metStoolSeat],drawMetStool,'坐到观测凳上'),
  ],
  hitShapes:{
    wind:(x,y)=>metSockHit(x,y,time),
    air:(x,y)=>y>=38&&sceneWorkshopCasterHit(WEATHERSTATION,'metTower',x,y),
    station:(x,y)=>sceneWorkshopCasterHit(WEATHERSTATION,'metHut',x,y),
  },
  hoverShapes:{
    wind:(g,it,fx,t)=>drawMetSock(g,t,it.vis),
    cups:(g,it,fx)=>drawMetCups(g,fx.environment.spin),
    station:drawMetHut,air:drawMetTower,
  },
  sources:[
    {id:'wind',name:'高原穿堂风',x:199,y:56,base:.49,r:187,bed:['wind'],accents:[],color:'#dde2cf',petReact:false,fade:1.4},
    {id:'cups',name:'风速杯轻响',x:259,y:33,base:.25,r:149,bed:[],accents:[{type:'metFlag',every:8.1}],
      hit:{x:244,y:27,w:30,h:11},color:'#d39c81',petReact:false},
    {id:'station',name:'观测灯电流',x:93,y:112,base:.14,r:117,bed:['hum'],accents:[],color:'#dbbc89',ripple:false,petReact:false},
    {id:'air',name:'塔架风鸣',x:265,y:83,base:.2,r:113,bed:['air'],accents:[],color:'#a4c1c5',petReact:false},
  ],
  lights:[
    {x:91,y:129,r:56,rx:62,ry:30,item:'station',halo:true,haloA:.20,soft:true,dark:true},
    {x:117,y:69,r:23,item:'station',a:.64,soft:true,dark:true},
  ],
  environment:{
    create:()=>({spin:0,mark:0}),
    update(dt,fx,byId){
      fx.environment.spin=(fx.environment.spin+dt*byId.wind.vis*(.48+byId.cups.vis*2.1))%TAU;
    },
  },
  overlay(g,layer,{t,fx,byId,dn}){
    if(layer!=='back')return false;
    const c=PAL;
    drawMetSock(g,t,byId.wind.vis);
    drawMetCups(g,fx.environment.spin);
    drawMetBoardMarks(g,fx.environment.mark);
    drawMetReadout(g,t,byId.wind.vis,fx.moment?.def.id==='record-alpine-weather');
    if(byId.station.vis>.15&&dn?.lit>.12){
      for(const metWindow of metHutWindows)drawMetWindow(g,metWindow,true);
      rect(g,111,67,11,1,c.metLumen);
      px(g,102,113,c.metLumen);
      if(t%3.9<.35)px(g,275,31,c.metAmber);
      px(g,254,117,c.metLumen);
    }
    return true;
  },
};
SCENES.push(WEATHERSTATION);

