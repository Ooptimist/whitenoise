'use strict';

function petSceneJob(p) {
  const e = fx.environment;
  return p.shoreSnack || p.cabinCoffee || p.gardenTea || p.trainRack ||
    e?.fishing?.pet === p || e?.vendorVisit?.pet === p ||
    e?.vendorQueue?.some(entry=>entry.pet===p) ||
    (e?.swimRings && shoreRingForPet(e.swimRings, p));
}

function petCanInteract(p, seated = false) {
  return p?.on && p !== dragPet && !p.interaction?.holdForDrag && !petSceneJob(p) &&
    (seated || (!p.seat && !p.seatTarget));
}

function cancelPetInteraction(p) {
  const job = p.interaction;
  if (!job) return;
  if (job.kind==='moment') {
    finishSceneMoment();
    return;
  }
  p.interaction = null;
  if (job.stop && p.target === job.stop) {
    p.target = p.routeTarget = null;
    p.route = [];
  }
  if (job.partner?.interaction?.partner === p) cancelPetInteraction(job.partner);
}

function interruptPetInteractions(p) {
  cancelPetInteraction(p);
  if (typeof releasePetDecor === 'function') releasePetDecor(p);
  p.listening = null;
  p.moodAt = null;
  if(p.escort && p.target===p.escort.stop) p.target=p.routeTarget=null;
  p.escort = null;
  for (const q of pets) if (q.escort?.leader === p) {
    if (q.target === q.escort.stop) q.target = null;
    q.escort = null;
  }
}

function makePetInteraction(p, kind, duration, extra = {}) {
  p.react = 0;
  p.listening = null;
  p.interaction = { kind, duration, age: 0, ...extra };
  return p.interaction;
}

function startPetProp(p, prop, manual = false) {
  if (!petCanInteract(p, manual) || (!manual && p.interaction) || prop.enabled?.(fx) === false ||
      pets.some(q => q !== p && q.interaction?.prop === prop)) return false;
  const stop = typeof prop.at === 'function' ? prop.at() : prop.at;
  if (!stop) return false;
  const from = p.seat?.approach ?? p;
  if (!petNavigation.route(from, stop).length) return false;
  if (manual) interruptPetInteractions(p);
  standPet(p);
  p.target = stop;
  p.routeTarget = null;
  makePetInteraction(p, prop.kind, prop.duration, { prop, stop, manual });
  return true;
}

function emitPetWater(job, p) {
  const [x, y] = job.prop?.water ?? [p.x, p.y - 5];
  const ripples = job.spray ??= [];
  ripples.push({ x, y, start: job.age, wide: job.kind === 'water' });
}

function advancePetInteraction(p, dt) {
  const job = p.interaction;
  if (!job) return false;
  if (job.kind==='moment') return poseMomentPet(p);
  if (job.stop) {
    if (p.target === job.stop) return false;
    if (p.target || Math.hypot(p.x - job.stop.x, p.y - job.stop.y) > .8) {
      cancelPetInteraction(p);
      return false;
    }
    job.stop = null;
    p.facing = job.prop.lookX === undefined ? p.facing : job.prop.lookX < p.x ? -1 : 1;
    job.prop.enter?.(fx, p);
  }
  const previous = job.age;
  job.age += dt;
  if(p.seat && !job.seated) { cancelPetInteraction(p); return false; }
  const after = age => previous < age && job.age >= age;
  if (job.kind === 'listen' && after(.36)) {
    const item = job.item;
    if (item.on) {
      const step = { x: p.x + p.facing * 3, y: p.y + Math.sign(item.def.y - p.y) * 2 };
      if (petNavigation.route(p, step).length === 1) job.step = { x: p.x, y: p.y, to: step };
      triggerItem(item);
    }
  }
  if (job.step) {
    const w = smooth01((job.age - .36) / .29);
    p.x = lerp(job.step.x, job.step.to.x, w);
    p.y = lerp(job.step.y, job.step.to.y, w);
  }
  if ((job.kind === 'water' || job.kind === 'drink' && job.prop?.water) && (after(.52) || after(1.02))) {
    emitPetWater(job, p);
    job.prop?.splash?.(fx, p);
  }
  if (job.kind === 'shake' && after(.15)) emitPetWater(job, p);
  if (job.kind === 'sniff' && after(.72)) {
    const marks = fx.petSocial.scents;
    marks.push({ x: p.x, y: p.y, owner: p, until: time + 24 });
    if (marks.length > 20) marks.shift();
  }
  if (job.prop?.eventAt !== undefined && after(job.prop.eventAt)) job.prop.event(fx,p);
  if (job.prop?.enabled?.(fx) === false || job.age >= job.duration) {
    p.interaction = null;
    p.timer = Math.max(p.timer, .7);
    if (job.kind === 'hello' && job.leads && job.partner.on && !job.partner.interaction && state.roam && Math.random() < .30) {
      job.partner.escort = { leader: p, until: time + rand(6, 10), refresh: 0 };
    }
    return false;
  }
  if (job.kind === 'turn') p.facing = job.age < .37 ? 1 : job.age < .78 ? -1 : job.facing;
  p.state = p.seat ? 'sit' : 'idle';
  return !p.seat;
}

