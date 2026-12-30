// Only simulation is needed here. Sound has already moved to the native mixer.
function activeSceneFestival(){return packet.live.festival;}
function updateFestival(){}
let mix=null,lastSnapshot=0;
function bindAudio(controls){
  if(!controls)return;
  mix={params:[],cues:[]};
  for(const c of controls){
    const it=itemById[c.id];
    it.def.recording={oneShot:c.cue};
    const play=c.cue?(at,offset=0)=>mix.cues.push([c.i,offset,Math.max(0,at-time),c.single]):null;
    it.src={i:c.i,state:{},beds:[{play}],acc:c.acc.map(a=>({...a,next:time+a.next}))};
  }
  AE.setSource=(src,level,pan,mode,prox)=>{
    const far=clamp(1-prox,0,1),head=Math.abs(pan);
    const air=mode==='binaural'?lerp(20000,4200,clamp(far*.78+head*.28*.45,0,1)):
      mode==='stereo'?lerp(20000,11000,far*.5):20000;
    const space=mode==='binaural'?clamp(far*.24+head*.06,0,.28):mode==='stereo'?clamp(far*.09,0,.1):0;
    mix.params[src.i]={level,pan,air,space};
  };
}
function init(m){
  Object.assign(state,m.state);
  scene=SCENES.find(s=>s.id===state.sceneId);
  time=m.time;
  for(const [key,length] of Object.entries(m.frames))SPR[key]=Array(length).fill(true);
  petNavigation=createPetNavigation(scene);
  items=scene.sources.map((def,i)=>({...m.items[i],def:{...def,reach:def.ambient?0:computeReach(def)},src:null,ui:null,npcs:m.items[i].npcs?.length?m.items[i].npcs:makeNpcs(def)}));
  itemById=Object.fromEntries(items.map(it=>[it.def.id,it]));
  bindAudio(m.controls);
  weather=itemById.rain||null;snowWeather=itemById.snow||null;
  pets=scene.pets.map((d,i)=>Object.assign(makePet(d),m.pets[i]));
  fx=createEffects(scene);
  fx.rainI=m.rainI;
  fx.season=farmSeasonAt(state.season);
  fx.snowCover=fx.season.snowCover=m.cover;
  fx.weatherView.snowAllowed=!!snowWeather?.on;
  if(scene.seasons.tracks)fx.seasonSteps={steps:new Map(),tracks:[],mud:0};
  if(fx.farm)fx.farm.cat.windowReach=itemById.cat.def.reach;
  if(m.environment && fx.environment)Object.assign(fx.environment,m.environment);
  if(m.orbit && fx.environment?.orbit)Object.assign(fx.environment.orbit,m.orbit);
  decorState.items=m.decors.map(d=>({...d,def:DECOR_BY_ID[d.id]}));
}
function advance(elapsed){
  const dt=Math.min(.12,elapsed);
  time+=dt;
  if(scene.daynight && state.clockMode==='flow')state.clock=(state.clock+elapsed/30)%24;
  if(scene.daynight && state.clockMode==='realtime'){
    const d=new Date();state.clock=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600;
  }
  update(dt);
  syncFarm3dLive();
}
function pollMix(){
  const checkpoint=time-lastSnapshot>=1;
  if(!mix && !checkpoint)return '';
  const data=mix||{params:[],cues:[]};
  if(checkpoint){
    lastSnapshot=time;
    data.pose={scene:scene.id,clock:state.clock,yaw:Farm3D.getConfig?.().yaw,
      pets:Object.fromEntries(pets.map(p=>[p.spr,[p.on?1:0,p.x,p.y]]))};
  }
  const s=JSON.stringify(data);
  data.cues.length=0;
  delete data.pose;
  return s;
}
return {init,advance,pollMix,scenes:SCENES};
