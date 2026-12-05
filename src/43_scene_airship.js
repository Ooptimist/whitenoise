'use strict';

const airshipSky = ['airSky','airSkyMid','airSkyRim'];
const airshipCasters = {
  cabin:drawAirshipCabin,cargo:drawAirshipCargo,fire:drawAirshipBoiler,
  scope:drawAirshipTelescope,chart:drawAirshipChartTable,
};
const airshipArtMask = new Map();
function airshipPartAt(id,x,y,paint) {
  if (!airshipArtMask.has(id)) {
    const {g}=makeCanvas(W,H);
    paint(g);
    airshipArtMask.set(id,g.getImageData(0,0,W,H).data);
  }
  return airshipArtMask.get(id)[(y*W+x)*4+3]>120;
}

const airshipShadowLayer=makeCanvas(W,H);
let airshipShadowReceivers;
function makeAirshipShadowReceivers() {
  const roof=makeCanvas(W,H), rail=makeCanvas(W,H), deck=makeCanvas(W,H), boiler=makeCanvas(W,H);
  airshipFacet(roof.g,airshipCabinRoof,'#fff');
  roof.g.globalCompositeOperation='destination-out';
  drawAirshipChimney(roof.g);

  drawAirshipRail(rail.g);
  rect(deck.g,0,149,W,H-149,'#fff');
  // Only exposed wood receives these projections.
  for (const {g} of [rail,deck]) {
    g.globalCompositeOperation='destination-out';
    for (const paint of Object.values(airshipCasters)) paint(g);
    drawAirshipSteamValve(g,0);
  }

  boiler.g.beginPath();
  boiler.g.rect(247,114,46,13);
  boiler.g.clip();
  drawAirshipBoiler(boiler.g);
  boiler.g.globalCompositeOperation='destination-out';
  drawAirshipSteamValve(boiler.g,0);
  return {roof:roof.c,rail:rail.c,deck:deck.c,boiler:boiler.c};
}

function drawAirshipSurfaceShadow(g,receiver,parts,dx,dy,color,opacity) {
  const layer=airshipShadowLayer;
  const s=layer.g;
  s.clearRect(0,0,W,H);
  s.save();
  for (const [foot,paint] of parts) {
    s.setTransform(1,0,-dx,-dy,foot*dx,foot*(1+dy));
    paint(s);
  }
  s.resetTransform();
  s.globalCompositeOperation='destination-in';
  s.drawImage(receiver,0,0);
  s.globalCompositeOperation='source-in';
  rect(s,0,0,W,H,color);
  s.restore();

  g.save();
  g.globalCompositeOperation='multiply';
  g.globalAlpha=opacity;
  g.drawImage(layer.c,0,0);
  g.restore();
}

function drawAirshipRopeShadows(g,top,t,wind) {
  // Ground the shadow rays at the rail posts. The screen-space tilt of the visible ropes is perspective.
  g.fillStyle='#fff';
  for (let y=top;y<126;y++) {
    const height=126-y;
    const sway=Math.sin(height*.025)*wind*(.42+.22*Math.sin(t*.57-height*.036));
    for (const [,post,end] of airshipRig) {
      if (y<end) g.fillRect(post-sway,y,2,1);
    }
  }
}

function drawAirshipDetailShadows(g,t,dn,wind,byId) {
  const light=dn.shadow;
  if (light.alpha<.02) return;
  const {roof,rail,deck,boiler}=airshipShadowReceivers??=makeAirshipShadowReceivers();
  const sun=lightVector(light), moon=light.src==='moon';
  const shade=SHADOW_C[moon?'moon':'day'].map((v,i)=>Math.round(lerp(v,SHADOW_C.dusk[i],dn.warm)));
  const color=`rgb(${shade.join(',')})`;
  const dx=sun.kx*.8, dy=Math.max(.12,sun.ky);
  const deckY=148;
  // Continue the projected rope paths through the foreground edge without the upper fittings.
  const shadowTop=Math.floor(deckY-(H+2-deckY)/dy);
  const ropes=g=>drawAirshipRopeShadows(g,shadowTop,t,wind);
  const bell=g=>drawAirshipBell(g,t,byId.bell);
  const valve=g=>drawAirshipSteamValve(g,t,byId.steam);
  const vane=g=>drawAirshipVane(g,t,wind,byId.vane);
  drawAirshipSurfaceShadow(g,roof,[[76,drawAirshipChimney],[77,vane]],dx,dy,color,light.alpha*.93);
  drawAirshipSurfaceShadow(g,rail,[[125,ropes],[123,bell]],dx,dy,color,light.alpha*.85);
  drawAirshipSurfaceShadow(g,boiler,[[117,valve]],dx,dy,color,light.alpha*.77);
  drawAirshipSurfaceShadow(g,deck,[[deckY,drawAirshipRail],[deckY,ropes],[deckY,bell],[149,valve]],dx,dy,color,light.alpha*.65);
}

