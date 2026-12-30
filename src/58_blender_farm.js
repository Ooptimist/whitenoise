// Both garden styles share a single offline atlas and the same cutout for shadows.
async function loadSakuraTexture(gl) {
  const image=await createImageBitmap(await farmBlob('garden-sakura.webp'),
    {colorSpaceConversion:'none',premultiplyAlpha:'premultiply'});
  try {
    if(image.width!==1024 || image.height!==1024) throw new Error('樱花材质尺寸错误');
    const tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,5);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  } finally {
    image.close();
  }
}

const sakuraGLSL = `
  uniform sampler2D uSakura;
  vec3 cherrySpray(vec3 data) {
    vec4 texel=texture(uSakura,data.xy,-.59);
    if(texel.a<.39) discard;
    vec3 petal=texel.rgb/max(.62,texel.a);
    petal*=vec3(1.,.913,.872);
    return petal*(.61+.534*data.z);
  }
`;

// The cached backdrop supplies the banks. Only water, fish and small moving
// props are resubmitted when the camera is idle.
const gardenSurfaceGLSL = `
  uniform vec4 uGardenState;
  vec3 gardenWater(vec3 eye) {
    bool pond=world.x<.26;
    float time=uTime*(pond?.094:.38*uGardenState.x);
    vec2 s=world.xz*vec2(.648,1.697);
    float wave=texture(uNoise,s-vec2(.0,time)).r-.5;
    float curl=texture(uNoise,s*1.87+vec2(wave*.46,-time*1.67)).r-.5;
    float d=length((world.xz-vec2(2.578,-.78))*vec2(1.,.91));
    float ring=sin(32.*d-uTime*8.)*exp(-2.91*d)*uGardenState.y;
    float f=wave*.68+curl*.52+ring*.55;
    vec3 water=mix(vec3(.063,.209,.207),vec3(.188,.417,.391),.52+f);
    vec3 ray=reflect(-eye,normalize(vec3(wave*.136,1.,curl*.123)));
    vec2 canopy=world.xz+ray.xz*5.76/max(.21,ray.y);
    float leaves=1.-smoothstep(3.46,6.4,length(canopy-vec2(-7.,-3.7))+2.6*f);
    vec3 reflected=mix(uSkyBot,vec3(.81,.47,.555),leaves);
    float bright=.98-.676*uWinGlow;
    vec3 c=mix(water*bright,reflected*bright,.141+.359*pow(1.-eye.y,2.));
    if(pond) {
      vec2 uv=(world.xz-vec2(-4.24,5.53))/vec2(4.21,3.48);
      float shallows=smoothstep(.6,1.03,length(uv)+f*.186);
      c+=vec3(.061,.173,.091)*shallows*bright;
      float shimmer=sin(world.z*29.+wave*13.+time*5.)*.5+.5;
      c+=vec3(.301,.412,.389)*smoothstep(.186,.374,f)*shimmer*bright;
      c+=vec3(.317,.118,.069)*uWinGlow*exp(-2.77*abs(uv.x+.71+wave*.37))*(.31+shimmer);
    }
    float stripe=abs(world.x-3.78+(world.z-.66)*ray.x/max(.3,-ray.z)+f*.91);
    c+=vec3(1.,.552,.174)*uLanternStr*exp(-stripe*2.24)*(.48+f)*step(.66,world.z);
    c+=vec3(.47,.63,.72)*smoothstep(.29,.52,f)*bright;
    return c*uBright;
  }
  vec3 rakedSand(float grain) {
    vec2 p=world.xz;
    float rings=min(length(p-vec2(8.13,4.486)),length(p-vec2(10.817,8.1)));
    float groove=mix(rings,p.y+.123*sin(p.x*1.306),smoothstep(1.71,2.46,rings));
    float line=cos(groove*27.7+grain*.79);
    return albedo*(.899+grain*.186+.113*line/(1.+fwidth(groove)*14.));
  }
`;
const gardenMotionGLSL = `
  uniform vec4 uGardenState, uTube;
  uniform vec4 uKoi[3];
  uniform vec4 uDropAge;
  void gardenMotion() {
    vec3 pivot=vec3(1.54,1.245,-.78);
    vec3 tip=pivot+vec3(uTube.xy,0.)*1.012;
    if(kind==43) {
      world.xy=pivot.xy+mat2(uTube.x,uTube.y,-uTube.y,uTube.x)*(world.xy-pivot.xy);
    } else if(kind==44 || kind==45) {
      bool fill=kind==44;
      if((fill?uTube.z:uTube.w)<.5){world=vec3(0.,-13.,0.);return;}
      vec3 start=fill ? vec3(1.334,2.554,-.78) : tip;
      vec3 end=fill ? tip : vec3(2.674,-.114,-.78);
      world=mix(start,end,world.y)+vec3(world.x,0.,world.z);
    } else if(kind==46) {
      world.x-=.514*(1.-uGardenState.z);
    } else if(kind==47) {
      int slot=clamp(int(floor((world.y-.56)/.109)),0,3);
      float age=uDropAge[slot];
      world.y=4.-9.9*age*age+world.y-.617-float(slot)*.109;
      world.x+=.123;
      if(age>.592 || uGardenState.w<.12)world.y=-13.;
    } else if(kind>=48 && kind<=50) {
      vec4 fish=uKoi[kind-48];
      vec2 body=world.xz;
      body.y+=.23*max(.0,.17-body.x)*sin(body.x*7.4+uTime*4.46+fish.x);
      world.xz=fish.xy+mat2(fish.z,fish.w,-fish.w,fish.z)*body;
      world.y=world.y*.348-.093;
    }
  }
`;

