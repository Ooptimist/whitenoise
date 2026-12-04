'use strict';

function airshipFacet(g, points, color) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

const airshipTerrainPeriod=640;
const airshipFarRidge = [[0,85],[16,76],[29,77],[43,62],[55,58],[68,68],[80,66],[94,77],[109,70],[122,72],
  [144,52],[157,57],[166,62],[177,59],[194,74],[205,73],[225,56],[237,58],[248,68],[265,65],[282,76],[297,65],
  [312,67],[329,58],[343,64],[356,72],[380,65],[401,68],[422,55],[433,53],[455,69],[471,66],[495,75],
  [512,66],[529,70],[546,62],[566,69],[586,62],[604,74],[622,83],[640,85]];
const airshipNearRidge = [[0,94],[25,85],[39,77],[56,83],[78,69],[92,65],[107,76],[114,74],[130,84],
  [148,80],[160,68],[169,64],[183,49],[190,52],[199,63],[208,61],[223,76],[235,80],[250,70],[260,56],[266,58],
  [279,73],[288,69],[302,77],[323,72],[345,80],[365,74],[380,83],[399,73],[413,77],[433,67],[457,78],
  [474,70],[488,55],[503,60],[518,75],[535,81],[555,73],[574,76],[591,69],[606,78],[624,90],[640,94]];

function makeAirshipRidge(path,speed,facets) {
  const heights=new Uint8Array(airshipTerrainPeriod);
  for (let i=1;i<path.length;i++) {
    const [x0,y0]=path[i-1], [x1,y1]=path[i];
    for (let x=x0;x<x1;x++) heights[x]=Math.round(lerp(y0,y1,(x-x0)/(x1-x0)));
  }
  return {...makeCanvas(airshipTerrainPeriod,150),speed,facets,heights};
}

const airshipRanges=[
  makeAirshipRidge(airshipFarRidge,.24,[
    ['airRidgeFar',[...airshipFarRidge,[640,150],[0,150]]],
    ['airSnowShade',[[120,74],[144,52],[157,57],[164,65],[153,62],[149,67],[144,60],[136,67],[129,68]]],
    ['airSnowShade',[[198,77],[225,56],[237,58],[245,65],[235,62],[230,66],[225,61],[218,67],[211,69]]],
    ['airSnowShade',[[406,68],[422,55],[433,53],[450,66],[439,63],[433,59],[426,64],[420,63]]],
  ]),
  makeAirshipRidge(airshipNearRidge,.55,[
    ['airRidge',[...airshipNearRidge,[640,150],[0,150]]],
    ['airRidgeShade',[[91,67],[107,76],[113,74],[130,84],[122,100],[104,97],[100,84]]],
    ['airRidgeShade',[[183,49],[190,52],[199,63],[208,61],[235,80],[245,103],[207,101],[194,76]]],
    ['airSnow',[[169,64],[183,49],[190,52],[199,63],[189,62],[187,70],[180,63],[175,66],[173,73],[165,72],[157,77]]],
    ['airSnowShade',[[183,49],[190,52],[199,63],[189,62],[187,70],[185,61]]],
    ['airSnowShade',[[180,68],[176,80],[170,85],[171,78]]],
    ['airSnow',[[250,70],[260,56],[266,58],[279,73],[272,72],[265,68],[261,63],[258,70]]],
    ['airSnowShade',[[260,56],[266,58],[279,73],[272,72],[266,67]]],
    ['airRidgeShade',[[263,69],[279,73],[288,69],[302,77],[311,99],[280,96]]],
    ['airRidgeFar',[[201,66],[211,75],[219,79],[213,79],[205,72]]],
    ['airRidgeShade',[[486,57],[503,60],[518,75],[535,81],[544,104],[515,98],[497,78]]],
    ['airSnow',[[470,73],[488,55],[503,60],[513,70],[502,68],[494,64],[490,72],[483,64],[478,73]]],
    ['airSnowShade',[[488,55],[503,60],[513,70],[502,68],[495,62],[494,70]]],
  ]),
];

function airshipOffset(distance,speed,period) {
  return Math.floor(distance*speed)%period;
}

function airshipHorizonAt(x,distance) {
  const [far,near]=airshipRanges;
  return Math.min(far.heights[(x+airshipOffset(distance,far.speed,airshipTerrainPeriod))%airshipTerrainPeriod],
    near.heights[(x+airshipOffset(distance,near.speed,airshipTerrainPeriod))%airshipTerrainPeriod],94);
}

const airshipCloudPeriod=528;
const airshipCloudBottom=151;
const airshipCloudColor=['airCloudShade','airCloudMid','airCloudLight','airCloudTop'].map(key=>PAL_KEYS.indexOf(key)*3);

