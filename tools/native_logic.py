"""Share scene simulation code with the windowless QuickJS renderer."""
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'src'


def simulation():
    app=(SRC/'60_app.js').read_text('utf8')
    def section(start, end):
        a=app.index(start)
        return app[a:app.index(end,a+1)]
    sprites=(SRC/'10_sprites.js').read_text('utf8')
    parts=['''globalThis.nativeSimulation=(()=>{
    'use strict';
    const playGardenPropSound=()=>{},playCabinPropSound=()=>{},playScenePropSound=()=>{},studyPropRecordings={},gardenPropRecordings={},cabinPropRecordings={};
    const trainVendorDispense=null,auroraDustRecording=null,watermillCogRecording=null; const AE={ctx:null,playPannedAccent(){}},backgroundUpdating=true,desktopWallpaperActive=true;
    class Path2D{addPath(){}moveTo(){} lineTo(){} arc(){} closePath(){} bezierCurveTo(){} quadraticCurveTo(){} rect(){}} const document={hidden:false,createElement(){return {getContext(){return new Proxy({createLinearGradient(){return {addColorStop(){}}},createRadialGradient(){return {addColorStop(){}}},getImageData(){return {data:[]}},createImageData(){return {data:[]}}},{get:(o,k)=>o[k]||(()=>{})})}}}};
    const sprite=rows=>({width:rows[0].length,height:rows.length}),SPR={},petOn={},freeMode=()=>state.mode==='free';
    const state={};
    ''', (SRC/'00_util.js').read_text('utf8'),
        sprites[sprites.index('function townBirdFrames('):sprites.index('const SPR =')]]
    for path in sorted(SRC.glob('*.js')):
        if not ('25_'<=path.name<'58_') or path.name.startswith(('55e_', '55d_','55c_')):
            continue
        parts.append(path.read_text('utf8'))
    parts.extend(['function casterHoverShape(){return null}',section('let scene = null','function setSourceVolume('),
                  section('function makePet(','function setActive('),
                  section('function activePet()', 'function setPetOn('),
                  section('function petRenderPose(', 'function petBox('),
                  section('function playFarmAccent(', 'function drawFarmSplashes('),
                  section('function update(dt)', 'function updateTip('),
                  section('function collectFarm3dPets()', 'function syncView3dControls('),
                  (ROOT/'src-tauri/src/native_motion.js').read_text('utf8'), '})();'])
    return '\n'.join(parts).replace("AE.ctx.currentTime", "time")


if __name__=='__main__':
    (ROOT/'tools/out/gles/logic.js').write_text(simulation(),'utf8')