// Cabin shading keeps the snow outdoors. A projected window and movable hearth
// supplement the baked skylight, which does not include the switchable flame.
const cabinLightGLSL = `
  uniform vec4 uCabinState;
  float pool(vec3 pos,vec3 normal) {
    vec3 d=pos-world;
    return (.31+.69*max(0.,dot(normal,normalize(d))))/(.87+dot(d,d));
  }
  float pane(vec3 pos) {
    vec2 p=pos.xy+vec2(-.448,.68)*(pos.z+8.32)-vec2(-5.6,4.366);
    float frame=max(abs(p.x)-3.53*(1.-uCabinState.w),abs(p.y)-2.69);
    float bars=min(abs(abs(p.x)-1.207),abs(p.y-1.367));
    return (1.-smoothstep(-.14,.143,frame))*smoothstep(.0,.221,bars);
  }
  vec3 indoor(vec3 color,vec3 n,vec3 eye,float sky,float lamp,float shine) {
    float night=smoothstep(.72,1.,uWinGlow);
    vec3 window=vec3(-5.6,4.57,-8.32);
    vec3 daylight=mix(vec3(.85,.945,1.07),vec3(.34,.473,.79),night);
    float beam=pane(world)*max(.0,dot(n,normalize(vec3(-.448,.68,-1.))));
    float fill=pool(window,n)*19.*(1.-uCabinState.w);
    float hearth=pool(uFirePos+vec3(.0,.42,.71),n);
    float bulbs=pool(vec3(1.95,2.24,1.54),n)+pool(vec3(-9.19,2.52,1.16),n);
    bulbs+=pool(vec3(-8.52,5.94,-6.57),n)+pool(vec3(-2.68,5.94,-6.57),n);
    bulbs+=pool(vec3(4.1,5.29,-5.46),n)+pool(vec3(8.12,5.31,-5.55),n);
    bulbs+=pool(vec3(sign(world.x)*10.992,5.31,clamp(round(world.z/6.)*6.+.38,-5.76,6.58)),n);
    vec3 warm=vec3(1.,.469,.173);
    vec3 bounce=vec3(.453,.364,.293)*(.95-.63*night)*(.32+.68*sky);
    bounce+=daylight*(beam*(1.52-1.23*night)+.74*fill+.104*sky);
    bounce+=warm*(1.23*bulbs+min(lamp,4.)*.74);
    bounce+=vec3(1.,.297,.052)*uFireStr*hearth*5.52;
    float gloss=pow(max(.0,dot(n,normalize(eye+normalize(uFirePos-world)))),18.);
    float sheen=pow(max(.0,dot(n,normalize(eye+normalize(window-world)))),32.);
    vec3 glint=warm*gloss*hearth*uFireStr*.433+daylight*sheen*fill*.33;
    // Ground the moving furniture without baking the chair in one position.
    if (world.y<.116 && world.z>-.8) {
      vec2 seat=(world.xz-vec2(-1.617,2.494))*vec2(.784,.812);
      vec2 stool=(world.xz-vec2(.36,3.47))*1.68;
      vec2 table=world.xz-vec2(1.62,2.013);
      bounce*=1.-.49*exp(-dot(seat,seat))-.47*exp(-dot(stool,stool))-.34*exp(-dot(table,table));
    }
    return color*bounce+shine*glint;
  }
  vec3 outdoors(vec3 c,vec3 n,float noise) {
    float night=smoothstep(.73,1.,uWinGlow);
    float dusk=smoothstep(.1,.72,uWinGlow)*(1.-night);
    float height=world.y;
    float facing=max(0.,dot(n,normalize(vec3(-.81,.647,.34))));
    vec3 snow=vec3(.89,.95,1.);
    if(kind==7) {
      float ice=smoothstep(.36,.964,noise+n.y*.284+.071*sin(height*8.));
      c=mix(vec3(.059,.172,.163),snow,ice*.94);
    } else if(kind==17) {
      float ice=smoothstep(.31,.78,n.y+.033*(height-9.)+.56*(noise-.5));
      c=mix(vec3(.234,.341,.46),snow,ice);
    }
    c*=mix(vec3(.58,.72,.877),vec3(1.11,1.074,1.01),facing);
    c=mix(c,c*vec3(1.258,.738,.574),dusk*clamp(facing+.28,.0,1.));
    c*=mix(vec3(1.),vec3(.32,.474,.74),night);
    float haze=smoothstep(13.,48.,abs(world.z));
    return mix(c,uSkyBot,.079+.369*haze)*uBright;
  }
`;

// The lens, tide line and ocean use the same world coordinates in both styles.
const coastLightGLSL = `
  float moonPhase(){return smoothstep(.72,1.,uWinGlow);}
  vec3 diskDir(){
    float elevation=.046+.61*(1.-smoothstep(.06,.72,uWinGlow))+.064*moonPhase();
    return normalize(vec3(-.087,elevation,-1.));
  }
  vec3 diskColor(){return mix(vec3(1.,.726,.329),vec3(.58,.773,1.),moonPhase());}
`;