function airshipCloudTile(top,speed,sample,width=airshipCloudPeriod,bottom=airshipCloudBottom) {
  const height=bottom-top;
  const {c,g}=makeCanvas(width,height);
  const image=g.createImageData(width,height), tones=new Uint8Array(width*height);
  for (let y=top,i=0;y<bottom;y++) for (let x=0;x<width;x++,i++) {
    const [opacity,tone]=sample(x,y);
    image.data[i*4+3]=Math.round(clamp(opacity,0,1)*255);
    tones[i]=Math.round(clamp(tone,0,1)*31);
  }
  return {c,g,image,tones,top,speed};
}

function makeAirshipCloudPuffs(top,speed,puffs,contrast,
    {width=airshipCloudPeriod,bottom=airshipCloudBottom,softness=.24}={}) {
  return airshipCloudTile(top,speed,(x,y)=>{
    const angle=x/width*TAU;
    // A little edge turbulence keeps the silhouettes from reading as repeated ovals.
    const texture=Math.sin(angle*13+y*.26)*.032+Math.sin(angle*31-y*.43)*.016;
    let volume=0, next=0, shade=0, total=0;
    for (const [cx,cy,rx,ry] of puffs) {
      if (Math.abs(y-cy)>ry*1.1) continue;
      const nx=((x-cx+width*1.5)%width-width/2)/rx;
      const ny=(y-cy)/ry;
      const mass=1-nx*nx-ny*ny+texture;
      if (mass<=0) continue;
      if (mass>volume) { next=volume; volume=mass; } else next=Math.max(next,mass);
      const weight=mass*mass;
      const light=.49-nx*.25-ny*.60+Math.sqrt(mass)*.19;
      shade+=light*weight;
      total+=weight;
    }
    const detail=Math.sin(angle*8-y*.17)*.043+Math.sin(angle*21+y*.31)*.027;
    const density=volume+next*.24;
    return [smooth01(density/softness)*contrast, total ? shade/total+detail : 0];
  },width,bottom);
}

const airshipCloudLayers=[
  airshipCloudTile(70,.34,(x,y)=>{
    const phase=x/airshipCloudPeriod*TAU;
    const crest=83+4.7*Math.sin(phase*2+.2)+2.3*Math.sin(phase*5+1.1)+Math.sin(phase*9)*.8;
    const opacity=smooth01((y-crest+7)/27);
    const bands=Math.sin(phase*4-y*.16)*.055+Math.sin(phase*11+y*.22)*.023;
    return [opacity,.79-smooth01((y-91)/57)*.21+bands];
  }),
  makeAirshipCloudPuffs(77,.88,[
    [20,103,59,13],[7,98,28,11],[46,101,35,12],[62,95,17,11],
    [113,109,56,18],[91,103,28,15],[135,102,19,13],[174,108,45,16],[194,102,26,17],
    [244,104,56,14],[217,99,34,14],[272,98,22,12],[289,109,31,16],
    [336,114,60,21],[313,106,30,13],[352,104,22,13],[370,107,30,16],
    [414,106,40,15],[430,99,25,11],[471,106,49,18],[488,99,27,15],[511,104,42,14],
  ],.87),
  makeAirshipCloudPuffs(100,1.55,[
    [12,137,70,21],[18,126,37,17],[49,130,35,22],[79,140,42,15],
    [126,143,44,24],[109,133,26,18],[143,127,24,22],[171,139,39,15],[207,144,48,16],[203,140,26,17],
    [256,141,59,22],[232,134,31,17],[268,126,26,20],[301,137,39,19],
    [353,142,60,24],[331,137,29,22],[369,129,26,17],[392,135,35,16],
    [443,139,64,19],[465,130,31,16],[489,138,37,21],[516,130,22,18],
  ],.94),
];

const airshipDeckClouds=[
  {
    y:137,
    ...makeAirshipCloudPuffs(0,1.08,[
      [17,18,14,3.7],[30,16,22,5.2],[46,14,24,8.1],[54,11,15,8],
      [70,16,25,7.1],[84,19,23,4.4],[108,20,15,2.8],
      [100,12,15,2.1],[37,25,18,2.2],
    ],.36,{width:130,bottom:30,softness:.72}),
  },
  {
    y:122,
    ...makeAirshipCloudPuffs(0,.91,[
      [22,13,18,3],[36,14,28,6],[57,12,25,9],
      [73,15,27,7.5],[92,18,24,5.5],[118,19,25,3.6],
      [113,10,18,2.5],[53,24,12,2.1],
    ],.31,{width:149,bottom:29,softness:.64}),
  },
];

