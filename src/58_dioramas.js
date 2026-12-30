// Additional Blender scenes share the original motion and scene-specific GLSL.
// Static geometry comes first, followed by animated surfaces, then alpha sheets.
// Archive indices sampled by each scene in 58_art_direction.js, including
// shared landscape/waterfront helpers. Generic and festival shaders use
// the complete archive. Preserve RGBA8, alpha, filtering and all 11 mips.
const dioramaScanLayers = {
  study:[0,2,6,10,14], pond:[0,1,2,3,4,5,6,7,10,11,12,13,14,16],
  train:[0,4,6,14,16], space:[6], laundry:[0,2,10,14], bamboo:[0,1,2,6],
  greenhouse:[0,1,14], desert:[0,1,14], hotspring:[0,1,14],
  nightferry:[0,1,2,6,14], deep:[0,1,14], printshop:[0,1,2,6,14],
  karst:[0,1,14], projection:[0,1], weatherstation:[0,2,14],
  watermill:[0,1,2,4,5,8,9,10,14,15], aurora:[0,2,10,15],
  glowgrove:[0,2,4,10], clocktower:[0,6], glasshall:[0,6,14,15],
  kiteroof:[0,2,6,10,14,15]
};
function compactScanShader(source, scene) {
  const layers = dioramaScanLayers[scene];
  if (!layers) return source;
  const slots = Array.from({length:17}, (_,i)=>Math.max(0,layers.indexOf(i)));
  const sampler = 'uniform highp sampler2DArray uScans;';
  return source.replaceAll('texture(uScans,','readMaterial(').replace(sampler, sampler + `
    const int scanSlots[17] = int[17](${slots.join(',')});
    vec3 packedCoord(vec3 p){return vec3(p.xy,float(scanSlots[clamp(int(p.z),0,16)]));}
    vec4 readMaterial(vec3 p){return texture(uScans,packedCoord(p));}
    vec4 readMaterial(vec3 p,float bias){return texture(uScans,packedCoord(p),bias);}
  `);
}

let sceneUploadId = 0;
async function nativeSceneUpload(gl,scene,light) {
  const host=window.chrome?.webview, invoke=window.__TAURI__?.core?.invoke;
  if (!host?.releaseBuffer || !invoke) return null;
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  const renderer=info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
  // Avoid waking a different adapter on hybrid-graphics laptops.
  const device=renderer?.match(/\(0x([\da-f]+)\) Direct3D11/i);
  const adapter=device ? parseInt(device[1],16) : 0;
  const id=++sceneUploadId;
  let buffer,listener,timer;
  try {
    const posted=new Promise((resolve,reject)=>{
      listener=event=>{
        if(event.additionalData?.sceneUpload!==id) return;
        buffer=event.getBuffer();
        resolve();
      };
      host.addEventListener('sharedbufferreceived',listener);
      timer=setTimeout(()=>reject(Error('原生场景加载超时')),15000);
    });
    await Promise.all([posted,invoke('prepare_scene_gpu',{id,scene,adapter,light:adapter ? Array.from(light) : null})]);
    return buffer;
  } catch(error) {
    if(buffer)host.releaseBuffer(buffer);
    console.warn('使用兼容模型加载路径',error);
    return null;
  } finally {
    clearTimeout(timer);
    host.removeEventListener('sharedbufferreceived',listener);
  }
}

