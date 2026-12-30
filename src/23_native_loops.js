'use strict';

// The desktop mixer owns long loops. The web engine keeps timed cues, synths
// and uploads, and can always take a loop back at its current playback head.
const NativeLoops = (() => {
  const core=window.__TAURI__?.core;
  const enabled=!!core?.invoke && /Windows/.test(navigator.userAgent);
  let serial=0, job=null, retryAt=0, live=0, lastEnd=0;
  const send=(cmd,data)=>core.invoke(cmd,data);
  const loudness=()=>state.muted ? 0 : state.volume;
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const wanted=()=>enabled && AE.ctx && !AE.idleSuspended && !state.muted &&
    state.volume>0 && (playbackHidden() || (typeof NativeWall!=='undefined' && NativeWall.active()));
  function wakeWeb() {
    if (!AE.delegated) return;
    AE.delegated=false;
    if(!AE.idleSuspended) AE.resume(true);
  }
  // Count actual running nodes, including one-shot synth oscillators. Leave
  // their tails intact. A cue wakes the browser before its timestamp is due.
  function watch(ctx) {
    if (!enabled) return;
    for (const method of ['createBufferSource','createOscillator']) {
      const create=ctx[method].bind(ctx);
      ctx[method]=(...args)=>{
        const node=create(...args), start=node.start.bind(node);
        node.start=(...times)=>{
          wakeWeb();
          start(...times);
          live++;
          node.addEventListener('ended',()=>{
            live--;
            lastEnd=performance.now();
          },{once:true});
        };
        return node;
      };
    }
  }
  function params(s) {
    return s.voices.map(({item})=>{
      const v=item.src?.values;
      return {level:v?.gain??0,pan:v?.pan??0,air:v?.air??20000,space:v?.space??0};
    });
  }
  // Reuse one bounded WebView2 shared buffer. No PCM in fetch/JSON messages.
  async function transfer(s) {
    const webview=window.chrome?.webview;
    if(!webview?.releaseBuffer)throw Error('当前 WebView2 不支持共享音频缓冲');
    const {id,voices}=s;
    const buffers=[AE.impulse,...voices.filter(v=>!v.file).map(v=>v.loop.pcm())];
    const capacity=Math.max(...buffers.map(b=>b.length*b.numberOfChannels));
    let listener,timer,mapping;
    try{
      const received=new Promise((resolve,reject)=>{
        listener=e=>{
          if(e.additionalData?.audioControl===id){
            s.control=e.getBuffer();
            s.words=new Uint32Array(s.control);
            s.values=new Float32Array(s.control);
          }else if(e.additionalData?.audioTransfer===id)mapping=e.getBuffer();
          if(mapping && s.control)resolve();
        };
        webview.addEventListener('sharedbufferreceived',listener);
        timer=setTimeout(()=>reject(Error('共享音频缓冲超时')),5000);
      });
      await Promise.all([received,send('loop_prepare',{id,rate:AE.ctx.sampleRate,capacity})]);
      for(let index=0;index<buffers.length;index++){
        if(job!==s)return;
        const buffer=buffers[index],ch=buffer.numberOfChannels;
        for(let i=0;i<ch;i++){
          const samples=new Float32Array(mapping,i*buffer.length*4,buffer.length);
          buffer.copyFromChannel(samples,i);
        }
        await send('loop_pcm',{id,index,ch,n:buffer.length*ch});
      }
    } finally {
      clearTimeout(timer);
      webview.removeEventListener('sharedbufferreceived',listener);
      if(mapping)webview.releaseBuffer(mapping);
      if(job!==s)releaseControl(s);
    }
  }
  function cue(play,offset,delay,single) {
    const s=job;
    if(s?.phase!=='playing')return false;
    const index=s.voices.findIndex(v=>v.loop.play===play && v.loop.valid());
    if(index<0)return false;
    const voice=s.voices[index], now=performance.now()/1000;
    const duration=voice.loop.pcm().duration;
    voice.active=(voice.active||[]).filter(t=>now-t<duration);
    if(single && voice.active.length)return true;
    if(offset>=duration)return false;
    voice.active.push(now+Math.max(0,delay)-offset);
    send('loop_cue',{id:s.id,index,offset,delay,single}).catch(error=>fail(s,error));
    return true;
  }
  function releaseControl(s) {
    if(!s.control)return;
    window.chrome.webview.releaseBuffer(s.control);
    s.control=s.words=s.values=null;
  }
  function stop(s,fade) {
    releaseControl(s);
    send('loop_stop',{id:s.id,fade}).catch(()=>{});
  }
  function cancelScene() {
    const old=job;
    job=null;
    wakeWeb();
    if(old) stop(old,true);
    retryAt=performance.now()+1600;
  }
  async function restore(s) {
    if(job!==s || s.phase==='restore') return;
    if(!s.handed) return cancelScene();
    s.phase='restore';
    wakeWeb();
    const data=await Promise.allSettled(s.voices.map(({loop})=>loop.reload?.()));
    if (job!==s) return;
    let elapsed=s.elapsed+(performance.now()-s.sync)/1000;
    try {
      const [clock]=await send('loop_meter',{id:s.id});
      if(clock>s.elapsed)elapsed=clock;
    } catch (_) { /* Device removal: use the last successful playback head. */ }
    if(job!==s)return;
    s.voices.forEach(({loop,offset,active},i)=>{
      if(loop.play){
        if(loop.valid())for(const start of active||[]){
          const position=performance.now()/1000-start;
          if(position<loop.pcm().duration)loop.play(AE.ctx.currentTime+Math.max(0,-position),Math.max(0,position),true);
        }
        return;
      }
      if(data[i].status==='fulfilled')loop.restore(data[i].value,offset+elapsed);
      else if(loop.valid()) console.warn('录音恢复失败',data[i].reason);
    });
    stop(s,true);
    job=null;
    retryAt=Math.max(retryAt,performance.now()+2000);
  }
  function invalidate() {
    if(!enabled)return;
    retryAt=performance.now()+1800;
    if(job)restore(job);
  }
  function fail(s,error) {
    if(job!==s)return;
    console.warn('原生音频不可用，沿用网页播放',error);
    restore(s);
    retryAt=performance.now()+60000;
  }
  async function mix(s,activate=false,next=params(s)) {
    const elapsed=await send('loop_mix',{id:s.id,params:next,volume:loudness(),activate});
    if(elapsed>s.elapsed) {s.sync=performance.now();s.elapsed=elapsed;}
    else if(performance.now()-s.sync>2500) throw Error('播放时钟停止');
  }
  async function handoff(s) {
    const {id,voices}=s;
    await transfer(s);
    if(job!==s)return;
    const initial=params(s);
    const tracks=voices.map((voice,i)=>{
      voice.offset=voice.loop.offset();
      return {file:voice.file,cue:!!voice.loop.play,gain:voice.loop.gain,offset:voice.offset,params:initial[i]};
    });
    await send('loop_start',{id,tone:state.tone,tracks,volume:loudness()});
    if(job!==s)return;
    const [clock]=await send('loop_meter',{id});
    await sleep(140);
    if(job!==s)return;
    const [now]=await send('loop_meter',{id});
    if (!(now>clock)) throw Error('原生输出未启动');
    if(job!==s)return;
    if(!wanted() || voices.some(v=>!v.loop.valid()))return cancelScene();
    await mix(s,true);
    if(job!==s)return;
    for(const {loop} of voices)loop.release?.();
    trimRecordingCache(new Set(items.filter(it=>it.on).map(it=>recordingGroup(it.def)?.selected)),0);
    s.handed=true;
    s.phase='playing';
  }
  function start() {
    const voices=[];
    let samples=AE.impulse.length*2;
    for(const item of items) {
      if(!item.on || !item.src)continue;
      for(const bed of [...item.src.beds,...item.src.acc]) {
        if(!bed.loopInfo&&!bed.cueInfo)continue;
        const loop=bed.cueInfo?bed.cueInfo():bed.loopInfo();
        if(!loop && bed.cueInfo)continue;
        if(!loop)return;
        const url=recordings[loop.id]?.url;
        const file=!loop.play && url==='http://sound.localhost/'+loop.id+'.mp3' ? loop.id+'.mp3' : null;
        if(file){voices.push({item,loop,file});continue;}
        const buffer=loop.pcm();
        // Leave very large user recordings and multichannel content in
        // their original player, avoiding a large transient IPC allocation.
        const size=buffer.length*buffer.numberOfChannels;
        if (buffer.numberOfChannels>2 || size>4*1024*1024 || samples+size>24*1024*1024)continue;
        samples+=size;
        voices.push({item,loop,file:null});
      }
    }
    if(voices.length>24 || !voices.some(v=>!v.loop.play))return;
    const s=job={id:++serial,voices,phase:'prepare',elapsed:0,sync:performance.now()};
    handoff(s).catch(err=>fail(s,err));
  }
  function visibility() {
    if(!enabled)return;
    if(!wanted())invalidate();
    else if(!job)retryAt=Math.max(retryAt,performance.now()+(fpsMode==='audio'?1200:4500));
  }
  function volume() {
    if(!job)return;
    const s=job;
    if(s.handed)mix(s).catch(err=>fail(s,err));
    if(!wanted())invalidate();
  }
  // Only release the view when every audible voice and timer can keep running
  // in Rust. Interactive/pet-driven mixes must retain the original scheduler.
  function backgroundPlan(s) {
    const plan=[];
    if((desktopWallpaperActive ? !NativeWall.canDetach() : fpsMode!=='audio' || !window.__desktopMinimized) ||
       !AE.delegated || live || document.querySelector('dialog[open]') ||
       window.wnUpdateInProgress?.() || window.__wnResume)return null;
    const active=items.filter(it=>it.on);
    if(active.length!==s.voices.length || !active.every(it=>s.voices.some(v=>v.item===it)))return null;
    if(desktopWallpaperActive){
      // These scenes also emit independent prop sounds outside the mixer.
      // Keep the interactive scheduler until all active tracks can be delegated.
      if(['cabin','garden','study','airship','laundry','glasshall','bamboo'].includes(scene.id))return null;
      // The native scene simulation owns proximity, animated source positions,
      // stereo/binaural controls and the recorded cue clock for these voices.
      for(const {item,loop} of s.voices){
        const src=item.src;
        if(!loop.valid()||src.beds.length!==1||src.acc.some(a=>a.play || a.type==='train')||
            (!loop.play && item.def.recording?.oneShot!==false && src.acc.length))return null;
        plan.push({ambient:null,every:0,next:0,steady:false,single:!!loop.single,offset:0});
      }
      return plan;
    }
    for(const {item,loop} of s.voices){
      const d=item.def;
      if(!loop.valid() || (!freeMode() && !d.ambient) || d.id==='footsteps' ||
          d.activeWhen || d.present || d.heatedBy || scene.movingSources?.includes(d.id))return null;
      if(!freeMode() && (item===snowWeather || item===weather && Math.abs(item.level-d.base*item.vol)>.001))return null;
      const entry={ambient:d.ambient?items.indexOf(item):null,every:0,next:0,steady:false,single:false,offset:0};
      if(loop.play){
        // The well uses the animation's cadence. Other non-periodic or
        // interaction-triggered sounds stay with the scene scheduler.
        if(!freeMode() || item.src.acc.length!==1)return null;
        const a=item.src.acc[0];
        if(!Number.isFinite(a.every) || a.every<=0 || a.type==='train')return null;
        entry.every=a.every;entry.next=Math.max(0,a.next-AE.ctx.currentTime);
        entry.steady=!!a.steady;entry.single=loop.single;entry.offset=a.recordingOffset||0;
        if(scene.id==='farm' && d.id==='well'){
          entry.steady=true;entry.every=1.75;entry.next=(.27-fx.farm.wellAge+1.75)%1.75;
        }
      }else if(item.src.acc.some(a=>a.play || d.recording?.oneShot!==false))return null;
      plan.push(entry);
    }
    return plan;
  }
  function tryPark(s,now) {
    if(!window.__desktopMinimized && !desktopWallpaperActive){s.hiddenAt=0;return;}
    if(!s.hiddenAt)s.hiddenAt=now;
    if(s.parking || now-s.hiddenAt<5000)return;
    const plan=backgroundPlan(s);
    if(!plan)return;
    const recipe=captureCurrentRecipe();
    recipe.volume=state.volume;
    for(const it of items)recipe.sounds[it.def.id][1]=it.vol;
    const positions={};
    for(const {loop,offset} of s.voices)if(!loop.play)positions[loop.id]=offset;
    const snapshot={recipe,positions,view3d:!!window.Farm3D?.isEnabled(),tone:state.tone};
    s.parking=true;
    const wall=desktopWallpaperActive;
    if(wall)snapshot.camera=NativeWall.snapshot().camera;
    const controls=wall?s.voices.map(({item,loop},i)=>({
      i,id:item.def.id,cue:!!loop.play,single:!!loop.single,acc:item.src.acc.map(a=>({
        type:a.type,next:Math.max(0,a.next-AE.ctx.currentTime),every:a.every,steady:!!a.steady,recordingOffset:a.recordingOffset
      }))
    })):null;
    (wall?NativeWall.detach(false,controls):Promise.resolve()).then(()=>{
      if(job!==s || wall!==desktopWallpaperActive)throw Error('Scene changed');
      return send('loop_park',{id:s.id,snapshot,plan,phase:time});
    }).catch(()=>{
      if(wall)NativeWall.stop();
      s.parking=false;s.hiddenAt=performance.now();
    });
  }
  let resumeData=null;
  function resumeOffset(id,duration){
    const offset=resumeData?.snapshot.positions[id];
    return offset===undefined?0:(offset+resumeData.elapsed+(performance.now()-resumeData.at)/1000)%duration;
  }
  async function reopen(){
    let data,retired=false;
    try{
      await userRecordingsReady;
      data=await send('loop_resume',{});
      if(!data)throw Error('播放会话已结束');
      serial=data.id;
      data.at=performance.now();
      resumeData=data;
      time=data.time;
      const {recipe,view3d,tone}=data.snapshot;
      applyRecipe(recipe);
      if(tone)state.tone=tone;
      enterWorld({instant:true});
      // Let the session continue until every browser loop has been decoded.
      AE.master.gain.cancelScheduledValues(0);
      AE.master.gain.value=0;
      await Promise.allSettled([...recordingBuffers.values()]);
      await sleep(310);
      AE.setVolume(state.volume,state.muted);
      // Finish the audio crossfade before any expensive GPU/shader setup.
      if(data.id){
        await send('loop_stop',{id:data.id,fade:true});
        retired=true;
      }
      if(view3d && data.snapshot.camera){
        const cfg=data.snapshot.camera;
        await prepareCurrent3d();
        setView3dEnabled(true,true,true);
        await select3dStyle(cfg.mode);
        const {cam,preferredMode,mode,...pose}=cfg;
        Farm3D.setConfig({cam});
        Farm3D.setConfig(pose);
        syncView3dControls();
      }else if(view3d)setView3dEnabled(true,true);
      if(data.wallpaper){
        await send('update_native_wall',{live:null});
        setImmersive(true,false);
        syncDesktopWallpaper(true);
      }
      if(data.shuffle)shuffleMood();
      if(window.__TAURI__)window.__wnLastWake={renderStats:data.snapshot.renderStats,seconds:data.parked,peak:data.peak,elapsed:data.elapsed};
    }catch(err){
      console.warn('恢复后台播放',err);
      if(!AE.ctx)enterWorld({instant:true});
      AE.setVolume(state.volume,state.muted);
    }finally{
      if(data?.id && !retired)await send('loop_stop',{id:data.id,fade:true}).catch(()=>{});
      resumeData=null;
      window.__wnResume=false;
      retryAt=performance.now()+1800;
    }
  }

  function tick() {
    if(!enabled || window.__wnResume)return;
    if(!wanted()){if(job)invalidate();return;}
    const now=performance.now();
    if(!job) {
      if(now>=retryAt) {retryAt=now+2000;start();}
      return;
    }
    const s=job;
    if(s.phase!=='playing')return;
    // Stop the second device stream only after all interactive sounds and
    // reverberation have completed. Synth beds keep their own stream.
    if(!live && !AE.delegated && now-lastEnd>1800 && !AE.recovering) {
      AE.delegated=true;
      AE.ctx.suspend().catch(()=>{AE.delegated=false;});
    }
    // The native worker publishes device time, even when no controls change.
    const clock=s.words[1]/1000;
    if(clock>s.elapsed){s.elapsed=clock;s.sync=now;}
    else if(now-s.sync>2500)return fail(s,Error('原生音频时钟停止'));
    // Single writer. The native reader skips odd/incomplete revisions.
    let dirty=false;
    for(let i=0;i<s.voices.length;i++){
      const v=s.voices[i].item.src?.values;
      const j=2+i*4, a=s.values;
      const level=v?.gain??0,pan=v?.pan??0,air=v?.air??20000,space=v?.space??0;
      if(a[j]===Math.fround(level) && a[j+1]===Math.fround(pan) &&
         a[j+2]===Math.fround(air) && a[j+3]===Math.fround(space))continue;
      if(!dirty){s.words[0]++;dirty=true;}
      a[j]=level;a[j+1]=pan;a[j+2]=air;a[j+3]=space;
    }
    if(dirty)s.words[0]++;
    tryPark(s,now);
  }
  function advanceClock(elapsed) {
    // These deadlines are in AudioContext seconds, which freeze while the
    // device is delegated. Keep scene events on their original schedule.
    if(!AE.delegated || AE.ctx.state!=='suspended')return;
    for(const it of items)if(it.src)for(const cue of it.src.acc)cue.next-=elapsed;
  }
  if(enabled)window.addEventListener('pagehide',()=>{if(!job?.parking)cancelScene();});
  return {cue,watch,tick,reopen,resumeOffset,visibility,volume,advanceClock,invalidate,cancelScene,
    status:()=>({id:job?.id,phase:job?.phase,streams:job?.voices.filter(v=>v.file).length||0,loops:job?.voices.filter(v=>!v.loop.play).length||0,live,delegated:!!AE.delegated})};
})();