function updateAirshipDeckCloud(mist,dt,wind) {
  if (mist.wait>0) {
    mist.wait=Math.max(0,mist.wait-dt);
    return;
  }
  const cloud=airshipDeckClouds[mist.index];
  mist.distance+=dt*(12+8*wind)*cloud.speed;
  if (mist.distance>=W+cloud.c.width+12) {
    mist.distance=0;
    mist.index=(mist.index+1)%airshipDeckClouds.length;
    mist.wait=rand(25,42);
  }
}

function drawAirshipDeckCloud(g,fx) {
  const {index,distance,wait}=fx.environment.deckCloud;
  if (wait>0) return;
  const {c,y}=airshipDeckClouds[index], total=W+c.width+12, progress=distance/total;
  const lift=Math.sin(progress*TAU+index)*2.4-Math.sin(progress*Math.PI)*2;
  g.save();
  g.globalAlpha=smooth01(distance/33)*smooth01((total-distance)/43);
  g.imageSmoothingEnabled=true;
  g.drawImage(c,W+6-distance,y+lift);
  g.restore();
}

let airshipBackdropTable;
function tintAirshipBackdrop(table) {
  if (table===airshipBackdropTable) return;
  airshipBackdropTable=table;
  const tone=key=>{
    const i=PAL_KEYS.indexOf(key)*3;
    return `rgb(${table[i]},${table[i+1]},${table[i+2]})`;
  };
  for (const {g,facets} of airshipRanges) {
    g.clearRect(0,0,airshipTerrainPeriod,150);
    for (const [key,points] of facets) airshipFacet(g,points,tone(key));
  }
  const colors=Array.from({length:32},(_,i)=>{
    const t=i/31*3, k=Math.min(2,Math.floor(t));
    const a=airshipCloudColor[k], b=airshipCloudColor[k+1];
    return [0,1,2].map(c=>lerp(table[a+c],table[b+c],t-k));
  });
  for (const {g,image,tones} of [...airshipCloudLayers,...airshipDeckClouds]) {
    for (let i=0;i<tones.length;i++) {
      const p=i*4;
      if (!image.data[p+3]) continue;
      const [r,g,b]=colors[tones[i]];
      image.data[p]=r; image.data[p+1]=g; image.data[p+2]=b;
    }
    g.putImageData(image,0,0);
  }
}

function drawAirshipBackdrop(g,t,dn,{travel,drift,play},flashT) {
  tintAirshipBackdrop(dn.table);
  g.save();
  FARM.paintClouds(g,t*.64,dn,0);
  for (const {c,speed} of airshipRanges) {
    const x=-airshipOffset(travel,speed,airshipTerrainPeriod);
    g.drawImage(c,x,0); g.drawImage(c,x+airshipTerrainPeriod,0);
  }
  for (const [i,{c,top,speed}] of airshipCloudLayers.entries()) {
    const x=-airshipOffset(drift,speed,airshipCloudPeriod);
    g.drawImage(c,x,top); g.drawImage(c,x+airshipCloudPeriod,top);
    if (i===0) drawDistantAirship(g,dn,play?.flyby);
  }
  if (flashT>0) {
    const a=clamp(flashT/.8,0,1)**2;
    const glow=g.createRadialGradient(215,103,1,215,103,27);
    glow.addColorStop(0,`rgba(255,239,226,${.27*a})`);
    glow.addColorStop(1,'rgba(255,239,226,0)');
    g.fillStyle=glow; g.fillRect(188,81,54,49);
    if (flashT>.74) {
      g.globalAlpha=.61*a;
      const bolt=[[219,92],[214,100],[217,104],[209,112],[210,117]];
      for (let i=1; i<bolt.length; i++) townPixelLine(g,...bolt[i-1],...bolt[i],PAL.airCloudTop);
      townPixelLine(g,214,100,209,103,PAL.airSnow);
    }
  }
  g.restore();
}

function airshipBalloonY(x) {
  const u=(x-183)/178;
  return Math.round(84*Math.sqrt(Math.max(0,1-u*u))-46);
}

