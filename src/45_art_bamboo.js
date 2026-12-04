'use strict';

const bambooBellX = 65;
const bambooGroundY = 119;
const bambooHallAxis = 252;
const bambooGate = { x: bambooHallAxis-23, y: 88, w: 46, h: 34 };
const bambooTempleLanterns = [bambooHallAxis-35,bambooHallAxis+35];
const bambooHallLanternTop = 79;
const bambooLantern = { x: 148, y: 145 };
const bambooCenser = { x: 107, y: 151 };
const bambooMuyu = { x: 194, y: 161 };

function bambooPolygon(g, points, color) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (const point of points.slice(1)) g.lineTo(...point);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

function bambooProfile(points, x) {
  for (let i = 1; i < points.length; i++) {
    const [a, y0] = points[i - 1], [b, y1] = points[i];
    if (x <= b) return lerp(y0, y1, clamp((x - a) / (b - a), 0, 1));
  }
  return points.at(-1)[1];
}

const bambooRidges = [
  [[0, 78], [29, 66], [42, 65], [76, 81], [107, 79], [133, 63], [147, 59], [178, 69], [206, 83], [251, 65], [281, 56], [320, 73]],
  [[0, 90], [25, 84], [59, 87], [96, 96], [126, 83], [151, 79], [171, 84], [193, 96], [215, 89], [241, 77], [266, 81], [320, 88]],
];

const bambooFarTones = ['bambooRidge', 'bambooHaze', 'bambooFar', 'bambooFar', 'bambooHaze'];
const bambooMidTones = ['bambooMid', 'bambooFar', 'bambooDeep', 'bambooMid', 'bm1'];
const bambooNearTones = ['bambooCulm', 'bambooCulmLight', 'bambooDeep', 'bambooLeaf', 'bambooLeafLight'];

function bambooLeaf(g, x, y, tx, ty, width, color) {
  const dx = tx - x, dy = ty - y, length = Math.hypot(dx, dy) || 1;
  const ox = -dy * width / length, oy = dx * width / length;
  bambooPolygon(g, [[x, y], [x + dx * .42 + ox, y + dy * .42 + oy], [tx, ty],
    [x + dx * .58 - ox * .59, y + dy * .58 - oy * .59]], color);
}

function bambooBranch(g, x, y, direction, length, rise, phase, dark, light, twig) {
  const full = length > 17;
  const arch = length * .18;
  const point = u => [x + direction * length * u, y - rise * u - Math.sin(u * Math.PI * .85) * arch];
  const a=point(.36),b=point(.69),c=point(1);
  townPixelLine(g,x,y,...a,twig);
  townPixelLine(g,...a,...b,twig);
  townPixelLine(g,...b,...c,full?dark:twig);
  for (const [i,u] of (full?[.38,.55,.70,.84,.98]:[.52,.72,.94]).entries()) {
    const [bx,by]=point(u), fluctuation=Math.sin(phase*1.9+i*2.2);
    const s=(i%3===1?1:-1), tier=full?(1.05-u*.29):.53;
    const tx=bx+direction*(4+fluctuation)*tier, ty=by+s*(3.5+fluctuation)*tier;
    townPixelLine(g,bx,by,tx,ty,full?dark:twig);
    for (let j=0;j<(full?4:3);j++) {
      const drop=(j-1)*3.7+fluctuation*2+s*2+u*3;
      const reach=(10-j*1.2+Math.sin(phase+i+j)*1.2)*tier;
      const rootX=tx-direction*j*.8*tier, rootY=ty+s*j*.42;
      bambooLeaf(g,rootX,rootY,rootX+direction*reach,rootY+drop*tier,
        (j%3===0?1.37:1.09)*tier,j%3===0?light:dark);
    }
  }
}

