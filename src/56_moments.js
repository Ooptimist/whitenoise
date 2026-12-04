'use strict';

const sceneMoments = {};
const petRelations = [];
const petFriendships = new Map();
let momentSoundGain;

function momentDefinition(id, name, detail, spots, tracks, options = {}) {
  return { id, name, detail, spots, tracks, duration: 3.8, gestures: ['reach', 'reach'], ...options };
}

// Track frames use world coordinates [time, x, y, angle, scale, alpha] or pet feet
// [time, 'a'/'b', dx, dy, angle, scale, alpha]. Time is a fraction of the action.
function momentTrack(sprite, ...frames) {
  return { sprite, frames };
}

function momentPoint(frame, job) {
  const [, x, y, z, r, s, a] = frame;
  if (typeof x === 'string') {
    const actor = job.actors[x === 'a' ? 0 : 1];
    const pose = momentPose(actor.pet) ?? actor.pet;
    return [pose.x + y, pose.y + z, r ?? 0, s ?? 1, a ?? 1];
  }
  return [x, y, z ?? 0, r ?? 1, s ?? 1];
}

function momentTrackAt(track, job, phase) {
  const frames = track.frames, end = frames.findIndex(frame => frame[0] >= phase);
  if (end < 1) return momentPoint(end === 0 ? frames[0] : frames.at(-1), job);
  const start = frames[end - 1], next = frames[end];
  const u = smooth01((phase - start[0]) / (next[0] - start[0]));
  const a = momentPoint(start, job), b = momentPoint(next, job);
  return a.map((value, i) => lerp(value, b[i], u));
}

function momentFriendKey(a, b) {
  return [a.spr, b.spr].sort().join('|');
}

function playMomentBell() {
  playMomentAccent('bell');
}

function playMomentAccent(type) {
  if (!AE.ctx || state.muted) return;
  if (!momentSoundGain || momentSoundGain.context!==AE.ctx) {
    momentSoundGain=AE.ctx.createGain();
    momentSoundGain.gain.value=.17;
    momentSoundGain.connect(AE.bus);
  }
  ACCENTS[type](momentSoundGain,AE.ctx.currentTime+.02);
}

function momentCandidate(p) {
  const e = fx.environment;
  return petCanInteract(p, true) && !p.laundryShelf && !p.spaceRail && !p.spacePush &&
    e?.play?.coffee?.pet !== p && e?.play?.ball?.owner !== p &&
    !e?.play?.rails?.some(rail => rail.owner === p) &&
    !Object.values(e?.play?.jobs ?? {}).some(job => job?.pet === p) &&
    e?.sweep?.pet !== p && e?.job?.pet !== p;
}

function findMomentStop(pet, spot, occupied) {
  const [x, y] = spot;
  const from = pet.seat?.approach ?? pet;
  const offsets = [[0,0],[0,4],[0,-4],[-5,0],[5,0],[-8,4],[8,4],[0,9],[-12,0],[12,0],[0,-8],[-16,5],[16,5]];
  for (const [dx, dy] of offsets) {
    const point = {x:clamp(x+dx,scene.walk.x0,scene.walk.x1),y:clamp(y+dy,scene.walk.y0,scene.walk.y1)};
    if (occupied.some(actor => Math.hypot(actor.stop.x-point.x,actor.stop.y-point.y)<9)) continue;
    if (walkable(point.x,point.y) && petNavigation.route(from,point).length) return point;
  }
  const nearest = settle(x,y);
  return occupied.every(actor=>Math.hypot(actor.stop.x-nearest.x,actor.stop.y-nearest.y)>=9) &&
    petNavigation.route(from,nearest).length ? nearest : null;
}

function relationSpots(pet, def) {
  const x = clamp(pet.x, scene.walk.x0 + 12, scene.walk.x1 - 18);
  const y = clamp(pet.y, scene.walk.y0 + 2, scene.walk.y1 - 1);
  if(def.id==='keep-seat' || def.id==='share-sun') {
    const seat = scene.seats?.find(s=>petSeatAvailable(s,pet));
    if(seat)return [[seat.approach.x-7,seat.approach.y,1],[seat.approach.x+8,seat.approach.y,-1]];
  }
  if (def.id==='wait-for-friend') return [[x+6,y,1],[x-11,y,1]];
  return [[x-8,y,1],[x+10,y,-1]];
}