const airshipRig=[[101,112,125],[149,154,123],[205,198,126],[287,312,126]];
const airshipBalloonTexture=(()=>{
  const {c,g}=makeCanvas(W,airshipBalloonY(183)+1);
  const p=PAL, seams=[67,112,161,210,261,308];
  const canvas=[p.airIvory,p.airCanvas,p.airCanvasShade], rust=[p.airRustLight,p.airRust,p.airRustShade];
  for (let x=0; x<W; x++) {
    const edge=airshipBalloonY(x);
    for (let y=0; y<=edge; y++) {
      const dx=(x-157)/150, seamX=183+(x-183)/(.99-.19*(y/40)**1.5);
      const light=(y/43)**1.8+dx*dx*.32+.07*Math.cos(seamX*.08);
      const red=(seamX>seams[0]&&seamX<=seams[1]) || (seamX>seams[3]&&seamX<=seams[4]);
      const tones=red?rust:canvas;
      const fabric=tones[light<.30?0:light<.74?1:2];
      px(g,x,y,fabric);
    }
    if (edge>=0) px(g,x,edge,p.airWoodDark);
    if (edge>=2) px(g,x,edge-1,p.airCopperLight);
    if (edge>=4) rect(g,x,edge-4,1,3,p.airTealDark);
    if (edge>=6) px(g,x,edge-5,p.airCopper);
  }
  for (const seam of seams) {
    for (let y=0; y<38; y++) {
      const x=Math.round(183+(seam-183)*(.99-.19*(y/40)**1.5));
      if (y>airshipBalloonY(x)-7) break;
      px(g,x,y,p.airCanvasShade);
      if ((y+seam)%5===0) px(g,x-1,y,p.airIvory);
    }
  }
  const paint=g.getImageData(0,0,c.width,c.height);
  const pixels=new Uint8ClampedArray(paint.data);
  const layer=makeCanvas(c.width,c.height+2);
  const frame=layer.g.createImageData(layer.c.width,layer.c.height);
  return {c,g,paint,pixels,layer,frame,table:null};
})();

function airshipBalloonEdge(x,t,wind) {
  const edge=airshipBalloonY(x);
  if (edge<0 || wind<.012) return edge;
  const tension=smooth01((edge+1)/19);
  const wave=1.37*Math.sin(t*.81+x*.024)+.40*Math.sin(t*.47+x*.012+1.2);
  return edge+wave*tension*wind;
}

function drawAirshipBalloon(g,t,wind,table) {
  const texture=airshipBalloonTexture;
  // Color the fabric before scaling so the fractional motion doesn't get snapped back to palette colors.
  if (texture.table!==table) {
    const {paint,pixels}=texture;
    for (let i=0;i<pixels.length;i+=4) {
      if (!pixels[i+3]) continue;
      const k=PAL_EXACT.get((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2])*3;
      paint.data[i]=table[k]; paint.data[i+1]=table[k+1]; paint.data[i+2]=table[k+2];
    }
    texture.g.putImageData(paint,0,0);
    texture.table=table;
  }
  if (wind<.012) {
    g.drawImage(texture.c,0,0);
    return;
  }
  const {layer,frame,paint}=texture;
  const src=paint.data, dst=frame.data;
  dst.fill(0);
  for (let x=0;x<W;x++) {
    const original=airshipBalloonY(x)+1;
    if (original<=0) continue;
    const height=airshipBalloonEdge(x,t,wind)+1;
    const delta=height-original;
    // Let the bottom of the fabric stretch a little while the rim keeps its thickness.
    const fixed=original*.34, rim=original-Math.min(5,original*.25);
    const scale=(rim-fixed)/(rim+delta-fixed);
    for (let y=0;y<Math.ceil(height);y++) {
      const center=y+.5;
      const sample=center<=fixed ? center : center>=rim+delta ? center-delta : fixed+(center-fixed)*scale;
      const row=clamp(sample-.5,0,original-1);
      const y0=Math.floor(row), y1=Math.min(original-1,y0+1);
      const a=(y0*W+x)*4, b=(y1*W+x)*4, p=(y*W+x)*4, blend=row-y0;
      for (let channel=0;channel<3;channel++) dst[p+channel]=lerp(src[a+channel],src[b+channel],blend);
      dst[p+3]=255*Math.min(1,height-y);
    }
  }
  layer.g.putImageData(frame,0,0);
  g.drawImage(layer.c,0,0);
}

function drawAirshipBalloonOutline(g,t,wind) {
  g.fillStyle='#fff';
  for (let x=0;x<W;x++) {
    const height=airshipBalloonEdge(x,t,wind)+1;
    if (height>0) g.fillRect(x,0,1,height);
  }
}

