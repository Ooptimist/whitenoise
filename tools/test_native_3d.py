"""Render the same camera with native and WebGL2 shadows in a fresh, muted WebView2 profile."""
from pathlib import Path
import argparse
import hashlib
import json
from benchmark_windows import launch
from test_3d_pixels import SCENES


def run(page, root, gpu, started, args):
    errors=[]
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: print(m.type,m.text[:320],flush=True) if m.type in ("error","warning") else None)
    page.locator('#enter').wait_for(state='attached')
    for _ in range(200):
        if page.evaluate("typeof ensureFarm3dLoaded==='function'"):break
        page.wait_for_timeout(100)
    page.evaluate("""async()=>{
        await ensureFarm3dLoaded();
        let seed=51;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        window.requestAnimationFrame=()=>0;
        performance.now=()=>1200;
        view3d.style.cssText='width:800px;height:450px';
        if(!Farm3D.setEnabled(true))throw Error('WebGL 2 required');
        Farm3D.setPaused(false);
    }""")
    scenes = args.scenes or SCENES
    seen = {}
    expected = json.loads(args.compare.read_text('utf8')) if args.compare else None
    for scene in scenes:
        result=page.evaluate("""async id=>{
            Farm3D.setScene(id);
            Farm3D.setConfig({tod:'day'});
            Farm3D.syncFromApp({season:.42,festival:'none',pets:collectFarm3dPets()});
            await Farm3D.loadCourtyard('photo');
            const gl=view3d.getContext('webgl2');
            function frame(tod){
                Farm3D.setConfig({mode:'photo',cam:'persp',tod,res:0});
                // Window focus can change during a long shader compile. A paused
                // renderer would otherwise read the previous map repeatedly.
                Farm3D.setPaused(false);
                Farm3D.renderAt(1200,1280*720);
                const bytes=new Uint8Array(view3d.width*view3d.height*4);
                gl.readPixels(0,0,view3d.width,view3d.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
                if(gl.getError()||gl.isContextLost())throw Error('WebGL error '+id);
                if(!bytes.some((v,i)=>i%4!==3 && v!==0))throw Error('Empty '+id);
                return [view3d.width,view3d.height,view3d.toDataURL()];
            }
            const day=frame('day');
            const first=Farm3D.rendererInfo?.();
            const night=frame('night');
            const second=Farm3D.rendererInfo?.();
            return {first,second,day,night};
        }""",scene)
        seen[scene]={}
        for tod in ('day','night'):
            w,h,png = result[tod]
            assert w >= 320 and h >= 180
            seen[scene][tod]=[w,h,hashlib.sha256(png.encode('ascii')).hexdigest()]
            if expected and seen[scene][tod]!=expected[scene][tod]:
                errors.append((scene,tod,'pixels'))
        if seen[scene]['day']==seen[scene]['night']:
            errors.append((scene,'stale frame'))
        if not args.record and scene in SCENES[:22]:
            if result['first']['mesh']!='native' or result['first']['shadow']!='d3d11' or result['second']['shadow']!='webgl2':
                errors.append((scene,'pass selection',result['first'],result['second']))
        print(scene, result.get('first'), 'matched' if expected and seen[scene]==expected[scene] else 'captured', flush=True)
    if args.record:
        args.record.write_text(json.dumps(seen,indent=2),'utf8')
    assert not errors, errors


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('exe',type=Path)
    parser.add_argument('scenes',nargs='*')
    group=parser.add_mutually_exclusive_group()
    group.add_argument('--record',type=Path,help='Save old build pixel digests')
    group.add_argument('--compare',type=Path,help='Verify native output against old build digests')
    args=parser.parse_args()
    launch(args.exe.resolve(),run,args)