const coastSkyGLSL = coastLightGLSL + `
  vec3 coastSky(vec3 ray){
    float night=moonPhase(), dusk=smoothstep(.14,.71,uWinGlow)*(1.-night);
    vec3 horizon=mix(uSkyBot,vec3(1.,.608,.329),dusk*.47);
    vec3 top=mix(vec3(.121,.434,.726),vec3(.316,.232,.423),dusk);
    top=mix(top,vec3(.023,.051,.119),night);
    top=mix(top,vec3(.32,.405,.497)*(1.-.82*night),uRainOn*.86);
    float y=max(0.,ray.y);
    vec3 sky=mix(horizon,top,1.-exp(-y*6.8));
    vec2 uv=ray.xz/(.13+y)*.121;
    float c=texture(uNoise,uv).r*.61+texture(uNoise,uv*2.14).r*.25+texture(uNoise,uv*5.1).r*.14;
    float cloud=smoothstep(.48,.709,c+.11*uRainOn)*smoothstep(.0,.07,y);
    vec3 silver=mix(vec3(1.,.98,.953),vec3(.99,.591,.427),dusk);
    silver=mix(silver,vec3(.176,.213,.322),night);
    sky=mix(sky,silver,cloud*(.78-.41*uRainOn));
    float delta=length(ray-diskDir());
    float shine=(1.-.96*uRainOn)*(1.-.69*cloud);
    sky+=shine*diskColor()*(.76*exp(-delta*17.)+.226*exp(-delta*4.))*(1.-.56*night);
    sky=mix(sky,mix(vec3(1.,.992,.826),vec3(.89,.948,1.),night),
            (1.-smoothstep(.018,.020,delta))*shine);
    vec2 p=ray.xy*236.;
    float star=fract(sin(dot(floor(p),vec2(41.13,73.4)))*2438.73);
    sky+=night*shine*smoothstep(.992,1.,star)*(1.-smoothstep(.06,.29,length(fract(p)-.5)));
    return sky*uBright;
  }
`;

const coastSurfaceGLSL = `
  uniform float uWaves;
  vec3 seaSurface(vec3 eye){
    vec2 p=world.xz;
    float t=uTime*uWaves;
    // Cross two trains of swell, skewed off-axis to break texture repetition.
    vec2 swell=vec2(p.x+.213*p.y,p.y+.07*p.x);
    float longWave=texture(uNoise,swell*.044-vec2(.0,.022*t)).r-.5;
    float r=texture(uNoise,swell*vec2(.064,.276)-vec2(.029,.116)*t+longWave*.176).r-.5;
    float q=texture(uNoise,vec2(p.x*.122-p.y*.146,p.y*.579-p.x*.061)
                   +vec2(.036,-.183)*t+r*.165+longWave*.211).r-.5;
    float foamNoise=texture(uNoise,p*.38+vec2(0.,-.092*t)).r;
    float crest=.29*sin(p.x*.61+t*.4)+.172*sin(p.x*1.62-t*.67);
    float reach=-1.572+crest+(.156+.47*uWaves)*sin(t*1.43+p.x*.44)+r*.576+q*.17;
    float depth=reach-p.y;
    if(depth<0.) discard;
    float night=moonPhase();
    float dusk=smoothstep(.14,.72,uWinGlow)*(1.-night);
    vec3 shallow=mix(vec3(.149,.722,.682),vec3(.39,.541,.598),dusk);
    vec3 deep=mix(vec3(.021,.229,.408),vec3(.318,.269,.407),dusk);
    vec3 water=mix(shallow,deep,smoothstep(.0,15.,depth+r*3.8));
    float rip=(r*.53+q*.46+.28*longWave)*(.28+.72*uWaves);
    water=mix(water,uSkyBot,.079+.286*uRainOn);
    water*=vec3(1.)-night*vec3(.79,.805,.68);
    water+=vec3(.53,.71,.73)*rip*(1.-.67*night);
    float scatter=1.-smoothstep(.0,.218,eye.y);
    water=mix(water,uSkyBot,.56*scatter);
    float line=abs(eye.x+diskDir().x+r*.257+q*.206);
    float glint=exp(-line*(16.+34.*scatter))*smoothstep(-.056,.172,rip+.038);
    glint*=smoothstep(.0,.6,depth)*(1.-.89*uRainOn)*smoothstep(.1,.85,eye.z);
    water+=diskColor()*glint*(1.35*dusk+.62*night+.19);
    float gap=abs(p.x-uLanternPos.x-(p.y-uLanternPos.z)*eye.x/min(-.03,eye.z)+q*2.7);
    water+=vec3(1.,.61,.19)*uLanternStr*exp(-gap*.91)*max(.0,rip+.095)*step(eye.z,-.03);
    float breaking=abs(fract(depth*.317+t*.149+p.x*.048+q*.131)-.49);
    float foam=1.-smoothstep(.0,.22+.31*foamNoise,depth);
    foam+=smoothstep(.41,.71,foamNoise)*(1.-smoothstep(.012,.132,breaking))*
          (1.-smoothstep(1.,9.,depth))*.91;
    foam+=smoothstep(.206,.36,rip)*.69;
    vec3 froth=mix(vec3(.93,.988,.952),vec3(.298,.407,.529),night);
    water=mix(water,froth,clamp(foam,0.,1.)*(.31+.69*uWaves));
    return water*uBright;
  }
  vec3 beaconGlass(){
    vec3 dark=vec3(.087,.152,.19)+uSkyBot*.163;
    float rib=.83+.17*cos(world.y*92.);
    vec3 light=mix(vec3(1.,.713,.262),vec3(1.,.998,.809),rib*max(0.,1.-abs(world.y-7.25)*1.78));
    return mix(dark,light,step(.01,uLanternStr))*uBright;
  }
`;

// Desktop loads only the selected mesh. Standalone builds use the same asset keys.
async function farmBlob(path) {
  const encoded = typeof embeddedSceneModels === 'object' && embeddedSceneModels[path];
  if (encoded) {
    const raw = atob(encoded);
    const buffer = new Uint8Array(raw.length);
    for (let i=0; i<buffer.length; i++) buffer[i] = raw.charCodeAt(i);
    return new Blob([buffer]);
  }
  const response = await fetch(path);
  if (!response.ok) throw new Error('场景模型读取失败 ' + response.status);
  return response.blob();
}