function bambooCulm(g, stalk, tones, sway = 0) {
  const { x, w, lean, phase, branches } = stalk;
  const top=Math.round(stalk.top),base=Math.round(stalk.base);
  const [body, hi, shade, leaf, leafLight] = tones.map(key => PAL[key]);
  const height = base - top;
  const stem = y => x + (lean + sway) * ((base - y) / height) ** 1.83;
  const nodes=[];
  let next=top+7+Math.round(phase);
  while(next<base-5) {
    nodes.push(next);
    const fromTip=(next-top)/height;
    next+=Math.round(lerp(12+2*w,22+w,Math.sin(fromTip*Math.PI))+
      Math.sin(phase+nodes.length*2.3)*2.1);
  }
  const joints=new Set(nodes);
  for (let y = Math.max(0, top); y <= Math.min(H - 1, base); y++) {
    const span = Math.max(1,Math.round(w*lerp(.42,1,smooth01((y-top)/(height*.58)))));
    const xx = Math.round(stem(y));
    rect(g, xx, y, span, 1, body);
    if (span > 1) px(g, xx, y, hi);
    if (span > 2) px(g, xx + span - 1, y, shade);
    if (joints.has(y)) {
      rect(g, xx - (span > 2 ? 1 : 0), y, span + (span > 2 ? 2 : 0), 1, shade);
    } else if (span>2&&joints.has(y-1)) {
      rect(g,xx,y,2,1,hi);
    }
  }
  for (const [i,y] of nodes.filter(y=>y>=-14&&y<base-height*.26).slice(0,branches).entries()) {
    const form=Math.sin(phase*2.1+i*2.7);
    const direction=form>=0?1:-1;
    const lower=smooth01((y-top)/(height*.77));
    if(lower>.6&&form<-.18)continue;
    const spread=(9+w*2.9+(form+1)*5)*lerp(1.11,.72,lower);
    bambooBranch(g,stem(y),y,direction,spread,spread*.21+form*3,phase+i,leaf,leafLight,shade);
    if(w>=2&&form<.8) {
      bambooBranch(g,stem(y)+Math.min(w-1,2),y,-direction,spread*.70,spread*.24,phase-i,leaf,leafLight,shade);
    }
    if(w>=4&&y<67&&i%2===0) {
      const bx=stem(y)+direction*spread*.44,by=y-4;
      bambooBranch(g,bx,by,direction,spread*.75,-3,phase+3*i,leaf,leafLight,shade);
    }
  }
  if(stalk.id) {
    rect(g,x-1,base-1,w+2,2,shade);
    rect(g,x,base-2,Math.max(1,w-1),2,body);
    px(g,x-2,base,shade);px(g,x+w+1,base,shade);
    px(g,x+2,base+1,PAL.bambooGrass);
  }
}

const bambooFrontStalks = [
  { id: 'edgeBamboo1', x: 3, w: 5, top: -21, base: 142, lean: 12, phase: 3, branches: 6 },
  { id: 'edgeBamboo2', x: 18, w: 3, top: -7, base: 136, lean: -8, phase: 5, branches: 6 },
  { id: 'courtBamboo1', x: 115, w: 4, top: -6, base: 128, lean: -9, phase: 7, branches: 5 },
  { id: 'courtBamboo2', x: 123, w: 5, top: -24, base: 133, lean: 6, phase: 4, branches: 5 },
  { id: 'courtBamboo3', x: 132, w: 3, top: -17, base: 130, lean: 10, phase: 1, branches: 5 },
  { id: 'courtBamboo4', x: 160, w: 3, top: -11, base: 126, lean: -9, phase: 7, branches: 5 },
  { id: 'courtBamboo5', x: 168, w: 5, top: -17, base: 134, lean: -4, phase: 3, branches: 6 },
  { id: 'courtBamboo6', x: 179, w: 3, top: -3, base: 131, lean: 12, phase: 0, branches: 5 },
  { id: 'edgeBamboo3', x: 312, w: 4, top: -23, base: 148, lean: -8, phase: 7, branches: 6 },
  { id: 'edgeBamboo4', x: 318, w: 6, top: -14, base: 166, lean: 4, phase: 4, branches: 6 },
];

const bambooMidStalks=(()=>{
  const R=seeded(6318);
  return [
    [-2,5,125,3,10], [12,20,127,2,-8], [24,14,121,2,6], [43,7,122,3,10],
    [76,27,119,2,-12], [91,16,124,3,-9], [105,22,125,3,6], [119,30,126,2,-10],
    [133,15,125,3,12], [141,8,122,2,-14], [146,39,118,2,4], [151,17,120,2,12],
    [158,30,125,3,-13], [174,18,122,3,5], [186,13,121,3,10], [202,21,126,2,-8],
    [223,10,117,2,8], [241,8,115,2,12], [270,17,121,3,-8], [296,12,126,3,-2], [309,25,130,3,5],
  ].map(([x,top,base,w,lean])=>({x,top:top-48,base,w,lean,phase:R()*10,branches:6}));
})();