function drawAirshipRig(g,t,wind) {
  const p=PAL;
  for (const [anchor,x,end] of airshipRig) {
    const edge=Math.round(airshipBalloonEdge(anchor,t,wind)), start=edge+3;
    const bend=.45+wind*(.78+Math.sin(t*.57+anchor)*.36);
    for (let y=start;y<end;y++) {
      const u=(y-start)/(end-start);
      const left=Math.round(lerp(anchor,x,u)-Math.sin(u*Math.PI)*bend);
      px(g,left,y,p.airWoodDark);
      px(g,left+1,y,y%5===0?p.airCopperLight:p.airCopperDark);
    }
    airshipFacet(g,[[anchor-4,edge-10],[anchor+4,edge-10],[anchor+3,edge+1],
      [anchor+1,edge+4],[anchor-2,edge+4],[anchor-3,edge+1]],p.airWoodDark);
    rect(g,anchor-2,edge-9,4,7,p.airCopperDark);
    rect(g,anchor-3,edge-3,7,2,p.airCopper);
    px(g,anchor-1,edge+2,p.airCopperLight);
    rect(g,x-1,end-3,3,3,p.airCopperDark);
    px(g,x,end-3,p.airCopperLight);
  }
}

function airshipDeckX(x,y) {
  // Project the floor's depth lines toward the center of the distant horizon.
  return Math.round(W/2+(x-W/2)*(y-83)/(177-83));
}

function drawAirshipDeck(g,R) {
  const p=PAL;
  rect(g,0,148,W,32,p.seasonDeckWood);
  const rows=[149,153,158,163,170,177];
  const wood=[p.seasonDeckWood,p.seasonDeckWarm,p.seasonDeckDark,p.seasonDeckLight];
  for (let i=0; i<rows.length-1; i++) {
    const top=rows[i], bottom=rows[i+1], length=55;
    const offset=(i*23)%length;
    for (let x=offset-length*2; x<W+length*2; x+=length) {
      const finish=x+length, shade=wood[Math.floor(R()*wood.length)];
      for (let y=top+1;y<bottom;y++) {
        const left=airshipDeckX(x,y), right=airshipDeckX(finish,y);
        rect(g,left,y,right-left,1,shade);
        if (y===top+1) rect(g,left+1,y,right-left-1,1,p.seasonDeckLight);
        px(g,left,y,p.seasonDeckJoint);
      }
      const gy=top+Math.floor((bottom-top)/2)+1;
      const grain=x+6+Math.floor(R()*(length-24));
      const start=airshipDeckX(grain,gy), end=airshipDeckX(grain+5+Math.floor(R()*10),gy);
      rect(g,start,gy,end-start,1,p.seasonDeckGrain);
      px(g,airshipDeckX(x+4,bottom-1),bottom-1,p.seasonDeckGrain);
    }
    rect(g,0,top,W,1,p.seasonDeckJoint);
  }
  rect(g,0,147,W,2,p.airWoodDark);
  rect(g,99,148,W-99,1,p.seasonDeckLight);
  rect(g,0,177,W,3,p.airHullDark);
  rect(g,0,177,W,1,p.airCopperDark);
  for (let x=8; x<W; x+=21) px(g,x,178,p.airCopper);
}

function drawAirshipRail(g) {
  const p=PAL;
  for (const x of [110,132,154,176,198,221,244,268,290,312]) {
    rect(g,x-1,124,3,24,p.airWoodDark);
    rect(g,x-1,126,1,19,p.airWoodLight);
    rect(g,x-2,145,5,3,p.airTealDark);
    px(g,x-1,145,p.airCopper);
  }
  for (const y of [122,135]) {
    rect(g,105,y,215,4,p.airWoodDark);
    rect(g,105,y,215,1,p.airCopperLight);
    rect(g,105,y+1,215,1,p.airWoodLight);
    if(y===122)for(let x=106;x<320;x+=11) {
      rect(g,x,y,6+x%5,1,p.seasonAirRail);
    }
  }
  for (const x of [110,154,198,244,290,312]) {
    rect(g,x-2,122,5,3,p.airCopper);
    rect(g,x-1,122,3,1,p.airCopperLight);
    px(g,x,124,p.airCopperDark);
  }
}

const airshipCabinHatch=[20,44,66];
function drawAirshipPorthole(g,x,y,r) {
  const p=PAL;
  pixCircle(g,x,y+1,r+1,p.airWoodDark);
  pixCircle(g,x,y,r,p.airCopperDark);
  pixCircle(g,x-1,y-1,r-1,p.airCopperLight);
  pixCircle(g,x,y,r-2,p.airHullDark);
  pixCircle(g,x,y,r-3,p.airGlass);
  rect(g,x-r+4,y+2,(r-4)*2+1,1,p.airTeal);
  rect(g,x-3,y-3,3,1,p.airGlassLight);
  px(g,x-4,y-2,p.airGlassLight);
  px(g,x,y-r+1,p.airIvory);
  px(g,x+r-1,y,p.airCopperLight);
  px(g,x,y+r-1,p.airCopperLight);
  px(g,x-r+1,y,p.airCopperLight);
  const snowWidth=Math.floor(r*.68);
  for(let dx=-snowWidth;dx<=snowWidth;dx++) {
    const crown=y-Math.round(Math.sqrt(r*r-dx*dx));
    px(g,x+dx,crown,p.seasonAirWindowTop);
    if(Math.abs(dx)<snowWidth-1)px(g,x+dx,crown+1,p.seasonAirWindowShade);
  }
}

