'use strict';

const farmSeasons=[
  {name:'春天',icon:'i-spring',color:'#a7cf91'},
  {name:'夏天',icon:'i-sun',color:'#ebcf79'},
  {name:'秋天',icon:'i-autumn',color:'#df9d6a'},
  {name:'冬天',icon:'i-snow',color:'#bfdcf2'},
];
const farmGroundColorKeys=[
  'farmGrass','farmGrassShade','farmGrassLight','farmGrassTip','farmGroundDark',
  'farmGroundWorn','farmLane','farmLaneEdge','farmLaneGrain',
];
const farmSeasonColorKeys=[
  'farmRidgeFar','farmRidgeFacet','farmRidgeMid','farmRidgeMidFacet','farmRidgeNear',
  'millRidgeMist','millSlopeLight','pondHaze','millRidgeFace',
  ...farmGroundColorKeys,
  'farmLeafDark','farmLeafTone','farmLeafShade','farmLeafLight','farmLeafGlint','farmLeafDust',
  'E','V','Y','k','gr','L',
];
const farmSeasonColors=[
  farmSeasonColorKeys.map(key=>PAL[key]),
  ['#6bafa2','#60a08e','#549951','#468e57','#347858',
    '#9cb9bf','#7e9ea0','#91bfa5','#5b8d83',
    '#4c985b','#37754d','#76b864','#72a865','#2c6342',
    '#aa8456','#d3ad72','#a98e57','#e0bf7f',
    '#1c4837','#33814a','#245e41','#509d48','#83bc50','#67a84f',
    '#4795cb','#b2e1ee','#e4eed8','#57798d','#99acb5','#c4d8d9'],
  ['#c0ac7b','#bd9c71','#b89b5a','#a88b4c','#927b4b',
    '#cfc4a8','#b9ab8d','#d7c494','#9f835c',
    '#a79d59','#837c46','#b4a45e','#c19b5b','#635f3d',
    '#97653d','#bf9461','#926644','#d4aa74',
    '#795035','#b2753f','#925539','#c79242','#e4b652','#d89745',
    '#6f9dcb','#c5ddde','#ece5c7','#69798a','#a4a5a4','#dcd1bc'],
  ['#a8c0ca','#d7e4e5','#b2cbd3','#e0e9e9','#a5bfca',
    '#cbdbe3','#b4c9d4','#e6eff0','#8fa9ba',
    '#d7e6e6','#b5cbd1','#e9f1ed','#cddcdd','#a7bdc5',
    '#aec4cc','#c4d5d8','#a6bec8','#d8e4e6',
    '#556a69','#859b9d','#657b80','#99aeaf','#c0d3d4','#b4c6c9',
    '#81a6c7','#c6dfec','#edf2f1','#8198ae','#abbcca','#dde8ec'],
].map(row=>row.map(hexToRgb));
const farmSeasonIndices=farmSeasonColorKeys.map(key=>Object.keys(PAL).indexOf(key)*3);

function farmSeasonPosition(value) {
  return ((value%4)+4)%4;
}

function farmSeasonAt(value) {
  const key=Math.round(farmSeasonPosition(value)*80)%320;
  const phase=key/80,from=Math.floor(phase),to=(from+1)%4,mix=smooth01(phase-from);
  const weights=[0,0,0,0];
  weights[from]=1-mix;weights[to]=mix;
  const [spring,summer,autumn,winter]=weights;
  const crown=Math.round((spring+summer*1.17+autumn*.89)*22)/22;
  return {key,from,to,mix,spring,summer,autumn,winter,crown};
}

let farmSeasonTableKey=-1,farmSeasonTableBase=null,farmSeasonTable=null,farmSeasonSnowTable=null;