function updatePetSocial(dt) {
  if (!scene.petProps) return;
  const social = fx.petSocial ??= { scents: [], wet: false, dryAt: -Infinity, nextMeet:time+20 };
  if(social.scents.length) social.scents = social.scents.filter(mark => mark.until > time);
  if (weather && !scene.indoor) {
    if (fx.rainI > .6) social.wet = true;
    else if (social.wet && fx.rainI < .18) {
      social.wet = false;
      social.dryAt = time;
    }
  }
  for (const p of pets) {
    if (!p.interaction?.holdForDrag && !petCanInteract(p, !!p.interaction?.seated)) interruptPetInteractions(p);
    if(p.listening && proxOf(p.listening.def,p.x,p.y)<.66)p.listening=null;
    p.socialIdle = !p.target && !p.interaction && (p.state === 'idle' || p.state === 'sit') ? (p.socialIdle || 0) + dt : 0;
    const follow = p.escort;
    if (!follow) continue;
    if (!petCanInteract(p) || !petCanInteract(follow.leader) || time >= follow.until || !state.roam ||
        (p.target && p.target !== follow.stop) || follow.leader.interaction) {
      if (p.target === follow.stop) p.target = null;
      p.escort = null;
    } else if (time >= follow.refresh) {
      follow.refresh = time + .75;
      const stop = { x: follow.leader.x - follow.leader.facing * 15, y: follow.leader.y + 2 };
      if (Math.hypot(stop.x-p.x, stop.y-p.y) > 7 && petNavigation.route(p, stop).length) {
        p.target = follow.stop = stop;
      }
    }
  }
  if (!state.roam) return;
  const free = pets.filter(p => petCanInteract(p) && !p.interaction && !p.escort && time >= (p.socialAfter || 0));
  for (const p of free) {
    if (p.interaction) continue;
    const q = free.find(other => other !== p && !other.interaction && Math.hypot(p.x-other.x, p.y-other.y) < 14);
    if (!q) continue;
    const side = p.x <= q.x ? 1 : -1;
    p.facing = side;
    q.facing = -side;
    p.socialAfter = q.socialAfter = time + rand(12, 20);
    social.nextMeet=time+24;
    for (const [actor, partner, delay] of [[p,q,0],[q,p,.15]]) {
      makePetInteraction(actor,'hello',delay ? .89 : .92,{ partner, delay, leads: !delay });
    }
  }
  for (const p of pets) {
    if (!petCanInteract(p, true) || p.interaction || p.escort || p.target || time < (p.autoAfter || 0)) continue;
    if (!p.seat && time-social.dryAt >= 0 && time-social.dryAt < 3 && p.lastShake !== social.dryAt) {
      p.lastShake = social.dryAt;
      makePetInteraction(p,'shake',.66);
      continue;
    }
    if (p.socialIdle < 2.8) continue;
    p.autoAfter = time + rand(11, 19);
    const rested = p.socialIdle > 3, deepIdle = p.socialIdle > 8;
    const neighbor = pets.find(q => q !== p && petCanInteract(q, true) && !q.target && !q.interaction &&
      q.socialIdle > 2.8 && Math.hypot(p.x-q.x,p.y-q.y) < 12);
    const roll = Math.random();
    if (neighbor && rested && roll < .22) {
      makePetInteraction(p,'groom',1.19,{partner:neighbor,seated:!!p.seat});
      makePetInteraction(neighbor,'look',1.19,{partner:p,seated:!!neighbor.seat});
    } else if (roll < .30) {
      makePetInteraction(p,'yawn',.78,{seated:!!p.seat});
      if (neighbor) makePetInteraction(neighbor,'yawn',1.32,{delay:.49,seated:!!neighbor.seat});
    } else if (p.seat && scene===CARRIAGE && itemById.rail.on && roll<.64) {
      p.facing=p.x<W/2 ? 1 : -1;
      makePetInteraction(p,'look',2.4,{seated:true});
    } else if (p.seat && rested && roll < .52) {
      makePetInteraction(p, 'nap', rand(4, 7), { seated: true });
    } else if (!p.seat && deepIdle && roll < .38) {
      makePetInteraction(p,'turn',1.12,{facing:p.facing});
    } else if (!p.seat && roll < .59) {
      const scent = social.scents.find(mark => mark.owner !== p && Math.hypot(mark.x-p.x,mark.y-p.y)<13);
      if (scent) p.facing = scent.x < p.x ? -1 : 1;
      makePetInteraction(p,'sniff',1.08);
    }
  }
}