function drawBambooBackdrop(g) {
  for (const [i, ridge] of bambooRidges.entries()) {
    for (let x = 0; x < W; x++) {
      const y = Math.round(bambooProfile(ridge, x));
      rect(g, x, y, 1, bambooGroundY + 10 - y, i ? PAL.bambooRidge : PAL.bambooHaze);
    }
  }
  const canopy=seeded(9208);
  for (const [cx,cy,spread,tonal] of [[12,66,30,0],[45,74,39,1],[96,83,30,0],[126,58,27,0],
    [154,76,31,1],[187,56,29,0],[213,89,38,1],[256,71,34,0],[301,59,31,1]]) {
    for (let i=0;i<11;i++) {
      const x=cx+Math.round((canopy()-.5)*spread*2);
      const y=cy+Math.round((canopy()-.5)*29)+i*.7;
      const rx=5+Math.round(canopy()*12),ry=2+Math.round(canopy()*5);
      gardenClump(g,x,Math.round(y),rx,ry,i+cx,tonal&&i%4!==0?PAL.bambooFar:PAL.bambooRidge);
    }
  }
  for(let x=5;x<W;x+=8+Math.round(canopy()*13)) {
    const y=104+Math.round(canopy()*14);
    const rx=7+Math.round(canopy()*11),ry=3+Math.round(canopy()*4);
    gardenClump(g,x,y,rx,ry,x,PAL.bambooRidge);
    gardenClump(g,x-4,y+4,rx-2,ry-1,x*.7,PAL.bambooFar);
  }
  const R = seeded(5499);
  for (const [center, n, spread, top, base] of [[7,19,38,24,108],[54,15,24,33,115],[86,14,38,40,109],[137,21,28,34,116],
    [171,17,25,41,118],[202,16,38,27,113],[277,19,49,27,108],[314,9,22,30,116]]) {
    for (let i = 0; i < n; i++) {
      const x = center + (R() - .5) * spread * 2;
      bambooCulm(g, {x, w: 1, top: top - 66 + R() * 23, base: base + R() * 13, lean: (R() - .5) * 19,
        phase: R() * 14, branches: 5}, bambooFarTones);
    }
  }
  for(const stalk of bambooMidStalks)bambooCulm(g,stalk,bambooMidTones);
  drawBambooStoneTower(g);
  for(const [x,y,w,phase] of [[14,93,20,1],[39,103,17,3],[113,89,23,6],[128,101,16,1.7],
    [143,107,19,3],[173,92,23,4],[185,79,19,5],[202,108,16,2.4],[307,83,19,3]]) {
    const d=x%2?1:-1;
    bambooBranch(g,x,y,d,w,7,phase,PAL.bambooMid,PAL.bm1,PAL.bambooFar);
    bambooBranch(g,x,y,-d,w*.8,3,phase+2,PAL.bambooFar,PAL.bm1,PAL.bambooFar);
  }
  for (const [x,y,rx,dir] of [[19,120,21,1],[94,120,15,1],[121,122,15,-1],[174,119,23,1],[207,122,20,-1],[314,118,16,-1]]) {
    flat(g,x,y+2,rx,4,PAL.bambooFar);
    bambooBranch(g,x,y+3,dir,rx,8,x,PAL.bambooMid,PAL.bambooLeafLight,PAL.bambooDeep);
    bambooBranch(g,x,y+3,-dir,rx*.72,4,y,PAL.bambooMid,PAL.bm1,PAL.bambooDeep);
  }
}

const bambooCourtEdge = [[0,123],[43,123],[74,119],[109,121],[144,117],[178,122],[218,122],[265,116],[320,121]];
const bambooFlagstonePath = [[119,181],[207,181],[225,173],[232,163],[257,156],[287,153],[273,147],[230,147],
  [223,150],[199,155],[175,157],[149,159],[131,165]];

function bambooFern(g,x,y,size) {
  for (let i = -2; i <= 2; i++) {
    const tx=x+i*size*.52, ty=y-size*(1-Math.abs(i)*.20);
    townPixelLine(g,x,y,tx,ty,i%2?PAL.bambooMid:PAL.bambooLeaf);
    for (const t of [.49,.72]) {
      const lx=lerp(x,tx,t), ly=lerp(y,ty,t);
      bambooLeaf(g,lx,ly,lx-2.4,ly-2, .62,PAL.bambooLeaf);
      bambooLeaf(g,lx,ly,lx+2.6,ly-2, .62,PAL.bambooLeafLight);
    }
  }
}

function bambooRock(g,x,y,w,h,moss) {
  flat(g,x+1,y+1,w+1,2,PAL.bambooSoil);
  bambooPolygon(g, [[x-w,y],[x-w+1,y-h/2],[x-w*.44,y-h],[x+w*.31,y-h-1],
    [x+w*.76,y-h*.59],[x+w,y-1],[x+w*.55,y+1],[x-w*.45,y+1]], PAL.bambooStoneShade);
  bambooPolygon(g, [[x-w+1,y-h/2],[x-w*.44,y-h],[x+w*.31,y-h-1],[x+w*.72,y-h*.54],[x+w*.08,y-h*.32]], PAL.seasonRockSide);
  bambooPolygon(g,[[x-w*.60,y-h*.81],[x-w*.44,y-h],[x+w*.31,y-h-1],[x+w*.62,y-h*.66],
    [x+w*.21,y-h*.58],[x-w*.18,y-h*.68]],PAL.seasonRockTop);
  if (moss) rect(g,x-Math.round(w*.55),y-1,Math.max(2,Math.round(w*.68)),1,PAL.bambooMoss);
}