function updateAirship(dt,fx,byId) {
  const e=fx.environment;
  e.wind=-fx.windI*.62;
  e.travel+=dt*(1.12+fx.windI*.36);
  e.drift+=dt*(.67+fx.windI*1.15);
  updateAirshipDeckCloud(e.deckCloud,dt,fx.windI);
  updateAirshipPlay(e.play,dt);
  e.smokeWait-=dt;
  if (byId.fire.vis>.15 && e.smokeWait<=0) {
    e.smokeWait=.17+rand(.08);
    fx.smoke.push({x:23+rand(-2,2),y:54,vy:rand(6,9),t:0,life:rand(1.5,2.6),p:rand(TAU),a:.74*byId.fire.vis,c:PAL.airSnowShade});
    fx.smoke.push({x:265+rand(-1,1),y:94,vy:rand(5,8),t:0,life:rand(1.2,1.9),p:rand(TAU),a:.5*byId.fire.vis,c:PAL.airCloudShade});
  }
  e.steamWait-=dt;
  const steam=byId.steam;
  if (steam.on && steam.bT>.6 && e.steamWait<=0) {
    e.steamWait=.065;
    const [x,y]=airshipSteamOutlet;
    fx.smoke.push({x:x+rand(-1,1),y:y-1,vy:rand(17,29),t:0,life:rand(.48,.87),p:rand(TAU),a:1,c:PAL.airCloudTop});
  }
}

