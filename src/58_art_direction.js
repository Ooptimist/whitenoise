// These lighting snippets compile only into the selected map's detailed shader.
// Static props store their own paint in the otherwise unused animation pivot.
const setSurfaceGLSL=`
  flat in vec3 vPaint;
  float pool(vec3 d, float r) {
    return exp2(-dot(d,d)/(r*r));
  }
  float bandLight(float d,float w) { return 1.-smoothstep(w*.75,w,abs(d)); }
  float hash21(vec2 p) {
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  vec3 localLamp(vec3 p,vec3 n,vec3 center,vec3 tint,float r) {
    vec3 d=center-p;
    return tint*pool(d,r)*(.23+.77*max(0.,dot(n,normalize(d))));
  }
  vec3 kiln(vec3 x) {
    x=max(x,vec3(0));
    return pow((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),vec3(.48));
  }
  vec3 grade(vec3 c, vec3 dye, vec3 l, float ambient) {
    vec3 exposure=c*ambient;
    vec3 energy=exposure*exposure+max(l,vec3(0))*dye*dye;
    return kiln(energy*vec3(.84,.81,.8));
  }
  void brush(int id,inout vec3 c,inout vec3 n) {
    c=vPaint;
    if(id==71 || id==73 || id==74) {
      vec2 p=vLocalUv;
      if(uReal) {
        vec4 stamp=texture(uScans,vec3(p,id==71?14.:id==73?16.:15.),-.92);
        if(stamp.a<.39)discard;
        c*=.4+1.42*(stamp.rgb/max(.4,stamp.a));
      } else {
        float x=abs(p.x-.5);
        float w=id==74?.46*p.y:.44*sin(p.y*3.14159);
        if(x>w*(.83+.17*cos(p.y*36.)))discard;
        c*=1.18-.4*p.y;
      }
      n=normalize(vec3(.32*n.x,1.,.32*n.z));
      c*=mix(uLeafTint,uGrassTint,id==73?1.:0.);
    }
    vec3 a=abs(n);
    vec2 uv=a.y>.64?vFabricPos.xz:a.z>a.x?vFabricPos.xy:vFabricPos.zy;
    if(id==65||id==69||id==72){
      if(id==65) uv*=vec2(.29,.66);
      if(uReal){
        vec3 s=texture(uScans,vec3(uv,id==65?0.:id==69?2.:10.)).rgb;
        c*=clamp(.48+1.23*dot(s,vec3(.34,.52,.14)),.58,1.36);
      } else c*=.96+.037*sin(uv.y*45.+sin(uv.x*5.));
    }
  }
`;

// Generated once when the reading room first opens. Paper and dial share one
// mipmapped texture, so small text stays legible without drawing text per frame.
function createStudyPrints(gl) {
  const paper=document.createElement('canvas');
  paper.width=paper.height=1024;
  const c=paper.getContext('2d');
  const ink='#2d423b', vermilion='#a23727';
  const text=(s,x,y,size,color=ink,bold=false)=>{
    c.font=(bold?'bold ':'')+size+'px "Songti SC", SimSun, "Microsoft YaHei", serif';
    c.fillStyle=color;
    c.fillText(s,x,y);
  };
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const paragraph=(x,y,w,rows,dy=11)=>{
    for(let i=0;i<rows;i++){
      const end=i%5===4?.63:1;
      for(let j=0;j<w*end-7;j+=7){
        const a=3.4+2*Math.sin(j*13+i*31);
        rect(x+j,y+i*dy,a+1.2,dy*.42,'#534634');
      }
    }
  };
  for(let i=0;i<16;i++){
    c.save();
    c.translate(i%4*256,Math.floor(i/4)*256);
    rect(0,0,256,256,['#f4e1b7','#dddcc2','#284c55','#e8d0aa','#c3d7cd','#f1b06c'][i]||'#f6e9c9');
    if(i===6){
      c.translate(128,128);
      c.textAlign='center';
      c.textBaseline='middle';
      for(let j=0;j<60;j++){
        rect(-1.6,-121,3.2,j%5?6:12,ink);
        c.rotate(Math.PI/30);
      }
      for(let j=1;j<=12;j++){
        text(String(j),Math.sin(j*Math.PI/6)*87,-Math.cos(j*Math.PI/6)*87,30,'#271d18',true);
      }
      text('S C H O L A',0,-36,12,vermilion,true);
    } else if(i===13){
      rect(0,0,256,256,'#ab1e17');
      c.strokeStyle='#f4c278';c.lineWidth=7;c.strokeRect(8,8,240,240);
      text('福',29,196,192,'#ffe194',true);
    } else if(i===12||i===14){
      const warm=i===12;
      rect(0,0,256,256,warm?'#e5ce99':'#a2c8c3');
      c.fillStyle=warm?'#bc4f2b':'#f6efc3';
      c.beginPath();c.arc(warm?83:172,73,36,0,Math.PI*2);c.fill();
      for(let j=0;j<5;j++){
        c.fillStyle=(warm?['#b09062','#a46441','#6f5641','#434e42','#193834']:
                            ['#83a9aa','#5e9093','#48797d','#285661','#193e46'])[j];
        c.beginPath();c.moveTo(0,256);
        for(let x=0;x<=256;x++){
          c.lineTo(x,113+j*29+27*Math.cos(.028*x+j*2.1+i)+5*Math.cos(.084*x+j));
        }
        c.lineTo(256,256);c.fill();
      }
      text(warm?'秋':'春',18,47,32,'#1f332d',true);
      rect(23,57,17,19,vermilion);
    } else if(i===2||i===7){
      c.fillStyle='#ed9856';c.beginPath();c.arc(175,97,43,0,Math.PI*2);c.fill();
      ['#768d87','#416968','#112f38'].forEach((color,j)=>{
        c.fillStyle=color;c.beginPath();c.moveTo(0,256);
        for(let x=0;x<=256;x++) c.lineTo(x,125+j*32+17*Math.sin(x*.031+j*2)+7*Math.cos(x*.061));
        c.lineTo(256,256);c.fill();
      });
      text('山野读书会',19,42,27,'#f3e3c6',true);
    } else if(i===0){
      text('自习室守则',32,48,36,vermilion,true);rect(20,63,216,3,vermilion);
      ['一　轻声慢行','二　爱护书籍','三　保持整洁','四　物归原处'].forEach((line,j)=>text(line,28,103+j*33,22));
      rect(176,221,56,3,vermilion);
    } else if(i===1){
      text('借阅须知',32,47,32,ink,true);rect(26,61,196,4,ink);
      paragraph(28,84,201,9,13);text('阅览室',169,229,17,vermilion);
    } else if(i===3){
      text('本周安排',32,47,31,ink,true);
      for(let j=0;j<=6;j++)rect(24,74+j*25,208,2,ink);
      for(let j=0;j<=5;j++)rect(24+j*41,74,2,152,ink);
      for(let j=0;j<12;j++)rect(29+(j*7%5)*41,82+(j*11%6)*25,29,10,j%2?ink:vermilion);
    } else if(i===4||i===5){
      text(i===4?'安静阅读':'留言',31,111,46,ink,true);
      paragraph(31,153,180,3,21);
    } else if(i>=8 && i<=11){
      const note=i>=10;
      if(note)rect(29,16,1,221,'#bb6352');
      text(['第一章  林间','阅读与自然','课堂笔记','练习'][i-8],32,36,15,ink,true);
      rect(29,43,201,1,ink);
      if(i===8 || i===11){
        paragraph(31,57,192,6);
        for(let j=0;j<3;j++){
          c.beginPath();c.strokeStyle=[ink,vermilion,'#656b39'][j];c.lineWidth=2;
          for(let u=0;u<=166;u++)c.lineTo(42+u,151+Math.sin(u*.062+j)*20);
          c.stroke();
        }
        paragraph(31,189,189,4,10);
      } else paragraph(31,56,194,16);
      text(String(i*4+3),120,243,9);
    }
    c.restore();
  }
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,paper);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  return tex;
}

// Four lanceolate bamboo sprays, calligraphy and a stone rubbing. Painted once
// per context. The stems, forks and nearby individual blades are separate meshes.
function createMonasteryPrints(gl) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d');
  let seed=917;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grey=v=>'rgb('+v+','+v+','+v+')';
  function blade(x,y,a,len,width) {
    c.save();c.translate(x,y);c.rotate(a);
    const bend=(rand()*.24+.048)*len;
    const v=115+rand()*122;
    const pigment=c.createLinearGradient(0,-width,0,bend+width);
    pigment.addColorStop(0,grey(v*.69));pigment.addColorStop(.52,grey(v));pigment.addColorStop(1,grey(v*.78));
    c.fillStyle=pigment;
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(len*.23,-width*1.23,len*.69,bend*.26-width,len,bend);
    c.bezierCurveTo(len*.58,bend*.14+width,len*.29,width*1.07,0,0);
    c.fill();
    c.strokeStyle=grey(v+26);c.lineWidth=1.26;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.63*len,0,.95*len,bend*.92);c.stroke();
    c.restore();
  }
  // Alternating forks terminate in fans. Leave air between adjacent groups
  // and keep each tip inside the atlas cell, including at the smallest mips.
  for(let i=0;i<4;i++){
    c.save();c.translate(i%2*1024,Math.floor(i/2)*512);
    c.beginPath();c.rect(1,6,1016,500);c.clip();
    const pt=t=>[t*781,256-(58+13*i)*Math.sin(t*2.74)+t*t*(19+24*i)];
    function rib(at,w){
      for(let j=0;j<12;j++){
        c.lineWidth=w*(1-.49*j/12);
        c.beginPath();c.moveTo(...at(j/12));c.lineTo(...at((j+1)/12));c.stroke();
      }
    }
    c.lineCap='round';c.strokeStyle='#888';rib(pt,10.5);
    for(let j=0;j<9;j++){
      const s=j%2?1:-1;
      const [x,y]=pt(.057+j*.107+.031*rand());
      const w=131+rand()*103-j*7,h=s*(46+rand()*65);
      const at=t=>[x+w*t,y+h*t+21*t*t-26*Math.sin(t*2.8)];
      rib(at,5.7);
      for(let k=0;k<7;k++){
        const [a,b]=at(.23+k*.125);
        const slope=Math.atan2(h,w)+.17+(k%2?1:-1)*(.24+.69*rand());
        const l=Math.min(rand()*68+98,(1008-a)/1.04,(496-b)/Math.max(.25,Math.sin(slope)+.29),(b-10)/Math.max(.15,-Math.sin(slope)));
        blade(a,b,slope,l,l*(.058+.063*rand()));
      }
    }
    c.restore();
  }
  for(let i=0;i<4;i++){
    c.save();c.translate(i%2*1024,1024+Math.floor(i/2)*512);
    c.fillStyle=i===0?'#182b29':i===3?'#777770':'#481e12';
    c.fillRect(0,0,1024,512);
    c.fillStyle=i===3?'#282a25':'#f3c26b';
    c.textAlign='center';c.textBaseline='middle';
    if(i===0){
      c.scale(1,2);c.strokeStyle='#be883d';c.lineWidth=4;c.strokeRect(7,8,1010,240);
      c.font='bold 198px KaiTi, STKaiti, SimSun, serif';
      [...'竹林禅院'].forEach((s,j)=>c.fillText(s,173+j*225,134));
    }else{
      const text=['','竹影扫阶尘不动','月穿潭底水无痕','听竹'][i];
      c.scale(i===3?4:15,1);
      c.font=(i===3?'bold 186':'bold 56')+'px KaiTi, STKaiti, SimSun, serif';
      [...text].forEach((s,j)=>c.fillText(s,i===3?128:34,(j+.56)*498/text.length));
    }
    c.restore();
  }
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  return tex;
}

const monasterySurfaceGLSL=`
  uniform sampler2D uStudyPaper,uPondMirror;
  uniform vec2 uPondResolution;
  uniform bool uPondPass;
  float groveNoise(vec2 p){
    vec2 a=floor(p),t=fract(p);
    t=t*t*(3.-2.*t);
    return mix(mix(hash21(a),hash21(a+vec2(1,0)),t.x),
               mix(hash21(a+vec2(0,1)),hash21(a+1.),t.x),t.y);
  }
  // Project the opening in the canopy onto a vertical slice through the
  // grove. Shafts share a coordinate along the sightline but pick up only
  // as much light as the distance to the first opaque surface allows.
  vec3 groveAir(vec3 p,vec3 col,float dist,float day,float rain){
    float depth=smoothstep(10.5,31.,dist);
    float crown=smoothstep(.3,16.,p.y);
    vec3 fog=mix(vec3(.036,.116,.157),mix(vec3(.077,.189,.178),vec3(.526,.618,.339),crown),day);
    float up=groveNoise(p.xz*.176+p.y*.069);
    fog*=.75+.52*up;
    float mist=depth*(.6+.37*depth)+rain*.083;
    col=mix(col,fog,min(1.,mist));
    vec3 dir=normalize(p-uCamera);
    float backlight=smoothstep(.15,.85,-dir.z);
    vec3 q=p+dir*clamp((p.z+14.)/max(.3,-dir.z),-24.,28.);
    float x=q.x+.63*q.y-2.34;
    float glow=exp2(-.022*x*x);
    float shafts=.51*exp2(-.53*x*x)+.34*exp2(-4.1*(x-2.6)*(x-2.6))
               +.26*exp2(-2.7*(x+2.23)*(x+2.23))+.16*exp2(-7.2*(x+4.22)*(x+4.22));
    float scatter=(.39*glow+shafts)*(.72+.37*groveNoise(vec2(x*3.71,.23)));
    float reach=backlight*smoothstep(2.,19.,dist)*(.29+.71*smoothstep(-4.,13.,q.y));
    reach*=smoothstep(-6.,2.,-p.z);
    col+=mix(vec3(.039,.139,.22),vec3(1.,.947,.645),day)*reach*scatter*(1.-rain*.76);
    return col;
  }
  vec4 monastery(int id,vec3 n){
    vec3 p=vWPos,c=vPaint,eye=normalize(uCamera-p);
    float day=1.-uWinGlow;
    float rain=uRainOn;
    vec3 haze=mix(vec3(.089,.175,.249),vec3(.678,.821,.762),day);
    float distanceXZ=length(p.xz-vec2(0,-1.6));
    vec2 t=vLocalUv;
    if(id>=104){
      id-=40;
      c=vec3(floor(t.x/32.)/31.,mod(t.x,32.)/31.,t.y);
    }
    if(id==92){
      if(dot(p.xz-vec2(0.,-1.6),uCamera.xz-vec2(0.,-1.6))>0.)discard;
      return vec4(groveAir(p,haze,32.,day,rain)*uBright,1.);
    }
    if(id==90){
      float k=1.-t.y;
      float a=t.x-.5-.112*sin(k*7.2-uTime*.86)*k-.029*sin(14.*k+uTime*.55);
      float b=.018+.12*k;
      return vec4(c*uBright,(1.-k)*.224*exp2(-a*a/(b*b))*(.62+.38*cos(16.*k-uTime*1.63)));
    }
    if(id==76){
      vec2 uv=p.xz;
      float r=length(uv-vec2(-9.885,4.08));
      float ring=sin(26.*r-5.2*uTime)*exp2(-1.68*r);
      float time=uTime*.32;
      vec2 distortion=vec2(groveNoise(uv*4.+time),groveNoise(uv*vec2(1.9,7.)-time))-.5;
      distortion+=vec2(.19,.49)*ring;
      vec4 image=texture(uPondMirror,gl_FragCoord.xy/uPondResolution+distortion*vec2(.009,.031));
      vec3 water=mix(vec3(.024,.099,.095),vec3(.068,.337,.286),day);
      float edge=length((uv-vec2(-8.04,5.666))/vec2(3.86,3.136));
      water*=.69+.31*smoothstep(.37,.946,edge);
      vec3 film=mix(water*uBright,mix(haze*uBright,image.rgb,image.a),.52-.32*eye.y);
      film+=vec3(.56,.78,.742)*(.16+.84*day)*(.42*max(ring,0.)+.13*smoothstep(.164,.48,distortion.y));
      return vec4(film,1.);
    }
    if(id==88)return vec4(c*(.737+.29*sin(p.y*32.+uTime*9.))*(.36+.64*day)*uBright,1.);
    bool foliage=id==79||id==91||id==93;
    bool bamboo=id==78||foliage||id==82;
    if(id==79||id==93) {
      float i=floor(min(t.x,3.9999));
      vec2 q=(vec2(mod(i,2.),floor(i*.5))+vec2(t.x-i,t.y))*vec2(.5,.25);
      vec4 spray=textureGrad(uStudyPaper,q,dFdx(t)*vec2(.42,.21),dFdy(t)*vec2(.42,.21));
      if(spray.a<.234)discard;
      c*=.49+.925*spray.r;
    }
    float ao=.3+.7*clamp(vAO,.0,1.);
    float sun=clamp(dot(n,normalize(uSunDir)),0.,1.);
    float warmth=max(0.,dot(normalize(vec3(-.47,.63,.68)),n));
    vec2 shadow=p.xz+vec2(.646,-.327)*p.y;
    float holes=groveNoise(shadow*.553)+.326*groveNoise(shadow*2.17);
    float beam=smoothstep(.532,.985,holes);
    if(bamboo){
      float altitude=smoothstep(.6,13.,p.y);
      float glint=.29+.69*beam;
      if(id==78){
        float node=fract(t.y+.08);
        float flute=groveNoise(vec2(t.x*76.,p.y*1.2));
        float v=fract(t.x);
        // Powdery bloom below each node, a dark scar and a fine lit lip.
        c*=.934+.122*flute+.042*sin(v*420.)+.053*sin(6.28*node);
        c=mix(c,vec3(.678,.747,.565),.23*exp2(-9.*node));
        c*=1.-.365*bandLight(node-.051,.026);
        c+=vec3(.164,.134,.073)*bandLight(node-.092,.023);
        c*=.58+.42*smoothstep(.0,1.42,p.y);
        float edge=pow(1.-abs(dot(n,eye)),3.);
        float rim=max(0.,dot(n,normalize(vec3(-.64,.23,-.75))));
        float wax=pow(max(0.,dot(n,normalize(vec3(-.75,.02,.66)))),14.);
        c=c*(vec3(.109,.208,.198)+vec3(.553,.683,.322)*warmth*glint);
        c+=vec3(.292,.294,.146)*(1.43*rim+.42*edge)*glint+vec3(.116,.16,.13)*wax*glint;
      }else{
        c*=mix(vec3(1.),uLeafTint,.31);
        c*=mix(vec3(.104,.239,.182),vec3(.985,1.17,.687),(.19+.81*altitude)*(.27+.65*beam));
        if(id==82)c*=.58;
        if(id==93)c*=1.42+.55*beam;
      }
      vec3 green=c*mix(vec3(.134,.257,.405),vec3(.908,.992,.959),day);
      green+=mix(vec3(.013,.033,.059),vec3(.012,.035,.032),day);
      float lightWell=exp2(-.009*(p.x+.45*p.y)*(p.x+.45*p.y));
      green*=.632+.31*lightWell+.22*beam;
      if(foliage&&id!=93)green*=.71+.53*smoothstep(1.,8.,-p.z);
      green=groveAir(p,green,distanceXZ,day,rain);
      return vec4(green*uBright,1.);
    }
    vec3 an=abs(n);
    vec2 uv=an.y>.63?p.xz:an.z>an.x?p.xy:p.zy;
    if(id==83){
      // The vertical couplets use narrow columns. Choose the mip level from
      // character height to avoid blurring out every horizontal stroke.
      float lod=log2(max(1.,max(abs(dFdx(t.y)),abs(dFdy(t.y)))*1536.));
      c=textureLod(uStudyPaper,t,lod).rgb;
      ao=.991;
    }
    if(id==84||id==69||id==85||id==65||id==89){
      bool timber=id==65;
      vec2 tc=timber?uv*vec2(.28,.61):uv*.339;
      if(timber&&an.y<.33)tc=uv.yx*vec2(.212,.89);
      if(uReal){
        vec3 scan=texture(uScans,vec3(tc,timber?0.:id==84?2.:1.)).rgb;
        c*=clamp(.514+1.08*scan.g,.631,1.367);
      }
      if(id==84){
        c*=mix(uGrassTint,vec3(1.),.375);
        c*=.48+.566*groveNoise(p.xz*.57)+.221*groveNoise(p.xz*7.);
        c*=vec3(.873,.954,1.1);
        vec2 d=abs(p.xz-vec2(2.651,1.787))-vec2(.736,.41);
        float shade=min(length(max(d,0.)),min(length(p.xz-vec2(-.8,.6))-.42,length(p.xz-vec2(-3.4,2.4))-.302));
        c*=.59+.41*smoothstep(.0,.663,shade);
        float wall=min(length(max(abs(p.xz-vec2(6.6,-3.36))-vec2(4.77,3.38),0.)),
                       length(max(abs(p.xz-vec2(-6.8,-2.2))-vec2(3.44,2.83),0.)));
        ao=mix(.426,1.,smoothstep(.0,.862,wall));
      }else if(id==69||id==85){
        c*=.782+.261*groveNoise(uv*6.)+.109*hash21(floor(uv*51.));
        float moss=groveNoise(uv*2.87)+.243*groveNoise(uv*14.);
        c=mix(c,vec3(.267,.372,.134),smoothstep(.66,.941,moss)*(.19+.63*(1.-smoothstep(.03,.52,p.y))));
        if(id==85&&an.y<.53){
          vec2 brick=uv*vec2(1.03,2.87);
          brick.x+=.5*mod(floor(brick.y),2.);
          c*=.653+.347*smoothstep(.0,.061,min(fract(brick.x),fract(brick.y)));
        }
      }
    }
    if(id==86){
      c*=.621+.29*hash21(floor(t))+.14*bandLight(fract(t.x)-.5,.214);
      c*=.59+.41*smoothstep(.014,.161,fract(t.y));
      c+=vec3(.076,.089,.096)*bandLight(fract(t.y)-.966,.062);
      if(uReal)c*=.774+.464*texture(uScans,vec3(p.xz*.338,6.)).g;
    }
    if(id==87){
      float ribs=sin(atan(n.z,n.x)*24.);
      return vec4(vec3(1.18,.194+.178*abs(n.z),.043)*(.871+.132*n.y+.063*ribs)*uBright,1.);
    }
    if(id==70)return vec4(mix(vec3(.772,.524,.278),vec3(1.19,.684,.244),uWinGlow)*(.86+.14*ao)*uBright,1.);
    if(id==67)return vec4(c*vec3(1.42,1.22,1.1)*uBright,1.);
    if(id==80||id==81){
      n=normalize(n+vec3(0,.81,0));
      c*=id==80?.836+.23*cos(atan(t.y-.5,t.x-.5)*13.):1.08;
    }
    if(id==66){
      float patina=groveNoise(uv*6.)+.24*groveNoise(uv*27.);
      c=mix(c,vec3(.22,.329,.248),smoothstep(.63,.99,patina)*.59);
    }
    float lightMap=visibility(p,n);
    if(id==84||id==85)lightMap=mix(lightMap,.49,.29);
    float sunlit=(.172+.889*beam)*lightMap*(1.-.68*rain);
    vec3 diffuse=mix(vec3(.061,.118,.201),vec3(.464,.536,.56),day)*(.922+.24*n.y);
    diffuse+=vec3(1.07,.938,.614)*sunlit*(.15+sun*.696+.572*warmth)*day;
    vec3 light=localLamp(p,n,vec3(-.8,2.09,.6),vec3(1.92,.923,.262),1.89);
    light+=localLamp(p,n,vec3(-4.384,1.27,5.947),vec3(1.65,.788,.284),1.58);
    light+=localLamp(p,n,vec3(9.81,1.49,2.517),vec3(1.68,.712,.186),1.686);
    light+=localLamp(p,n,vec3(p.x<6.6?3.904:9.291,3.573,p.z< -3.36?-6.571:-.16),vec3(2.05,.634,.161),2.31);
    light+=localLamp(p,n,vec3(-6.81,3.34,.292),vec3(1.08,.675,.321),2.826);
    light+=localLamp(p,n,vec3(6.6,3.,-.138),vec3(.941,.524,.216),3.8);
    diffuse+=light*(.276+1.246*uWinGlow);
    float frost=smoothstep(.361,.925,n.y)*uSnowMix;
    c=mix(c,vec3(.874,.912,.919),frost*.84);
    vec3 film=c*sqrt(max(diffuse,vec3(.0)))*ao;
    if(id==66||id==86||id==85||id==65){
      vec3 ref=reflect(-eye,n);
      float sheen=pow(max(0.,dot(ref,normalize(vec3(-.47,.71,.63)))),id==66?16.:32.);
      float spec=id==66?.711:id==86?.337:id==85?.106+.267*rain:.098;
      film+=vec3(1.,.872,.677)*(sheen+.163*max(0.,ref.y))*spec*(.31+.69*day)*ao;
    }
    if(id==83)film+=.235*c;
    if(id==84||id==85||id==69){
      float fleck=groveNoise(shadow*2.46)+.25*groveNoise(shadow*6.92);
      film*=.91+.229*smoothstep(.46,.85,fleck);
    }
    if(id==86)film+=vec3(.036,.071,.117)*uWinGlow;
    if(id==66 && p.x< -5. && p.y<3.71)film*=vec3(.8,.845,.77);
    if(id==84)film*=1.-.69*smoothstep(8.9,15.,distanceXZ);
    if(uReal){
      // Transmitted sunlight, broken up by the canopy above the clearing.
      float path=p.x+.58*p.y-.245*p.z-1.53;
      float shaft=exp2(-.196*path*path)+.35*exp2(-2.*(path-3.26)*(path-3.26));
      film*=mix(vec3(.81,.895,.914),vec3(1.49,1.39,1.089),day*(1.-rain*.7)*shaft*(.174+.826*beam)*lightMap);
    }
    if(distanceXZ>2.)film=groveAir(p,film,distanceXZ,day,rain);
    return vec4((uReal?mix(film,kiln(film*film*.743),.357):film)*uBright,1.);
  }
`;


// One local, mipmapped sheet. Indices match printed() in scenery/laundry.py.
function createLaundryPrints(gl) {
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=1024;
  const g=sheet.getContext('2d');
  const ink='#152d35',jade='#124c4b',paper='#fff0cd',ruby='#b63423',sky='#89cbc1';
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function label(s,x,y,size,c=ink,aspect=1,font='bold') {
    g.save();g.translate(x,y);g.scale(1/aspect,1);
    g.font=font+' '+size+'px "Trebuchet MS","Microsoft YaHei",sans-serif';
    g.fillStyle=c;g.textBaseline='middle';g.textAlign='center';
    g.fillText(s,0,0);g.restore();
  }
  function dot(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
  function border(d,c){g.strokeStyle=c;g.lineWidth=3;g.strokeRect(d,d,256-2*d,256-2*d);}
  for(let i=0;i<16;i++){
    g.save();g.translate(i%4*256,Math.floor(i/4)*256);
    rect(0,0,256,256,paper);
    if(i===0) {
      rect(0,0,256,256,ink);border(9,'#ff9565');
      label('2 4 H    O P E N',128,86,78,'#ffae76',2.62);
      label('L A U N D R Y',128,175,71,'#6cfff4',2.48);
    } else if(i<=3) {
      const c=i===3?'#873126':jade;
      rect(0,0,256,256,c);
      rect(7,28,76,199,paper);
      label('0'+i,24,88,99,c,3.8);
      label(i===3?'DRY':'WASH',59,85,55,c,3.97);
      rect(88,33,73,178,'#081718');
      label(['','32','18','46'][i],119,113,136,'#76ffd7',4);
      label('MIN',148,139,29,sky,4);
      for(let j=0;j<8;j++)rect(95+j*7.1,182,5,8,j<=i*2?sky:jade);
      for(let j=0;j<16;j++){
        let a=j*.37-1.1;
        rect(186+23.8*Math.cos(a),127+111*Math.sin(a),1.15,8,paper);
      }
      rect(222,34,25,77,'#dcd5ba');rect(224,55,21,17,ink);
      label('START',234,219,25,paper,4.3);
    } else if(i===4) {
      rect(0,0,256,64,jade);border(6,'#d4ac69');
      label('洗 衣 价 目 表',128,35,26,paper);
      ['标准洗涤','大件洗涤','热风烘干','柔顺剂'].forEach((s,j)=>{
        label(s,76,94+40*j,18);label(['¥  8','¥ 12','¥  5','¥  2'][j],202,94+40*j,20,ruby);
        rect(22,115+40*j,211,1,'#b8a38d');
      });
    } else if(i===5) {
      rect(0,0,256,256,jade);border(8,'#edb364');
      dot(123,101,70,paper);dot(123,101,54,sky);
      for(let j=0;j<3;j++){
        g.fillStyle=[jade,'#2a777b',paper][j];g.beginPath();
        for(let x=0;x<99;x++)g.lineTo(74+x,88+j*13+7*Math.sin(.075*x+j));
        g.lineTo(170,122);g.lineTo(76,124);g.fill();
      }
      dot(148,64,12,paper);dot(122,74,6,paper);dot(159,43,5,paper);
      label('COIN LAUNDRY',128,187,27,paper,1.14);
      label('自  助  洗  衣  店',128,223,16,'#efba70');
    } else if(i===6) {
      g.translate(128,128);
      for(let j=0;j<60;j++){
        rect(-1.7,-123,3.4,j%5?6:13,ink);g.rotate(Math.PI/30);
      }
      for(let j=1;j<=12;j++)label(String(j),Math.sin(j*Math.PI/6)*86,-Math.cos(j*Math.PI/6)*86,28);
      label('QUARTZ',0,-36,12,ruby);
    } else if(i===7) {
      border(7,ruby);label('Cold  Drinks',128,135,142,ruby,4.27,'italic bold');
    } else if(i===8) {
      rect(0,0,256,256,ink);label('3.00',128,127,95,'#99ffcb');
    } else if(i===9||i===10) {
      rect(0,0,256,256,i===9?jade:ruby);
      label(i===9?'C A F É   /   0 8':'B A K E R Y',128,132,138,paper,5.54);
    } else if(i>=14) {
      const warm=i===14;
      rect(0,0,256,256,warm?'#ecc184':sky);
      dot(120,99,77,warm?ruby:jade);
      for(let j=0;j<4;j++){
        g.beginPath();g.moveTo(0,150+j*9);
        g.bezierCurveTo(87,68+j*21,144,216-j*11,256,98+j*18);
        g.lineTo(256,197);g.lineTo(0,197);g.fillStyle=[paper,sky,jade,ink][j];g.fill();
      }
      label(warm?'FRESH AIR':'OCEAN BLUE',128,227,26,ink,.87);
    } else {
      rect(0,0,256,256,i===11?paper:sky);
      dot(128,117,81,i===11?ruby:jade);label(i===11?'SUN':'海',128,122,59,paper);
      rect(54,219,148,9,ink);
    }
    g.restore();
  }
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  return tex;
}


const laundrySurfaceGLSL=`
  uniform sampler2D uStudyPaper;
  float washEdge(vec2 d) {return length(max(d,0.));}
  vec4 washGlass(int id,vec3 n) {
    vec3 p=vWPos;
    vec3 v=normalize(uCamera-p);
    vec3 tint=vec3(.52,.734,.802);
    float alpha=.061;
    if(id==93){
      vec2 d=vec2(mod(p.x+.125,3.35)-1.675,p.y-1.82);
      vec2 q=d+.33*v.xy;
      float rim=smoothstep(.612,.918,length(q));
      float a=q.x-.21*q.y*q.y+.13*q.y;
      float glint=bandLight(a+.59,.083)+.46*bandLight(a+.427,.029);
      float strip=bandLight(q.y-.619+.17*q.x*q.x,.044)*bandLight(q.x+.25,.5);
      float spec=glint*.229+.411*strip+.081*rim;
      tint=mix(vec3(.067,.244,.289),vec3(.863,.971,1.),smoothstep(.0,.205,spec));
      alpha=.126+.102*rim+spec+.09*(1.-abs(dot(n,v)));
      if(p.x<3.22){
        float wave=d.y+.269+.046*sin(d.x*6.+uTime*2.1+p.x-d.x);
        float water=1.-smoothstep(-.019,.025,wave);
        vec2 grid=vec2(d.x+.031*sin(uTime*1.4),wave)*24.;
        float noise=hash21(floor(grid));
        float bubbles=bandLight(length(fract(grid)-.5)-noise*.406,.172);
        float foam=bandLight(wave,.042+.115*noise)*(.31+bubbles*.65);
        tint=mix(tint,vec3(.221,.638,.717),water*.57);
        tint=mix(tint,vec3(.884,.979,.97),foam);
        alpha+=foam*.582+water*.157;
      }
    }else{
      float a=p.x-.361*p.y+.39*v.x;
      alpha=.025+.074*bandLight(a+(id==94?11.2:-7.71),.39);
      if(id==94 && uRainOn>.5){
        vec2 b=p.xy*vec2(11.7,8.);
        vec2 cell=floor(b);
        float h=hash21(cell);
        vec2 delta=fract(b)-.24-.48*vec2(h,hash21(cell.yx));
        alpha+=.183*step(.73,h)*bandLight(length(delta)-.192,.096);
      }
    }
    return vec4(tint*uBright,min(alpha,.884));
  }
  vec3 coinWash(int id,vec3 n) {
    vec3 p=vWPos,c=vPaint,eye=normalize(uCamera-p);
    vec3 an=abs(n);
    vec2 uv=an.y>.65?p.xz:an.x>an.z?p.zy:p.xy;
    float ao=.33+.67*clamp(vAO,0.,1.);
    float day=1.-uWinGlow;
    float glass=0.;
    float nearLamp=0.;
    if(id>=104){
      id-=40;
      c=vec3(floor(vLocalUv.x/32.)/31.,mod(vLocalUv.x,32.)/31.,vLocalUv.y);
    }
    if(id==90){
      if(uCamera.y>8.6)discard;
      if(p.y>7.68 && p.y<7.855 && c.r>.94)return vec3(1.31,1.24,1.08)*uBright;
    }
    if(id==67)return c*vec3(1.28,1.17,1.05)*uBright;
    if(id==83){
      vec2 cell=floor(vLocalUv*4.);
      vec2 q=fract(vLocalUv*4.);
      if(cell==vec2(2,1)&&length(q-.5)>.5)discard;
      c=texture(uStudyPaper,(cell+clamp(q,.008,.992))*.25,-.58).rgb;
      if(cell==vec2(0))return c*vec3(1.37,1.23,1.18)*uBright;
      if(cell.y==0. && abs(q.x-.48)<.14 && abs(q.y-.49)<.35)return c*1.22*uBright;
      if(cell==vec2(3,1)||cell==vec2(0,2))return c*1.18*uBright;
    }
    if(id==71||id==84){
      if(id==71){
        vec2 t=vLocalUv;
        if(length(t-.5)>.423+.054*sin(24.*t.x-34.*t.y))discard;
        if(uReal){
          vec4 sampleLeaf=texture(uScans,vec3(t,14.),-.66);
          if(sampleLeaf.a<.43)discard;
          c*=.33+1.26*sampleLeaf.rgb/max(.48,sampleLeaf.a);
        }
        n=normalize(vec3(.31*n.x,1.,.48*n.z));
      }
      c*=mix(uLeafTint,vec3(1.),.22);
    }
    if(id==65||id==72||id==69||id==87){
      if(id==72)uv=uv.yx;
      vec2 grain=uv*(id==65?vec2(.21,.61):vec2(.38));
      if(uReal)c*=.63+.84*texture(uScans,vec3(grain,id==65?0.:id==72?10.:2.)).g;
      else c*=.94+.065*sin(42.*grain.y+sin(6.*grain.x));
    }
    if(p.z< -8.77){
      if(id==85){
        vec2 b=uv*vec2(2.,4.9);
        b.x+=.5*mod(floor(b.y),2.);
        c*=.81+.33*hash21(floor(b));
        vec2 joint=abs(fract(b)-.5);
        c=mix(c,vec3(.78,.71,.62),.46*smoothstep(.43,.51,max(joint.x,joint.y)));
      }
      float sun=max(0.,dot(n,normalize(uSunDir)))*visibility(p,n);
      vec3 lit=c*(.57+.24*n.y+.61*sun)*ao;
      float haze=smoothstep(13.,32.,-p.z);
      float emission=0.;
      if(id==86||id==92){
        vec2 q=uv*vec2(1.51,.811);
        vec2 frame=abs(fract(q)-.5);
        float panes=id==86?1.:(1.-smoothstep(.26,.32,max(frame.x,frame.y)))*step(1.1,p.y);
        float on=step(.64,hash21(floor(q)));
        lit=mix(c,vec3(.14,.27,.37)+.16*max(0.,reflect(-eye,n).y),panes);
        emission=on*panes*.89;
      }
      if(id==70){
        float glow=.43+.497*pool(vec3(.79*fract(p.x)-.38,p.y-1.71,0.),.48);
        lit=vec3(.741,.526,.328)*glow;
        emission=glow*(.96+.17*sin(p.x*5.));
      }
      if(id==83) {lit=c;emission=c.r;}
      if(id==87||id==69){
        vec2 ripple=vec2(.134*hash21(floor(p.xz*vec2(3.,41.))),0.);
        float lamp=exp2(-2.5*pow(abs(p.x+11.05+ripple.x),2.));
        float shop=1.-smoothstep(2.7,3.7,abs(p.x+8.26+ripple.x));
        lit=lit*.71+vec3(.26,.36,.47)*(.15+.32*uRainOn);
        emission=(lamp+.46*shop)*(.22+.57*uRainOn)*(.48+.52*hash21(floor(p.xz*vec2(3.,83.))));
      }
      if(id==71||id==84)lit+=vec3(.083,.126,.034)*bandLight(p.x+10.,5.14);
      lit=mix(lit,vec3(.71,.81,.89),.031+.37*haze+.055*uRainOn);
      lit*=mix(vec3(.196,.253,.412),vec3(1.08,1.12,1.14),day);
      lit+=vec3(1.,.66,.321)*emission*(.16+.81*uWinGlow);
      lit+=vec3(.876,.533,.176)*pool(p-vec3(-11.59,5.61,-12.),1.93)*uWinGlow*.515;
      return lit*uBright;
    }
    if(id==80||id==81){
      vec2 f=id==80?uv*vec2(1.02,1.97):uv*1.37;
      if(id==80)f.x+=.5*mod(floor(f.y),2.);
      vec2 edge=abs(fract(f)-.5);
      float r=max(edge.x,edge.y);
      if(id==81){
        float band=max(abs(p.x+.52)-10.47,abs(p.z-1.26)-7.55);
        float diamond=step(.849,edge.x+edge.y);
        c=mix(vec3(.816,.801,.709),vec3(.212,.363,.357),max(diamond,bandLight(band,.132)));
        c*=.95+.05*hash21(floor(uv*54.));
      }
      c*=.926+.117*hash21(floor(f));
      c=mix(c,id==80?vec3(.46,.49,.44):vec3(.315,.337,.318),.69*smoothstep(.458,.509,r));
      c+=.057*bandLight(r-.442,.033);
      glass=.18;
    }
    if(id==68){
      vec2 t=(an.y>.55?vFabricPos.xz:vFabricPos.xy);
      c*=.932+.125*hash21(floor(t*92.));
      c+=.095*pow(1.-abs(dot(eye,n)),3.);
    }
    if(id==82||id==66||id==88)glass=id==82?.31:id==88?.97:.65;
    vec3 light=mix(vec3(.118,.142,.19),vec3(.49,.485,.461),day)*(.91+.15*n.y);
    light+=localLamp(p,n,vec3(-8.,4.8,-8.03),vec3(.66,.87,1.09),6.45)*(.26+.79*day);
    light+=localLamp(p,n,vec3(1.1,7.03,-3.86),vec3(.82,.874,.847),6.11);
    light+=localLamp(p,n,vec3(8.69,3.,-4.86),vec3(1.52,.741,.263),2.63);
    light+=localLamp(p,n,vec3(-6.82,7.37,-3.14),vec3(1.12,.738,.452),4.79);
    light+=localLamp(p,n,vec3(7.63,7.34,-4.),vec3(1.05,.798,.59),5.56);
    if(p.z< -6.26){
      float lamp=min(abs(p.x-9.03),max(0.,abs(p.x-1.48)-3.94));
      light+=vec3(1.41,.886,.411)*pool(vec3(lamp,p.y-7.38,p.z+7.81),1.49);
    }
    if(id==81){
      vec2 a=abs(p.xz-vec2(.2,3.43))-vec2(2.54,.544);
      vec2 b=abs(p.xz-vec2(5.93,3.43))-vec2(1.48,.74);
      vec2 h=abs(p.xz-vec2(-6.83,2.633))-vec2(.966,.56);
      float covered=min(washEdge(a),min(washEdge(b),washEdge(h)));
      float foot=min(length(vec2(abs(p.x-.2)-2.402,max(0.,abs(p.z-3.43)-.67))),
                     length(abs(p.xz-vec2(5.93,3.43))-vec2(1.574,.723)));
      float toe=washEdge(abs(p.xz-vec2(3.54,-6.83))-vec2(6.91,1.39));
      float pot=min(length(p.xz-vec2(-11.638,-5.63))-.52,length(p.xz-vec2(10.332,-3.173))-.56);
      foot=min(foot,length(abs(p.xz-vec2(-6.831,2.633))-vec2(.859,.594)));
      float shadow=(.42+.58*smoothstep(.0,1.15,covered))*(.33+.67*smoothstep(0.,.304,min(foot,pot)))
                  *(.32+.68*smoothstep(.0,1.23,toe));
      float q=p.x-.46*(p.z+8.28)+8.2;
      float sun=bandLight(q,4.31)*(1.-.67*bandLight(abs(q)-1.39,.186))*bandLight(p.z+3.5,5.13);
      light+=vec3(1.53,1.22,.78)*sun*day*(1.-.8*uRainOn);
      light*=shadow;
      float window=bandLight(p.x+8.24,4.29)*bandLight(p.z+4.4,6.);
      vec2 mirror=p.xz-eye.xz*(3.7/max(.06,eye.y));
      float tube=bandLight(mirror.y+4.4,1.31)*bandLight(mod(mirror.x+3.89,7.84)-3.92,2.86);
      nearLamp=shadow*(tube*.148+window*.157+pool(p-vec3(8.8,0.,-4.13),1.52)*.19);
    }
    if(id==80){
      float shade=min(abs(p.x-11.54),abs(p.x+12.54));
      if(n.z>.6)shade=min(shade,min(abs(p.y-8.42),washEdge(abs(p.xy-vec2(1.55,4.26))-vec2(5.1,.38))));
      light*=.67+.33*smoothstep(0.,.69,shade);
    }
    vec3 r=reflect(-eye,n);
    float chrome=.1+.32*max(0.,r.y)+.65*bandLight(r.y-.48,.17)
                +.8*bandLight(r.x+.68,.115)+.35*bandLight(r.y+.51,.12);
    vec3 film=c*sqrt(max(light,vec3(.0)))*ao;
    film+=vec3(.89,.95,1.)*(nearLamp+glass*chrome*.24*ao);
    if(id==88)film=mix(film,vec3(.82,.93,.98)*chrome,.65);
    if(id==82 && abs(p.z+5.303)<.011 && n.z>.94 && p.y<3.21){
      vec2 d=vec2(mod(p.x+.125,3.35)-1.675,p.y-1.82);
      float shade=.74+.26*smoothstep(1.154,1.347,length(d-vec2(.011,-.044)));
      film=c*sqrt(light)*shade*(.955+.045*n.y);
    }
    if(id==89||id==68 && p.z< -5.32 && p.z> -6.12 && p.y<3.1 && p.x> -3.){
      vec2 d=vec2(mod(p.x+.125,3.35)-1.675,p.y-1.82);
      float radius=length(d);
      if(id==89){
        vec2 holes=vec2(atan(d.y,d.x)*7.,radius*12.+p.z*6.);
        float perforation=1.-smoothstep(.16,.314,length(fract(holes)-.5));
        film=vec3(.153,.221,.253)*(.45+.7*chrome)*(1.-.7*perforation);
      }else{
        // Knit stripes stay fixed to each garment while the drum turns.
        if(c.b>c.r+.074){
          float seam=abs(fract(vFabricPos.y*11.+vFabricPos.z*3.)-.5);
          c=mix(c,vec3(.79,.826,.781),.59*bandLight(seam,.145));
        }
        film=c*(.614+.39*max(0.,dot(n,normalize(vec3(-.5,.78,.78)))))*(.97+.26*(p.z+5.9));
      }
    }
    return (uReal?mix(film,kiln(film*film*.701),.355):film)*uBright;
  }
`;


const studySurfaceGLSL=`
  uniform sampler2D uStudyPaper;
  uniform bool uModelSpring;
  vec3 readingRoom(int tag,vec3 n) {
    vec3 p=vWPos;
    vec3 c=vPaint;
    if(tag>=128)tag-=64;
    if(tag==91) {
      // The ceiling is a section cut. Don't leave floating beams across a high camera.
      if(uCamera.y>8.4)discard;
      tag=65;
    }
    if(tag>=104){
      tag-=40;
      c=vec3(floor(vLocalUv.x/32.)/31.,mod(vLocalUv.x,32.)/31.,vLocalUv.y);
    }
    vec3 eye=normalize(uCamera-p);
    vec3 an=abs(n);
    vec2 uv=an.y>.67?p.xz:an.z>an.x?p.xy:p.zy;
    vec2 pixel=max(fwidth(uv),vec2(.001));
    float day=1.-uWinGlow;
    bool outdoor=p.z< -8.87;
    float ao=.36+.64*clamp(vAO,0.,1.);
    float gloss=0.;
    if(tag==67)return c*vec3(1.34,1.14,.91);
    if(tag==83) {
      vec2 cell=floor(vLocalUv*4.);
      vec2 q=fract(vLocalUv*4.);
      if(cell==vec2(2,1) && length(q-.5)>.5)discard;
      c=texture(uStudyPaper,(cell+clamp(q,.009,.991))*.25,-.55).rgb;
    }
    if(tag==71) {
      vec2 t=vLocalUv;
      float edge=.42+.061*sin(31.*t.x+11.*t.y)*sin(12.*t.x-21.*t.y);
      if(length(t-.5)>edge)discard;
      if(uReal) {
        vec4 leaves=texture(uScans,vec3(t,14.),-.63);
        if(leaves.a<.48)discard;
        c*=.24+1.12*leaves.rgb/max(.49,leaves.a);
      } else {
        c*=.74+.36*t.y;
      }
      n=normalize(vec3(n.x*.5,1.,.38));
      c*=mix(uLeafTint,vec3(1.),.25);
    }
    if(tag==84)c*=uLeafTint;
    if(tag==85) {
      vec2 brick=uv*vec2(2.42,5.85);
      brick.x+=.5*mod(floor(brick.y),2.);
      vec2 edge=abs(fract(brick)-.5);
      c*=.85+.25*hash21(floor(brick));
      c=mix(c,vec3(.75,.66,.53),.64*smoothstep(.43,.51,max(edge.x,edge.y)));
    }
    if(tag==65||tag==81||tag==72) {
      float plank=0.;
      if(tag==81) {
        vec2 v=vec2(p.x*.184,p.z*1.38);
        v.x+=hash21(vec2(floor(v.y),2.));
        vec2 gaps=min(fract(v),1.-fract(v));
        plank=hash21(floor(v));
        vec2 line=smoothstep(vec2(0),vec2(.0028,.021)+.45*fwidth(v),gaps);
        c*=(.86+.235*plank)*(.53+.47*line.x*line.y);
        uv.y+=plank*7.;
        gloss=.048;
      }
      if(tag==72)uv=uv.yx;
      uv.y+=.052*sin(uv.x*1.4+.13*sin(uv.y*7.));
      float grain=sin(uv.y*74.+1.6*sin(uv.x*2.+uv.y*13.));
      c*=1.+.068*grain*(1.-smoothstep(.012,.045,pixel.y));
      if(uReal) {
        vec2 tc=uv*vec2(.17,.41);
        vec3 texel=texture(uScans,vec3(tc,tag==72?10.:0.)).rgb;
        c*=clamp(.56+1.07*dot(texel,vec3(.39,.48,.13)),.64,1.32);
      }
      gloss+=tag==81?.017:.069;
    }
    if(tag==80||tag==69||tag==89||tag==90||tag==85){
      float f=hash21(floor(uv*48.));
      c*=.96+.08*f;
      if(uReal){
        vec3 texel=texture(uScans,vec3(uv*.26,tag==90?6.:2.)).rgb;
        c*=tag==80?.88+.239*texel.g:clamp(.72+.53*texel.g,.78,1.16);
      }
    }
    if(outdoor) {
      float lit=clamp(dot(n,normalize(uSunDir)),0.,1.);
      float fog=smoothstep(13.,31.,-p.z);
      float sun=visibility(p,n);
      vec3 outside=c*(.49+.22*n.y+.67*lit*sun)*ao;
      if(tag==86) {
        float shade=hash21(vec2(floor(p.x*1.7),floor(p.y*1.45)));
        outside=c*(.78+.23*shade+.24*n.z)+vec3(.12,.18,.24)*max(reflect(-eye,n).y,0.);
        if(shade>.59)outside=mix(outside,vec3(.96,.64,.32),uWinGlow*.83);
      }
      if(tag==70)outside=mix(vec3(.82,.81,.67),vec3(1.16,.74,.41),uWinGlow);
      float haze=.04+.31*fog+.08*uRainOn;
      outside=mix(outside,vec3(.64,.77,.87),haze);
      vec3 emitted=vec3(0.);
      if(tag==86||tag==70)emitted=vec3(1.04,.66,.31)*uWinGlow*max(0.,outside.r-.43);
      return (outside*(.26+.88*day)+emitted)*uBright;
    }
    // Window projection, bounced daylight and the three practical lights.
    vec3 q=vec3(p.x+.446*(p.z+8.46)-5.85,p.y+.479*(p.z+8.46)-5.12,p.z+8.46);
    vec2 panes=(1.-smoothstep(vec2(3.97,1.7),vec2(4.31,2.03),abs(q.xy)))*
               (.19+.81*smoothstep(vec2(.023),vec2(.112),abs(q.xy)));
    float slats=smoothstep(1.25,1.43,q.y)*(.62+.27*cos(q.y*50.));
    float beam=panes.x*panes.y*(1.-slats)*day*(1.-.78*uRainOn);
    if(tag==81) {
      // Back-project the window light through the two tabletops to the floor.
      vec2 hit=p.xz+vec2(.446,-1.)*(1.59/.479);
      vec2 gap=vec2(min(abs(hit.x+2.72),abs(hit.x-4.97)),abs(hit.y+.311))-vec2(3.54,1.56);
      beam*=.085+.915*smoothstep(-.071,.13,max(gap.x,gap.y));
    }
    vec3 win=vec3(6.,5.1,-8.);
    vec3 lamp=vec3(-.928,2.57,-.71);
    vec3 pendant=vec3(p.x<0.?-6.2:5.55,6.61,-3.54);
    vec3 light=mix(vec3(.071,.082,.131),vec3(.48,.455,.417),day)*(.83+.21*n.y);
    light+=localLamp(p,n,win,vec3(.65,.83,1.03),6.7)*(.24+.88*day);
    light+=vec3(2.61,1.87,1.07)*beam*max(0.,dot(n,normalize(vec3(.446,.479,-1.))));
    light+=localLamp(p,n,lamp,vec3(2.93,1.62,.55),1.715)*(.92+.35*uWinGlow);
    light+=localLamp(p,n,pendant,vec3(1.09,.74,.38),4.48)*(.63+.68*uWinGlow);
    light+=localLamp(p,n,vec3(-7.,5.,.36),vec3(.52,.31,.14),6.71);
    if(tag==81) {
      vec2 d=vec2(min(abs(p.x+2.72),abs(p.x-4.97)),abs(p.z+.31));
      vec2 under=1.-smoothstep(vec2(2.49,.87),vec2(3.99,2.31),d);
      light*=1.-.53*under.x*under.y;
      light*=.47+.53*smoothstep(0.,1.4,min(p.z+8.19,min(11.51-p.x,p.x+12.75)));
      float legs=length(d-vec2(3.12,1.255));
      float chair=length(vec2(d.x-.82,abs(p.z+2.507)-.663));
      float pots=min(length(p.xz-vec2(-8.286,-6.37)),length(p.xz-vec2(9.78,-5.741)));
      if(uModelSpring)pots=min(pots,length(p.xz-vec2(-8.18,-1.2)));
      float feet=min(min(legs-.095,chair-.065),pots-.44);
      feet=min(feet,min(length(p.xz-vec2(9.92,1.39))-.73,length(p.xz-vec2(-.626,.254))-.27));
      feet=min(feet,length(max(abs(p.xz-vec2(5.463,.161))-vec2(.59,.27),0.)));
      float contact=.21+.79*smoothstep(-.08,.37,feet);
      light*=contact;
      gloss*=contact*(1.-.91*under.x*under.y);
    }
    if(tag==65&&abs(p.y-1.66)<.008){
      vec2 d=abs(p.xz-vec2(p.x<0.?-4.175:6.89,.18));
      float edge=length(max(d-vec2(1.02,.67),0.));
      float cup=length(p.xz-(p.x<0.?vec2(-2.543,-.526):vec2(4.418,-.13)))-.17;
      float lampFoot=length(p.xz-vec2(-.928,-.712))-.429;
      float books=length(max(abs(p.xz-vec2(3.081,-.513))-vec2(.76,.51),0.));
      float flask=length(p.xz-vec2(5.177,-1.018))-.226;
      float pens=length(p.xz-(p.x<0.?vec2(-5.679,-1.137):vec2(1.968,-1.23)))-.182;
      float foot=min(min(edge,min(cup,lampFoot)),min(books,min(flask,pens)));
      light*=.31+.69*smoothstep(-.03,.23,foot);
      gloss*=smoothstep(0.,.26,foot);
    }
    if(tag==80) {
      // Soft falloff at the cornice, skirting, and around projecting wall furniture.
      float dist=min(8.19-p.y,p.y-2.32);
      if(n.z>.9){
        vec2 d=abs(p.xy-vec2(-4.76,5.08))-vec2(3.16,1.83);
        vec2 clock=abs(p.xy-vec2(-.18,5.09))-vec2(.85,2.16);
        vec2 window=abs(p.xy-vec2(5.86,5.12))-vec2(4.52,2.29);
        dist=min(dist,min(max(d.x,d.y),min(max(clock.x,clock.y),max(window.x,window.y))));
      }
      if(abs(n.x)>.9){
        float frame=p.x<0.?abs(p.z+3.67):min(abs(p.z+4.57),abs(p.z+1.15));
        dist=min(dist,max(frame-1.42,abs(p.y-5.)-1.57));
      }
      if(abs(n.y)<.3)light*=.51+.49*smoothstep(-.09,.44,dist);
    }
    float metal=tag==66?1.:0.;
    if(tag==82)gloss=.34;
    if(tag==87){
      c=vec3(.044,.51,.312)*(.69+.43*n.y)+vec3(.14,.42,.097)*pow(1.-abs(n.y),7.);
      gloss=.71;
    }
    vec3 r=reflect(-eye,n);
    float windowSpec=pow(max(0.,dot(r,normalize(win-p))),16.);
    float lampSpec=pow(max(0.,dot(r,normalize(lamp-p))),32.);
    float bulbSpec=pow(max(0.,dot(r,normalize(pendant-p))),26.);
    vec3 spec=vec3(.74,.89,1.)*day*windowSpec+vec3(1.,.71,.31)*(lampSpec+bulbSpec);
    float edge=pow(1.-max(0.,dot(n,eye)),3.);
    if(tag==66)light+=vec3(.31+.32*sin(r.y*12.));
    vec3 energy=c*c*max(light,vec3(.01))*ao*ao;
    energy+=(metal*c+gloss)*(.05*edge+spec)*ao;
    if(tag==87){
      float stripe=bandLight(p.y-3.03,.049)*bandLight(p.x+.928,.76)*max(n.z,0.);
      energy+=vec3(.0,.039,.018)+vec3(.115,.179,.103)*stripe;
    }
    if(tag==88)energy+=vec3(.35,.061,.001)*(.65+.35*n.y);
    return kiln(energy*vec3(.83,.81,.79))*uBright;
  }
`;

// The material IDs below correspond to scenery/pond.py and scenery/props.py.
const pondSurfaceGLSL=`
  uniform sampler2D uPondMirror,uStudyPaper;
  uniform bool uPondPass,uModelSpring;
  uniform vec2 uPondResolution;
  float pondNoise(vec2 p) {
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
  }
  float ripples(vec2 p,float rate){
    float d=length(p);
    return (1.-smoothstep(.02,1.84,d))*sin(28.*d-uTime*rate);
  }
  vec3 pondWater(vec3 p,vec3 eye,vec3 sun,float day){
    vec2 q=p.xz;
    float wash=ripples((q-vec2(7.92,.06))*vec2(.67,1.),6.);
    float ring=ripples(q-vec2(-2.73,3.61),3.2);
    float t=uTime*.41;
    vec2 v=q*vec2(1.81,6.64);
    float a=pondNoise(v+vec2(t,-t))-.5;
    float b=pondNoise(v*2.84+vec2(-t,1.33*t))-.5;
    float c=pondNoise(v*.36+vec2(-t,t*.36))-.5;
    vec2 wave=vec2(b+.36*c,1.36*a+.47*b+.76*c+.74*wash+.26*ring);
    if(uRainOn>.5){
      vec2 d=q*2.8;
      float r=fract(hash21(floor(d))+uTime*.68);
      wave.y+=.58*(1.-r)*bandLight(length(fract(d)-.5)-r*.47,.053);
    }
    vec3 n=normalize(vec3(wave.x*.064,1.,wave.y*.121));
    vec2 uv=gl_FragCoord.xy/uPondResolution+wave*vec2(.008,.022);
    vec4 mirror=texture(uPondMirror,uv);
    float bank=smoothstep(-5.61,-3.71,p.z)*smoothstep(0.,1.27,abs(p.x-1.47)-1.69);
    vec3 water=mix(vec3(.038,.183,.166),vec3(.069,.324,.293),.33+.47*bank+.26*c);
    float fresnel=.33+.37*pow(1.-max(dot(eye,n),0.),2.);
    float shade=visibility(p,vec3(0,1,0));
    vec3 reflection=mix(vec3(.42,.64,.78)*day,mirror.rgb,mirror.a);
    vec3 col=mix(water*(.19+.81*day)*(.56+.44*shade)*uBright,reflection*vec3(.73,.927,.851),fresnel);
    float light=pow(max(0.,dot(reflect(-eye,n),sun)),161.);
    col+=vec3(1.,.93,.73)*day*(light*.71+.246*smoothstep(.64,.93,wave.y))*shade;
    col+=vec3(.33,.47,.428)*smoothstep(.47,.86,wash)*(.19+.81*day);
    float glitter=exp(-.43*pow(abs(q.x+2.6+.141*q.y),2.));
    col+=vec3(1.,.826,.447)*glitter*day*(1.-uRainOn)*(.11+.714*smoothstep(.512,.77,wave.y));
    float streak=abs(abs(q.x-1.47)-1.72+.144*wave.x);
    col+=vec3(.66,.411,.137)*uWinGlow*exp(-4.63*streak)*smoothstep(.04,.73,wave.y);
    return col;
  }
  vec3 lotusPond(int tag,vec3 n){
    vec3 p=vWPos, eye=normalize(uCamera-p),sun=normalize(uSunDir);
    float day=1.-uWinGlow, rain=uRainOn;
    if(tag==94){
      float intensity=smoothstep(.35,.96,uWinGlow)*(.5+.5*sin(2.*uTime+vFabricPos.z*6.7));
      if(uPondPass||length(vLocalUv-.5)>.146*intensity)discard;
      return vec3(1.18,1.19,.414)*uBright;
    }
    if(tag==76)return pondWater(p,eye,sun,day);
    if(tag==75){
      vec3 ray=normalize(p-vec3(uCamera.x,uPondPass?-.28-uCamera.y:uCamera.y,uCamera.z));
      vec2 cloud=ray.xz/(.35+max(-.21,ray.y))*2.75;
      float f=pondNoise(cloud)*.61+pondNoise(cloud*2.9)*.26+pondNoise(cloud*6.7)*.13;
      vec3 sky=mix(vec3(.912,.918,.878),vec3(.157,.544,.82),smoothstep(-.14,.131,ray.y));
      sky=mix(sky,vec3(1.,.987,.922),smoothstep(.523,.714,f)*.9);
      sky=mix(sky,vec3(.55,.639,.686),rain*.67);
      vec3 night=vec3(.029,.071,.145)+vec3(.051,.06,.099)*f;
      vec2 stars=vec2(atan(ray.z,ray.x),ray.y)*91.;
      night+=vec3(.71,.77,.96)*step(.978,hash21(floor(stars)))*(1.-rain)*bandLight(length(fract(stars)-.5),.13);
      float sunDist=length(ray-normalize(vec3(-.224,.061,-1.)));
      sky+=vec3(.85,.57,.27)*(1.-rain)*(.47*exp(-8.*sunDist)+bandLight(sunDist,.021));
      return mix(night,sky,day)*uBright;
    }
    if(tag>=128)tag-=64;
    vec3 dye=vPaint;
    if(tag>=104) {
      tag-=40;
      dye=vec3(floor(vLocalUv.x/32.)/31.,mod(vLocalUv.x,32.)/31.,vLocalUv.y);
    }
    vec2 t=vLocalUv;
    vec3 ab=abs(n);
    vec2 uv=ab.y>.66?vFabricPos.xz:ab.z>ab.x?vFabricPos.xy:vFabricPos.zy;
    if(tag==86){
      float haze=smoothstep(15.,30.,-p.z);
      float woods=pondNoise(p.xy*vec2(3.5,2.1))*.62+pondNoise(p.xy*vec2(9.,5.6))*.38;
      vec3 hill=dye*(.41+.25*woods+.39*max(0.,dot(n,sun)));
      hill=mix(hill,vec3(.786,.863,.892),.197+.45*haze+.17*rain);
      return hill*mix(vec3(.073,.131,.215),vec3(1.),day)*uBright;
    }
    if(tag==67)return mix(vec3(.887,.759,.55),vec3(1.3,.952,.583),uWinGlow)*uBright;
    if(tag==70)return mix(vec3(.22,.35,.37),vec3(1.,.694,.312),uWinGlow)*uBright;
    if(tag==83)dye=texture(uStudyPaper,t).rgb;
    if(tag==93){
      float glint=pondNoise(p.xz*vec2(41.,9.)-vec2(0,uTime*6.)+p.y*4.);
      return vec3(.48,.716,.721)*(.251+.749*day)*(.69+.461*glint)*uBright;
    }
    bool green=tag==71||tag==73||tag==74||tag==80||tag==84||tag==89;
    float gloss=.024;
    if(tag==71||tag==73) {
      float edge=.42+.054*sin(t.x*35.+t.y*5.)*sin(t.y*27.);
      if(tag==71&&length(t-.5)>edge)discard;
      if(uReal){
        vec4 stamp=texture(uScans,vec3(t,tag==71?14.:16.),-.54);
        if(stamp.a<.45)discard;
        dye*=.29+1.19*stamp.rgb/max(.45,stamp.a);
      }else if(tag==73 && abs(t.x-.5)>.44*t.y)discard;
      n=normalize(vec3(n.x*.48,.85,.38));
    }
    if(tag==80){
      vec2 q=(t-.5)*2.;
      float r=length(q);
      float phase=atan(q.y,q.x)*10.+.19*sin(r*6.);
      float rib=abs(sin(phase))*r;
      float vein=1.-smoothstep(.012,.038+fwidth(rib),rib);
      dye*=.88+.156*r+.136*sin(phase)*sin(phase);
      dye=mix(dye,vec3(.781,.872,.384),.36*vein+.41*(1.-smoothstep(.03,.112,r)));
      dye*=vec3(.756,.856,.869);
      gloss=.189;
    }
    if(tag==81){
      float ribs=cos((t.x-.5)*26.+.64*sin(t.y*4.));
      dye=mix(vec3(1.,.91,.816),dye,smoothstep(.12,1.08,t.y)+.057*ribs);
      dye*=.649+.361*t.y;
      gloss=.136;
    }
    if(tag==65||tag==69||tag==72||tag==89||tag==91||tag==92){
      bool wood=tag==65||tag==72;
      if(tag==72)uv=uv.yx;
      if(wood){
        uv*=vec2(.281,.622);
        uv.y+=.036*sin(uv.x*5.+sin(uv.y*16.));
        dye*=.954+.089*sin(uv.y*113.+sin(uv.x*4.))*(1.-smoothstep(.012,.043,fwidth(uv.y)));
      }else uv*=.542;
      if(uReal){
        float layer=tag==65?0.:tag==69?2.:tag==72?10.:tag==89?4.:tag==91?12.:6.;
        vec3 base=texture(uScans,vec3(uv,layer)).rgb;
        vec3 surface=texture(uScans,vec3(uv,layer+1.)).rgb;
        vec3 bump=ab.y>.66?vec3(surface.x-.5,0.,.5-surface.y):
          ab.z>ab.x?vec3(surface.x-.5,.5-surface.y,0.):vec3(0.,.5-surface.y,surface.x-.5);
        n=normalize(n+bump*(tag==69?1.36:.782));
        dye*=clamp(.494+1.493*dot(base,vec3(.31,.56,.13)),.542,1.439);
        gloss=.022+.139*(1.-surface.b);
      }
    }
    if(green) {
      dye*=tag==89?uGrassTint:uLeafTint;
      if(uReal)dye*=vec3(.786,.854,.903);
      if(tag==74)dye*=.61+.41*smoothstep(1.47,5.67,p.y)+.182*sin(p.x*2.412+p.z*3.41+p.y*.94);
      if(tag==71)dye*=.48+.377*smoothstep(.64,4.75,p.y);
      if(tag==89)dye*=.81+.164*pondNoise(p.xz*4.5);
    }
    if(tag==66||tag==82)gloss=.371;
    float ao=.284+.716*min(1.,vAO);
    float sunlit=visibility(p,n);
    float diffuse=max(0.,dot(n,sun));
    if(green||tag==81||tag==85)diffuse=.28+.67*abs(dot(n,sun));
    vec3 bounce=vec3(.265,.362,.46)*(.771+.28*n.y);
    vec3 direct=vec3(1.344,1.114,.799)*diffuse*sunlit;
    vec3 light=mix(vec3(.034,.071,.14),bounce+direct*(1.-.74*rain),day);
    if(tag==74)light*=.636+.354*smoothstep(1.5,5.7,p.y)+.169*sin(p.x*5.+p.z)*sin(3.*p.y);
    if(tag==85)light*=(.47+.778*smoothstep(.13,.799,p.y))*(.831+.346*pondNoise(p.xz*2.));
    if(tag==89){
      float willow=pool(p-vec3(-7.7,0.,2.941),2.848);
      light*=1.-.81*willow;
      light*=1.-.73*smoothstep(10.92,13.01,-p.z);
    }
    if(tag==65&&p.z>5.56&&abs(p.y-.29)<.018){
      vec2 d=p.xz;
      float marks=pool(vec3((d-vec2(-7.232,6.67))*vec2(.61,1.),0.),.46)+
            pool(vec3(d-vec2(-6.194,6.551),0.),.36)+pool(vec3(d-vec2(7.428,6.831),0.),.681)+
            pool(vec3(d-vec2(4.047,5.83),0.),.37);
      light*=1.-.77*min(marks,1.);
    }
    if(tag==65&&abs(p.x-1.47)<1.8&&p.z<5.63&&abs(p.y-.282)<.024)
      light*=.71+.29*smoothstep(0.,.652,1.871-abs(p.x-1.47));
    if(tag==81)light+=vec3(.362,.251,.213)*(.109+.891*day);
    vec3 warm=vec3(1.,.573,.183);
    light+=warm*(.19+2.19*uWinGlow)*(pool(p-vec3(4.05,2.29,5.83),1.82)+
      pool(vec3(abs(p.x-1.47)-1.72,p.y-1.414,mod(p.z+2.7,5.4)-2.7),1.16)+
      pool(p-vec3(-8.18,.74,6.33),1.163)+pool(p-vec3(3.92,1.471,-9.),1.91)*.427);
    if(tag==65&&p.z>5.6&&abs(p.y-.29)<.02&&uModelSpring)
      light*=.31+.69*smoothstep(.31,.71,length(p.xz-vec2(5.64,7.12)));
    if(p.z>-6.){
      light+=vec3(.091,.16,.278)*uWinGlow;
      light+=warm*uWinGlow*(.423*pool(p-vec3(8.,1.,1.16),2.1)+.146*pool(p-vec3(-7.,2.47,3.342),3.1));
    }
    if(tag==65&&p.z>5.55)light*=.879+.128*sin(.61*p.x);
    if(tag==85)light*=.851+.227*pondNoise(p.xz*.7);
    vec3 energy=dye*dye*light*ao*ao;
    energy+=gloss*day*sunlit*pow(max(0.,dot(n,normalize(eye+sun))),28.);
    if(tag==88)energy+=vec3(.33,.063,.001)*(.24+.76*day);
    vec3 color=kiln(energy*.819);
    float fog=smoothstep(7.,20.,-p.z)*(.426+.296*rain);
    color=mix(color,vec3(.679,.792,.816)*(.13+.87*day),fog);
    if(uReal)color=pow(color,vec3(.986,1.036,1.017));
    color=mix(color,vec3(.838,.916,.971)*(.23+.77*day),uSnowMix*.831*smoothstep(.45,.91,n.y));
    return color*uBright;
  }
`;

// Shared upload for equirectangular maps. Preserve horizontal wrap across 180 degrees.
async function loadMapTexture(gl,file){
  const bitmap=await createImageBitmap(await farmBlob(file),{colorSpaceConversion:'none'});
  try{
    const tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }finally{bitmap.close();}
}

function createRailPrints(gl){
  const canvas=Object.assign(document.createElement('canvas'),{width:1024,height:1024});
  const c=canvas.getContext('2d');
  const ink='#153636',red='#a72b20',paper='#fff4d8',jade='#1f5550';
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();};
  const label=(s,x,y,size,color=ink,wide=1)=>{
    c.save();c.translate(x,y);c.scale(1,wide);c.fillStyle=color;
    c.font='bold '+size+'px "Microsoft YaHei",Arial,sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,0,0);c.restore();
  };
  for(let j=0;j<16;j++){
    c.save();c.translate(j%4*256,(j>>2)*256);
    c.beginPath();c.rect(0,0,256,256);c.clip();
    box(0,0,256,256,paper);
    if(j<5){
      box(0,0,256,256,jade);
      label(['06 A','06 B','07 A','07 B','08 A'][j],128,133,72,paper,2.85);
    }else if(j===5){
      c.translate(128,128);
      for(let i=0;i<60;i++){box(-1.4,-119,2.8,i%5?6:13,ink);c.rotate(Math.PI/30);}
      for(let i=1;i<=12;i++)label(i,Math.sin(i*Math.PI/6)*87,-Math.cos(i*Math.PI/6)*87,29);
      label('山 岚',0,34,17,red);
    }else if(j===6){
      box(0,0,256,256,'#f9e3bd');
      label('清 凉 饮 品',120,129,31,red,5.06);
      box(223,41,14,183,red);
    }else if(j===7){
      box(0,0,256,48,jade);
      label('山 岚 线    ·    途 经 车 站',128,26,13,paper,1.74);
      for(let k=0;k<2;k++){
        const y=86+k*89;
        box(21,y,214,6,k?red:jade);
        ['青溪','竹野','松原','南岭','星湖','白石','花田','长桥','北川','云峰','山口','林海'].slice(k*6,k*6+6).forEach((s,i)=>{
          circle(24+i*41,y+3,8,k?red:jade);circle(24+i*41,y+3,4,paper);
          label(s,24+i*41,y+31,14,ink,1.67);
        });
      }
    }else if(j===8){
      box(0,0,256,256,'#111e20');
      label('下一站   松 原',128,97,29,'#ffb545',3.95);
      label('NEXT    SONGYUAN',128,205,13,'#ffdc9d',3.59);
    }else if(j===9){
      box(0,0,256,256,red);label('紧急破窗',128,88,48,paper,1.35);
      label('EMERGENCY',128,177,27,paper,1.6);
    }else if(j===10){
      label('山 岚 铁 路',128,92,38,red,1.97);
      label('LUGGAGE   072',128,181,26,ink,1.99);
    }else if(j===11){
      box(0,0,256,256,ink);label('¥  3.00',128,129,62,'#bfffbd',1.53);
    }else if(j===13){
      box(0,0,256,256,red);label('福',128,137,206,'#ffda79');
    }else if(j===15){
      box(0,0,256,256,'#7bada4');circle(174,72,37,'#ffcd7a');
      for(let k=0;k<4;k++){
        c.fillStyle=['#789783','#42736b','#2f534d','#143d3d'][k];
        c.beginPath();c.moveTo(0,256);
        for(let i=0;i<257;i++)c.lineTo(i,99+34*k+22*Math.sin(i*.032+1.9*k)+4*Math.sin(.14*i));
        c.lineTo(256,256);c.fill();
      }
      label('山 间 慢 行',75,39,23,paper,1.32);
      label('云 峰 · 青 溪     旅 行 季',119,227,15,paper,1.25);
    }else label(j===12?'茶':'果',128,131,134,j===12?jade:red,1.31);
    c.restore();
  }
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

const trainSurfaceGLSL=`
  uniform sampler2D uValley,uStudyPaper;
  uniform float uScrollX;
  uniform bool uModelSpring;

  float trainWindows(vec2 p,float soft) {
    float x=min(min(abs(p.x+7.41)-3.09,abs(p.x+.645)-2.95),abs(p.x-5.105)-1.96);
    return 1.-smoothstep(-soft,soft,max(x,abs(p.y-4.74)-1.38));
  }

  vec3 railView(int tag,vec3 n,vec3 p,vec3 c){
    vec3 ray=normalize(p-uCamera);
    float day=1.-uWinGlow;
    if(tag==75||tag==85||tag==90){
      vec2 q=vec2(.752+atan(ray.x,-ray.z)*.29+uScrollX*.00029,clamp(.372-1.33*ray.y,.055,.948));
      if(uReal)c=texture(uValley,q,-.48).rgb;
      else{
        c=mix(vec3(.35,.69,.92),vec3(.9,.96,1.),smoothstep(.19,.5,q.y));
        float h=.458+.03*cos(q.x*68.)+.019*sin(q.x*157.);
        c=mix(c,vec3(.32,.51,.55),smoothstep(h-.002,h,q.y));
        c=mix(c,vec3(.35,.55,.32),smoothstep(.49,.493,q.y-.018*sin(q.x*121.)));
        c=mix(c,vec3(.62,.71,.34),smoothstep(.52,.54,q.y));
      }
      if(tag==85||tag==90){
        vec2 uv=vec2(p.x+uScrollX*.428,p.z)*.21;
        vec3 field=vec3(.44,.55,.23);
        if(uReal)field*=.31+texture(uScans,vec3(uv,4.)).rgb*1.5;
        c=mix(field,c,smoothstep(17.,30.,-p.z));
        if(tag==90)c*=.39+.61*smoothstep(.16,.485,length(vLocalUv-.5));
      }
      c=pow(max(c,vec3(.001)),vec3(.89));
    }else if(tag==71||tag==73){
      vec2 t=vLocalUv;
      if(length(t-.5)>.426+.068*sin(27.*t.x)*sin(29.*t.y))discard;
      if(uReal){
        vec4 l=texture(uScans,vec3(t,tag==71?14.:16.),-.55);
        if(l.a<.41)discard;
        c*=.27+1.44*l.rgb/l.a;
      }
      c*=(1.21-.42*t.y)*(.62+.38*smoothstep(1.22,3.74,p.y));
    }else{
      c*=.74+.46*max(0.,dot(n,normalize(vec3(.7,.94,.43))));
      if(tag==79)c*=.65+.35*smoothstep(1.94,2.34,p.y);
      if(tag==65)c*=.84+.132*hash21(floor(vFabricPos.xy*vec2(10.,15.)));
      if(tag==79)c*=.84+.074*hash21(floor(vFabricPos.xy*17.));
      if(tag==70)c+=vec3(7.6,3.14,.53)*uWinGlow;
    }
    float dusk=4.*day*(1.-day);
    c*=mix(vec3(.12,.198,.36),vec3(1.11,1.072,1.035),day);
    c=c*mix(vec3(1.),vec3(1.39,.95,.75),dusk)+vec3(.26,.09,.012)*dusk*smoothstep(-.095,.025,ray.y);
    c=mix(c,vec3(.57,.64,.68)*(.16+.84*day),.053+.27*uRainOn);
    if(uCamera.z>-8.&&p.z< -8.22){
      vec2 pane=(uCamera+ray*((-8.23-uCamera.z)/ray.z)).xy;
      if(pane.y>6.63||pane.y<3.19||abs(pane.x+1.81)>8.9)return c;
      if(uRainOn>.01){
        vec2 tile=pane*vec2(10.,5.);
        float seed=hash21(floor(tile));
        vec2 d=fract(tile)-.18-.62*vec2(seed,fract(seed*97.));
        d.y*=1.59;
        float drop=1.-smoothstep(.041,.134,length(d));
        c=mix(c,c*.57+vec3(.24,.28,.33)*smoothstep(-.049,.053,d.y),drop*step(.38,seed));
        float run=fract(tile.y*.17+.45*seed-uTime*.18);
        c+=.09*bandLight(fract(tile.x)-.51,.035)*smoothstep(.75,1.,run);
      }
      float streak=pane.x+.39*pane.y;
      c+=vec3(.047,.057,.05)*(.29+bandLight(streak-2.,.44)+.46*bandLight(streak-2.65,.13));
      c+=vec3(1.,.8,.54)*bandLight(pane.y-5.86,.06)*(.04+.13*uWinGlow);
    }
    return c;
  }

  vec3 railCar(int tag,vec3 n){
    vec3 p=vWPos,c=vPaint;
    bool spring=tag>=128;
    if(spring){
      tag-=64;
      if(tag==82)tag=84;
    }else if(tag>=104){
      tag-=40;
      c=vec3(floor(vLocalUv.x/32.)/31.,mod(vLocalUv.x,32.)/31.,vLocalUv.y);
    }
    if(!spring&&uCamera.y>9.20&&(tag==88||(tag==67&&p.y>9.)))discard;
    if(p.z< -8.57||tag==75||tag==85)return railView(tag,n,p,c);
    if(tag==67)return min(vec3(1.),c*1.17+vec3(.24,.182,.125));
    if(tag==83){
      vec2 cell=floor(vLocalUv*4.),q=fract(vLocalUv*4.);
      int k=int(cell.x+4.*cell.y);
      if(k==5&&length(q-.5)>.5)discard;
      c=texture(uStudyPaper,(cell+clamp(q,.008,.992))*.25,-.63).rgb;
      if(k==8||k==6||k==11)return c;
    }
    vec3 eye=normalize(uCamera-p),r=reflect(-eye,n),a=abs(n);
    vec2 uv=a.y>.64?vFabricPos.xz:a.z>a.x?vFabricPos.xy:vFabricPos.zy;
    float edge=pow(1.-clamp(dot(eye,n),0.,1.),3.);
    float daylight=(1.-uWinGlow)*(1.-.68*uRainOn);
    float env=.11+.31*smoothstep(-.2,.6,r.y)+.52*bandLight(r.y-.28,.092)+.64*bandLight(r.y-.82,.12);
    float spec=.017;
    if(tag==78||tag==68||tag==87){
      vec2 weave=vec2(p.x,p.y-p.z)*vec2(6.,7.);
      float diamond=abs(fract(weave.x)-.5)+abs(fract(weave.y)-.5);
      float pattern=bandLight(diamond-.47,.076)+.64*bandLight(diamond,.16);
      float yarn=hash21(floor(weave*17.));
      c*=.933+.134*yarn;
      if(tag==78)c+=vec3(.045,.057,.037)*pattern;
      c+=vec3(.09,.107,.095)*edge;
      spec=.0015;
      if(tag==78)c*=.87+.13*smoothstep(1.12,1.45,p.y)+.19*n.y;
    }else if(tag==65){
      if(uReal)c*=.49+texture(uScans,vec3(uv*vec2(.29,1.13),0.)).rgb*1.35;
      spec=.042;
    }else if(tag==81){
      c*=.91+.18*hash21(floor(uv*87.));
      spec=.025+.124*edge;
    }else if(tag==66||tag==86){
      c*=.57+.49*env;
      spec=.26+.35*edge;
    }else if(tag==70||tag==89){
      c*=.77;
      spec=.097+.42*edge;
    }else if(tag==80){
      float grain=hash21(floor(uv*36.));
      c*=.945+.093*grain+.088*step(.941,grain);
      if(uReal)c*=.729+.43*texture(uScans,vec3(uv*.154,6.)).rgb;
      spec=.029;
    }else if(tag==79||tag==88){
      if(uReal)c*=.919+.145*texture(uScans,vec3(uv*.47,6.)).rgb;
      spec=.008;
    }else if(tag==71){
      c*=.87+.23*hash21(floor(uv*42.));
    }
    float ao=.18+.82*vAO;
    // Local occlusion in gaps narrower than the vertex bake.
    float seatX=min(min(abs(abs(p.x+7.395)-1.395),abs(abs(p.x+.535)-1.395)),abs(p.x-4.86));
    if(tag==78){
      ao*=1.-.54*pool((p-vec3(5.091,1.114,-6.242))*vec3(.84,2.,1.21),.454);
      ao*=1.-.32*pool(vec3(0.,p.y-1.114,p.z+6.81),.203);
      float seam=bandLight(fract(seatX/.246+.5)-.5,.08);
      if(seatX<.84&&p.y>1.09&&p.y<2.55)ao*=.994-.176*seam;
    }
    if(tag==79&&p.z<-7.81&&n.z>.9){
      ao*=1.-.36*exp(-abs(p.y-6.97)*3.7)-.265*exp(-abs(p.y-3.17)*5.);
      ao*=1.-.52*pool(vec3(seatX,p.y-1.58,0.),1.294);
      ao*=1.-.45*pool(vec3(p.x-8.817,(p.y-2.211)*.69,0.),1.29);
    }
    float up=.72+.28*n.y;
    vec3 light=vec3(.36,.309,.29)*up+vec3(.37,.48,.63)*daylight*up;
    light+=localLamp(p,n,vec3(clamp(p.x,-9.,9.),9.4,-3.61),vec3(1.38,1.085,.79),5.59);
    light+=localLamp(p,n,vec3(8.817,3.22,-5.72),vec3(1.32,1.07,.756),2.21);
    vec3 sky=vec3(clamp(p.x,-10.,6.7),4.57,-8.05);
    light+=localLamp(p,n,sky,vec3(1.46,1.71,1.82)*daylight,3.74);
    light+=vec3(.14,.097,.07)*up*pool(p-sky,4.);
    vec3 sun=vec3(.54,.669,-1.);
    vec2 patchXY=(p+sun*(p.z+8.17)).xy;
    float beam=trainWindows(patchXY,.108);
    beam*=1.-.79*bandLight(patchXY.y-3.446,.16);
    beam*=.77+.23*smoothstep(-.56,1.32,p.z);
    float mast=mod(patchXY.x+uScrollX-7.5+7.-1.33,14.)-7.;
    beam*=1.-.63*bandLight(mast,.151);
    light+=vec3(3.87,3.21,2.08)*daylight*beam*max(0.,dot(n,sun));
    vec3 shine=vec3(env*spec)*(.65+.35*daylight);
    if(tag==80){
      if(r.z<-.04){
        float pane=trainWindows((p+r*((-8.17-p.z)/r.z)).xy,.62);
        shine+=vec3(.083,.119,.148)*pane*daylight;
      }
      ao*=.34+.66*smoothstep(-6.89,-3.94,p.z);
      ao*=1.-.68*bandLight(seatX,1.303)*bandLight(p.z+6.51,1.073);
      ao*=1.-.63*pool(p-vec3(-10.796,0.,-5.546),.68);
      ao*=1.-.68*bandLight(p.x-8.817,1.576)*bandLight(p.z+7.014,1.275);
      shine+=vec3(.095,.029,.012)*pool((p-vec3(8.817,0.,-1.66))*vec3(1.,1.,.4),1.29);
      shine+=vec3(.043,.036,.027)*exp(-abs(p.z-2.694)*1.7);
      ao*=1.-.55*pool(p-vec3(-4.61,0.,-2.46),.71)*float(uModelSpring);
    }
    if(p.y<3.15&&tag!=80)light+=vec3(.11,.12,.125)*daylight;
    // Broad diffuse bounce under the windows and warm grazing light on the moquette.
    float windowBounce=trainWindows(vec2(p.x,4.67),.59)*pool(p-sky,3.08);
    light+=vec3(.37,.48,.57)*daylight*windowBounce;
    if(tag==78)shine+=vec3(.032,.027,.016)*daylight*windowBounce*(.37+edge);
    vec3 finish=kiln((c*c*light+shine)*ao*ao*.816);
    return finish*uBright*mix(vec3(1.),vec3(1.069,.984,.907),4.*uWinGlow*(1.-uWinGlow));
  }
`;


// Order matches the mesh ranges and the 2D helm. A station has one shared
// display atlas. Superseded loads cannot replace the current planet.
const orbitalBodies=['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune'];
const orbitalMoons=[null,null,'moon','phobos','io','titan','titania','triton'];
function orbitalTextures(gl){
  const instruments=stationInstruments(gl);
  let pending=null,active=null;
  function release(set){
    for(const tex of set.textures)if(tex)gl.deleteTexture(tex);
  }
  async function load(request){
    const {index}=request,body=orbitalBodies[index],moon=orbitalMoons[index];
    const names=[body+(index===2?'.png':'.jpg'),index===2?'clouds.jpg':index===5?'rings.png':null,
      index===2?'night.jpg':null,moon&&moon+'.jpg'];
    try{
      for(const name of names){
        request.textures.push(name?await loadMapTexture(gl,'space-'+name):null);
        if(pending!==request)return;
      }
      if(active)release(active);
      active=request;
    }finally{
      if(active!==request)release(request);
      if(pending===request)pending=null;
    }
  }
  return {
    dispose(){
      pending=null;
      if(active)release(active);
      active=null;
      gl.deleteTexture(instruments);
    },
    get index(){return active?.index;},
    instruments,
    get maps(){return active?.textures;},
    select(index){
      if(active?.index===index){pending=null;return;}
      if(pending?.index===index)return pending.promise;
      pending={index,textures:[]};
      return pending.promise=load(pending);
    }
  };
}

function stationInstruments(gl){
  const cv=Object.assign(document.createElement('canvas'),{width:2048,height:2048});
  const g=cv.getContext('2d'),blue='#4cdaff',gold='#ffaf59',white='#e2f8ff',dim='#236893',green='#55ffcc';
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const label=(s,x,y,n=18,c=white)=>{
    g.font='bold '+n+'px Consolas, monospace';g.fillStyle=c;g.fillText(s,x,y);
  };
  const line=(a,b,x,y,c,w=2)=>{
    g.beginPath();g.moveTo(a,b);g.lineTo(x,y);g.strokeStyle=c;g.lineWidth=w;g.stroke();
  };
  const ring=(x,y,r,c,w=2,a=0,b=Math.PI*2)=>{
    g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke();
  };
  const signal=(x,y,w,h,k,c)=>{
    g.beginPath();
    for(let i=0;i<=w;i++){
      let a=i*.03+k;
      g.lineTo(x+i,y+(Math.sin(a)+.46*Math.sin(3.12*a)+.21*Math.sin(13*a))*h*.31);
    }
    g.lineWidth=2.7;g.strokeStyle=c;g.stroke();
  };
  for(let i=0;i<16;i++){
    g.save();
    const wide=i<2||i===4||i===5;
    g.translate(i%4*512,(i>>2)*512);
    const h=wide?314:i===11||i===12||i===14?112:i===8?512:720;
    g.scale(1,512/h);
    g.beginPath();g.rect(0,0,512,h);g.clip();
    rect(0,0,512,h,'#031321');
    for(let k=0;k<720;k+=32){
      rect(k,0,1,h,'#114061');rect(0,k,512,1,'#114061');
    }
    if(i===13){
      rect(0,0,512,h,'#a93117');
      g.font='bold 396px "Microsoft YaHei",sans-serif';
      g.fillStyle='#ffcf51';g.fillText('福',58,506);
    }else if(i===11||i===12||i===14){
      rect(0,0,512,112,'#0e2233');
      label(i===11?'03  /  AIRLOCK':i===14?'04  /  AIRLOCK':'GALLEY   02',34,78,56,i===11?white:gold);
      rect(466,21,11,72,green);
    }else if(i===8||i===0||i===4){
      const x=i===8?256:179,y=i===8?256:166,r=i===8?239:118;
      ring(x,y,r,blue,4);
      for(let j=1;j<5;j++)ring(x,y,r*.19*j,dim);
      for(let j=0;j<72;j++){
        let c=Math.cos(j*Math.PI/36),s=Math.sin(j*Math.PI/36),d=r-(j%6?7:18);
        line(x+d*c,y+d*s,x+r*c,y+r*s,j%6?blue:white);
      }
      line(x-r,y,x+r,y,dim);line(x,y-r,x,y+r,dim);
      if(i===4){
        ring(x,y,77,blue,24,.21,2.8);ring(x,y,77,gold,24,3.3,6);
        for(let j=-3;j<=3;j++)line(x-48,y+j*17,x+48,y+j*17,white);
      }else{
        for(let j=0;j<3;j++){
          g.beginPath();g.ellipse(x,y,.93*r,.34*r,j*1.047+.43,0,Math.PI*2);
          g.strokeStyle=j===1?gold:blue;g.lineWidth=2.7;g.stroke();
        }
        ring(x,y,.128*r,white,7);ring(x+r*.44,y-r*.64,6,gold,7);
      }
      if(i!==8){
        label(i===0?'ORBIT  /  01':'ATTITUDE',18,26,20);
        ['ALT     KM','VELOCITY','PITCH'].forEach((s,k)=>{
          label(s,343,73+77*k,18,blue);
          label(['408.2','7.66','+03.2'][k],342,107+77*k,32,k===2?gold:white);
        });
        rect(335,283,146,5,green);
      }
    }else if(i===1||i===5){
      label(i===1?'SPECTRUM  /  02':'UPLINK   135.70',20,31,22);
      signal(12,93,484,86,i,blue);signal(12,112,484,61,i+4,white);
      for(let j=0;j<68;j++){
        const a=32+Math.sin(.165*j+i)*24+(j*17%41);
        rect(16+7.1*j,269-a,5,a,j>48?gold:blue);
      }
      label('12.2    24.5    36.7    48.0    60.1',14,299,18);
    }else{
      const c=i%2?blue:gold;
      label(({2:'PRESS',3:'PWR',6:'COMMS',7:'RADAR',9:'O₂  /  LIFE',10:'RMS  /  ARM'})[i]||'SYS',22,61,48);
      rect(18,86,468,7,c);
      if(i===7){
        for(let j=1;j<=4;j++)ring(250,298,j*44,blue,3);
        for(let k=0;k<12;k++)line(250,298,250+177*Math.cos(k*.524),298+177*Math.sin(k*.524),dim);
        line(250,298,386,185,green,6);
        ring(186,393,12,gold,9);ring(328,243,9,white,6);
      }else if(i%2){
        ring(250,303,146,dim,23);ring(250,303,146,c,24,3.37,7.5);
        label(i===9?'98.2':'80.5',144,328,82);
      }else{
        for(let j=0;j<8;j++){
          rect(23,135+j*41,452,17,dim);
          rect(23,135+j*41,124+(j*111+i*23)%320,17,j%3?blue:gold);
        }
      }
      signal(18,527,469,112,.51*i,green);
      label(i===10?'STANDBY':'NOMINAL',25,660,47,white);
      rect(426,625,49,37,green);
    }
    g.restore();
  }
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

// Pixel meshes and point clouds use a common palette without photo downloads.
const pixelOrbitGLSL=`
  uniform int uPixelOrbit;
  uniform float uOrbitT;
  vec3 pixelWorld(int tag,vec3 p,vec3 n){
    int i=uPixelOrbit;
    if(tag==43||tag==44){
      if(tag!=i+38)discard;
      float d=length(p-vec3(-2.04,3.46,-10.16));
      if(i==5&&d>2.84&&d<2.93)discard;
      return (i==5?vec3(.943,.785,.531):vec3(.378,.697,.787))*(.76+.158*cos(44.*d));
    }
    if(tag==21 && i<2)discard;
    float day=smoothstep(-.26,.77,dot(n,normalize(vec3(-.91,.42,.38))));
    float a=atan(n.x,n.z)+uOrbitT*(i==1?-.04:.046);
    float h=i==6?n.x:n.y;
    float grain=.062*sin(a*9.+3.*sin(h*18.))+.031*cos(a*18.-h*37.);
    float bands=sin(28.*h+3.*grain)+.37*sin(h*61.);
    vec3 col;
    if(tag==21){
      col=i==4?vec3(.916,.774,.369):i==5?vec3(1.,.683,.238):i==7?vec3(.785,.845,.923):vec3(.621,.56,.52);
      col+=grain*1.64;
    }else if(i==0)col=vec3(.651,.633,.62)+grain*1.97;
    else if(i==1)col=vec3(.938,.697,.352)+grain+.058*bands;
    else if(i==3)col=mix(vec3(.884,.367,.184)+1.64*grain,vec3(.94,.858,.77),step(.902,abs(h)));
    else if(i==4){
      col=mix(vec3(.724,.391,.232),vec3(.994,.882,.706),.5+.415*bands);
      if(length(vec2(sin(a+.27),3.*(h+.327)))<.26)col=vec3(.855,.367,.154);
    }else if(i==5)col=vec3(.941,.797,.573)+bands*.067;
    else if(i==6)col=vec3(.373,.851,.888)+bands*.018;
    else if(i==7)col=vec3(.147,.388,.871)+bands*.057+grain;
    else col=mix(vec3(.063,.352,.824),vec3(.239,.648,.334),step(.018,grain));
    return col*(.184+.927*day);
  }
`;

const stationSurfaceGLSL=`
  uniform sampler2D uEarthMap,uCloudMap,uNightMap,uMoonMap,uFlight;
  const vec3 earthOrigin=vec3(-3.148,4.895,-17.84);
  const vec3 moonOrigin=vec3(7.571,6.857,-20.41);
  const vec3 solarDir=vec3(-.871,.425,.245);


  uniform int uOrbit;
  uniform float uOrbitT;
  uniform bool uMapped;
  const float bodyRadius[8]=float[8](3.31,4.151,4.456,3.794,4.755,3.212,3.212,4.088);
  const vec3 limbTint[8]=vec3[8](vec3(.016,.015,.013),vec3(1.,.742,.342),vec3(.113,.56,1.),
    vec3(.67,.351,.211),vec3(.53,.369,.245),vec3(.652,.517,.359),vec3(.217,.834,.922),vec3(.19,.44,1.));
  const float drift[8]=float[8](.00064,-.0013,.00114,.00178,.0031,.0026,-.00134,.0021);
  vec3 polarAxis(){
    vec2 t=uOrbit==5?vec2(.394,-.263):vec2(.436,1.372);
    return vec3(-sin(t.y)*cos(t.x),cos(t.y)*cos(t.x),sin(t.x));
  }
  float iceDensity(float radius){
    float q=(radius-1.125)/1.089;
    if(q<0.||q>1.)return 0.;
    return textureLod(uCloudMap,vec2(clamp(q,.001,.999),.5),0.).a;
  }
  vec3 ringLight(vec3 p){
    vec3 v=(p-earthOrigin)/bodyRadius[uOrbit];
    float rad=length(v),density=uOrbit==5?iceDensity(rad):1.;
    if(density<.047)discard;
    float shadow=dot(v,solarDir)<0.?smoothstep(.884,1.011,length(cross(v,solarDir))):1.;
    float grain=.943+.034*sin(rad*134.)+.029*sin(rad*71.);
    vec3 ice=uOrbit==5?mix(vec3(.405,.362,.311),vec3(.994,.914,.759),density):vec3(.399,.672,.731);
    return ice*grain*(.127+.872*shadow)*(.29+.71*sqrt(density));
  }
  vec3 otherWorld(bool mainBody,vec3 p,vec3 normal,vec3 eye){
    vec3 n=normalize(normal);
    float lambert=dot(n,solarDir);
    float rim=1.-clamp(dot(n,eye),0.,1.);
    vec2 uv=vLocalUv;
    if(!mainBody){
      vec3 rock=texture(uMoonMap,uv,-.53).rgb;
      if(uOrbit==6||uOrbit==7)rock*=1.18;
      float scatter=uOrbit==5?.155:.072;
      return rock*(scatter+1.05*sqrt(max(0.,lambert)))*(1.-.17*rim)
        +(uOrbit==5?vec3(.52,.31,.084):vec3(.027,.04,.058))*rim*rim;
    }
    uv.x+=uOrbitT*drift[uOrbit];
    vec3 base=texture(uEarthMap,uv,-.52).rgb;
    if(uOrbit==0||uOrbit==3){
      vec3 next=texture(uEarthMap,uv+vec2(.00093,-.00068),-.53).rgb;
      lambert+=clamp(dot(base-next,vec3(.38,.64,.23)),-.126,.126);
      if(uOrbit==3)base=mix(base,vec3(.94,.889,.776),smoothstep(.447,.485,abs(uv.y-.5))*.67);
    }
    if(uOrbit==4)base=mix(vec3(dot(base,vec3(.3,.57,.13))),base,1.47);
    if(uOrbit==5)base*=vec3(.963,.969,1.);
    if(uOrbit==6)base*=vec3(.837,.984,.986);
    if(uOrbit==7)base=mix(base,vec3(.204,.647,.843),.151);
    float shadow=1.;
    if(uOrbit==5){
      vec3 v=(p-earthOrigin)/bodyRadius[5],axis=polarAxis();
      float t=-dot(v,axis)/dot(axis,solarDir);
      if(t>0.)shadow=1.-.78*iceDensity(length(v+solarDir*t));
    }
    float day=smoothstep(-.139,.224,lambert);
    float diffuse=.052+day*(.281+.757*sqrt(max(0.,lambert)))*shadow;
    vec3 edge=limbTint[uOrbit]*(.104+.56*day)*pow(rim,3.2);
    if(uOrbit>=4||uOrbit==1)diffuse+=.036;
    return max(vec3(0.),base*diffuse+edge);
  }
  vec3 starlight(vec2 q,float freq){
    vec2 uv=q*freq,k=floor(uv);
    float a=hash21(k);
    vec2 point=fract(uv)-.14-.72*vec2(hash21(k+16.3),hash21(k+25.2));
    float d=dot(point,point);
    float halo=exp2(-d*41.)*.25;
    float core=exp2(-d*(freq<60.?365.:87.));
    return mix(vec3(.48,.754,1.),vec3(1.,.89,.69),hash21(k+2.4))
           *(core+halo)*pow(a,12.)*(freq<60.?1.5:.84);
  }
  vec3 starField(vec3 ray){
    vec2 skyUv=vec2(atan(ray.x,-ray.z),asin(clamp(ray.y,-1.,1.)));
    vec3 stars=starlight(skyUv,45.)+starlight(skyUv,133.);
    float haze=exp2(-70.*pow(abs(skyUv.y-skyUv.x*.4+.11),2.));
    vec3 sky=vec3(.004,.009,.026)+vec3(.039,.064,.119)*haze+stars*.75;
    // Project the thin atmosphere on the sky, so its luminous edge extends
    // beyond the opaque globe without an extra transparent rendering pass.
    vec3 v=earthOrigin-uCamera;
    vec3 b=ray*max(0.,dot(ray,v))-v;
    // Project the oblate limb, not a circular glow behind the poles.
    float axialRatio=uOrbit==5?.904:uOrbit==4?.935:uOrbit==6?.977:uOrbit==7?.983:1.;
    vec3 axis=(uOrbit==5||uOrbit==6)?polarAxis():uOrbit==4?vec3(-.082,.995,-.06):vec3(0.,1.,0.);
    float d=max(0.,length(b+axis*dot(b,axis)*(1./axialRatio-1.))-bodyRadius[uOrbit]);
    float phase=smoothstep(-.52,.65,dot(normalize(b),solarDir));
    sky+=limbTint[uOrbit]*(.13+.87*phase)*(.73*exp(-d*13.)+.28*exp(-d*2.42));
    return sky;
  }
  vec2 sphereMap(vec3 n){
    return vec2(.5+atan(n.x,n.z)*.15915494,.5-asin(clamp(n.y,-1.,1.))*.31830989);
  }
  vec3 planetSurface(bool earth,vec3 p,vec3 eye){
    vec3 n=normalize(p-(earth?earthOrigin:moonOrigin));
    float light=dot(n,solarDir);
    float rim=1.-clamp(dot(n,eye),0.,1.);
    vec2 uv=sphereMap(n);
    if(!earth){
      vec3 rock=texture(uMoonMap,uv,-.71).rgb;
      float elev=dot(rock,vec3(.299,.587,.114));
      float rough=texture(uMoonMap,uv+vec2(.0011,-.001),-.7).r;
      float relief=clamp((elev-rough)*1.93,-.21,.21);
      vec3 moon=max(vec3(.025),rock*1.52-.293);
      moon*=vec3(1.,.972,.92)*(.085+.978*smoothstep(-.08,.646,light+relief));
      return moon+vec3(.024,.036,.061)*rim;
    }
    // Clouds rotate slightly faster; a second offset sample casts their shadow.
    uv.x+=.145+uTime*.00114;
    vec2 wind=uv+vec2(.006+uTime*.00036,0.);
    vec3 albedo=texture(uEarthMap,uv,-.68).rgb;
    float cloud=texture(uCloudMap,wind,-.72).r;
    float shade=texture(uCloudMap,wind+vec2(-.0019,-.001),-.52).r;
    float night=texture(uNightMap,uv,-.55).r;
    float sea=smoothstep(.014,.113,albedo.b-albedo.g);
    vec3 base=mix(albedo*vec3(.994,1.145,1.138),vec3(.012,.172,.392)+albedo*.47,sea);
    base*=1.-.47*shade;
    base+=sea*vec3(.69,.769,.844)*pow(max(dot(n,normalize(eye+solarDir)),0.),53.);
    base=mix(base,vec3(1.11,1.135,1.16),smoothstep(.036,.972,cloud));
    float sun=smoothstep(-.143,.28,light);
    vec3 city=vec3(1.,.66,.29)*smoothstep(.051,.721,night)*(1.-.71*cloud);
    vec3 col=base*(.052+sun*(.521+.438*max(light,0.)))+city*(1.-sun)*1.7;
    col+=vec3(.014,.051,.143)*(.23+sun);
    col+=vec3(.217,.626,1.)*(.14+.91*smoothstep(-.52,.6,light))*pow(rim,2.53);
    return col;
  }

  vec3 cockpit(int tag,vec3 n){
    vec3 p=vWPos,c=vPaint,eye=normalize(uCamera-p);
    if(tag>=128){
      tag-=64;
      if(tag==82)tag=81;
    }else if(tag>=104){
      tag-=40;
      c=vec3(floor(vLocalUv.x/32.)/31.,mod(vLocalUv.x,32.)/31.,vLocalUv.y);
    }
    if(tag==75)return starField(-eye);
    if(tag==78||tag==79||tag==86){
      if(!uMapped)discard;
      if(tag==86)return ringLight(p)*uBright;
      if(uOrbit!=2)return otherWorld(tag==78,p,n,eye)*uBright;
      return planetSurface(tag==78,p,eye)*uBright;
    }
    if(p.y>9.99&&uCamera.y>10.36&&p.z> -7.73)discard;
    if(tag==67)return c*vec3(1.13,1.18,1.34)*uBright;
    if(tag==83||tag==85){
      vec2 cell=tag==85?vec2(0.,2.):floor(vLocalUv*4.);
      vec2 uv=tag==85?vLocalUv:fract(vLocalUv*4.);
      if(tag==85&&length(uv-.5)>.486)discard;
      vec3 display=texture(uFlight,(cell+clamp(uv,.006,.994))*.25,-.71).rgb;
      if(tag==85){
        vec2 v=uv-.5;
        float sweep=fract(atan(v.y,v.x)*.159155-uTime*.083);
        display+=vec3(.024,.39,.58)*pow(sweep,9.);
      }else{
        display+=vec3(.013,.061,.082)*bandLight(fract(uv.y-uTime*.167)-.5,.08);
      }
      return (display*1.192+vec3(.002,.017,.027))*uBright;
    }
    if(p.z< -10.){
      if(uOrbit!=2)discard;
      if(tag==82){
        vec2 cell=abs(fract(vLocalUv*vec2(4.,6.))-.5);
        float grid=1.-smoothstep(.411,.497,max(cell.x,cell.y));
        c=mix(vec3(.309,.453,.666),vec3(.072,.21,.447),grid);
      }
      return c*(.39+.99*max(dot(n,solarDir),0.))+.049;
    }

    vec3 r=reflect(-eye,n);
    float ao=.194+.806*vAO;
    vec3 a=abs(n);
    vec2 uv=a.y>.65?p.xz:a.x>a.z?p.zy:p.xy;
    float edge=pow(1.-clamp(dot(n,eye),0.,1.),3.);
    float rough=.032;
    if(uReal){
      c*=.847+.25*texture(uScans,vec3(uv*.423,6.)).rgb;
    }
    vec3 shine=vec3(0.);
    if(tag==66){
      float brush=hash21(floor(uv*vec2(8.,155.)));
      c*=.817+.153*brush;
      rough=.125;
    }
    if(tag==84)rough=.004;
    if(tag==80){
      vec2 plate=fract((p.xz+vec2(1.51,.995))/vec2(3.028,2.083));
      vec2 d=abs(plate-.5);
      float joint=smoothstep(.49,.497,max(d.x,d.y));
      float bolt=1.-smoothstep(.012,.022,length(d-vec2(.451,.436)));
      c*=1.-joint*.61-bolt*.59;
      c*=.926+.074*hash21(floor(p.xz*.83));
      float track=abs(abs(p.x)-3.085);
      shine+=vec3(.019,.163,.33)*exp(-track*5.4);
      float panel=abs(abs(p.x)-6.43);
      ao*=1.-.89*bandLight(panel,3.44)*bandLight(p.z-.765,2.33);
      ao*=1.-.79*exp2(-dot(p.xz-vec2(0.,-2.61),p.xz-vec2(0.,-2.61))*.354);
      ao*=.54+.46*smoothstep(-8.,-4.61,p.z);
      float reflected=exp(-abs(p.z-2.76)*.72);
      shine+=vec3(.041,.121,.188)*reflected*bandLight(p.x,2.1);
      shine+=vec3(.015,.059,.08)*exp(-abs(p.z-4.)*.72)*bandLight(panel,2.9);
      shine+=vec3(.173,.066,.009)*exp(-abs(p.x-7.49)*3.)*bandLight(p.z+2.,4.);
    }
    float strip=bandLight(r.y-.59,.047)+.62*bandLight(r.y-.13,.062);
    shine+=vec3(.73,.91,1.)*rough*(.063+.31*edge+.62*strip+.24*max(0.,r.y));
    vec3 light=vec3(.154,.19,.284)*(.68+.32*n.y);
    vec3 sky=vec3(clamp(p.x,-8.4,8.4),clamp(p.y,2.,8.),-8.88);
    light+=localLamp(p,n,sky,vec3(.368,.862,1.63),6.29);
    vec3 overhead=vec3(.881,1.058,1.156)*(1.07-.61*uWinGlow);
    light+=localLamp(p,n,vec3(sign(p.x)*3.,10.2,clamp(p.z,-7.,7.)),overhead,7.51);
    light+=localLamp(p,n,vec3(0.,8.66,4.58),overhead*.81,10.);
    light+=localLamp(p,n,vec3(sign(p.x)*6.79,3.356,1.17),vec3(.146,.917,1.434),2.78);
    light+=localLamp(p,n,vec3(0.,1.92,-2.61),vec3(.066,.883,1.77),2.4);
    light+=localLamp(p,n,vec3(sign(p.x)*9.47,6.42,-6.),vec3(1.48,.541,.114),2.78);
    if(tag==66&&p.y<.348&&p.z> -1.61){
      shine+=vec3(.017,.071,.119)*bandLight(p.z-1.52,1.34);
    }
    if(p.z< -7.5){
      vec2 b=abs(vec2(p.x,p.y-5.25));
      float border=max(max(b.x-9.28,b.y-4.18),.707*(b.x+b.y-11.57));
      shine+=vec3(.049,.221,.361)*exp(-abs(border)*5.21);
    }
    return kiln((c*c*light+shine)*ao*ao*(uReal?.949:1.31))*uBright;
  }
`;

// RGB holds integrated sunlight, sky fill and transmittance along a spherical
// ray. Only the visible sky is resampled, even on cached wallpaper frames.
const flightSkyGLSL=`
    uniform bool uFlightSky, uFlightMist;
    uniform sampler2D uCloudSea;
    uniform vec2 uFlightScale;
    uniform mat4 uFlightView;
    uniform float uFlightDusk;

    // The terrace and airship never share a frame. Reuse the panorama sampler
    // and camera transform so clouds can drift without invalidating the city.
    uniform vec3 uRoofSky;
    vec3 roofPanorama(vec2 uv){
      vec3 ray=normalize(vec3((2.*uv-1.)*uFlightScale,-1.)*mat3(uFlightView));
      float az=atan(ray.x,-ray.z);
      float alt=asin(clamp(ray.y,-1.,1.));
      float h=smoothstep(-.049,.255,alt);
      // Map the horizon above the distant hills. Repeat longitude only.
      vec2 st=vec2(.851+az*.159154943+fract(uRoofSky.z*.000117),
                   1.-(.119+alt*1.235)*1.27323954);
      float mip=max(0.,log2(1240.*uFlightScale.y/uTexSize.y));
      vec3 sampleSky=textureLod(uCloudSea,st,mip).rgb;
      float lum=dot(sampleSky,vec3(.2126,.7152,.0722));
      float cloud=1.-smoothstep(.079,.31,sampleSky.b-sampleSky.r);
      vec3 day=mix(vec3(lum),sampleSky,1.64);
      day+=vec3(-.096,.053,.124)*(1.-cloud)+vec3(.079,.071,.063)*cloud;
      day+=vec3(.091,.081,.046)*max(0.,ray.x);
      day=mix(day,vec3(.789,.912,.984),.56*(1.-smoothstep(-.043,.094,alt)));
      float dark=smoothstep(.68,.977,uRoofSky.y);
      float gold=smoothstep(.068,.653,uRoofSky.y)*(1.-dark);
      vec3 sky=day;
      if(gold>0.){
        float sun=max(0.,dot(ray,normalize(vec3(.463,.071,-1.))));
        float glow=pow(sun,14.);
        vec3 sunset=mix(vec3(1.,.584,.265),vec3(.256,.339,.611),h);
        sunset+=vec3(.591,.215,.022)*glow;
        // Tint the photographed luminance continuously across thin edges.
        vec3 shadow=mix(sunset,vec3(.467,.271,.423),.49);
        float light=smoothstep(.507,.987,lum);
        vec3 rim=mix(shadow,vec3(1.22,.794,.513),light);
        vec3 evening=mix(sunset,rim,cloud)+vec3(1.,.74,.38)*(.57*pow(sun,157.)+
                     smoothstep(.99967,.99988,sun)*(1.-cloud*.92));
        sky=mix(day,mix(evening,vec3(1.,.686,.437),.43*(1.-smoothstep(-.036,.071,alt))),gold);
      }
      if(dark>0.){
        vec3 blue=mix(vec3(.097,.156,.291),vec3(.011,.039,.119),h);
        vec2 p=vec2(az,alt)*128.;
        float stars=step(.974,skyHash(floor(p)).x)*(1.-smoothstep(.01,.157,length(fract(p)-.5)));
        vec3 night=mix(blue+stars*.732,vec3(.158,.218,.346)*lum,cloud);
        sky=mix(sky,night,dark);
      }
      return mix(sky,vec3(.477,.556,.647)*(1.-.74*dark),1.-uSkyClarity);
    }

    vec3 flightSky(vec2 uv) {
      vec3 v=normalize(vec3((2.*uv-1.)*uFlightScale,-1.)*mat3(uFlightView));
      float az=atan(v.x,-v.z);
      float alt=asin(clamp(v.y,-1.,1.));
      // The apparent horizon stays just above the rail. Near banks move faster.
      alt+=.103*cos(alt);
      float drift=mod(.00032*uTime,1.);
      vec2 st=vec2(.5+az/6.283185,.333333-alt/2.356194);
      st.x+=drift;
      vec3 vol=alt>.35?vec3(0.,0.,1.):textureLod(uCloudSea,st,0.).rgb;
      float dusk=uFlightDusk, night=smoothstep(.105,1.,uStarVis);
      vec3 horizon=mix(vec3(.976,.882,.767),vec3(1.,.503,.248),dusk);
      vec3 zenith=mix(vec3(.075,.423,.837),vec3(.198,.152,.434),dusk);
      float elevation=1.-exp(-max(alt,0.)*6.65);
      vec3 clearAir=mix(horizon,zenith,elevation);
      clearAir=mix(clearAir,mix(vec3(.232,.329,.58),vec3(.015,.042,.126),elevation),night);
      vec3 shade=mix(vec3(.282,.478,.718),vec3(.331,.213,.456),dusk);
      vec3 warm=mix(vec3(1.04,.899,.69),vec3(1.16,.579,.261),dusk);
      vec3 fill=mix(vec3(.344,.31,.207),vec3(.49,.239,.137),dusk);
      vec3 lit=shade*(1.-vol.b)+(warm-shade)*vol.r*.847+fill*vol.g;
      lit=mix(lit,vec3(.056,.10,.213)*(1.-vol.b)+vol.r*vec3(.219,.341,.508)
        +vol.g*vec3(.086,.151,.237),night);
      vec3 diskDir=normalize(vec3(-.279,.078-.075*dusk+.06*night,-1.));
      float halo=length(v-diskDir);
      vec3 beams=vec3(1.,.666,.314)*(.177*exp(-halo*3.6)+.44*exp(-halo*22.));
      if(night>.0){
        vec2 stars=vec2(az,alt)*1.25;
        clearAir+=night*smoothstep(.025,.26,alt)*(starLayer(stars,48.,.001,false)+starLayer(stars,17.,.001,true));
      }
      clearAir+=mix(beams,vec3(.26,.51,.92)*.38*exp(-halo*9.),night);
      if(halo<.026){
        vec2 face=(v.xy-diskDir.xy)*40.;
        float maria=skyNoise(face*2.7)+.43*skyNoise(face*7.)+.18*skyNoise(face*21.);
        vec3 lunar=vec3(.921,.964,1.)*(.688+.288*smoothstep(.45,1.1,maria)-.138*face.x);
        clearAir=mix(clearAir,mix(vec3(1.26,1.18,.857),lunar,night),1.-smoothstep(.023,.025,halo));
      }
      if(alt<.213 && alt>-.066 && vol.b>.001){
        vec2 ridge=vec2(.5+az/6.283185,clamp((.38-(alt+.009)*1.53)/2.64,.001,.165));
        vec3 mt=textureLod(uCloudSea,ridge,0.).rgb;
        vec3 rock=mix(vec3(.232,.316,.456),vec3(.132,.106,.246),dusk);
        vec3 ice=rock+mt.g*vec3(.167,.21,.26)+warm*mt.r*.673;
        float mist=.18+.63*mt.b+.66*(1.-smoothstep(-.058,.092,alt));
        clearAir=mix(clearAir,ice*(1.-.697*night)+beams*.52,
                     (1.-smoothstep(.72,.97,mt.b))*clamp(1.-mist,0.,1.));
      }
      if(vol.b>.01 && alt<.07){
        vec3 farBank=textureLod(uCloudSea,vec2(st.x+.393-.73*drift,.333-(alt+.019)*1.14),1.).rgb;
        vec3 haze=mix(shade,warm,.24+.53*farBank.r)+fill*.43;
        clearAir=mix(clearAir,haze*(1.-.658*night),.72*(1.-farBank.b)*(1.-smoothstep(.0,.07,alt)));
      }
      return lit+clearAir*vol.b+beams*(1.-night)*.27;
    }
    vec3 flyingMist(vec3 col,vec2 uv,float depth){
      vec3 dir=normalize(vec3((2.*uv-1.)*uFlightScale,-1.)*mat3(uFlightView));
      float alt=asin(clamp(dir.y,-1.,1.));
      float pitch=asin(clamp(uFlightView[1][2],-1.,1.));
      float elevation=alt+.264+pitch+.047*sin(.091*uTime);
      if(elevation>.23)return col;
      float az=atan(dir.x,-dir.z);
      // An independent near bank passes between the observer and the keel.
      vec2 st=vec2(.753+az/6.283185+.00242*uTime,.33333-elevation/2.356194);
      vec3 fog=textureLod(uCloudSea,st,1.).rgb;
      float mask=(1.-fog.b)*(1.-smoothstep(-.116,.18,elevation));
      vec3 tint=mix(vec3(.958,.951,.884),vec3(1.,.68,.47),uFlightDusk);
      tint=mix(tint,vec3(.307,.428,.677),smoothstep(.105,1.,uStarVis));
      float veil=mix(.48,.813,step(.98,depth))*(1.-smoothstep(.27,.79,pitch));
      return mix(col,tint*(.46+fog.r*.48+.28*fog.g)*uBright,veil*mask);
    }
`;

const setLighting = {
  airship:`
    vec3 p=vWPos, eye=normalize(uCamera-p);
    float night=smoothstep(.72,1.,uWinGlow);
    vec3 lamp=localLamp(p,N,vec3(8.,1.34,-.47),vec3(2.65,.68,.092),2.28);
    lamp+=localLamp(p,N,vec3(-6.24,2.4,.96),vec3(1.92,.758,.26),2.64)*uWinGlow;
    lamp+=localLamp(p,N,vec3(4.6,1.,-3.6),vec3(2.24,.905,.23),2.13)*uWinGlow;
    vec3 sunTint=mix(vec3(1.,.804,.59),vec3(1.,.477,.16),uWinGlow);
    sunTint=mix(sunTint,vec3(.27,.5,.92),night);
    float rim=pow(1.-clamp(dot(N,eye),0.,1.),3.);
    float light=sun*max(dot(N,normalize(uSunDir)),0.);
    if(tId==81){
      // Scalloped seams along the gores, banded silk and embroidered piping.
      float angle=atan(p.y-12.85,p.z-2.4);
      float a=abs(p.x);
      float v=angle*5.093;
      float seam=abs(fract(v+.5)-.5);
      float belt=abs(a-7.74);
      float w=abs(belt-.945);
      float thread=abs(a-3.76-.08*cos(v*3.14159));
      float scarlet=max(1.-smoothstep(.85,.885,belt),smoothstep(12.55,12.59,a));
      scarlet=max(scarlet,1.-smoothstep(.084,.11,thread));
      vec3 dye=mix(vec3(.972,.812,.574),vec3(.681,.131,.062),scarlet);
      if(w<.077||abs(a-12.18)<.108||abs(a-11.78)<.047)dye=vec3(.935,.548,.154);
      if(abs(belt-1.11)<.055||abs(a-11.42)<.21)dye=vec3(.077,.304,.311);
      // Enamel compass medallion and pinstriped wings, mirrored to port.
      vec2 crest=vec2(p.x,(p.y-12.24)*1.032);
      float r=length(crest);
      vec3 gold=vec3(.951,.658,.244), teal=vec3(.027,.228,.241);
      if(a<3.46 && abs(crest.y)<.73){
        float stripe=abs(fract((crest.y-.153*a)*3.68)-.5);
        if(a<3.01+.814*crest.y && stripe<.32)dye=teal;
      }
      if(r<1.82){
        float phi=atan(crest.y,crest.x);
        dye=r<1.57?teal:r<1.71?gold:teal;
        if(r>1.21 && r<1.48 && abs(sin(24.*phi))<.193)dye=gold;
        vec2 q=abs(crest);
        float cardinal=max(q.x,q.y)+4.62*min(q.x,q.y);
        float diagonal=max(q.x,q.y)+1.48*abs(q.x-q.y);
        if(diagonal<.676)dye=gold;
        if(cardinal<1.509)dye=sin(phi*4.)>0.?vec3(1.,.904,.677):gold;
        if(r<.18)dye=vec3(.71,.135,.071);
      }
      if(uReal)dye*=.948+.125*texture(uScans,vec3(p.x*.43,v*.28,20.)).r;
      dye*=.982-.16*exp(-seam*24.)+.048*cos(seam*6.);
      float sky=.33+.67*smoothstep(-1.,.28,N.y);
      vec3 glow=mix(vec3(1.03,.86,.662),sunTint,.66);
      col=dye*(vec3(.88,.866,.893)*sky+glow*(.17+.45*light)+.084*rim);
      col*=mix(vec3(1.),vec3(.41,.502,.768),night)*uBright;
      col+=dye*vec3(.403,.148,.038)*uWinGlow*(1.-sky);
    }else if(tId==70){
      vec3 r=reflect(-eye,N);
      float band=step(.8,fract((p.y+.035)*4.));
      vec3 glass=mix(vec3(.036,.159,.23),vec3(.609,.823,.91),smoothstep(-.56,.98,r.y));
      glass+=vec3(.27,.26,.15)*smoothstep(.865,.962,cos(17.*(p.x+p.y*.56+p.z)));
      col=mix(glass,vec3(1.,.611,.202)*(.93+.13*band),uWinGlow*.92)+.117*rim;
    }else if(tId>=64 && tId!=67){
      vec3 dye=albedo;
      if(tId==80){
        vec2 uv=p.xz*vec2(.16,1.96);
        float row=floor(uv.y);
        uv.x+=hash21(vec2(row,1.));
        float hue=hash21(floor(uv));
        vec2 edge=abs(fract(uv)-.5);
        float join=max(smoothstep(.491,.50,edge.x),smoothstep(.461,.5,edge.y));
        dye=mix(vec3(.477,.239,.118),vec3(.817,.516,.264),.29+.59*hue);
        if(uReal){
          vec3 wood=texture(uScans,vec3(uv.y*.23,uv.x+.34*row,0.)).rgb;
          dye*=.659+.89*wood.g;
        }
        dye*=1.-.53*join;
        dye*=.972+.048*sin(uv.y*103.+sin(uv.x*16.));
        if(length((edge-vec2(.476,.276))*vec2(11.,1.))<.043)dye*=.34;
      }
      vec3 ambient=mix(vec3(.558,.664,.834),vec3(.153,.226,.432),uWinGlow)*(.861+.21*N.y);
      vec3 irradiance=ambient*ambient+sunTint*light*(1.45-.74*night)+lamp;
      if(tId==80)irradiance+=vec3(.275,.135,.062)*(1.-night)+vec3(.026,.033,.063)*night;
      vec3 spec=vec3(0.);
      if(tId==66||tId==85||tId==83) {
        vec3 r=reflect(-eye,N);
        float refl=smoothstep(.03,.18,r.y)-smoothstep(.28,.79,r.y);
        spec=dye*sunTint*(.094+.53*refl+.27*rim);
        spec+=sunTint*2.5*pow(max(dot(r,normalize(uSunDir)),0.),38.);
        if(tId==83) spec*=.28;
      }
      col=kiln((dye*dye*irradiance+spec)*ao*ao*.79)*uBright;
    }else if(tId!=6 && tId!=5){
      col=grade(col,albedo,lamp*ao,.871);
    }`,
  desert:`
    vec3 p=vWPos;
    vec3 sunlit=vec3(1.14,.84,.56)*max(0.,dot(N,normalize(vec3(.59,.93,.4))))*uBright;
    if(p.y<.05&&p.x<.2&&p.z<3.)sunlit*=.14;
    col=grade(col*vec3(1.1,.92,.82),albedo,sunlit*ao,.76);
    if(tId==78)col=vPaint*(1.-.7*uWinGlow);
    if(tId==79)col=mix(vec3(1.,.84,.65),vPaint,smoothstep(6.,15.,p.y))*(1.-.84*uWinGlow);`,
  nightferry:`
    vec3 p=vWPos;
    vec3 l=localLamp(p,N,vec3(-7.2,2.9,4.2),vec3(2.8,1.22,.36),3.1);
    vec3 d=p-vec3(abs(p.x+1.5)<abs(p.x-7.2)?-1.5:7.2,2.7,.2);
    l+=vec3(1.67,.71,.27)*pool(d,2.32);
    col=grade(col,albedo,l*ao,.92);
    if(tId==78)col=vPaint;
    if(tId==79)col=mix(vec3(.61,.41,.39),vPaint,smoothstep(4.,16.,p.y));
    if(N.y>.85&&p.y<.31)col+=vec3(.46,.19,.05)*pool(d*vec3(2.8,.26,.38),1.42)*(.78+.22*sin(26.*p.z+uTime));`,
  greenhouse:`
    vec3 p=vWPos;
    vec3 l=localLamp(p,N,vec3(sign(p.x)*5.8,5.12,-3.51),vec3(2.3,1.61,.76),3.76);
    l+=localLamp(p,N,vec3(0.,4.61,-1.6),vec3(1.4,.84,.38),3.56);
    l+=localLamp(p,N,vec3(sign(p.x)*9.,3.,2.),vec3(.17,.53,.62),4.);
    col=grade(col,albedo,l*ao,.86);`,
  hotspring:`
    vec3 p=vWPos;
    col=grade(col,albedo,ao*localLamp(p,N,vec3(8.,2.62,-2.),vec3(1.57,.64,.21),4.8),.8);
    if(tId==69&&p.z< -15.)col=mix(col,vec3(.93,.67,.58)*uBright,.36);
    if(tId==78)col=vPaint*(1.-.72*uWinGlow);
    if(tId==79)col=mix(vec3(1.,.69,.5),vPaint,smoothstep(8.,16.,p.y))*(1.-.82*uWinGlow);`,
  deep:`
    vec3 p=vWPos;
    float caustic=pow(.5+.5*sin(p.x*2.95+p.z*.54+sin(p.z*3.2+uTime*.36)+uTime*.32),7.);
    vec3 l=localLamp(p,N,vec3(0.,4.,-6.),vec3(.03,.92,1.13),6.6);
    l+=vec3(.033,.34,.63)*caustic*max(N.y,0.);
    col=grade(col,albedo,l*ao,.84);
    if(p.z< -8.4)col+=vec3(.0,.18,.25)*smoothstep(1.,6.,p.y)*(.42+.58*caustic);`,
  printshop:`
    vec3 p=vWPos;
    vec3 l=localLamp(p,N,vec3(-2.49,2.33,-2.86),vec3(2.28,1.3,.42),2.55);
    l+=localLamp(p,N,vec3(5.4,5.2,-1.),vec3(1.31,.71,.32),4.);
    float ray=p.x-.51*p.z+.56*p.y;
    l+=vec3(1.21,.82,.49)*bandLight(ray+1.4,3.92)*(1.-bandLight(ray+1.4,.21))*uBright;
    col=grade(col,albedo,l*ao,.77);
    if(tId==69&&p.z< -15.)col=mix(col,vec3(.93,.67,.58)*uBright,.36);
    if(tId==78)col=vPaint*(1.-.72*uWinGlow);
    if(tId==79)col=mix(vec3(1.,.69,.5),vPaint,smoothstep(8.,16.,p.y))*(1.-.82*uWinGlow);`,
  karst:`
    vec3 p=vWPos;
    vec3 l=localLamp(p,N,vec3(-.7,2.7,-6.),vec3(.48,2.12,2.54),4.8);
    l+=localLamp(p,N,vec3(sign(p.x)*8.,1.74,-1.),vec3(.33,1.46,1.85),3.3);
    l+=localLamp(p,N,vec3(1.3,1.6,5.),vec3(2.4,1.04,.29),3.63);
    col=grade(col,albedo,l*ao,.78);
    if(tId==16)col+=vec3(.01,.27,.32)*pool(p-vec3(0.,.1,-6.),6.6)*(.82+.18*sin(17.*p.z+sin(p.x*7.)+uTime));
    if(p.y>1.6&&p.z<0.)col+=vec3(.14,.16,.22)*pool(p-vec3(0.,3.,-6.),7.4);
    if(tId==38)col+=vec3(.02,.13,.18)*pool(p-vec3(0.,.7,-13.),3.8);`,
  projection:`
    vec3 p=vWPos;
    vec3 l=localLamp(p,N,vec3(-3.4,4.,-6.5),vec3(1.5,.51,.35),6.4);
    l+=localLamp(p,N,vec3(3.,3.,3.5),vec3(1.54,.75,.28),3.25);
    l+=localLamp(p,N,vec3(8.,4.,-7.),vec3(.37,.56,.89),4.2);
    if(tId!=41)col=grade(col,albedo,l*ao,.83);
    if(abs(p.x+2.4)<6.5&&p.y<.1)col*=.8+.21*step(.6,cos(p.x*6.)*cos(p.z*6.));`,
  weatherstation:`
    vec3 p=vWPos;
    vec3 l=vec3(1.,.82,.6)*max(dot(N,normalize(vec3(-.6,.49,.5))),0.)*uBright;
    col=grade(col,albedo,l*ao,.75);
    if(tId==69&&p.z< -15.)col=mix(col,vec3(.72,.81,.92)*uBright,.36);
    if(tId==78)col=vPaint*(1.-.72*uWinGlow);
    if(tId==79)col=mix(vec3(.88,.93,.97),vPaint,smoothstep(8.,16.,p.y))*(1.-.82*uWinGlow);`,
  watermill:`
    vec3 p=vWPos;
    vec3 l=vec3(.86,.61,.27)*uBright*smoothstep(-.52,1.,cos(.52*p.z+.26*p.x))*max(N.y,.12);
    col=grade(col,albedo,l*ao,.79);
    if(tId==16)col=mix(col,vec3(.09,.29,.24)*uBright,.31);
    if(tId==71)col*=.73;
    if(tId==69&&p.z< -15.)col=mix(col,vec3(.93,.67,.58)*uBright,.36);
    if(tId==78)col=vPaint*(1.-.72*uWinGlow);
    if(tId==79)col=mix(vec3(1.,.69,.5),vPaint,smoothstep(8.,16.,p.y))*(1.-.82*uWinGlow);`,
  aurora:`
    vec3 p=vWPos;
    vec3 l=localLamp(p,N,vec3(0.,1.,5.53),vec3(2.5,.89,.16),2.);
    l+=localLamp(p,N,vec3(7.6,2.5,4.),vec3(1.24,.53,.21),2.21);
    col=grade(col,albedo,l*ao,.9);
    if(p.z< -8.&&p.y>.2)col=mix(col,vec3(.053,.195,.26),.26);
    if(p.y<-.02&&N.y>.75)col+=vec3(.03,.19,.14)*smoothstep(.22,1.,sin(.5*p.x+.3*p.z+uTime*.09));`,
  glowgrove:`
    vec3 p=vWPos;
    vec3 l=localLamp(p,N,vec3(-7.6,4.,-1.8),vec3(2.8,.76,.19),3.82);
    l+=localLamp(p,N,vec3(7.2,4.2,-1.2),vec3(1.36,.42,2.92),4.16);
    l+=localLamp(p,N,vec3(-.5,1.,-6.),vec3(.16,.83,.87),3.88);
    col=grade(col,albedo,l*ao,.76);
    col+=.085*sqrt(l);
    col=mix(col,vec3(.12,.16,.29),.83*smoothstep(6.,17.,-p.z));`,
  clocktower:`
    vec3 p=vWPos;
    vec3 l=localLamp(p,N,vec3(7.9,4.,2.58),vec3(1.43,.79,.26),3.27);
    l+=localLamp(p,N,vec3(2.,5.,-5.),vec3(.83,.46,.18),4.84);
    l+=vec3(.91,.55,.25)*bandLight(p.x+6.-.45*p.z+.34*p.y,1.83)*uBright;
    col=grade(col,albedo,l*ao,.8);
    if(tId==14 || (distance(p.xy,vec2(-4.2,4.95))<2.49 && p.z< -7.35))col=mix(col,albedo*.97,.72);`,
  glasshall:`
    vec3 p=vWPos;
    vec3 q=p-vec3(.24*p.z,0.,0.);
    float u=mod(q.x+3.8,7.6)-3.8;
    vec3 tint=.6+.4*cos(vec3(.35,2.6,4.9)+u*2.1+p.z*.61);
    vec3 l=localLamp(p,N,vec3(sign(p.x)*4.4,3.3,-7.),vec3(1.26,.71,.26),3.76);
    l+=tint*bandLight(u,2.62)*uBright*(.06+.63*max(0.,N.y))*(1.-smoothstep(4.,8.,p.y));
    col=grade(col,albedo,l*ao,.86);`,
  kiteroof:`
    vec3 p=vWPos;
    vec3 l=vec3(.83,.48,.23)*max(0.,dot(N,normalize(vec3(.74,.66,.13))))*uBright;
    if(p.x< -3.2&&p.z<4.&&p.y<2.)l*=.18;
    col=grade(col,albedo,l*ao,.81);
    if(p.z< -13.)col=mix(col,vec3(.94,.78,.73)*uBright,.35);
    if(tId==69&&p.z< -15.)col=mix(col,vec3(.93,.67,.58)*uBright,.36);
    if(tId==78)col=vPaint*(1.-.72*uWinGlow);
    if(tId==79)col=mix(vec3(.99,.85,.67),vPaint,smoothstep(8.,16.,p.y))*(1.-.82*uWinGlow);`,
};

// Row 11 holds world geometry at 1/64 metre resolution. Only the empty
// atmosphere uses a fullscreen pass. Meshes carry their own depth and normals.
const landscapeMaps=new Set(['weatherstation','desert','greenhouse','hotspring','deep','karst']);
const landscapeGLSL=`
  uniform mat4 uV;
  uniform vec2 uLandscapeLens;
  vec3 sightline(){
    return normalize(vec3((vLocalUv-.5)*vec2(2.,-2.)*uLandscapeLens,-1.)*mat3(uV));
  }
  float hillNoise(vec2 q){
    vec2 f=fract(q),i=floor(q);f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
  }
  float relief(vec2 q){
    return hillNoise(q)*.52+hillNoise(q*2.23)*.27+hillNoise(q*4.77)*.14+hillNoise(q*10.24)*.07;
  }
  vec3 highSky(vec3 ray,float arid){
    float sun=max(0.,dot(ray,normalize(vec3(-.54,.185,-1.))));
    float night=smoothstep(.712,.99,uWinGlow);
    float dusk=smoothstep(.04,.72,uWinGlow);
    float h=1.-exp(-max(0.,ray.y+.043)*3.8);
    vec3 horizon=mix(vec3(.97,.971,.934),vec3(1.,.85,.668),arid);
    vec3 sky=mix(horizon,vec3(.036,.344,.741),h);
    sky=mix(sky,mix(vec3(1.09,.604,.279),vec3(.205,.235,.465),h),dusk);
    sky+=vec3(1.,.736,.385)*(.272*pow(sun,18.)+1.4*smoothstep(.99927,.99962,sun));
    vec2 st=ray.xz*2.59/max(.078,ray.y+.075);
    float w=relief(st*.27)+.27*relief(st*.882);
    float cloud=smoothstep(.597,.902,w)*(.88-.58*arid)*smoothstep(-.04,.13,ray.y);
    sky=mix(sky,mix(vec3(.987,1.,1.),vec3(1.08,.718,.507),dusk),cloud);
    vec2 q=ray.xz*353.+ray.y*72.;
    vec3 midnight=mix(vec3(.164,.246,.346),vec3(.013,.032,.096),h);
    midnight+=.69*step(.981,hash21(floor(q)))*(1.-smoothstep(.0,.176,length(fract(q)-.5)));
    sky=mix(sky,midnight+.086*cloud,night);
    return mix(sky,vec3(.489,.574,.646)*(.68+.48*w)*(1.-.819*night),uRainOn*.875);
  }
  vec3 grove(int id,vec3 p,vec3 n,bool spa){
    if(id==119)return highSky(sightline(),0.);
    float size=length(p.xz);
    vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
    if(id!=110 && dot(p.xz,view)>.45*size)discard;
    float night=smoothstep(.711,.998,uWinGlow),dusk=smoothstep(.023,.71,uWinGlow);
    vec3 base=vPaint;
    float sun=clamp(dot(n,uSunDir),0.,1.);
    float light=.41+.68*sun;
    float haze=1.-exp(-(spa?.0078:.0115)*max(0.,size-18.));
    if(spa&&id==116){
      if(uReal){
        vec4 twig=texture(uScans,vec3(vLocalUv,14.),-.97);
        if(twig.a<.37)discard;
        base*=.613+.941*twig.rgb/max(.53,twig.a);
      }else if(length(vLocalUv-.5)>.412)discard;
      light=.62+.435*abs(dot(n,uSunDir));
    }else if(id==110){
      vec2 q=p.xz;
      float grain=relief(q*.63);
      base*=.671+.616*grain;
      if(!spa){
        float path=abs(q.x-.56*sin(max(0.,abs(q.y)-19.)*.44));
        vec2 slab=abs(fract(q*vec2(.79,1.035))-.5);
        float stone=1.-.32*smoothstep(.466,.499,max(slab.x,slab.y));
        base=mix(vec3(.76,.69,.56)*stone,base,smoothstep(1.88,1.98,path+.08*grain));
        float edge=max(abs(q.x)-11.6,abs(q.y-.4)-10.43);
        light*=.56+.43*smoothstep(.0,1.9,edge);
        light*=.73+.33*smoothstep(.36,.68,relief(q*.24));
      }
    }else if(id==111){
      base*=.64+.79*relief(p.xz*.212+p.y*.079);
      light=.55+.37*sun;
      haze=min(.935,haze+(spa?.056:.18));
    }else if(id==114){
      light=.38+.396*abs(dot(n,uSunDir))+.253*max(0.,n.y);
      base*=.68+.57*relief(p.xz*3.+p.y*2.61);
      if(spa){
        vec2 st=vec2(p.x+.683*p.z,p.y+.264*p.z);
        float lush=relief(st*vec2(6.32,8.14));
        light*=.819+.693*lush;
        base+=vec3(.13,.119,.024)*smoothstep(.467,.772,lush)*max(0.,n.y);
      }
    }else if(id==118)return vec3(1.214,.846,.435);
    vec3 c=base*light*mix(vec3(1.09,1.077,.98),vec3(1.063,.728,.556),dusk);
    c=mix(c,base*vec3(.214,.351,.476),night);
    vec3 mist=mix(vec3(.798,.886,.927),vec3(.982,.698,.554),dusk);
    mist=mix(mist,vec3(.092,.167,.257),night);
    return mix(c,mist,min(.94,haze+.16*uRainOn));
  }
`;


const greenhouseSurfaceGLSL=`
  uniform sampler2D uPondMirror;
  uniform bool uPondPass;
  uniform vec2 uPondResolution;
  uniform float uDownpour;
  vec3 park(vec3 ray){
    float h=smoothstep(-.24,.3,ray.y);
    return mix(vec3(.222,.343,.169)*(1.-.837*uWinGlow),highSky(ray,0.),h);
  }
  // Randomised bead centres bounded within each cell. The top catchlight
  // and dark meniscus remain attached to the pane when orbiting.
  vec4 bead(vec2 q,float density,float phase){
    vec2 id=floor(q);
    float h=hash21(id+phase),k=hash21(id+15.47);
    vec2 d=fract(q)-.25-.5*vec2(k,fract(h*19.1));
    float r=(.074+.148*fract(k*21.8))*step(h,density);
    d.y*=.864;
    float a=length(d);
    float aa=max(.018,.39*fwidth(q.x)+.39*fwidth(q.y));
    float mask=1.-smoothstep(r-aa,r+aa,a);
    mask*=step(.01,r);
    vec2 lens=d/max(.01,r);
    float glint=exp2(-9.*dot(lens-vec2(-.28,.46),lens-vec2(-.28,.46)));
    return vec4(mask*lens,mask,mask*(glint+.5*smoothstep(.51,1.,length(lens))-.25));
  }
  vec4 downGlass(vec2 uv,float roof,float strength){
    vec4 wet=bead(uv*5.47,.52*strength,3.);
    wet+=.65*bead(uv*12.74,.61*strength,9.);
    float channel=floor(uv.x*1.32);
    float seed=hash21(vec2(channel,13.23));
    float time=uTime*(.216+.247*seed)*(.55+.65*strength);
    vec2 q=vec2(fract(uv.x*1.32)-.26-.47*seed,fract(uv.y*.352+seed*4.+time+.039*sin(time*12.+seed))-.19);
    q.x+=.019*sin(uv.y*6.37+seed*28.)+.012*cos(uv.y*19.);
    float streak=(1.-smoothstep(.003,.018,abs(q.x)))*smoothstep(-.01,.022,q.y)*(1.-smoothstep(.12,.688,q.y));
    vec2 lens=q*vec2(17.,36.);
    float head=1.-smoothstep(.62,1.2,length(lens));
    wet*=1.-streak*.86;
    wet+=vec4(head*lens,head+.58*streak,head*(.36-lens.y*.69)+streak*.27);
    // Impact rings, short lived on steep glass, wider on the roof.
    vec2 cell=uv*(2.6-roof);
    float age=fract(hash21(floor(cell))*41.71+uTime*(.57+.96*strength));
    float radius=length(fract(cell)-.5);
    float pulse=(1.-smoothstep(.012,.062,abs(radius-age*.55)))*(1.-smoothstep(.08,.68,age));
    wet.w+=pulse*(.06+.26*roof)*strength;
    return wet;
  }
  vec4 glazing(vec3 p,vec3 n,vec3 eye,bool roof){
    vec2 q=roof ? vec2(p.z,-abs(p.x)*1.054) : vec2(abs(n.x)>.7?p.z:p.x,p.y);
    float grazing=pow(clamp(1.-abs(dot(n,eye)),0.,1.),3.);
    vec3 ref=reflect(-eye,n);
    vec3 mirror=park(ref);
    float lamp=0.,halo=0.;
    for(int j=0;j<2;j++){
      vec3 delta=vec3(sign(p.x)*5.83,j==0?5.39:5.76,j==0?-4.8:5.6)-p;
      float d=length(cross(ref,delta));
      vec3 source=delta+p-uCamera;
      vec3 miss=cross(eye,source);
      halo+=step(0.,-dot(eye,source))*exp2(-dot(miss,miss)*.96);
      lamp+=step(0.,dot(delta,ref))*(.49*exp2(-d*d*.79)+1.6*exp2(-d*d*9.7));
    }
    vec2 bar=abs(fract(q/vec2(2.32,2.91)+.084)-.5);
    float echo=smoothstep(.478,.498,max(bar.x,bar.y));
    vec3 center=cross(eye,vec3(0,6.37,.4)-uCamera);
    halo+=.84*exp2(-1.12*dot(center,center));
    // The thin return of a pane catches more of the sky next to its gasket.
    vec2 spacing=roof ? vec2(2.6,2.444) : vec2(abs(n.x)>.7?2.6:2.32,5.59);
    vec2 origin=roof ? vec2(-10.,0.) : vec2(abs(n.x)>.7?-10.:0.,0.);
    vec2 gap=abs(fract((q-origin)/spacing+.5)-.5)*spacing;
    float edge=exp2(-13.*min(gap.x,gap.y));
    float glint=pow(max(0.,dot(ref,normalize(vec3(-.59,.42,.68)))),13.);
    vec3 color=mix(vec3(.118,.417,.51),mirror,.59)+.13*echo;
    color+=vec3(.71,.918,1.)*(.58*edge+.41*glint)*(.24+.76*(1.-uWinGlow));
    color+=vec3(1.,.714,.32)*lamp*(.4+1.25*uWinGlow);
    float alpha=.159+.36*grazing+.063*echo+.113*edge+.119*min(lamp,1.);
    if(uRainOn>.5){
      float strength=.24+.76*uDownpour;
      vec4 drops=downGlass(q,roof?1.:0.,strength);
      float a=clamp(drops.z,0.,1.);
      vec3 outside=park(normalize(-eye+vec3(drops.xy*.23,0.)));
      vec3 wet=mix(outside,vec3(.52,.692,.759)*(.91-.52*uWinGlow),.192);
      wet+=vec3(.84,.961,1.)*drops.w*(1.53-.49*uWinGlow);
      float fall=fract(q.x*9.+q.y*.26);
      float trail=fract(q.y*.626+uTime*3.8+hash21(vec2(floor(q.x*9.+q.y*.26),.32))*10.);
      float streak=smoothstep(.89,.985,fall)*smoothstep(.78,.98,trail);
      color=mix(color,wet,.79)+vec3(.236,.315,.369)*streak*strength;
      alpha=clamp(alpha+.145+.244*strength+.33*a,0.,.983);
    }
    color+=vec3(1.,.64,.216)*halo*(.33+.99*uWinGlow);
    return vec4(color*uBright,min(1.,alpha+.24*halo));
  }
  vec4 orangery(int id,vec3 n){
    vec3 p=vWPos,eye=normalize(uCamera-p),c=vPaint;
    vec2 t=vLocalUv;
    if(uPondPass&&(id==81||id==84||id==85||p.y<.002))discard;
    float day=1.-uWinGlow,clear=day*(1.-.86*uRainOn);
    if(vTile.y==11.)return vec4(grove(id,p,n,false)*uBright,1.);
    if(id==84||id==85)return glazing(p,n,eye,id==85);
    if(id==106)c=vec3(.63,.708,.638);
    if(id==83 && p.y>8. && abs(p.x)<.21)c=vec3(.277,.291,.195);
    if(id==67)return vec4(c*vec3(1.41,1.35,1.18)*uBright,1.);
    vec3 an=abs(n);
    vec2 uv=an.y>.66?p.xz:(an.z>an.x?p.xy:p.zy);
    vec3 ref=reflect(-eye,n);
    float rim=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
    float ao=.29+.71*vAO;
    float gloss=0.;
    if(id==81){
      // Honed limestone with narrow grout lines and an inlaid border.
      vec2 tile=p.xz*.787;
      vec2 d=abs(fract(tile)-.5);
      float grout=smoothstep(.481,.497,max(d.x,d.y));
      float pattern=hash21(floor(tile));
      c=mix(vec3(.658,.623,.536),vec3(.892,.854,.764),.35+.49*pattern);
      if(uReal)c*=.904+.217*texture(uScans,vec3(p.xz*.281,1.)).g;
      float inlay=abs(abs(p.x)-2.53);
      if(inlay<.153)c=inlay<.072?vec3(.233,.378,.346):vec3(.804,.65,.42);
      c*=1.-.257*grout;
      gloss=.076;
      c*=.819;
      ao*=max(.138,t.x);
      vec2 legs=abs(abs(p.xz-vec2(0,-1.39))-vec2(2.47,.654));
      float under=length(max(abs(p.xz-vec2(0.,-1.39))-vec2(2.5,.77),0.));
      float beds=length(max(abs(vec2(abs(p.x)-6.53,p.z+5.36))-vec2(3.77,1.67),0.));
      ao*=1.-.41*exp2(-5.*under*under)-.45*exp2(-3.*beds*beds);
      ao*=1.-.42*exp2(-23.*dot(legs,legs));
      ao*=.5+.5*smoothstep(0.,1.8,min(11.6-abs(p.x),10.4-abs(p.z-.4)));
    }else if(id==65){
      vec2 grain=uv*vec2(.222,1.97);
      if(uReal)c*=.71+.68*texture(uScans,vec3(grain,0.)).g;
      c*=.956+.054*sin(grain.y*86.+sin(grain.x*16.));
      gloss=.14;
    }else if(id==80||id==86){
      gloss=.31;
      if(id==86){
        float weft=sin(p.y*109.);
        c*=.827+.13*weft+.173*sin(atan(n.z,n.x)*64.+weft*2.31);
        gloss=.066;
      }else{
        c*=.969+.036*sin(p.y*166.);
        if(c.b>c.r*.81)c*=.896+.109*smoothstep(-.3,.86,n.y);
      }
    }else if(id==66||id==83||id==106){
      gloss=id==83?.85:.376;
      c+=vec3(.043,.078,.066)*max(n.y,0.);
    }else if(id==87)c*=.64+.65*hash21(floor(p.xz*62.));
    else if(id==78){
      float mid=abs(t.x-.5);
      float rib=1.-smoothstep(.0,.038,mid);
      float vein=pow(max(0.,cos((t.y-mid*.39)*62.)),12.);
      float blades=.87+.13*sin(11.*p.y+2.5*p.x);
      c*=.623+.293*t.y+.095*vein+.213*rib;
      c*=mix(vec3(.69,.89,.93),vec3(1.22,1.01,.76),blades*mid+t.y*.28);
      gloss=.128;
    }else if(id==79 && t.y>0.){
      float stripe=.94+.06*sin(31.*t.x+2.*sin(t.y*3.14));
      c*=mix(vec3(.68,.407,.346),vec3(1.053,1.03,1.02),smoothstep(.0,.812,t.y))*stripe;
      c+=vec3(.118,.079,.086)*smoothstep(.82,1.,t.y);
      gloss=.047;
    }
    float lit=visibility(p,n);
    float sun=max(0.,dot(n,normalize(uSunDir)));
    float warm=max(0.,dot(n,normalize(vec3(-.436,.69,.586))));
    if(id==78||id==79)sun=.41+.58*abs(dot(n,normalize(uSunDir)));
    vec3 light=mix(vec3(.073,.141,.244),vec3(.634,.753,.823),day)*(.79+.223*n.y);
    light+=vec3(1.02,.881,.598)*clear*lit*(.28+.754*sun+.3*warm);
    float lampPower=.217+1.17*uWinGlow+.27*uRainOn;
    vec3 source=localLamp(p,n,vec3(sign(p.x)*5.83,5.34,-4.8),vec3(2.29,1.49,.683),3.34);
    source+=localLamp(p,n,vec3(0.,6.12,.4),vec3(1.97,1.344,.654),4.3);
    source+=localLamp(p,n,vec3(sign(p.x)*5.83,5.72,5.6),vec3(1.9,1.33,.76),3.89);
    light+=source*lampPower;
    vec3 film=c*sqrt(max(light,vec3(.013)))*ao;
    if(gloss>0.){
      vec3 env=park(ref);
      float sparkle=pow(max(0.,dot(ref,normalize(vec3(-.48,.67,.556)))),24.);
      film+=gloss*(env*(.143+.74*rim)+vec3(1.,.844,.594)*sparkle*(.35+.62*day));
      film+=gloss*source*rim*.49;
    }
    if(id==78||id==79){
      float wrap=clamp(.57+.38*dot(n,normalize(vec3(-.6,.93,.14))),.31,1.);
      film*=.64+.47*wrap+.087*lit;
    }
    if(id==81){
      // Soft reflection of the far transom and three lamps in the paving.
      vec3 hit=p+ref*min(40.,abs((10.+sign(ref.z)*.4-sign(ref.z)*p.z)/max(.04,abs(ref.z))));
      float glow=exp2(-.052*(hit.y-3.)*(hit.y-3.));
      film+=vec3(.1,.143,.16)*glow*(.47+.44*day)*smoothstep(.01,.114,abs(fract(hit.x/2.32)-.5));
      film+=vec3(.096,.071,.033)*exp2(-1.46*(abs(p.x)-5.83)*(abs(p.x)-5.83))*lampPower;
    }
    if(id==81 && uReal && uPondResolution.x>0.){
      vec2 tc=gl_FragCoord.xy/uPondResolution;
      vec2 w=vec2(.0017,.0046);
      vec4 reflection=texture(uPondMirror,tc);
      reflection+=texture(uPondMirror,tc+w)+texture(uPondMirror,tc-w);
      reflection+=texture(uPondMirror,tc+vec2(w.x,-w.y))+texture(uPondMirror,tc+vec2(-w.x,w.y));
      reflection*=.2;
      film=mix(film,reflection.rgb*ao,(.136+.116*rim)*reflection.a);
    }
    return vec4((uReal?mix(film,kiln(film*film*.746),.356):film)*uBright,1.);
  }
`;


const desertSurfaceGLSL=`
  uniform vec4 uCaravan;
  uniform float uOilLamp;
  float grainNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
  }
  float star8(vec2 p){
    vec2 q=abs(p);
    return min(max(q.x,q.y),.707107*(q.x+q.y));
  }
  vec3 kilim(vec2 uv,bool turquoise){
    vec3 indigo=vec3(.065,.148,.188),cream=vec3(1.,.81,.501),gold=vec3(.904,.487,.137);
    vec3 red=vec3(.725,.12,.09),jade=vec3(.041,.428,.417);
    vec3 base=turquoise?jade:red, other=turquoise?red:jade;
    vec2 q=abs(uv-.5)*2.;
    float s=max(q.x,q.y),r=min(q.x,q.y);
    vec2 bud=fract(uv*10.)-.5;
    vec3 c=mix(base*.91,gold,.61*bandLight(star8(bud)-.222,.043));
    if(s>.699){
      c=mix(indigo,base,bandLight(s-.856,.124));
      c=mix(c,cream,bandLight(abs(s-.854)-.123,.014));
      c=mix(c,gold,bandLight(abs(s-.854)-.084,.012));
      float bead=abs(fract(r*6.+.5)-.5)+abs(s-.854)*6.;
      c=mix(c,indigo,bandLight(s-.854,.069));
      c=mix(c,cream,bandLight(bead,.424));
      c=mix(c,other,bandLight(bead,.224));
    }else{
      float d=s+.54*r;
      float h=star8(q);
      if(d>.714)c=mix(other*.7,cream,bandLight(d-.744,.017));
      if(h<.463){
        c=mix(indigo,other,bandLight(h,.365));
        if(turquoise)c=mix(jade*.83,indigo,bandLight(h,.365));
        c=mix(c,gold,bandLight(h-.44,.022)+bandLight(h-.347,.016));
        c=mix(c,cream,bandLight(s+r-.298,.036));
        c=mix(c,base,bandLight(h,.157));
        c=mix(c,cream,bandLight(abs(s-.247)+abs(r-.121)-.049,.015));
        c=mix(c,gold,bandLight(h,.084));
      }
    }
    return c;
  }
  vec4 caravan(int id,vec3 n){
    vec3 p=vWPos,e=normalize(uCamera-p),base=vPaint;
    vec2 t=vLocalUv;
    float dark=smoothstep(.72,1.,uWinGlow), dusk=smoothstep(.02,.72,uWinGlow);
    if(id==119){
      vec3 ray=sightline();
      vec3 sky=highSky(ray,1.);
      float height=smoothstep(.012,.239,ray.y);
      vec3 clear=mix(vec3(1.04,.92,.785),vec3(.137,.521,.801),height);
      return vec4(mix(clear,sky,max(.21,max(uRainOn,dusk)))*uBright,1.);
    }
    if(id==110){
      vec2 q=p.xz;
      float r=length(q);
      float textureScale=grainNoise(q*.225);
      float drift=dot(q,vec2(.884,.463))*12.4+textureScale*8.+grainNoise(q*.68)*3.9;
      float ripple=sin(drift)*(1.-smoothstep(.35,3.,fwidth(drift)));
      float slope=dot(n,normalize(vec3(.627,.238,-.648)));
      // Large areas of reflected amber on the lee side, narrow light at the crest.
      float slip=smoothstep(.23,.87,t.x);
      float shade=mix(smoothstep(-.11,.42,slope),smoothstep(.12,.65,slope)*.42,slip);
      vec3 cool=mix(vec3(.514,.224,.147),vec3(.734,.351,.162),t.y);
      vec3 gold=mix(vec3(.948,.572,.246),vec3(1.105,.769,.412),t.y);
      vec3 sand=mix(cool,gold,shade)*(.843+.197*t.y+.062*textureScale+.064*slope+.036*ripple);
      float air=1.-exp(-.0072*max(0.,r-53.));
      sand=mix(sand,vec3(1.018,.82,.676),air*.91);
      sand*=mix(vec3(1.),vec3(1.04,.652,.467),dusk);
      sand=mix(sand,vec3(.109,.137,.211)+shade*vec3(.077,.121,.175)+.075*air,dark);
      return vec4(sand*uBright,1.);
    }
    if(id==94)return vec4(.093,.042,.019,.58*(1.-smoothstep(.086,.5,length(t-.5))));
    vec2 uv=abs(n.y)>.71?p.xz:vec2(abs(n.z)>.69?p.x:p.z,p.y);
    float grain=grainNoise(uv*42.)-.5, irregular=grainNoise(uv*2.8)-.5;
    float shine=0.,ao=mix(.194,1.,clamp(vAO,0.,1.)), rim=0.;
    vec3 ink=vec3(.056,.183,.216),blue=vec3(.068,.481,.487),ochre=vec3(.956,.551,.145),ivory=vec3(1.,.842,.554);
    if(id==78){
      vec2 q=p.xz;
      vec2 dist=max(abs(q-vec2(2.6,-6.27))-vec2(8.27,2.77),vec2(0));
      float edge=dot(dist,dist);
      ao=t.x*(1.-.48*exp(-edge*4.43));
      float swirl=grainNoise(q*.537);
      float dune=grainNoise(q*.152);
      float phase=dot(q,vec2(8.9,26.2))+swirl*14.6+dune*29.2+4.*sin(q.x*1.34+q.y*.73);
      float ripple=(sin(phase)+.28*sin(phase*2.))*(1.-smoothstep(.76,3.,fwidth(phase)));
      float yard=smoothstep(2.,11.,length(q));
      base=mix(vec3(.963,.713,.436),vec3(.945,.554,.275),smoothstep(8.,29.,length(q)));
      base*=.958+.119*dune+.052*irregular+.091*grain+.041*ripple*(yard+.17);
      n=normalize(vec3(.024*ripple,1.,.075*ripple*yard)+n*.43);
    }else if(id==80||id==69){
      ao=max(ao,p.y>5.4?.648:.798);
      float plaster=grainNoise(uv*.82)-.5;
      float stone=uReal?dot(texture(uScans,vec3(uv*.252,1.)).rgb,vec3(.333))-.45:0.;
      base*=1.+.147*grain+.079*irregular+.124*plaster+.31*stone;
      base*=mix(vec3(.74,.595,.457),vec3(1.),smoothstep(-.01,.88,p.y+irregular*.3));
      n=normalize(n+vec3(grain,irregular,grain)*.079);
    }else if(id==81){
      vec2 a=uv*4.27;
      if(t.x>0.&&t.y>0.)a=t;
      vec2 b=abs(fract(a)-.5);
      float f=star8(b);
      base=mix(ink,blue,step(.335,f));
      base=mix(base,ivory,bandLight(f-.301,.048));
      base=mix(base,ochre,bandLight(b.x+b.y,.166));
      base=mix(base,ink,step(.465,max(b.x,b.y)));
      shine=.34;
    }else if(id==85){
      base=kilim(t,p.x> -4.88&&p.x<.1);
      base*=.984+.144*grain;
    }else if(id==86){
      vec2 a=abs(fract((p.xz+vec2(0,p.y*.44))*vec2(3.,3.))-.5);
      base=mix(base,ivory,.68*bandLight(a.x+a.y-.294,.057))*(1.+.12*grain);
    }else if(id==88||id==89){
      float s=abs(fract(t.x*8.)-.5);
      base=mix(vec3(.706,.119,.043),vec3(.928,.304,.073),step(.5,fract(t.x*4.)));
      base=mix(base,ink,bandLight(s-.427,.057));
      base=mix(base,ivory,bandLight(s-.404,.023)+bandLight(s-.266,.015));
      float border=id==89?t.y:(1.-t.y)*12.;
      if(border<1.){
        float bead=abs(fract(36.*t.x)-.5)+abs(border-.5);
        base=mix(ink,base,bandLight(border-.5,.392));
        base=mix(base,ochre,bandLight(bead,.387));
        base=mix(base,ink,bandLight(bead,.214));
        base=mix(base,ivory,bandLight(abs(border-.5)-.364,.043));
      }
      base*=1.+.112*grain;
      rim=.101;
    }else if(id==83){
      float band=abs(fract(p.y*1.32+.54)-.5);
      base*=1.+.141*irregular+.063*grain+.033*sin(p.y*126.);
      base=mix(base,ink,bandLight(band-.224,.058));
      base=mix(base,ochre,bandLight(band-.224,.017));
      base=mix(base,ivory,bandLight(band-.314,.014));
      shine=.45;
    }else if(id==82||id==92||id==66){
      base*=.72+.43*abs(sin(9.*n.y))+.127*grain;
      shine=1.29;
    }else if(id==65||id==84){
      if(uReal)base*=.646+.804*texture(uScans,vec3(uv*vec2(.56,.236),0.)).rgb;
      base*=.984+.184*grain+.21*irregular;
    }else if(id==91){
      base*=.916+.23*t.x+.106*grain;
      rim=.139;
    }else if(id==76){
      float r=length(p.xz-vec2(7.31,4.336));
      float wave=mod(uTime/3.3+.26,1.);
      float ring=uCaravan.w*bandLight(r-wave*3.2,.154)*(1.-smoothstep(.01,.39,wave));
      float slope=.14*sin(r*29.-wave*91.)*ring+.026*sin(37.*p.x+uTime)*cos(p.z*24.-uTime);
      n=normalize(vec3(slope,1.,slope));
      base=mix(vec3(.079,.394,.366),vec3(.677,.931,.903),.234+ring*.49+slope*3.);
      shine=.886;
    }
    float sun=id==88||id==89 ? 1. : visibility(p,n);
    float diffuse=max(dot(n,uSunDir),0.);
    if(id==91||id==89||id==88)diffuse=.39+.61*abs(dot(n,uSunDir));
    vec3 fill=mix(vec3(.631,.608,.647),vec3(.456,.39,.469),dusk);
    vec3 key=mix(vec3(.61,.572,.473),vec3(.979,.47,.208),dusk);
    vec3 light=mix(fill+key*sun*diffuse,vec3(.226,.353,.615)*(.83+.57*sun*max(n.y,0.)),dark);
    if(id==80)light+=vec3(.138,.098,.066)*(1.-dark)*(1.-abs(n.y));
    vec3 col=base*light*ao;
    col+=base*rim*(1.-abs(dot(n,e)));
    col+=shine*(vec3(.89,.691,.408)*pow(max(dot(n,normalize(uSunDir+e)),0.),46.)*sun+
            vec3(.254,.367,.461)*pow(max(0.,1.-abs(dot(n,e))),4.))*(1.-.8*dark);
    if(uOilLamp>.5){
      vec3 flare=vec3(1.,.497,.136)*(.115+.87*uWinGlow);
      vec3 glow=localLamp(p,n,vec3(1.006,2.66,-2.83),flare,1.73)+localLamp(p,n,vec3(5.804,2.66,-2.83),flare,1.73)
        +localLamp(p,n,vec3(-8.439,1.933,.08),flare,2.12)+localLamp(p,n,vec3(-2.09,1.933,.08),flare,2.12);
      col+=glow*(.5+base)*ao;
      if(id==67)col=vec3(1.4,1.1,.582);
    }
    return vec4(col*uBright,1.);
  }
`;

// Yama no yu. Distant forest, lit joinery and the shore are cached together.
// The mineral water shades its own depth and perturbs a reflected camera view.
const onsenSurfaceGLSL=`
  uniform sampler2D uPondMirror;
  uniform bool uPondPass;
  uniform vec2 uPondResolution;
  uniform vec4 uBath;
  float bathNoise(vec2 p){
    vec2 i=floor(p),t=fract(p);
    t=t*t*(3.-2.*t);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),t.x),
      mix(hash21(i+vec2(0,1)),hash21(i+1.),t.x),t.y);
  }
  // Cedar grain follows the physical boards. Keep the grain and plank
  // joints at different scales so the fine pattern drops out in wide views.
  vec3 cypressDeck(vec3 p,vec3 c){
    float lane=(p.z+8.74)/.43;
    float seed=hash21(vec2(floor(lane),257.));
    vec2 st=vec2(p.x*.45+seed*117.,fract(lane));
    float wave=hillNoise(st*vec2(.759,2.74));
    float fine=hillNoise(st*vec2(.741,13.9)+wave*1.26);
    float line=sin(92.*st.y+wave*17.+fine*4.)*(1.-smoothstep(.61,2.89,fwidth(lane)*92.));
    return c*(.912+.085*wave+.072*fine+.026*line);
  }
  float bathRibbon(vec2 t){
    // Three strokes of steam above an oval bowl on the indigo noren.
    vec2 q=(t-.5)*vec2(1.75,1.);
    float r=length(q*vec2(1.,2.64)-vec2(0,.412));
    float rim=bandLight(r-.325,.032)*smoothstep(.041,.119,abs(q.x)+q.y);
    float u=q.x+.029*sin(22.*q.y);
    float steam=bandLight(u-clamp(round(u/.154),-1.,1.)*.154,.031)*bandLight(q.y+.093,.221);
    return max(rim,steam);
  }
  vec3 bathWater(vec3 p,vec3 eye,float dusk,float night){
    vec2 q=p.xz;
    float time=uTime;
    float shore=smoothstep(.635,1.,vLocalUv.x);
    vec2 fromJet=q-vec2(-5.593,-2.377);
    float r=length(fromJet);
    float current=uBath.x;
    float phaseShift=.836*bathNoise(q*1.92+time*.263);
    float wave=sin(15.3*r-time*5.12+phaseShift)*exp(-r*.881)*current;
    vec2 drift=vec2(.211,-.152)*time;
    float a=bathNoise(q*vec2(1.56,3.75)+drift);
    float b=bathNoise(q*vec2(3.88,6.78)-drift*1.4);
    float c=bathNoise(q*vec2(.732,2.38)-drift*.71);
    vec2 slope=vec2(a-.5,b-.5)+.383*(c-.5)+.649*wave*fromJet/max(.01,r);
    vec2 st=q*mix(1.45,3.306,uRainOn);
    vec2 cell=floor(st);
    float phase=fract(time*(.46+.63*uRainOn)+hash21(cell));
    float bubble=length(fract(st)-.2-.6*vec2(hash21(cell+5.),hash21(cell+9.)));
    float rings=bandLight(bubble-phase*.391,.029)*(1.-phase)
               *step(.852-.646*uRainOn,hash21(cell+13.))*max(uBath.y,uRainOn);
    slope+=rings*.32;
    vec3 n=normalize(vec3(.192*slope.x,1.,.167*slope.y));
    vec3 reflectDir=reflect(-eye,n);
    vec3 reflected=mix(vec3(.238,.367,.316),vec3(.741,.842,.814),smoothstep(.14,.36,reflectDir.y));
    reflected*=1.-.64*night;
    if(uPondResolution.x>0.){
      vec2 uv=gl_FragCoord.xy/uPondResolution+slope*vec2(.022,.068);
      vec2 w=vec2(.0017,.0033);
      vec4 image=texture(uPondMirror,uv)*.5+texture(uPondMirror,uv+w)*.25+texture(uPondMirror,uv-w)*.25;
      reflected=mix(reflected,image.rgb,image.a);
    }
    vec3 water=mix(vec3(.051,.399,.399),vec3(.317,.694,.636),.21+.58*c);
    water*=1.-.421*shore+.091*wave+.101*(a+b-1.);
    water*=mix(vec3(1.),vec3(.61,.717,.791),dusk);
    water*=mix(vec3(1.),vec3(.43,.592,.736),night);
    float fresnel=.197+.746*pow(1.-clamp(dot(n,eye),0.,1.),2.71);
    vec3 col=mix(water*uBright,reflected,fresnel);
    vec3 glow=vec3(1.,.571,.188)*(.163+.97*uWinGlow);
    float light=pool(vec3((q-vec2(-9.19,1.16))*vec2(1.,.57),0.),1.45)
               +pool(vec3((q-vec2(5.62,-1.91))*vec2(1.,.46),0.),1.428)
               +pool(vec3((q-vec2(-3.99,-7.51))*vec2(1.,.51),0.),1.418);
    col+=glow*light*(.31+.717*pow(a,3.)+.29*b)*uBright;
    vec2 tray=vec2(-.768,1.27)+vec2(.397*sin(.317*time),.263*cos(.417*time));
    col*=1.-.34*pool(vec3(q-tray,0.),.829);
    float froth=current*((.41+b)*exp(-r*r*8.2)+.174*max(wave,0.));
    col+=vec3(.703,.889,.84)*(froth+.422*rings+.079*pow(abs(2.*b-1.),3.))*(1.-.56*night)*uBright;
    return col;
  }
  vec4 onsen(int id,vec3 n){
    vec3 p=vWPos,base=vPaint;
    vec2 t=vLocalUv;
    float night=smoothstep(.721,1.,uWinGlow),dusk=smoothstep(.025,.711,uWinGlow);
    vec3 camera=uCamera;
    if(uPondPass){
      if(id==76||id==94||id==97||id==92||id==93||p.y<.024)discard;
      camera.y=.048-camera.y;
    }
    vec3 eye=normalize(camera-p);
    if(vTile.y==11.)return vec4(grove(id,p,n,true)*uBright,1.);
    if(id==76)return vec4(bathWater(p,eye,dusk,night),1.);
    if(id==94){
      float kettle=step(.5,vPaint.y);
      if(mix(uBath.z,uBath.w,kettle)<.5)discard;
      float seed=vPaint.x*3.61;
      float rise=t.y-.178*uTime;
      float curl=bathNoise(vec2(t.x*3.+seed,rise*2.1));
      float w=t.x-.5+(curl-.5)*(.41*t.y+.191)-.098*t.y;
      float veil=exp(-w*w*18.)*smoothstep(0.,.141,t.y)*(1.-smoothstep(.086,1.,t.y));
      float filaments=bathNoise(vec2(w*8.4+seed+curl,rise*4.2));
      float density=(.103+.473*filaments*filaments+.212*curl)*veil*(.867+.319*smoothstep(.01,2.12,-vPaint.z));
      return vec4(mix(vec3(.941,.982,.937),vec3(.482,.571,.648),night)*uBright,density);
    }
    if(id==92||id==93){
      float glint=id==93?1.:.63+.187*sin(37.*t.y+3.*sin(17.*t.x-11.*uTime))+.137*cos(43.*t.x-19.*uTime);
      return vec4(mix(vec3(.081,.419,.386),vec3(.89,1.,.972),glint)*uBright*(1.-.451*night),1.);
    }
    bool leaf=id>=88&&id<=91;
    if(leaf){
      float crown=relief(p.xz*1.61+p.y*.86);
      base*=.584+.54*crown+.189*bathNoise(p.xz*9.+p.y);
      if(id==89)base=mix(base*vec3(.79,.54,.591),base*vec3(1.06,1.12,.83),crown);
      if(id==90)base*=vec3(.728,.796,.763);
    }
    vec2 uv=abs(n.y)>.731?p.xz:vec2(abs(n.z)>.737?p.x:p.z,p.y);
    float grain=bathNoise(uv*32.8)-.5;
    float large=bathNoise(uv*2.74)-.5;
    float ao=mix(.247,1.,clamp(vAO,0.,1.));
    float spec=0.;
    if(id==98){
      base=cypressDeck(p,base);
      ao=t.x;
      spec=.13+.22*uRainOn;
    }else if(id==78){
      vec2 q=abs(p.xz-vec2(0.,.72));
      float apron=max(q.x-12.81,q.y-9.46);
      // The backing appears only in the narrow gaps and around the outer bank.
      base=mix(vec3(.269,.17,.119),vec3(.214,.303,.151),smoothstep(.0,.56,apron));
      base*=.946+.119*hillNoise(p.xz*.57);
      ao=t.x;
    }else if(id==80||id==81){
      vec3 scan=uReal?texture(uScans,vec3(uv*.312,1.)).rgb:vec3(.52);
      float stone=dot(scan,vec3(.333))-.466;
      base*=.983+.544*stone+.166*grain+.131*large;
      if(id==80){
        float wet=1.-smoothstep(.076,.386,p.y+grain*.067);
        spec=.113+wet*.293;
        base*=1.-.3*wet;
      }
      n=normalize(n+.069*vec3(grain,stone,large));
    }else if(id==65||id==72||id==86){
      if(uReal)base*=.614+.911*texture(uScans,vec3(uv*vec2(.62,.252),0.)).rgb;
      base*=1.+.147*grain+.238*large;
      spec=.087;
    }else if(id==82){
      base*=.94+.223*large+.167*grain;
      spec=.303;
    }else if(id==84){
      float detail=max(bathRibbon(t),bandLight(abs(t.y-.51)-.411,.013));
      base=mix(base,vec3(.884,.746,.539),detail)*(.947+.131*sin(t.x*43.7)+.119*grain);
    }else if(id==87){
      base=mix(base,vec3(.096,.253,.377),bandLight(abs(fract(p.y*4.76)-.5)-.18,.072));
      spec=.61;
    }else if(id==66||id==85){
      base*=.877+.206*grain;
      spec=id==85?.846:.386;
    }else if(id==68){
      base*=.936+.126*grain;
      if(p.x<0.)base*=1.-.529*bandLight(p.y-.755,.032);
    }
    float sun=visibility(p,n);
    float diffuse=max(dot(n,uSunDir),0.);
    if(leaf)diffuse=.441+.523*abs(dot(n,uSunDir));
    vec3 ambient=mix(vec3(.607,.67,.743),vec3(.442,.493,.59),dusk);
    vec3 direct=mix(vec3(.763,.716,.559),vec3(.92,.49,.21),dusk);
    vec3 illum=mix(ambient+direct*diffuse*sun,vec3(.247,.364,.52)*(.81+.543*max(n.y,0.)),night);
    vec3 tint=vec3(1.,.528,.17)*(.637+1.416*uWinGlow);
    vec3 lamps=localLamp(p,n,vec3(-9.931,1.623,1.18),tint*1.23,2.64)
      +localLamp(p,n,vec3(5.63,1.564,-1.879),tint,1.872)
      +localLamp(p,n,vec3(-3.988,1.796,-7.528),tint,1.692)
      +localLamp(p,n,vec3(11.839,1.179,4.364),tint,1.614)
      +localLamp(p,n,vec3(4.603,2.894,-3.072),tint,1.696)
      +localLamp(p,n,vec3(12.184,2.894,-3.072),tint,1.696)
      +localLamp(p,n,vec3(8.391,2.43,-3.276),tint*.476,3.151);
    if(uBath.w>.5)lamps+=localLamp(p,n,vec3(9.171,.826,2.16),vec3(1.64,.481,.053),1.09);
    float fres=1.-clamp(dot(n,eye),0.,1.);
    vec3 col=base*(illum+lamps)*ao;
    col+=lamps*spec*.364;
    col+=spec*(.436*pow(fres,3.)*vec3(.531,.694,.84)
       +sun*pow(max(0.,dot(normalize(uSunDir+eye),n)),37.)*vec3(.914,.752,.528))*(1.-.697*night);
    if(id==83)col=vec3(1.092,.721,.361)*(.941+.049*grain+.093*large-.102*abs(p.y-2.14));
    if(id==67)col=vec3(1.371,1.014,.534)*(.943+.076*grain);
    if(id==95)col=mix(vec3(.147,.132,.109),base*(1.17+.24*cos(uTime*4.+p.x*16.)),uBath.w);
    if(leaf||id==72)col=mix(col,vec3(.47,.635,.72)*(1.-.79*night),.23*smoothstep(10.,24.,length(p.xz)));
    return vec4(col*uBright,1.);
  }
`;

// Six small hand-lettered surfaces share a single offline atlas.
function createHarborSigns(gl){
  const canvas=Object.assign(document.createElement('canvas'),{width:1920,height:640});
  const c=canvas.getContext('2d'),ink='#143840',gold='#f5cd81',paper='#fff2d0',red='#a03926';
  function panel(i,h,bg,line){
    c.setTransform(1,0,0,320/h,640*(i%3),320*Math.floor(i/3));
    c.fillStyle=bg;c.fillRect(0,0,640,h);
    c.strokeStyle=line;c.lineWidth=3;c.strokeRect(9,9,622,h-18);
  }
  function letters(s,x,y,size,color,face='Microsoft YaHei'){
    c.fillStyle=color;c.font='bold '+size+'px "'+face+'",serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y);
  }
  panel(0,114,ink,gold);
  letters('临 江 夜 渡',320,56,74,paper,'SimSun');
  for(const x of [77,563]){
    c.fillStyle=gold;
    for(let j=-1;j<=1;j++)c.fillRect(x-33+Math.abs(j)*9,54+j*10,66-Math.abs(j)*18,4);
  }
  panel(1,492,paper,ink);
  c.fillStyle=ink;c.fillRect(13,12,614,104);
  letters('渡 船 时 刻 表',320,65,63,paper);
  ['04:55      05:25      05:55','06:25      06:55      07:25','07:55      08:25      08:55','09:25      09:55      10:25'].forEach((s,j)=>{
    letters(s,320,167+j*77,47,j?ink:red,'Arial');
    c.fillStyle='#ae906b';c.fillRect(32,202+j*77,576,2);
  });
  letters('北岸码头     •     NORTH BANK',320,453,29,ink);
  panel(2,191,ink,gold);
  letters('渡 口   0 1',320,74,94,paper);letters('L I N J I A N G    •    F E R R Y',320,149,35,gold,'Georgia');
  panel(3,640,paper,ink);
  c.translate(320,320);
  for(let j=0;j<60;j++){
    c.rotate(Math.PI/30);c.fillStyle=ink;c.fillRect(j%5?-4:-12,-297,j%5?8:24,j%5?20:62);
  }
  panel(4,123,ink,gold);letters('江 轮   0 7',320,60,85,paper);
  panel(5,363,'#c79964',ink);letters('↑   ↑',320,115,179,ink);letters('FRAGILE',320,275,94,ink,'Georgia');
  const tex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE11);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

const wharfSurfaceGLSL=`
  uniform sampler2D uHarborSigns,uPondMirror,uBoatMirror;
  uniform bool uPondPass;
  uniform vec2 uPondResolution;
  uniform vec4 uVessel,uHarbor;
  uniform float uClockHour;
  float harborNoise(vec2 p){
    vec2 i=floor(p),q=fract(p);
    q=q*q*(3.-2.*q);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),q.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),q.x),q.y);
  }
  float harborStreak(vec2 q,vec2 eye,vec2 lamp,float breakup){
    vec2 ray=lamp-eye;
    float d=dot(q-eye,ray)/max(dot(ray,ray),.001);
    float w=.052+.047*length(q-lamp);
    float crossDist=dot(q-lamp,normalize(vec2(ray.y,-ray.x)));
    return (1.-smoothstep(.05,1.,abs(crossDist+breakup*w)/w))*smoothstep(.16,.55,d)*(1.-smoothstep(.99,1.08,d));
  }
  // Analytic slopes of oblique gravity waves. Attenuate subpixel wavelets
  // before sampling either of the independent planar reflections.
  vec2 ripple(vec2 p,vec2 k,float phase,float amplitude,float pixel){
    float f=1.-smoothstep(.64,3.81,pixel*length(k));
    return k*(amplitude*f*cos(dot(p,k)+phase));
  }
  vec3 tidalRiver(vec3 p,vec3 V){
    float t=uTime*uHarbor.x;
    vec2 q=p.xz,boat=q-uVessel.xy;
    float pixel=max(length(dFdx(q)),length(dFdy(q)));
    float range=length(p-uCamera);
    float close=1.-smoothstep(.06,.584,pixel);
    vec2 drift=q+vec2(.39,.026)*t;
    float broad=harborNoise(drift*vec2(.383,.69));
    vec2 r=drift+vec2(.318,.237)*broad;
    float grains=harborNoise(r*vec2(2.791,8.614)+vec2(.341,-.391)*t);
    vec2 slope=ripple(q,vec2(.81,1.04),1.19*t,.022,pixel)
              +ripple(q,vec2(-.67,1.63),-1.84*t,.012,pixel);
    slope+=ripple(r,vec2(2.11,4.537),2.017*t,.006,pixel)
          +ripple(r,vec2(-1.417,7.743),-2.79*t,.004,pixel)
          +ripple(r,vec2(4.38,-14.38),3.66*t,.0025,pixel)
          +ripple(r,vec2(9.42,22.68),5.31*t,.00128,pixel);
    slope*=.434+.829*broad;
    slope+=close*vec2(grains-.5,harborNoise(r*vec2(6.,23.)+.31*t)-.5)*.061;
    // The bow points toward -X. The new wake opens behind the stern.
    float vessel=step(0.,uVessel.w);
    float tail=boat.x-4.21;
    float track=abs(boat.y)-1.16-.285*tail;
    float wake=smoothstep(-.84,2.,tail)*(1.-smoothstep(4.,24.,tail))*vessel*uVessel.z;
    float bow=length(vec2((boat.x+.32)*.327,boat.y))-2.;
    float buoy=length(q-vec2(-1.55,-3.373));
    float foam=exp(-abs(track)*1.79)*wake+exp(-abs(bow)*4.38)*vessel*.29;
    slope.y+=sin(track*8.96-3.34*t)*foam*sign(boat.y)*.125;
    slope+=normalize(q-vec2(-1.55,-3.373)+vec2(.001))*sin(buoy*12.9-3.33*t)*.083*exp(-buoy*.85);
    if(uRainOn>.01)slope+=uRainOn*close*.094*vec2(grains-.5,harborNoise(q*31.+t)-.5);
    vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 ray=reflect(-V,normal);
    float facing=clamp(dot(normal,V),0.,1.);
    float fres=.24+.697*pow(1.-facing,3.6);
    float dark=smoothstep(.72,.989,uWinGlow);
    float twilight=smoothstep(.19,.711,uWinGlow)*(1.-dark);
    vec3 water=mix(vec3(.074,.259,.278),vec3(.024,.092,.153),dark);
    water*=.72+.308*broad+.131*grains;
    vec3 sky=skyline(vec3(ray.x,abs(ray.y),ray.z),true);
    vec3 env=sky;
    if(uPondResolution.x>0.){
      vec2 uv=gl_FragCoord.xy/uPondResolution;
      vec2 perturb=slope*vec2(.142,.876)*(.416+.584*close);
      vec4 town=texture(uPondMirror,clamp(uv+perturb,.001,.999));
      vec4 ship=texture(uBoatMirror,clamp(uv+.591*perturb,.001,.999));
      // Both mirrors clear to transparent black. Samples at a silhouette
      // already include bilinear coverage; multiplying by alpha again darkens edges.
      env=env*(1.-town.a)+town.rgb;
      env=env*(1.-ship.a)+ship.rgb;
    }
    vec3 c=mix(water,env*vec3(.87,.954,1.03),fres);
    float chop=clamp(.57+5.61*slope.y+1.23*(grains-.5),0.,1.);
    float split=1.27*(grains-.5)+slope.x*8.9;
    float lamps=(harborStreak(q,uCamera.xz,vec2(-2.143,-.536),split)+
                 harborStreak(q,uCamera.xz,vec2(8.013,-.536),split))*uHarbor.y;
    lamps+=vessel*(.72*harborStreak(q,uCamera.xz,uVessel.xy+vec2(-1.3,1.7),split)
                  +.426*harborStreak(q,uCamera.xz,uVessel.xy+vec2(2.44,1.7),split));
    c+=vec3(1.,.562,.207)*lamps*(.068+.97*chop*chop)*uWinGlow;
    // Lamp standards sit 12 m apart along the opposite towpath.
    float s=(-140.42-uCamera.z)/min(-.01,q.y-uCamera.z);
    float x=mix(uCamera.x,q.x,s);
    float streak=abs(fract((x-4.)/12.+.5+.208*split)-.5);
    float band=smoothstep(-142.,-132.,q.y)*(1.-smoothstep(-116.,-31.,q.y));
    c+=vec3(1.,.568,.26)*band*exp(-streak*16.)*(.234+.746*chop)*uWinGlow;
    float poolLight=max(.0,1.-length((q-vec2(1.,-30.))*vec2(.018,.017)));
    c+=vec3(.024,.042,.078)*poolLight*(.64+.72*grains)*dark;
    float shoreDist=length(max(abs(q-vec2(0.,7.734))-vec2(14.641,9.208),0.));
    c*=1.-.55*exp(-shoreDist*1.174)-vessel*.337*exp(-abs(bow)*1.82);
    c+=vec3(.67,.783,.79)*foam*smoothstep(.34,.836,grains)*(.82-.437*dark);
    float shine=pow(max(.0,dot(ray,normalize(vec3(-.463,.157,-1.)))),178.);
    c+=vec3(1.,.819,.518)*shine*(.081+chop*.542)*(.513+twilight-.472*dark);
    return mix(c,sky*.734,smoothstep(98.,361.,range)*.91);
  }
  float clockHand(vec2 q,float angle,float len,float width){
    vec2 d=vec2(sin(angle),-cos(angle));
    return 1.-smoothstep(width,width+.009,length(q-d*clamp(dot(d,q),-.066,len)));
  }
  vec4 wharf(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p);
    if(uPondPass && (id==76||id==79||p.y<-.376))discard;
    if(id==79)return vec4(skyline(cityRay(vLocalUv),true)*uBright,1.);
    if(id>=102)return vec4(district(id,p,n,true,uHarbor.w)*(uPondPass?1.:uBright),1.);
    if(id==76)return vec4(tidalRiver(p,V)*uBright,1.);
    float night=uWinGlow,lamp=uHarbor.y*(.14+.86*night);
    vec3 gold=vec3(1.,.541,.213);
    vec3 base=vPaint;
    float ao=.31+.69*vAO,polish=.056;
    vec2 uv=abs(n.y)>.64?p.xz:vec2(abs(n.x)>.69?p.z:p.x,p.y);
    vec3 add=vec3(0.);
    if(id==78||id==69){
      vec3 grit=uReal?texture(uScans,vec3(uv*.306,1.)).rgb:vec3(.473);
      base*=.51+.994*grit;
      if(id==78){
        vec2 tile=uv/vec2(1.431,.73);
        base*=vec3(.944,.906,.858);
        tile.x+=.5*mod(floor(tile.y),2.);
        vec2 edge=(.5-abs(fract(tile)-.5))*vec2(1.431,.73);
        float g=min(edge.x,edge.y);
        float seam=1.-smoothstep(.003,.012+fwidth(g)*.57,g);
        float wet=smoothstep(.32,.66,harborNoise(uv*.648)+.59*(grit.r-.5));
        base*=.846+.254*hash21(floor(tile))-.489*seam-.288*wet;
        base*=.9+.15*harborNoise(uv*19.);
        base+=.052*bandLight(g-.018,.012);
        vec2 bench=(p.xz-vec2(-2.49,5.783))*vec2(.42,1.);
        ao*=1.-.68*pool(vec3(bench,0.),.757);
        ao*=1.-.65*pool(vec3((p.xz-vec2(-7.276,2.29))*vec2(.7,1.),0.),2.44);
        ao*=1.-.6*pool(vec3((p.xz-vec2(7.61,5.63))*vec2(.67,1.),0.),.856);
        vec2 bags=max(abs(p.xz-vec2(-9.22,6.03))-vec2(1.09,.31),0.);
        vec2 crates=max(abs(p.xz-vec2(10.62,2.127))-vec2(1.77,.63),0.);
        ao*=1.-.834*max(pool(vec3(bags,0.),.373),pool(vec3(crates,0.),.409));
        vec2 light=vec2(p.x<2.?-2.143:8.013,-.536);
        ao*=1.-.846*pool(vec3(p.xz-light,0.),.469);
        ao*=1.-.73*pool(vec3(abs(p.xz-vec2(-2.49,5.783))-vec2(1.59,.314),0.),.26);
        float flare=harborStreak(p.xz,uCamera.xz,light,(grit.r-.47)*1.3);
        add+=lamp*gold*flare*(.069+.389*wet)*(.29+.74*grit.g);
        add+=lamp*gold*wet*.234*pool(vec3((p.xz-vec2(-7.3,5.399))*vec2(.43,1.),0.),1.931);
        polish=.067+.197*wet;
      }else if(p.y<.329 && p.y>.304){
        ao*=1.-.684*pool(vec3((p.xz-vec2(-7.276,2.93))*vec2(.318,1.),0.),.756);
        ao*=1.-.69*pool(vec3(abs(p.xz-vec2(-7.276,2.174))-vec2(3.278,1.937),0.),.37);
      }
    }else if(id==65){
      if(uReal)base*=.56+.97*texture(uScans,vec3(uv*vec2(.42,.929),0.)).rgb;
      polish=.19;
    }else if(id==81||id==66||id==82||id==84){
      polish=id==82?.74:.43;
      base*=.944+.114*harborNoise(uv*18.);
      add+=vec3(.226,.317,.456)*pow(1.-abs(dot(n,V)),3.)*polish;
      if(id==84)base*=.74+.26*smoothstep(-.373,.226,p.y);
    }else if(id==83){
      base*=.847+.153*sin(119.*(p.x+p.z)+71.*p.y);
    }else if(id>=96){
      float i=float(id-96);
      vec2 at=vec2(mod(i,3.),floor(i/3.))+clamp(vLocalUv,.006,.994);
      base=texture(uHarborSigns,at/vec2(3.,2.),-.45).rgb;
      if(id==99){
        vec2 d=vLocalUv-.5;
        if(length(d)>.495)discard;
        float hands=max(clockHand(d,uClockHour*.5235988,.232,.03),clockHand(d,uClockHour*6.283185,.367,.017));
        base=mix(base,vec3(.06,.13,.153),hands);
      }
      if(id!=101)add+=base*vec3(.53,.39,.225)*night;
    }
    vec3 d=vec3(p.x-uVessel.x,p.y,p.z-uVessel.y);
    vec3 light=mix(vec3(.677,.743,.862),vec3(.263,.384,.609),night)*(.85+.18*n.y);
    if(night<.999)light+=vec3(.644,.553,.41)*max(0.,dot(n,uSunDir))*visibility(p,n)*(1.-night);
    float sx=p.x<-7.276?-9.835:-4.717;
    vec3 nearLamp=vec3(p.x<2.?-2.143:8.013,3.593,-.536);
    light+=lamp*(localLamp(p,n,nearLamp,2.12*gold,4.36)+
      localLamp(p,n,vec3(sign(p.x)*13.138,3.853,5.173),2.*gold,4.19)+
      localLamp(p,n,vec3(sx,2.78,3.74),2.09*gold,2.33)+
      localLamp(p,n,vec3(-8.495,2.066,1.29),1.22*gold,2.862));
    if(uVessel.w>=0. && p.z<-1.92){
      light+=night*localLamp(d,n,vec3(clamp(d.x,-3.,3.),2.49,sign(d.z)*2.28),.49*gold,1.713);
      if(id==84){
        ao*=.86-.22*pool(vec3(0.,d.y-2.65,0.),.194);
        if(d.y>2.76)ao*=1.-.49*pool(vec3(d.x-1.794,(d.y-2.98)*3.,d.z),.939);
      }
    }
    if(id==78 && p.z>16.91){
      float z=19.644+13.62*clamp(floor((p.z-19.644)/13.62+.5),0.,3.);
      light+=lamp*localLamp(p,n,vec3(sign(p.x)*3.087,3.59,z),1.03*gold,3.26);
    }
    float sp=max(0.,dot(n,normalize(V+normalize(nearLamp-p))));
    add+=gold*polish*pow(sp,39.)*lamp*pool(p-nearLamp,8.);
    add+=polish*vec3(.832,.842,.854)*pow(max(0.,dot(n,normalize(V+uSunDir))),48.)*(1.-night);
    vec3 col=base*light*ao+add;
    if(id==86){
      vec3 a=vFabricPos;
      float stripe=.87+.129*cos(a.x*7.8+a.z*2.3)-.124*abs(sin(a.y*7.1));
      float curtain=harborNoise(vec2((a.x+a.z)*6.9,a.y*.784));
      stripe*=.632+.489*curtain+.145*smoothstep(1.86,2.43,a.y);
      vec3 sky=vec3(.214,.367,.412)*(.63+.558*curtain+.21*n.z);
      col=mix(sky,base*vec3(1.51,1.034,.741)*stripe,.143+.826*night);
      col+=vec3(.081,.132,.159)*(1.-night)*smoothstep(.1,.884,fract(a.y+.02));
    }
    if(id==85||id==87||id==90||(id==89&&base.r>.93)){
      float power=id==87?uHarbor.z*(.521+.93*smoothstep(.53,.93,cos(uTime*2.66))):p.z<-2.?1.:lamp;
      col=base*(.354+power*vec3(1.75,1.42,1.12))+.15*power;
    }
    return vec4(col*(uPondPass?1.:uBright),1.);
  }
`;

function createDivePrints(gl){
  const canvas=Object.assign(document.createElement('canvas'),{width:1536,height:512});
  const c=canvas.getContext('2d'),ink='#162b34',paper='#f7e8c5',orange='#d45b26';
  c.fillStyle=paper;c.fillRect(0,0,1024,512);
  const text=(s,x,y,h,col=ink)=>{
    c.fillStyle=col;c.font='bold '+h+'px "Microsoft YaHei",sans-serif';
    c.textAlign='center';c.fillText(s,x,y);
  };
  c.save();c.translate(256,256);
  for(let i=-21;i<=21;i++){
    c.save();c.rotate(i*.109);
    c.fillStyle=i>14?orange:ink;
    c.fillRect(i%5?-3:-7,-235,i%5?6:14,i%5?23:47);
    if(i%5===0)text((i+20)/5,-1,-137,38);
    c.restore();
  }
  text('MPa',0,128,49);
  c.rotate(.681);c.fillStyle=orange;c.fillRect(-9,-169,18,215);
  c.fillStyle=ink;c.beginPath();c.arc(0,0,26,0,6.29);c.fill();c.restore();
  c.translate(512,0);text('海 洋 生 物 图 鉴',256,71,42);
  c.fillStyle=ink;c.fillRect(35,93,442,3);
  c.fillStyle='#266684';c.beginPath();c.ellipse(248,208,139,69,0,0,Math.PI*2);c.fill();
  c.beginPath();c.moveTo(132,202);c.lineTo(41,133);c.lineTo(69,214);c.lineTo(41,281);c.fill();
  c.fillStyle=paper;c.beginPath();c.arc(341,191,11,0,6.29);c.fill();
  for(let i=0;i<6;i++)c.fillRect(38,326+23*i,420-i%3*46,7);
  c.translate(512,0);c.fillStyle=ink;c.fillRect(0,0,512,512);
  c.strokeStyle='#d69944';c.lineWidth=12;c.strokeRect(13,21,486,470);
  text('DIVE   /   01',256,228,77,paper);text('潜 水 装 备',256,397,88,paper);
  const tex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

const abyssSurfaceGLSL=`
  uniform sampler2D uDivePrints;
  uniform vec4 uAbyss,uDive;
  float seaNoise(vec2 p){
    vec2 i=floor(p),q=fract(p);
    q=q*q*(3.-2.*q);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),q.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),q.x),q.y);
  }
  float seaLines(vec2 p){
    vec2 q=abs(fract(p)-.5);
    return smoothstep(.455,.498,max(q.x,q.y));
  }
  vec3 sounding(int id,vec2 q){
    float t=uTime;
    vec3 mint=vec3(.193,1.,.844),c=vec3(.017,.109,.143);
    c+=.087*mint*seaLines(q*vec2(12.,8.));
    if(id==97){
      q.x*=1.18;
      float a=atan(q.y,q.x),r=length(q);
      float f=mod(a+t*1.322,6.28318);
      float sweep=exp(-f*1.98)+bandLight(f,.041);
      float lines=.55*bandLight(fract(r*8.)-.5,.059)+.19*bandLight(sin(a*4.),.063);
      float blips=pool(vec3(q-vec2(.171,.271),0.),.026)+pool(vec3(q+vec2(.261,.118),0.),.018);
      c+=mint*(lines+blips+1.69*sweep)*(1.-smoothstep(.44,.462,r));
      c+=vec3(1.,.63,.24)*bandLight(r-.465,.013);
    }else{
      float a=q.x*26.+t*3.43;
      float h=.146*sin(a)*cos(a*1.667)+.054*sin(4.26*a);
      c+=mint*bandLight(q.y-h+.083,.028);
      c+=vec3(1.,.579,.153)*step(.324,q.y)*step(q.y,.382+.087*sin(floor(q.x*23.)+t))*step(.18,fract(q.x*23.));
    }
    return mix(vec3(.036,.081,.098),c,uAbyss.w);
  }
  vec4 abyss(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p),base=vPaint;
    float t=uAbyss.x,light=uAbyss.y,night=uWinGlow;
    vec3 blue=vec3(.073,.594,.816);
    float rim=1.-clamp(abs(dot(V,n)),0.,1.);
    float angle=atan(-V.x,V.z);
    float size=length(p.xz);
    vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
    // Clip at the fragment, so a wingtip cannot stretch to the edge of the view.
    if(id>=87 && id<=95 && dot(p.xz,view)>.231*size)discard;
    if(vTile.y==11.){
      vec3 ray=id==119?sightline():-V;
      float height=smoothstep(-.29,.28,ray.y);
      vec3 openSea=mix(vec3(.009,.069,.127),vec3(.037,.486,.657),height);
      float shaft=relief(vec2(atan(ray.x,-ray.z)*9.2-ray.y*3.7,ray.y*2.8));
      openSea+=vec3(.163,.458,.532)*height*smoothstep(.36,.855,shaft)*.49;
      if(id!=119){
        if(dot(p.xz,view)>.35*size)discard;
        vec2 st=p.xz+vec2(.71,.25)*p.y;
        float shelf=relief(st*.83);
        float coral=clamp(.31+.59*n.y+.34*shelf,.04,1.);
        float mist=1.-exp(-.039*max(0.,size-24.));
        vec3 cliff=base*coral*vec3(.432,.769,.951);
        openSea=mix(cliff,openSea,min(.98,.143+mist));
      }
      return vec4(openSea*mix(vec3(1.),vec3(.47,.599,.766),night)*uBright,1.);
    }
    if(id==96){
      // Faint moving shafts, edge refraction and cabin lights on bent acrylic.
      float az=atan(p.x,-p.z),h=p.y;
      float x=az*11.782-.276*h;
      float rays=seaNoise(vec2(x*.783+.16*t,.06*t))+.37*seaNoise(vec2(x*3.74-.284*t,t*.118));
      float edge=exp(-3.6*max(.0,min(h-.73,9.64-h)));
      float sheen=pow(rim,3.)+.427*edge;
      float glow=light*bandLight(h-8.914+.212*cos(az*4.),.092)*smoothstep(.57,.93,cos(az*8.));
      float fog=.017+.14*sheen+.094*smoothstep(.62,1.33,rays)*smoothstep(.62,8.22,h)*(.43+.57*uDive.w);
      return vec4((vec3(.338,.826,.942)+.28*glow)*uBright,fog+.19*glow);
    }
    if(id==94||id==95){
      float fade=smoothstep(.1,1.22,p.y)*(1.-smoothstep(9.6,10.8,p.y));
      if(id==95)return vec4(.679,.923,1.,.521*fade*(1.-smoothstep(.063,.493,length(vLocalUv-.5))));
      return vec4((vec3(.23,.723,.984)+vec3(1.)*pow(max(0.,n.y),6.))*uBright,
        fade*(.094+.77*rim+.283*abs(n.y)));
    }
    if(id==92||id==93){
      float h=vLocalUv.y;
      float rib=pow(abs(cos(16.*vLocalUv.x)),9.);
      float pulse=.86+.12*sin(t*1.74+p.x);
      float edge=pow(rim,2.)+.53*bandLight(h-.014,.089);
      vec3 c=base*vec3(1.21,1.08,1.28)*pulse;
      if(id==93)return vec4(c*uBright,.561*smoothstep(-1.98,-.13,h));
      return vec4((c+vec3(.25,.146,.184)*edge)*uBright,clamp(.095+.56*edge+.107*rib,.13,.869));
    }
    vec3 key=normalize(vec3(.41,.891,.119));
    float diffuse=max(0.,dot(key,n));
    if(id==80||id==81){
      vec2 uv=abs(n.y)>.711?p.xz:vec2(abs(n.x)>.6?p.z:p.x,p.y);
      float rock=uReal?texture(uScans,vec3(uv*.428,1.)).g:.51;
      float mottled=seaNoise(uv*4.18)+.51*seaNoise(uv*16.26);
      float l=.247+.928*diffuse;
      if(id==80){
        float crevice=seaNoise(uv*8.+rock*1.77);
        float s=seaNoise(uv*22.+mottled*.644);
        base*=vec3(.37,.7,.763)*(.082+.921*rock+.393*mottled);
        base+=vec3(.111,.194,.156)*smoothstep(.42,.84,crevice)*s;
        base+=vec3(.235,.102,.092)*smoothstep(.714,.93,s)*smoothstep(.21,.718,mottled);
      }
      else base*=vec3(.869,.839,.912)*(.897+.52*mottled);
      vec3 c=base*l*(.28+.72*smoothstep(-1.32,1.81,p.y));
      c+=vec3(.016,.152,.225)*pow(rim,2.)*diffuse;
      return vec4(mix(c,vec3(.023,.174,.326),.071+.51*smoothstep(16.,25.,size))*uBright,1.);
    }
    if(id>=87 && id<=91){
      float backlight=.166+.834*diffuse;
      float shine=pow(max(0.,dot(n,normalize(V+key))),24.);
      vec3 c=base*(.415+.59*backlight);
      if(id==90){
        vec2 spots=vLocalUv*vec2(5.26,4.17);
        float spot=bandLight(length(fract(spots)-.5),.14)*step(.676,hash21(floor(spots)));
        c=base*(.41+.455*diffuse)+vec3(.37,.623,.714)*spot;
      }else if(id==91)c*=.718;
      else if(id==87){
        float bars=bandLight(sin(vLocalUv.x*23.),.626);
        if(base.r>.91)c*=1.-.437*bars*smoothstep(.018,.077,abs(vLocalUv.y));
        c+=vec3(.252,.481,.519)*shine;
      }else if(id==88)c*=.691;
      else c=vec3(.019,.048,.082);
      c+=vec3(.199,.569,.689)*(.54*rim*rim+.368*shine);
      return vec4(mix(c,vec3(.013,.242,.427),.045+.583*smoothstep(17.,24.,size))*uBright,1.);
    }
    if(id==97||id==98)return vec4(sounding(id,vLocalUv-.5)*uBright,1.);
    if(id==84||id==85){
      float emit=id==85?light:.59+.41*light;
      return vec4((base*(.137+1.201*emit)+.164*emit)*uBright,1.);
    }
    vec2 uv=abs(n.y)>.716?p.xz:vec2(abs(n.x)>.637?p.z:p.x,p.y);
    float ao=.26+.74*vAO,polish=.14,rough=.51;
    vec3 fill=vec3(.123,.307,.493)+light*vec3(.363,.341,.316);
    vec3 glow=vec3(0.);
    if(id==78){
      float r=length(p.xz*vec2(1.,1.21));
      if(vFabricPos.y<-.004 && dot(p.xz,view)<.127*size)discard;
      n=vec3(0.,1.,0.);ao=.95;
      vec2 tile=uv/vec2(2.179,1.617);
      vec2 edge=.5-abs(fract(tile)-.5);
      float g=min(edge.x,edge.y);
      float groove=1.-smoothstep(.001,.007+fwidth(g)*.51,g);
      base=mix(vec3(.159,.238,.286),vec3(.217,.279,.322),hash21(floor(tile)));
      vec2 e=abs(fract(tile)-.5);
      base*=1.-.167*bandLight(max(e.x,e.y)-.457,.004);
      float walk=abs(p.x)-3.57;
      base+=.041*bandLight(abs(walk)-.156,.026);
      float grit=uReal?texture(uScans,vec3(uv*.34,1.)).g:.463;
      base*=.79+.421*grit-.504*groove;
      base+=.049*bandLight(g-.013,.009);
      if(abs(p.x)>3.76)base*=.873;
      base*=1.-.369*smoothstep(11.89,14.53,r);
      float studs=bandLight(length(edge-vec2(.037,.051)),.013);
      base+=studs*.162;
      float rail=abs(abs(p.x)-3.57);
      glow+=blue*.16*exp(-2.7*rail);
      glow+=blue*.135*exp(-abs(r-13.7)*1.4);
      vec2 ripple=uv*vec2(.79,1.12);
      float caustic=seaNoise(ripple+seaNoise(uv*.734));
      glow+=blue*(.016+.056*bandLight(caustic-.491,.079))*smoothstep(1.,9.,r);
      glow+=blue*.084*pow(max(0.,cos(p.x*.613+p.z*.083)),5.);
      glow+=vec3(.51,.362,.154)*light*pool(vec3((uv-vec2(-6.67,-1.92))*vec2(1.,.52),0.),1.573)*.344;
      glow+=vec3(.061,.674,.792)*uAbyss.w*.238*pool(vec3((uv-vec2(7.789,.127))*vec2(.939,.36),0.),1.492);
      for(int side=-1;side<=1;side+=2){
        float s=float(side);
        ao*=1.-.831*pool(vec3(uv-vec2(-1.353+s*1.399,2.746),0.),.482);
        ao*=1.-.737*pool(vec3((uv-vec2(5.372+s*1.129,6.549))*vec2(1.,.371),0.),.298);
        ao*=1.-.784*pool(vec3(uv-vec2(-6.544+s*.841,7.446),0.),.279);
      }
      ao*=1.-.813*pool(vec3((uv-vec2(-1.353,2.746))*vec2(.461,1.),0.),1.093);
      ao*=1.-.765*pool(vec3((uv-vec2(-7.572,-3.18))*vec2(.414,1.),0.),1.224);
      ao*=1.-.903*pool(vec3((uv-vec2(7.79,-1.379))*vec2(.541,1.),0.),1.339);
      ao*=1.-.744*pool(vec3((uv-vec2(4.029,-5.45))*vec2(.467,1.),0.),.79);
      ao*=1.-.751*pool(vec3((uv-vec2(5.37,6.549))*vec2(.607,1.),0.),.90);
      ao*=1.-.796*pool(vec3((uv-vec2(-6.544,7.035))*vec2(.518,1.),0.),.673);
      polish=.19;rough=.83;
    }else if(id>=99 && id<=101){
      vec2 at=vLocalUv;
      if(id==99&&length(at-.5)>.49)discard;
      base=texture(uDivePrints,(clamp(at,.006,.994)+vec2(float(id-99),0.))/vec2(3.,1.)).rgb;
      polish=.027;
    }else if(id==102||id==103){
      float streak=pow(max(0.,cos(atan(n.x,n.z)*5.+.79)),18.);
      base*=.72+.25*sin(p.y*13.);
      glow+=vec3(.513,.816,.941)*(.259*rim+.421*streak);
      polish=.778;
    }else if(id==68){
      base*=.953+.056*seaNoise(uv*122.);
      glow+=vec3(.123,.234,.287)*rim*rim;
      polish=.041;
    }else if(id==65){
      if(uReal)base*=.603+.981*texture(uScans,vec3(uv*vec2(.33,.908),0.)).rgb;
    }else if(id==66||id==82||id==83){
      polish=id==83?.728:.383;
      base*=.938+.061*seaNoise(uv*48.)+.026*sin(uv.y*319.);
      glow+=blue*polish*(.39*rim*rim+.192*bandLight(n.y-.37,.224));
      if(id==82)glow+=blue*.137*exp(-abs(p.y-.72)*4.);
    }
    vec3 warm=vec3(1.,.653,.34);
    vec3 l=fill*(.654+.278*n.y)+vec3(.198,.318,.372)*max(0.,dot(n,normalize(vec3(.325,.75,-.62))));
    vec3 overhead=vec3(clamp(p.x,-7.,7.),9.92,-6.31);
    l+=light*localLamp(p,n,overhead,.846*warm,7.842);
    l+=light*localLamp(p,n,vec3(-6.68,3.014,-2.284),1.413*warm,2.212);
    l+=light*localLamp(p,n,vec3(6.234,2.067,6.133),1.472*warm,1.804);
    l+=uAbyss.w*localLamp(p,n,vec3(7.56,2.437,-.826),vec3(.064,.668,.732),2.368);
    float h=max(0.,dot(n,normalize(V+normalize(overhead-p))));
    glow+=light*vec3(1.,.859,.698)*polish*pow(h,mix(62.,12.,rough));
    glow+=polish*vec3(.25,.674,.923)*pow(max(0.,dot(n,normalize(V+vec3(-.632,.417,-.646)))),26.);
    return vec4((base*l+glow)*ao*uBright,1.);
  }
`;

// Clock face, press badge, ledger and individual metal types share a small atlas.
function createPressSpecimen(gl){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d'), ink='#251c18', paper='#ffeacc', gold='#ffc76b';
  c.fillStyle=paper;c.fillRect(0,0,1024,1024);
  c.textAlign='center';c.textBaseline='middle';
  function type(s,x,y,size,color=ink){
    c.fillStyle=color;c.font='bold '+size+'px Georgia, serif';c.fillText(s,x,y);
  }
  for(let i=0;i<60;i++){
    c.save();c.translate(256,256);c.rotate(i*Math.PI/30);
    c.fillStyle=ink;c.fillRect(-2,-244,i%5?3:6,i%5?9:22);
    if(!(i%5))type(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5],0,-181,53);
    c.restore();
  }
  type('MILANO',256,185,22);type('1897',256,328,21);
  c.save();c.translate(512,0);
  c.fillStyle='#12342e';c.fillRect(0,0,512,512);
  c.strokeStyle=gold;c.lineWidth=6;c.strokeRect(9,26,494,460);
  c.scale(1,4.5);type('❧  ALBION  ❧',256,61,57,gold);c.restore();
  c.save();c.translate(0,512);c.scale(1,3);
  ['Garamond','Bodoni','Caslon','Didot'].forEach((s,i)=>type(s,256,23+i*42.66,39));
  c.restore();
  c.save();c.translate(512,512);c.scale(.5,1);
  type('Tipografia',256,58,58);type('EDIZIONE     •     1897',256,111,26);
  c.fillStyle=ink;c.fillRect(37,146,438,4);
  for(let i=0;i<15;i++)for(let j=0;j<6;j++)c.fillRect(40+73*j,172+19*i,48+15*Math.sin(i+j),6);
  c.restore();
  c.fillStyle='#393630';c.fillRect(768,512,256,512);
  for(let i=0;i<32;i++)type('AgRBeGKLMnorstVx1234567890&QWHDZ'[i],800+64*(i%4),545+64*Math.floor(i/4),54,'#e7dcc3');
  const tex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

const letterpressSurfaceGLSL=`
  uniform sampler2D uSpecimen,uWoodcuts;
  uniform vec3 uInk;

  // Glazing is drawn after the cached room. Only the four clear panes animate.
  vec4 printDrops(vec2 uv,vec3 V){
    float edge=1.-abs(dot(normalize(vWNrm),V));
    float alpha=.029+.36*edge*edge;
    if(uRainOn>.01 || uSnowMix>.55){
      vec2 p=uv*vec2(46.,26.);
      float h=hash21(vec2(floor(p.x),1.));
      p.y-=uTime*(.61+1.67*h);
      float r=hash21(floor(p));
      vec2 d=(fract(p)-vec2(.18+.68*r,.61))*vec2(1.,.62);
      float bead=bandLight(length(d)-.077,.036)+.42*bandLight(d.x,.022)*smoothstep(-.57,-.07,d.y)*step(d.y,0.);
      alpha+=uSnowMix>.55?.76*bandLight(length(d),.105):uRainOn*bead*.57*step(.51,r);
    }
    return vec4(mix(vec3(.946,.976,1.),vec3(.732,.818,1.),uWinGlow),alpha);
  }
  vec3 woodcut(int art,vec2 uv){
    vec2 tile=vec2(art%3,art/3);
    return texture(uWoodcuts,(tile+clamp(uv,.006,.994))/vec2(3.,2.)).rgb;
  }
  vec3 carpet(vec2 uv){
    vec2 p=abs((uv-.5)*vec2(11.49,5.839));
    vec2 border=vec2(5.745,2.9195)-p;
    float r=min(border.x,border.y);
    vec3 red=vec3(.537,.164,.112),cream=vec3(.95,.71,.386),navy=vec3(.093,.172,.182);
    float w=border.x<border.y?p.y:p.x;
    float t=abs(fract(w*1.841)-.5);
    float braid=abs(r-.444)+t*.513;
    vec3 c=r<.806?navy:red;
    if(r<.083||abs(r-.74)<.038||abs(r-.166)<.035||abs(braid-.21)<.042)c=cream;
    if(braid<.123)c=red;
    if(r>.86){
      vec2 a=vec2(abs(mod(p.x+1.54,3.08)-1.54),p.y);
      float b=a.x+.764*a.y;
      float m=max(a.x,a.y*.764);
      float floret=min(b,m*1.348);
      c=mix(c,navy,bandLight(floret,.986));
      if(abs(floret-.907)<.049||abs(b-.596)<.05||b<.238||abs(b-1.376)<.035)c=cream;
      if(b<.13)c=red;
      if(abs(b-1.82)<.104)c=navy;
    }
    return c*(.86+.239*hash21(floor(uv*vec2(630.,317.))));
  }
  float printShade(vec2 p,vec2 center,vec2 size){
    vec2 d=max(abs(p-center)-size,0.);
    return .38+.62*smoothstep(0.,.76,length(d));
  }
  vec4 letterpress(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p),a=abs(n);
    vec2 uv=vLocalUv;
    if(id==101)return vec4(skyline(cityRay(uv),false)*uBright,1.);
    if(id>=102)return vec4(district(id,p,n,false,0.)*uBright,1.);
    if(id==85)return printDrops(uv,V);
    vec3 base=vPaint;
    vec2 st=a.y>.67?p.xz:a.x>.67?p.zy:p.xy;
    float night=uWinGlow,lit=uInk.x;
    float grain=hash21(floor(st*147.));
    float shine=.023,ao=clamp(vAO,.37,1.);
    vec3 added=vec3(0.);
    if(id==78||id==65||id==99){
      if(id==99)st=st.yx;
      if(id==78){
        float row=floor(st.y/1.072);
        vec2 b=vec2(st.x/5.38+.473*row,st.y/1.072);
        vec2 seam=min(fract(b),1.-fract(b))*vec2(5.38,1.072);
        float s=min(seam.x,seam.y);
        float h=hash21(floor(b));
        base*=(.34+.66*smoothstep(.0,.027,s)+.118*bandLight(s-.031,.012))*(.826+.28*h);
        st+=h*8.;
        shine=.091;
      }
      if(uReal)base*=.493+1.087*texture(uScans,vec3(st*vec2(.273,.658),0.)).rgb;
      base*=.964+.056*grain+.038*sin(st.y*109.+3.7*sin(st.x*2.3+st.y*21.));
    }else if(id==80){
      ao=.914*(.62+.38*smoothstep(2.06,3.31,p.y))*(.71+.29*smoothstep(.74,2.68,9.58-p.y));
      if(vTile.x==0.){
        ao*=printShade(p.xy,vec2(.162,5.591),vec2(.65,2.042));
        ao*=mix(1.,printShade(p.xy,vec2(9.129,3.136),vec2(2.796,.164)),.72);
        float ix=clamp(round((p.x-2.757)/2.175),0.,4.);
        float dy=6.346+.086*(ix-2.)*(ix-2.);
        ao*=mix(1.,printShade(p.xy,vec2(2.757+ix*2.175,dy),vec2(.596,.955)),.67);
        ao*=.68+.32*smoothstep(.06,.89,abs(p.x+1.191));
      }
      if(uReal)base*=.684+.711*texture(uScans,vec3(st*.364,1.)).g;
      base*=.966+.059*grain;
    }else if(id==81||id==82||id==66||id==98){
      shine=id==81?.913:id==66?.406:.572;
      base*=.896+.118*grain;
      if(id==98)added=lit*vec3(.014,.112,.045);
    }else if(id==67){
      float powerOn=p.y>5.?1.:lit;
      return vec4(mix(vec3(.556,.519,.416),vec3(1.62,1.218,.66),powerOn)*uBright,1.);
    }else if(id==84){
      base=carpet(uv);
    }else if(id==86){
      if(length(uv-.5)>.49)discard;
      base=texture(uSpecimen,uv*.5).rgb;
    }else if(id==87){
      base=texture(uSpecimen,vec2(.5,0.)+uv*.5).rgb;
    }else if(id==88){
      base=texture(uSpecimen,vec2(uv.x*.496,.5+.125*(uv.y+mod(floor(p.y*3.46),4.)))).rgb;
    }else if(id==89){
      base=texture(uSpecimen,vec2(.5)+uv*vec2(.25,.5)).rgb;
    }else if(id==100){
      vec2 cell=mod(floor(vec2(p.x*2.26,p.z*2.37)),vec2(4.,8.));
      base=texture(uSpecimen,vec2(.75,.5)+(cell+uv)*.0625).rgb;
    }else if(id==97){
      if(uInk.z<.5||length(uv-.5)>.48)discard;
      base=vec3(.693,.096,.047);
      if(abs(length(uv-.5)-.34)<.042)base=vec3(.96,.584,.34);
    }else if(id>=90&&id<=96){
      if(id==96&&uInk.y<.5)discard;
      float gap=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      base=mix(vec3(.986,.904,.749),woodcut(id==96?2:id-90,(uv-.044)/.912),smoothstep(.038,.046,gap));
      base*=.968+.054*grain;
    }
    if(id==78||id==84){
      ao*=printShade(p.xz,vec2(7.57,-1.761),vec2(1.024,.55));
      ao*=printShade(p.xz,vec2(-11.681,-3.719),vec2(.42,.42));
      ao*=printShade(p.xz,vec2(11.617,-5.817),vec2(.35,.35));
      ao*=.68+.32*smoothstep(.34,.657,length(p.xz-vec2(-7.55,5.545)));
      ao*=.48+.52*smoothstep(.1,.451,length((p.xz-vec2(8.57,4.53))*vec2(1.,.82)));
      ao*=.56+.44*smoothstep(.046,.209,length(max(abs(p.xz-vec2(-4.11,2.959))-vec2(.478,.119),0.)));
      ao*=printShade(p.xz,vec2(-7.78,-3.62),vec2(2.72,1.201));
      ao*=printShade(p.xz,vec2(-1.79,-1.89),vec2(2.19,.859));
      ao*=printShade(p.xz,vec2(-1.82,2.11),vec2(1.462,.29));
      ao*=printShade(p.xz,vec2(4.443,-1.62),vec2(2.131,1.826));
      ao*=printShade(p.xz,vec2(10.19,.38),vec2(.985,1.653));
      vec2 feet=abs(abs(p.xz-vec2(-1.82,2.11))-vec2(1.553,.361));
      vec2 desk=abs(abs(p.xz-vec2(-1.79,-1.89))-vec2(2.22,.907));
      ao*=.36+.64*smoothstep(.096,.349,min(length(feet),length(desk)));
      ao*=1.-.87*smoothstep(0.,4.,max(abs(p.x)-13.55,abs(p.z-1.175)-9.925));
    }
    // Project sunlight through the divided rear casement onto floorboards and tools.
    float depth=p.z+8.75;
    vec2 pane=vec2(p.x-.649*depth+6.46,p.y+.484*depth-5.4);
    float rays=bandLight(pane.x,5.38)*bandLight(pane.y,3.041);
    rays*=.21+.79*smoothstep(.042,.193,abs(fract(pane.x/2.63+.5)-.5)*2.63);
    rays*=1.-.81*bandLight(pane.y-.78,.153);
    float sun=(1.-night*.887)*(1.-uRainOn*.88);
    float diffuse=max(0.,dot(n,normalize(vec3(-.649,.484,-1.))));
    vec3 warm=vec3(1.,.668,.354);
    vec3 L=mix(vec3(.742,.718,.681),vec3(.264,.321,.436),night)*(.907+.236*n.y);
    L+=sun*vec3(.343,.337,.319)*max(0.,dot(n,normalize(vec3(-.71,.53,.46))));
    L+=sun*vec3(1.,.781,.449)*rays*(.239+1.472*diffuse);
    vec3 lamp=vec3(-3.629,2.755,-1.56);
    L+=lit*localLamp(p,n,lamp,warm*1.217,1.731);
    vec3 bulb=vec3(p.x<0.?-8.979:9.891,6.917,-1.944);
    L+=localLamp(p,n,bulb,warm*(.563+1.135*night),5.56);
    L+=localLamp(p,n,vec3(2.31,7.93,-4.631),warm*(.33+.863*night),5.38);
    if(id==80) L+=vec3(.232,.238,.201)*(.6+.4*sun);
    if(id==98)L=min(L,vec3(.91,1.18,1.));
    if(id==83||id==89||id==88) L=min(L,vec3(1.026,1.014,.971));
    vec3 R=reflect(-V,n);
    float spec=pow(max(0.,dot(R,normalize(bulb-p))),29.);
    spec+=lit*pow(max(0.,dot(R,normalize(lamp-p))),31.);
    spec+=sun*.796*pow(max(0.,dot(R,normalize(vec3(-6.,6.,-8.74)-p))),15.);
    added+=shine*(vec3(1.,.816,.516)*spec+(.075+.411*pow(1.-abs(dot(V,n)),3.))*vec3(.876,.854,.771));
    ao*=.63+.37*smoothstep(0.,.56,min(9.59-p.y,min(13.6-abs(p.x),min(p.z+8.75,11.1-p.z))));
    vec3 c=base*L*ao+added;
    if(id==78||id==84){
      float occlusion=printShade(p.xz,vec2(5.77,-.816),vec2(2.52,2.067))*
                      printShade(p.xz,vec2(-6.62,-2.671),vec2(2.548,1.167));
      c*=mix(1.,.48+.52*occlusion,sun);
    }
    return vec4(c*uBright,1.);
  }
`;

// The survey sheet and trail marker are small enough to share one local atlas.
function createSurveyMap(gl){
  const canvas=Object.assign(document.createElement('canvas'),{width:768,height:768});
  const c=canvas.getContext('2d');
  c.fillStyle='#f4d7a0';c.fillRect(0,0,768,768);
  c.strokeStyle='#a38a5f';
  for(let i=0;i<768;i+=48){
    c.beginPath();c.moveTo(i,0);c.lineTo(i,510);c.moveTo(0,i);c.lineTo(768,i);c.stroke();
  }
  for(let j=-6;j<=6;j++){
    c.strokeStyle=j?'#895c36':'#265260';c.lineWidth=j?2:28;c.beginPath();
    for(let i=-4;i<780;i+=4)c.lineTo(i,257+78*Math.sin(i*.012)+32*Math.sin(i*.028)+j*(28+8*Math.sin(i*.044))+(j?6*Math.cos(i*.097+j):0));
    c.stroke();
  }
  c.fillStyle='#553219';c.font='bold 44px Georgia';c.fillText('KARST   /   03',28,60);
  c.fillStyle='#ad3320';
  for(const x of [68,371,604]){c.beginPath();c.arc(x,257+78*Math.sin(x*.012)+32*Math.sin(x*.028),18,0,6.29);c.fill()}
  c.fillStyle='#472916';c.fillRect(0,512,768,256);
  c.strokeStyle='#e5ad5c';c.lineWidth=8;c.strokeRect(11,525,746,230);
  c.fillStyle='#f9de9e';c.font='bold 108px "Microsoft YaHei",sans-serif';c.fillText('地下河',88,684);
  c.beginPath();c.moveTo(495,639);c.lineTo(675,639);c.moveTo(606,574);c.lineTo(677,639);c.lineTo(606,704);
  c.lineWidth=25;c.stroke();
  const tex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

const grottoSurfaceGLSL=`
  uniform sampler2D uLimestone,uSurveyMap,uPondMirror;
  uniform vec2 uPondResolution;
  uniform bool uPondPass;
  uniform vec4 uRiver;
  uniform vec3 uSurvey;
  const vec3 torch=vec3(1.,.557,.199);
  const vec3 springBlue=vec3(.214,.809,.883);
  float caveNoise(vec2 x){
    vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
  }
  float dripRing(vec2 p,vec2 center,float phase){
    float r=length(p-center);
    float d=r-1.347*phase;
    return (bandLight(d,.056)+.58*bandLight(d+.244,.039))*smoothstep(.0,.12,phase)*(1.-smoothstep(.25,1.,phase));
  }
  float wetMargin(vec2 p){
    float bank=3.36+.316*sin(p.x*1.16)+.263*cos(p.x*1.93)-.006*p.x*p.x;
    float shore=abs(p.y-7.42)-4.21;
    if(p.y<7.42)shore=bank-p.y;
    float edge=min(shore,12.91-length(p*vec2(1.,.717)));
    if(p.y< -7.)edge=mix(edge,5.,smoothstep(7.,12.,-p.y));
    edge=min(edge,length((p-vec2(5.51,1.55))*vec2(1.,1.418))-1.66);
    edge=min(edge,length((p+vec2(4.79,.536))*vec2(1.,1.39))-.79);
    edge=min(edge,length((p-vec2(-7.94,.62))*vec2(.62,1.))-1.31);
    edge=min(edge,length((p-vec2(-2.92,1.91))*vec2(.76,1.))-.659);
    return max(0.,edge);
  }
  vec3 undergroundWater(vec3 p,vec3 V,bool poolWater){
    vec2 q=p.xz;
    float t=poolWater?uTime*.667*uRiver.z:uRiver.x;
    float flow=poolWater?uRiver.z:uSurvey.z;
    float shore=poolWater?.547:wetMargin(q);
    float shallow=1.-smoothstep(.0,3.64,shore);
    vec2 drift=q*vec2(1.31,2.963)-vec2(.306,.77)*t;
    float swell=caveNoise(drift*.492);
    vec2 s=drift+vec2(.86,.57)*swell;
    float a=caveNoise(s)+.482*caveNoise(2.714*s+vec2(.32*t,.54*t));
    float b=caveNoise(s.yx+vec2(t*.392,8.62))+.388*caveNoise(s*3.81-vec2(t*.47,0.));
    vec2 bend=(vec2(a,b)-vec2(.741,.694))*vec2(.017,.039)*(.134+.866*flow);
    float rings=0.;
    if(!poolWater){
      rings=uRiver.y*(dripRing(q,vec2(-3.82,-4.43),(fract(uTime*.34)-.70)/.3)
                     +dripRing(q,vec2(-.55,-4.85),(fract(uTime*.379+.37)-.70)/.3)
                     +dripRing(q,vec2(3.418,-4.158),(fract(uTime*.418+.74)-.70)/.3));
      if(uSurvey.x<2.)rings+=dripRing(q,vec2(4.62,.37),uSurvey.x*.5);
      bend.y+=.006*rings;
    }
    vec3 reflected=vec3(.094,.223,.246);
    if(uPondResolution.x>0.){
      vec2 uv=gl_FragCoord.xy/uPondResolution+bend;
      vec2 blur=vec2(.00099,.00172)*(.6+flow);
      vec4 m=texture(uPondMirror,uv)*.58+.21*(texture(uPondMirror,uv+blur)+texture(uPondMirror,uv-blur));
      reflected=m.rgb+reflected*(1.-m.a);
    }
    float night=uWinGlow;
    float beam=pool(vec3((q-vec2(1.431,-3.51))*vec2(.97,.556),0.),5.821);
    float glow=(.61+.39*beam)*(1.-.283*night);
    float caustic=abs(sin(6.44*swell+4.69*b)+sin(5.42*a-3.784*swell));
    vec3 bed=texture(uLimestone,q*.278+bend*1.815).rgb;
    vec3 water=mix(vec3(.009,.237,.242),vec3(.029,.521,.479),.7*shallow+.24*beam);
    water+=bed*vec3(.178,.507,.419)*shallow*(.58+.74*bandLight(caustic,.114));
    water+=vec3(.012,.321,.265)*beam*(.287+swell);
    if(poolWater)water+=vec3(.037,.154,.097);
    float fresnel=.216+.694*pow(1.-abs(V.y),2.45);
    vec3 c=mix(water*glow*uBright,reflected*vec3(.944,1.076,1.088),fresnel);
    c+=springBlue*glow*(rings*.547+flow*.236*smoothstep(1.073,1.39,b)*bandLight(a-.85,.112));
    // Small river fish appear through the refracted shallows, below the ripples.
    if(!poolWater && abs(q.x)<6. && abs(q.y+1.83)<2.6){
      for(int i=0;i<4;i++){
        float f=float(i);
        float theta=.248*uTime+1.655*f;
        vec2 d=q+bend*1.24-vec2(3.644*sin(theta),-3.181+.764*f+.236*sin(theta*2.15));
        d.x*=sign(cos(theta));
        d.y+=.026*sin(5.92*uTime+f+d.x*11.);
        float outline=length(d*vec2(1.,3.864));
        float tail=bandLight(d.x+.29,.086)*bandLight(d.y,.067);
        c=mix(c,vec3(.127,.387,.378),max(tail,bandLight(outline,.269))*.664);
        c+=vec3(.136,.264,.212)*bandLight(length((d-vec2(.087,.009))*vec2(1.,3.29)),.134);
      }
    }
    bool cliffVisible=dot(normalize(vec2(uV[0][2],uV[2][2])),vec2(.8,-.6))<=.793;
    float spray=cliffVisible?pool(vec3((q-vec2(5.628,-5.981))*vec2(1.,1.93),0.),.736):0.;
    spray+=pool(vec3((q-vec2(-7.918,2.14))*vec2(.65,1.51),0.),.663);
    float fizz=caveNoise(q*vec2(17.,23.)+vec2(uTime*1.927,-uTime*3.726));
    c+=uRiver.z*spray*vec3(.584,.776,.774)*(.146+.723*smoothstep(.18,.88,fizz));
    if(!poolWater)c+=springBlue*.074*bandLight(shore-.442,.284)*smoothstep(.493,.934,b);
    float light=pool(vec3((q-vec2(-7.841,3.21))*vec2(2.,.32),0.),2.013);
    light+=pool(vec3((q-vec2(8.934,2.531))*vec2(1.45,.297),0.),2.147);
    c+=torch*uRiver.w*light*(.071+.474*smoothstep(.85,1.34,a));
    return c;
  }
  vec4 grotto(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p);
    vec2 uv=vLocalUv;
    float night=uWinGlow,lights=uRiver.w;
    if(id==94)return vec4(.012,.026,.034,1.);
    if(vTile.y==11.){
      vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
      float r=length(p.xz);
      if(dot(p.xz,view)>.21*r)discard;
      float mist=smoothstep(20.,85.,r);
      float beam=exp(-.0048*(r-35.)*(r-35.));
      vec3 air=mix(vec3(.091,.29,.322),vec3(.194,.558,.675),mist);
      vec3 stone=vPaint;
      if(id==112){
        if(uPondPass)discard;
        return vec4(mix(undergroundWater(p,V,false),air*uBright*(1.-.5*night),mist*.73),1.);
      }else{
        if(dot(V,n)<0.)n=-n;
        vec2 st=vec2(p.x+p.z*.84,p.y*.613);
        float ridges=relief(st*1.52);
        stone*=.55+.98*texture(uLimestone,st*vec2(.3,.116)).rgb;
        float glow=clamp(.12+.77*max(0.,dot(n,normalize(vec3(.46,.72,-.3))))+.28*ridges,0.,1.);
        stone*=vec3(.65,.911,1.18)*glow*(.32+.95*ridges);
        stone+=vec3(.089,.273,.322)*beam*max(.0,n.y+.38)*smoothstep(-1.,3.,p.y);
        stone*=.5+.5*smoothstep(-.56,.261,p.y);
      }
      vec3 c=mix(stone,air,.067+.732*mist+.154*beam);
      return vec4(c*mix(vec3(1.),vec3(.462,.648,.784),night)*uBright,1.);
    }
    if(id==76||id==83)return vec4(undergroundWater(p,V,id==83),1.);
    if(id==90){
      if(uRiver.z<.016)discard;
      float speed=uTime*(p.x>0.?2.48:1.4);
      float v=caveNoise(vec2(p.x*27.+p.z*6.37+.38*sin(speed*1.1+p.y),p.y*2.53+speed*1.513));
      float w=caveNoise(vec2(p.x*16.,p.y*1.37+speed));
      float foam=1.-smoothstep(0.,.562,p.y+.56);
      return vec4(mix(vec3(.307,.691,.698),vec3(.914,1.,1.),v)*(.989-.263*night)*uBright,
                  (.018+.277*v+.193*w+.137*foam)*uRiver.z);
    }
    if(id==91)return vec4(.762,1.,1.,1.);
    if(id==93){
      float r=length(uv-.5);
      return vec4(1.,.631,.239,lights*.238*exp2(-r*r*27.)*bandLight(r,.49));
    }
    if(id==86)return vec4(mix(vec3(.137,.122,.106),vec3(1.62,1.241,.678)*(.974+.026*sin(uTime*7.31)),lights)*uBright,1.);
    vec3 base=vPaint,extra=vec3(0.);
    float gloss=.057,ao=vAO;
    vec3 a=abs(n);
    vec2 st=a.y>.694?p.xz:(a.x>.696?p.zy:p.xy);
    float mineral=0.;
    if(id==78||id==80||id==81||id==82||id==97){
      float scale=id==97?.153:id==78?.22:id==81?.323:.447;
      vec3 q=p*scale;
      q+=.054*sin(3.278*q.zxy+1.14*sin(q.yzx*4.));
      if(id==78)q.xz=mat2(.857,.515,-.515,.857)*q.xz+vec2(.5,.273);
      vec3 weight=a*a;weight*=weight;weight/=max(.0001,weight.x+weight.y+weight.z);
      vec3 rock=texture(uLimestone,q.zy*vec2(1.,-.815)).rgb*weight.x+
                texture(uLimestone,q.xz).rgb*weight.y+
                texture(uLimestone,q.xy*vec2(1.,-.815)).rgb*weight.z;
      float detail=uReal?texture(uScans,vec3(st*.68,1.)).g:.547;
      mineral=rock.g;
      base*=.186+1.443*rock+.496*(detail-.412);
      if(id==78){
        base=mix(base,vec3(.286,.269,.248)*(.317+1.28*detail),.454);
        base*=.64+.319*caveNoise(st*.47);
      }
      float wet=1.-smoothstep(-.48,.376,p.y);
      if(id==78)wet*=.172+.671*smoothstep(1.43,4.,abs(p.z-7.59));
      base*=1.-.337*wet;
      gloss=.09+.72*wet+.264*smoothstep(.363,.698,rock.g);
      if(id==81){
        float ribs=caveNoise(vec2(24.*(p.x+.279*p.z)+.414*sin(p.y*2.),p.y*.84));
        base*=.441+.422*ribs;
      }
      if(id==82){
        base*=.611;
        extra+=vec3(.014,.041,.044);
      }
      if(id==78){
        vec2 r=abs(p.xz-vec2(-3.786,5.091));
        vec2 d=abs(p.xz-vec2(.973,5.164));
        ao*=.49+.51*smoothstep(.0,.513,length(max(r-vec2(1.53,.428),0.)));
        ao*=.38+.62*smoothstep(.0,.672,length(max(d-vec2(1.129,.597),0.)));
        ao*=.46+.54*smoothstep(.081,.354,min(length(r-vec2(1.322,.391)),length(d-vec2(1.064,.612))));
        ao*=.43+.57*smoothstep(.623,1.276,length(p.xz-vec2(8.934,4.738)));
        for(int i=0;i<3;i++){
          float t=.44+2.0944*float(i);
          ao*=.21+.79*smoothstep(.056,.294,length(p.xz-vec2(8.934,4.738)-.778*vec2(cos(t),sin(t))));
        }
        ao*=.24+.76*smoothstep(.073,.37,length(vec2(abs(p.x+10.152)-.681,p.z-4.449)));
        ao*=.29+.71*smoothstep(.361,.796,length(p.xz-vec2(6.38,3.978)));
        ao*=.44+.56*smoothstep(.683,1.16,length(p.xz-vec2(-7.841,4.418)));
        ao*=.424+.576*smoothstep(.48,.954,length(p.xz-vec2(-1.298,5.396)));
      }
    }else if(id==84||id==85){
      gloss=.831;
      base*=.558;extra+=vec3(.037,.157,.166)*(.6+.41*n.y);
    }else if(id==87||id==96||id==66){
      gloss=id==87?.94:.61;
      base*=.943+.112*hash21(floor(st*95.));
    }else if(id==65||id==95){
      if(uReal)base*=.654+.928*texture(uScans,vec3(st*vec2(.379,1.17),0.)).rgb;
      if(id==95)base*=.86+.15*sin(92.*st.x+71.*st.y);
    }else if(id==88||id==89){
      base=texture(uSurveyMap,vec2(uv.x,id==88?uv.y*.661:.669+uv.y*.324)).rgb;
    }
    vec3 left=vec3(-7.841,1.438,4.418),right=vec3(8.934,2.332,5.164);
    vec3 survey=vec3(1.981,1.692,4.722);
    float above=clamp(.437+.563*n.y,0.,1.);
    vec3 L=mix(vec3(.266,.347,.426),vec3(.125,.202,.291),night)*(.661+.749*above);
    vec3 blue=vec3(.397,.881,1.);
    L+=blue*(.747-.21*night)*max(0.,dot(n,normalize(vec3(1.76,9.741,-8.512)-p)));
    L+=vec3(.578,.499,.372)*(.19+.39*max(0.,dot(n,normalize(vec3(-.517,.72,.363)))));
    L+=lights*localLamp(p,n,left,torch*2.16,3.14);
    L+=lights*localLamp(p,n,right,torch*1.96,3.54);
    L+=lights*localLamp(p,n,survey,torch*1.904,2.286);
    L+=localLamp(p,n,vec3(-8.91,1.248,-4.296),torch*1.611,4.31);
    L+=localLamp(p,n,vec3(8.133,.611,-3.163),torch*1.327,4.15);
    L+=localLamp(p,n,vec3(-5.397,4.498,9.736),vec3(.651,.531,.37),4.883);
    vec3 R=reflect(-V,n);
    float sparkle=pow(max(0.,dot(R,normalize(vec3(-.62,.53,-.961)))),19.);
    vec3 lamp=p.x< -3.1?left:p.x>5.51?right:survey;
    float hot=pow(max(0.,dot(R,normalize(lamp-p))),27.);
    extra+=gloss*(blue*sparkle*.684+torch*hot*lights*pool(p-lamp,5.));
    if(id==80||id==81||id==82||id==97){
      float water=exp(-max(0.,p.y+.56)*.94);
      L+=springBlue*water*.681;
      extra+=springBlue*.082*water;
      extra+=vec3(.635,.824,.936)*pow(1.-min(1.,abs(dot(V,n))),4.)*(.062+.264*mineral);
    }
    if(id==78){
      float wetRock=smoothstep(.484,.81,caveNoise(p.xz*vec2(.932,1.61))+.181*(mineral-.44));
      extra+=vec3(.053,.159,.184)*wetRock*pow(1.-clamp(abs(V.y),0.,1.),1.91);
      base*=.967-.221*wetRock;
    }
    if(id==81||id==80||id==97) L*=.92+.154*caveNoise(st*1.216);
    vec3 c=base*L*ao+extra;
    c=c/(1.+.382*max(0.,max(c.x,max(c.y,c.z))-.686));
    float far=smoothstep(10.6,23.,length(p.xz));
    c=mix(c,vec3(.023,.079,.091),far*.73);
    if(id==97||id==81)c*=1.-.83*smoothstep(8.15,13.77,p.y);
    return vec4(c*uBright,1.);
  }
`;

const cinemaSurfaceGLSL=`
  uniform sampler2D uFilms,uPosters;
  uniform vec4 uCinema; // transport, reel, seconds into shot, shutter
  uniform vec2 uHouse;
  vec4 cinemaSurface(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p);
    vec2 uv=vLocalUv;
    if(id==101)return vec4(.043,.032,.046,1.);
    float sec=uCinema.z,frame=floor(sec*18.);
    float flicker=.976+.043*hash21(vec2(frame,17.));
    float power=uCinema.w*flicker*smoothstep(.0,.64,min(sec,24.-sec));
    float house=uHouse.x,day=1.-uWinGlow;
    vec2 film=vec2(mod(uCinema.y,2.),floor(uCinema.y*.5));
    vec3 tint=film.y>.5?vec3(.42,.76,1.):vec3(1.,.711,.438);
    if(id==79){
      float gate=hash21(vec2(frame,1.5));
      vec2 tc=clamp(uv+vec2(gate-.5,flicker-1.)*.0019,.004,.996);
      vec3 shot=texture(uFilms,(film+tc)*.5).rgb;
      if(uCinema.y<.5){
        // Narrow glints in the sunset reflection.
        float water=smoothstep(.63,.68,uv.y)*(1.-smoothstep(.08,.173,abs(uv.x-.24)));
        float glint=max(0.,sin(uv.y*261.+sec*3.6+sin(uv.x*147.+uv.y*46.+sec*1.4)*2.));
        shot+=water*vec3(.098,.067,.031)*glint*glint;
      }else if(uCinema.y<1.5){
        float steam=exp(-95.*pow(abs(uv.y-.33-.036*sin(uv.x*16.-sec)),2.));
        shot+=.117*steam*smoothstep(.136,.24,uv.x)*(1.-smoothstep(.33,.59,uv.x));
      }else if(uCinema.y<2.5){
        shot.g+=shot.g*.17*sin(uv.x*18.+sec*.66+sin(uv.x*8.-sec*.29));
      }else{
        vec2 flake=uv*vec2(29.,13.)-sec*vec2(.78,2.28);
        float h=hash21(floor(flake));
        shot+=.48*step(.551,h)*bandLight(length(fract(flake)-(.24+.52*vec2(h,fract(h*33.)))),.049);
      }
      float fleck=hash21(floor(tc*vec2(438.,219.))+frame);
      float scratch=bandLight(tc.x-.754-.004*sin(frame*.14),.0016)*step(.927,gate);
      float vignette=1.-.254*dot(uv-.5,uv-.5);
      vec3 movie=(shot*vec3(1.028,1.,.964)+.039+.053*(fleck-.5)+.086*scratch+.33*step(.99963,fleck))*vignette;
      return vec4((mix(vec3(.221,.197,.179)*(.78+.36*day+house),movie,power)+.068*house)*uBright,1.);
    }
    if(id==85){
      float t=uv.x;
      float ray=.82+.123*sin(uv.y*47.+sec*.269)+.055*sin(uv.y*153.);
      float edge=1.-.54*abs(2.*uv.y-1.);
      float alpha=power*(.136+.328*exp(-4.*t)+.289*exp(-31.*t))*edge*ray*(1.-.61*t);
      return vec4(mix(tint,vec3(1.,.962,.826),.72)*uBright,alpha);
    }
    if(id==84)return vec4(mix(vec3(.111,.242,.276),vec3(1.57,1.36,.87),power)*uBright,1.);
    if(dot(n,V)<0.)n=-n;
    if(id==82 && p.z< -6.4 && abs(p.x+3.2)<7.5){
      // Analytic nap avoids the sharp changes of normal on two-sided folds.
      float t=(p.x+10.66)/3.73;
      float f=p.y>8.04&&p.z> -7.36?sin(43.982*t):
        cos((7.39-abs(p.x+3.2))*24.012/(1.-.54*pow(max(sin(3.14159*pow(max((p.y-.59)/8.3,0.),.79)),0.),3.)));
      n=normalize(vec3(f*1.76,.04,1.));
    }
    vec3 a=abs(n),base=vPaint;
    vec2 st=a.y>.65?p.xz:a.x>.67?p.zy:p.xy;
    float grain=hash21(floor(st*154.)),ao=clamp(vAO,.32,1.),shine=.021;
    vec3 emit=vec3(0.);
    if(id==65||id==78){
      if(id==78){
        vec2 cell=vec2(st.x/.787,st.y/4.88+floor(st.x/.787)*.473);
        vec2 edge=min(fract(cell),1.-fract(cell))*vec2(.787,4.88);
        float h=hash21(floor(cell));
        base*=(.81+.24*h)*(.38+.62*smoothstep(.0,.025,min(edge.x,edge.y)));
        st=st.yx+5.46*h;
      }
      if(uReal)base*=.53+1.075*texture(uScans,vec3(st*vec2(.274,.731),0.)).rgb;
      base*=.947+.061*grain+.049*sin(st.y*83.+2.7*sin(st.x*2.6+st.y*24.));
      shine=.085;
    }else if(id==80||id==81){
      vec2 q=id==81?p.xz:st;
      vec2 d=abs(fract(q*vec2(1.31,.893))-.5);
      float h=d.x+d.y;
      float deco=bandLight(h-.492,.025)+.51*bandLight(h-.413,.019)+bandLight(h,.083);
      float dist=min(5.5-abs(p.x+3.5),6.15-abs(p.z-1.05));
      float border=id==81?bandLight(dist-.13,.071)+bandLight(dist-.38,.025):0.;
      base=mix(base,vec3(.926,.622,.245),.15*deco+.68*border);
      base*=.854+.247*grain;
      if(id==80)ao*=.62+.38*smoothstep(0.,1.33,min(p.y-2.46,8.76-p.y));
    }else if(id==82||id==68){
      float nap=pow(1.-abs(dot(n,V)),2.);
      base*=.804+.241*grain+.175*nap;
      base+=vec3(.14,.047,.023)*nap;
      if(id==82 && p.z< -6.4){
        float folds=.46+.67*abs(n.z);
        base*=folds*(.74+.26*smoothstep(.71,2.71,p.y));
      }else if(id==82){
        float seam=abs(fract((p.x+7.04)/2.31+.5)-.5);
        base*=.63+.39*smoothstep(1.21,2.34,p.y)-.14*smoothstep(.246,.378,seam);
      }
      shine=.048;
    }else if(id==66||id==83){
      base*=.787+.193*grain;
      shine=id==66?.36:.153;
      vec3 R=reflect(-V,n);
      emit+=shine*mix(vec3(.287,.405,.488),vec3(1.,.721,.398),smoothstep(.1,.8,R.x))*
        (.094+.41*bandLight(R.y-.253,.136)+.47*bandLight(R.y-.618,.087)+.283*pow(1.-abs(dot(n,V)),3.));
    }else if(id>=90&&id<=95){
      float j=float(id-90);
      vec2 tile=vec2(mod(j,3.),floor(j/3.));
      base=texture(uPosters,(tile+clamp(uv,.012,.988))/vec2(3.,2.)).rgb;
      emit+=base*(.18+.54*exp(-uv.y*3.));
      shine=.089;
    }else if(id==67){
      emit=base*(p.y>9.?.227+house:.732);
    }else if(id==87){
      base=vec3(.17,.39,.27);
      for(int i=0;i<3;i++){
        float k=float(i);
        float mark=abs(uv.y-.5-(uv.x-.196-k*.24)*2.);
        mark=min(mark,abs(uv.y-.5+(uv.x-.196-k*.24)*2.));
        if(uv.x>.195+k*.24&&mark<.089&&abs(uv.y-.5)<.3)emit+=vec3(.65,.976,.713);
      }
    }
    if(id==78||id==81){
      vec2 q=(p.xz-vec2(-7.04,-2.71))/vec2(2.31,3.31);
      vec2 d=(q-clamp(floor(q+.5),vec2(0.),vec2(3.,2.)))*vec2(2.31,3.31);
      ao*=1.-.856*pool(vec3(d*vec2(.761,1.),0.),.976);
      ao*=1.-.94*pool(vec3(p.xz-vec2(3.08,5.03),0.),1.87);
      ao*=1.-.74*pool(vec3((p.xz-vec2(8.,-7.46))*vec2(.41,1.),0.),1.42);
      ao*=1.-.81*smoothstep(9.1,12.,max(abs(p.x)*.819,abs(p.z-1.)));
    }
    vec3 warm=vec3(1.,.621,.285);
    vec3 light=vec3(.278,.299,.394)*(.654+.352*day+.826*house);
    light+=vec3(.526,.431,.344)*(.289+.382*day+house)*max(0.,dot(n,normalize(vec3(-.53,.76,.32))));
    light+=localLamp(p,n,vec3(-3.2,4.88,-7.35),tint*1.227,6.97)*uCinema.w;
    light+=localLamp(p,n,vec3(8.61,3.22,-7.46),warm*2.73,1.62);
    light+=localLamp(p,n,vec3(1.19,6.33,6.14),vec3(.79,.626,.493),3.58);
    light+=localLamp(p,n,vec3(2.057,3.67,2.92),warm*1.44,1.18)*uCinema.w;
    vec3 side=vec3(sign(p.x)*12.64,5.75,1.);
    vec3 wall=p.z<1.?vec3(p.x< -3.?-12.06:p.x<8.25?4.64:11.86,5.75,-8.11):
      vec3(sign(p.x)*(abs(p.x)>8.?11.88:4.),5.75,10.11);
    light+=localLamp(p,n,side,warm*1.76,2.56)+localLamp(p,n,wall,warm*1.84,2.58);
    if(id==67 && p.y>5. && p.y<6.7){
      light*=.23;
      emit*=vec3(.987,.812,.584);
    }
    emit+=warm*(pool(p-side,1.12)+pool(p-wall,1.12))*.317;
    if(id==81||id==78||id==82||id==65){
      // Soft lateral spill along the central aisle and under the apron.
      light+=warm*.786*pool(vec3((abs(p.x+3.58)-4.75)*1.54,p.y*2.,max(abs(p.z-.6)-3.15,0.)),.92);
      light+=tint*.472*pool(vec3(max(abs(p.x+3.2)-4.98,0.),p.y,p.z+6.5),1.43)*uCinema.w;
    }
    if(id==78||id==81){
      vec3 R=reflect(-V,n);
      vec2 hit=p.xy+R.xy*(p.z+8.)/max(-R.z,.1);
      float spec=pool(vec3((hit-vec2(-3.2,4.88))*vec2(.46,1.),0.),3.88);
      emit+=spec*tint*(id==78?.146:.042)*uCinema.w*ao;
    }
    if(id==65 && p.y<1.8)light*=.74;
    if(id==66 && p.y>3.9 && p.z>3.)light*=.836;
    if(id==67 && p.y>9.)light*=.27+house*.53;
    vec3 H=normalize(V+normalize(vec3(-.56,.83,.41)));
    emit+=shine*(vec3(1.,.86,.679)*pow(max(dot(n,H),0.),21.)+
      tint*pow(max(dot(n,normalize(V+normalize(vec3(-.46,.373,-.83)))),0.),17.)*uCinema.w);
    vec3 col=base*light*ao+emit*sqrt(ao);
    col=col/(1.+max(vec3(0.),col-.736)*.67);
    col*=1.-.866*smoothstep(10.61,17.,max(abs(p.x)*.82,abs(p.z-1.)));
    return vec4((col+vec3(.013,.011,.019))*uBright,1.);
  }
`;


function createMetLabels(gl){
  const canvas=Object.assign(document.createElement('canvas'),{width:1024,height:1024});
  const c=canvas.getContext('2d');
  c.fillStyle='#13373e';c.fillRect(0,0,1024,1024);
  c.lineWidth=6;c.strokeStyle='#f7e7b7';c.strokeRect(9,8,1006,175);
  c.fillStyle='#fff7cc';c.textAlign='center';c.font='bold 116px "Microsoft YaHei",sans-serif';
  c.fillText('高 原 气 象 站',521,135);
  c.fillStyle='#faf2d8';c.fillRect(0,212,498,810);
  c.fillStyle='#214761';c.font='bold 57px monospace';c.fillText('WIND  /  UTC',249,303);
  c.font='31px monospace';c.fillText('DIRECTION     m/s',250,374);
  c.lineWidth=3;c.strokeStyle='#77979f';
  for(let i=0;i<12;i++)c.strokeRect(37,405+46*i,427,46);
  for(const x of [160,316])c.strokeRect(x,405,1,552);
  c.translate(765,512);
  c.fillStyle='#fff2c9';c.beginPath();c.arc(0,0,237,0,6.29);c.fill();
  c.fillStyle='#223b46';
  for(let i=-20;i<=20;i++){
    c.save();c.rotate(i*.119);c.fillRect(-4,-223,8,i%5?19:44);c.restore();
  }
  c.font='bold 47px monospace';c.fillText('hPa',0,135);
  c.fillStyle='#ce3b12';c.rotate(-.84);c.fillRect(-8,-184,16,227);
  const tex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

const alpineSurfaceGLSL=`
  uniform sampler2D uTundra,uMetLabels;
  uniform vec4 uMet;
  vec3 alpineScan(vec2 q,vec2 tile){
    vec2 mirrored=abs(fract(q*.5)*2.-1.);
    return textureGrad(uTundra,tile*.5+.012+mirrored*.476,dFdx(q)*.476,dFdy(q)*.476).rgb;
  }
  vec3 alpineSurface(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p);
    vec2 uv=vLocalUv;
    if(id==119){
      vec3 ray=sightline();
      float h=1.-exp(-max(0.,ray.y+.018)*7.12);
      vec3 clear=mix(vec3(.823,.944,1.),vec3(.038,.34,.663),h);
      return mix(clear,highSky(ray,0.),max(.33,max(smoothstep(.02,.59,uWinGlow),uRainOn)));
    }
    if(vTile.y==11.){
      float r=length(p.xz);
      float night=smoothstep(.72,1.,uWinGlow),dusk=smoothstep(.02,.71,uWinGlow);
      vec2 q=p.xz+vec2(.358,-.679)*p.y;
      float rock=relief(q*.39);
      vec2 st=vec2(p.x+.379*p.z+.19*p.y,p.y+.22*p.x);
      float veins=relief(st*vec2(1.14,.41));
      float height=p.y+uSnowMix*13.;
      float slope=mix(uv.y,n.y,.66);
      float snow=smoothstep(6.,15.,height+12.*(rock-.49)+5.*(veins-.45)+52.*(slope-.862));
      snow*=smoothstep(.23,.63,slope+.45*(veins-.5)+max(0.,height-25.)*.013);
      vec3 sunDir=normalize(vec3(-.864,.58,.5));
      float sun=smoothstep(.17,.95,dot(n,sunDir)+.22*(veins-.5))*(.071+.929*uv.x);
      float fracture=relief(vec2(p.x*.31+.371*p.z,p.y*.782+rock*.52));
      snow*=smoothstep(.061,.411,fracture+.2*slope);
      sun=mix(sun,sun*sun,.65);
      vec3 rockHue=mix(vec3(.141,.174,.256),vec3(.508,.456,.405),sun);
      rockHue*=.423+.569*veins+.488*rock;
      vec3 snowHue=mix(vec3(.289,.453,.697),vec3(1.089,1.042,.982),sun);
      snowHue*=.819+.189*rock+.108*fracture;
      vec3 color=mix(rockHue,snowHue,snow);
      if(id==110)color=vec3(.506,.478,.298)*(.383+.426*max(n.y,0.)+.364*rock);
      if(id==112)color=vec3(.079,.396,.511)*(.837+.367*rock);
      float haze=.26*smoothstep(71.,339.,r)+.493*(1.-smoothstep(-7.,21.,p.y));
      if(id==110||id==112)haze*=.38;
      color=mix(color,vec3(.444,.664,.886),haze);
      vec3 evening=mix(vec3(.62,.557,.76),vec3(1.33,.748,.456),sun);
      color=mix(color,color*evening,dusk);
      color=mix(color,color*vec3(.24,.432,.722)+vec3(.012,.031,.082),night);
      return mix(color,vec3(.534,.596,.655)*(1.-night*.74),.42*uRainOn);
    }
    if(id==78){
      // An orthographic eye has parallel rays, so orient the meadow by height.
      n=normalize(vec3(n.x,max(abs(n.y),.38),n.z));
    }else if(dot(n,V)<0.)n=-n;
    vec3 a=abs(n),base=vPaint;
    vec2 st=a.y>.65?p.xz:a.x>.67?p.zy:p.xy;
    float grain=hash21(floor(st*135.)),ao=clamp(vAO,.31,1.);
    float night=smoothstep(.72,1.,uWinGlow),dusk=smoothstep(.05,.72,uWinGlow);
    float wet=uRainOn,light=uMet.z*(.097+.903*uWinGlow);
    float shine=.024,snow=0.;
    vec3 add=vec3(0.);
    if(id==78){
      vec2 q=p.xz;
      float tussock=sin(q.x*.64+sin(q.y*1.7))*cos(q.y*.74)+.32*cos(q.x*1.96+q.y);
      vec3 turf=alpineScan(q*.177,vec2(0.));
      vec3 hay=alpineScan(q*.258+2.86,vec2(1.));
      vec3 gravel=alpineScan(q*.217,vec2(1.,0.));
      float wear=min(abs(q.x+5.44-.128*sin(q.y*2.))+.34*max(-q.y-1.,0.),abs(q.y-.253*sin(q.x))+.68*max(abs(q.x-1.27)-6.9,0.));
      float path=1.-smoothstep(.35,1.354,wear+.432*(turf.g-.433)+tussock*.103);
      path=max(path,.76*pool(vec3((q-vec2(2.,3.3))*vec2(.34,.92),0.),1.722));
      float dry=smoothstep(-1.15,1.236,tussock);
      base=mix(turf,hay,.148+.516*dry)*uGrassTint;
      base=mix(base,gravel*vec3(.96,.909,.862),path);
      base*=.918+.17*turf.g;
      if(!uReal)base=mix(base,mix(vec3(.51,.613,.236),vec3(.76,.633,.471),path),.64);
      ao*=1.-.57*pool(vec3(max(abs(q-vec2(-5.53,-4.39))-vec2(4.01,2.7),0.),0.),.522);
      ao*=1.-.465*pool(vec3((q-vec2(-.88,2.168))*vec2(.593,1.),0.),1.171);
      ao*=1.-.486*pool(vec3((q-vec2(4.082,3.318))*vec2(.416,1.),0.),.834);
      ao*=1.-.372*pool(vec3(q-vec2(5.33,-1.68),0.),.831);
      snow=clamp(1.24-.52*path+.518*(hay.g-.49),0.,1.);
      shine+=.143*wet;
    }else if(id==69||id==80){
      vec3 mineral=alpineScan(st*(id==69?.512:.291),vec2(0.,1.));
      base*=uReal?.526+1.09*mineral:vec3(1.);
      base*=.718+.282*smoothstep(-.02,.314,p.y);
      snow=.961;
    }else if(id==81){
      ao=.922;
      base*=.926+.105*grain+.026*sin(st.y*93.);
      add+=vec3(.263,.207,.154)*(.27+.73*smoothstep(.826,1.32,p.y))*(1.-uWinGlow*.942);
      if(uReal)base*=.854+.294*texture(uScans,vec3(st*.34,2.)).rgb;
      base*=.686+.314*smoothstep(.827,1.375,p.y);
    }else if(id==65){
      if(p.y>1.04&&p.z< -1.4)st=st.yx;
      if(uReal)base*=.54+1.067*texture(uScans,vec3(st*vec2(.314,.825),0.)).rgb;
      base*=.946+.061*sin(84.*st.y+sin(24.*st.y+st.x*2.17)*3.52)+.059*grain;
      shine=.082+.18*wet;
      snow=.713;
    }else if(id==83){
      vec2 cell=fract(uv*vec2(6.,10.));
      vec2 edge=min(cell,1.-cell);
      float lines=1.-smoothstep(.009,.034,min(edge.x,edge.y));
      base=mix(vec3(.041,.119,.223),vec3(.568,.732,.849),lines*.885);
      base+=.077*bandLight(cell.x-.5,.032);
      add+=vec3(.13,.231,.359)*(.4+.6*uv.y)*(1.-night*.826);
      shine=.229;
      snow=.227;
    }else if(id==84||id==85){
      vec3 R=reflect(-V,n);
      // Elevation-limited sky reflection on the dome and windows.
      vec3 ray=id==84?R:normalize(vec3(R.x,.178-.244*uv.y,R.z));
      vec3 view=mix(vec3(.186,.293,.432)*(1.-.76*night),highSky(ray,0.),smoothstep(.017,.197,ray.y));
      if(id==84){
        base=vec3(.109,.233,.31);
        add=view*vec3(.638,.792,.871)+vec3(.037,.062,.074);
        shine=.918;
        snow=.586;
      }else{
        float blinds=.85+.15*cos(uv.y*118.);
        base=vec3(.024,.079,.112);
        add+=view*vec3(.459,.654,.742)*(.917-.328*uv.y)*(1.-.76*uWinGlow);
        add+=light*blinds*vec3(1.1,.671,.258)*(.692+.312*uv.y);
        add*=.675+.325*smoothstep(.0,.1,min(uv.x,1.-uv.x));
      }
    }else if(id==86){
      base=texture(uMetLabels,uv*vec2(.99,.179)+.004).rgb;
      ao=.964;add=base*(.49+.24*light);
    }else if(id==90){
      if(length(uv-.5)>.497)discard;
      base=texture(uMetLabels,uv*.475+vec2(.51,.264)).rgb;
    }else if(id==91){
      base=texture(uMetLabels,uv*vec2(.476,.783)+vec2(.004,.207)).rgb;
      for(int i=0;i<3;i++){
        float v=uv.y-.281-float(i)*.058+.018*sin(uv.x*51.);
        if(float(i)<uMet.w && uv.x>.21 && uv.x<.835)base*=1.-.83*bandLight(v,.013);
      }
    }else if(id==92){
      float h=.487+.167*sin(uv.x*17.+uTime*1.6)*uMet.y;
      base=vec3(.036,.092,.114);
      add=uMet.z*vec3(.13,1.024,.811)*(.12+bandLight(uv.y-h,.061));
    }else if(id==93||id==67){
      add=base*uMet.z*(id==93?.39+1.91*step(.91,fract(uTime/3.9)):.281+1.36*light);
    }else if(id==87){
      base*=.86+.139*grain+.106*sin(p.x*24.+p.y*3.);
      add=.217*base*(1.-uWinGlow);
    }else if(id==88||id==95){
      if(id==88)base*=uGrassTint;
      base*=.657+.424*smoothstep(.0,.389,p.y);
      n=normalize(n+vec3(0.,1.52,0.));
      snow=.724;
    }else if(id==66||id==82||id==94){
      base*=.874+.173*grain;
      shine=.331;
      snow=id==82?.971:.337;
      add+=vec3(.097,.142,.184)*(.39+.61*abs(n.y))*(1.-.72*night);
    }
    float frost=uSnowMix*snow*smoothstep(.41,.87,n.y);
    base=mix(base,vec3(.887,.939,.98)*(.879+.153*grain),frost);
    base*=1.-wet*.194;
    float vis=visibility(p,n);
    float sun=max(0.,dot(n,uSunDir))*vis*(1.-wet*.867);
    vec3 ambient=mix(vec3(.418,.504,.606),vec3(.297,.262,.344),dusk);
    ambient=mix(ambient,vec3(.194,.264,.399),night)*(.756+.244*n.y);
    vec3 lit=ambient+uSunCol*(.862-.286*night)*sun+vec3(.117,.086,.052)*(1.-uWinGlow);
    if(id==66 || id==65)ao=max(ao,.656);
    if(id==66 && p.x>3.1 && p.z< -1.)lit+=vec3(.216,.197,.178)*(.81-.54*night);
    if(id==87 || id==94)lit+=.172;
    lit+=light*localLamp(p,n,vec3(-.875,2.056,1.686),vec3(2.386,1.376,.544),1.496);
    lit+=light*localLamp(p,n,vec3(8.46,3.028,-2.39),vec3(1.822,1.353,.836),2.444);
    add+=light*vec3(.317,.169,.071)*(pool(p-vec3(-.875,2.114,1.686),.294)+pool(p-vec3(8.46,3.092,-2.57),.47));
    lit+=light*localLamp(p,n,vec3(-5.53,2.991,-.856),vec3(2.801,1.36,.394),1.829);
    lit+=light*localLamp(p,n,vec3(-7.76,1.922,-1.087),vec3(1.51,.674,.164),1.39);
    lit+=light*localLamp(p,n,vec3(-3.21,1.922,-1.087),vec3(1.51,.674,.164),1.39);
    add+=shine*vis*pow(max(0.,dot(n,normalize(V+uSunDir))),32.)*uSunCol;
    vec3 col=base*lit*ao+add;
    vec3 haze=mix(vec3(.642,.789,.903),vec3(.691,.439,.374),dusk);
    haze=mix(haze,vec3(.132,.223,.382),night);
    col=mix(col,haze,.477*smoothstep(14.,33.,length(p.xz))+wet*.093);
    return col/(1.+.613*max(col-.796,0.));
  }
`;


const millSurfaceGLSL=`
  uniform mat4 uV;
  uniform sampler2D uPondMirror;
  uniform bool uPondPass;
  uniform vec2 uPondResolution,uMillLens,uMillPower;
  uniform vec4 uMill; // wheel angle, river time, gate lift, river level

  float millNoise(vec2 p){
    vec2 f=fract(p),q=floor(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash21(q),hash21(q+vec2(1.,0.)),f.x),
               mix(hash21(q+vec2(0.,1.)),hash21(q+1.),f.x),f.y);
  }
  vec3 millRiver(vec3 p,vec3 V,float night,float dusk){
    float t=uMill.y,flow=uMill.w;
    vec2 q=p.xz;
    float r=length((q-vec2(1.1,-1.35))*vec2(.68,1.));
    float churn=1.-smoothstep(.52,1.38,r);
    float wake=1.-smoothstep(.42,1.49,abs(q.y+1.35+.22*sin(q.x*1.1+t)));
    wake*=smoothstep(-5.,.8,q.x)*(1.-smoothstep(1.,3.5,q.x));
    float chop=millNoise(q*vec2(1.54,4.38)+vec2(t*1.39,0.));
    vec2 st=q*vec2(4.23,16.8)+vec2(t*3.98,.47*t)+chop*2.6;
    float wave=millNoise(st),fine=millNoise(st*2.54-t*2.26);
    float rings=sin(r*19.2-t*6.74)*wake*.28;
    vec2 ripples=vec2(chop+fine-1.,wave-.5+rings+.37*(fine-.5));
    ripples*=.52+.62*flow+.7*churn+uRainOn*.68;
    vec3 sky=mix(vec3(.524,.809,.961),vec3(.984,.581,.328),dusk);
    sky=mix(sky,vec3(.174,.268,.424),night);
    float sun=visibility(p,vec3(0.,1.,0.));
    vec3 water=mix(vec3(.019,.217,.302),vec3(.104,.539,.556),chop*.52+.39*sun);
    water*=mix(vec3(1.),vec3(.956,.695,.565),dusk)*(1.-.59*night);
    vec3 reflected=sky;
    if(uPondResolution.x>0.){
      vec2 uv=gl_FragCoord.xy/uPondResolution+ripples*vec2(.013,.042);
      vec4 frame=texture(uPondMirror,clamp(uv,.002,.998));
      reflected=mix(sky,frame.rgb,frame.a);
    }
    vec3 col=mix(water,reflected,clamp(.756-.658*abs(V.y)+ripples.y*.137,.18,.79));
    col+=sky*smoothstep(.747,.973,.63*wave+.37*fine)*(.53+.39*sun);
    float foam=smoothstep(.643,.956,churn*.37+wake*.141+.54*wave+.38*fine);
    col=mix(col,vec3(.834,.969,.973)*(1.-.684*night),flow*foam);
    float light=uWinGlow*(.13+.69*chop)*smoothstep(.24,.754,wave);
    col+=light*vec3(1.,.544,.168)*(pool(vec3(q-vec2(-4.73,.51),0.),2.1)*uMillPower.y+
           pool(vec3(q-vec2(6.77,1.881),0.),1.55)*uMillPower.x);
    return col;
  }
  vec4 millSurface(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p);
    vec2 uv=vLocalUv;
    float night=smoothstep(.72,1.,uWinGlow),dusk=smoothstep(.05,.72,uWinGlow);
    float rain=uRainOn,snow=uSnowMix;
    if(id==79){
      vec2 q=(uv-.5)*vec2(2.*uMillLens.x,-2.)*uMillLens.y;
      vec3 ray=transpose(mat3(uV))*normalize(vec3(q,-1.));
      float h=smoothstep(-.079,.286,ray.y);
      vec2 c=ray.xz/(.163+max(.0,ray.y))*1.25;
      float cloud=.577*millNoise(c)+.272*millNoise(c*2.44)+.151*millNoise(c*5.2);
      vec3 sky=mix(vec3(.87,.916,.949),vec3(.209,.533,.825),h);
      sky=mix(sky,vec3(.99,.967,.923),.733*smoothstep(.54,.826,cloud));
      sky=mix(sky,mix(vec3(1.,.729,.497),vec3(.473,.408,.561),h),dusk*.83);
      sky=mix(sky,mix(vec3(.144,.231,.379),vec3(.031,.054,.139),h),night);
      vec2 stars=vec2(atan(ray.x,-ray.z)*273.,ray.y*266.);
      sky+=night*smoothstep(.983,1.,hash21(floor(stars)))*bandLight(length(fract(stars)-.5),.215);
      return vec4(mix(sky,vec3(.549,.633,.701)*(1.-.671*night),rain*.81),1.);
    }
    if(id>=93 && id<=95){
      vec2 rock=p.xy*.696+p.zy*.224;
      float ridges=millNoise(rock)+.5*millNoise(rock*2.86)+.25*millNoise(rock*6.7)+.198*millNoise(rock*21.1);
      float sun=dot(n,uSunDir)*.5+.5;
      vec3 hills=vPaint*(.464+ridges*.276+sun*.411);
      float ice=smoothstep(14.8,16.3,p.y+ridges*2.54+n.y*1.3+4.7*snow);
      hills=mix(hills,vec3(.753,.848,.934)*(.743+.421*sun),ice);
      float haze=.158+.104*float(id-93)+.361*(1.-smoothstep(.39,6.,p.y));
      if(uReal)hills*=.84+.467*texture(uScans,vec3(rock*.136,2.)).rgb;
      hills=mix(hills*vec3(.777,.917,1.),vec3(.691,.822,.937),haze+.18*rain);
      hills=mix(hills,hills*vec3(1.09,.762,.713)+vec3(.054,.011,.041),dusk);
      hills=mix(hills,hills*vec3(.162,.288,.49),night);
      return vec4(hills,1.);
    }
    if(id==76)return vec4(millRiver(p,V,night,dusk),1.);
    if(id==92){
      float h=(p.y-8.59)/3.48;
      float alpha=(1.-smoothstep(.04,.5,length(uv-.5)))*(1.-smoothstep(.15,.97,h));
      return vec4(vec3(.81,.813,.822)*(1.-.61*night),alpha*.26*uMillPower.y);
    }
    if(id==91 || id==90){
      if(uMill.w<.041)discard;
      if(id==90 && p.x>3. && millNoise(vec2(p.z*31.,p.y*4.3+uMill.y*11.))<.42)discard;
      float ribbon=millNoise(vec2(p.z*27.,4.*p.y+uMill.y*9.));
      if(p.x>3.)ribbon*=.73;
      return vec4(mix(vec3(.203,.568,.602),vec3(.914,.997,1.),id==91?.845:ribbon)*(1.-night*.632),1.);
    }
    if(dot(n,V)<0.)n=-n;
    vec3 a=abs(n),base=vPaint,add=vec3(0.);
    vec2 st=a.y>.68?p.xz:a.x>.65?p.zy:p.xy;
    float grain=hash21(floor(st*142.)),ao=clamp(vAO,.45,1.);
    float shine=.021,frost=.6;
    if(id==71||id==74){
      if(uReal){
        vec4 twig=texture(uScans,vec3(uv,id==71?14.:15.),-1.22);
        if(twig.a<(id==74?.178:.36))discard;
        base*=.393+1.164*twig.rgb/max(.52,twig.a);
      }else{
        float radius=length(uv-.5);
        if(radius>.403+.071*sin(uv.y*37.))discard;
        base*=.846+.245*grain;
      }
      base*=mix(uLeafTint,vec3(1.),id==74?.86:.04);
      base*=.513+.516*smoothstep(.38,6.66,p.y);
      if(id==71)base*=vec3(.782,.811,.905)*(.773+.367*millNoise(p.xz*1.82+p.y*.917));
      n=normalize(vec3(.58*n.x,1.+.49*n.y,.58*n.z));
      frost=.724*smoothstep(.133,.477,base.g);
    }else if(id==96){
      ao=.74+.248*smoothstep(.36,6.1,p.y);
      base*=.716+.331*millNoise(st*11.3);
      n=normalize(n+vec3(0.,.669,0.));
      frost=.723;
    }else if(id==72||id==86){
      if(uReal)base*=.399+1.42*texture(uScans,vec3(st*vec2(.936,.383),10.)).rgb;
      base*=.607+.39*smoothstep(.0,.961,p.y);
    }else if(id==87||id==88||id==89){
      if(id!=88)base*=id==87?uLeafTint:uGrassTint;
      n=normalize(n+vec3(0.,1.51,0.));
      base*=.631+.317*smoothstep(-.16,.69,p.y);
      if(id==87)base*=vec3(.746,.819,.866)*(.861+.244*millNoise(p.xy*2.1));
      frost=.673;
    }else if(id==78){
      n=normalize(vec3(n.x,abs(n.y),n.z));
      vec2 q=p.xz;
      float grass=millNoise(q*1.43);
      float edge=abs(q.y-5.614-.337*sin(.414*q.x)-.247*grass);
      edge=min(edge,length((q-vec2(-4.153,4.281))*vec2(.82,1.13)));
      float road=1.-smoothstep(.824,1.32,edge+.37*grass);
      vec3 turf=vec3(.43,.546,.244),path=vec3(.717,.578,.414);
      if(uReal){
        turf*=.264+1.813*texture(uScans,vec3(q*.348,4.),-.46).rgb;
        path*=.471+1.437*texture(uScans,vec3(q*.412,8.),-.43).rgb;
        vec2 detail=mix(texture(uScans,vec3(q*.348,5.)).rg,texture(uScans,vec3(q*.412,9.)).rg,road);
        n=normalize(n+vec3(detail.x-.5,.0,.5-detail.y)*1.67);
      }
      base=mix(turf*uGrassTint,path,road);
      base*=.653+.338*grass+.186*grain;
      ao=.928*mix(.52,1.,smoothstep(-.54,.014,p.y));
      ao*=1.-.42*pool(p-vec3(-7.21,.0,3.96),1.42)-.44*pool(p-vec3(8.46,0.,3.52),1.62);
      float canopy=millNoise(q*.979+millNoise(q*2.83)*.49);
      ao*=1.-(.41-.239*road)*smoothstep(.32,.755,canopy)*smoothstep(2.,9.,abs(q.x));
      frost=.96-.55*road;
    }else if(id==81){
      if(uReal)base*=.387+1.418*texture(uScans,vec3(st*.671,2.)).rgb;
      base*=.51+.46*smoothstep(-.46,.243,p.y);
    }else if(id==82){
      if(uReal)base*=.638+.773*texture(uScans,vec3(st*.27,2.)).rgb;
      base*=.918+.136*grain;
      frost=.98;shine=.09;
    }else if(id==83){
      base*=.896+.108*grain;
      if(uReal)base*=.764+.46*texture(uScans,vec3(st*.35,2.)).rgb;
      add+=vec3(.235,.183,.138)*(1.-.96*uWinGlow);
    }else if(id==84){
      vec3 ray=reflect(-V,n);
      base=mix(vec3(.054,.171,.198),vec3(.477,.757,.913),smoothstep(-.64,.235,ray.y));
      base+=vec3(.153,.194,.215)*smoothstep(.2,.89,millNoise(st*2.47));
      base*=.81+.182*smoothstep(1.5,2.98,p.y);
      float light=.67+.298*millNoise(st*3.31);
      add=mix(base*.413,vec3(1.48,.791,.239)*light,uWinGlow*uMillPower.y);
      shine=.617;
    }else if(id==65){
      if(length(p.xy-vec2(1.12,2.03))<2.71 && abs(p.z+1.35)<.99)st=vFabricPos.xy;
      if(uReal)base*=.53+1.156*texture(uScans,vec3(st*vec2(.345,.814),0.)).rgb;
      base*=.915+.078*sin(st.y*99.+sin(st.x*3.62+st.y*19.))+.09*grain;
      base*=.621+.379*smoothstep(-.46,.223,p.y);
      shine=.118;
    }else if(id==67||id==85){
      add=vec3(1.827,1.176,.534)*(.162+uWinGlow)*(id==85?uMillPower.x:uMillPower.y);
    }else if(id==80){
      if(uReal)base*=.478+1.13*texture(uScans,vec3(st*.663,1.)).rgb;
      base*=.737+.374*grain;shine=.136;
    }else if(id==68){
      base*=.832+.188*grain+.077*cos(112.*st.x)*cos(112.*st.y);
    }else if(id==66)shine=.57;
    base=mix(base,vec3(.911,.951,.988)*(.88+.134*grain),snow*frost*smoothstep(.48,.832,n.y));
    float vis=visibility(p,n);
    float sun=max(0.,dot(n,uSunDir))*vis*(1.-rain*.891);
    vec3 ambient=mix(vec3(.482,.551,.633),vec3(.393,.298,.329),dusk);
    ambient=mix(ambient,vec3(.215,.301,.468),night)*(.819+.181*n.y);
    vec3 lit=ambient+uSunCol*(.871-.28*night)*sun+vec3(.147,.116,.073)*(1.-uWinGlow);
    vec3 honey=vec3(2.661,1.344,.491);
    lit+=uWinGlow*uMillPower.x*(localLamp(p,n,vec3(-9.15,2.305,3.801),honey,3.711)
          +localLamp(p,n,vec3(6.867,2.305,3.801),honey,3.711));
    lit+=uWinGlow*uMillPower.y*(localLamp(p,n,vec3(-5.25,2.98,-.432),honey,2.731)
          +localLamp(p,n,vec3(-7.57,2.272,-.72),honey,2.185)
          +localLamp(p,n,vec3(-2.93,2.272,-.72),honey,2.185)
          +localLamp(p,n,vec3(-4.2,1.549,3.79),honey,2.118)
          +localLamp(p,n,vec3(1.46,2.89,.631),honey,3.493)*.47);
    add+=(shine+.13*rain)*vis*pow(max(0.,dot(n,normalize(V+uSunDir))),37.)*uSunCol;
    vec3 col=base*lit*ao*(1.-.19*rain)+add;
    vec3 haze=mix(vec3(.701,.818,.891),vec3(.772,.442,.312),dusk);
    haze=mix(haze,vec3(.143,.233,.394),night);
    col=mix(col,haze,.535*smoothstep(9.,29.,length(p.xz))+.093*rain);
    return vec4(col/(1.+.687*max(col-.792,0.)),1.);
  }
`;

// Both the sky and ice evaluate the same field in world space. Each folded
// sheet is parameterised by bearing. Only the static shoreline needs an FBO.
const auroraLakeGLSL=`
  uniform mat4 uV;
  uniform sampler2D uPondMirror;
  uniform vec2 uPondResolution,uFrostLens;
  uniform bool uPondPass;
  uniform vec4 uBoreal; // wind, bells, lanterns, hydrophone

  float frostNoise(vec2 p){
    vec2 u=fract(p),i=floor(p);
    u=u*u*(3.-u*2.);
    return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),u.x),
               mix(hash21(i+vec2(0.,1.)),hash21(i+1.),u.x),u.y);
  }
  float flux(float x,float frequency){
    float s=x*frequency;
    return mix(hash21(vec2(mod(floor(s),frequency),frequency)),
               hash21(vec2(mod(floor(s)+1.,frequency),frequency)),smoothstep(0.,1.,fract(s)));
  }
  vec3 curtain(float a,float elevation,float t,float layer){
    // Diverging shafts in a magnetic field, sheared at different altitudes.
    float b=a+.237*layer+(.29*sin(a+.41)+.15)*elevation+.018*sin(t+layer*2.);
    float f=b+.074*sin(9.*b+t*.61)+.021*sin(18.*b-.51*t+layer);
    float s=f*.159154943+.0037*t;
    float foot=.131+.064*layer+.065*sin(6.*f+.66*t+.34)
               +.021*sin(15.*f-.82*t)+.019*(flux(s,63.)-.5);
    float h=elevation-foot;
    float lobes=flux(s,21.)*.52+.48*flux(s-.004*t,47.);
    float folds=flux(s,117.)*.48+.33*flux(s,289.)+.19*flux(s,613.);
    float x=b*.159154943+.009*sin(f*11.+t)+.00045*t;
    float beams=flux(x,1097.)*.48+.32*flux(x,1731.)+.2*flux(x,2557.);
    float power=(.057+lobes*1.42)*(.48+.93*folds)*(.44+1.12*beams);
    float up=max(h,0.);
    float strip=smoothstep(-.009,.004,h)*exp(-up*(13.+14.*(1.-folds)));
    float aura=exp(-abs(h)*32.);
    vec3 green=mix(vec3( .218,1.,.484),vec3( .064,.93,.807),.5+.5*sin(7.*b+t+2.*layer));
    vec3 colour=mix(green,vec3(.824,.298,1.43),smoothstep(.017,.114,up));
    return power*(colour*strip+green*.224*aura+vec3(.37,.79,.545)*.257*exp(-abs(h)*136.))
           +green*.069*exp(-abs(h)*12.)+vec3(.225,.068,.423)*power*exp(-abs(h-.106)*17.);
  }
  float frostStars(vec2 a,float scale){
    vec2 q=a*scale;
    vec2 cell=floor(q), d=fract(q)-.2-.6*vec2(hash21(cell),hash21(cell+37.));
    float k=hash21(cell+13.);
    return smoothstep(.939,1.,k)*exp(-dot(d,d)*99.)*(.43+.57*hash21(cell-24.));
  }
  vec3 borealis(vec3 ray,float night,float dusk,bool mirror){
    float a=atan(ray.x,-ray.z);
    float h=ray.y/max(.01,length(ray.xz));
    float altitude=smoothstep(-.06,.34,h);
    vec3 sky=mix(vec3(.909,.944,.988),vec3(.188,.494,.789),altitude);
    sky=mix(sky,mix(vec3(1.,.603,.339),vec3(.249,.213,.435),altitude),dusk);
    vec3 polar=mix(vec3(.097,.193,.333),vec3(.005,.014,.069),altitude);
    if(night>0.){
      float t=uTime*.138;
      if(!mirror){
        vec2 q=vec2(a,ray.y);
        polar+=vec3(.619,.705,.871)*(frostStars(q,97.)+.58*frostStars(q,178.));
        vec2 moon=q-vec2(-.418,.176);
        float crescent=(1.-smoothstep(.015,.016,length(moon)))*smoothstep(.015,.016,length(moon-vec2(.006,.005)));
        polar+=vec3(.9,.963,1.)*(crescent*1.29+.19*exp(-length(moon)*41.));
      }
      if(h>-.05 && h<.94){
        polar+=curtain(a,h,t,0.)*.823+curtain(a,h,-.72*t+1.42,1.)*.587;
      }
    }
    return mix(sky,polar,night);
  }
  vec4 polarSurface(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p);
    vec2 uv=vLocalUv;
    float night=smoothstep(.72,1.,uWinGlow),dusk=smoothstep(.05,.72,uWinGlow)*(1.-night);
    if(id==79){
      vec2 q=(uv-.5)*vec2(2.*uFrostLens.x,-2.)*uFrostLens.y;
      vec3 ray=transpose(mat3(uV))*normalize(vec3(q,-1.));
      return vec4(borealis(ray,night,dusk,false),1.);
    }
    vec3 haze=mix(mix(vec3(.72,.831,.932),vec3(.918,.607,.484),dusk),vec3(.125,.232,.408),night);
    if(id>=88 && id<=90){
      vec2 q=vec2(atan(p.x,-p.z)*38.+p.y*.466,p.y*.58);
      float crag=frostNoise(q*.81)+.556*frostNoise(q*2.73)+.346*frostNoise(q*6.71);
      float light=.49+.47*dot(n,normalize(vec3(-.854,.537,-.31)));
      float slope=smoothstep(1.12,1.61,crag+abs(n.y)*.82+p.y*.032);
      vec3 c=mix(vec3(.201,.276,.38),vec3(.844,.909,.998),slope)*(.61+.67*light);
      if(uReal)c*=.74+.692*texture(uScans,vec3(q*.107,2.)).rgb;
      c*=mix(mix(vec3(1.),vec3(1.04,.761,.74),dusk),vec3(.196,.32,.477),night);
      return vec4(mix(c,haze,.12+.133*float(id-88)+.4*(1.-smoothstep(2.,9.,p.y))),1.);
    }
    if(id==76 || id==91 || id==92){
      vec2 q=p.xz;
      float ice=frostNoise(q*.81)+.41*frostNoise(q*3.3)+.187*frostNoise(q*13.);
      vec2 slant=vec2(ice-.8,frostNoise(q*vec2(1.37,8.8))-.5);
      vec3 r=reflect(-V,normalize(vec3(slant.x*.008,1.,slant.y*.016)));
      vec3 reflection=borealis(r,night,dusk,true);
      if(uPondResolution.x>0.){
        vec4 shore=texture(uPondMirror,gl_FragCoord.xy/uPondResolution+slant*vec2(.003,.009));
        reflection=reflection*(1.-shore.a)+shore.rgb;
      }
      vec3 deep=mix(vec3(.116,.36,.48),vec3(.022,.119,.196),night);
      float milk=smoothstep(.83,1.51,ice)+.11*frostNoise(q*62.);
      vec3 c=mix(deep,reflection,.298+.697*pow(1.-abs(V.y),2.2));
      c+=vec3(.41,.641,.744)*(.58-.32*night)*milk;
      if(id!=76)c+=vec3(.446,.746,.823)*(id==91?.284:.138)*(.52+ice*.63);
      return vec4(c,1.);
    }
    if(id==87){
      vec2 d=uv-.5;
      if(p.y<-.1)return vec4(.633,.912,.995,vPaint.x*.62*bandLight(d.x,.071)*bandLight(d.y,.496));
      float paw=bandLight(length(d-vec2(0.,.091)),.223);
      paw+=bandLight(length(vec2(abs(d.x)-.171,d.y+.129)),.105)+bandLight(length(d-vec2(0.,-.222)),.095);
      return vec4(.089,.193,.294,vPaint.x*paw*.46);
    }
    vec2 st=abs(n.y)>.67?p.xz:vec2(abs(n.x)>.68?p.z:p.x,p.y);
    vec3 base=vPaint,add=vec3(0.);
    float grain=frostNoise(st*19.),ao=vAO,shine=0.;
    vec3 left=vec3(-8.25,1.39,3.302),right=vec3(8.15,1.84,3.197);
    float glow=uBoreal.z*(.2+.8*uWinGlow);
    if(id==74||id==96){
      if(id==74){
        if(uReal){
          vec4 twig=texture(uScans,vec3(uv,15.),-1.24);
          if(twig.a<.183)discard;
          base*=.33+1.23*twig.rgb/max(twig.a,.45);
        }else if(length(uv-.5)>.424+.069*sin(uv.y*34.))discard;
      }
      float dust=frostNoise(p.xz*2.4+p.y*1.7)*.6+.33*grain+.45*n.y;
      base=mix(base*vec3(.39,.61,.74),vec3(.793,.883,.985),smoothstep(.521,1.13,dust));
      ao=.69+.31*smoothstep(.2,4.1,p.y);
      n=normalize(n+vec3(0.,.62,0.));
    }else if(id==78 || id==86){
      n.y=abs(n.y);
      vec2 q=p.xz;
      float drifts=frostNoise(q*vec2(.72,2.7))+.43*frostNoise(q*vec2(2.,13.));
      base=vec3(.871,.93,.99)*(.834+.127*drifts+.115*grain);
      ao*=.974-.726*pool(vec3((q-vec2(5.12,4.29))*vec2(.46,1.),0.),.86);
      ao*=1.-.812*pool(vec3(q-vec2(.065,4.174),0.),.89);
      ao*=1.-.764*pool(vec3(q-vec2(7.565,4.527),0.),.93);
      ao*=1.-.732*pool(vec3((q-vec2(-7.22,3.1))*vec2(.75,1.),0.),1.18);
      ao*=1.-.676*pool(vec3(q-vec2(-4.27,3.136),0.),.53);
      ao*=.64+.36*smoothstep(-.154,.045,p.y);
      add+=smoothstep(.921,1.,grain)*vec3(.25,.343,.49);
    }else if(id==65||id==72||id==80){
      if(uReal)base*=.42+1.34*texture(uScans,vec3(st*(id==65?vec2(.386,.852):vec2(.721,.394)),id==65?0.:id==72?10.:2.)).rgb;
      base*=.76+.411*grain;
      shine=.123;
    }else if(id==68){
      vec2 cloth=abs(fract(st*3.21)-.5);
      base=mix(base,vec3(.21,.111,.113),.5*bandLight(min(cloth.x,cloth.y),.147));
      base=mix(base,vec3(.968,.783,.481),.67*bandLight(min(abs(cloth.x-.261),abs(cloth.y-.261)),.027));
      base*=.813+.33*grain;
    }else if(id==83){
      vec2 d=uv-.5;float r=length(d);
      if(r>.5)discard;
      float a=atan(d.x,d.y);
      float face=smoothstep(.28,.38,r)*bandLight(fract(a*4.456)-.5,.158);
      float needle=bandLight(a+1.21-uBoreal.w*(1.45+.42*sin(uTime*4.)+.16*sin(uTime*13.)),.083);
      base=mix(vec3(.882,.817,.623),vec3(.075,.076,.091),max(face,needle));
      add=base*vec3(.973,.637,.302)*uBoreal.w;
    }else if(id==84)add=vec3(2.41,1.36,.592)*glow;
    else if(id==85)add=vec3(.054,1.27,.79)*uBoreal.w;
    else if(id==81||id==66||id==70||id==82){
      vec3 r=reflect(-V,n);
      float stripe=exp(-abs(r.y-.137)*8.);
      shine=id==82?.543:1.;
      add+=base*(.17+stripe*.673+max(0.,r.y)*.26)*shine;
      if(id==70)add+=vec3(.061,.453,.731)*(.44+.56*stripe);
    }
    float vis=visibility(p,n);
    vec3 ambient=mix(mix(vec3(.474,.55,.661),vec3(.491,.386,.481),dusk),vec3(.258,.383,.574),night);
    vec3 lit=ambient*(.814+.186*n.y)+uSunCol*.692*max(0.,dot(n,uSunDir))*vis;
    vec3 honey=vec3(2.21,.947,.277);
    lit+=glow*(localLamp(p,n,left,honey,2.513)+localLamp(p,n,right,honey,2.724));
    lit+=localLamp(p,n,vec3(.063,.946,4.688),vec3(.96,.464,.179),1.224)*uBoreal.w;
    add+=shine*vis*pow(max(0.,dot(n,normalize(V+uSunDir))),32.)*uSunCol;
    vec3 col=base*lit*ao+add;
    col=mix(col,haze,.458*smoothstep(11.,28.,length(p.xz)));
    return vec4(col/(1.+.731*max(col-.778,0.)),1.);
  }
`;

// The glowing caps share their light colour with the lamellae, ground and mist.
// Only the small additive sprites, dew and spring cap run on every idle frame.
const giantGroveGLSL=`
  uniform vec4 uMyco; // lanterns, dew, insects, wind
  uniform vec2 uGroveLens;
  uniform mat4 uV;
  uniform float uBurst;

  float tuft(vec2 uv){
    vec2 i=floor(uv),r=fract(uv);
    r=r*r*(3.-2.*r);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),r.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),r.x),r.y);
  }
  float velvet(vec2 q){
    return .571*tuft(q)+.286*tuft(q*2.18)+.143*tuft(q*5.24);
  }
  vec4 giantGrove(int id,vec3 n){
    vec3 p=vWPos,v=normalize(uCamera-p);
    vec2 uv=vLocalUv;
    float night=smoothstep(.67,.974,uWinGlow);
    float dusk=smoothstep(.04,.67,uWinGlow)*(1.-night);
    float light=uMyco.x*(.081+.919*uWinGlow);
    float rain=uRainOn;
    vec3 mist=mix(vec3(.549,.777,.755),vec3(.457,.396,.526),dusk);
    mist=mix(mist,vec3(.056,.153,.227),night);
    if(id==79){
      vec2 q=(uv-.5)*vec2(uGroveLens.x,-1.)*2.*uGroveLens.y;
      vec3 ray=transpose(mat3(uV))*normalize(vec3(q,-1.));
      vec3 zenith=mix(vec3(.154,.552,.752),vec3(.029,.036,.146),uWinGlow);
      vec3 sky=mix(mist,zenith,smoothstep(.028,.47,ray.y));
      float blueGap=exp(-3.9*ray.x*ray.x-17.*ray.y*ray.y);
      float cloud=velvet(ray.xz*5.7+ray.y*7.7);
      sky+=night*(.68+.51*cloud)*(vec3(.046,.19,.221)*blueGap+vec3(.056,.044,.074));
      sky+=night*.58*smoothstep(.984,1.,hash21(floor(ray.xy*231.)))*bandLight(length(fract(ray.xy*231.)-.5),.219);
      return vec4(sky,1.);
    }
    if(id==91||id==92||id==98||id==100){
      vec2 d=(uv-.5)*2.;
      float r=dot(d,d),f=dot(vPaint,vec3(2.23,1.71,3.81));
      vec3 hue=vTile.x<.5?vec3(.244,.934,1.):vTile.x<1.5?vec3(1.,.286,.459):vec3(1.,.537,.143);
      float pulse=.881+.087*sin(1.29*uTime+f)+.032*cos(uTime*2.4+f);
      if(id==100)return vec4(hue,(exp(-3.93*r)-.019)*.231*pulse*light);
      if(id==92)return vec4(hue,(exp(-5.3*r)*.469+exp(-24.*r)*.39)*light*pulse);
      float power=uMyco.z*(.256+.744*night)*(1.-.71*uSnowMix)*pow(.5+.5*sin(f+uTime*.896),2.);
      if(id==98)power=1.-smoothstep(1.,2.47,uBurst);
      float mote=exp(-r*6.)*.229+exp(-r*94.)*1.15;
      return vec4(hue+vec3(.32,.317,.276)*exp(-98.*r),power*mote);
    }
    vec3 base=vPaint,add=vec3(0.);
    vec2 q=p.xz;
    vec2 st=abs(n.y)>.68?q:vec2(abs(n.x)>.68?p.z:p.x,p.y);
    float farDist=length(q+vec2(0,1.6));
    float depth=max(0.,length(q-uCamera.xz)-length(uCamera.xz+vec2(0.,1.6)));
    float fog=smoothstep(6.41,23.8,farDist);
    float distant=smoothstep(2.31,12.34,depth);
    float ao=vAO,gloss=.09,snow=0.;
    float grain=tuft(st*29.);
    float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 honey=vec3(1.,.436,.104),rose=vec3(1.,.214,.361),mint=vec3(.117,.86,.927);
    float right=smoothstep(2.,5.8,p.x);
    vec3 glow=mix(honey,rose,right);
    bool giant=vTile.x==15. && vTile.y==15.;
    float low=1.-smoothstep(1.11,5.87,p.y);
    if(id==78){
      float sod=velvet(q*1.36);
      float grit=tuft(q*14.62);
      float path=abs(q.x-(1.32+2.55*sin(.468*q.y-.707)+.38*q.y))+.47*(sod-.5)+.23*(grit-.5);
      float loam=1.-smoothstep(.759,1.412+.196*sin(q.y*1.41),path);
      float dust=velvet(q*23.);
      base=mix(vec3(.079,.232,.167),vec3(.464,.621,.241),smoothstep(.284,.805,sod+grit*.13))*uGrassTint;
      base=mix(base,vec3(.631,.427,.267)*(.63+grit*.42+sod*.229),loam);
      if(uReal){
        vec3 turf=texture(uScans,vec3(q*.443,4.)).rgb;
        vec3 soil=texture(uScans,vec3(q*.328,2.)).rgb;
        base*=.397+1.397*mix(turf,soil,loam);
      }
      base*=.671+.68*dust;
      add+=light*loam*vec3(.186,.101,.057)*(.43+.693*grit);
      ao*=1.-.776*pool(vec3((q-vec2(-3.28,3.89))*vec2(.547,1.),0.),.867);
      ao*=1.-.742*pool(vec3(q-vec2(-.971,1.428),0.),.923);
      ao*=1.-.843*pool(vec3(q-vec2(2.244,1.33),0.),.85);
      ao*=1.-.855*pool(vec3((q-vec2(-7.39,-.697)),0.),1.98);
      ao*=1.-.855*pool(vec3((q-vec2(7.194,-.937)),0.),2.01);
      ao*=.762+.332*grit;
      snow=.92-.37*loam;
      gloss=.067+.195*loam;
    }else if(id==80){
      vec2 skin=q*1.246+p.y*.659;
      float stains=velvet(skin*1.61),grain2=velvet(skin*7.249);
      float fibres=tuft(vec2(uv.x*355.,uv.y*13.4));
      float edge=smoothstep(.892,1.,uv.y);
      base*=.622+.552*stains+.312*grain2;
      base=mix(base,vec3(.956,.577,.384),.47*edge*grain2);
      base*=.858+.182*fibres+.116*grain;
      base=mix(base,base*vec3(1.21,.726,.494),clamp((uLeafTint.r-1.)*1.57,0.,1.));
      add+=light*glow*edge*(.173+.199*fibres);
      base*=vec3(.94,.718,.883);
      add+=base*(.157+.318*stains)*uWinGlow;
      float spots=tuft(skin*33.);
      add+=vec3(1.,.787,.468)*light*smoothstep(.878,.972,spots)*.491;
      snow=.947;
      if(uSnowMix>.03)add*=1.-.57*uSnowMix*smoothstep(.57,.84,n.y);
      gloss=.563;
    }else if(id==82||id==85){
      float vR=uv.y;
      float ridge=uv.x*84.+.023*sin(vR*18.);
      float rib=.5+.5*cos(ridge*6.283185);
      float fine=.5+.5*cos(ridge*12.56637);
      float line=.123+.622*rib+.213*fine;
      float thin=smoothstep(.043,.153,fwidth(ridge));
      line=mix(line,.634,thin);
      float core=1.-smoothstep(.21,1.,vR);
      float stripe=tuft(vec2(uv.x*81.,vR*2.34));
      vec3 warm=mix(glow,vec3(1.,.847,.492),core*.791+.14);
      if(id==85)line=.719;
      base=mix(vec3(.501,.242,.161),vec3(1.,.791,.561),line);
      add=warm*(.101+.776*line+.337*core+.208*stripe)*light*(giant?.977:.538);
      add+=vec3(.259,.17,.092)*core*line*light;
      gloss=.224;
    }else if(id==81||id==83){
      vec2 s=vec2(uv.x*151.,p.y*2.346);
      float thread=tuft(s+.511*tuft(s*.13));
      float fibre=tuft(s*2.754);
      float crease=velvet(vec2(uv.x*18.,p.y*.735));
      base*=.458+.243*thread+.147*fibre+.374*crease;
      base=mix(base,vec3(.286,.273,.11),.747*(1.-smoothstep(-.13,.891,p.y+.31*grain)));
      if(id==83)base*=.94+.33*sin(uv.x*113.);
      float scatter=pow(clamp(uv.y,0.,1.),3.)*(.121+.246*thread+.129*crease);
      add+=glow*scatter*light*(giant?1.:.53);
      gloss=.159;
    }else if(id==84){
      base*=.81+.315*grain;
      add+=light*vec3(.648,.431,.254)*(.64+.42*grain);
      snow=.96;
    }else if(id==90||id==97){
      add=base*(id==90?.839:1.78)*light;
      add+=light*vec3(.269,.191,.123)*max(.0,n.y);
      gloss=.471;
    }else if(id==93)return vec4(.605,.968,1.,1.);
    else if(id==94){
      float r=length((q-vec2(-1.042,1.428))*vec2(1.,1.37));
      float t=clamp((fract(uTime*.43)-.51)/.47,0.,1.);
      float ring=bandLight(r-.851*t,.032)*(1.-t)*uMyco.y;
      base=vec3(.047,.211,.296)*(.47+.853*grain);
      add=mint*(.056+.731*ring+.126*grazing+.092*grain);
      gloss=.83;
    }else if(id==86||id==87){
      vec2 a=st*.712;
      if(uReal)base*=.333+1.316*texture(uScans,vec3(a,2.)).rgb;
      float moss=smoothstep(.423,.811,velvet(a*2.51)+grain*.128);
      base=mix(base,vec3(.214,.377,.178)*uGrassTint*(.534+grain*.867),moss*(id==87?.31:.815));
      ao*=.627+.382*smoothstep(-.04,.24,p.y);
      gloss=.332;
      snow=id==87?.51:.93;
    }else if(id==88||id==89||id==95){
      if(!gl_FrontFacing)n=-n;
      n=normalize(n+vec3(0.,.481,0.));
      base*=.698+.368*grain+.293*tuft(st*4.7);
      if(id!=95)base*=uLeafTint;
      else base*=.707+smoothstep(.81,1.06,uLeafTint.r)*.32;
      ao*=.644+.356*smoothstep(.02,.537,p.y);
      gloss=.392;
      snow=.684;
    }else if(id==65||id==72||id==96){
      if(uReal)base*=.383+1.238*texture(uScans,vec3(st*vec2(.446,.97),id==65?0.:10.)).rgb;
      base*=.834+.371*grain;
      gloss=.338;
      snow=.768;
    }
    base=mix(base,vec3(.879,.957,1.)*(.831+.171*grain),snow*uSnowMix*smoothstep(.339,.936,n.y+.132*grain));
    float vis=visibility(p,n);
    vec3 sky=mix(vec3(.438,.601,.687),vec3(.351,.291,.433),dusk);
    sky=mix(sky,vec3(.138,.233,.336),night);
    float sun=max(0.,dot(n,uSunDir))*vis;
    vec3 lit=sky*(.748+.252*n.y)+uSunCol*sun*(.811-.602*uWinGlow)*(1.-.729*rain);
    vec3 c1=vec3(-7.718,5.469,.52),c2=vec3(7.518,5.92,.35);
    vec3 lamps=localLamp(p,n,c1,honey*1.81,4.779)+localLamp(p,n,c2,rose*1.73,4.97);
    lamps+=localLamp(p,n,vec3(2.29,1.341,1.54),honey*1.86,1.62);
    lamps+=localLamp(p,n,vec3(-1.225,1.591,1.57),mint*1.07,1.878);
    lamps+=localLamp(p,n,vec3(-5.18,.85,3.74),mint*1.51,1.39);
    lamps+=localLamp(p,n,vec3(4.21,.89,3.26),honey*1.52,1.71);
    lamps+=localLamp(p,n,vec3(-2.847,1.754,-5.09),honey*1.934,2.311);
    lamps+=localLamp(p,n,vec3(4.63,3.14,-5.73),mint*1.79,3.16);
    lamps+=localLamp(p,n,vec3(-3.323,2.41,4.83),honey*1.121,2.037);
    lamps+=localLamp(p,n,vec3(-1.23,.88,7.362),honey*.977,1.286);
    lamps+=localLamp(p,n,vec3(-6.37,.84,5.88),honey*1.103,1.382);
    lamps+=localLamp(p,n,vec3(6.34,.92,6.12),mint*1.374,1.41);
    if(id>=80 && id<=85)lamps*=id==81?.537:.257;
    lit+=lamps*light;
    float glint=pow(max(0.,dot(n,normalize(v+uSunDir))),31.)*vis;
    add+=gloss*(1.+.81*rain)*(uSunCol*glint*(1.-night*.561)+light*lamps*grazing*.449);
    vec3 col=base*lit*ao*(1.-rain*.134)+add;
    col+=light*grazing*.084*vec3(.481,.775,.973);
    col=col/(1.+.87*max(col-.779,0.));
    float haze=clamp(.073*rain+fog*.701+.13*low*smoothstep(4.,17.,farDist)+.152*distant,0.,.891);
    float depthFade=max(distant*.77,smoothstep(9.,15.4,farDist));
    col*=mix(vec3(1.),vec3(.316,.475,.581),depthFade*(.43+.57*night));
    float veil=low*smoothstep(2.,12.,depth);
    float scatter=velvet(p.xy*.179+p.z*.121);
    mist+=night*(vec3(.053,.203,.162)*veil+vec3(.046,.051,.131)*(1.-low))*(.651+.636*scatter);
    mist+=night*vec3(.028,.068,.079)*exp(-.012*p.x*p.x);
    col+=light*vec3(.018,.076,.071)*veil;
    col+=light*vec3(.024,.014,.008)*smoothstep(3.,6.,p.z)*low;
    col=mix(col,mist,haze);
    return vec4(col,1.);
  }
`;

// Clockmaker's attic. Keep painted wood, enamel, brass and woven wool distinct
// under a common set of arched window lights and the two warm wall sconces.
const clockLoftGLSL=`
  uniform mat4 uV;
  uniform vec2 uLoftLens;
  float loftNoise(vec2 q){
    vec2 i=floor(q),s=fract(q);
    s=s*s*(3.-2.*s);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),s.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),s.x),s.y);
  }
  float archLight(vec2 q,float softness){
    float trim=max(length(vec2(q.x,max(q.y-6.58,0.)))-1.337,1.673-q.y);
    float frame=min(abs(q.x),abs(mod(q.y-6.58+.825,1.65)-.825));
    return (1.-smoothstep(-softness,softness,trim))*smoothstep(.026,.091+softness,frame);
  }
  float sunPatch(vec3 p){
    float b=p.z+8.05;
    float w=p.x+12.434;
    vec2 rear=vec2(p.x+10.292-b*.893,p.y+b*.637);
    vec2 side=vec2(p.z-1.03-w*.416,p.y+w*.543);
    return archLight(rear,.039+.014*abs(b))+
      archLight(vec2(abs(side.x)-2.296,side.y),.076+.012*abs(w));
  }
  vec3 wool(vec2 q){
    vec2 a=abs(q-vec2(1.534,4.1));
    float border=min(2.605-a.x,1.743-a.y);
    vec3 gold=vec3(.944,.629,.253),wine=vec3(.57,.135,.096),navy=vec3(.087,.212,.258);
    vec2 uv=vec2(a.x*.716,a.y);
    float d=dot(uv,vec2(1.));
    float leaf=length(uv)+.058*cos(12.*atan(uv.y,uv.x));
    float diamond=dot(abs(mod(a+.213,.426)-.213),vec2(1.));
    vec3 c=mix(wine,navy,.368*bandLight(diamond-.192,.049));
    if(d<1.032)c=mix(navy,wine,bandLight(leaf,.642));
    if(d<.941 && bandLight(leaf-.493,.052)>.5)c=gold;
    if(d<.324)c=d<.19?navy:gold;
    if(abs(d-1.032)<.039||abs(d-.944)<.014)c=gold;
    if(border<.429){
      c=border<.116?wine:navy;
      float u=a.x-1.744>a.y-2.605?a.y:a.x;
      float b=abs(fract(u*3.82)-.5)+abs(border-.259)*3.82;
      if(b<.361)c=b<.172?wine:gold;
      if(abs(border-.087)<.023||abs(border-.399)<.027)c=gold;
    }
    return c;
  }
  vec3 loftDrawing(vec2 q){
    float r=length(q);
    float a=atan(q.y,q.x);
    vec2 grid=abs(fract(q*12.)-.5);
    float mark=.131*bandLight(min(grid.x,grid.y),.058);
    mark+=bandLight(r-.346,.008)+bandLight(r-.256,.006)+bandLight(r-.087,.012);
    mark+=bandLight(r-.292-.018*sign(cos(23.*a)),.013);
    mark+=bandLight(sin(a*4.)*r,.014)*bandLight(r,.254);
    mark+=bandLight(max(abs(q.x)*.57,abs(q.y))-.421,.009);
    mark+=bandLight(abs(q.x)-.531,.115)*bandLight(fract(q.y*13.)-.5,.133)*bandLight(q.y,.29);
    return mix(vec3(.041,.218,.274),vec3(.861,.909,.812),clamp(mark,0.,1.));
  }
  // Soft occlusion on the iron plate behind each wheel, in bearing coordinates.
  float loftWheelShade(vec2 q,float radius){
    float d=length(q);
    return (1.-smoothstep(.21,.57,d))+.847*(1.-smoothstep(.119,.441,abs(d-radius+.171)));
  }
  vec4 clockLoft(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p);
    vec2 uv=vLocalUv;
    float night=smoothstep(.725,1.,uWinGlow),dusk=smoothstep(.05,.715,uWinGlow)*(1.-night);
    float power=.42+.58*uWinGlow;
    vec3 haze=mix(vec3(.806,.907,.966),vec3(1.,.669,.436),dusk);
    haze=mix(haze,vec3(.114,.178,.307),night);
    if(id==79){
      vec2 a=(uv-.5)*vec2(2.*uLoftLens.x,-2.)*uLoftLens.y;
      vec3 ray=transpose(mat3(uV))*normalize(vec3(a,-1.));
      float cloud=loftNoise(ray.xz*13.+ray.y*9.)+.44*loftNoise(ray.xz*28.-ray.y*21.);
      vec3 sky=mix(haze,mix(vec3(.228,.522,.824),vec3(.037,.041,.146),uWinGlow),smoothstep(.021,.31,ray.y));
      sky=mix(sky,haze,.73*smoothstep(.752,1.23,cloud));
      return vec4(sky,1.);
    }
    if(id==95||id==96){
      float d=length(uv-.5);
      if(id==96)return vec4(1.,.521,.207,power*.373*exp(-d*d*22.));
      return vec4(1.,.846,.633,.55*exp(-d*d*53.)*(.14+sunPatch(p))*(1.-night));
    }
    vec3 base=vPaint,add=vec3(0.);
    vec2 st=abs(n.y)>.59?p.xz:abs(n.x)>.691?p.zy:p.xy;
    float grain=loftNoise(st*31.6),speck=loftNoise(st*9.71);
    if(id>=90 && id<=94){
      float cloud=loftNoise(st*1.27)+.534*loftNoise(st*3.67)+.233*grain;
      vec3 c=base*(.668+.368*max(.0,dot(n,uSunDir))+.312*cloud);
      if(id==90||id==93)c*=.693+.474*cloud;
      if(id==94)c*=.817+.283*fract(p.y*6.1);
      if(id==91)c*=.641+.301*grain+.172*speck;
      c*=mix(vec3(1.),vec3(1.113,.786,.572),dusk);
      c*=mix(vec3(1.),vec3(.138,.23,.396),night);
      if(id==92)c+=vec3(1.13,.642,.286)*uWinGlow;
      float depth=smoothstep(2.,18.,max(abs(p.x)-12.4,abs(p.z-1.)-9.));
      return vec4(mix(c,haze,.051+.436*depth),1.);
    }
    float ao=vAO,metal=0.,polish=.069;
    float light=sunPatch(p);
    float window=(1.-night)*(.959-.634*uRainOn);
    vec3 warm=vec3(1.,.519,.193);
    vec3 left=vec3(-1.114,3.593,-6.91),right=vec3(11.673,3.021,-6.91);
    vec3 delta=normalize(vec3(-.71,.48,-.52));
    float diffuse=max(0.,dot(n,delta));
    float glancing=pow(1.-clamp(dot(n,V),0.,1.),3.);
    if(id==65||id==78){
      vec2 wood=st;
      if(id==78){
        float plank=floor((p.z+8.33)/.729);
        wood=vec2(p.x*.27+plank*.417,p.z*.81+plank*.357);
        float seam=abs(fract((p.z+8.33)/.729)-.5);
        ao*=1.-.394*smoothstep(.464,.5,seam);
        polish=.213;
      }else{
        bool vertical=abs(n.y)<.55 && abs(p.y-1.83)>.141 && p.y<8.62;
        wood=vertical?vec2(st.y*.32,st.x*.831):st*vec2(.323,.861);
        polish=.149;
      }
      if(uReal)base*=.386+1.321*texture(uScans,vec3(wood,0.)).rgb;
      float wave=wood.y*98.+loftNoise(wood*3.6)*12.;
      base*=.77+.25*grain+.084*sin(wave)*(1.-smoothstep(1.21,3.01,fwidth(wave)));
    }else if(id==80){
      if(uReal)base*=.541+.768*texture(uScans,vec3(st*.317,6.)).rgb;
      base*=.844+.17*speck+.143*grain;
      if(p.y<-.4){
        vec2 joint=vec2(st.x*.67,p.y*2.12);
        joint.x+=.5*mod(floor(joint.y),2.);
        base*=.71+.31*loftNoise(floor(joint))+.165*step(.953,max(fract(joint.x),fract(joint.y)));
      }
    }else if(id==81||id==98||id==82||id==84||id==89){
      metal=id==81||id==98?1.:id==82?.53:.231;
      polish=.26+.64*metal;
      float stain=loftNoise(st*3.143)*.52+.327*grain+.153*speck;
      if(id==81||id==98)base=mix(base,vec3(.149,.271,.219),smoothstep(.628,.889,stain)*.563);
      base*=.782+.303*grain;
      if(id==82 && p.z < -7.04 && p.z> -7.36){
        vec2 q=p.xy-vec2(.168,-.184);
        float shade=loftWheelShade(q-vec2(2.04,5.91),2.212)+loftWheelShade(q-vec2(5.753,5.91),1.501)
          +loftWheelShade(q-vec2(7.466,3.842),1.185)+loftWheelShade(q-vec2(8.98,6.06),1.501)
          +loftWheelShade(q-vec2(2.853,2.612),1.185);
        ao*=.926-.716*min(1.,shade);
        metal=.118;
        polish=.083;
      }
    }else if(id==83){
      base*=.926+.057*grain+.071*speck;
      polish=.264;
      add=base*vec3(.91,.679,.393)*(.246+.235*night);
    }else if(id==85||id==86){
      if(id==85)base=wool(p.xz);
      float weave=cos(169.*p.x)*sin(173.*p.z);
      base*=.814+.24*grain+.077*weave;
      polish=.014;
    }else if(id==87){
      base=abs(n.y)>.643?vec3(.973,.833,.574):loftDrawing((uv-.5)*vec2(1.592,.982));
    }else if(id==88)return vec4(vec3(1.469,.827,.342)*(.81+.41*power),1.);
    else if(id==97){
      base*=.836+.219*grain;
      polish=.248;
    }
    if(id==78||id==85||id==86){
      vec2 q=p.xz;
      ao*=1.-.768*pool(vec3((q-vec2(-3.21,3.124))*vec2(.484,1.),0.),.96);
      ao*=1.-.749*pool(vec3((q-vec2(7.11,3.014))*vec2(.548,1.),0.),1.178);
      ao*=1.-.864*pool(vec3((q-vec2(-9.45,1.49))*vec2(.731,1.),0.),1.131);
      ao*=1.-.717*pool(vec3(q-vec2(-6.94,2.61),0.),1.);
      ao*=.41+.59*smoothstep(.0,1.33,min(12.434-abs(q.x),9.08-abs(q.y-1.03)));
    }
    vec3 ambient=mix(vec3(.671,.622,.577),vec3(.552,.427,.427),dusk);
    ambient=mix(ambient,vec3(.246,.276,.369),night);
    float room=1.-.372*smoothstep(7.7,10.17,p.y);
    vec3 lit=ambient*room*(.81+.19*n.y);
    float west=pool((p-vec3(-12.,5.3,-.61))*vec3(.613,.83,.843),5.4);
    float east=pool((p-vec3(12.,4.98,1.47))*vec3(.782,1.,.529),4.6);
    float arch=pool(p-vec3(-10.21,5.31,-7.86),4.9);
    vec3 fill=mix(vec3(1.,.852,.638),vec3(.536,.677,1.),night);
    lit+=fill*(west+east+arch)*(.368+.42*diffuse)*(.986-.51*night);
    lit+=vec3(1.,.718,.371)*window*light*(.324+1.143*diffuse);
    lit+=vec3(.382,.229,.097)*window*(.571+.42*n.z);
    lit+=power*(localLamp(p,n,left,warm*3.13,3.24)+localLamp(p,n,right,warm*3.31,3.198));
    lit+=power*localLamp(p,n,vec3(7.3,3.56,4.6),warm*1.197,2.81);
    lit+=power*localLamp(p,n,vec3(-3.35,2.79,3.719),warm*.769,3.03);
    vec3 r=reflect(-V,n);
    float stripe=exp(-12.*abs(r.x+.619))+.544*exp(-17.*abs(r.y-.581))
      +.68*exp(-17.*abs(r.x-.233+.24*r.y));
    float shine=pow(max(0.,dot(n,normalize(V+delta))),47.);
    float glint=pow(max(0.,dot(n,normalize(V+normalize(left-p)))),41.);
    float edge=pow(max(0.,dot(n,normalize(V+normalize(right-p)))),33.);
    vec3 spec=fill*(window*shine+stripe*(.096+.367*metal));
    spec+=warm*(glint+edge)*power*.873;
    add+=spec*polish+glancing*vec3(.296,.261,.168)*polish;
    add+=metal*base*(.118+.353*max(0.,r.y)+.21*stripe+.073*grain);
    if(id==81||id==98){
      float band=.5+.5*sin(15.*r.x+9.*r.y+.6*speck);
      lit*=.38+.387*band+.18*max(n.y,0.);
      add=add*vec3(1.,.859,.62)+base*(.142*power+.323*stripe);
    }
    vec3 col=base*lit*ao+add;
    col+=window*vec3(.124,.071,.027)*(west+arch)*.55;
    return vec4(col/(1.+.87*max(col-.799,0.)),1.);
  }
`;

// The three lancets share an orthographic transmission map baked by the
// glasshall_tracery Blender module. Coordinates are in metres, including the sill.
const glassHallGLSL=`
  uniform mat4 uV;
  uniform vec4 uHall,uHallLight;
  uniform vec3 uHallView;
  uniform sampler2D uLancets;
  float hallNoise(vec2 q){
    vec2 i=floor(q),s=fract(q);
    s=s*s*(3.-2.*s);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),s.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),s.x),s.y);
  }
  vec4 hallPane(vec2 q,float blur){
    vec2 uv=vec2(.5+q.x/22.,1.-q.y/11.);
    if(min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y))<.002)return vec4(0.);
    return textureLod(uLancets,uv,blur);
  }
  vec3 throughGlass(vec3 p,vec2 slope){
    vec2 xy=p.xy+(p.z+8.56)*slope;
    vec4 glass=hallPane(xy,2.29+.098*max(0.,p.z+8.));
    return pow(glass.rgb,vec3(1.57))*glass.a;
  }
  float hallPool(vec3 p,float radius){
    float q=dot(p,p)/(radius*radius);
    return max(0.,1.-q)/(1.+q*4.);
  }
  float foot(vec2 q,vec2 r){
    return 1.-smoothstep(.58,1.56,length(q/r));
  }
  vec3 folio(vec3 p){
    vec2 q=vec2(abs(p.x-6.46)/1.09,(p.z-2.349)/1.406+.5);
    float border=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
    vec3 c=vec3(1.,.887,.683);
    if(border<.027)return c;
    if(border<.06)return vec3(.729,.39,.086);
    if(border<.089)return vec3(.387,.098,.104);
    if(border<.115)return c;
    if(p.x>6.46){
      float page=uHallLight.w;
      vec2 u=(q-.5)*vec2(5.8,7.4);
      vec4 printInk=hallPane(vec2(page<.5?-7.86:page<1.5?0.:7.86,5.57)+u,1.);
      return mix(c,printInk.rgb,.837*printInk.a);
    }
    if(q.y<.345 && q.x>.566){
      vec2 a=(q-vec2(.714,.221))*vec2(6.,8.);
      float d=abs(length(a)-.612);
      return d<.117||abs(a.x+a.y)<.157?vec3(.99,.723,.27):vec3(.69,.121,.059);
    }
    float v=fract(q.y*13.);
    float edge=hash21(vec2(floor(q.y*13.),uHallLight.w));
    float ink=hash21(floor(q*vec2(51.,13.)));
    if(v<.243+.396*ink && ink>.123 && q.x>.111+edge*.179)return vec3(.257,.108,.046);
    return c;
  }
  vec4 glassGallery(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p);
    vec2 uv=vLocalUv;
    float night=smoothstep(.731,.991,uWinGlow),dusk=smoothstep(.05,.694,uWinGlow)*(1.-night);
    float sun=1.-night;
    vec3 haze=mix(vec3(.877,.949,1.),vec3(1.,.697,.396),dusk);
    haze=mix(haze,vec3(.093,.137,.262),night);
    if(id==79){
      vec3 ray=transpose(mat3(uV))*normalize(vec3((uv-.5)*vec2(2.*uHallView.x,-2.)*uHallView.y,-1.));
      float cloud=hallNoise(ray.xz*14.+ray.y*9.)+.461*hallNoise(ray.xz*26.-ray.y*19.);
      vec3 sky=mix(haze,mix(vec3(.245,.566,.856),vec3(.034,.046,.132),uWinGlow),smoothstep(.011,.438,ray.y));
      return vec4(mix(sky,haze,.78*smoothstep(.732,1.238,cloud)),1.);
    }
    vec3 base=vPaint;
    float clock=uHallView.z;
    float az=sin((clock-12.)*.262);
    vec2 slope=vec2(-.312*az,.723-.201*az*az);
    vec3 hot=vec3(1.,.482,.147);
    float lamp=p.x<0.?uHallLight.x:uHallLight.y;
    float candles=sqrt(uHallLight.z*.2);
    if(id==96){
      float k=p.z<0.?lamp:.73+.134*sin(uTime*9.+p.x*7.);
      return vec4(1.,.553,.186,k*(.242+.187*night)*exp(-dot(uv-.5,uv-.5)*21.));
    }
    if(id==97)return vec4(1.68,1.121,.411,1.);
    if(id==95){
      vec3 glass=throughGlass(p,slope);
      return vec4(mix(glass,vec3(1.,.921,.639),.54),
        sun*exp(-dot(uv-.5,uv-.5)*51.)*min(.651,length(glass)));
    }
    vec2 st=abs(n.y)>.59?p.xz:abs(n.x)>.69?p.zy:p.xy;
    float grain=hallNoise(st*29.34),fleck=hallNoise(st*5.38);
    if(id==83){
      vec4 art=texture(uLancets,uv);
      if(art.a<.03)discard;
      float ripple=hallNoise(st*11.6+fleck*1.37);
      float glass=.658+.339*ripple+.186*grain+.213*fleck;
      vec3 pigment=art.rgb;
      float density=max(pigment.r,max(pigment.g,pigment.b))-min(pigment.r,min(pigment.g,pigment.b));
      float clear=(1.-smoothstep(.27,.64,density))*smoothstep(.61,.94,pigment.g);
      float facing=pow(1.-clamp(abs(dot(n,V)),0.,1.),3.);
      vec3 radiance=mix(vec3(1.234,1.157,1.1),vec3(1.27,.88,.691),dusk);
      radiance=mix(radiance,vec3(.622,.658,1.019),night);
      float glow=exp(-.073*dot(p.xy-vec2(-2.81*az,6.8),p.xy-vec2(-2.81*az,6.8)));
      vec3 c=pow(pigment,vec3(1.25))*radiance*glass*(.863+.283*glow);
      c+=vec3(.258,.346,.432)*facing+.154*glow*pigment*sun;
      return vec4(c,art.a*(.951-.643*clear+.057*facing));
    }
    if(id==88)return vec4(mix(vec3(.252,.194,.112),vec3(1.53,1.21,.803),lamp),1.);
    if(id==99)return vec4(mix(vec3(.135,.331,.52),vec3(1.,.972,.693),abs(dot(n,V))*.99)+.25*base,1.);
    if(vTile.y==12.||id==94){
      if(id==71||id==74){
        if(uReal){
          vec4 leaf=texture(uScans,vec3(uv,id==71?14.:15.));
          if(leaf.a<.319)discard;
          base=mix(base,leaf.rgb,.641);
        }
        base*=.783+.564*max(.0,n.y);
      }
      if(id==93)base*=.747+.297*fract(p.y*6.);
      vec3 c=base*(.664+.391*max(.0,dot(n,uSunDir))+.313*fleck+.12*grain);
      c*=mix(vec3(1.),vec3(1.156,.797,.561),dusk);
      c*=mix(vec3(1.),vec3(.113,.213,.393),night);
      if(id==92)c+=vec3(1.19,.586,.189)*uWinGlow;
      float depth=smoothstep(2.,17.,max(abs(p.x)-12.8,abs(p.z-1.2)-9.6));
      return vec4(mix(c,haze,.057+.536*depth),1.);
    }
    float ao=vAO,metal=0.,polish=.087;
    if(id==65||id==101){
      vec2 wood=abs(n.y)>.68||p.y<.32?st*vec2(.336,.945):st.yx*vec2(.398,.781);
      if(uReal)base*=.551+texture(uScans,vec3(wood,0.)).rgb;
      base*=.894+.179*grain;
      polish=.261;
    }else if(id==78||id==80||id==84||id==89){
      float wave=hallNoise(st*.742+fleck*.083);
      if(uReal)base*=.684+.575*texture(uScans,vec3(st*.232,6.)).rgb;
      if(id==78){
        float marble=abs(sin(st.x*3.14+st.y*2.28+wave*9.31+fleck*.519));
        base*=.88+.208*wave-.147*(1.-smoothstep(.04,.143,marble));
        polish=.533;
        vec2 grout=abs(fract((p.xz-vec2(0.,1.2))/1.6)-.5);
        ao*=1.-.329*smoothstep(.482,.499,max(grout.x,grout.y));
      }else if(id==80){
        vec2 cut=st*vec2(.618,1.419);
        cut.x+=.5*mod(floor(cut.y),2.);
        vec2 q=abs(fract(cut)-.5);
        base*=.883+.132*wave+.067*hallNoise(floor(cut))-.118*smoothstep(.481,.5,max(q.x,q.y));
      }else polish=.256;
      base*=.94+.119*grain;
    }else if(id==81||id==82||id==86){
      metal=id==82?.37:1.;
      polish=.33+.593*metal;
      base*=.716+.184*fleck+.241*grain;
    }else if(id==85){
      base*=.714+.39*grain;
      polish=.143;
    }else if(id==87 && abs(n.y)>.423)base=folio(vFabricPos);
    vec2 q=p.xz;
    if(p.y<.054){
      ao*=1.-.834*foot(q-vec2(-4.81,3.353),vec2(2.288,.914));
      ao*=1.-.788*foot(q-vec2(6.46,2.349),vec2(1.438,1.084));
      ao*=1.-.831*foot(q-vec2(-6.352,-3.516),vec2(1.724,1.306));
      ao*=1.-.792*foot(q-vec2(-9.672,-1.923),vec2(1.166,.993));
      ao*=1.-.72*foot(q-vec2(9.488,.488),vec2(.571,.58));
      ao*=.354+.646*smoothstep(.0,1.542,min(12.8-abs(q.x),9.6-abs(q.y-1.2)));
    }
    vec3 glass=throughGlass(p,slope);
    vec3 src=normalize(vec3(slope,-1.));
    float incidence=max(0.,dot(src,n));
    float height=1.-.433*smoothstep(6.631,11.21,p.y);
    vec3 fill=mix(vec3(.518,.508,.513),vec3(.642,.464,.456),dusk);
    fill=mix(fill,vec3(.208,.251,.397),night);
    float side=hallPool(vec3((abs(p.x)-12.)*.764,p.y-4.,(p.z-1.2)*.762),5.6);
    float rear=hallPool(vec3(p.x*.256,p.y-5.27,p.z+8.4),5.7);
    vec3 lit=fill*(.82+.18*n.y)*height;
    lit+=haze*(.392*side+.336*rear)*(.665+.31*sun);
    vec3 west=p-vec3(-4.115,4.154,-6.99),east=p-vec3(4.115,4.154,-6.99);
    float lampWarm=hallPool(west,4.916)*uHallLight.x+hallPool(east,4.916)*uHallLight.y;
    lampWarm+=hallPool(p-vec3(9.488,2.464,.618),4.16)*candles;
    lit+=hot*lampWarm*(.546+1.332*night);
    lit+=vec3(1.,.648,.361)*(.321+.383*night)*(
        uHallLight.x*hallPool(p-vec3(-7.18,3.491,-.318),5.287)
       +candles*hallPool(p-vec3(7.32,3.154,2.803),3.641));
    // Cool skylight softens the shaded edges of the rib vault.
    lit+=vec3(.117,.149,.251)*(.32+.56*night)*smoothstep(4.1,9.1,p.y);
    if(p.y<.042){
      vec2 projected=p.xz+vec2(slope.x,-1.)*(1.2/slope.y);
      float occluder=foot(projected-vec2(-4.81,3.353),vec2(2.29,.77))+
        foot(projected-vec2(6.46,2.349),vec2(1.481,.96))+
        foot(projected-vec2(-6.352,-3.79),vec2(1.61,.98));
      glass*=1.-.843*min(1.,occluder);
      ao*=1.-.24*min(1.,occluder)*sun;
    }
    lit+=glass*mix(vec3(1.349,1.218,1.143),vec3(.178,.237,.443),night)*(.156+1.07*incidence);
    lit+=vec3(.162,.113,.061)*sun;
    // Grazing sun on the right aisle through the clear side casements.
    float reach=12.8-p.x;
    vec2 local=vec2(abs((p.z-1.2)-reach*.37)-2.384,p.y+reach*.717);
    float aperture=min(1.78-length(vec2(local.x,max(0.,local.y-5.93)/1.22)),local.y-.938);
    float bar=min(abs(mod(local.x+.446,.892)-.446),abs(mod(local.y-.938+.831,1.664)-.831));
    float clearSun=smoothstep(-.15,.14,aperture)*smoothstep(.012,.172,bar);
    lit+=vec3(.701,.491,.262)*sun*clearSun*max(0.,dot(n,normalize(vec3(1.,.717,-.37))));
    if(id==81||id==86)lit*=.651;
    vec3 reflection=reflect(-V,n);
    float stripe=exp(-11.*abs(reflection.x+.49))+.671*exp(-13.*abs(reflection.y-.573));
    float glint=pow(max(0.,dot(n,normalize(V+src))),31.);
    float shine=pow(max(.0,dot(n,normalize(V-normalize(west)))),26.);
    vec3 spec=(.069+.516*metal)*stripe*haze+sun*glass*glint*.672+hot*(shine*lampWarm);
    if(reflection.z<-.11 && (id==78 || id==86)){
      vec2 mirror=p.xy+reflection.xy*((p.z+8.56)/-reflection.z);
      vec4 tint=hallPane(mirror,5.331+.826*fleck);
      spec+=tint.rgb*tint.a*(.227+.091*metal)*(.671+.5*sun);
    }
    vec3 c=base*lit*ao+polish*spec;
    c+=metal*base*(.116+.336*stripe+.296*max(.0,reflection.y));
    c+=vec3(.187,.11,.053)*lampWarm*(.327+.713*night);
    c+=rear*haze*.055+side*haze*.037;
    // Integrate a little forward-scattered colour into the static layer.
    // Broad mip levels avoid a stack of sharply focused flower patterns.
    if(p.z<3. && sun>.01){
      vec2 a=p.xy+(p.z+8.56)*slope,b=V.xy+V.z*slope;
      vec3 air=vec3(0.);
      for(int i=0;i<4;i++){
        float t=.642+float(i)*1.046;
        vec4 beam=hallPane(a+b*t,5.435+t*.289);
        air+=beam.rgb*beam.a;
      }
      c+=air*(.037*sun*(1.-smoothstep(-4.4,3.,p.z)));
    }
    return vec4(c/(1.+.896*max(c-.774,0.)),1.);
  }
`;

const kiteRoofGLSL=`
  uniform mat4 uV;
  uniform vec2 uRoofLens;
  float roofNoise(vec2 q){
    vec2 i=floor(q),s=fract(q);
    s=s*s*(3.-2.*s);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),s.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),s.x),s.y);
  }
  float cloudBank(vec2 v){
    mat2 r=mat2(1.79,1.15,-1.15,1.79);
    float k=roofNoise(v);
    v=r*v; k+=.49*roofNoise(v);
    v=r*v; k+=.231*roofNoise(v);
    v=r*v; k+=.128*roofNoise(v);
    return k+.062*roofNoise(r*v);
  }
  vec3 roofSky(vec2 uv,vec3 haze,float night,float dusk){
    vec3 ray=transpose(mat3(uV))*normalize(vec3((uv-.5)*vec2(2.*uRoofLens.x,-2.)*uRoofLens.y,-1.));
    float h=max(.0,ray.y);
    vec2 q=ray.xz/(.22+h)*2.66;
    q.x+=uTime*.009;
    float cloud=cloudBank(q);
    float curl=cloudBank(q+vec2(.052,.104));
    vec3 top=mix(vec3(.077,.479,.842),vec3(.376,.305,.568),dusk);
    vec3 sky=mix(haze,mix(top,vec3(.018,.047,.151),night),smoothstep(-.08,.238,h));
    float sun=max(0.,dot(ray,normalize(vec3(.471,.166-dusk*.098,-1.))));
    sky+=vec3(1.,.71,.35)*(1.-night)*(.221*pow(sun,19.)+.652*pow(sun,266.)+smoothstep(.9994,.99981,sun));
    vec2 stars=ray.xz*216.+ray.y*69.;
    sky+=night*step(.983,hash21(floor(stars)))*(1.-smoothstep(.0,.168,length(fract(stars)-.5)));
    float light=clamp(.47+1.67*(cloud-curl)+.41*(cloud-1.),.0,1.);
    vec3 billow=mix(mix(vec3(.561,.733,.882),vec3(.74,.412,.45),dusk),
                    mix(vec3(1.17,1.14,1.063),vec3(1.23,.798,.402),dusk),light);
    billow=mix(billow,vec3(.097,.148,.258)*(.48+.89*light),night);
    sky=mix(sky,billow,smoothstep(.948,1.126,cloud)*smoothstep(-.044,.056,ray.y));
    return mix(sky,vec3(.472,.551,.628),.54*uRainOn);
  }
  float roofShade(vec2 d,vec2 size,float edge){
    vec2 q=abs(d)-size;
    return 1.-smoothstep(-edge,edge,max(q.x,q.y));
  }
  vec4 kiteRoof(int id,vec3 n){
    vec3 p=vWPos,V=normalize(uCamera-p);
    vec2 uv=vLocalUv;
    float night=smoothstep(.68,.977,uWinGlow),dusk=smoothstep(.068,.653,uWinGlow)*(1.-night);
    vec3 haze=mix(vec3(.785,.919,.973),vec3(1.,.64,.31),dusk);
    haze=mix(haze,vec3(.099,.153,.279),night);
    // A transparent background leaves the real sky to the post pass.
    if(id==79)return uReal?vec4(0.):vec4(roofSky(uv,haze,night,dusk),1.);
    if(id==101)return vec4(1.,.536,.167,(.093+.508*uWinGlow)*exp(-dot(uv-.5,uv-.5)*24.));
    if(id==86)return vec4(1.56,1.068,.516,1.);
    vec3 base=vPaint;
    if(id==96){
      float rise=roofNoise(p.xz*.213);
      return vec4(mix(base*mix(vec3(.92,.941,.893),vec3(.115,.137,.31),night),
                      haze,.268+.311*rise+.06*p.y),1.);
    }
    if(dot(n,V)<0.)n=-n;
    vec2 st=abs(n.y)>.53?p.xz:abs(n.x)>.69?p.zy:p.xy;
    float grain=roofNoise(st*29.34),fleck=roofNoise(st*5.38);
    float ao=vAO,gloss=.061,emit=0.;
    bool outside=vTile.y==12.;
    if(id==71||id==74){
      vec4 leaves=texture(uScans,vec3(uv,id==71?14.:15.));
      if(leaves.a<.411)discard;
      base*=.592+leaves.rgb*.955;
      ao*=.798+.372*fleck;
    }else if(id==65||id==72||id==100){
      vec2 board=abs(n.y)>.69 || abs(n.z)>.68?st:st.yx;
      if(uReal)base*=.541+.894*texture(uScans,vec3(board*vec2(.227,.673),id==72?10.:0.)).rgb;
      base*=.954+.079*sin(board.y*114.+roofNoise(board*4.2)*7.2);
      gloss=.217;
    }else if(id==78||id==80||id==94||id==99){
      if(uReal)base*=.738+.484*texture(uScans,vec3(st*.252,id==78?2.:6.)).rgb;
      base*=.891+.107*fleck+.101*grain;
      if(id==78){
        vec2 edge=abs(fract(st/1.528)-.5);
        float line=max(edge.x,edge.y);
        base*=1.+.131*smoothstep(.46,.49,line)-.457*smoothstep(.487,.5,line);
        gloss=.216+.436*uRainOn;
      }
      if(id==94)ao*=.649+.351*smoothstep(-3.06,2.18,p.y);
    }else if(id==93){
      float a=abs(n.x)>.13?p.z:p.x;
      float b=fract(3.02*p.y+.014*grain);
      float roll=sin(a*22.+fleck*.161);
      base*=.864+.148*roll+.14*b-.238*smoothstep(.843,.995,b)+.094*grain;
    }else if(id==95){
      emit=step(.21,hash21(floor(p.xz*.942)+floor(p.y*1.31)))*uWinGlow;
    }else if(id==81||id==82||id==83){
      gloss=id==81?.972:.618;
      base*=.796+.132*grain+.232*fleck;
    }else if(id==85){
      vec2 v=(p.xz+vec2(7.338,.591))/vec2(2.938,1.876);
      float e=max(abs(v.x),abs(v.y));
      vec2 motif=abs(fract(v*vec2(3.,2.)+.5)-.5);
      float f=motif.x+motif.y;
      if(e>.81 || f<.356)base=vec3(.084,.249,.286);
      if(abs(e-.892)<.029 || abs(e-.781)<.017 || abs(f-.28)<.039 || f<.112)base=vec3(1.,.779,.441);
      base*=.73+.449*grain;
    }else if(id==84||id==87||id==88||id==89||id==90){
      base*=.91+.183*grain;
      if(id==88)base*=.891+.091*cos(p.x*24.+p.y*.47);
      if(id==87)base*=.887;
    }
    vec2 q=p.xz;
    if(id==99 && p.z>6.84 && p.y<.83){
      ao*=1.-.438*roofShade(q-vec2(4.677,7.648),vec2(.796,.479),.16);
      ao*=1.-.441*roofShade(q-vec2(-5.179,7.603),vec2(.416,.189),.16);
      ao*=1.-.464*smoothstep(5.8,6.431,abs(p.x));
    }
    if(p.y<.064 && !outside){
      ao*=1.-.554*roofShade(q-vec2(-1.032,-.65),vec2(1.421,.751),.573);
      ao*=1.-.589*roofShade(q-vec2(6.378,.61),vec2(2.319,.711),.431);
      ao*=.61+.39*smoothstep(.01,1.193,min(p.z+6.716,11.61-abs(p.x)));
      ao*=1.-.503*roofShade(q-vec2(-5.296,-1.62),vec2(.963,.624),.259);
    }
    if(uSnowMix>.001 && n.y>.31 && id!=87 && id!=89 && id!=91){
      float cover=uSnowMix*smoothstep(.31,.84,n.y+.17*fleck);
      if(!outside && p.y<3.7)cover*=1.-roofShade(q-vec2(-7.338,-.51),vec2(3.36,2.49),.478);
      base=mix(base,vec3(.859,.915,.986),cover);
    }
    float dl=max(.0,dot(n,uSunDir));
    float vis=outside?1.:visibility(p,n);
    if(!outside && p.y<3.92){
      vec2 shadow=q+uSunDir.xz/max(.372,uSunDir.y)*(4.514-p.y);
      vis*=1.-.882*roofShade(shadow-vec2(-7.338,-.512),vec2(3.37,2.49),.201);
    }
    if(id==87||id==88||id==89||id==90||id==91||id==97||id==98){
      dl=.69+.29*abs(dot(n,uSunDir));
      vis=max(.664,vis);
    }
    vec3 sun=mix(vec3(1.08,.931,.739),vec3(1.51,.671,.253),dusk)*(1.-night)*(1.-.66*uRainOn);
    vec3 ambient=mix(vec3(.482,.563,.663),vec3(.257,.322,.501),night)*(.89+.14*n.y);
    vec3 lit=base*(ambient+sun*vis*dl*.731)*ao;
    float shine=pow(max(.0,dot(n,normalize(V+uSunDir))),32.)*gloss;
    lit+=sun*vis*shine*.59;
    if(id==89||id==90)lit+=night*base*.271;
    lit+=gloss*base*(.14+.16*n.y)*(.31+.69*pow(1.-max(.0,dot(n,V)),3.));
    if(outside){
      lit=mix(lit,haze,smoothstep(9.,46.,length(q))*.736);
      lit+=emit*vec3(1.27,.661,.226);
      vec3 bell=p-vec3(7.62,5.9,-23.09);
      lit+=night*vec3(1.2,.512,.111)*2.39/(1.+dot(bell,bell));
    }else{
      vec3 lamp=p-vec3(.216,1.721,-.201),row=p-vec3(clamp(p.x,-10.,-4.7),3.384,1.396);
      vec3 bounce=p-vec3(6.83,3.71,6.);
      float warm=1.66/(.73+dot(lamp,lamp)) + 3.79/(1.094+dot(row,row))+13.81/(4.1+dot(bounce,bounce));
      lit+=vec3(1.,.493,.174)*warm*(.097+uWinGlow)*(base+.137)*ao;
    }
    return vec4(lit,1.);
  }
`;

// Both cities use world-space surfaces. No camera-facing scenery.
const waterfrontGLSL=`
  uniform mat4 uV;
  uniform vec2 uDistrictLens;
  float streetNoise(vec2 st){
    vec2 i=floor(st),f=fract(st);
    f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
               mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
  }
  vec3 cityRay(vec2 uv){
    return normalize(vec3((uv-.5)*vec2(2.,-2.)*uDistrictLens,-1.)*mat3(uV));
  }
  vec3 skyline(vec3 ray,bool port){
    float h=smoothstep(-.053,port?.345:.224,ray.y+(port?0.:.047));
    float twilight=smoothstep(.24,.65,uWinGlow)*(1.-smoothstep(.68,.984,uWinGlow));
    float blue=smoothstep(.72,.998,uWinGlow);
    vec3 day=mix(vec3(.95,.933,.84),vec3(.143,.522,.901),h);
    vec3 midnight=mix(vec3(.193,.268,.393),vec3(.024,.054,.136),h);
    float dawn=pow(max(.0,dot(ray,normalize(vec3(-.49,.037,-1.)))),9.);
    vec3 dusk=mix(vec3(1.,.633,.392),vec3(.206,.268,.483),h);
    vec3 sky=mix(mix(day,dusk,twilight),midnight,blue);
    if(port)sky+=vec3(.562,.224,.13)*blue*dawn*(1.-h);
    // Continuous azimuth even when looking directly along the river.
    vec2 q=vec2(ray.x+ray.z*.691,ray.z-ray.x*.539)*2.64;
    q+=ray.y*vec2(3.7,17.6);
    float cirrus=streetNoise(q)*.61+streetNoise(q*2.73)*.257+streetNoise(q*6.72)*.133;
    sky=mix(sky,mix(vec3(1.11,1.07,.961),vec3(.37,.431,.58),blue),smoothstep(.489,.768,cirrus)*(.67-.512*blue));
    vec2 star=ray.xz*294.+ray.y*78.;
    sky+=blue*step(.987,hash21(floor(star)))*(1.-smoothstep(.0,.192,length(fract(star)-.5)));
    return mix(sky,vec3(.556,.623,.69)*(1.-.714*blue),uRainOn*.57);
  }
  vec3 district(int id,vec3 p,vec3 n,bool port,float mist){
    vec3 c=vPaint;
    float d=length(p-uCamera),night=uWinGlow;
    vec2 st=abs(n.y)>.61?p.xz:abs(n.x)>.68?p.zy:p.xy;
    float side=max(.0,dot(n,uSunDir));
    float ao=1.;
    vec3 add=vec3(0.);
    if(id==115){
      vec4 leaf=texture(uScans,vec3(vLocalUv,14.));
      if(leaf.a<.44)discard;
      c*=.51+leaf.rgb;
      side=.332+.632*abs(dot(n,uSunDir));
    }else if(id==102||id==106||id==111){
      if(uReal)c*=.666+.636*texture(uScans,vec3(st*.223,id==102?6.:2.)).rgb;
      if(id==102||id==106){
        vec2 b=st*vec2(1.94,4.);
        b.x+=.5*mod(floor(b.y),2.);
        vec2 edge=abs(fract(b)-.5);
        float g=smoothstep(.432,.492,max(edge.x,edge.y));
        c*=.892+.181*hash21(floor(b))+.128*g;
      }
      if(id==102)ao*=.74+.26*smoothstep(.01,.521,fract((p.y+.023)*.292));
      if(id==106 && port)ao*=.473+.534*smoothstep(-.39,.642,p.y);
    }else if(id==113){
      float t=abs(n.z)>abs(n.x)?p.x:p.z;
      c*=.853+.146*cos(t*26.6)+.145*fract(6.25*p.y);
    }else if(id==105){
      float seed=hash21(floor(p.xz*.581)+floor(p.y*.321));
      c+=vec3(.032,.075,.093)*(.561+.31*seed);
      if(seed>.314){
        float panes=step(.083,fract(p.x*2.51+p.z*.417))*step(.096,fract(p.y*1.67));
        add=vec3(1.,.591,.253)*night*(.241+.754*seed)*(.296+.704*panes);
      }
    }else if(id==108){
      add=vec3(1.31,.786,.337)*(.16+.976*night)*vPaint;
    }else if(id==109 && abs(n.y)<.55){
      float glazing=step(.5,hash21(floor(p.zx*.036)));
      vec2 cell=st/vec2(1.043+.231*glazing,1.599+.27*glazing);
      float rnd=hash21(floor(cell)+floor(p.zx*.13));
      vec2 q=abs(fract(cell)-.5);
      float win=(1.-smoothstep(.322,.394,q.x))*(1.-smoothstep(.237,.359,q.y));
      float zone=hash21(vec2(floor(p.x+p.z-st.x),floor(cell.y*.28)));
      c*=.628+.389*step(.41,q.x)+.341*step(.409,q.y);
      c+=vec3(.046,.103,.165)*win*(.35+.58*rnd);
      vec3 indoor=mix(vec3(1.,.673,.339),vec3(.481,.774,1.),step(.58,zone));
      add+=indoor*win*step(.598+.258*zone,rnd)*(.167+1.18*night)*(.522+1.039*zone);
      c+=vec3(.118,.143,.162)*smoothstep(.0,31.,p.y)*(.66+zone*.61);
    }else if(id==110){
      add=c*(.09+night*1.362);
    }
    float depth=port?smoothstep(67.,334.,d):smoothstep(36.,132.,d);
    if(id==112){
      c*=.771+.184*streetNoise(p.xz*.253)+.082*streetNoise(p.xz*1.08);
      ao*=.68+.387*smoothstep(.0,port?31.:10.,p.y);
      depth=clamp(depth*.551,.33,.753);
    }
    vec3 sun=mix(vec3(1.174,.941,.69),vec3(.209,.255,.498),night);
    vec3 env=mix(vec3(.507,.633,.779),vec3(.138,.19,.296),night);
    vec3 lit=c*ao*(env*(.931+.16*n.y)+sun*(.23+.579*side))+add;
    vec3 haze=mix(vec3(.752,.851,.934),vec3(.203,.316,.473),night);
    if(port){
      float fog=mist*(.065+.244*depth)*(1.-smoothstep(1.,17.,p.y));
      if(id!=112 && id!=108 && id!=110){
        float edge=min(abs(p.z+142.),abs(p.z-34.));
        vec2 lamp=vec2(mod(p.x+2.,12.)-6.,p.y-3.74);
        lit+=night*vec3(1.,.522,.174)*.473/(.916+dot(lamp,lamp)*.24)*(1.-smoothstep(2.,12.,edge));
      }
      depth=clamp(.79*depth+fog,0.,1.);
    }
    if(!port && id!=112 && id!=108){
      float pool=1./(1.+.081*pow(abs(mod(p.x+3.125,6.25)-3.125),2.)+.178*p.y*p.y);
      lit+=night*vec3(.396,.184,.057)*pool;
      if(id==113||id==102)lit*=.894;
    }
    return mix(lit,haze,depth);
  }
`;