function drawBambooRootBeds(g) {
  const p=PAL;
  for(const {x,w,base} of bambooMidStalks) {
    const edge=Math.round(bambooProfile(bambooCourtEdge,x));
    if(base<=edge||bambooPondHit(Math.round(x),base))continue;
    flat(g,x,base,w+4,2,p.bambooGrass);
    rect(g,x,edge,w,base-edge+1,p.bambooMid);
    if(w>1)rect(g,x,edge,1,base-edge,p.bambooFar);
    rect(g,x-1,base,w+2,1,p.bambooLeaf);
    px(g,x+w+1,base+1,p.bambooSoil);
  }
  for(const {x,w,base,phase} of bambooFrontStalks) {
    const radius=w+5;
    flat(g,x+2,base+1,radius,3,p.bambooGrass);
    flat(g,x+1,base+1,radius-2,2,p.bambooLeaf);
    flat(g,x+2,base,radius-3,1,p.bambooPatina);
    townPixelLine(g,x+2,base,x+w+4,base+2,p.bambooGrass);
    townPixelLine(g,x+1,base,x-4,base+2,p.bambooGrass);
    for(let i=-3;i<=4;i++) {
      const dx=Math.round(Math.sin(i*2.3+phase)*radius),y=base+Math.round(Math.sin(i+phase)*2);
      if(Math.abs(dx)<w*.6)continue;
      rect(g,x+2+dx,y,1+(i%3===0?1:0),1,i%3?p.bambooMoss:p.bambooPathShade);
    }
    for(const dir of [-1,1]) {
      const xx=dir<0?x-3:x+w+1;
      townPixelLine(g,xx,base+1,xx+dir*2,base-2,p.bambooLeaf);
      px(g,xx+dir,base-2,p.bambooLeafLight);
    }
  }
}

function drawBambooShoots(g) {
  const p=PAL;
  for(const [x,y,h] of [[10,134,8],[110,139,8],[137,138,11],[143,141,7],[174,140,9],[181,142,6],[309,156,10]]) {
    const w=Math.max(2,Math.round(h*.30));
    flat(g,x,y+1,w+3,2,p.bambooGrass);
    const tip=x+(x%2?1:-1);
    bambooPolygon(g,[[x-w,y],[x-w,y-3],[x-2,y-h*.68],[tip,y-h],[x+2,y-h*.59],
      [x+w,y-3],[x+w-1,y+1]],p.bambooWoodDark);
    bambooPolygon(g,[[x-w+1,y-1],[x-w+1,y-3],[x-1,y-h*.66],[tip,y-h+1],
      [x+1,y-h*.56],[x+w-1,y-3],[x+w-2,y]],p.bambooBronze);
    townPixelLine(g,x-w+1,y-3,x+w-1,y-4,p.bambooPatina);
    townPixelLine(g,x-2,y-5,x+1,y-6,p.bambooMetalLight);
    px(g,tip,y-h+1,p.bambooLeaf);px(g,x-1,y-2,p.bambooMetalLight);
    px(g,x+w,y,p.bambooSoil);
  }
}

function drawBambooGround(g) {
  for (let x=0;x<W;x++) {
    const y=Math.round(bambooProfile(bambooCourtEdge,x));
    rect(g,x,y,1,H-y,PAL.bambooSoil);
    rect(g,x,y,1,3,PAL.bambooMid);
    px(g,x,y+3,PAL.bambooGrass);
  }
  for (const [x,y,rx,ry] of [[32,139,46,11],[107,135,39,9],[169,147,35,8],[297,160,39,13],[104,170,30,10],[228,174,33,8]]) {
    flat(g,x,y,rx,ry,PAL.bambooGrass);
    flat(g,x-6,y+2,Math.round(rx*.54),Math.max(1,ry-4),PAL.bambooSoil);
  }
  bambooPolygon(g, [[68,136],[84,132],[102,136],[119,143],[151,152],[192,151],[224,147],[251,147],
    [271,156],[235,162],[205,163],[163,163],[124,155],[93,146]], PAL.bambooPathShade);
  bambooPolygon(g, bambooFlagstonePath, PAL.bambooPathShade);
  bambooPolygon(g, [[130,179],[202,179],[221,172],[229,161],[257,154],[278,152],[273,149],[233,149],
    [224,152],[199,157],[176,159],[150,162],[136,168]], PAL.bambooPath);
  for(const [x,y,w,h] of [[145,172,9,3],[166,167,10,4],[190,175,11,4],[207,165,9,3],[224,159,8,2],
    [236,157,7,2],[258,153,6,2],[138,151,8,2],[115,145,7,2],[94,140,6,2]]) {
    bambooRock(g,x,y,w,h,false);
  }
  const R=seeded(414);
  for (const [x,y,rx] of [[92,158,12],[115,164,13],[142,135,17],[167,139,13],[187,145,12],[216,147,13],
    [105,179,23],[277,172,22],[306,162,12],[315,178,19]]) {
    for(let i=0;i<17;i++) {
      const dx=(R()-.5)*rx*2, yy=y+Math.round((R()-.5)*7);
      const xx=Math.round(x+dx);
      rect(g,xx,yy,1+Math.round(R()*2),1,i%3?PAL.bambooMoss:PAL.bambooGrass);
    }
  }
  for (const [x,y,s] of [[14,135,8],[33,136,6],[75,139,7],[91,156,5],[113,174,6],[135,138,6],
    [161,138,7],[181,144,7],[203,142,7],[281,170,7],[305,155,9],[313,172,7]]) bambooFern(g,x,y,s);
  drawBambooRootBeds(g);
  drawBambooShoots(g);
  for (const [x,y] of [[93,171],[101,165],[120,174],[168,145],[177,139],[207,153],[281,168],[295,162]]) {
    townPixelLine(g,x-1,y+2,x,y-2,PAL.bambooLeaf);
    px(g,x-1,y-2,PAL.rg7);px(g,x+1,y-2,PAL.rg7);px(g,x,y-3,PAL.frm);px(g,x,y-2,PAL.br1);
  }
}

