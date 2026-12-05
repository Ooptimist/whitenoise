'use strict';

const windowWeatherPath=new Path2D();
for(const pane of hallWindowPaths)windowWeatherPath.addPath(pane);
const cabinWeatherPath=new Path2D();
for(const [l,t,r,b] of cabinGlassPanes)cabinWeatherPath.rect(l,t,r-l,b-t);

// Receivers are screen-space surfaces [left, right, top, bottom].
// A water hit test keeps circular ripples off the surrounding shore and props.
const weatherProfiles={
  farm:{extra:['yardWind','thunder','runoff'],ground:'earth'},
  town:{extra:['streetWind','runoff','thunder'],ground:'stone'},
  camp:{extra:['forestBirds','runoff','tentCloth','campTea','thunder'],ground:'earth',runoff:'帐篷边滴水'},
  garden:{extra:['thunder'],ground:'gravel'},
  study:{extra:['roomAir'],ground:'wood'},
  train:{extra:[],ground:'metal'},
  laundry:{extra:['roomAir','distantPeople'],ground:'stone'},
  greenhouse:{extra:[],ground:'stone'},
  printshop:{extra:['wood','distantPeople'],ground:'wood'},
  sea:{rain:'海边阵雨',slant:.30,wet:[22,279,153,178],water:[0,W,81,110],waterAt:(x,y)=>y<shoreEdgeY(x)-2,
    extra:['thunder','runoff'],eaves:[[seaParasol.x-19,seaParasol.y-14,38]],runoff:'伞沿滴水',ground:'gravel',snowScale:.62},
  cabin:{rain:'雨打木屋窗户',panes:cabinWeatherPath,extra:['runoff'],runoff:'窗檐滴水',ground:'wood'},
  pond:{rain:'荷塘细雨',slant:.15,wet:[12,305,157,176],water:[4,316,99,139],waterAt:(x,y)=>weatherHit.g.isPointInPath(pondWaterClip,x,y),
    extra:['runoff','pondWater','pondFlame'],eaves:[[pondFarmhouse.x-14,pondFarmhouse.base-13,35]],runoff:'田舍檐滴',ground:'wood'},
  bamboo:{rain:'竹林雨声',slant:.18,wet:[103,309,141,175],water:[2,85,143,172],waterAt:(x,y)=>weatherHit.g.isPointInPath(bambooPondClip,x,y),
    extra:['runoff','insects'],eaves:[[26,75,75],[196,80,108]],runoff:'寺院瓦檐滴水',ground:'stone'},
  hotspring:{rain:'雨落温泉',slant:.12,wet:[24,297,161,177],water:[42,256,94,155],waterAt:springWaterAt,
    extra:['mountainWind','forestBirds'],ground:'stone'},
  nightferry:{rain:'码头夜雨',slant:.24,wet:[16,308,156,177],water:[0,W,90,135],waterAt:(x,y)=>y<ferryWaterlineY(x)-2,
    extra:['thunder','runoff'],eaves:[[11,102,103]],runoff:'码头棚边滴水',ground:'stone'},
  weatherstation:{rain:'雨打金属屋顶',slant:.29,wet:[10,310,145,175],extra:['thunder','runoff'],eaves:[[34,93,101]],runoff:'站房檐滴',ground:'gravel'},
  watermill:{rain:'河谷雨声',slant:.16,wet:[7,312,153,177],water:[5,315,108,150],waterAt:millRiverHit,
    extra:['yardWind','forestBirds','runoff','insects'],eaves:[[29,92,103]],runoff:'磨坊瓦檐滴水',ground:'earth'},
  glowgrove:{rain:'雨落菌盖',slant:.15,wet:[18,308,143,174],extra:['forestBirds','runoff'],
    eaves:groveCaps.map(({x,y,r,h})=>[x-r*.78,y-h+r*.09,r*1.56]),runoff:'菌盖边滴水',ground:'earth'},
  kiteroof:{rain:'屋顶细雨',slant:.26,wet:[97,308,153,177],extra:['roofWind','thunder','runoff'],eaves:[[13,126,85]],runoff:'遮阳布滴水',ground:'stone'},
  clocktower:{rain:'雨敲钟塔窗棂',panes:towerWindowClip,extra:['roomAir'],ground:'wood'},
  glasshall:{rain:'彩窗后的细雨',panes:windowWeatherPath,extra:['runoff','quietFire'],runoff:'石檐滴水',ground:'stone'},
  desert:{rain:'沙漠短阵雨',slant:.25,wet:[110,305,146,176],extra:['thunder'],noSnow:true,ground:'gravel'},
  airship:{rain:'低云里的甲板雨',slant:.42,wet:[12,305,155,176],extra:['wood','runoff'],runoff:'舱顶滴水',ground:'wood',snowScale:.58},
  projection:{rain:'屋顶传来的闷雨',muffled:true,extra:['wood'],ground:'wood',noSnow:true},
  aurora:{extra:[],ground:'earth',cold:true},
  karst:{extra:[],ground:'stone',noSnow:true},
  deep:{extra:[],ground:'metal',noSnow:true},
};