async function loadDiorama(gl, scene, sun, dir) {
  const native=await nativeSceneUpload(gl,scene,sun.matrix(dir));
  if(native) {
    try {
      return uploadDiorama(gl,scene,native,sun,dir);
    } finally {
      window.chrome.webview.releaseBuffer(native);
    }
  }
  const blob=await farmBlob(scene+'.dio');
  const {bytes:data}=unpackSceneMesh(await new Response(
    blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return uploadDiorama(gl,scene,data);
}

function uploadDiorama(gl,scene,data,sun,dir) {
  const [magic,vertices,count,fixed,sheets]=new Uint32Array(data,0,5);
  const end=20+vertices*32;
  const depthOffset=end+4*count, hasDepth=sun && data.byteLength===depthOffset+1536*1536*4;
  if (magic!==0x314f4944 || !vertices || !fixed || fixed+sheets>count ||
      fixed%3 || sheets%3 || count%3 || (!hasDepth && depthOffset!==data.byteLength))
    throw new Error('场景网格格式错误 '+scene);
  const indices=new Uint32Array(data,end,count);
  if(!sun)for(let i=0,prev=0;i<count;i++) {
    prev=indices[i]=(indices[i]+prev)>>>0;
    if(prev>=vertices) throw new Error('场景索引错误 '+scene);
  }
  // In space, the final contiguous batches are alternative destinations.
  // Tile row 15 stores their ID; never draw the other seven behind the window.
  let endOpaque=count-sheets;
  const systems=[];
  if(scene==='space'){
    const vertex=new Uint8Array(data,20,vertices*32);
    for(let i=fixed;i<endOpaque;i+=3){
      const pos=indices[i]*32+(sun?4:0);
      if(vertex[pos+17]!==15)continue;
      endOpaque=i;
      for(let j=i;j<count-sheets;j+=3){
        const p=indices[j]*32+(sun?4:0),id=vertex[p+16];
        if(vertex[p+17]!==15||id>7)throw new Error('行星批次无效');
        const range=systems[id]??={offset:j,count:0};
        if(range.offset+range.count!==j)throw new Error('行星网格不连续');
        range.count+=3;
      }
      break;
    }
    if(systems.filter(Boolean).length!==8)throw new Error('行星网格缺失');
  }
  const vao=gl.createVertexArray(), vbo=gl.createBuffer(), ebo=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(data,20,vertices*32),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ebo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  const half=gl.HALF_FLOAT;
  const layout=sun ? [
      [0,4,gl.SHORT,0],[1,4,gl.SHORT,8,true],[2,2,half,16],[3,2,gl.UNSIGNED_BYTE,20],
      [4,1,half,22],[5,1,half,30],[6,4,half,24],[7,1,gl.SHORT,14,true]
    ] : [[0,3,gl.SHORT,0],[1,3,gl.SHORT,6,true],
      [2,2,half,12],[3,2,gl.UNSIGNED_BYTE,16],[4,1,half,18],[5,1,half,20],
      [6,3,half,22],[7,1,gl.SHORT,28,true]];
  for(const [loc,n,type,offset,norm=false] of layout) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,n,type,norm,32,offset);
  }
  gl.bindVertexArray(null);
  // The first four quads are the fixed lancets, before the operable sash.
  // Blend these once over the cached garden, leaving its depth intact.
  const fixedGlass=scene==='glasshall'?4*6:0;
  function drawSheets(offset,size){
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,scene==='glowgrove'?gl.ONE:gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.drawElements(gl.TRIANGLES,size,gl.UNSIGNED_INT,4*offset);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  }
  let cache;
  const model = {
    nativeMesh:!!sun, nativeShadow:false,
    diorama:true, scene, triangles:count/3, vao, fixed,
    releaseBackdrop() { cache?.dispose(); cache=null; },
    dispose() {
      this.releaseBackdrop();
      this.mirror?.dispose();
      this.boatMirror?.dispose();
      this.orbital?.dispose();
      // Only compact arrays belong to this mesh. Generic scans are shared.
      if (this.compactScans) gl.deleteTexture(this.compactScans);
      for (const name of ['prints','lancets','uLimestone','uSurveyMap','uTundra','uMetLabels',
          'uFilms','uPosters','uWoodcuts','uSpecimen','divePrints','signs','cloudSea','roofSky','valley']) {
        if (this[name]) gl.deleteTexture(this[name]);
      }
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(vbo);
      gl.deleteBuffer(ebo);
      if (this.program) gl.deleteProgram(this.program);
      if (this.festivalProgram) gl.deleteProgram(this.festivalProgram);
    },
    draw(key,fbo,w,h,planet) {
      gl.bindVertexArray(vao);
      if(key && (!cache || cache.w!==w || cache.h!==h)) {
        this.releaseBackdrop();
        cache=createPhotoBackdrop(gl,w,h);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      }
      let start=0;
      if(key && cache.ready) {
        if(cache.key!==key) {
          gl.bindFramebuffer(gl.FRAMEBUFFER,cache.buffer);
          clearSceneTargets(gl);
          gl.drawElements(gl.TRIANGLES,fixed,gl.UNSIGNED_INT,0);
          if(fixedGlass)drawSheets(count-sheets,fixedGlass);
          cache.key=key;
        }
        cache.restore(fbo);
        start=fixed;
      } else if (key) clearSceneTargets(gl);
      if(endOpaque>start)gl.drawElements(gl.TRIANGLES,endOpaque-start,gl.UNSIGNED_INT,4*start);
      if(scene==='space'){
        const group=systems[planet];
        gl.drawElements(gl.TRIANGLES,group.count,gl.UNSIGNED_INT,4*group.offset);
      }
      const skip=start?fixedGlass:0;
      if(sheets>skip)drawSheets(count-sheets+skip,sheets-skip);
    }
  };
  if(hasDepth) sun.upload(model,dir,new Uint32Array(data,depthOffset));
  return model;
}