function tryPetMeet(p) {
  const social=fx.petSocial;
  if(!social || time<social.nextMeet || !petCanInteract(p) || p.escort || time<(p.socialAfter||0))return false;
  const candidates=pets.filter(q=>q!==p && petCanInteract(q) && !q.escort && !q.interaction &&
    time>=(q.socialAfter||0));
  const distance=q=>Math.hypot(q.x-p.x,q.y-p.y);
  candidates.sort((a,b)=>distance(a)-distance(b));
  for(const q of candidates) {
    const side=p.x<q.x?-1:1;
    const stops=[{x:q.x+side*9,y:q.y},{x:q.x-side*9,y:q.y}];
    const stop=stops.find(candidate=>petNavigation.route(p,candidate).length);
    if(!stop)continue;
    p.target=stop;
    social.nextMeet=time+12;
    return true;
  }
  social.nextMeet=time+5;
  return false;
}

function tryPetPropOnArrival(p) {
  if (!state.roam || !petCanInteract(p) || p.interaction || p.escort || p.target ||
      p.state !== 'idle' || time < (p.propAfter || 0)) return false;
  const props = scene.petProps;
  if (!props) return false;
  const choices = props.filter(prop => prop.auto !== false && prop.enabled?.(fx) !== false && (!prop.rainOnly || fx.rainI > .60));
  const near = choices.filter(prop => {
    const at = typeof prop.at === 'function' ? prop.at() : prop.at;
    return at && Math.hypot(at.x-p.x,at.y-p.y) < (prop.range ?? 14);
  });
  // During heavy rain pets seek the nearest shelter through the existing navigation.
  const shelters=fx.rainI>.60 ? choices.filter(prop=>prop.shelter) : [];
  const options = shelters.length ? shelters : near;
  if (!options.length) return false;
  p.propAfter = time + rand(18, 25);
  if (Math.random() > (fx.rainI > .60 ? .64 : .46)) return false;
  const distance = prop => {
    const point = typeof prop.at === 'function' ? prop.at() : prop.at;
    return point ? Math.hypot(point.x-p.x,point.y-p.y) : Infinity;
  };
  return options.sort((a,b) => distance(a)-distance(b)).some(prop => startPetProp(p,prop));
}