const weatherHit=makeCanvas(1,1);
const outdoorWeatherSounds={
  yardWind:{name:'微风掠过草叶',bed:['wind']},
  streetWind:{name:'街口微风',bed:['air']},
  mountainWind:{name:'山间微风',bed:['wind']},
  roofWind:{name:'楼顶微风',bed:['wind']},
  roomAir:{name:'细微的室内风声',bed:['air']},
  distantPeople:{name:'街外隐约人声',bed:['shopMurmur'],murmur:'town-cafe'},
  wood:{name:'旧木轻响',accent:'creak',every:17},
  tentCloth:{name:'帐篷布轻响',accent:'canopyRustle',every:9,activeWhen:fx=>fx.windI>.3},
  campTea:{name:'营地水壶轻沸',bed:['springKettle'],accent:'springKettleBubble',every:10,
    at:[campKettle.x,campKettle.y],heatedBy:'fire'},
  pondWater:{name:'荷塘水面轻拍',bed:['dockWater'],at:[214,145]},
  pondFlame:{name:'煤油灯火芯',accent:'crackle',every:6,at:[pondOilLamp.x,pondOilLamp.y],activeWhen:fx=>fx.environment.oilLampGlow>.28},
  forestBirds:{name:'远处鸟鸣',accent:'bird',every:12,activeWhen:(fx,s)=>s.dn?.day>.45&&fx.season.winter<.55&&fx.rainI<.48},
  insects:{name:'暮色里的虫鸣',accent:'cricket',every:8,activeWhen:(fx,s)=>s.dn?.day<.52&&fx.season.winter<.37&&fx.rainI<.45},
  thunder:{name:'远处闷雷',accent:'thunder',every:30},
  runoff:{name:'雨后檐滴',accent:'caveDrip',every:2.4,activeWhen:fx=>fx.weatherView.runoff>.12},
  quietFire:{name:'烛芯轻响',accent:'crackle',every:6,activeWhen:fx=>fx.environment.candleCount>0},
};