function startSceneMoment(def, lead = activePet(), automatic = false) {
  if (!def) return '请选择一个互动';
  if (fx.moment) return '当前互动正在进行';
  const available=p=>momentCandidate(p)&&!(automatic&&p.seat&&p.seatTime===Infinity);
  if (def.species?.[0].length && !def.species[0].includes(lead?.spr)) {
    lead=pets.find(p=>def.species[0].includes(p.spr)&&available(p)) ?? lead;
  }
  if (!available(lead)) return '先选一只空闲的宠物';
  if (def.available && !def.available()) return def.needs;
  const wanted = def.relation ? relationSpots(lead, def) : def.spots;
  const others = pets.filter(p=>p!==lead && available(p)).sort((a,b)=>{
    const preferred=def.species?.[1] ?? [];
    const affinity = p=>petFriendships.get(momentFriendKey(lead,p)) ?? 0;
    return Number(preferred.includes(b.spr))-Number(preferred.includes(a.spr)) ||
      affinity(b)-affinity(a) || Math.hypot(a.x-lead.x,a.y-lead.y)-Math.hypot(b.x-lead.x,b.y-lead.y);
  });
  const assigned = [];
  const leaderStop = findMomentStop(lead,wanted[0],assigned);
  if (!leaderStop) return '宠物暂时走不到这里';
  assigned.push({pet:lead,stop:leaderStop,facing:wanted[0][2] ?? 1});
  if (wanted.length>1) {
    if (!others.length) return '这个互动需要两只空闲的宠物';
    for (const pet of others) {
      const stop = findMomentStop(pet,wanted[1],assigned);
      if (!stop) continue;
      assigned.push({pet,stop,facing:wanted[1][2] ?? -1});
      break;
    }
    if (assigned.length!==wanted.length) return '两只宠物暂时走不到同一处';
  }
  const job = {def,actors:assigned,age:0,travel:0,playing:false,automatic,data:{}};
  for (const actor of assigned) {
    const {pet,stop}=actor;
    interruptPetInteractions(pet);
    standPet(pet);
    pet.target=stop;
    pet.routeTarget=null;
    actor.lock=makePetInteraction(pet,'moment',def.duration,{manual:true});
  }
  fx.moment=job;
  fx.momentNext=time+rand(48,76);
  return '';
}

function finishSceneMoment(completed = false) {
  const job = fx?.moment;
  if (!job) return;
  if (completed && job.def.commitWalk) for (const {pet} of job.actors) {
    const pose=momentPose(pet);
    if (pose && petNavigation.route(pet,pose).length===1) {
      pet.x=pose.x;
      pet.y=pose.y;
    }
  }
  fx.moment=null;
  if (completed) {
    job.def.finish?.(job);
    if (job.actors.length===2) {
      const key=momentFriendKey(job.actors[0].pet,job.actors[1].pet);
      petFriendships.set(key,Math.min(8,(petFriendships.get(key) ?? 0)+1));
    }
    if (job.def.linger) fx.momentTrace={job,until:time+job.def.linger};
  } else job.def.cancel?.(job);
  for (const {pet,stop,lock} of job.actors) {
    if (pet.target===stop) pet.target=pet.routeTarget=null;
    if (pet.interaction===lock) pet.interaction=null;
    if (!pet.target && !pet.seat) pet.state='idle';
    pet.timer=Math.max(pet.timer || 0,1.3);
  }
}

function advanceMomentTransfer(job) {
  if (!job.def.transfer || job.transferred) return false;
  const {at,to,index=0}=job.def.transfer, actor=job.actors[index];
  if (job.traveling) {
    if (actor.pet.target) return true;
    if (Math.hypot(actor.pet.x-actor.stop.x,actor.pet.y-actor.stop.y)>1) finishSceneMoment();
    job.traveling=null;
    job.transferred=true;
    actor.facing=to[2] ?? actor.facing;
    return true;
  }
  if (job.age<at*job.def.duration) return false;
  const stop=findMomentStop(actor.pet,to,job.actors.filter(other=>other!==actor));
  if (!stop) { finishSceneMoment(); return true; }
  actor.stop=actor.pet.target=stop;
  actor.pet.routeTarget=null;
  job.traveling=actor.pet;
  return true;
}

function tickSceneMoment(dt) {
  if (fx.momentTrace?.until<=time) fx.momentTrace=null;
  const job=fx.moment;
  if (!job) {
    if (!state.roam) return;
    fx.momentNext ??= time+rand(48,72);
    if (time<fx.momentNext) return;
    fx.momentNext=time+rand(40,64);
    const lead=pets.find(p=>momentCandidate(p) && !p.interaction && !p.target && !p.seat);
    if (!lead) return;
    const near=(sceneMoments[scene.id] ?? []).filter(def=>def.auto && (!def.available || def.available()) &&
      Math.hypot(lead.x-def.spots[0][0],lead.y-def.spots[0][1])<24);
    const relations=petRelations.filter(def=>def.auto);
    const choices=[...near,...relations];
    if (choices.length) startSceneMoment(pick(choices),lead,true);
    return;
  }
  const {actors,def}=job;
  if (actors.some(({pet,lock,stop})=>!momentCandidate(pet)||pet.interaction!==lock||(pet.target&&pet.target!==stop))) {
    finishSceneMoment();
    return;
  }
  if (!job.playing) {
    job.travel+=dt;
    if (job.travel>24 || actors.some(({pet,stop})=>!pet.target&&Math.hypot(pet.x-stop.x,pet.y-stop.y)>1)) {
      finishSceneMoment();
      return;
    }
    if (actors.some(actor=>actor.pet.target)) return;
    job.playing=true;
    def.begin?.(job);
    return;
  }
  if (advanceMomentTransfer(job)) return;
  job.age+=dt;
  (def.events ?? []).forEach(([phase, callback]) => {
    const at=phase*def.duration;
    if (job.age>=at && job.age-dt<at) callback(job);
  });
  if (job.age>=def.duration) finishSceneMoment(true);
}