async function loadCourtyardMesh(photo, scene, native) {
  const name = scene==='farm' ? (photo?'photo':'courtyard') : scene+(photo?'-photo':'');
  const blob = native ? null : await farmBlob(name+'.bin');
  const stream = native ? null : blob.stream().pipeThrough(new DecompressionStream('gzip'));
  const {bytes, checksum:sourceCRC} = unpackSceneMesh(native ? native.shift() : await new Response(stream).arrayBuffer());
  const [magic, vertices, count] = new Uint32Array(bytes, 0, 3);
  const offset = (12 + vertices * 12 + 3) & ~3;
  if (magic !== 0x32445259 || !vertices || !count || count % 3 || offset + count * 4 !== bytes.byteLength)
    throw new Error('场景模型格式错误');
  const indices = new Uint32Array(bytes, offset);
  for (let i = 1; i < count; i++) indices[i] += indices[i - 1];
  const points = new Uint8Array(bytes, 12, vertices * 12);
  // Each ember ends the camp or beach mesh as a four-sided rod. Store one shared
  // phase per rod so that all eight corners wrap at the same instant.
  if (scene==='camp' || scene==='sea' || scene==='cabin') {
    for (let i=points.length-96; i>=0 && points[i+9]===31; i-=96) {
      const phase=Math.round((points[i+2]+256*points[i+3])*255/1750);
      for (let j=i;j<i+96;j+=12) points[j+8]=phase;
    }
  }
  if (!photo) return {points, indices};
  const checksum = sourceCRC ?? new DataView(await blob.slice(-8).arrayBuffer()).getUint32(0,true);
  return attachFarmLight(points, indices, checksum, name+'.light',native?.shift());
}

