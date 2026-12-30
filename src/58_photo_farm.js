const forestPanoramaGLSL = `
      vec2 uv=vec2(.63+atan(dir.x,-dir.z)/6.283185,.50-asin(clamp(dir.y,-1.,1.))/3.14159);
      vec3 env=textureLod(uForest,uv,.14).rgb;
      float fog=smoothstep(.13,.92,dot(env,vec3(.28,.57,.15)));
      env=mix(env,vec3(.68,.75,.86)*fog+.07,uSnowMix*.74);
      env*=mix(vec3(.92,1.,1.),vec3(.92,.72,.57),smoothstep(.05,.7,uWinGlow));
      env=mix(env,env.bgr*vec3(.32,.31,.25),smoothstep(.72,1.,uWinGlow));
      return mix(env,uSkyBot,.14+uRainOn*.17)*uBright;
`;

function createSceneSky(gl, {linkDeferred,verifyProg,uLoc}, environment, sea, bind) {
  const sky = linkDeferred(`#version 300 es
    out vec2 ray;
    void main(){
      ray=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(ray,.99999,1.);
    }`,`#version 300 es
    precision highp float;
    uniform mat4 uV;
    uniform vec2 uFrustum;
    uniform sampler2D uNoise;
    in vec2 ray;
    layout(location=0) out vec4 color;
    layout(location=1) out vec4 meta;
    ${environment}
    void main() {
      vec3 dir=normalize(transpose(mat3(uV))*vec3(ray*uFrustum,-1.));
      color=vec4(forest(dir),1.);
      meta=vec4(.5,.5,1.,1.);
    }`);
  verifyProg(sky);
  function background(applyCommon,L,frustum) {
      gl.useProgram(sky);
      applyCommon(sky);
      if (bind) bind(sky);
      gl.uniform3fv(uLoc(sky,'uSkyBot'),L.skyBot);
      gl.uniform2fv(uLoc(sky,'uFrustum'),frustum);
      if(sea) gl.uniform1i(uLoc(sky,'uNoise'),4);
      gl.drawArrays(gl.TRIANGLES,0,3);
  }
  background.dispose = () => gl.deleteProgram(sky);
  return background;
}

// Bucket the packed mesh once, leaving the complete index buffer available
// for sun shadows. Keep each tree together and use 4 m cells for the meadow.
function photoDrawRanges(points, indices, treeLimit) {
  const xyz = new Int16Array(points.buffer, points.byteOffset, points.length / 2);
  const signed = new Int8Array(points.buffer, points.byteOffset, points.length);
  const groups = new Map();
  const moving = -1000000;
  const keys = new Int32Array(indices.length / 3);
  for (let i=0; i<indices.length; i+=3) {
    const first = indices[i]*6;
    const pivot = xyz[first+5] & 65535;
    // Negative cell keys cannot collide with the unsigned tree IDs.
    const kind = points[first*2+9];
    const key = (kind>=25 && kind!==41) || kind===14 || kind===8 || kind===5 ? moving :
      pivot || (-1 - ((xyz[first]+32768) >> 11)*32 - ((xyz[first+2]+32768) >> 11));
    let cell = groups.get(key);
    if (!cell) {
      cell = {x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity,
        treeX: signed[first*2+10]*.25, treeZ: signed[first*2+11]*.25, count:0};
      groups.set(key,cell);
    }
    keys[i/3] = key;
    cell.count += 3;
    for (let j=i; j<i+3; j++) {
      const v=indices[j]*6, x=xyz[v]*.002, y=xyz[v+1]*.002, z=xyz[v+2]*.002;
      cell.x0=Math.min(cell.x0,x); cell.x1=Math.max(cell.x1,x);
      cell.y0=Math.min(cell.y0,y); cell.y1=Math.max(cell.y1,y);
      cell.z0=Math.min(cell.z0,z); cell.z1=Math.max(cell.z1,z);
    }
  }
  const cells = Array.from(groups.values());
  let offset=0;
  for (const cell of cells) {
    // Conservative margin for the vertex shader's wind and chime displacement.
    cell.x0-=.4; cell.x1+=.4;
    cell.start=cell.cursor=offset;
    offset+=cell.count;
  }
  const sorted = new Uint32Array(indices.length);
  for (let i=0; i<indices.length; i+=3) {
    const cell=groups.get(keys[i/3]);
    sorted[cell.cursor++]=indices[i];
    sorted[cell.cursor++]=indices[i+1];
    sorted[cell.cursor++]=indices[i+2];
  }
  indices.set(sorted);
  return makePhotoDraw(cells,groups.get(moving),treeLimit);
}