function momentActor(p) {
  const job=fx?.moment;
  if (!job?.playing) return null;
  const i=job.actors.findIndex(actor=>actor.pet===p);
  return i<0 ? null : {job,i,actor:job.actors[i],u:clamp(job.age/job.def.duration,0,1)};
}

function poseMomentPet(p) {
  const state=momentActor(p);
  if (!state || state.job.traveling===p) return false;
  const {i,job,actor,u}=state;
  const gesture=job.def.gestures[i] ?? 'reach';
  p.state=job.def.motion?.(u,i) ? 'walk' : (gesture==='sit'||gesture==='nap') && u>.16 ? 'sit' : 'idle';
  if (p.state==='walk')p.anim=job.age;
  p.facing=job.def.face?.(u,i,job) ?? actor.facing;
  return true;
}

function momentPose(p) {
  const state=momentActor(p);
  if (!state || state.job.traveling===p) return null;
  const {job,i,u}=state, gesture=job.def.gestures[i] ?? 'reach';
  const envelope=smooth01(u/.16)*smooth01((1-u)/.18);
  const local=job.def.pose?.(u,i,job);
  if (local) return {x:p.x+(local.dx??0),y:p.y+(local.dy??0),shadow:local.shadow,hidden:local.hidden};
  const t=u*Math.PI;
  let dy=0;
  if (gesture==='hop'||gesture==='wave') dy=-Math.round(Math.max(0,Math.sin(t*4))*2*envelope);
  else if (gesture==='stretch') dy=-Math.round(envelope*3);
  else if (gesture==='rub'||gesture==='reach') dy=Math.round(envelope*Math.sin(t*5)*1.2);
  else if (gesture==='float') dy=-Math.round(envelope*(3+Math.sin(t*3)*2));
  return {x:p.x,y:p.y+dy,shadow:gesture!=='float'};
}

function paintSceneMoment(g, layer) {
  const job=fx.moment, trace=fx.momentTrace;
  if (layer==='front' && trace && trace.job!==job) {
    g.save();g.globalAlpha=Math.min(1,(trace.until-time)*.75);
    trace.job.def.trace?.(g,trace.job);
    g.restore();
  }
  if (!job?.playing) return;
  const {def}=job, u=clamp(job.age/def.duration,0,1);
  g.save();
  if(layer==='back') def.back?.(g,u,job);
  else {
    for (const track of def.tracks) {
      const [x,y,angle,scale,alpha]=momentTrackAt(track,job,u);
      if (alpha>.01) paintMomentSprite(g,track.sprite,x,y,angle,scale,alpha);
    }
    def.front?.(g,u,job);
  }
  g.restore();
}

function momentHoverAction(x,y) {
  const def=sceneMoments[scene.id]?.find(choice=>{
    const hit=choice.hit;
    return hit && x>=hit[0] && x<=hit[2] && y>=hit[1] && y<=hit[3];
  });
  if (!def) return null;
  return {
    name:def.name, tip:()=>def.available && !def.available()?def.needs:'点击让宠物互动',
    activate:()=>showMomentResult(startSceneMoment(def)),
    outline:g=>{
      if(def.outline) def.outline(g);
      else rect(g,def.hit[0],def.hit[1],def.hit[2]-def.hit[0]+1,def.hit[3]-def.hit[1]+1,PAL.w);
    },
  };
}

function showMomentResult(message) {
  document.getElementById('momentStatus').textContent=message;
}

function refreshMomentOptions() {
  const list=document.getElementById('sceneMomentChoice');
  list.replaceChildren(...(sceneMoments[scene.id] ?? []).map(def=>new Option(def.name,def.id)));
  showMomentResult('');
}

function bindMomentControls() {
  const sceneList=document.getElementById('sceneMomentChoice'), relations=document.getElementById('petRelationChoice');
  relations.replaceChildren(...petRelations.map(def=>new Option(def.name,def.id)));
  for(const [control,list,choices] of [
    ['playSceneMoment',sceneList,()=>sceneMoments[scene.id]],
    ['playPetRelation',relations,()=>petRelations],
  ]) document.getElementById(control).addEventListener('click',()=>{
    showMomentResult(startSceneMoment(choices().find(def=>def.id===list.value)));
  });
}
