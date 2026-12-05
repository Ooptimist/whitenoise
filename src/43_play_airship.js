'use strict';

const airshipStations = {
  scope: {name:'铜制望远镜', point:{x:207,y:163}, facing:1, duration:5.5},
  chart: {name:'航图与罗盘', point:{x:126,y:154}, facing:-1, duration:2.7},
};
const airshipScopeStep = {x:206,y:154};
const airshipFlybyDuration = 22;

function createAirshipPlay() {
  return {
    jobs:{scope:null,chart:null},
    flyby:{age:-1,wait:9,heading:-1},
  };
}

function requestAirshipStation(play,key) {
  const station=airshipStations[key], pet=activePet();
  if (!pet || dragPet===pet || play.jobs[key] || !petNavigation.route(pet,station.point).length) return;
  for (const other of Object.keys(play.jobs)) {
    if (play.jobs[other]?.pet===pet) play.jobs[other]=null;
  }
  standPet(pet);
  pet.react=0;
  pet.target=station.point;
  pet.routeTarget=null;
  play.jobs[key]={pet,age:-1};
}

function updateAirshipPlay(play,dt) {
  const pass=play.flyby;
  if (pass.age<0) {
    pass.wait-=dt;
    if (pass.wait<=0) pass.age=0;
  } else if ((pass.age+=dt)>=airshipFlybyDuration) {
    pass.age=-1;
    pass.wait=rand(64,104);
    pass.heading*=-1;
  }

  for (const [key,station] of Object.entries(airshipStations)) {
    const job=play.jobs[key];
    if (!job) continue;
    const {pet}=job;
    if (!pet.on || (pet===dragPet && moved) || (pet.target && pet.target!==station.point)) {
      play.jobs[key]=null;
      continue;
    }
    if (job.age<0) {
      if (pet.target) continue;
      if (Math.hypot(pet.x-station.point.x,pet.y-station.point.y)>1) {
        play.jobs[key]=null;
        continue;
      }
      job.age=0;
    }
    pet.facing=station.facing;
    pet.react=0;
    if (key==='chart' && job.age<.42 && job.age+dt>=.42 && AE.ctx) {
      playScenePropSound({...cabinPropRecordings.page,gain:.45},'page',AE.bus);
    }
    job.age+=dt;
    if (job.age>=station.duration) {
      play.jobs[key]=null;
      pet.timer=1.3;
    }
  }
}

function poseAirshipPet(pet,fx,dt) {
  for (const job of Object.values(fx.environment.play.jobs)) {
    if (job?.pet!==pet || job.age<0 || pet.target) continue;
    pet.state='idle';
    pet.anim+=dt*.6;
    return true;
  }
  return false;
}

function airshipPetPose(pet,fx) {
  const job=fx.environment.play.jobs.scope;
  if (job?.pet!==pet || job.age<0 || (pet===dragPet && moved)) return null;
  const inMotion=job.age<.62 ? clamp(job.age/.62,0,1)
    : job.age>4.85 ? clamp((airshipStations.scope.duration-job.age)/.65,0,1) : 1;
  const step=smooth01(inMotion);
  return {x:lerp(pet.x,airshipScopeStep.x,step),y:lerp(pet.y,airshipScopeStep.y,step)-Math.sin(inMotion*Math.PI)*3,shadow:false};
}

function airshipPaperPress(job) {
  if (!job || job.age<0) return 0;
  return smooth01((job.age-.08)/.42)*smooth01((airshipStations.chart.duration-job.age)/.42);
}

function drawAirshipTelescope(g) {
  const p=PAL;
  // Low step with two treads and a braced brass tripod.
  flat(g,206,158,8,1,p.airWoodDark);
  airshipFacet(g,[[198,155],[201,152],[212,152],[215,154],[215,159],[198,159]],p.airWoodDark);
  airshipFacet(g,[[199,155],[201,153],[212,153],[214,155]],p.airWoodLight);
  rect(g,199,155,15,1,p.airCopperLight);
  rect(g,198,157,17,1,p.airCopper);
  px(g,200,158,p.airCopperDark); px(g,212,158,p.airCopperDark);
  townPixelLine(g,219,140,213,150,p.airHullDark);
  townPixelLine(g,219,140,225,150,p.airHullDark);
  townPixelLine(g,219,141,218,153,p.airHullDark);
  townPixelLine(g,220,142,224,148,p.airCopper);
  townPixelLine(g,218,142,214,148,p.airCopperLight);
  rect(g,212,150,3,1,p.airCopperDark); rect(g,224,150,3,1,p.airCopperDark);
  rect(g,216,152,4,1,p.airCopperDark);
  pixCircle(g,219,140,2,p.airCopperDark); px(g,219,139,p.airCopperLight);
  // The barrel steps out toward the objective, with a blue glass face.
  airshipFacet(g,[[209,144],[215,140],[222,132],[225,131],[228,134],[225,138],[217,143],[211,147]],p.airHullDark);
  airshipFacet(g,[[212,144],[217,140],[222,133],[225,132],[227,134],[224,137],[217,142],[213,145]],p.airCopper);
  airshipFacet(g,[[211,143],[215,140],[222,132],[225,131],[225,133],[222,135],[215,142]],p.seasonAirBrassTop);
  townPixelLine(g,219,136,222,140,p.airCopperDark);
  townPixelLine(g,220,135,223,138,p.seasonAirBrassEdge);
  townPixelLine(g,224,132,227,135,p.airGlass);
  px(g,225,133,p.airGlassLight);
  rect(g,208,145,3,3,p.airCopperDark);
  px(g,209,145,p.airCopperLight);
}