const airshipCabinRoof=[[0,77],[9,73],[64,73],[82,76],[94,83],[103,94],[97,98],[83,94],[0,96]];

function drawAirshipChimney(g) {
  const p=PAL;
  rect(g,19,58,8,18,p.airHullDark); rect(g,20,58,5,17,p.airTeal);
  rect(g,20,59,2,13,p.airTealLight);
  rect(g,18,64,10,2,p.airCopper); rect(g,18,71,10,2,p.airCopperDark);
  rect(g,16,55,14,4,p.airHullDark); rect(g,17,55,12,1,p.airTealLight);
  rect(g,19,74,10,2,p.airWoodDark);
}

function drawAirshipCabin(g) {
  const p=PAL;
  const wall=[[0,91],[88,91],[100,101],[100,148],[0,148]];
  airshipFacet(g,wall,p.airWoodDark);
  airshipFacet(g,[[0,97],[87,95],[88,143],[0,145]],p.airWood);
  airshipFacet(g,[[88,95],[98,103],[98,146],[88,143]],p.airCopperDark);
  for (let y=101; y<=142; y+=7) {
    rect(g,0,y,87,1,p.airWoodDark);
    rect(g,0,y+1,87,1,p.airWoodLight);
    townPixelLine(g,88,y,98,y+4,p.airWoodDark);
  }
  for (const [x,y,len] of [[4,106,9],[30,106,8],[58,106,9],[10,127,14],[36,134,16],[59,140,12],[5,140,11],[8,115,7]]) {
    rect(g,x,y,len,1,p.airCopperDark);
  }
  for (const x of [5,77]) {
    rect(g,x,98,2,45,p.airCopperDark);
    px(g,x,102,p.airCopperLight); px(g,x,139,p.airCopperLight);
  }
  for (const x of airshipCabinHatch) drawAirshipPorthole(g,x,114,9);
  rect(g,0,143,87,4,p.airWoodDark);
  rect(g,0,144,87,1,p.airCopper);
  rect(g,0,148,101,2,p.airWoodDark);

  airshipFacet(g,airshipCabinRoof,p.seasonAirRoofBase);
  airshipFacet(g,[[0,79],[12,75],[63,75],[81,78],[92,85],[99,92],[86,89],[0,90]],p.seasonAirRoofSide);
  airshipFacet(g,[[0,79],[12,75],[63,75],[81,78],[89,82],[75,80],[0,83]],p.seasonAirRoofTop);
  townPixelLine(g,0,78,14,74,p.seasonAirRoofRidge); rect(g,14,74,46,1,p.seasonAirRoofRidge);
  townPixelLine(g,62,74,81,78,p.seasonAirRoofRidge);
  rect(g,0,90,84,2,p.airCopperDark);
  rect(g,0,90,84,1,p.airCopperLight);
  townPixelLine(g,84,90,101,94,p.airCopper);
  for (const x of [6,21,36,51,66,80]) {
    townPixelLine(g,x,82,x+3,89,p.seasonAirRoofTop);
    px(g,x+3,91,p.airCopperLight);
  }
  drawAirshipChimney(g);

  // Set the inset door on the cabin's front wall.
  rect(g,79,105,15,41,p.airWoodDark);
  rect(g,81,107,11,38,p.airTealDark);
  rect(g,81,109,1,32,p.airTealLight);
  rect(g,83,125,7,10,p.airHullDark);
  rect(g,84,125,5,8,p.airTeal);
  drawAirshipPorthole(g,86,115,5);
  px(g,91,126,p.airCopperLight);
  rect(g,78,103,16,2,p.airCopperDark); rect(g,78,103,15,1,p.airCopperLight);
  rect(g,77,146,19,2,p.airTealDark); rect(g,77,146,19,1,p.airCopper);
}

