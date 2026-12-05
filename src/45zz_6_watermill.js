'use strict';

const millBenchOffset=-13;
const millSeats=sceneBenchSeats('millBench',[68+millBenchOffset,92+millBenchOffset],153,167);
const millWheelCenter=[160,110],millFeedBasket=[236,147],millBoatRest=[29,152];
const millSkyStops=['millSkyHigh','millSky','millSkyHaze'];
const millBridgeFar=128,millBridgeNear=151,millPorchY=132,millShoreApproach=152;
const millCrossingBlocks=[];

function millBridgeLimits(y) {
  const top=millPorchY+Math.max(0,Math.min(3,Math.floor((y-millPorchY)/5)))*5;
  return [Math.ceil(millBridgeLeft(top+5))+5,Math.floor(millBridgeRight(top))-4];
}

for(let top=millPorchY;top<millShoreApproach;top+=5){
  const [left,right]=millBridgeLimits(top);
  millCrossingBlocks.push({x:0,y:top+1,w:left-1,h:3},{x:right+1,y:top+1,w:W-right-1,h:3});
}

function projectMillPetDrag(point) {
  if(walkable(point.x,point.y))return point;
  const y=clamp(point.y,millPorchY,millShoreApproach-1);
  const [left,right]=millBridgeLimits(y);
  const cross={x:clamp(point.x,left+1,right-1),y},dry=settle(point.x,point.y);
  const distance=p=>(p.x-point.x)**2+(p.y-point.y)**2;
  return walkable(cross.x,cross.y)&&distance(cross)<distance(dry)?cross:dry;
}

function paintWatermill(g,R,_dry,only) {
  const casters={millHouse:drawMillHouse,millWheel:drawMillWheel,millGate:drawMillGate,millBridge:drawMillFootbridge,
    millBench:drawMillBench,millSacks:drawMillSacks,millFeed:drawMillFeedBasket,
    millRoadLampA:g=>drawMillRoadLamp(g,millRoadLamps[0]),millRoadLampB:g=>drawMillRoadLamp(g,millRoadLamps[1])};
  if(only&&only!=='mask'){casters[only]?.(g);return;}
  paintMillValley(g,R);
  paintMillRiver(g);
  paintMillNearBank(g,R);
  drawMillQuay(g);
  drawMillHouse(g);
  drawMillBench(g);
  drawMillSacks(g);
  drawMillFeedBasket(g);
  drawMillGateFrame(g);
  for(const lamp of millRoadLamps)drawMillRoadLamp(g,lamp);
  if(only==='mask'){
    drawMillWheel(g);drawMillFootbridge(g);drawMillGateMechanism(g);drawMillBoat(g);
  }
}

