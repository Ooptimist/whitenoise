"""Validate rain rendering and bounded festival GPU resources in desktop assets."""
import functools
import http.server
import json
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1',0), functools.partial(Handler,directory=str(ROOT/'dist/desktop')))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport={'width':1280,'height':850})
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.add_init_script('''(()=>{
          const fetch=window.fetch;window.fetch=(url,...args)=>String(url).startsWith('http://sound.localhost/')?Promise.reject(new Error('Audio omitted in graphics-only test')):fetch(url,...args);
          window.gpu={buffers:new Set(),vaos:new Set(),textures:new Set(),sizes:new Map(),rain:[],uniforms:{},errors:[]};
          const proto=WebGL2RenderingContext.prototype;
          for(const [kind,key] of [['Buffer','buffers'],['VertexArray','vaos'],['Texture','textures']]){
            const create=proto['create'+kind],destroy=proto['delete'+kind];
            proto['create'+kind]=function(){const value=create.call(this);if(value)gpu[key].add(value);return value};
            proto['delete'+kind]=function(value){gpu[key].delete(value);if(key==='buffers')gpu.sizes.delete(value);return destroy.call(this,value)};
          }
          const bind=proto.bindBuffer,data=proto.bufferData;
          proto.bindBuffer=function(target,value){if(target===this.ARRAY_BUFFER)this.testBoundBuffer=value;return bind.call(this,target,value)};
          proto.bufferData=function(target,value,...rest){if(target===this.ARRAY_BUFFER&&this.testBoundBuffer)gpu.sizes.set(this.testBoundBuffer,typeof value==='number'?value:value.byteLength);return data.call(this,target,value,...rest)};
          const locations=new WeakMap(),get=proto.getUniformLocation,uniform=proto.uniform1f;
          proto.getUniformLocation=function(...args){const value=get.apply(this,args);if(value)locations.set(value,args[1]);return value};
          proto.uniform1f=function(location,value){const name=location&&locations.get(location);if(name)gpu.uniforms[name]=value;return uniform.call(this,location,value)};
          const instanced=proto.drawArraysInstanced;
          proto.drawArraysInstanced=function(mode,first,count,instances){if(mode===this.TRIANGLE_STRIP&&count===4)gpu.rain.push({instances,min:gpu.uniforms.uMinZ,max:gpu.uniforms.uMaxZ,strength:gpu.uniforms.uRainStrength});return instanced.call(this,mode,first,count,instances)};
          const draw=proto.drawArrays;
          proto.drawArrays=function(...args){const value=draw.apply(this,args);if(!this.getParameter(this.FRAMEBUFFER_BINDING)&&args[2]===3){const error=this.getError();if(error)gpu.errors.push(error)}return value};
        })();''')
        page.goto(f'http://127.0.0.1:{server.server_address[1]}/')
        page.locator('#enter').click()
        page.locator('#view3dToggle').click()
        page.wait_for_function('window.Farm3D?.isEnabled()')
        result=page.evaluate('''async()=>{
          state.muted=true;syncMasterVolume();
          Farm3D.setPaused(true);Farm3D.setConfig({res:180,mode:'cuboid',tod:'day'});
          const excluded=new Set(['projection','space','deep','karst','glasshall']);
          const indoor=new Set(['cabin','study','train','laundry','printshop','clocktower','greenhouse']);
          let checks=0;
          for(const s of SCENES){loadScene(s.id);setFestivalMode('off',false);
            for(const mode of ['cuboid','splat'])for(const tod of ['day','night'])for(const strength of [0,1]){
              Farm3D.setConfig({mode,tod});Farm3D.syncFromApp({rainOn:true,rainStrength:strength,snowOn:false,season:1});
              gpu.rain=[];Farm3D.renderOnce();
              if(excluded.has(s.id)){if(gpu.rain.length)throw Error('Indoor rain '+s.id)}
              else {const rain=gpu.rain.at(-1),expected=Math.round(760*(.38+.62*strength)*(indoor.has(s.id)?.5:1));
                if(!rain||rain.instances!==expected||rain.min!==-14.8||rain.max!==(indoor.has(s.id)?-8.65:10.8))throw Error(JSON.stringify({scene:s.id,mode,tod,strength,rain,expected}));}
              if(gpu.errors.length)throw Error('GL errors '+JSON.stringify(gpu.errors));checks++;
              await new Promise(requestAnimationFrame);
            }
          }
          const counts=()=>({buffers:gpu.buffers.size,vaos:gpu.vaos.size,textures:gpu.textures.size,bytes:[...gpu.sizes.values()].reduce((a,b)=>a+b,0)});
          function draw(id,fest){loadScene(id);setFestivalMode(fest,false);syncFarm3dLive();Farm3D.setConfig({mode:'cuboid'});Farm3D.renderOnce();}
          // Pet outfit atlases are intentionally cached once per festival.
          for(const id of ['town','sea'])for(const f of FESTIVAL_DEFS){draw(id,f.id);await new Promise(requestAnimationFrame);}
          draw('town','off');draw('sea','off');const before=counts();let swaps=0;
          for(let cycle=0;cycle<3;cycle++)for(const id of ['town','sea'])for(const f of FESTIVAL_DEFS){draw(id,f.id);swaps++;await new Promise(requestAnimationFrame);}
          draw('town','off');draw('sea','off');const after=counts();
          if(JSON.stringify(before)!==JSON.stringify(after))throw Error(JSON.stringify({before,after}));
          if(gpu.errors.length)throw Error('GL errors '+JSON.stringify(gpu.errors));
          draw('town','christmas');Farm3D.setConfig({tod:'night',bright:1});Farm3D.syncFromApp({rainOn:true,rainStrength:1,snowOn:false,season:1});Farm3D.renderOnce();
          return {rain_checks:checks,festival_swaps:swaps,before,after};
        }''')
        page.screenshot(path=str(ROOT/'tools/out/release-festival-rain.png'))
        assert not errors,errors
        print(json.dumps(result),flush=True)
        print('Passed: rain density and indoor exclusion in all scenes/modes; repeated festival changes release GPU buffers and textures',flush=True)
        browser.close()
finally:
    server.shutdown()
    server.server_close()