function makePhotoDraw(cells,moving,treeLimit) {
  // Reject only boxes completely outside a clip plane. Adjacent visible
  // ranges share a draw call, even on WebGL implementations without multi-draw.
  function visible(c,m) {
    for (let axis=0; axis<3; axis++) {
      for (let s=-1; s<=1; s+=2) {
        const x=m[3]+s*m[axis], y=m[7]+s*m[axis+4], z=m[11]+s*m[axis+8];
        if (x*(x>0?c.x1:c.x0)+y*(y>0?c.y1:c.y0)+z*(z>0?c.z1:c.z0)+m[15]+s*m[axis+12]<0) return false;
      }
    }
    return true;
  }
  return function draw(gl, vp, view, layer='all') {
    if (layer==='moving') {
      if (moving) gl.drawElements(gl.TRIANGLES,moving.count,gl.UNSIGNED_INT,moving.start*4);
      return;
    }
    const norm=Math.hypot(view[2],view[10]);
    let start=0, count=0;
    for (const c of cells) {
      if (layer==='still' && c===moving) continue;
      if (c!==moving && (c.treeX*view[2]+c.treeZ*view[10] > (treeLimit+.001)*norm || !visible(c,vp))) continue;
      if (start+count!==c.start) {
        if (count) gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,start*4);
        start=c.start;
        count=0;
      }
      count+=c.count;
    }
    if (count) gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,start*4);
  };
}

// Retain the depth and normal attachments as well as color. Live pets, rain
// and fire must still test against the walls, path and every blade of grass.
function clearSceneTargets(gl) {
  gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]);
  gl.clearBufferfv(gl.COLOR,1,[.5,.5,1,1]);
  gl.clearBufferfi(gl.DEPTH_STENCIL,0,1,0);
}

function createPhotoBackdrop(gl,w,h) {
  const buffer=gl.createFramebuffer(), targets=[];
  const colors=[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1];
  gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
  for (const attachment of [...colors,gl.DEPTH_STENCIL_ATTACHMENT]) {
    const target=gl.createRenderbuffer();
    targets.push(target);
    gl.bindRenderbuffer(gl.RENDERBUFFER,target);
    gl.renderbufferStorage(gl.RENDERBUFFER,attachment===gl.DEPTH_STENCIL_ATTACHMENT?gl.DEPTH24_STENCIL8:gl.RGBA8,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attachment,gl.RENDERBUFFER,target);
  }
  gl.drawBuffers(colors);
  const ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  return {
    w,h,buffer,ready,key:null,
    restore(fbo) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,buffer);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo);
      gl.readBuffer(colors[0]);
      gl.drawBuffers([colors[0]]);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
      gl.readBuffer(colors[1]);
      gl.drawBuffers([gl.NONE,colors[1]]);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.drawBuffers(colors);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    },
    dispose() {
      gl.deleteFramebuffer(buffer);
      for (const target of targets) gl.deleteRenderbuffer(target);
    }
  };
}

// The bake is bound to the exact exported mesh, including triangle order.
async function attachFarmLight(points, indices, checksum, path, native) {
  const blob = native ? null : await farmBlob(path);
  const bytes = native || await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [magic, crc, w, h, count, corners] = new Uint32Array(bytes,0,6);
  const offset = 24 + count*8 + corners*4;
  if (magic!==0x31304947 || crc!==checksum || w!==1024 || h!==2048 ||
      !count || count>corners || corners>indices.length || corners%3 || offset+w*h*2!==bytes.byteLength)
    throw new Error('场景光照贴图与模型不匹配');
  const sources = new Uint32Array(bytes,24,count);
  const uv = new Uint32Array(bytes,24+count*4,count);
  const delta = new Uint32Array(bytes,24+count*8,corners);
  const start = points.length/12;
  const expanded = new Uint32Array((start+count)*3);
  expanded.set(new Uint32Array(points.buffer,points.byteOffset,start*3));
  const lightUV = new Uint32Array(start+count);
  lightUV.set(uv,start);
  for (let i=0;i<count;i++) {
    const src=sources[i]*3, dst=(start+i)*3;
    if (src>=start*3) throw new Error('场景光照顶点越界');
    for (let j=0;j<3;j++) expanded[dst+j]=expanded[src+j];
  }
  let id=0;
  for (let i=0;i<corners;i++) {
    id=(id+delta[i])>>>0;
    if (id>=count || sources[id]!==indices[i]) throw new Error('场景光照面索引错误');
    indices[i]=start+id;
  }
  return {points:new Uint8Array(expanded.buffer),indices,lightUV,light:new Uint8Array(bytes,offset)};
}