function farmSeasonLight(dn,season,snowCover) {
  const {snowMaterials}=FARM.seasons;
  if(farmSeasonTableBase!==dn.table||farmSeasonTableKey!==season.key) {
    farmSeasonTableBase=dn.table;farmSeasonTableKey=season.key;
    farmSeasonTable=new Uint8ClampedArray(dn.table);
    farmSeasonSnowTable=new Uint8ClampedArray(dn.table);
    const influence=.31+.69*dn.day;
    for(const [i,offset] of farmSeasonIndices.entries()) {
      const ground=snowMaterials[offset/3]===SNOW_GROUND;
      for(let channel=0;channel<3;channel++){
        const colors=farmSeasonColors.map(row=>row[i][channel]);
        const target=ground ?
          colors[0]*season.spring+colors[1]*season.summer+colors[2]*season.autumn+lerp(colors[0],colors[2],.65)*season.winter :
          lerp(colors[season.from],colors[season.to],season.mix);
        farmSeasonTable[offset+channel]=dn.table[offset+channel]+(target-farmSeasonColors[0][i][channel])*influence;
        if(ground)farmSeasonSnowTable[offset+channel]=dn.table[offset+channel]+(colors[3]-colors[0])*influence;
      }
    }
  }
  const snowLevel=Math.round(snowCover*255);
  return {...dn,table:farmSeasonTable,season,snowCover,snowLevel,snowMaterials,
    snowTable:snowLevel?farmSeasonSnowTable:null,snowField:snowLevel?snowCoverageField(FARM):null};
}

function farmPlanter(g,x,y,width,season) {
  const winter=season?.winter??0,autumn=season?.autumn??0,summer=season?.summer??0;
  rect(g,x-1,y+1,width+2,2,PAL.wd1);
  rect(g,x,y,width,1,winter>.24?PAL.farmSnowSlope:PAL.farmLeafTone);
  for(let dx=2;dx<width;dx+=4) {
    if(winter>.30+dx*.025) {
      rect(g,x+dx-1,y-1,3,1,PAL.farmSnow);
    } else if(autumn<.88||dx%3===0) {
      const bloom=autumn>.45?PAL.br1:summer>.52?PAL.y:PAL.P;
      px(g,x+dx,y,bloom);
      if(dx%3===0&&winter<.16&&autumn<.45)px(g,x+dx,y-1,bloom);
    }
  }
}

const farmWinterBoughs=[
  [[286,79],[274,66],[264,54],[255,50]],
  [[273,65],[264,60],[257,61],[249,57]],
  [[264,54],[265,45],[259,39]],
  [[286,74],[287,57],[283,43],[277,36]],
  [[287,57],[294,47],[294,38],[298,31]],
  [[283,44],[278,42],[273,33]],
  [[288,83],[299,74],[306,62],[314,59]],
  [[299,74],[306,73],[315,68],[319,68]],
  [[305,63],[304,56],[310,49]],
  [[286,65],[294,59],[299,50],[306,46]],
  [[292,62],[298,63],[306,58]],
];

function drawFarmBareBranches(g) {
  for(const [i,path] of farmWinterBoughs.entries()) {
    for(let j=1;j<path.length;j++){
      const [x,y]=path[j-1],[xx,yy]=path[j];
      townPixelLine(g,x,y,xx,yy,PAL.wd3);
      if(j===1&&i%3===0) {
        townPixelLine(g,x+1,y,xx+1,yy,PAL.wd2);
        townPixelLine(g,x-1,y,xx-1,yy,PAL.wd1);
      } else if(j===1)townPixelLine(g,x,y-1,xx,yy-1,PAL.wd1);
    }
  }
}

const farmSeasonTreeLayer=makeCanvas(W,H,{willReadFrequently:true});
const farmSeasonTreeCaster=makeCanvas(W,H,{willReadFrequently:true});
let farmSeasonTreePose=null,farmSeasonTreeOutline=null,farmSeasonCasterCrown=null;

function prepareFarmSeasonTree(fx,season) {
  const sway=Math.round(fx.farm.wind*2),pose=season.crown+'|'+sway;
  const bounds={left:236,right:319,top:18,bottom:farmTreeDepth};
  if(farmSeasonTreePose!==pose) {
    farmSeasonTreePose=pose;
    const {c,g}=farmSeasonTreeLayer;
    g.clearRect(0,0,W,H);
    farmTree(g,true,true,sway,season.crown);
    const pixels=g.getImageData(0,0,W,H).data;
    farmSeasonTreeOutline={image:c,bounds,depth:farmTreeDepth,alphaAt:(x,y)=>pixels[(y*W+x)*4+3]};
  }
  fx.farm.seasonTreeMask=farmSeasonTreeOutline;
  if(farmSeasonCasterCrown===season.crown)return;
  farmSeasonCasterCrown=season.crown;
  const tree=FARM.casters.find(caster=>caster.id==='tree'),g=farmSeasonTreeCaster.g;
  g.clearRect(0,0,W,H);
  farmTree(g,true,true,0,season.crown);
  const alpha=g.getImageData(0,0,W,H).data;
  const xs=[],ys=[];
  tree.own.fill(0);
  for(let y=bounds.top;y<=bounds.bottom;y++)for(let x=bounds.left;x<=bounds.right;x++) {
    const at=y*W+x;
    if(!alpha[at*4+3])continue;
    tree.own[at]=1;xs.push(x);ys.push(y);
  }
  tree.xs=Int16Array.from(xs);tree.ys=Int16Array.from(ys);
  for(const caster of FARM.casters) {
    if(caster.y>tree.y)continue;
    caster.block.fill(0);
    for(const other of FARM.casters) {
      if(other.y<caster.y)continue;
      for(let j=0;j<other.xs.length;j++)caster.block[other.ys[j]*W+other.xs[j]]=1;
    }
  }
  shadowKey='';
}