const bambooHallRoof = {
  top: [[0,44],[17,44],[24,49],[35,56],[48,62],[56,65],[62,65],[65,62]],
  eave: [[0,76],[23,76],[40,75],[53,72],[60,68],[65,63]],
};
const bambooPavilionRoof = {
  top: [[19,72],[28,73],[42,65],[51,56],[76,56],[85,61],[98,70],[111,72]],
  eave: [[19,73],[26,77],[42,79],[88,79],[107,77],[111,73]],
  ridge: [49,78,55],
};

const bambooSnowRoofs = [
  {roof:bambooHallRoof,left:bambooHallAxis-65,right:Math.min(W-1,bambooHallAxis+65),localX:x=>Math.abs(x-bambooHallAxis),
    crest:[bambooHallAxis-18,bambooHallAxis+18,41],start:43,end:77},
  {roof:bambooPavilionRoof,left:19,right:111,localX:x=>x,
    crest:bambooPavilionRoof.ridge,start:54,end:80},
];

const bambooRoofSnowLayer = makeCanvas(W,82);
let bambooRoofSnowCover = -1;

function drawBambooRoofSnow(g,cover) {
  if(cover<.055)return;
  if(cover!==bambooRoofSnowCover) {
    bambooRoofSnowCover=cover;
    const layer=bambooRoofSnowLayer.g;
    layer.clearRect(0,0,W,bambooRoofSnowLayer.c.height);
    paintBambooRoofSnow(layer,cover);
  }
  g.drawImage(bambooRoofSnowLayer.c,0,0);
}

function paintBambooRoofSnow(g,cover) {
  for(const {roof,left,right,localX,crest,start,end} of bambooSnowRoofs) {
    const front=lerp(start,end,cover);
    for(let x=left;x<=right;x++) {
      const u=localX(x), top=Math.round(bambooProfile(roof.top,u)), eave=Math.round(bambooProfile(roof.eave,u));
      const ripple=(Math.sin(x*.19)*1.35+Math.sin(x*.51)*.64)*(1-cover*.7);
      const snowEdge=Math.min(eave,Math.floor(front+ripple));
      if(snowEdge<top)continue;
      const shaded=roof===bambooHallRoof?x>bambooHallAxis+24:x>81;
      rect(g,x,top,1,snowEdge-top+1,shaded?PAL.farmSnowSlope:PAL.farmSnow);
      if(!shaded)for(let y=top+3;y<snowEdge;y+=6) {
        if((x+y)%8<4)px(g,x,y,PAL.farmSnowSlope);
      }
      px(g,x,snowEdge,PAL.farmSnowRim);
      if(snowEdge>=top+2 && x%7<5)px(g,x,top-1,PAL.farmSnow);
    }
    const [a,b,y]=crest;
    const spread=Math.round((b-a+1)*smooth01((cover-.02)/.46));
    if(spread>0) {
      const x=Math.round((a+b-spread+1)/2);
      seasonSnowLedge(g,x,y-2,spread,3,1,PAL.farmSnow,PAL.farmSnowSlope);
    }
    if(cover>.72 && roof===bambooHallRoof) {
      for(const x of [bambooHallAxis-22,bambooHallAxis+22])rect(g,x-1,37,3,1,PAL.farmSnowSlope);
    }
  }
}

function drawBambooTileRoof(g, {top,eave,ridge}) {
  const roofLeft=top[0][0], roofRight=top.at(-1)[0];
  for(let x=roofLeft;x<=roofRight;x++) {
    const a=Math.round(bambooProfile(top,x)), b=Math.round(bambooProfile(eave,x));
    const depth=b-a;
    for(let y=a;y<=b;y++) {
      const row=y-a, end=b-y;
      const band=Math.floor(row/(depth>22?5:4));
      const seam=(x+((band%2)*4)+Math.floor((x-245)*row*.005))%9===0;
      const color=end<2||seam?PAL.bambooRoofEdge:row===0||row%4===1?PAL.bambooRoofLight:PAL.bambooRoof;
      px(g,x,y,color);
    }
    if (depth>3&&x%5===0)px(g,x,b-2,PAL.bambooRoofLight);
  }
  const [left,right,y]=ridge;
  bambooPolygon(g,[[left-7,y-4],[left-2,y-2],[right+2,y-2],[right+6,y-4],
    [right+3,y+1],[right,y+2],[left,y+2],[left-4,y]],PAL.bambooRoofEdge);
  rect(g,left+1,y-1,right-left-1,1,PAL.bambooRoofLight);
  for(const x of [left-3,right+2]) {
    px(g,x,y-3,PAL.bambooRoofLight);
    rect(g,x-2,y-2,4,1,PAL.bambooRoofEdge);
  }
}