function createCourtyard(gl, {points, indices, lightUV, sakura}, {linkDeferred, verifyProg, uLoc, Mat4}, materials, scene) {
  const town=scene==='town', sea=scene==='sea', cabin=scene==='cabin', garden=scene==='garden';
  const treeLimit=scene==='camp'?8:10.5;
  const vs = `#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 color;
    layout(location=2) in float surface;
    layout(location=3) in vec2 treeCenter;
    layout(location=4) in vec2 lightUV;
    out vec2 bakedUV;
    uniform mat4 uVP, uV;
    uniform float uTime, uChime, uTrainX, uClockHour;
    uniform bool shadowPass;
    uniform vec4 uBoat;
    uniform vec3 uBall, uCrab;
    uniform float uWaves,uWind;
    uniform vec4 uCabinState;
    uniform float uTick;
    out vec3 world, albedo;
    flat out int kind;
    ${garden ? gardenMotionGLSL : ''}
    void main() {
      // Cull complete near-side trees by their common pivot. Cutting individual
      // fragments would leave bare trunks or detached crowns on a reverse orbit.
      vec2 towardCamera = normalize(vec2(uV[0].z,uV[2].z));
      if (!shadowPass && dot(treeCenter*.25,towardCamera)>${treeLimit.toFixed(1)}) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
      }
      kind = int(surface);
      world = position * .002;
      bakedUV = lightUV;
      ${garden ? 'gardenMotion();' : ''}
      albedo = color;
      ${cabin ? `
      if (!shadowPass && kind==18 && uV[1].z>.27) {
        gl_Position=vec4(2.,2.,2.,1.);return;
      }
      if(kind==37) {
        vec3 axis=vec3(.715,0.,.699);
        vec3 origin=vec3(-1.617,.18,2.494);
        vec3 q=world-origin;
        float d=dot(q,axis), a=.069*sin(uTime*2.2)*uCabinState.x;
        world+=axis*(q.y*sin(a)+d*(cos(a)-1.));
        world.y+=q.y*(cos(a)-1.)-d*sin(a)+abs(a)*.184;
      } else if(kind==38) {
        float a=.249*uTick*sin(uTime*3.14159);
        vec2 pivot=vec2(1.303,5.183);
        world.xy=pivot+mat2(cos(a),sin(a),-sin(a),cos(a))*(world.xy-pivot);
      } else if(kind==39) {
        world.x-=1.36*(1.-uCabinState.y);
      } else if(kind==41) {
        float side=sign(world.x+5.6);
        float along=clamp((4.49-abs(world.x+5.6))/1.442,.0,1.);
        world.x-=side*along*uCabinState.w*3.55;
      }
      ` : ''}
      if (kind==30 && world.z < -60.) {
        world.xz*=5.;
      } else if (kind==33) {
        vec2 heading=normalize(uBoat.zw);
        vec2 local=world.xz+vec2(0.,13.);
        world.xz=uBoat.xy+mat2(heading,vec2(-heading.y,heading.x))*local;
        world.y+=uWaves*.088*sin(uTime*1.87+local.x*.68);
      } else if (kind==34) {
        world.y+=uWaves*.098*sin(uTime*1.78);
        world.x+=world.y*uWaves*.107*sin(uTime*1.78+.51);
      } else if (kind==35) {
        float c=cos(uBall.z),s=sin(uBall.z);
        world.xy=mat2(c,-s,s,c)*(world.xy-vec2(-9.8,.373))+vec2(uBall.x,.373);
        world.z+=uBall.y-7.75;
      } else if (kind==36) {
        world.xz+=uCrab.xy-vec2(-9.03,3.98);
        world.y+=uCrab.z;
      } else if (kind==18 && ${sea}) {
        world.x+=uWind*min(.13,world.y*.048)*sin(uTime*1.64+world.z*1.3+world.y*.81);
      } else if (kind==31) {
        float lift=mod(albedo.b*3.5+uTime*1.13,3.23);
        world.y+=lift-albedo.b*3.5;
        world.x+=.25*sin(lift*2.38+uTime)+.15*sin(world.z*19.+uTime);
        world.y+=${cabin ? '.72' : '.19'};
        albedo.b=lift/3.23;
      } else if (kind>=27 && kind<=29) {
        world.x+=uTrainX;
        if (shadowPass) {gl_Position=vec4(2.,2.,2.,1.);return;}
      } else if (kind==25 || kind==26) {
        vec2 anchor=${cabin ? 'vec2(1.303,6.175)' : 'vec2(-3.06,4.01)'};
        float angle=uClockHour*6.2831853/(kind==25?12.:1.);
        world.xy=anchor+mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*(world.xy-anchor);
      }
      if (kind == 8 && (${sea} || (world.x>6. && world.x<6.7))) {
        world.x += uChime*.115*max(0.,${garden ? '3.16' : '2.8'}-world.y)*sin(uTime*2.45+world.z*4.);
      }
      if (kind == 5) {
        float t = uTime * 6. + world.x * 32. + world.z * 16.;
        float a = max(0., world.y - .26);
        world.xz += a * vec2(.095*sin(t), .092*cos(.73*t));
        world.y += a * (.24*sin(t*.83) + .085*cos(2.*t));
      } else if (kind == 3 || kind == 7 || kind == 12) {
        world.x += min(.053, world.y * (kind==12?.125:.008)) * sin(uTime*1.6 + world.x*1.9 + world.z*.72);
      }
      gl_Position = uVP * vec4(world, 1.);
    }`;
  const fs = `#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 world, albedo;
    flat in int kind;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    uniform mat4 uV, uLight;
    uniform sampler2DShadow uDepth;
    uniform sampler2D uNoise;
    uniform vec3 uSunDir, uSunCol, uSkyCol, uGroundCol, uSkyBot, uGrassTint, uLeafTint;
    uniform vec3 uFirePos, uLanternPos;
    const bool camp = ${scene==='camp' ? 'true' : 'false'};
    uniform bool uStreet;
    uniform float uBright, uFireStr, uWinGlow, uSnowMix, uLanternStr, uRainOn, uTime;
    uniform vec3 uEye;
    ${sea ? coastLightGLSL + coastSurfaceGLSL : ''}
    ${cabin ? cabinLightGLSL : ''}
    ${garden ? gardenSurfaceGLSL + sakuraGLSL : ''}
    float visibility(vec3 n) {
      vec3 p = (uLight * vec4(world + n*.026,1.)).xyz*.5+.5;
      float edge = max(abs(p.x-.5),abs(p.y-.5));
      if (edge >= .5) return .73;
      p.z -= .00029;
      vec2 r = vec2(.00062, .00021);
      vec2 t = vec2(-r.y,r.x);
      float v = (texture(uDepth,p+vec3(r,0)) + texture(uDepth,p-vec3(r,0))
         + texture(uDepth,p+vec3(t,0)) + texture(uDepth,p-vec3(t,0))
         + texture(uDepth,p))*.2;
      return mix(v,.73,smoothstep(.42,.50,edge));
    }
    float pointLight(vec3 p, vec3 n) {
      vec3 l = p-world;
      return (.38+.62*max(0.,dot(n,normalize(l))))/(.56+dot(l,l));
    }
    void main() {
      vec3 n = normalize(cross(dFdx(world),dFdy(world)));
      vec3 view = normalize(vec3(uV[0].z,uV[1].z,uV[2].z));
      if (kind==11 && dot(world.xz,normalize(view.xz))>10.5) discard;
      float z = -(uV*vec4(world,1.)).z;
      outMeta = vec4(mat3(uV)*n*.5+.5,clamp(z/86.,0.,1.));
      ${garden ? `
      if(kind==30){outColor=vec4(gardenWater(normalize(uEye-world)),1.);return;}
      if(kind>=48 && kind<=50) {
        vec3 fish=mix(albedo,vec3(.117,.419,.428),.216);
        outColor=vec4(fish*(1.-.744*uWinGlow)*uBright,1.);return;
      }` : ''}
      if (kind==31) {
        if(uFireStr<.01 || albedo.b>${cabin ? '.68' : '.91'}) discard;
        outColor=vec4(1.,.75-.55*albedo.b,.072,1.);
        return;
      }
      ${sea ? `if(kind==30){outColor=vec4(seaSurface(normalize(uEye-world)),1.);return;}
      if(kind==32){outColor=vec4(beaconGlass(),1.);return;}` : ''}
      if (kind==30) {
        vec2 uv=world.xz*vec2(.416,2.1);
        float ripple=texture(uNoise,uv-vec2(.24*uTime,0)).r
                    +texture(uNoise,uv*.613+vec2(-.38*uTime,.12*uTime)).r-1.;
        vec3 stream=mix(vec3(.082,.254,.284),uSkyBot,.28+.29*ripple);
        stream*=1.-.68*uWinGlow;
        stream+=vec3(.55,.79,.8)*smoothstep(.23,.53,ripple)*.55;
        vec2 across=normalize(vec2(view.z,-view.x));
        float offset=dot(world.xz-uFirePos.xz,across);
        stream+=vec3(.64,.244,.053)*uFireStr*exp(-abs(offset+ripple*1.8)*1.557)*max(.0,.52+ripple)*smoothstep(.05,.65,view.z);
        outColor=vec4(stream*uBright,1.);
        return;
      }
      if (kind == 5) {
        if (uFireStr < .01) discard;
        outColor = vec4(1., albedo.g*1.24, albedo.b*1.44, 1.);
        return;
      }
      vec3 v = abs(n);
      vec2 uv = v.y>max(v.x,v.z) ? world.xz : v.x>v.z ? world.zy : world.xy;
      vec3 c = albedo;
      float grain = texture(uNoise,uv*.51).r-.5;
      float speck = texture(uNoise,uv*1.85).r-.5;
      float mottling = texture(uNoise,uv*.081).r-.5;
      c *= 1.+.24*grain+.16*mottling;
      if(kind==1) {
        vec2 along = vec2(uv.x+.012*mottling+.005*grain,uv.y);
        c *= .98+.44*(texture(uNoise,along*vec2(3.5,.285)).r-.5);
      } else if (kind==2 && world.x>4. && world.x<7.4 && world.z< -3.6 && world.z> -5. && world.y>.15) {
        c *= 1.+.74*(texture(uNoise,uv*vec2(2.8,.29)).r-.5);
      } else if (kind==2 || kind==3 || kind==7) {
        c *= kind==2 ? uGrassTint : kind==3 ? uLeafTint : mix(uLeafTint,vec3(1.),.77);
        c *= 1.+.37*mottling+.21*grain+.23*speck;
        if (kind==2) c *= vec3(.84,.90,1.09);
        if (kind==7) c *= .82+.12*grain;
        n = normalize(mix(n, vec3(0,1,0), kind==2?.77:.46));
      } else if (kind==0 || kind==6 || kind==9) {
        c *= 1.+.38*grain+.46*speck;
        if (kind==6) c *= mix(vec3(1.),vec3(.86,1.,.58),smoothstep(.12,.34,mottling+grain*.45));
      }
      if(kind==21 || (kind==23 && !${sea})){
        c*=1.+.55*grain+.49*speck;
        if(kind==23) c*=.89+.16*mottling;
      }
      ${cabin ? `
      if(kind==40 || kind==42){
        float power=kind==40 ? uCabinState.z : min(1.,uFireStr);
        outColor=vec4(mix(vec3(.108,.064,.027),c*1.27,power),1.);return;
      }
      if(world.z< -8.96 || world.z>11. || kind==7 || kind==15 || kind==17) {
        outColor=vec4(outdoors(c,n,grain+.5),1.);return;
      }
      if(kind==22) {outColor=vec4(1.,.852,.489,1.);return;}
      vec3 room=indoor(c,n,normalize(uEye-world),.87,0.,.45);
      outColor=vec4(min(room,vec3(.82))+.18*(1.-exp(-max(room-.82,vec3(0.))*5.)),1.);
      outColor.rgb*=uBright;
      return;` : ''}
      ${garden ? `
      if(kind==21)c=rakedSand(grain+.5);
      if(kind==23) {
        c=cherrySpray(albedo);
        c=mix(c,vec3(1.,.55,.661)*c.r,.226);
        n=normalize(mix(n,vec3(0,1,0),.77));
      }` : ''}
      float frost = smoothstep(.31,.83,n.y+grain*.42)*uSnowMix;
      if(camp && kind==20 && world.y<.615 && abs(abs(world.x)-7.18)<1.49 && world.z<2.08) frost=0.;
      if(kind!=4 && kind!=10) c = mix(c, vec3(.9,.945,1.), frost*.96);
      float sun = visibility(n);
      float diffuse = max(0.,dot(n,uSunDir));
      if(kind==3 || kind==7) diffuse = .4+.6*diffuse;
      vec3 sky = mix(uGroundCol,uSkyCol,.56+.44*n.y);
      vec3 light = sky*.65 + vec3(.152,.127,.112)*(1.-.55*uWinGlow)
                  + sun*uSunCol*(.14+.64*diffuse)*(1.-.55*uRainOn);
      float wet = (kind==6 || kind==9 || kind==10 || kind==8 || kind==21 || kind==23 ? 1. : .18);
      float shine = pow(max(0.,dot(n,normalize(view+uSunDir))),26.);
      vec3 lit = c * light + wet*shine*sun*uSunCol*(.1+uRainOn*.36);
      if (kind==10) lit += uSkyBot*.28;
      lit *= uBright;
      if (kind==2 || kind==3 || kind==7) lit=lit/(1.+.23*lit);
      float warm = ${sea} ? uFireStr*3.8*pointLight(uFirePos+vec3(0,.24,0),n)
        + uLanternStr*1.91*pointLight(uLanternPos,n)
        + uWinGlow*2.3*(pointLight(vec3(-3.99,1.85,2.82),n)+pointLight(vec3(10.36,1.47,-.78),n))
        : camp ? uFireStr*4.1*pointLight(uFirePos+vec3(0,.34,0),n)
        + uLanternStr*1.8*(pointLight(uLanternPos,n)+pointLight(vec3(5.5,.5,3.205),n))
        + uWinGlow*2.5*(pointLight(vec3(-7.,1.1,1.9),n)+pointLight(vec3(6.79,1.1,2.26),n))
        : uStreet ? 3.6*(uFireStr*pointLight(uFirePos,n)+uLanternStr*pointLight(uLanternPos,n))
          +uWinGlow*3.8*(pointLight(vec3(-6.47,1.74,-4.33),n)+pointLight(vec3(5.96,1.74,-4.33),n))
          : uFireStr*2.3*pointLight(uFirePos+vec3(0,.47,0),n)
          + uLanternStr*1.15*pointLight(uLanternPos,n)
          + uWinGlow*2.45*(pointLight(vec3(-7.83,2.08,-2.92),n)+pointLight(vec3(-5.45,2.08,-2.92),n))
          + uWinGlow*1.64*(pointLight(vec3(-9.08,1.84,-3.8),n)+pointLight(vec3(-4.2,1.84,-3.8),n));
      ${garden ? `
      warm=uWinGlow*3.1*(pointLight(vec3(4.922,3.086,-5.015),n)+pointLight(vec3(10.036,3.086,-5.015),n))
          +uLanternStr*2.13*pointLight(uLanternPos,n)
          +uWinGlow*2.378*pointLight(vec3(-8.964,.651,-2.433),n);
      if(kind==23) {
        lit+=c*vec3(.29,.19,.241)*(1.-.52*uWinGlow);
        lit*=.85+.13*smoothstep(4.3,7.9,world.y);
      }` : ''}
      lit += c*vec3(1.,.544,.194)*min(warm,1.85);
      if(kind==22) lit=mix(albedo,vec3(1.48,1.07,.52),.26+.74*uWinGlow);
      if(kind==4 || kind==24 || kind==28) {
        float pane = .87+.22*grain+.09*sin(world.x*16.);
        lit = mix(lit+uSkyBot*.21,vec3(1.36,.88,.395)*pane, (kind==24?.54:1.)*(.17+.83*uWinGlow));
      }
      float dist = length(world.xz) - max(0.,dot(view.xz,world.xz))*.84;
      float mist = 1.-exp(-max(0.,dist-10.)*(.023+.022*uRainOn));
      if(kind==7) mist=max(mist,.1+smoothstep(10.,31.,dist)*.5);
      if(kind==11) mist=max(mist,${garden ? '.86' : '.41'});
      lit = mix(lit,uSkyBot*uBright,mist);
      // Soft shoulder for highlights, especially wet leaves and the porch.
      lit = min(lit,vec3(.78))+.22*(1.-exp(-max(lit-.78,vec3(0.))*4.55));
      outColor = vec4(lit,1.);
    }`;
  const depth = materials ? linkDeferred(vs, materials.depthFS) : garden ? linkDeferred(vs,`#version 300 es
    precision highp float;
    flat in int kind;
    in vec3 albedo;
    ${sakuraGLSL}
    void main(){
      if(kind>=25)discard;
      if(kind==23)cherrySpray(albedo);
    }`) : linkDeferred(`#version 300 es
    layout(location=0) in vec3 position;
    layout(location=2) in float surface;
    uniform mat4 uLight;
    void main(){ gl_Position=surface>=25. ? vec4(2.,2.,2.,1.) : uLight*vec4(position*.002,1.); }`,
    '#version 300 es\n precision highp float; void main(){}');
  function bindSakura(program) {
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D,sakura);
    gl.uniform1i(uLoc(program,'uSakura'),8);
  }
  const draw = linkDeferred(vs, materials?.fs || fs);
  verifyProg(draw);
  verifyProg(depth);
  const background = materials?.background || (sea ? createSceneSky(gl,{linkDeferred,verifyProg,uLoc},`
    uniform vec3 uSkyBot;
    uniform float uWinGlow,uRainOn,uBright;
    ${coastSkyGLSL}
    vec3 forest(vec3 dir){return coastSky(dir);}
  `,true) : null);
  const drawVisible = materials ? photoDrawRanges(points, indices, treeLimit) : null;
  const vao = gl.createVertexArray();
  const vertex = gl.createBuffer(), index = gl.createBuffer(), uv = lightUV && gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
  gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.SHORT,false,12,0);
  gl.vertexAttribPointer(1,3,gl.UNSIGNED_BYTE,true,12,6);
  gl.vertexAttribPointer(2,1,gl.UNSIGNED_BYTE,false,12,9);
  gl.vertexAttribPointer(3,2,gl.BYTE,false,12,10);
  for (let i=0;i<4;i++) gl.enableVertexAttribArray(i);
  if (lightUV) {
    gl.bindBuffer(gl.ARRAY_BUFFER,uv);
    gl.bufferData(gl.ARRAY_BUFFER,lightUV,gl.STATIC_DRAW);
    gl.vertexAttribPointer(4,2,gl.UNSIGNED_SHORT,true,4,0);
    gl.enableVertexAttribArray(4);
  }
  gl.bindVertexArray(null);

  const shadow = gl.createTexture(), size = 2048;
  gl.bindTexture(gl.TEXTURE_2D,shadow);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(status!==gl.FRAMEBUFFER_COMPLETE) throw new Error('无法创建小院阴影贴图');

  // Seamless multi-scale grain. Mips suppress texture shimmer when orbiting.
  const noise = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,noise);
  let seed=517;
  const random = () => ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  const data = new Float32Array(256*256);
  for(let step=1;step<=64;step*=2) {
    const n=256/step, samples=Float32Array.from({length:n*n},random);
    for(let y=0;y<256;y++) for(let x=0;x<256;x++) {
      const i=Math.floor(x/step), j=Math.floor(y/step);
      const s=x%step/step, t=y%step/step, k=(i+1)%n, l=(j+1)%n;
      data[y*256+x]+=((samples[j*n+i]*(1-s)+samples[j*n+k]*s)*(1-t)
                     +(samples[l*n+i]*(1-s)+samples[l*n+k]*s)*t)*.28;
    }
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,
    Uint8Array.from(data,x=>Math.max(0,Math.min(255,128+255*x))));
  gl.generateMipmap(gl.TEXTURE_2D);
  const count=indices.length;
  let light, previousSun, backdrop;
  return {
    scene, triangles: count/3,
    dispose() {
      this.releaseBackdrop();
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(vertex);
      gl.deleteBuffer(index);
      if (uv) gl.deleteBuffer(uv);
      gl.deleteFramebuffer(target);
      gl.deleteTexture(shadow);
      gl.deleteTexture(noise);
      if (materials) gl.deleteTexture(materials.atlas);
      background?.dispose();
      gl.deleteProgram(draw);
      gl.deleteProgram(depth);
    },
    releaseBackdrop() {
      backdrop?.dispose();
      backdrop=null;
    },
    render(L, time, chime, applyCommon, fbo, w, h, eye, frustum, vp, view, cacheKey, trainX, clock, live) {
      gl.bindVertexArray(vao);
      gl.disable(gl.CULL_FACE);
      // The sun only changes during time transitions. Keep the depth pass off the hot path.
      if (!previousSun || L.sunDir.some((v,i)=>Math.abs(previousSun[i]-v)>.002)) {
        previousSun = L.sunDir.slice();
        const center=[0,1,-2];
        light=Mat4.mul(Mat4.ortho(-18,18,-18,18,.1,87),
          Mat4.lookAt(L.sunDir.map((v,i)=>v*41+center[i]),center,[0,1,0]));
        gl.bindFramebuffer(gl.FRAMEBUFFER,target);
        gl.viewport(0,0,size,size);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(depth);
        if (materials || garden) {
          if (materials) materials.bind(depth);
          if (garden) bindSakura(depth);
          gl.uniformMatrix4fv(uLoc(depth,'uVP'),false,light);
          gl.uniform1i(uLoc(depth,'shadowPass'),1);
        } else gl.uniformMatrix4fv(uLoc(depth,'uLight'),false,light);
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
        gl.viewport(0,0,w,h);
      }
      if (cacheKey && (!backdrop || backdrop.w!==w || backdrop.h!==h)) {
        this.releaseBackdrop();
        backdrop=createPhotoBackdrop(gl,w,h);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      }
      const reuse=cacheKey && backdrop.ready;
      const bindDraw = frameTime => {
        gl.useProgram(draw);
        applyCommon(draw);
        if (materials) materials.bind(draw);
        if (garden) bindSakura(draw);
        if (materials || sea || cabin || garden) gl.uniform3fv(uLoc(draw,'uEye'),eye);
        if (sea) {
          const {boat,ball,crab,waves,wind}=live.shore || {};
          gl.uniform1f(uLoc(draw,'uWaves'),waves ?? 1);
          gl.uniform1f(uLoc(draw,'uWind'),wind ?? 0);
          gl.uniform4f(uLoc(draw,'uBoat'),boat ? (boat.x-174)*.151 : -4,
            -13+(boat?.heading ?? 0)*-2.4,boat?.heading ?? 1,(boat?.depthHeading ?? 0)*.26);
          gl.uniform3f(uLoc(draw,'uCrab'),crab ? (crab.x-160)*.07 : -9.03,
            crab ? (crab.y-112)*12.2/68-1.4 : 3.98,
            !crab || crab.phase==='hide' ? -1 : crab.phase==='tuck' ? -.092 : .042);
          gl.uniform3f(uLoc(draw,'uBall'),ball ? (ball.x-160)*.07 : -9.8,
            ball ? (ball.y-112)*12.2/68-1.4 : 7.75,ball?.angle ?? 0);
        }
        gl.uniform1i(uLoc(draw,'uStreet'),town ? 1 : 0);
        if (town) gl.uniform1f(uLoc(draw,'uTrainX'),trainX);
        if (town || cabin) gl.uniform1f(uLoc(draw,'uClockHour'),clock);
        if (garden) {
          const {tube,fish,flow=1,kettle=1,drops=0,chain=[]}=live.garden || {};
          gl.uniform4f(uLoc(draw,'uDropAge'),chain[0]?.age ?? 1,chain[1]?.age ?? 1,
            chain[2]?.age ?? 1,chain[3]?.age ?? 1);
          gl.uniform4f(uLoc(draw,'uGardenState'),flow,tube?.splash!=null ? 1-tube.splash/.44 : 0,kettle,drops);
          gl.uniform4f(uLoc(draw,'uTube'),tube?.dx ?? -.21,-(tube?.dy ?? -.978),
            tube?.filling ? 1 : 0,tube?.pouring ? 1 : 0);
          for (let i=0;i<3;i++) {
            const k=fish?.[i];
            const a=k ? Math.atan2(Math.sin(k.a)*.5*16/92,Math.cos(k.a)*.07) : 0;
            gl.uniform4f(uLoc(draw,'uKoi['+i+']'),k ? (k.x-160)*.07 : -5+i,
              k ? (k.y-88)*16/92-5.6 : 5,Math.cos(a),Math.sin(a));
          }
        }
        if (cabin) {
          const {chair=1,kettle=1,radio=1,curtain=0}=live.cabin || {};
          gl.uniform4f(uLoc(draw,'uCabinState'),chair,kettle,radio,curtain);
          gl.uniform1f(uLoc(draw,'uTick'),live.clockOn ? 1 : 0);
        }
        gl.uniform1f(uLoc(draw,'uTime'),frameTime);
        gl.uniform1f(uLoc(draw,'uChime'),chime ? 1 : 0);
        gl.uniform3fv(uLoc(draw,'uSkyBot'),L.skyBot);
        gl.uniformMatrix4fv(uLoc(draw,'uLight'),false,light);
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D,shadow);
        gl.uniform1i(uLoc(draw,'uDepth'),3);
        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D,noise);
        gl.uniform1i(uLoc(draw,'uNoise'),4);
      };
      if (reuse && backdrop.key!==cacheKey) {
        gl.bindFramebuffer(gl.FRAMEBUFFER,backdrop.buffer);
        gl.clearBufferfi(gl.DEPTH_STENCIL,0,1,0);
        bindDraw(0);
        drawVisible(gl,vp,view,'still');
        gl.bindVertexArray(null);
        materials.background(applyCommon,L,frustum);
        gl.bindVertexArray(vao);
        backdrop.key=cacheKey;
      }
      if (reuse) backdrop.restore(fbo);
      else if (cacheKey) clearSceneTargets(gl);
      bindDraw(time);
      if (drawVisible) drawVisible(gl,vp,view,reuse?'moving':'all');
      else gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
      gl.bindVertexArray(null);
      if (!reuse) background?.(applyCommon,L,frustum);
      gl.activeTexture(gl.TEXTURE0);
    },
  };
}