function petInteractionPose(p) {
  const job = p.interaction;
  if(job && !job.stop && job.prop?.surface) {
    const [x,y]=job.prop.surface(fx,p);
    const w=Math.min(smooth01(job.age/.50),smooth01((job.duration-job.age)/.50));
    return {x:lerp(p.x,x,w),y:lerp(p.y,y,w)-Math.sin(w*Math.PI)*4,shadow:w<.18};
  }
  const door = job?.prop?.door;
  if (!door || job.stop) return null;
  const inward = Math.min(smooth01(job.age/.55),smooth01((job.duration-job.age)/.55));
  return { x: lerp(p.x,door[0],inward), y: lerp(p.y,door[1],inward), shadow: inward < .48,
    hidden: inward > .87 };
}

function petInteractionOffset(p) {
  const job = p.interaction;
  if (!job || job.stop) return { dx:0, dy:0 };
  const t = Math.max(0,job.age-(job.delay||0));
  if (job.prop?.offset) return job.prop.offset(t);
  switch (job.kind) {
    case 'hello': case 'hop': return {dx:0,dy:-Math.round(2.5*Math.sin(Math.PI*clamp(t/.57,0,1)))};
    case 'shake': return {dx:Math.round(Math.sin(t*39)*1.6),dy:0};
    case 'water': case 'drink': case 'sniff': case 'groom': case 'dig':
      return {dx:0,dy:Math.sin(t*15)>.1?1:0};
    case 'turn': return {dx:Math.round(Math.sin(t*TAU)*1.5),dy:t<.86?-1:0};
    case 'nap': return {dx:0,dy:-Math.round(.8*Math.sin(t*3)**2)};
    case 'listen': return {dx:t<.36?Math.round(Math.sin(t*9)):0,dy:t<.36?-1:0};
    default: return {dx:0,dy:0};
  }
}

function drawPetInteractionAccessory(g,p,img) {
  const mood=p.moodAt==null ? 1 : time-p.moodAt;
  if(mood<.57) {
    g.save();g.globalAlpha=1-mood/.57;
    px(g,1,-img.height-2-mood*6,PAL.Y);
    px(g,3,-img.height-4-mood*6,PAL.w);
    g.restore();
  }
  const job=p.interaction;
  if (!job || job.stop) return;
  const {kind,prop}=job, age=job.age-(job.delay||0);
  if (age<0) return;
  const y=-img.height;
  if ((kind==='hello' || kind==='hop') && age<.68) {
    g.save();g.globalAlpha=1-age/.68;
    px(g,1,y-2-age*4,PAL.w);px(g,3,y-4-age*3,PAL.Y);g.restore();
  }
  if (kind==='listen' || kind==='look' || kind==='leave') px(g,2,y-1,PAL.Y);
  if (kind==='drink' && !prop?.water && age>(prop?.cupAt??.48)) {
    rect(g,4,-6-Math.sin(age*11),4,3,PAL.trCream);
    px(g,8,-5-Math.sin(age*11),PAL.w);
  }
  if (kind==='yawn' && age<.64) rect(g,3,-Math.max(3,img.height*.32),2,2,PAL.dk2);
  if (kind==='nap' || kind==='shelter') drawPetNapZ(g,1,y-2,age);
}

function drawPetWindDetail(g,p,img) {
  if(!scene.petProps || p.interaction || p.state==='drag')return;
  const wind=scene===STUDY ? studyFanAt(p) : fx.farm ? Math.abs(fx.farm.wind) : itemById.wind?.vis ?? 0;
  if(wind<.35)return;
  const gust=Math.sin(time*4.5+p.x*.08);
  if(gust<.28)return;
  const length=gust>.83?2:1;
  const {fur}=petStyles[p.spr];
  rect(g,-(img.width>>1),-3,length,1,fur);
  px(g,-(img.width>>1)+1,-4,fur);
}