// Reflect the pond once per viewpoint/light change. The ripples and local
// disturbances continue to move without redrawing the banks in the mirror.
function createPondMirror(gl,loc,Mat4,level,vessel=false) {
  const tex=gl.createTexture(), fbo=gl.createFramebuffer(), depth=gl.createRenderbuffer();
  const w=vessel?448:768,h=vessel?252:432,unit=vessel?10:8;
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
  for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR);
  for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  gl.bindRenderbuffer(gl.RENDERBUFFER,null);
  const ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  // Reflect about the water plane of the active scene.
  const mirror=[1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,2*level,0,1];
  let last;
  const renderMirror = (model,VP,key,target,width,height,prog)=>{
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.uniform1i(loc(prog,vessel?'uBoatMirror':'uPondMirror'),unit);
    gl.uniform2f(loc(prog,'uPondResolution'),width,height);
    if(ready && (vessel||key!==last)) {
      gl.bindTexture(gl.TEXTURE_2D,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.viewport(0,0,w,h);
      gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(loc(prog,'uVP'),false,Mat4.mul(VP,mirror));
      gl.uniform1i(loc(prog,'uPondPass'),1);
      gl.frontFace(gl.CW);
      gl.bindVertexArray(model.vao);
      // The skyline is static. Only the boat, buoy and ramp need a fresh reflection.
      const count=model.triangles*3;
      gl.drawElements(gl.TRIANGLES,vessel?count-model.fixed:(model.scene==='nightferry'||model.scene==='karst'||model.scene==='watermill'||model.scene==='aurora')?model.fixed:count,
        gl.UNSIGNED_INT,vessel?model.fixed*4:0);
      gl.frontFace(gl.CCW);
      gl.uniform1i(loc(prog,'uPondPass'),0);
      gl.uniformMatrix4fv(loc(prog,'uVP'),false,VP);
      gl.viewport(0,0,width,height);
      last=key;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.bindTexture(gl.TEXTURE_2D,ready?tex:null);
  };
  renderMirror.dispose = () => {
    gl.deleteFramebuffer(fbo);
    gl.deleteRenderbuffer(depth);
    gl.deleteTexture(tex);
  };
  return renderMirror;
}

// A single depth buffer for all maps. Only update when scene or sunlight changes.
function createDioramaSun(gl,{Mat4,linkDeferred,verifyProg,uLoc}) {
  let depth;
  const fallback=()=>verifyProg(linkDeferred(`#version 300 es
    layout(location=0) in vec3 pos;
    layout(location=4) in float tag;
    uniform mat4 uLight;
    layout(location=3) in vec2 tile;
    uniform bool uRoofScene,uPond,uGrove,uCaravan,uOnsen,uWharf,uAlpine,uMillYard,uFrost,uMushrooms;
    void main(){
      bool solid=uPond && (tag==74.||tag==80.||tag==81.||tag==84.||tag==91.||tag==92.);
      solid=solid||(uGrove && (tag==78.||tag==85.||tag==86.||tag==89.));
      solid=solid||(uMushrooms && (tag==80.||tag==81.||tag==86.||tag==96.));
      solid=solid||(uFrost && ((tag>=80. && tag<=82.)||tag==86.||tag==93.||tag==96.));
      solid=solid||(uMillYard && ((tag>=80. && tag<=84.)||(tag>=86. && tag<=89.)));
      solid=solid||(uAlpine && tag>=80. && tag<=86.);
      solid=solid||(uWharf && tag>=81. && tag<=84.);
      solid=solid||(uOnsen && tag>=80. && tag<=87.);
      solid=solid||(uCaravan && tag>=80. && tag<=92.);
      solid=solid||(uRoofScene && tag>=78. && tag<=100. && tag!=79.);
      bool skip=(uRoofScene && (tag==78. || tile.y==12. || (tile.y==13. && tile.x==3.)))||(tag>=58. && tag<64.)||tag==67.||tag==71.||(tag>=73.&&!solid);
      gl_Position=skip?vec4(2.,2.,2.,1.):uLight*vec4(pos/1024.,1.);
    }`,
    '#version 300 es\nprecision highp float;void main(){}'));
  const size=1536, tex=gl.createTexture(), target=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);
  for(const [k,v] of [[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(!ok) throw new Error('无法创建场景阴影贴图');
  let last,sun,light;
  drawShadow.matrix = dir => {
    const center=[0,2,-2];
    return Mat4.mul(Mat4.ortho(-19,19,-19,19,.1,82),
      Mat4.lookAt(dir.map((v,i)=>v*40+center[i]),center,[0,1,0]));
  };
  drawShadow.upload = (model,dir,data) => {
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,size,size,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,data);
    last=null;
    if(gl.getError()!==gl.NO_ERROR)return;
    light=drawShadow.matrix(dir);
    last=model;
    sun=dir.slice();
    model.nativeShadow=true;
  };
  drawShadow.dispose = () => {
    gl.deleteFramebuffer(target);
    gl.deleteTexture(tex);
    if(depth)gl.deleteProgram(depth);
  };
  return drawShadow;
  function drawShadow(model,dir,fbo,w,h) {
    if(model!==last || dir.some((v,i)=>Math.abs(v-sun[i])>.003)) {
      last=model;
      sun=dir.slice();
      model.nativeShadow=false;
      light=drawShadow.matrix(dir);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.viewport(0,0,size,size);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.CULL_FACE);
      depth ??= fallback();
      gl.useProgram(depth);
      gl.uniform1i(uLoc(depth,'uPond'),model.scene==='pond');
      gl.uniform1i(uLoc(depth,'uGrove'),model.scene==='bamboo');
      gl.uniform1i(uLoc(depth,'uRoofScene'),model.scene==='kiteroof');
      gl.uniform1i(uLoc(depth,'uMushrooms'),model.scene==='glowgrove');
      gl.uniform1i(uLoc(depth,'uFrost'),model.scene==='aurora');
      gl.uniform1i(uLoc(depth,'uMillYard'),model.scene==='watermill');
      gl.uniform1i(uLoc(depth,'uAlpine'),model.scene==='weatherstation');
      gl.uniform1i(uLoc(depth,'uWharf'),model.scene==='nightferry');
      gl.uniform1i(uLoc(depth,'uOnsen'),model.scene==='hotspring');
      gl.uniform1i(uLoc(depth,'uCaravan'),model.scene==='desert');
      gl.uniformMatrix4fv(uLoc(depth,'uLight'),false,light);
      gl.bindVertexArray(model.vao);
      // The canopy and fronds move around their rest pose. Cache its shadow.
      gl.drawElements(gl.TRIANGLES,model.scene==='desert'?model.triangles*3:model.fixed,gl.UNSIGNED_INT,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.viewport(0,0,w,h);
    }
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    return light;
  };
}

const dioramaSurfaceGLSL=`
  uniform highp sampler2DShadow uSceneDepth;
  uniform highp sampler2DArray uScans;
  uniform bool uReal;
  uniform vec3 uCamera;
  uniform mat4 uLight;
  float visibility(vec3 p, vec3 n) {
    vec3 q=(uLight*vec4(p+n*.022,1.)).xyz*.5+.5;
    q.z-=.00026;
    vec3 a=vec3(.00061,.00032,0.), b=vec3(-a.y,a.x,0.);
    float v=texture(uSceneDepth,q+a)+texture(uSceneDepth,q-a)
           +texture(uSceneDepth,q+b)+texture(uSceneDepth,q-b);
    return mix(.19+.2025*v,1.,smoothstep(.43,.49,max(abs(q.x-.5),abs(q.y-.5))));
  }
  // Tile IDs are y*16+x, shared with the palette painted by buildAtlas().
  vec3 finishSurface(int tag,inout vec3 n,inout vec3 base,float sun) {
    int t=int(vTile.x+16.*vTile.y+.5);
    vec3 eye=normalize(uCamera-vWPos);
    bool metal=tag==66||t==8||t==15||t==69||t==132||t==133||t==152||t==158||t==162||
      t==165||t==176||t==197||t==203||t==253;
    bool timber=t==235||t==236||t==97||t==104||t==129||t==131||t==138||
      t==140||t==164||t==124||t==107;
    bool stone=t==238||t==239||t==240||t==179||t==198||t==114||t==123||t==4;
    bool green=t==233||t==112||t==186;
    bool roof=t==117||t==187||t==241||t==242||t==244||t==245;
    bool foliage=t==246||t==247||t==248||t==252||t==137||t==121;
    bool liquid=(tag>=16 && tag<=18)||t==189;
    bool smoothTile=t==199||t==200||t==153||t==163||t==175||t==184;
    bool fabric=t==146||t==167||t==168||t==183||t==160||t==205||t==207||t==100;
    float rough=metal?.29:smoothTile?.31:liquid?.16:.69;
    vec3 a=abs(n);
    vec3 U=a.x>max(a.y,a.z)?vec3(0,0,1):vec3(1,0,0);
    vec3 V=a.y>=max(a.x,a.z)?vec3(0,0,1):vec3(0,1,0);
    vec2 uv=vec2(dot(vFabricPos,U),dot(vFabricPos,V));
    if(tag==58 && t==237) base=vec3(.81,.775,.7);
    if(uReal && tag<60 && tag!=5 && tag!=6 && tag!=7) {
      int layer=timber?0:stone?1:green?2:roof?6:t==91?5:(t==85||t==234)?4:3;
      uv*=timber?vec2(.46,.28):green?.41*vec2(1):stone?vec2(.52):vec2(.73);
      if(timber && a.y>.65) {
        uv=uv.yx;
        uv.x+=.204*floor(vFabricPos.x*1.15);
      }
      if(liquid) uv=uv*vec2(.35,1.22)+vec2(.011,-.024)*uTime;
      vec3 pigment=texture(uScans,vec3(uv,float(2*layer))).rgb;
      vec3 surface=texture(uScans,vec3(uv,float(2*layer+1))).rgb;
      vec2 slope=surface.xy*2.-1.;
      vec3 relief=U*slope.x-V*slope.y;
      n=normalize(n+(relief-n*dot(n,relief))*(stone?.78:timber?.56:green?.91:metal?.063:liquid?.29:.235));
      float micro=dot(pigment,vec3(.28,.58,.14));
      if(timber||green||stone||roof||layer==4||layer==5) {
        vec3 dye=pigment*(timber?2.18:green?2.64:stone?2.29:roof?2.19:2.1);
        base*=clamp(mix(vec3(1.),mix(dye,vec3(dot(dye,vec3(.3,.56,.14))),.48),.74),.45,1.65);
        rough=clamp(surface.b,.26,.94);
      } else if(!liquid) {
        base*=1.+(micro-.59)*(metal?.11:foliage?.35:.36);
      }
      if(fabric) {
        vec2 thread=sin(uv*264.)*(1.-smoothstep(vec2(.004),vec2(.026),fwidth(uv)));
        base*=.98+.052*thread.x*thread.y;
      }
    }
    if(tag==5||tag==6||tag==7) return vec3(0);
    float wet=uRainOn*smoothstep(.38,.91,n.y)*(1.-uSnowMix);
    rough=mix(rough,.21,wet*.65);
    vec3 l=normalize(uSunDir), h=normalize(l+eye);
    float nl=max(dot(n,l),0.), nv=max(dot(n,eye),.001);
    float nh=max(dot(n,h),0.), k=(rough+1.)*(rough+1.)*.125;
    float r4=pow(rough,4.), d=nh*nh*(r4-1.)+1.;
    vec3 F=mix(metal?base*.61:vec3(.035),vec3(1.),pow(max(0.,1.-dot(h,eye)),5.));
    vec3 spec=F*r4/(12.566*d*d*mix(nv,1.,k)*mix(nl,1.,k));
    float edge=pow(1.-min(nv,1.),3.);
    vec3 bounce=mix(uGroundCol,uSkyCol,.5+.5*reflect(-eye,n).y);
    vec3 env=bounce*(metal?.13+.24*edge:liquid?.065+.39*edge:smoothTile?.04+.16*edge:.063*edge);
    if(foliage) env+=base*(.091+.082*max(0.,dot(-eye,l)));
    // Soft pools cast by practical lights, also present when sunlight fades.
    if (uSceneIdx==8 || uSceneIdx==3 || uSceneIdx==4 || uStudy || uSceneIdx==11 || uSceneIdx==1) {
      vec2 point=uStudy?vec2(-.9,-2.3):uSceneIdx==8?vec2(4.9,-5.):vec2(5.45,-6.);
      vec2 delta=vec2(point.x<0.?vWPos.x:abs(vWPos.x),vWPos.z)-point;
      float r2=dot(delta,delta);
      vec3 tint=(uSceneIdx==4 || uSceneIdx==1)?vec3(.79,.927,1.):vec3(1.,.73,.41);
      env+=base*tint*(.058+.52*exp(-r2*.095))*mix(.62,1.,uWinGlow);
    }
    if(uSceneIdx==17) {
      vec2 p=vec2(abs(vWPos.x)-7.55,vWPos.z+1.35);
      env+=base*(vWPos.x<0.?vec3(.95,.34,.09):vec3(.54,.26,.98))*.64*exp(-dot(p,p)*.072);
    }
    return (min(spec,vec3(.58))*uSunCol*sun*nl+env)*uBright*(uReal?1.:.49);
  }
`;