for(const map of SCENES){
  const profile=weatherProfiles[map.id];
  if(!profile)continue;
  map.weatherProfile=profile;
  if(profile.rain){
    const bed=profile.muffled?['snow']:profile.panes||map.id==='weatherstation'?['glassRain']:['rain'];
    map.sources.push({id:'rain',name:profile.rain,x:160,y:48,ambient:true,hit:false,defaultOn:false,
      base:profile.muffled?.18:profile.panes?.35:.47,bed,accents:[],fade:1.35,color:'#8daac4'});
  }
  if(!profile.noSnow&&!map.sources.some(it=>it.id==='snow')){
    map.sources.push({id:'snow',name:map.indoor?'窗外飘雪':'轻雪',x:160,y:48,ambient:true,hit:false,
      base:profile.cold?.18:map.indoor?.11:.19,bed:['snow'],accents:[],fade:1.5,color:'#bdd9e9'});
  }
  for(const key of profile.extra){
    if(map.sources.some(it=>it.id===key))continue;
    const {name,bed,accent,every,activeWhen,murmur,at,heatedBy}=outdoorWeatherSounds[key];
    const [x,y]=at??[160,85];
    map.sources.push({id:key,name:key==='runoff'?(profile.runoff??name):name,x,y,r:105,ambient:!at,hit:false,
      base:key==='thunder'?.28:key==='runoff'?.20:.16,bed:bed??[],accents:accent?[{type:accent,every}]:[],
      activeWhen:(map.id==='town'||map.id==='camp')&&key==='thunder'?fx=>fx.rainI>.25:activeWhen,
      murmur,heatedBy,defaultOn:false,fade:1.1,color:key==='runoff'?'#8ebdc9':'#9db3ac',petReact:false});
  }
  map.sources.push({id:'footsteps',name:'宠物脚步声',x:160,y:150,ambient:true,hit:false,defaultOn:false,
    base:.20,bed:[],accents:[],fade:.45,color:'#b9aa9a',petReact:false});
}

function createWeatherView(profile) {
  return {cloud:0,runoff:0,rainAge:0,footstepWait:0,rainGain:profile?.rain?0:1,snowAllowed:true};
}

function sceneRainStrength(scene,fx,raining,dt) {
  const view=fx.weatherView;
  view.rainAge=raining?view.rainAge+dt:0;
  if(!raining)return 0;
  if(scene===AIRSHIP){
    const mist=fx.environment.deckCloud;
    const width=airshipDeckClouds[mist.index].c.width;
    return mist.wait>0?0:.79*smooth01(mist.distance/87)*smooth01((W+width+12-mist.distance)/91);
  }
  if(scene.id==='desert'){
    const age=view.rainAge%165;
    return .72*(1-smooth01((age-33)/8));
  }
  return 1;
}

function updateScenePrecipitation(scene,fx,rain,snow,season,dt) {
  const profile=scene.weatherProfile,view=fx.weatherView;
  const strength=sceneRainStrength(scene,fx,!!rain?.on,dt);
  const targetCover=profile?.rain&&!profile.muffled?(scene===AIRSHIP&&rain?.on?Math.max(.22,strength):strength):0;
  view.cloud=lerp(view.cloud,targetCover,1-Math.exp(-dt/(targetCover>view.cloud?1.6:3.3)));
  const fallbackCloud=fx.farm?.cloudCover??fx.environment?.cloudCover;
  const cover=profile?.rain?(profile.muffled?undefined:view.cloud):fallbackCloud;
  const feel=cover===undefined?1:smooth01((cover-.19)/.53);
  fx.wet=lerp(fx.wet,strength,1-Math.exp(-dt/(strength>fx.wet?1.15:3.3)));
  const rainTarget=rain?.on?strength*feel*smooth01((fx.wet-.10)/.62):0;
  fx.rainI=lerp(fx.rainI,rainTarget,1-Math.exp(-dt*3.2));
  const distant=scene===AIRSHIP&&rain?.on?.13:0;
  const glassSeal=scene===GLASS_HALL?lerp(.58,1,fx.environment.opening):1;
  view.rainGain=profile?.rain?glassSeal*Math.max(distant,smooth01(fx.rainI/.69)):1;
  view.runoff=lerp(view.runoff,fx.rainI,1-Math.exp(-dt/(fx.rainI>view.runoff?2:7)));
  const cold=profile?.cold?Math.max(.67,season.winter):season.winter;
  const snowTarget=snow?.on?cold*(1-smooth01((fx.rainI-.045)/.25)):0;
  fx.snowfall=lerp(fx.snowfall,snowTarget,1-Math.exp(-dt*1.55));
  season.snowfall=fx.snowfall*(profile?.snowScale??1);
}

