// 独立的林间实景材质。贴图顺序见 tools/pack_farm_materials.py。
async function loadFarmMaterials() {
  const blob = await farmBlob('photo.materials', typeof photoTextures === 'string' ? photoTextures : null);
  const data = new DataView(await blob.arrayBuffer());
  const images = [];
  try {
    if (data.getUint32(0) !== 0x50425231) throw new Error('Invalid PBR archive');
    let cursor = 4;
    for (let i=0; i<18; i++) {
      const size = data.getUint32(cursor,true);
      cursor += 4;
      const img = await createImageBitmap(blob.slice(cursor,cursor+size,'image/webp'),
        { colorSpaceConversion:'none', premultiplyAlpha:'premultiply' });
      images.push(img);
      if (img.width !== (i===17?4096:1024) || img.height !== (i===17?2048:1024))
        throw new Error('Invalid texture dimensions');
      cursor += size;
    }
    return images;
  } catch (error) {
    images.forEach(image=>image.close());
    throw error;
  }
}

function createFarmMaterials(gl, images, {linkDeferred, verifyProg, uLoc}) {
  const cutout = `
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
      if(kind==14 || (plant(kind) && leaf(albedo.xy,kind).a<.36)) discard;
    }`;

  // The panorama is sampled in the camera's world direction. Foreground
  // geometry and the depth buffer remain live during pan, dolly and zoom.
  const environment = `
    uniform sampler2D uForest;
    uniform vec3 uSkyBot;
    uniform float uWinGlow,uRainOn,uSnowMix,uBright;
    vec3 forest(vec3 dir) {
      vec2 uv=vec2(.63+atan(dir.x,-dir.z)/6.283185,.50-asin(clamp(dir.y,-1.,1.))/3.14159);
      vec3 env=textureLod(uForest,uv,.14).rgb;
      float fog=smoothstep(.13,.92,dot(env,vec3(.28,.57,.15)));
      env=mix(env,vec3(.68,.75,.86)*fog+.07,uSnowMix*.74);
      env*=mix(vec3(.92,1.,1.),vec3(.92,.72,.57),smoothstep(.05,.7,uWinGlow));
      env=mix(env,env.bgr*vec3(.32,.31,.25),smoothstep(.72,1.,uWinGlow));
      return mix(env,uSkyBot,.14+uRainOn*.17)*uBright;
    }
  `;
  const sky = linkDeferred(`#version 300 es
    out vec2 ray;
    void main(){
      ray=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(ray,.99999,1.);
    }`,`#version 300 es
    precision highp float;
    uniform mat4 uV;
    uniform vec2 uFrustum;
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
  const layers = gl.createTexture();
  const pano = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,layers);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY,11,gl.RGBA8,1024,1024,17);
  for (let i=0;i<17;i++) {
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,1024,1024,1,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
  }
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.bindTexture(gl.TEXTURE_2D,pano);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[17]);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const fs = `#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 world,albedo;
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
    float grain(vec2 p){return texture(uNoise,p).r;}
    float lighting(vec3 n) {
      vec3 p=(uLight*vec4(world+n*.019,1.)).xyz*.5+.5;
      float edge=max(abs(p.x-.5),abs(p.y-.5));
      if(edge>.498) return .62;
      p.z-=.00028;
      float sum=0.;
      vec2 v=vec2(.00086,.00037);
      for(int i=0;i<8;i++) {
        sum+=texture(uDepth,p+vec3(v,0.));
        v=mat2(-.688,.63,-.63,-.688)*v;
      }
      return mix(sum*.125,.62,smoothstep(.405,.498,edge));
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
      } else if(kind==2) {
        vec2 uv=world.xz;
        float bend=abs(world.x+6.72-.22*(world.z+3.3)-.55*sin(world.z*.57+1.));
        float trail=(1.-smoothstep(.66,1.33,bend+.49*(variance-.5)))*smoothstep(-4.2,-3.1,world.z);
        trail=max(trail,1.-smoothstep(1.4,2.2,length(world.xz-uFirePos.xz)));
        trail=max(trail,1.-smoothstep(1.1,1.7,length(world.xz-vec2(.06,-.57))));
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
        if(horizontal){vec3 v=t;t=b;b=v;plane=plane.yx;}
        scan(bark?5:0,plane*(bark?.65:1.06),t,b,n,c,rough,bark?1.1:.67);
        c*=mix(vec3(.73),albedo*1.95,.69);
        if(!bark)c*=vec3(.99,.96,.94);
      } else if(kind==6) {
        vec2 uv=vec2(plane.x,plane.y-world.y*.46);
        scan(6,uv*.23,t,b,n,c,rough,.56);
        c=mix(c,vec3(.49),.29)*albedo*1.77*vec3(.96,1.,1.09);
        c=mix(c,c*vec3(.68,.86,.38),smoothstep(.55,.78,variance)*.76);
      } else if(kind==16 || (kind==0 && albedo.r>.73 && albedo.g>.62 && world.y>1.2)) {
        scan(3,plane*.62,t,b,n,c,rough,1.18);
        c*=vec3(1.28,1.29,1.37)*(.72+.34*smoothstep(.0,1.6,world.y));
      } else if(kind==0 || kind==9 || kind==19) {
        scan(1,plane*.84,t,b,n,c,rough,.93);
        c=mix(c,vec3(dot(c,vec3(.35,.54,.11))),.66)*1.53;
        c=mix(c,vec3(.46,.439,.412),.3);
        c*=.34+albedo*1.32;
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
      float snow=smoothstep(.26,.88,n.y+(variance-.5)*.57)*uSnowMix;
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
      float ao=.84+.16*smoothstep(.0,1.4,world.y);
      if (world.y<.6) {
        vec2 p=world.xz;
        float d=min(length(p-vec2(.0625,-.573))-1.07,length(p-uFirePos.xz)-1.25);
        d=min(d,length(p-vec2(5.,2.91))-.36);
        d=min(d,length(p-vec2(4.53,.71))-.36);
        d=min(d,length(p-vec2(1.12,3.82))-.36);
        d=min(d,length(max(abs(p-vec2(-3.25,-.57))-vec2(.94,1.15),vec2(0.))));
        d=min(d,length(max(abs(p-vec2(-6.64,-7.02))-vec2(4.,2.73),vec2(0.))));
        float contact=exp(-max(0.,d)*4.2-world.y*3.);
        ao*=max(.28,1.-contact*.68);
        vis*=max(.57,1.-contact*.54);
      }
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
        float puddle=kind==2 ? .065 : .58;
        radiance+=reflection*reflection*(.025+.19*pow(1.-nv,3.))*wet*puddle;
      }
      float warm=uFireStr*6.1*lamp(uFirePos+vec3(.0,.34,.0),n)
          +uLanternStr*2.2*lamp(uLanternPos,n)
          +uWinGlow*(6.*lamp(vec3(-7.83,2.08,-2.92),n)+6.*lamp(vec3(-5.45,2.08,-2.92),n)
                  +3.3*lamp(vec3(-9.08,1.84,-3.8),n)+3.3*lamp(vec3(-4.2,1.84,-3.8),n));
      radiance+=base*vec3(1.,.365,.084)*warm;
      vec3 color=film(radiance);
      float farSide=max(0.,-dot(world.xz,normalize(uEye.xz)));
      float haze=1.-exp(-max(0.,farSide-5.)*(.041+.036*uRainOn));
      color=mix(color,uSkyBot*uBright,haze*.61);
      float backdrop=smoothstep(13.,24.,distanceXZ)*smoothstep(6.,13.,farSide);
      if(backdrop>.0)color=mix(color,forest(-eye),backdrop);
      outColor=vec4(color,1.);
    }`;
  function bind(program) {
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,layers);
    gl.uniform1i(uLoc(program,'uMaterials'),5);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D,pano);
    gl.uniform1i(uLoc(program,'uForest'),6);
  }
  return {fs,depthFS,bind,
    background(applyCommon,L,frustum) {
      gl.useProgram(sky);
      applyCommon(sky);
      bind(sky);
      gl.uniform3fv(uLoc(sky,'uSkyBot'),L.skyBot);
      gl.uniform2fv(uLoc(sky,'uFrustum'),frustum);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
  };
}