const WATERMILL={
  id:'watermill',name:'河谷水磨坊',seed:525,pageBg:'#7b9480',defaultClock:15.2,daynight:true,groundY:136,
  subs:{wheel:['水轮转动','水轮停歇']},nightMax:.53,stream:false,walkBehind:true,
  skyGradient:{dry:millSkyStops,wet:millSkyStops,y1:111},
  horizon:x=>Math.min(bambooProfile(millHorizon,x),bambooProfile(millFarRidge,x)),paintClouds:FARM.paintClouds,
  nightC:{millSkyHigh:'#273955',millSky:'#374d67',millSkyHaze:'#688490',millFar:'#4f6879',millHill:'#3a565c',
    millRidgeMist:'#728d96',millRidgeFace:'#4d686f',millRidgeShade:'#465d76',millPineDark:'#274649',
    millFoliage:'#486c57',millFoliageLit:'#678066',millRiver:'#2e5968',millWaterLit:'#427f84',
    millDeep:'#254b63',millFoam:'#82aeb3',millWindow:'#f1bf77',millBrickLit:'#986c62',
    millSack:'#a89670',millCanvas:'#c5bca8'},
  walk:{x0:8,y0:millPorchY,x1:313,y1:176},
  obstacles:[...millCrossingBlocks,{x:53+millBenchOffset,y:153,w:57,h:8},{x:269,y:149,w:38,h:5}],
  projectPetDrag:projectMillPetDrag,
  casters:[{id:'millHouse',y:130},{id:'millWheel',y:130},{id:'millBridge',y:153,petOcclusion:false},{id:'millGate',y:145},
    {id:'millBench',y:163},{id:'millSacks',y:156},{id:'millFeed',y:149},{id:'millRoadLampA',y:151},{id:'millRoadLampB',y:148}],
  petOcclusion:{},
  pets:scenePetSpawns([129,160],[250,165],[43,165],[306,166],[21,158],[86,171],[178,167],[265,163],[148,173]),
  paint:paintWatermill,seats:millSeats,
  actions:[
    scenePlayMoment('open-mill-sluice','拉起水闸',(x,y)=>sceneWorkshopCasterHit(WATERMILL,'millGate',x,y),
      (g,fx)=>drawMillGate(g,fx.environment.gate)),
    scenePlayMoment('mill-feed-fish','给河鱼撒谷粒',(x,y)=>sceneWorkshopCasterHit(WATERMILL,'millFeed',x,y),
      g=>drawMillFeedBasket(g)),
    scenePlayMoment('mill-launch-boat','试放小木船',(x,y,fx)=>{
      const [a,b]=millBoatPose(fx.moment);
      return x>=a-6&&x<=a+6&&y>=b-7&&y<=b+2;
    },(g,fx)=>drawMillBoat(g,fx.moment)),
    {name:'河岸路灯',hit:(x,y)=>millRoadLampAt(x,y)!==-1,
      tip:fx=>fx.environment.roadLightsOn?'点击关灯':'点击开灯',
      activate:fx=>{fx.environment.roadLightsOn=!fx.environment.roadLightsOn;},
      outline:g=>{const i=millRoadLampAt(state.px,state.py);if(i>=0)drawMillRoadLamp(g,millRoadLamps[i]);}},
    ...sceneBenchActions(millSeats,drawMillBench),
  ],
  hitShapes:{
    river:millRiverHit,
    wheel:(x,y)=>Math.hypot(x-millWheelCenter[0]-2,y-millWheelCenter[1])<22,
    stone:(x,y)=>sceneWorkshopCasterHit(WATERMILL,'millHouse',x,y)&&!sceneWorkshopCasterHit(WATERMILL,'millBridge',x,y),
    grain:(x,y)=>sceneWorkshopCasterHit(WATERMILL,'millSacks',x,y),
  },
  hoverShapes:{river:drawMillRiverOutline,wheel:(g,it,fx)=>drawMillWheel(g,fx.environment.spin),
    stone:drawMillHouse,grain:drawMillSacks},
  sources:[
    {id:'wheel',name:'木水轮转动',x:160,y:110,base:.41,r:141,bed:['wheel'],accents:[{type:'millCog',every:7.8,recording:watermillCogRecording}],
      color:'#bd9675',petReact:false},
    {id:'stone',name:'石磨低响',x:96,y:105,base:.25,r:126,bed:['motor'],accents:[],color:'#adab9c',petReact:false},
    {id:'grain',name:'谷袋窸窣',x:286,y:147,base:.2,r:100,bed:[],accents:[{type:'page',every:7.6}],color:'#dbbf91'},
    {id:'river',name:'河谷流水',x:225,y:115,base:.57,ambient:true,bed:['caveFlow'],accents:[],color:'#91bdbe',fade:1.2},
  ],
  lights:[
    {x:63,y:106,r:30,rx:38,ry:38,item:'stone',halo:true,haloA:.14,soft:true,dark:true},
    {x:122,y:106,r:34,rx:43,ry:37,item:'stone',halo:true,haloA:.15,soft:true,dark:true},
    ...[[16,132],[252,128]].map(([x,y])=>({x,y,r:41,rx:40,ry:33,halo:true,haloA:.25,
      dark:true,soft:true,strength:fx=>fx.environment.roadLight})),
  ],
  environment:{
    create:()=>({flow:0,spin:0,gate:0,feedAt:-100,roadLightsOn:true,roadLight:1,cookSmoke:[],cookSmokeWait:0}),
    update(dt,fx,byId,pets,t,clock){
      const e=fx.environment,gate=sceneWorkshopPull(fx,'open-mill-sluice',.24,.45,.76,.94);
      e.gate=lerp(e.gate,gate,1-Math.exp(-dt*6));
      e.flow+=dt*byId.river.vis*(1+e.gate*.65);
      e.spin=(e.spin+dt*byId.wheel.vis*(.52+e.gate*.49))%TAU;
      e.roadLight=lerp(e.roadLight,Number(e.roadLightsOn),1-Math.exp(-dt*5));
      updateMillCookSmoke(e,dt,t,clock);
    },
    ground(g,fx,byId,t,dn){drawMillSeasonalWoodland(g,dn);},
    front(g,fx,byId,t,dn){drawMillCookSmoke(g,fx.environment.cookSmoke,dn);},
    petForeground(fx,pet,box){return millBridgeForeground(pet,box);},
  },
  overlay(g,layer,{t,fx,byId,dn}){
    if(layer!=='back')return false;
    const e=fx.environment;
    paintMillRiverMotion(g,t,fx,byId);
    drawMillWheel(g,e.spin);
    drawMillFootbridge(g);
    drawMillBridgeSnow(g,dn?.snowCover??0);
    drawMillGateMechanism(g,e.gate);
    const job=fx.moment;
    if(job?.playing&&job.def.id==='mill-launch-boat'){
      const u=job.age/job.def.duration,[x,y]=millBoatPose(job);
      if(u>.31&&u<.84)drawMillRipple(g,x-2,y+1,(u*5)%1,PAL.millEddy);
    }
    drawMillBoat(g,job);
    if(byId.stone.vis>.15&&dn?.lit>.1)for(const frame of millWindows)drawMillWindow(g,frame,true);
    if(e.roadLight*(dn?.lit??0)>.12)for(const lamp of millRoadLamps)drawMillRoadLampFlame(g,lamp,t);
    return true;
  },
};
SCENES.push(WATERMILL);