function bambooColumn(g,x,y,h,w=4) {
  rect(g,x,y,w,h,PAL.bambooWoodDark);
  rect(g,x+1,y,w-2,h,PAL.bambooWood);
  rect(g,x+1,y+1,1,h-3,PAL.bambooWoodLight);
  rect(g,x-1,y+h-3,w+2,3,PAL.bambooStoneShade);
  rect(g,x-1,y+h-3,w+2,1,PAL.bambooStone);
}

function drawBambooPavilion(g) {
  bambooPolygon(g,[[22,126],[34,121],[96,121],[110,127],[103,134],[22,134]],PAL.bambooStoneShade);
  bambooPolygon(g,[[23,126],[35,121],[97,121],[108,126],[101,130],[25,130]],PAL.bambooStone);
  townPixelLine(g,24,127,105,127,PAL.bambooStoneLight);
  rect(g,27,132,77,2,PAL.bambooStoneShade);
  for(const x of [29,54,86,100])rect(g,x,131,1,2,PAL.bambooSoil);
  rect(g,32,82,4,43,PAL.bambooWoodDark);
  rect(g,94,80,4,43,PAL.bambooWoodDark);
  rect(g,30,80,68,4,PAL.bambooWoodDark);
  bambooColumn(g,27,79,50,5);
  bambooColumn(g,99,79,50,5);
  rect(g,25,77,82,4,PAL.bambooWoodDark);
  rect(g,27,79,78,1,PAL.bambooWoodLight);
  for(const x of [29,96]) {
    rect(g,x,82,8,2,PAL.bambooWoodDark);
    townPixelLine(g,x+4,83,x+2,90,PAL.bambooWood);
  }
  drawBambooTileRoof(g,bambooPavilionRoof);
}

function drawBambooPaperLantern(g,x,y,lit=false) {
  rect(g,x,y,1,5,PAL.bambooWoodDark);
  bambooPolygon(g,[[x-2,y+4],[x+3,y+4],[x+5,y+7],[x+4,y+11],[x+2,y+13],
    [x-2,y+13],[x-4,y+11],[x-5,y+7]],PAL.rg8);
  rect(g,x-3,y+6,7,5,lit?PAL.e:PAL.rg1);
  rect(g,x-2,y+5,4,6,lit?PAL.y:PAL.ct1);
  rect(g,x,y+6,1,5,lit?PAL.f:PAL.bambooWoodLight);
  rect(g,x-2,y+4,5,1,PAL.bambooMetalLight);
  rect(g,x-2,y+12,5,1,PAL.bambooWoodDark);
  rect(g,x,y+13,1,3,PAL.br1);
}

function drawBambooHallRoof(g) {
  const {top,eave}=bambooHallRoof,p=PAL,center=bambooHallAxis;
  for(let x=center-65;x<=center+65;x++) {
    const distance=Math.abs(x-center);
    const ridge=Math.round(bambooProfile(top,distance)),edge=Math.round(bambooProfile(eave,distance));
    for(let y=ridge;y<=edge;y++) {
      const depth=edge-y,course=Math.floor(depth/5);
      const tile=(distance+course%2*3)%7;
      const hip=distance>17+(y-44)*1.11;
      const seam=tile===0&&depth%5!==4;
      let color=hip?p.seasonRoofShade:p.bambooRoof;
      if(depth<=1||seam)color=p.bambooRoofEdge;
      else if(depth%5===2&&tile<5)color=hip?p.bambooRoof:p.seasonRoofShade;
      else if(y===ridge||depth%5===3&&tile===2)color=p.bambooRoofLight;
      px(g,x,y,color);
    }
    if(distance%4===2)px(g,x,edge+1,p.bambooRoofLight);
  }
  for(const dir of [-1,1]) {
    townPixelLine(g,center+dir*18,44,center+dir*30,55,p.bambooRoofEdge);
    townPixelLine(g,center+dir*30,55,center+dir*50,72,p.bambooRoofEdge);
    townPixelLine(g,center+dir*19,44,center+dir*49,72,p.bambooRoofLight);
    const tip=center+dir*64;
    townPixelLine(g,tip,61,tip-dir*5,66,p.bambooRoofEdge);
    px(g,tip,62,p.bambooRoofLight);
    const crest=center+dir*18;
    bambooPolygon(g,[[crest-dir*3,43],[crest-dir,41],[crest+dir*2,38],[crest+dir*4,37],
      [crest+dir*4,41],[crest+dir*2,45]],p.bambooRoofEdge);
    px(g,crest+dir*3,38,p.bambooRoofLight);
  }
  rect(g,center-18,41,37,3,p.bambooRoofEdge);
  rect(g,center-16,41,33,1,p.bambooRoofLight);
  rect(g,center-16,44,33,1,p.bambooRoof);
}