function wakeNearbyPets(item) {
  if(!scene.petProps || item.def.ambient) return;
  for(const p of pets) {
    const job=p.interaction;
    if(job?.kind!=='nap' || job.stop || job.age<1.3 || Math.hypot(p.x-item.def.x,p.y-item.def.y)>22)continue;
    cancelPetInteraction(p);
    p.facing=item.def.x<p.x?-1:1;
    makePetInteraction(p,'look',.65,{seated:!!p.seat});
  }
}

function drawPetPeek(g,p,box,masks) {
  if(!scene.petProps || !masks.length || p.interaction || p.seat || p.socialIdle<2 ||
      p.state!=='idle' || p.vis<.7 || (time+p.x*.03)%3.1>.61)return;
  const x=Math.round(p.x), y=Math.round(box.y+3);
  const covered=xx=>masks.some(mask=>petMaskContains(mask,xx,y));
  if(!covered(x) || !covered(x-3) || !covered(x+3))return;
  for(let n=4;n<=11;n++) {
    const edge=[x-n,x+n].find(xx=>xx>1 && xx<W-2 && !covered(xx));
    if(edge===undefined)continue;
    const swing=Math.round(Math.sin(time*18));
    const {fur}=petStyles[p.spr];
    rect(g,edge,y+swing-2,2,3,fur);px(g,edge,y+swing-2,PAL.w);
    return;
  }
}

function studyFanAt(p) {
  const fan=itemById.fan;
  if(!fan?.on || p.x<221)return 0;
  const head=studyFanPose(fx.environment);
  return fan.vis*clamp(1-Math.abs(head.x-(studyFan.x-2))*.09,0,1);
}

function drawPetNapZ(g,x,y,age) {
  g.save();
  for(let i=0;i<2;i++) {
    const rise=(age*.65+i*.51)%1;
    g.globalAlpha=Math.sin(rise*Math.PI)*.82;
    const xx=x+i*3+Math.round(rise*3), yy=y-Math.round(rise*8)-i*2;
    rect(g,xx,yy,3,1,PAL.w);px(g,xx+1,yy+1,PAL.X);rect(g,xx,yy+2,3,1,PAL.w);
  }
  g.restore();
}

function drawPetInteractionEffects(g) {
  const social=fx.petSocial;
  if (!social) return;
  g.save();
  for(const mark of social.scents) {
    g.globalAlpha=Math.min(.19,(mark.until-time)*.035);
    rect(g,mark.x-1,mark.y,2,1,PAL.dk2);px(g,mark.x+1,mark.y-1,PAL.dk2);
  }
  for(const p of pets) {
    const job=p.interaction;
    if (!job || job.stop || p===dragPet || !p.on) continue;
    const pose=petInteractionPose(p);
    g.globalAlpha=1;
    job.prop?.paint?.(g,job,p);
    if(pose?.hidden) {
      const x=pose.x, y=pose.y;
      rect(g,x+2,y-1,4,2,PAL.wd2);px(g,x+5,y-2-Math.round(Math.sin(job.age*7)),PAL.T);
      drawPetNapZ(g,x+2,y-14,job.age);
    }
    for(const splash of job.spray || []) {
      const t=(job.age-splash.start)/.48;
      if(t>=1)continue;
      g.globalAlpha=(1-t)*.68;
      const w=splash.wide ? 3+t*8 : 1+t*5;
      g.beginPath();g.ellipse(splash.x,splash.y,w,w*.34,0,0,TAU);
      g.strokeStyle=PAL.X;g.lineWidth=1;g.stroke();
      for(let i=-2;i<=2;i++)px(g,splash.x+i*(1+t*3),splash.y-Math.sin(t*Math.PI)*(2+Math.abs(i)*1.5),i%2?PAL.X:PAL.w);
    }
  }
  g.restore();
}