// 独立的林间实景材质。贴图顺序见 tools/pack_farm_materials.py。
async function loadFarmMaterials(gl, selected = null) {
  const blob = await farmBlob('photo.materials');
  const data = new DataView(await blob.arrayBuffer());
  if (data.getUint32(0) !== 0x50425231) throw new Error('Invalid PBR archive');
  const layers = gl.createTexture();
  const options = {colorSpaceConversion:'none', premultiplyAlpha:'premultiply'};
  // Upload one decoded layer at a time, never hold 18 RGBA bitmaps at once.
  // Keep original 1K details (notably the leaf alpha masks).
  let cursor = 4;
  try {
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,layers);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY,11,gl.RGBA8,1024,1024,selected?.length ?? 17);
    for (let i=0; i<17; i++) {
      const size = data.getUint32(cursor,true);
      cursor += 4;
      const slot = selected ? selected.indexOf(i) : i;
      if (slot < 0) { cursor += size; continue; }
      const image = await createImageBitmap(blob.slice(cursor,cursor+size,'image/webp'),options);
      try {
        if (image.width!==1024 || image.height!==1024) throw new Error('Invalid texture dimensions');
        gl.bindTexture(gl.TEXTURE_2D_ARRAY,layers);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,slot,1024,1024,1,gl.RGBA,gl.UNSIGNED_BYTE,image);
      } finally { image.close(); }
      cursor += size;
    }
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    const size=data.getUint32(cursor,true);
    if (cursor+4+size!==blob.size) throw new Error('Invalid panorama size');
    return {layers, forest:blob.slice(cursor+4,blob.size,'image/webp')};
  } catch (error) {
    gl.deleteTexture(layers);
    throw error;
  }
}

// The three forest skies and town window reflections use the panorama. Keep it compressed
// for every other map and coalesce simultaneous requests.
async function ensureForest(gl, scans, scene) {
  if (!['farm','camp','garden','town'].includes(scene)) return;
  scans.pending ??= createImageBitmap(scans.forest,
    {colorSpaceConversion:'none', premultiplyAlpha:'premultiply'}).then(image=>{
    try {
      if (image.width!==4096 || image.height!==2048) throw new Error('Invalid panorama dimensions');
      scans.pano=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,scans.pano);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    } finally { image.close(); }
  }).catch(error=>{scans.pending=null;throw error;});
  await scans.pending;
}