function drawBambooHallDoors(g,lit=false) {
  const {x,y,w,h}=bambooGate;
  const shade=PAL.bambooWoodDark,glaze=lit?PAL.bambooMetalLight:PAL.bambooPatina;
  rect(g,x-2,y-3,w+4,h+3,shade);
  rect(g,x,y-1,w,h+1,PAL.dk2);
  for(const left of [x+2,x+13,x+25,x+36]) {
    rect(g,left,y+1,9,h-2,PAL.rg8);
    rect(g,left,y+1,1,h-3,PAL.bambooWood);
    rect(g,left+2,y+3,6,h-13,glaze);
    for(let r=4;r<h-10;r+=4) {
      rect(g,left+2,y+r,6,1,shade);
      px(g,left+(r%8===4?4:6),y+r+1,shade);
    }
    rect(g,left+4,y+3,1,h-13,shade);
    rect(g,left+2,y+h-8,6,5,PAL.ct2);
    rect(g,left+2,y+h-8,5,1,PAL.bambooWood);
  }
  for(const off of [20,25]) {
    px(g,x+off,y+18,PAL.bambooMetalLight);
    px(g,x+off,y+20,PAL.bambooBronze);
  }
}

function drawBambooTemple(g) {
  const p=PAL;
  const x0=bambooHallAxis-49,width=99;
  rect(g,x0,73,width,51,p.bambooWoodDark);
  rect(g,x0+3,86,width-6,36,p.bambooPlaster);
  rect(g,x0+3,106,width-6,16,p.bambooWood);
  rect(g,x0+3,106,width-6,2,p.bambooWoodDark);
  for(const x of [bambooHallAxis-43,bambooHallAxis+30]) {
    rect(g,x,92,14,23,p.bambooWoodDark);
    rect(g,x+1,94,12,15,p.bambooBronze);
    for(let j=3;j<13;j+=4)rect(g,x+j,94,1,15,p.bambooWoodDark);
    for(let y=97;y<110;y+=4)rect(g,x+1,y,12,1,p.bambooWoodDark);
    rect(g,x-1,110,16,2,p.bambooWoodLight);
    rect(g,x+2,114,10,3,p.ct2);
  }
  drawBambooHallDoors(g);
  rect(g,bambooHallAxis-28,122,57,3,p.bambooStoneShade);
  rect(g,bambooHallAxis-26,122,53,1,p.bambooStoneLight);
  for(const x of [bambooHallAxis-48,bambooHallAxis-27,bambooHallAxis+23,bambooHallAxis+44]) {
    rect(g,x,80,5,41,p.rg8);
    rect(g,x+1,82,3,38,p.ct2);
    rect(g,x+1,84,1,34,p.bambooWoodLight);
    rect(g,x-1,119,7,5,p.bambooStoneShade);
    rect(g,x,119,5,1,p.bambooStoneLight);
  }
  rect(g,x0-3,74,width+6,11,p.bambooWoodDark);
  rect(g,x0,77,width,3,p.bambooDeep);
  rect(g,x0,84,width,1,p.bambooWood);
  for(const x of [-43,-27,-14,0,14,27,43].map(offset=>bambooHallAxis+offset)) {
    rect(g,x-4,76,9,3,p.bambooWoodDark);
    rect(g,x-3,78,7,1,p.bambooWoodLight);
    rect(g,x-2,80,5,2,p.bambooLeaf);
    rect(g,x-1,81,3,1,p.bambooMetalLight);
    rect(g,x,83,2,2,p.rg8);
  }
  drawBambooHallRoof(g);
  rect(g,bambooHallAxis-18,78,37,9,p.dk2);
  outlineRect(g,bambooHallAxis-18,78,37,9,p.bambooMetalLight);
  for(const [dx,marks] of [[-14,[17,10,31,10,10]],[-6,[10,31,10,27,10]],
    [2,[18,11,29,11,17]],[10,[28,23,21,20,23]]]) {
    for(const [j,bits] of marks.entries())for(let k=0;k<5;k++) {
      if(bits&(1<<(4-k)))px(g,bambooHallAxis+dx+k,80+j,(j+k)%5?p.bambooMetalLight:p.br1);
    }
  }
  for(const x of bambooTempleLanterns)drawBambooPaperLantern(g,x,bambooHallLanternTop);
}

const bambooSteps = [[28,125],[30,130],[33,135],[36,141],[40,147]];