const farmAutumnFruit=[[260,53],[266,64],[275,43],[278,56],[287,34],[292,53],
  [298,44],[307,62],[293,70],[274,69],[310,54]];
const farmAutumnLitter=(()=>{
  const R=seeded(934);
  return Array.from({length:43},()=>[Math.round(232+R()*100),Math.round(107+R()*72)]);
})();
const farmSeasonAir=(()=>{
  const R=seeded(9017);
  return Array.from({length:78},()=>({x:R()*W,y:R()*H,v:9+R()*24,p:R()*TAU,tilt:R()*4}));
})();

function farmSeasonTone(dn,key) {
  const i=PAL_KEYS.indexOf(key)*3;
  return 'rgb('+dn.table[i]+','+dn.table[i+1]+','+dn.table[i+2]+')';
}

function drawFarmSeasonStructures(g,season,treeMask,sway) {
  const {autumn,winter,crown}=season;
  for(const win of FARM.windows)farmPlanter(g,win.x,win.y+win.h+3,win.w,season);
  if(autumn>.08&&crown>.55) {
    for(const [i,[x,y]] of farmAutumnFruit.entries()) {
      if(autumn<(i%7+1)*.105)continue;
      const xx=x+sway;
      if(!treeMask.alphaAt(xx,y))continue;
      px(g,xx,y-2,PAL.wd3);
      if(i%3===0)rect(g,xx-1,y-1,3,3,PAL.rg8);
      rect(g,xx-1,y,3,2,i%3?PAL.ct1:PAL.r);
      px(g,xx-1,y,i%3?PAL.br1:PAL.e);
    }
    if(autumn>.44)drawFarmHarvestBasket(g,autumn);
  }
  if(winter<.055)return;
  for(const [cx,top,width,rows] of Object.values(farmRoofShapes)) {
    const limit=rows*(.05+winter*.95);
    for(let row=0;row<rows;row++) {
      const y=top+row,half=Math.max(1,Math.round((row+1)/rows*width));
      for(let x=cx-half;x<cx+half;x++) {
        const surface=limit+Math.sin(x*.58)*1.12+Math.sin(x*.19)*.84;
        if(row>surface)continue;
        const fold=x>cx+row*.74;
        const edge=x===cx-half||x===cx+half-1;
        const shade=row>=rows-1?PAL.farmSnowRim:fold||edge||row>surface-1.3?PAL.farmSnowSlope:PAL.farmSnow;
        px(g,x,y,shade);
        if(row===0&&winter>.57&&x>=cx-2&&x<=cx+1)px(g,x,y-1,PAL.farmSnow);
        if(row===rows-1&&winter>.73&&Math.sin(x*.73)>.78)px(g,x,y+1,PAL.farmSnowSlope);
      }
    }
  }
  if(winter>.31) {
    const x=FARM.chimney.x,y=FARM.chimney.y;
    rect(g,x-5,y-1,10,2,PAL.farmSnow);
    if(winter>.58) {
      rect(g,x-4,y+1,8,1,PAL.farmSnowSlope);
      rect(g,44,94,20,1,PAL.farmSnow);
      rect(g,156,115,9,1,PAL.farmSnowSlope);
      rect(g,152,117,6,1,PAL.farmSnow);
      rect(g,166,117,4,1,PAL.farmSnowSlope);
      rect(g,91,86,7,1,PAL.farmSnowSlope);
      rect(g,95,87,5,1,PAL.farmSnow);
    }
    for(let x=farmFence.left;x<farmFence.right;x+=10) {
      if(Math.sin(x*.4)*.19+.51>winter)continue;
      rect(g,x,farmFence.base-10,3,2,PAL.farmSnow);
      if(winter>.76)rect(g,x+4,farmFence.base-7,4,1,PAL.farmSnowSlope);
    }
    for(const [i,branch] of farmWinterBoughs.entries()) {
      if(winter<.36+i*.038)continue;
      for(let j=1;j<branch.length;j++){
        const [x,y]=branch[j-1],[xx,yy]=branch[j];
        if(j===branch.length-1&&i%2)continue;
        townPixelLine(g,x,y-1,xx,yy-1,i%3?PAL.farmSnowSlope:PAL.farmSnow);
      }
    }
  }
}