function drawAirshipChartTable(g) {
  const p=PAL;
  flat(g,122,153,15,2,p.airWoodDark);
  rect(g,111,143,3,10,p.airWoodDark); rect(g,112,145,1,7,p.airWoodLight);
  rect(g,130,143,3,11,p.airWoodDark); rect(g,131,145,1,8,p.airWood);
  rect(g,114,149,17,2,p.airWoodDark); rect(g,114,148,17,1,p.airCopperDark);
  airshipFacet(g,[[107,140],[112,135],[133,135],[138,139],[134,146],[107,146]],p.airWoodDark);
  airshipFacet(g,[[108,140],[113,136],[132,136],[136,140],[133,143],[108,143]],p.seasonAirTableTop);
  rect(g,107,143,27,1,p.seasonAirTableEdge);
  rect(g,108,144,25,1,p.airWood);
}

function drawAirshipChart(g,t,wind,press=0) {
  const p=PAL;
  airshipFacet(g,[[112,140],[116,136],[127,136],[125,141],[124,143],[111,143]],p.airCopperDark);
  airshipFacet(g,[[112,141],[116,136],[127,136],[124,142],[112,142]],p.airIvory);
  townPixelLine(g,114,140,118,138,p.airGlass); townPixelLine(g,118,138,122,139,p.airGlass);
  px(g,123,138,p.airRust); px(g,121,141,p.airCopperDark);
  const lift=Math.round(wind*(1-press)*(1.8+1.55*Math.sin(t*3.9)));
  if (lift) {
    rect(g,122,141,3,1,p.airCanvasShade);
    airshipFacet(g,[[122,142],[123,140-lift],[126,139-lift],[125,141]],p.airIvory);
    px(g,125,139-lift,p.f);
  }
  pixCircle(g,132,139,3,p.airWoodDark);
  pixCircle(g,132,138,3,p.seasonAirBrassEdge);
  pixCircle(g,132,138,2,p.airTealDark);
  rect(g,131,135,3,1,p.seasonAirBrassTop);
  px(g,131,139,p.airGlassLight); px(g,133,137,p.airRustLight);
  px(g,132,138,p.airIvory);
}

function drawDistantAirship(g,dn,pass) {
  if (!pass || pass.age<0) return;
  const u=pass.age/airshipFlybyDuration;
  const x=Math.round(lerp(166-pass.heading*151,166+pass.heading*151,u));
  const y=Math.round(96-17*Math.sin(u*Math.PI)+2*Math.sin(u*TAU)*pass.heading);
  const fade=1-smooth01((u-.70)/.26);
  const hull=smooth01((u-.12)/.24)*fade;
  const lamps=smooth01((u-.018)/.16)*fade*dn.lit;
  if (hull<.01 && lamps<.01) return;
  const night=dn.dark>.62;
  g.save();
  g.translate(x,y);
  g.scale(pass.heading,1);
  g.globalAlpha=hull*(night ? .48 : .84);
  airshipFacet(g,[[-15,-4],[-11,-8],[-3,-10],[6,-9],[13,-6],[15,-3],[12,0],[3,2],[-8,1],[-14,-1]],night?'#596981':'#7f8396');
  airshipFacet(g,[[-12,-5],[-6,-9],[3,-9],[10,-7],[13,-5],[5,-4],[-6,-4]],night?'#76859b':'#b0adab');
  airshipFacet(g,[[-13,-4],[-18,-8],[-18,-2],[-14,0]],night?'#5a6984':'#8a8d9e');
  townPixelLine(g,-10,-3,10,-3,night?'#778498':'#a27f85');
  townPixelLine(g,-7,0,-4,6,night?'#6d7890':'#858697');
  townPixelLine(g,7,0,6,6,night?'#6d7890':'#858697');
  airshipFacet(g,[[-7,5],[9,5],[7,8],[-4,9]],night?'#53617a':'#797988');
  g.globalAlpha=lamps;
  if (lamps>.01) for (const [lx,color] of [[-7,'#f7a091'],[8,'#a5e3dc']]) {
    g.shadowColor=color;
    g.shadowBlur=4;
    rect(g,lx,6,2,1,color);
  }
  g.restore();
}