function drawBambooTempleBase(g) {
  const c=bambooHallAxis;
  bambooPolygon(g,[[c-63,130],[c-54,122],[c+54,122],[c+63,130],[c+62,141],[c-62,141]],PAL.bambooStoneShade);
  bambooPolygon(g,[[c-63,130],[c-54,122],[c+54,122],[c+63,130]],PAL.seasonStep);
  rect(g,c-62,130,125,1,PAL.seasonStepLight);
  rect(g,c-62,134,125,2,PAL.bambooStone);
  for(const x of [-58,-46,-35,35,46,58].map(offset=>c+offset)) {
    rect(g,x,135,1,5,PAL.bambooSoil);
    rect(g,x+2,139,4,1,PAL.bambooMoss);
  }
  for(const [i,[half,y]] of bambooSteps.entries()) {
    const left=c-half,right=c+half,nextY=bambooSteps[i+1]?.[1]??152;
    const noseL=left-1,noseR=right+1;
    bambooPolygon(g,[[left,y],[right,y],[noseR,nextY-2],[noseL,nextY-2]],PAL.seasonStep);
    rect(g,noseL,nextY-2,noseR-noseL+1,1,PAL.seasonStepLight);
    rect(g,noseL,nextY-1,noseR-noseL+1,1,PAL.seasonStepShade);
    for(const off of [15,36,55])px(g,left+off+(i%2)*4,nextY-4,PAL.seasonStepShade);
  }
  bambooPolygon(g,[[c-42,153],[c-38,151],[c+38,151],[c+44,154],[c+40,157],[c-43,157]],PAL.bambooSoil);
  rect(g,c-38,152,77,1,PAL.seasonStepLight);
  rect(g,c-42,153,85,2,PAL.seasonStep);
}

function drawBambooStairCheek(g,right) {
  const dir=right?1:-1,far=bambooHallAxis+dir*33,near=bambooHallAxis+dir*44,y0=123,y1=151;
  bambooPolygon(g,[[far-3,y0],[far+3,y0],[near+4,y1],[near-4,y1]],PAL.bambooStoneShade);
  bambooPolygon(g,[[far-3,y0-1],[far+3,y0-1],[near+4,y1-1],[near-4,y1-1]],PAL.bambooStone);
  townPixelLine(g,far-dir,y0-1,near-dir,y1-1,PAL.bambooStoneLight);
  for (const [x,y,w] of [[far,y0,5],[near,y1,7]]) {
    rect(g,x-(w>>1),y-6,w,7,PAL.bambooStoneShade);
    rect(g,x-(w>>1),y-6,w,1,PAL.bambooStoneLight);
    rect(g,x-(w>>1)+1,y-5,2,5,PAL.bambooStone);
    px(g,x-2,y,PAL.bambooMoss);
  }
}

function drawBambooCenser(g,contact=false) {
  const {x,y}=bambooCenser;
  if(contact)flat(g,x+1,y,12,2,PAL.bambooGrass);
  bambooPolygon(g,[[x-9,y-3],[x-6,y-6],[x+6,y-6],[x+9,y-3],[x+7,y],[x-7,y]],PAL.bambooStoneShade);
  rect(g,x-6,y-5,12,1,PAL.bambooStoneLight);
  rect(g,x-6,y-7,2,3,PAL.bambooBronze);rect(g,x+4,y-7,2,3,PAL.bambooBronze);
  bambooPolygon(g,[[x-9,y-14],[x+8,y-14],[x+6,y-8],[x+3,y-6],[x-5,y-6],[x-8,y-9]],PAL.bambooPatina);
  rect(g,x-7,y-12,12,3,PAL.bambooBronze);rect(g,x-6,y-11,4,1,PAL.bambooMetalLight);
  rect(g,x-10,y-15,20,2,PAL.bambooMetalLight);
  rect(g,x-7,y-15,14,1,PAL.bambooWoodDark);
  for(const [dx,h] of [[-3,7],[1,9],[4,6]]) rect(g,x+dx,y-14-h,1,h,PAL.wd1);
}

function drawBambooMuyu(g,contact=false) {
  const {x,y}=bambooMuyu;
  if(contact)flat(g,x,y,14,2,PAL.bambooGrass);
  rect(g,x-9,y-5,3,5,PAL.bambooWoodDark);rect(g,x+6,y-5,3,5,PAL.bambooWoodDark);
  bambooPolygon(g,[[x-11,y-6],[x-8,y-9],[x+8,y-9],[x+11,y-6],[x+10,y-4],[x-10,y-4]],PAL.bambooWood);
  rect(g,x-9,y-6,18,1,PAL.bambooWoodLight);
  flat(g,x,y-10,8,2,PAL.rg8);
  bambooPolygon(g,[[x-7,y-11],[x-6,y-15],[x-1,y-17],[x+4,y-16],[x+7,y-13],
    [x+4,y-10],[x-4,y-10]],PAL.bambooWoodDark);
  rect(g,x-4,y-15,7,3,PAL.bambooWood);px(g,x-3,y-15,PAL.bambooWoodLight);
  rect(g,x+1,y-12,5,1,PAL.dk2);
}