function createFarmMaterials(gl, {layers,pano}, {linkDeferred, verifyProg, uLoc}, light, scene) {
  const town=scene==='town', sea=scene==='sea', cabin=scene==='cabin', garden=scene==='garden';
  const cutout = `
    ${garden ? sakuraGLSL : ''}
    uniform highp sampler2DArray uMaterials;
    bool plant(int k) {return k==3 || k==7 || k==12;}
    vec4 leaf(vec2 coord,int k) {
      return texture(uMaterials,vec3(coord,k==3?14.:k==7?15.:16.),k==12?-1.85:-.72);
    }
  `;
  const depthFS = `#version 300 es
    precision highp float;
    flat in int kind;
    in vec3 albedo;
    ${cutout}
    void main(){
      ${garden ? 'if(kind==23)cherrySpray(albedo);' : ''}
      if(kind>=25 || kind==14 || (plant(kind) && leaf(albedo.xy,kind).a<.36)) discard;
    }`;

  // The panorama is sampled in the camera's world direction. Foreground
  // geometry and the depth buffer remain live during pan, dolly and zoom.
  const environment = `
    uniform sampler2D uForest;
    uniform vec3 uSkyBot;
    uniform float uWinGlow,uRainOn,uSnowMix,uBright;
    const bool camp = ${scene==='camp' ? 'true' : 'false'};
    const bool street = ${town ? 'true' : 'false'};
    ${sea ? coastSkyGLSL : ''}
    vec3 forest(vec3 dir) {
      ${sea ? 'return coastSky(dir);' : ''}
      if(street || ${cabin}) {
        float horizon=smoothstep(-.07,.57,dir.y);
        vec3 top=mix(vec3(.36,.61,.82),vec3(.087,.11,.204),uWinGlow);
        top=mix(top,vec3(.46,.53,.596)*(1.-.77*uWinGlow),.8*uRainOn);
        vec3 sky=mix(uSkyBot,top,horizon);
        float haze=sin(dir.x*9.+dir.z*4.)*.03+sin(dir.z*22.+dir.y*54.)*.017;
        return (sky+haze*(1.-uWinGlow))*uBright;
      }
      ${forestPanoramaGLSL}
    }
  `;
  const background=createSceneSky(gl,{linkDeferred,verifyProg,uLoc},environment,sea,bind);
  const atlas = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,atlas);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RG8,1024,2048);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1024,2048,gl.RG,gl.UNSIGNED_BYTE,light);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const fs = `#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 world,albedo;
    in vec2 bakedUV;
    uniform highp sampler2D uBaked;
    flat in int kind;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    uniform mat4 uV,uLight;
    uniform sampler2DShadow uDepth;
    uniform sampler2D uNoise;
    uniform vec3 uEye,uSunDir,uSunCol,uSkyCol,uGroundCol,uFirePos,uLanternPos,uGrassTint,uLeafTint;
    uniform float uTime,uFireStr,uLanternStr;
    ${cutout}
    ${environment}
    ${sea ? coastSurfaceGLSL : ''}
    ${cabin ? cabinLightGLSL : ''}
    ${garden ? gardenSurfaceGLSL : ''}
    float grain(vec2 p){return texture(uNoise,p).r;}
    float lighting(vec3 n) {
      vec3 p=(uLight*vec4(world+n*.019,1.)).xyz*.5+.5;
      float edge=max(abs(p.x-.5),abs(p.y-.5));
      if(edge>.498) return .62;
      p.z-=.00028;
      // Four rotated, bilinear comparison taps for the moving sun only.
      vec3 r=vec3(.00062,.00024,0.), t=vec3(-r.y,r.x,0.);
      float sum=texture(uDepth,p+r)+texture(uDepth,p-r)+texture(uDepth,p+t)+texture(uDepth,p-t);
      return mix(sum*.25,.62,smoothstep(.405,.498,edge));
    }
    float lamp(vec3 p,vec3 n) {
      vec3 l=p-world;
      return (.13+.87*max(0.,dot(normalize(l),n)))/(.49+dot(l,l));
    }
    // Project on the dominant plane. Rebuild the tangent frame in world
    // space so normal maps stay attached as the camera orbits.
    void scan(int id,vec2 uv,vec3 tangent,vec3 bitangent,inout vec3 n,out vec3 c,out float rough,float relief){
      vec3 m=texture(uMaterials,vec3(uv,float(id*2+1))).rgb;
      c=texture(uMaterials,vec3(uv,float(id*2))).rgb;
      rough=clamp(m.b,.19,.98);
      vec2 slope=(m.xy*2.-1.)*relief;
      n=normalize(n+slope.x*tangent-slope.y*bitangent);
    }
    vec3 film(vec3 radiance) {
      vec3 x=max(vec3(0.),radiance*uBright);
      return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(.4545));
    }
    void main(){
      vec3 face=normalize(cross(dFdx(world),dFdy(world)));
      vec3 n=face, a=abs(face), eye=normalize(uEye-world);
      float viewZ=-(uV*vec4(world,1.)).z;
      outMeta=vec4(mat3(uV)*n*.5+.5,clamp(viewZ/86.,0.,1.));
      bool vegetation=plant(kind);
      ${garden ? `
      if(kind==30){outColor=vec4(gardenWater(normalize(uEye-world)),1.);return;}
      if(kind>=48 && kind<=50) {
        vec3 fish=mix(albedo,vec3(.117,.419,.428),.216);
        outColor=vec4(fish*(1.-.744*uWinGlow)*uBright,1.);return;
      }` : ''}
      if (kind==31) {
        if(uFireStr<.01 || albedo.b>${cabin ? '.68' : '.91'}) discard;
        outColor=vec4(1.,.76-.61*albedo.b,.05,1.);
        return;
      }
      ${sea ? `if(kind==30){outColor=vec4(seaSurface(eye),1.);return;}
      if(kind==32){outColor=vec4(beaconGlass(),1.);return;}` : ''}
      if(kind==30) {
        // Advect two fields at different speeds, then sample the reflected forest.
        vec2 uv=world.xz*vec2(.37,1.51);
        float flow=grain(uv-vec2(uTime*.31,.0))-.5;
        float eddy=grain(uv*1.86+vec2(-uTime*.51,flow*.37+uTime*.114))-.5;
        vec3 normal=normalize(vec3(flow*.28+eddy*.19,1.,eddy*.44+flow*.21));
        vec3 dir=reflect(-eye,normal);
        vec3 reflected=forest(dir);
        float fresnel=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
        float glint=smoothstep(.979,.999,dot(dir,normalize(uSunDir)));
        vec3 water=mix(vec3(.016,.069,.076)*(1.+flow),reflected*reflected,.21+.52*fresnel);
        water*=1.-.66*uWinGlow;
        water+=vec3(1.,.91,.69)*glint*(1.-.97*uRainOn)*(1.-uWinGlow);
        float shimmer=pow(max(0.,.5+flow+.74*eddy),3.);
        vec2 across=normalize(vec2(eye.z,-eye.x));
        float fireLine=dot(world.xz-uFirePos.xz,across);
        float first=dot(world.xz-uLanternPos.xz,across);
        float second=dot(world.xz-vec2(5.5,3.205),across);
        float highlight=uFireStr*exp(-abs(fireLine+eddy*2.21)*1.65)
                       +.32*uLanternStr*exp(-min(abs(first+eddy),abs(second+eddy))*2.68);
        water+=vec3(1.,.387,.071)*shimmer*highlight*smoothstep(.05,.65,eye.z);
        water+=vec3(.086,.132,.131)*smoothstep(.26,.51,abs(eddy+flow))*(1.-.68*uWinGlow);
        outColor=vec4(film(water),1.);
        return;
      }
      if(kind==14){
        if(uFireStr<.01) discard;
        vec2 f=vec2(albedo.x-.5,1.-albedo.y);
        float r=grain(vec2(f.x*.74,f.y*.45-uTime*.48)+albedo.z);
        f.x+=.19*f.y*sin(f.y*6.-uTime*4.+albedo.z*45.);
        float heat=1.16-abs(f.x)*1.96-f.y*.88+(r-.53)*.89;
        if(heat<.28)discard;
        outColor=vec4(1.,smoothstep(.16,.71,heat),smoothstep(.58,.94,heat)*.78,1.);
        return;
      }
      vec3 t=vec3(1,0,0), b=vec3(0,-1,0);
      if(a.y>max(a.x,a.z))b=vec3(0,0,1);
      else if(a.x>a.z)t=vec3(0,0,1);
      vec2 plane=vec2(dot(t,world),dot(b,world));
      float variance=grain(plane*.079);
      vec3 c=albedo;
      float rough=.76;
      float distanceXZ=length(world.xz);
      ${cabin ? `
      if(kind==40 || kind==42) {
        float power=kind==40 ? uCabinState.z : min(1.,uFireStr);
        outColor=vec4(mix(vec3(.106,.052,.024),albedo*vec3(1.36,1.04,.86),power),1.);
        return;
      }
      if(kind==20 || kind==23 || kind==41 || kind==37) {
        float thread=grain(plane*vec2(2.52,6.6));
        c*=.804+.173*variance+.243*thread;
        rough=.926;
      }` : ''}
      if(vegetation) {
        vec4 stamp=leaf(albedo.xy,kind);
        if(stamp.a<(kind==12?.44:.37)) discard;
        c=stamp.rgb/max(.24,stamp.a)*(.58+albedo.z*.49);
        c=mix(c,vec3(dot(c,vec3(.33,.5,.17))),.21);
        if(kind==12) c*=vec3(.87,.89,.95);
        else if(kind==7) c*=vec3(.51,.64,.66);
        c*=mix(uLeafTint,uGrassTint,kind==12?1.:.05);
        if(kind==12) {
          float baseHeight=world.y+0.024;
          c=mix(c,vec3(.30,.34,.164),.23)*(.73+variance*.52);
          c*=mix(.63,1.19,smoothstep(.01,.21,baseHeight));
        }
        if(kind==3) c*=vec3(.92,.84,.88);
        n=normalize(mix(face,vec3(0,1,0),kind==12?.86:.62));
      ${garden ? `
      } else if(kind==21) {
        c=rakedSand(grain(plane*2.));
        rough=.92;
      } else if(kind==23) {
        c=cherrySpray(albedo);
        n=normalize(mix(face,vec3(0,1,0),.75));
        rough=.96;
      } else if(kind==22 || kind==24) {
        vec3 lampColor=kind==24 ? vec3(1.,.716,.375) : vec3(1.,.542,.176);
        outColor=vec4(mix(albedo*(.81+.131*variance),lampColor,.13+.87*uWinGlow)*uBright,1.);
        return;
      ` : ''}
      } else if(${sea} && kind==23) {
        float fines=grain(plane*1.81)-.5;
        float ridges=sin(world.z*28.+world.x*5.6+variance*17.);
        float damp=1.-smoothstep(-1.58,.177,world.z+variance*.47);
        c=albedo*(.84+.29*variance+.34*fines+.022*ridges)*(1.-.31*damp);
        n=normalize(n+vec3(.084*fines,0.,.043*ridges));
        rough=mix(.87,.29,damp);
      } else if(${sea} && (kind==20 || kind==21)) {
        vec3 stucco;
        scan(3,plane*.526,t,b,n,stucco,rough,kind==21?.23:.086);
        c=albedo*mix(vec3(1.),stucco*1.44,kind==21?.32:.11)*(.92+.19*variance);
        rough=kind==21?.76:.46;
      } else if(camp && kind==20) {
        vec3 fabric;
        scan(3,plane*.88,t,b,n,fabric,rough,.255);
        float weave=grain(plane*vec2(1.01,7.76));
        c=albedo*(.72+.21*variance+.31*weave)*mix(vec3(1.),fabric*1.56,.255);
        rough=.728;
      } else if(kind==21 || kind==23 || (street && kind==20)) {
        bool road=kind==23;
        bool paint=kind==20;
        vec3 tex;
        scan(paint?3:1,plane*(road?2.24:paint?.53:1.12),t,b,n,tex,rough,road?.39:paint?.135:.48);
        c=albedo*(.79+.37*variance)*mix(vec3(1.),tex*1.85,paint?.14:road?.39:.52);
        if(road) {
          // Staggered granite setts with irregular worn bevels at street level.
          vec2 cobble=world.xz*vec2(2.65,4.84);
          cobble.x+=.5*mod(floor(cobble.y),2.);
          vec2 edge=fract(cobble+.024*(tex.xy-.5))-.5;
          float joint=smoothstep(.422,.505,max(abs(edge.x),abs(edge.y)));
          vec2 cell=floor(cobble);
          float tint=fract(52.982*fract(dot(cell,vec2(.068,.006))));
          c*=mix(.83,1.14,tint)*(1.-.28*joint)*(.76+.36*grain(world.xz*.761));
          n=normalize(n+vec3(edge.x,0,edge.y)*(.037+.34*joint));
        }
        rough=paint?.43:road?.84:.65;
      } else if(kind==2) {
        vec2 uv=world.xz;
        float bend=abs(world.x+6.72-.22*(world.z+3.3)-.55*sin(world.z*.57+1.));
        float trail=(1.-smoothstep(.66,1.33,bend+.49*(variance-.5)))*smoothstep(-4.2,-3.1,world.z);
        trail=max(trail,1.-smoothstep(1.4,2.2,length(world.xz-uFirePos.xz)));
        if(camp) {
          float path=abs(world.x-.58-1.14*sin(-world.z*.52+.04)-.31*sin(world.z*1.1));
          float foot=length(vec2(abs(world.x)-6.5,world.z-2.65));
          trail=max((1.-smoothstep(.51,1.29,path))*(1.-smoothstep(.15,1.37,world.z)),
                    1.-smoothstep(1.21,2.63,length(world.xz-uFirePos.xz)));
          trail=max(trail,1.-smoothstep(.75,1.82,foot));
        } else if(${garden}) trail=0.;
        else trail=max(trail,1.-smoothstep(1.1,1.7,length(world.xz-vec2(.06,-.57))));
        vec3 dirt;
        float r;
        scan(2,uv*.34,t,b,n,c,rough,.72);
        scan(4,uv*.39,t,b,n,dirt,r,.65*trail);
        c=mix(c*vec3(.81,1.03,.84)*uGrassTint,dirt,trail);
        c*=.69+variance*.48;
        c*=mix(.78,1.24,grain(uv*.81));
        rough=mix(rough,r,trail);
      } else if(kind==1 || kind==13) {
        bool bark=kind==13;
        bool horizontal=!bark && (a.y>.59 || (abs(world.y-3.23)<.1 || abs(world.y-.47)<.09));
        if(${cabin})horizontal=!bark && a.y<.59;
        if(horizontal){vec3 v=t;t=b;b=v;plane=plane.yx;}
        if(${cabin}) plane=plane*vec2(.61,.27)+vec2(.133,.078)*floor(world.y*1.951+max(0.,n.y)*world.z*1.776);
        scan(bark?5:0,plane*(bark?.65:1.06),t,b,n,c,rough,bark?1.1:.67);
        c*=mix(vec3(.73),albedo*1.95,.69);
        if(!bark)c*=vec3(.99,.96,.94);
        if(${cabin}) c=mix(c*vec3(1.19,1.1,1.03),albedo,.31);
      } else if(kind==6) {
        vec2 uv=vec2(plane.x,plane.y-world.y*.46);
        scan(6,uv*.23,t,b,n,c,rough,.56);
        c=mix(c,vec3(.49),.29)*albedo*(street?2.15:1.77)*vec3(.96,1.,1.09);
        c=mix(c,c*vec3(.68,.86,.38),smoothstep(.55,.78,variance)*.76);
      } else if(kind==16 || (kind==0 && albedo.r>.73 && albedo.g>.62 && world.y>1.2)) {
        scan(3,plane*.62,t,b,n,c,rough,1.18);
        c*=street?albedo*1.53:vec3(1.28,1.29,1.37)*(.72+.34*smoothstep(.0,1.6,world.y));
      } else if(kind==0 || kind==9 || kind==19) {
        scan(1,plane*.84,t,b,n,c,rough,.93);
        c=mix(c,vec3(dot(c,vec3(.35,.54,.11))),.66)*1.53;
        c=mix(c,vec3(.46,.439,.412),.3);
        c*=.34+albedo*1.32;
      } else if(${sea} && kind==22) {
        vec3 glass=mix(vec3(.152,.253,.283),uSkyBot*.77,.43);
        vec3 room=vec3(1.,.822,.494)*(.949+.096*variance);
        outColor=vec4(mix(glass,room,smoothstep(.0,.72,uWinGlow))*uBright,1.);
        return;
      } else if(kind==22) {
        outColor=vec4(mix(vec3(.99,.835,.527),vec3(1.,.976,.78),uWinGlow),1.);
        return;
      } else if(street && (kind==4 || kind==24 || kind==28)) {
        vec3 env=forest(reflect(-eye,n));
        float curtain=.5+.5*sin(world.x*37.+sin(world.y*8.)*.53);
        float angle=pow(1.-abs(dot(n,eye)),3.);
        float unit=fract(sin(dot(floor(world.xy*vec2(.42,.45)),vec2(17.72,83.5)))*372.1);
        float glow=kind==24 ? smoothstep(.38,.92,unit) : kind==28?.81:1.;
        float warmth=glow*(.085+.915*uWinGlow);
        vec3 reflected=reflect(-eye,n);
        vec2 uv=vec2(.63+atan(reflected.x,-reflected.z)/6.283185,.5-asin(clamp(reflected.y,-1.,1.))/3.14159);
        vec3 trees=textureLod(uForest,uv,1.45).rgb;
        vec3 pane=mix(env*.55,trees,.61)*(1.-.74*uWinGlow)+vec3(.013,.052,.065);
        float fold=.78+.22*curtain;
        pane*=fold*mix(.7,1.2,smoothstep(.01,2.,mod(world.y,3.)));
        pane+=env*(.064+angle*.46);
        if(kind==4 && world.y<2.45) pane+=vec3(.129,.069,.021)*(.6+variance);
        vec3 room=vec3(1.18,.795,.405)*(.685+.21*curtain+.159*variance);
        room*=.9+.1*cos(2.6*world.x+world.y*1.83);
        outColor=vec4(mix(pane,room,warmth),1.);
        return;
      } else if(kind==4 || kind==10) {
        vec3 reflection=reflect(-eye,n);
        vec3 env=forest(reflection);
        float paneX=abs(abs(world.x+6.64)-2.44);
        float curtain=smoothstep(.32,.55,paneX+.08*sin(world.y*2.))*(.74+.26*cos(plane.x*53.));
        float interior=.88+.12*grain(plane*.95);
        if (kind==4 && paneX<.73 && world.y<2.76) {
          interior*=1.-.35*curtain;
          env=mix(env*vec3(.81,.85,.91),vec3(.8,.74,.64),.36*curtain);
          env*=.52+.48*smoothstep(1.,2.76,world.y);
        }
        vec3 glass=mix(env*.63+vec3(.021,.033,.042),
                      vec3(1.21,.78,.35)*interior,pow(uWinGlow,.72));
        outColor=vec4(glass,1.);
        return;
      } else if(kind==8) rough=.34;
      ${cabin ? `
      if(world.z< -8.96 || world.z>11. || kind==7 || kind==15 || kind==17) {
        outColor=vec4(outdoors(c,n,variance),1.);return;
      }
      bool mapped=bakedUV.y>0.;
      vec2 floorUV=vec2(.5,.75)+world.xz*vec2(1./32.,-1./64.);
      vec2 response=texture(uBaked,mapped?bakedUV:floorUV).rg;
      float cover=mapped?1.:1.-smoothstep(.12,1.4,world.y);
      float ambient=mix(.85,min(1.23,.26+sqrt(response.x)*1.52),cover);
      float roomLamps=cover*response.y*response.y*18.;
      vec3 wood=pow(max(vec3(.001),c),vec3(2.18));
      vec3 room=indoor(wood,n,eye,ambient,roomLamps,kind==24?1.:kind==1?.237:.091);
      outColor=vec4(film(room),1.);return;` : ''}
      float snow=smoothstep(.26,.88,n.y+(variance-.5)*.57)*uSnowMix;
      if(camp && world.y<.615 && abs(abs(world.x)-7.18)<1.49 && world.z<2.08 && world.z>-1.68) snow=0.;
      if((camp || ${sea}) && length(world.xz-uFirePos.xz)<1.17) snow*=1.-min(1.,uFireStr);
      c=mix(c,vec3(.88,.92,.97),snow*.98);
      float wet=uRainOn*smoothstep(-.1,.7,n.y)*(1.-snow);
      c*=1.-.16*wet;
      rough=mix(rough,.17+.15*variance,wet*.81);
      vec3 base=pow(max(c,vec3(.001)),vec3(2.2));
      float vis=lighting(vegetation?vec3(0,1,0):face);
      vec3 light=normalize(uSunDir);
      vec3 h=normalize(eye+light);
      float nl=max(dot(n,light),.0), nv=max(.05,dot(n,eye)), nh=max(0.,dot(n,h));
      float a2=pow(rough,4.);
      float den=nh*nh*(a2-1.)+1.;
      float D=a2/(3.14159*den*den);
      float k=(rough+1.)*(rough+1.)*.125;
      float G=.25/(mix(nv,1.,k)*mix(nl,1.,k));
      float F=.035+.965*pow(1.-max(0.,dot(eye,h)),5.);
      float spec=min(.78,D*G*F);
      float night=smoothstep(.72,1.,uWinGlow);
      vec3 sky=mix(uGroundCol,uSkyCol,.58+.42*n.y);
      // Lower half: per-face UVs. Upper half: meadow in world coordinates.
      // Fade out the ground projection above the grass and beyond the garden.
      bool structure=bakedUV.y>0.;
      vec2 groundUV=vec2(.5,.75)+world.xz*vec2(1./32.,-1./64.);
      float coverage=structure?1.:(1.-smoothstep(.14,1.75,world.y))
                          *(1.-smoothstep(12.,15.9,max(abs(world.x),abs(world.z))));
      vec2 baked=texture(uBaked,structure?bakedUV:groundUV).rg;
      float bounce=structure ? .29+1.18*sqrt(baked.r) : .20+1.04*sqrt(baked.r);
      float ao=mix(1.,min(bounce,1.18),coverage);
      vec3 irradiance=sky*(.69+.53*uRainOn)*ao*mix(1.,.29,night);
      vec3 sun=pow(uSunCol,vec3(1.78))*vis*1.65*(1.-.85*uRainOn)*mix(1.,.36,night);
      if(vegetation) {
        nl=.39+.61*nl;
        spec*=.08;
        irradiance+=vec3(.25,.245,.11)*pow(max(0.,dot(-eye,light)),3.)*vis;
      }
      vec3 radiance=base*irradiance+(base+spec)*sun*nl;
      if(wet>.01 && !vegetation) {
        vec3 reflection=forest(reflect(-eye,n));
        if (street && (kind==23 || kind==21) && n.y>.67) {
          // Reflect the shop fronts and lamp heads across the street plane.
          vec3 ray=reflect(-eye,vec3(0,1,0));
          float shift=(grain(world.xz*vec2(1.62,7.6))-.5)*1.63;
          vec2 shop=world.xy+ray.xy*((-4.76-world.z)/min(-.06,ray.z));
          shop.x+=shift;
          float shopX=min(abs(shop.x+6.47),abs(shop.x-5.96));
          float spill=(1.-smoothstep(1.76,2.86,shopX))*(1.-smoothstep(1.78,3.09,abs(shop.y-1.56)));
          spill*=.51+.48*smoothstep(.35,.89,abs(shopX-.49));
          vec2 post=world.xy+ray.xy*((-2.57-world.z)/min(-.06,ray.z));
          float pole=min(abs(post.x+shift+2.04),abs(post.x+shift-2.295));
          float glow=exp(-pole*3.1-abs(post.y-3.42)*.59);
          float shine=wet*smoothstep(.23,.63,variance)*(.12+.88*uWinGlow);
          radiance+=vec3(.89,.395,.137)*(.31*spill+1.02*glow)*shine*step(ray.z,-.05);
        }
        float puddle=kind==2 ? .065 : .58;
        radiance+=reflection*reflection*(.025+.19*pow(1.-nv,3.))*wet*puddle;
      }
      float lamps=coverage*baked.g*baked.g*24.;
      float warm=(street ? 0. : uFireStr*6.1*lamp(uFirePos+vec3(.0,.34,.0),n))
          +min(9.,lamps)*mix(uWinGlow,uLanternStr,.25);
      if(${sea}) warm+=uLanternStr*1.22*lamp(uLanternPos,n);
      if(camp || ${sea}) warm*=1.-.57*snow;
      radiance+=base*vec3(1.,.365,.084)*warm;
      if(camp && kind==20) {
        float tent=length(vec2(abs(world.x)-7.16,world.z-.48));
        float through=exp(-.61*tent*tent)*smoothstep(.21,.83,world.y);
        radiance+=base*vec3(1.,.48,.168)*through*uWinGlow*1.35;
      }
      ${garden ? `
      if(kind==23) {
        float shade=smoothstep(3.8,8.4,world.y+variance*1.2);
        radiance+=base*mix(vec3(.224,.173,.189),vec3(.126,.079,.114),night);
        radiance*=.68+.35*shade;
        radiance+=base*vec3(.088,.035,.023)*(1.-night);
      }
      float pathLamp=lamp(vec3(-8.964,.581,-2.486),n);
      radiance+=base*vec3(1.,.431,.156)*min(3.,pathLamp*1.71)*uWinGlow;
      radiance+=base*vec3(.025,.036,.061)*night;
      if(kind==21)radiance*=.85;` : ''}
      vec3 color=film(radiance);
      float farSide=max(0.,-dot(world.xz,normalize(uEye.xz)));
      float haze=1.-exp(-max(0.,farSide-5.)*(.041+.036*uRainOn));
      color=mix(color,uSkyBot*uBright,haze*.61);
      float backdrop=smoothstep(13.,24.,distanceXZ)*smoothstep(6.,13.,farSide);
      if(street) backdrop*=.46;
      if(${sea}) backdrop=smoothstep(22.,76.,distanceXZ)*.75;
      if(backdrop>.0)color=mix(color,forest(-eye),backdrop);
      outColor=vec4(color,1.);
    }`;
  function bind(program) {
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,layers);
    gl.uniform1i(uLoc(program,'uMaterials'),5);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D,pano || null);
    gl.uniform1i(uLoc(program,'uForest'),6);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D,atlas);
    gl.uniform1i(uLoc(program,'uBaked'),7);
  }
  return {fs,depthFS,bind,atlas,
    background
  };
}