function drawFarmHarvestBasket(g,amount) {
  const x=304,y=110;
  farmOval(g,x,y+1,9,2,PAL.farmGroundDark);
  // A low crate stands to the side of the tree, beyond the usual walking path.
  rect(g,x-7,y-7,14,8,PAL.wd3);
  rect(g,x-6,y-5,12,5,PAL.B);
  rect(g,x-5,y-4,10,1,PAL.T);
  rect(g,x-5,y-2,10,1,PAL.T);
  for(const [i,dx] of [-5,-2,1,4].entries()) {
    if(amount<.49+i*.095)continue;
    rect(g,x+dx,y-8-i%2,3,3,i%2?PAL.ct1:PAL.r);
    px(g,x+dx,y-8-i%2,PAL.br1);
  }
}

const farmSpringBlooms=[
  [12,117],[16,120],[26,136],[36,138],[41,155],[48,153],[65,153],[18,170],[27,172],[32,174],
  [125,152],[129,155],[154,148],[160,151],[185,155],[191,157],
  [260,107],[265,110],[302,146],[309,150],[291,166],[296,166],[311,170],
];
const farmSeasonFlowerPoints=[...FARM.flowers,...farmSpringBlooms];

function drawFarmSeasonFlowers(g,flowers,dn) {
  const {spring,summer,autumn,winter}=dn.season;
  const stem=farmSeasonTone(dn,'farmGrassShade'),leaf=farmSeasonTone(dn,'farmGrassLight');
  const pale=farmSeasonTone(dn,'w'),warm=farmSeasonTone(dn,'y'),pink=farmSeasonTone(dn,'P');
  const gold=farmSeasonTone(dn,'br1'),violet=farmSeasonTone(dn,'gardenVioletLight');
  g.save();
  for(const [i,{x,y,bend}] of flowers.entries()) {
    const extra=i>=FARM.flowers.length;
    const weight=extra?spring+summer*(i%3===0?.82:.21):spring+summer*(i%3?.88:1)+autumn*(i%4===0?.38:.10);
    if(weight<.032)continue;
    g.globalAlpha=weight;
    const offset=Math.round(bend*4),h=5+(summer>.42&&i%3===0?2:0)-Math.round(Math.abs(bend)*3);
    for(let j=1;j<=h;j++)px(g,x+Math.round(offset*(j/h)**2),y-j,stem);
    px(g,x-1,y-2,leaf);px(g,x+1,y-3,leaf);
    const cx=x+offset,cy=y-h,tone=autumn>.52?gold:summer>.58?(i%3===0?violet:warm):[pale,pink,warm,violet][i%4];
    rect(g,cx-1,cy-1,3,1,tone);px(g,cx,cy-2,tone);px(g,cx,cy,tone);
    px(g,cx,cy-1,i%3===0?warm:gold);
  }
  if(winter>.15) {
    g.globalAlpha=winter*.72;
    const snow=farmSeasonTone(dn,'farmSnowSlope');
    for(let i=0;i<flowers.length;i+=4) {
      const {x,y}=flowers[i];
      rect(g,x-2,y,5,1,snow);
    }
  }
  g.restore();
}