const airshipVaneBase=[72,70];
function drawAirshipVane(g,t,wind,it) {
  const p=PAL, [x,y]=airshipVaneBase;
  rect(g,x-2,y+6,5,2,p.airWoodDark);
  rect(g,x,y-7,1,15,p.airWoodDark);
  px(g,x,y-7,p.airCopperLight);
  const a=wind*(it?.vis??1)*Math.sin(t*.78), dx=Math.round(8-Math.abs(a)*2), dy=Math.round(a*3);
  townPixelLine(g,x-dx,y-dy,x+dx,y+dy,p.airCopperDark);
  townPixelLine(g,x-dx+1,y-dy-1,x+dx-1,y+dy-1,p.airCopperLight);
  airshipFacet(g,[[x+dx+2,y+dy],[x+dx-3,y+dy-3],[x+dx-3,y+dy+2]],p.airCopper);
  rect(g,x-dx-1,y-dy-2,4,3,p.airRust);
  px(g,x-dx,y-dy-2,p.airRustLight);
  px(g,x,y,p.airCopperLight);
}

function drawAirshipCrate(g,x,y,w,h) {
  const p=PAL;
  airshipFacet(g,[[x,y],[x+4,y-4],[x+w+4,y-4],[x+w+4,y+h-3],[x+w,y+h],[x,y+h]],p.airWoodDark);
  rect(g,x+1,y+1,w-2,h-2,p.airWoodLight);
  airshipFacet(g,[[x+1,y],[x+4,y-3],[x+w+3,y-3],[x+w-1,y]],p.airCopperLight);
  airshipFacet(g,[[x+w,y+1],[x+w+4,y-2],[x+w+4,y+h-4],[x+w,y+h-1]],p.airWood);
  townPixelLine(g,x+2,y+h-2,x+w-3,y+2,p.airWood);
  rect(g,x+3,y+(h>>1),w-6,1,p.airCopperDark);
  px(g,x+2,y+2,p.airCopperLight); px(g,x+w-3,y+h-2,p.airCopperLight);
}

function drawAirshipLamp(g,lit) {
  const p=PAL, x=231, y=137;
  pixCircle(g,x,y-5,3,p.airHullDark);
  rect(g,x-1,y-8,3,1,p.seasonAirBrassTop);
  rect(g,x-2,y-7,5,2,p.seasonAirLampCap);
  rect(g,x-4,y-4,9,3,p.airCopperDark);
  rect(g,x-4,y-4,9,1,p.seasonAirBrassEdge);
  rect(g,x-3,y-1,7,9,p.airHullDark);
  rect(g,x-2,y,5,6,lit?p.y:p.airLamp);
  rect(g,x-1,y+1,3,4,lit?p.f:p.airGlassLight);
  px(g,x-1,y+3,lit?p.w:p.airLamp);
  rect(g,x-4,y+7,9,2,p.airCopperDark);
  rect(g,x-3,y+7,7,1,p.airCopper);
}

function drawAirshipCargo(g) {
  const p=PAL;
  for (const [x,w] of [[145,14],[167,10],[195,11],[231,7],[269,24]]) flat(g,x,148,w,2,p.airWoodDark);
  drawAirshipCrate(g,139,138,15,11);
  drawAirshipCrate(g,134,143,11,7);
  airshipFacet(g,[[161,134],[172,134],[176,140],[174,149],[160,149],[158,142]],p.airWoodDark);
  airshipFacet(g,[[162,135],[170,135],[174,140],[172,147],[161,147],[160,141]],p.airWood);
  flat(g,166,135,6,2,p.airCopperLight); flat(g,166,135,4,1,p.airWoodLight);
  rect(g,163,137,2,10,p.airWoodLight);
  rect(g,159,138,16,1,p.airCopper); rect(g,159,144,16,2,p.airTealDark);
  rect(g,160,144,13,1,p.airTealLight);
  for (let i=0; i<3; i++) {
    flat(g,194+i,147-i,9-i,2,p.airCopperDark);
    flat(g,194+i,146-i,8-i,1,p.airCopperLight);
  }
  rect(g,190,144,10,1,p.airWood);
  townPixelLine(g,198,145,206,148,p.airCopper);
  drawAirshipLamp(g,false);
}