const weatherDrops=(()=>{
  const r=seeded(18544);
  return Array.from({length:185},()=>[r()*W,r(),r(),r(),r()]);
})();
const weatherWrap=(v,span)=>((v%span)+span)%span;

function drawWeatherThunder(g,scene,flash) {
  if(scene===POND||scene===AIRSHIP||!scene.weatherProfile?.extra.includes('thunder')||flash<.35)return;
  const light=Math.sin(clamp((flash-.35)/.55,0,1)*Math.PI)*.19;
  const glow=g.createRadialGradient(263,37,1,263,37,103);
  glow.addColorStop(0,`rgba(188,200,229,${light})`);glow.addColorStop(1,'rgba(188,200,229,0)');
  g.save();g.fillStyle=glow;g.fillRect(160,0,160,115);g.restore();
}

function drawWeatherWindow(g,scene,fx,dn,t) {
  const {panes}=scene.weatherProfile??{};
  if(!panes)return;
  const amount=fx.rainI;
  const glassWet=fx.weatherView.runoff;
  if(amount>.025||glassWet>.025){
    g.save();g.clip(panes);
    g.globalAlpha=.23*amount;
    g.fillStyle='#384b61';g.fillRect(0,0,W,H);
    for(const [i,[x,p,pace,k]] of weatherDrops.entries()){
      const y=weatherWrap(p*128+t*(99+pace*52),128)-8;
      const u=weatherWrap(x+t*(7+pace*10),W);
      g.globalAlpha=amount*(i%4===0?.44:.18);
      townPixelLine(g,u,y,u-1,y-3-k*5,'#b2c8d7');
    }
    for(let i=0;i<62;i++){
      const [x,p,pace,k]=weatherDrops[i],q=(p+t*(.07+pace*.08))%1;
      if(q<.08||q>.91)continue;
      const y=k*97+q*q*21;
      g.globalAlpha=glassWet*(.12+.20*Math.sin(q*Math.PI));
      rect(g,x,y,1,i%5?2:4,'#d8ebef');
      if(i%5===0)px(g,x+1,y+2,'#577485');
    }
    g.restore();
  }
  if(scene!==CABIN)drawSceneSnowfall(g,dn,t,fx.season.snowfall*.75,panes);
}

function drawWeatherShade(g,scene,fx,dn) {
  if(!scene.weatherProfile?.wet||fx.rainI<.02)return;
  const fade=g.createLinearGradient(0,0,0,H);
  const shade=fx.rainI*lerp(.31,.63,dn.day);
  fade.addColorStop(0,`rgba(89,106,122,${shade})`);
  fade.addColorStop(.49,`rgba(86,103,118,${shade*.61})`);
  fade.addColorStop(1,`rgba(62,84,104,${shade*.26})`);
  g.save();g.fillStyle=fade;g.fillRect(0,0,W,H);g.restore();
}

function drawAirshipDistantRain(g,fx,t) {
  const amount=smooth01(fx.weatherView.rainAge/2)*(1-smooth01(fx.rainI/.45));
  if(amount<.025)return;
  const x0=207+Math.sin(t*.16)*35;
  g.save();
  for(let i=0;i<42;i++){
    const [u,p,pace,k]=weatherDrops[i],y=72+((p+t*(.8+pace))%1)*48;
    const width=lerp(42,56,(y-72)/48),x=x0+(u/W-.5)*width+(y-72)*.17;
    g.globalAlpha=amount*(1-Math.abs(u/W-.5)*2)*smooth01((121-y)/19)*.22;
    townPixelLine(g,x,y,x-2,y-5-k*3,'#a4bacd');
  }
  g.restore();
}