function drawFarmSeasonGround(g,dn) {
  const {autumn}=dn.season,winter=dn.snowCover;
  g.save();
  if(autumn>.04) {
    const tones=['br1','ct1','bambooMetalLight','bambooBronze'].map(key=>farmSeasonTone(dn,key));
    g.globalAlpha=autumn*.88;
    for(const [i,[x,y]] of farmAutumnLitter.entries()) {
      if(x>=W||!walkable(x,y))continue;
      rect(g,x,y,1+(i%3===0?2:1),1,tones[i%4]);
      if(i%5===0)px(g,x+1,y+1,tones[i%4]);
    }
  }
  if(winter>.035) {
    const snow=farmSeasonTone(dn,'farmSnow'),frost=farmSeasonTone(dn,'farmSnowSlope');
    g.globalAlpha=winter*.86;
    for(let x=2;x<W;x+=3) {
      const far=farmFarRidge[x]+2+Math.round(Math.sin(x*.46)*2);
      const mid=farmMiddleRidge[x]+1+Math.round(Math.sin(x*.36));
      for(let xx=x;xx<Math.min(x+3,W);xx++) {
        if(far+1<farmMiddleRidge[xx]&&!FARM.casters.some(caster=>caster.own[far*W+xx]))px(g,xx,far,x%4?snow:frost);
        if(mid+1<farmNearRidge[xx]&&x%4!==1&&!FARM.casters.some(caster=>caster.own[mid*W+xx]))px(g,xx,mid,frost);
      }
    }
    for(const [x,y,w,h] of [[10,94,8,2],[57,101,16,2],[101,135,14,2],[157,130,16,2],[239,107,14,2],
      [280,109,20,3],[15,144,18,2],[37,174,24,3],[123,173,19,2],[231,163,20,3],[307,172,18,3]]) {
      const size=snowDriftSize(x,y,winter);
      const radius=Math.round(w*size);
      if(radius<2)continue;
      farmOval(g,x,y,radius,h,frost);
      farmOval(g,x-1,y-1,radius-2,Math.max(1,h-1),snow);
    }
  }
  g.restore();
}

function drawFarmSeasonAir(g,dn,t,snowfall) {
  const {spring,summer,autumn}=dn.season;
  g.save();
  if(summer>.12||spring>.44) {
    const strength=summer*.82+spring*.36;
    const gleam=farmSeasonTone(dn,'farmLeafGlint'),petal=farmSeasonTone(dn,'P');
    g.globalAlpha=strength*(.29+.71*dn.day);
    for(let i=0;i<3;i++) {
      if(i>0&&summer<.34)continue;
      const p=t*.42+i*1.8,x=34+i*99+Math.round(Math.sin(p)*19);
      const y=122+i%2*25+Math.round(Math.sin(p*2.1)*7);
      const flap=Math.sin(t*15+i)>.1?2:1;
      rect(g,x-flap,y,flap,1,i%2?petal:gleam);
      rect(g,x+1,y,flap,1,i%2?petal:gleam);
      px(g,x,y+1,PAL.wd3);
    }
  }
  if(autumn>.035) {
    const tones=['ct1','br1','farmLeafDust'].map(key=>farmSeasonTone(dn,key));
    for(const [i,p] of farmSeasonAir.slice(0,20).entries()) {
      const age=(t*(.052+i%5*.007)+p.y*.012)%1;
      if((i%11+1)*.068>autumn||age>.94)continue;
      const x=288+(p.x%54)-39-age*(18+p.tilt*8)+Math.sin(p.p+t*1.8)*5;
      const y=49+age*110+Math.sin(i)*16;
      g.globalAlpha=autumn*smooth01((1-age)/.20);
      rect(g,x,y,1+(i%2),1,tones[i%3]);
      if(i%3===0)px(g,x+1,y+1,tones[(i+1)%3]);
    }
  }
  if(snowfall>.045) {
    const white=farmSeasonTone(dn,'farmSnow'),soft=farmSeasonTone(dn,'farmSnowSlope');
    for(const [i,p] of farmSeasonAir.entries()) {
      if(i/82>snowfall)break;
      const y=(p.y+t*p.v)%(H+10)-4;
      const x=((p.x-t*(1.4+p.tilt)+Math.sin(t*.83+p.p)*7)%W+W)%W;
      g.globalAlpha=Math.min(1,snowfall*1.35)*(i%3===0?.89:.61);
      rect(g,x,y,1+(i%7===0?1:0),1,i%3===0?white:soft);
      if(i%17===0)px(g,x,y-1,white);
    }
  }
  g.restore();
}