const airshipFirebox=[256,126,23,18];
const airshipSteamOutlet=[293,94];
function drawAirshipBoiler(g) {
  const p=PAL;
  // Curved cast-iron case, with the side set back from the door.
  airshipFacet(g,[[248,146],[248,119],[253,114],[280,114],[290,119],[292,145],[285,148],[248,148]],p.airHullDark);
  airshipFacet(g,[[250,145],[250,120],[255,116],[278,116],[283,120],[283,146]],p.airTealDark);
  airshipFacet(g,[[285,144],[285,120],[280,116],[286,118],[289,121],[290,143]],p.airTeal);
  rect(g,252,119,2,25,p.airTeal);
  rect(g,249,144,39,3,p.airHullDark); rect(g,249,145,38,1,p.airTealLight);
  for (const x of [250,282]) {
    rect(g,x,146,6,4,p.airHullDark); rect(g,x,147,2,1,p.airCopperDark);
  }
  for (const [x,y] of [[251,121],[282,123],[251,142],[282,142],[288,123],[289,142]]) px(g,x,y,p.airCopper);
  rect(g,253,124,28,21,p.airCopperDark);
  rect(g,254,124,26,1,p.airCopperLight);
  const [x,y,w,h]=airshipFirebox;
  rect(g,x-1,y-1,w+2,h+1,p.airHullDark);
  rect(g,x,y,w,h,p.o);
  rect(g,x+2,y+h-2,w-4,2,p.airWoodDark);
  rect(g,279,132,3,3,p.airCopper);
  px(g,280,131,p.airCopperLight);
  pixCircle(g,269,120,3,p.airCopperDark); pixCircle(g,269,120,2,p.airIvory);
  townPixelLine(g,269,120,270,118,p.airRustShade);
  px(g,269,120,p.airHullDark);

  // Pipe cap, flue and a short mounting flange.
  rect(g,261,97,9,20,p.airHullDark);
  rect(g,262,98,6,17,p.airTeal); rect(g,262,98,2,16,p.airTealLight);
  rect(g,261,103,10,2,p.airCopperDark); rect(g,261,103,10,1,p.airCopper);
  rect(g,259,95,13,3,p.airHullDark); rect(g,260,95,11,1,p.airTealLight);
  rect(g,260,113,12,3,p.airHullDark); rect(g,261,113,10,1,p.airCopper);
  rect(g,271,112,6,2,p.airCopperDark);
}

function drawAirshipSteamValve(g,t,item) {
  const p=PAL, [x,y]=airshipSteamOutlet;
  rect(g,x-4,y+16,3,14,p.airCopperDark); rect(g,x-4,y+16,1,13,p.airCopper);
  rect(g,x-4,y+14,10,3,p.airCopperDark); rect(g,x-3,y+14,8,1,p.airCopperLight);
  rect(g,x+3,y+2,3,14,p.airCopperDark); rect(g,x+3,y+2,1,12,p.airCopper);
  rect(g,x-2,y+1,7,3,p.airCopper); rect(g,x-2,y+1,7,1,p.airCopperLight);
  rect(g,x-3,y,6,2,p.airHullDark); rect(g,x-2,y,4,1,p.airTealLight);
  pixCircle(g,x+4,y+10,4,p.airHullDark);
  pixCircle(g,x+4,y+10,3,p.airRust);
  const dx=item?.on&&item.bT>0 ? Math.round(Math.sin(t*13)*2) : 0;
  townPixelLine(g,x+2,y+9+dx,x+6,y+11-dx,p.airRustLight);
  px(g,x+4,y+10,p.airCopperLight);
}

function drawAirshipBell(g,t,item) {
  const p=PAL;
  rect(g,153,111,3,14,p.airWoodDark);
  rect(g,145,111,11,2,p.airWoodDark);
  rect(g,145,111,11,1,p.airCopper);
  px(g,152,112,p.airCopperLight);
  const swing=item?.on&&item.annT>0 ? Math.sin(t*12)*item.annT/1.6 : 0;
  const x=149+Math.round(swing*2), y=116;
  townPixelLine(g,149,113,x,y,p.airCopperDark);
  airshipFacet(g,[[x-1,y-1],[x+2,y-1],[x+3,y+2],[x+5,y+4],[x-4,y+4],[x-2,y+2]],p.airCopperDark);
  rect(g,x-1,y,3,2,p.airCopperLight);
  rect(g,x-2,y+2,5,1,p.airCopper);
  rect(g,x-4,y+3,9,1,p.airCopperLight);
  rect(g,x-3,y+4,7,1,p.airWoodDark);
  px(g,x,y+5,p.airCopper);
}

function drawAirshipFlag(g,t,wind) {
  const p=PAL, x=244, y=110;
  rect(g,x,y-1,1,14,p.airWoodDark);
  px(g,x,y-2,p.airCopperLight);
  for (let i=1; i<=12; i++) {
    const dy=Math.round(Math.sin(t*4.8-i*.38)*wind*i*.15+i*.11);
    const height=i<7 ? 4 : i<10 ? 3 : 1;
    rect(g,x-i,y+dy,1,height,i>8?p.airRustShade:p.airRust);
    if (i<9) px(g,x-i,y+dy,p.airRustLight);
  }
}

