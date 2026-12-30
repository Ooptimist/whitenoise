// The desktop child stays hidden until the native renderer presents a complete
// frame. On failure, the original WebGL context keeps the same camera and mix.
const NativeWall=(()=>{
  const invoke=window.__TAURI__?.core?.invoke;
  let current=null,blocked=null;
  const active=()=>!!current?.ready && desktopWallpaperActive;
  function stop(error){
    const old=current;
    current=null;
    if(!old)return;
    if(error)blocked=old.scene;
    if(error)console.warn('原生壁纸恢复兼容渲染',error);
    clearTimeout(old.timer);
    invoke('update_native_wall',{live:null}).catch(()=>{});
    if(old.ready){
      window.Farm3D?.setPaused(playbackHidden(),playbackHidden());
      NativeLoops.visibility();
    }
  }
  window.addEventListener('nativewallfailed',e=>stop(e.detail));
  function reset(){blocked=null;stop();}
  function request(){
    if(!invoke || !desktopWallpaperActive || current || !window.Farm3D?.isEnabled() ||
        blocked===scene.id || fpsMode==="audio" || savingPower() && !idleRate || !window.Farm3D.nativeTransfer)return;
    const job=current={scene:scene.id,ready:false};
    job.timer=setTimeout(()=>start(job),1400);
  }
  async function start(job){
    if(job!==current)return;
    if(!desktopWallpaperActive || !Farm3D.isEnabled() || scene.id!==job.scene)return stop();
    if(pendingStyle || window.__wnResume){job.timer=setTimeout(()=>start(job),700);return;}
    try{
      const engine=window.Farm3D;
      const rect=view3d.getBoundingClientRect();
      const bounds=[rect.x,rect.y,rect.width,rect.height].map(x=>Math.round(x*devicePixelRatio));
      const fps=effectiveTargetFps() || (savingPower()?idleRate:fpsMode==='30'?30:fpsMode==='high'?240:60);
      if(playbackHidden()){
        engine.setPaused(false);
        engine.renderAt(performance.now(),!savingPower()?Infinity:idleRate===24?1600*900:1280*720);
        engine.setPaused(true);
      }
      job.cfg=engine.getConfig();
      job.packet=await engine.nativeTransfer(savingPower(),data=>{
        if(current!==job)throw Error('已退出动态壁纸');
        return data instanceof Uint8Array?invoke('native_wall_image',data):
          invoke('start_native_wall',{config:{...data,bounds,fps}});
      });
      if(current!==job)return;
      await invoke('present_native_wall');
      if(current!==job)return;
      job.ready=true;
      job.since=performance.now();
      engine.setPaused(true,true);
      NativeLoops.visibility();
      job.timer=setTimeout(trySilent,3200);
    }catch(e){if(current===job)stop(e);}
  }
  function snapshot(){
    const recipe=captureCurrentRecipe();
    recipe.volume=state.volume;
    for(const it of items)recipe.sounds[it.def.id][1]=it.vol;
    return {recipe,positions:{},view3d:true,tone:state.tone,camera:current.cfg};
  }
  // Avoid serializing DOM, AudioNodes, canvas layers and circular references.
  function motion(){
    const simple=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>
      typeof v==='number'&&Number.isFinite(v)||typeof v==='string'||typeof v==='boolean'));
    return {state:{...simple(state),ear:{...state.ear}},time,cover:fx.snowCover,rainI:fx.rainI,
      environment:simple(fx.environment||{}),
      orbit:fx.environment?.orbit && simple(fx.environment.orbit),
      frames:Object.fromEntries(Object.entries(SPR).filter(([,v])=>Array.isArray(v)).map(([k,a])=>[k,a.length])),
      pets:pets.map(p=>({...simple(p),target:p.target&&{x:p.target.x,y:p.target.y}})),
      items:items.map(it=>({...simple(it),npcs:it.npcs.map(n=>({...simple(n),area:n.area}))})),decors:decorState.items.map(simple)};
  }
  function canDetach(){
    return active() && !current.detaching && !current.failed && performance.now()-current.since>=3000 &&
      !document.querySelector('dialog[open]') && !window.wnUpdateInProgress?.() && !window.__wnResume;
  }
  async function detach(silent,controls=null){
    const job=current;
    job.detaching=true;
    try{
      await invoke('detach_native_wall',{motion:{...motion(),controls},silent:silent?snapshot():null,phase:time});
      if(current!==job)throw Error('壁纸已切换');
    }catch(err){
      job.failed=true;job.detaching=false;
      throw err;
    }
  }
  function trySilent(){
    if(canDetach() && (state.muted||!state.volume||!items.some(it=>it.on)))
      detach(true).catch(e=>console.warn('保留交互声音调度',e));
  }
  function update(data){
    const job=current;
    if(!active()||job.detaching)return;
    if(scene.id!==job.scene || data.festival!==job.packet.live.festival){
      stop();request();return;
    }
    if(!job.sending){
      job.sending=true;
      invoke('update_native_wall',{live:data}).catch(e=>{if(current===job)stop(e);}).finally(()=>job.sending=false);
    }
    trySilent();
  }
  return {request,reset,stop,active,update,canDetach,detach,snapshot};
})();