const AIRSHIP = {
  id:'airship', name:'云海飞艇', seed:113, pageBg:'#789dc0',
  rain:false, wind:false, daynight:true, groundY:148, nightMax:.31, dynamicHover:true,
  skyGradient:{dry:airshipSky,wet:airshipSky,y0:0,y1:91},
  horizon:x=>airshipHorizonAt(x,fx.environment.travel),
  paintClouds(g,t,dn,cover) {
    drawAirshipBackdrop(g,t,dn,fx.environment,itemById.thunder.on?itemById.thunder.flashT:0);
    if(cover>.25)FARM.paintClouds(g,t*.8,dn,cover*.72);
    drawAirshipDistantRain(g,fx,t);
    drawAirshipBalloon(g,t,fx.windI,dn.table);
  },
  environment:{
    create() {
      return {
        travel:0,drift:0,wind:0,smokeWait:0,steamWait:0,play:createAirshipPlay(),
        deckCloud:{index:0,wait:4.8,distance:0},
      };
    },
    update:updateAirship,
    front:drawAirshipDeckCloud,
    posePet:poseAirshipPet, petPose:airshipPetPose,
  },
  nightC:{
    airSky:'#10203a', airSkyMid:'#1d2e4c', airSkyRim:'#394761',
    airRidgeFar:'#394b65', airRidge:'#344961', airRidgeShade:'#2c3a54',
    airSnowShade:'#59728b', airSnow:'#849eb2', airMist:'#4a5e7c',
    airCloudShade:'#3c4e69', airCloudMid:'#546987', airCloudLight:'#7085a1', airCloudTop:'#92a5bb',
    airIvory:'#9a9293', airCanvas:'#787986', airCanvasShade:'#5c606c',
    airRustLight:'#7f596b', airRust:'#6b4d64', airRustShade:'#5c4458',
    airCopperLight:'#b79073', airWoodLight:'#815e53', airWood:'#624b49',
    airGlass:'#fac47c', airGlassLight:'#ffe2a5', airLamp:'#fac47c',
  },
  subs:{wind:['乘风前行','风停了']},
  walk:{x0:8,y0:154,x1:314,y1:176},
  obstacles:[{x:248,y:116,w:45,h:35}],
  casters:[{id:'cabin',y:148},{id:'cargo',y:149},{id:'fire',y:150},{id:'chart',y:154},{id:'scope',y:159}],
  lights:[
    {x:268,y:135,r:54,rx:55,ry:37,flicker:true,soft:true,halo:true,haloA:.33,item:'fire'},
    {x:43,y:114,r:51,rx:52,ry:30,halo:true,haloA:.18,dark:true},
    {x:85,y:115,r:29,halo:true,haloA:.12,dark:true},
    {x:231,y:141,r:34,rx:37,ry:24,halo:true,haloA:.27,dark:true},
  ],
  hitShapes:{
    fire:(x,y)=>airshipPartAt('fire',x,y,drawAirshipBoiler),
    steam:(x,y)=>airshipPartAt('steam',x,y,g=>drawAirshipSteamValve(g,0)),
    wind:(x,y)=>y<=Math.round(airshipBalloonEdge(x,time,fx.windI)),
    bell:(x,y)=>x>=143 && x<=157 && y>=109 && y<=124,
    pigeons:(x,y)=>x>=112 && x<=194 && y>=122 && y<=125,
    thunder:(x,y)=>x>=101 && y>=87 && y<122,
    vane:(x,y)=>x>=60 && x<=84 && y>=61 && y<=77,
  },
  hoverShapes:{
    fire:drawAirshipBoiler,
    steam:(g,it,fx,t)=>drawAirshipSteamValve(g,t,it),
    bell:(g,it,fx,t)=>drawAirshipBell(g,t,it),
    wind:(g,it,fx,t)=>drawAirshipBalloonOutline(g,t,fx.windI),
    vane:(g,it,fx,t)=>drawAirshipVane(g,t,fx.windI,it),
  },
  actions:[
    {
      name:airshipStations.scope.name,
      hit:(x,y)=>airshipPartAt('scope',x,y,drawAirshipTelescope),
      tip:fx=>fx.environment.play.jobs.scope?'正在观景':'让宠物踩上踏板观景',
      activate:fx=>requestAirshipStation(fx.environment.play,'scope'),
      outline:drawAirshipTelescope,
    },
    {
      name:airshipStations.chart.name,
      hit:(x,y)=>airshipPartAt('chart',x,y,drawAirshipChartTable),
      tip:fx=>fx.environment.play.jobs.chart?'正在按住航图':'让宠物按住翘起的一角',
      activate:fx=>requestAirshipStation(fx.environment.play,'chart'),
      outline(g,fx) {
        drawAirshipChartTable(g);
        drawAirshipChart(g,time,fx.windI,airshipPaperPress(fx.environment.play.jobs.chart));
      },
    },
  ],
  paint(g,R,_dry,only) {
    if (airshipCasters[only]) { airshipCasters[only](g); return; }
    drawAirshipRail(g);
    drawAirshipDeck(g,R);
    drawAirshipCabin(g);
    drawAirshipCargo(g);
    drawAirshipChartTable(g);
    drawAirshipTelescope(g);
    drawAirshipBoiler(g);
    drawAirshipSteamValve(g,0);
  },
  overlay(g,layer,{t,byId,fx,raw,dn}) {
    const fire=byId.fire;
    if (layer==='back') {
      const {jobs}=fx.environment.play;
      drawAirshipDetailShadows(raw,t,dn,fx.windI,byId);
      drawAirshipRig(g,t,fx.windI);
      drawAirshipVane(g,t,fx.windI,byId.vane);
      drawAirshipBell(g,t,byId.bell);
      drawAirshipFlag(g,t,fx.windI);
      drawAirshipSteamValve(g,t,byId.steam);
      drawAirshipChart(g,t,fx.windI,airshipPaperPress(jobs.chart));
      if (fire.vis>.03) {
        g.save(); g.beginPath(); g.rect(...airshipFirebox); g.clip();
        rect(g,260,138,15,3,PAL.airRustShade);
        drawFlame(g,267,143,t,false,fire.vis);
        drawEmbers(g,267,142,fire.vis,t);
        rect(g,257,143,21,1,PAL.airHullDark);
        g.restore();
      }
      return true;
    }
    if (layer==='glow' && fire.vis>.03) {
      raw.save();
      raw.globalCompositeOperation='screen';
      const flicker=fire.vis*(.93+.06*Math.sin(t*8)+.04*Math.sin(t*15));
      const light=raw.createRadialGradient(268,137,0,268,137,26);
      light.addColorStop(0,`rgba(251,154,84,${.28*flicker})`);
      light.addColorStop(1,'rgba(251,154,84,0)');
      raw.fillStyle=light;
      raw.fillRect(242,111,52,52);
      raw.restore();
    }
  },
  sources:[
    {id:'fire',name:'锅炉火焰',x:268,y:136,r:84,base:.8,bed:['fire'],accents:[{type:'crackle',every:.12}],color:'#ef7d57',fade:.5,ripple:false,tip:['点击让锅炉熄火','点击点燃锅炉']},
    {id:'steam',name:'蒸汽泄压',x:293,y:101,r:96,base:.5,bed:[],accents:[{type:'hiss',every:9}],color:'#c9d3d9',fade:.3,ripple:false,tip:['点击把阀门关上','点击打开泄压阀']},
    {id:'wind',name:'风吹飞艇',x:183,y:22,ambient:true,base:.45,bed:['wind'],accents:[],color:'#94b0c2',fade:.9,tip:['点击让风停下','点击起风']},
    {id:'bell',name:'船钟',x:149,y:118,r:90,base:.55,bed:[],accents:[{type:'shipbell',every:8}],color:'#ffcd75',fade:.2,ripple:false,tip:['点击让船钟安静','点击敲响船钟']},
    {id:'pigeons',name:'信鸽',x:152,y:122,r:80,base:.6,bed:[],accents:[{type:'coo',every:5}],color:'#c9d3d9',
      npc:{kind:'pigeon',n:2,area:{x:114,y:122,w:78,h:0},perch:true},fade:.3,ripple:false,tip:['点击让它们入睡','点击叫醒它们']},
    {id:'thunder',name:'云层里的闷雷',x:200,y:108,ambient:true,base:.6,bed:[],accents:[{type:'thunder',every:15}],color:'#94b0c2',fade:1.2,tip:['点击让雷声远去','点击听云层里的雷']},
    {id:'vane',name:'风向标',x:72,y:70,r:170,base:.5,bed:[],accents:[{type:'squeak',every:3.3}],color:'#b13e53',fade:.2,ripple:false,tip:['点击给风向标上点油','点击听风向标吱呀']},
  ],
  pets:scenePetSpawns([150,168],[216,166],[124,163],[280,169],[106,173],[174,158],[247,174],[306,170],[202,171]),
};
SCENES.push(AIRSHIP);