function drawWeatherRain(g,scene,fx,t) {
  const profile=scene.weatherProfile,amount=fx.rainI;
  if(!profile?.wet||amount<.02)return;
  const slant=profile.slant,span=W+56;
  const drift=scene===AIRSHIP?11:0;
  g.save();
  for(const [i,[x,p,s,k,z]] of weatherDrops.entries()){
    if(i>amount*weatherDrops.length)break;
    const fall=weatherWrap(p*208+t*(115+s*132),208)-12;
    const xx=weatherWrap(x+t*(18+s*26+drift)*slant*4+fall*slant,span)-28;
    const len=3+k*5+z*2;
    g.globalAlpha=amount*(i%5===0?.36:.16+.10*z);
    townPixelLine(g,xx,fall,xx-len*slant,fall-len,i%5===0?'#d2e7f0':'#adc7d6');
  }
  g.restore();
}

function drawWeatherSurfaces(g,scene,fx,t) {
  const profile=scene.weatherProfile,amount=fx.rainI,runoff=fx.weatherView.runoff;
  if(!profile?.wet||runoff<.025)return;
  g.save();
  const covered=(x,y)=>scene.casters?.some(({own})=>own?.[Math.floor(y)*W+Math.floor(x)])??false;
  const [l,r,top,bottom]=profile.wet;
  for(let i=0;i<22;i++){
    const [x,p,k]=weatherDrops[i],u=lerp(l,r,x/W),v=lerp(top,bottom,k);
    if(covered(u,v))continue;
    g.globalAlpha=runoff*(i%5===0?.21:.09);
    rect(g,u,v,2+Math.floor(p*8),1,'#c3dbe2');
  }
  for(const [surface,water] of [[profile.wet,false],[profile.water,true]]){
    if(!surface||amount<.04)continue;
    const [x0,x1,y0,y1]=surface;
    for(let i=0;i<(water?44:18);i++){
      const [x,p,pace,k,z]=weatherDrops[i+45],q=(p+t*(.64+pace*.86))%1;
      if(q>(water?.69:.38))continue;
      const u=lerp(x0,x1,x/W),v=lerp(y0,y1,k);
      if(covered(u,v)||(water&&!profile.waterAt(u,v)))continue;
      const w=1+q*(water?6:2.5)+z;
      g.globalAlpha=amount*(1-q)*(water?.34:.38);
      rect(g,u-w,v,1,1,'#c2e3ea');rect(g,u+w,v,1,1,'#c2e3ea');
      if(water){rect(g,u-w*.56,v+1,w*1.12,1,'#c2e3ea');rect(g,u-w*.56,v-1,w*1.12,1,'#a4c6d3');}
    }
  }
  for(const [x,y,w] of profile.eaves??[]){
    for(let i=0;i<4;i++){
      const q=(t*(.48+i*.08)+i*.38+x*.11)%1;
      if(q>.67)continue;
      g.globalAlpha=runoff*(.40-.21*q);
      rect(g,x+1+i*w/4,y+q*q*(18+i*2),1,q<.12?1:3,'#c7e1e9');
    }
  }
  g.restore();
}

const weatherStepTones={earth:[530,.08],stone:[1500,.05],wood:[760,.06],metal:[2180,.04],
  gravel:[2400,.075],snow:[630,.13],water:[1850,.12]};

function soundSceneFootstep(p,dt,distance) {
  const it=itemById.footsteps;
  if(!it?.on||!it.src||state.muted||p!==activePet()||distance<.02)return;
  if(it.def.recording?.oneShot===false){
    it.src.state.lastFootstep=time;
    return;
  }
  const view=fx.weatherView;
  view.footstepWait-=dt;
  if(view.footstepWait>0)return;
  view.footstepWait=.33;
  const recorded=it.src.beds[0]?.play;
  if(recorded){recorded(AE.ctx.currentTime+.015);return;}
  const profile=scene.weatherProfile;
  const snow=fx.snowCover>.54&&(scene.seasons.tracks?.(p.x,p.y)||scene===FARM);
  const ground=scene===POND&&p.y<pondFieldFront?'earth':profile.ground;
  const surface=profile.waterAt?.(p.x,p.y)?'water':snow?'snow':ground;
  const [tone,length]=weatherStepTones[surface];
  burst(it.src.gain,AE.ctx.currentTime+.015,length,.19,tone,1.25);
}
