'use strict';

const laundryFixtures=[[18,79],[116,83],[220,82]];
const laundryWindow=[8,27,53,116], laundryEntry=[65,27,39,118];
const laundryFloorY=149;
const laundrySkyline=[[5,61,17,0],[26,50,18,1],[43,72,19,0],[62,52,22,1],[87,59,21,0]];
const laundryMachines=[
  {id:'drum',x:116,kind:'wash'},
  {id:'spin',x:161,kind:'spin'},
  {id:'dryer',x:206,kind:'dry'},
];

function laundryFacet(g,points,color) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (let i=1;i<points.length;i++) g.lineTo(...points[i]);
  g.closePath();
  g.fillStyle=color;
  g.fill();
}

function laundryInBox(x,y,[left,top,w,h]) {
  return x>=left&&x<left+w&&y>=top&&y<top+h;
}

function drawLaundryRoom(g,R) {
  const p=PAL;
  rect(g,0,0,W,150,p.washPorcelain);
  rect(g,0,0,W,17,p.trCream);
  rect(g,0,15,W,1,p.washGrout);
  rect(g,0,16,W,2,p.washTile);
  for (let y=18;y<102;y+=12) {
    for (let x=-13+((y-18)/12%2)*13;x<W;x+=26) {
      rect(g,x,y,26,12,p.washGrout);
      rect(g,x+1,y+1,25,11,R()<.2?p.washPorcelain:p.washTile);
      rect(g,x+2,y+2,23,1,p.trCream);
    }
  }
  rect(g,0,100,W,49,p.washMintDeep);
  for (let x=0;x<W;x+=11) {
    rect(g,x,106,10,39,p.washMint);
    rect(g,x+1,109,1,32,p.washMintPale);
  }
  rect(g,0,100,W,3,p.washInk);
  rect(g,0,100,W,1,p.washMintPale);
  rect(g,0,145,W,4,p.washInk);
  rect(g,0,145,W,1,p.washMintDeep);
  rect(g,0,laundryFloorY,W,H-laundryFloorY,p.washGrout);
  const bands=[150,154,160,167,176,180];
  const floorX=(x,y)=>Math.round(160+(x-160)*(y-72)/108);
  for (let row=0;row<bands.length-1;row++) {
    const y=bands[row], end=bands[row+1];
    for (let x=-124,n=0;x<444;x+=26,n++) {
      const tone=(n+row)%2 ? p.washFloor : p.washFloorLight;
      laundryFacet(g,[[floorX(x,y),y],[floorX(x+26,y),y],[floorX(x+26,end),end],[floorX(x,end),end]],tone);
      townPixelLine(g,floorX(x,y),y,floorX(x,end),end,p.washGrout);
    }
    rect(g,0,y,W,1,p.washGrout);
  }
  laundryFacet(g,[[108,150],[248,150],[253,157],[104,157]],p.washInk);
  laundryFacet(g,[[110,151],[247,151],[249,155],[107,155]],p.washMintDeep);
  for(let x=112;x<249;x+=5) px(g,x,153,p.washMintPale);
  for (const [x,w] of laundryFixtures) {
    rect(g,x-3,6,w+6,7,p.washSteelDark);
    rect(g,x-1,6,w+2,1,p.washSteelLight);
    rect(g,x-1,8,w+2,3,p.washSteel);
    rect(g,x+1,9,w-2,2,p.washPorcelain);
    px(g,x-2,10,p.washInk);px(g,x+w+1,10,p.washInk);
  }
}

function drawLaundryMachine(g,x,kind,groundShadow=true) {
  const p=PAL, cx=x+21, cy=122, dry=kind==='dry', bar=dry?p.washCoralDeep:p.washMintDeep;
  if(groundShadow)flat(g,cx,151,24,2,p.washInk);
  rect(g,x+2,86,41,63,p.washInk);
  laundryFacet(g,[[x,88],[x+4,83],[x+38,83],[x+43,88],[x+39,90],[x,90]],p.washSteel);
  rect(g,x+4,84,34,1,p.washSteelLight);
  rect(g,x,88,40,61,p.washSteelLight);
  rect(g,x,89,1,59,p.washSteel);rect(g,x+39,88,1,60,p.washSteelDark);
  rect(g,x+40,89,2,59,p.washSteelDark);
  rect(g,x+1,89,37,13,p.washInk);
  rect(g,x+2,90,35,11,bar);
  rect(g,x+2,90,35,1,p.washMintPale);
  rect(g,x+5,92,13,6,p.washGlass);
  pixCircle(g,x+26,95,4,p.washInk);pixCircle(g,x+26,94,3,p.washSteelLight);
  townPixelLine(g,x+26,94,x+27,92,p.washSteelDark);
  rect(g,x+32,93,4,2,p.washInk);
  px(g,x+33,97,p.washSteelLight);px(g,x+35,97,p.washMintPale);
  rect(g,x+3,103,12,4,p.washSteel);
  rect(g,x+4,104,10,1,p.washPorcelain);
  rect(g,x+18,104,14,1,p.washSteelDark);
  for(let dy=-17;dy<=17;dy++)for(let dx=-17;dx<=17;dx++) {
    const r2=dx*dx+dy*dy;
    if(r2>289)continue;
    const highlight=dx+dy<-2;
    const rim=r2>256?p.washSteelDark
      :r2>207?(dry?(highlight?p.washCoral:p.washCoralDeep):(highlight?p.washSteelLight:p.washSteel))
      :r2>172?(highlight?p.washSteelLight:p.washSteelDark)
      :r2>121?p.washInk:p.washGlass;
    px(g,cx+dx,cy+dy,rim);
  }
  rect(g,x+35,118,3,9,p.washSteelDark);
  rect(g,x+35,118,2,7,p.washSteelLight);
  px(g,x+5,115,p.washSteelDark);px(g,x+5,130,p.washSteelDark);
  rect(g,x+3,143,34,4,p.washSteel);
  for(let i=0;i<6;i++) rect(g,x+7+i*4,144,2,1,dry?p.washSteelDark:p.washSteelLight);
  rect(g,x+5,148,5,2,p.washInk);rect(g,x+31,148,5,2,p.washInk);
}

function laundryClothPosition(phase,radius) {
  const rest=Math.PI*.52, release=rest+Math.PI*1.09;
  if(phase<.64){
    const a=lerp(rest,release,phase/.64);
    return {x:Math.cos(a)*radius,y:Math.sin(a)*radius,drop:0};
  }
  const fall=(phase-.64)/.36;
  return {
    x:lerp(Math.cos(release)*radius,Math.cos(rest)*radius,fall),
    y:lerp(Math.sin(release)*radius,Math.sin(rest)*radius,fall**1.72),
    drop:Math.sin(fall*Math.PI),
  };
}

function drawLaundryCloth(g,x,y,index,drop,spin,dry) {
  const p=PAL;
  const [base,crease,stitch]=[
    [p.washCoral,p.washCoralDeep,p.washOak],
    [p.washMintPale,p.washMintDeep,p.washPorcelain],
    [p.trCream,p.washSteelDark,p.washPorcelain],
    [dry?p.washOak:p.washGlassLight,p.washGlass,p.washSteelLight],
  ][index];
  const width=drop>.44?2:3, tail=drop>.44?3:1;
  if(spin>.71){
    rect(g,x-1,y-1,3,2,base);px(g,x,y+1,crease);
    return;
  }
  rect(g,x-width,y-1,width*2,3,crease);
  rect(g,x-width+1,y-2,width*2-1,3,base);
  rect(g,x-width+2,y-2,width*2-3,1,stitch);
  rect(g,x-1,y,3,tail,base);
  px(g,x+1,y+tail-1,crease);
}

function drawLaundryDrum(g,machine,item,angle,t) {
  const p=PAL, {x,kind}=machine, cx=x+21, cy=122, v=item.vis;
  const active=item.on&&v>.12,dry=kind==='dry',lift=smooth01(v/.74);
  const spin=kind==='spin'?smooth01((v-.16)/.65):0;
  g.save();
  g.beginPath();g.arc(cx,cy,11.1,0,TAU);g.clip();
  pixCircle(g,cx,cy,12,dry?p.trGlassDark:p.washGlass);
  pixCircle(g,cx,cy+1,9,p.washInk);
  flat(g,cx-1,cy+5,8,4,dry?p.washCoralDeep:p.trGlassDark);
  for(let i=0;i<15;i++){
    const a=angle+i*TAU/15;
    const dx=Math.cos(a),dy=Math.sin(a);
    px(g,cx+Math.round(dx*10),cy+Math.round(dy*10),i%3?p.washGlassLight:p.washSteelDark);
    if(i%5===0)townPixelLine(g,cx+Math.round(dx*9),cy+Math.round(dy*9),
      cx+Math.round(dx*7),cy+Math.round(dy*7),p.washSteelDark);
  }
  for(let i=0;i<4;i++) {
    const p0=(angle/TAU+i*.235)%1;
    const cloth=laundryClothPosition(p0,6.2+(i%3)*.78);
    const a=angle+i*TAU/4;
    const sx=cx+Math.round(lerp(lerp((i-1.5)*3.1,cloth.x,lift),Math.cos(a)*8.5,spin));
    const sy=cy+Math.round(lerp(lerp(6.5-(i%2),cloth.y,lift),Math.sin(a)*8.5,spin));
    drawLaundryCloth(g,sx,sy,i,cloth.drop*lift,spin,dry);
  }
  if(spin>.72) {
    g.globalAlpha=spin*.30;
    for(let i=0;i<29;i++){
      const a=angle+i*TAU/29;
      px(g,cx+Math.round(Math.cos(a)*8),cy+Math.round(Math.sin(a)*8),i%4?p.washSteelLight:p.washMintPale);
    }
    g.globalAlpha=1;
  }
  if(kind==='wash'&&v>.04) {
    for(let dx=-10;dx<=10;dx++){
      const y=cy+7-Math.round(v*2)+Math.round(Math.sin(t*2.4+dx*.35)*v*1.45);
      g.globalAlpha=v*.41;
      rect(g,cx+dx,y,1,cy+12-y,p.washGlassLight);
      g.globalAlpha=v*.59;
      px(g,cx+dx,y,p.washMintPale);
      if((dx+24+Math.floor(t*2.3))%7===0)px(g,cx+dx,y-1,p.washPorcelain);
    }
    g.globalAlpha=1;
  }
  g.globalAlpha=.66;
  townPixelLine(g,cx-7,cy-7,cx-3,cy-9,p.washSteelLight);
  townPixelLine(g,cx-8,cy-4,cx-6,cy-6,p.washGlassLight);
  if(dry&&v>.08){g.globalAlpha=v*.54;flat(g,cx+5,cy+6,4,2,p.washOak);}
  g.restore();
  if (active) {
    rect(g,x+6,94,2,2,p.c);
    rect(g,x+10,94,5,1,dry?p.y:p.washGlassLight);
    px(g,x+34,93,dry?p.y:p.l);
  }
}

function drawLaundryBottle(g,x,y,color,type) {
  const p=PAL;
  const w=type===0?7:6, h=type===2?8:10;
  rect(g,x+1,y-h-2,w-2,2,p.washSteelDark);
  rect(g,x,y-h,w,h,p.washInk);
  rect(g,x+1,y-h+1,w-2,h-2,color);
  rect(g,x+1,y-h+3,w-2,2,p.washPorcelain);
  if(type===0){rect(g,x+2,y-h-4,3,2,p.washSteelLight);px(g,x+5,y-h-4,p.washInk);}
  else px(g,x+2,y-h-2,p.washSteelLight);
}

function drawLaundryShelfDrink(g,x,y,color,carton) {
  const p=PAL;
  if (carton) {
    rect(g,x,y-7,5,7,color);
    rect(g,x+4,y-6,1,6,p.washOakDark);
    rect(g,x,y-7,4,1,p.washPorcelain);
    rect(g,x+3,y-9,1,4,p.washPorcelain);
    px(g,x+4,y-9,p.washPorcelain);
    rect(g,x+1,y-4,2,2,p.washPorcelain);
    px(g,x+2,y-3,p.washCoral);
  } else {
    rect(g,x,y-5,5,4,color);
    rect(g,x+1,y-6,3,1,p.washSteelLight);
    rect(g,x+1,y-1,3,1,p.washSteel);
    rect(g,x+1,y-4,1,3,p.washPorcelain);
    px(g,x+2,y-3,p.washPorcelain);
  }
}

function drawLaundryVendor(g,groundShadow=true) {
  const p=PAL,x=253,y=84;
  if(groundShadow)flat(g,279,151,28,2,p.washInk);
  laundryFacet(g,[[253,86],[257,82],[298,82],[306,86],[304,150],[253,150]],p.washInk);
  rect(g,x+1,y+3,46,62,p.washCoral);
  rect(g,x+47,y+3,4,62,p.washCoralDeep);
  rect(g,x+4,y+1,40,2,p.washOak);
  rect(g,x+4,y+4,33,3,p.washCoralDeep);
  rect(g,x+6,y+4,16,1,p.washPorcelain);
  rect(g,x+4,y+8,34,38,p.washInk);
  rect(g,x+6,y+10,30,34,p.washGlass);
  const stock=[p.washMint,p.washCoral,p.y,p.washGlassLight];
  for (let row=0;row<3;row++) {
    const shelf=y+20+11*row;
    rect(g,x+6,shelf,30,2,p.washSteelDark);
    for (let col=0;col<4;col++) {
      const sx=x+8+7*col;
      drawLaundryShelfDrink(g,sx,shelf,stock[(row+col)%stock.length],(row+col)%3===2);
    }
  }
  rect(g,x+6,y+10,1,34,p.washSteelLight);
  townPixelLine(g,x+8,y+11,x+6,y+16,p.washGlassLight);
  rect(g,x+40,y+11,8,28,p.washCoralDeep);
  rect(g,x+41,y+13,6,5,p.washGlass);rect(g,x+42,y+15,3,1,p.c);
  rect(g,x+42,y+21,4,1,p.washOak);
  for(let i=0;i<6;i++)px(g,x+42+i%2*2,y+25+Math.floor(i/2)*2,p.washSteelLight);
  rect(g,x+40,y+33,6,2,p.washInk);
  rect(g,x+6,y+51,32,9,p.washInk);
  rect(g,x+8,y+53,28,4,p.washGlass);
  rect(g,x+8,y+53,28,1,p.washSteelDark);
  rect(g,x+4,y+63,40,2,p.washCoralDeep);
  for(let i=0;i<5;i++)px(g,x+23+i*4,y+64,p.washInk);
}

function drawLaundryVendMotion(g,item,showCan=true) {
  const p=PAL;
  if (!item.on) return;
  px(g,296,105,p.l);
  if (!showCan||item.vendT<=0) return;
  const y=Math.round(lerp(133,140,laundryVendDropProgress(2.2-item.vendT)));
  g.save();
  g.beginPath();g.rect(...laundryTray);g.clip();
  drawLaundryCan(g,274,y);
  g.restore();
}

const laundryShelves=[
  {left:119,right:238,y:75,hit:[111,56,136,22]},
  {left:168,right:202,y:51,hit:[159,34,53,20]},
];
const laundrySeats=[133,160,187].map((x,i)=>({
  x,y:160,facing:i===2?-1:1,
  hit:[x-12,154,x+12,164],approach:{x,y:174},
}));

function drawLaundrySeat(g,x) {
  const p=PAL;
  laundryFacet(g,[[x-11,154],[x+10,154],[x+12,156],[x+12,160],[x-12,160],[x-12,156]],p.washInk);
  rect(g,x-11,155,22,4,p.washCushion);
  rect(g,x-9,155,18,1,p.washCushionLight);
  rect(g,x-10,159,21,1,p.washMintDeep);
}

function drawLaundryBench(g,groundShadow=true) {
  const p=PAL;
  if(groundShadow)flat(g,160,173,44,2,p.washSteelDark);
  rect(g,125,160,3,11,p.washInk);rect(g,193,160,3,11,p.washInk);
  rect(g,131,169,59,2,p.washSteelDark);
  for (const x of [124,191]) {
    rect(g,x,169,8,3,p.washInk);rect(g,x+1,169,5,1,p.washSteel);
  }
  rect(g,119,159,82,5,p.washOakDark);
  rect(g,120,160,80,2,p.washOak);
  rect(g,122,163,76,1,p.washInk);
  for (const seat of laundrySeats) drawLaundrySeat(g,seat.x);
}

function drawLaundryShelf(g,x,y,w) {
  const p=PAL;
  rect(g,x+3,y+6,w-3,2,p.washGrout);
  for(const bracket of [x+8,x+w-10]) {
    rect(g,bracket,y+4,2,7,p.washSteelDark);
    townPixelLine(g,bracket-2,y+5,bracket,y+9,p.washInk);
  }
  laundryFacet(g,[[x,y],[x+4,y-4],[x+w-4,y-4],[x+w,y],[x+w,y+4],[x,y+4]],p.washOakDark);
  rect(g,x+3,y-2,w-6,2,p.washOak);
  rect(g,x,y,w,1,p.trCream);
  rect(g,x+1,y+1,w-2,2,p.washOak);
}

function laundryFolded(g,x,y,width,colors) {
  const p=PAL;
  for (const [i,color] of colors.entries()) {
    const top=y-i*3-3, left=x+i%2;
    rect(g,left,top,width,3,color);
    rect(g,left+1,top,width-3,1,p.washPorcelain);
    px(g,left+width-2,top+1,p.washOakDark);px(g,left+2,top+2,p.washSteelDark);
  }
}

function laundryPlant(g,x,y) {
  const p=PAL;
  laundryFacet(g,[[x-5,y-6],[x+5,y-6],[x+4,y-1],[x-3,y-1]],p.washCoralDeep);
  rect(g,x-5,y-7,11,2,p.washCoral);
  townPixelLine(g,x,y-8,x-1,y-19,p.bb2);
  townPixelLine(g,x,y-11,x+5,y-16,p.gardenMossDark);
  flat(g,x-4,y-15,3,2,p.gardenMoss);
  flat(g,x-1,y-19,2,3,p.gardenMapleLight);
  flat(g,x+5,y-16,3,2,p.bb2);
  flat(g,x+3,y-12,3,1,p.gardenMaple);
}

function drawLaundryShelves(g) {
  const p=PAL;
  drawLaundryShelf(g,111,75,136);
  drawLaundryShelf(g,158,51,54);
  laundryFolded(g,167,48,13,[p.washMint,p.washPorcelain,p.washCoral]);
  rect(g,188,40,15,8,p.washOakDark);
  rect(g,189,41,13,6,p.washOak);
  for(let x=190;x<202;x+=3) rect(g,x,42,1,4,p.washOakDark);
  rect(g,189,40,13,1,p.q);
  drawLaundryBottle(g,116,72,p.washMintDeep,0);
  drawLaundryBottle(g,126,72,p.washCoral,1);
  drawLaundryBottle(g,134,72,p.washGlassLight,2);
  laundryFolded(g,147,72,17,[p.washCoral,p.trCream,p.washMint]);
  rect(g,172,63,14,9,p.washOakDark);rect(g,173,64,12,7,p.washOak);
  for(let x=175;x<185;x+=3) rect(g,x,65,1,5,p.washOakDark);
  rect(g,174,63,11,1,p.trCream);
  drawLaundryBottle(g,199,72,p.washMintPale,0);
  drawLaundryBottle(g,210,72,p.washCoralDeep,2);
  laundryFolded(g,220,72,11,[p.washMintDeep,p.washPorcelain]);
  laundryPlant(g,239,72);
}

const laundryClock={x:230,y:34};
function drawLaundryClock(g) {
  const p=PAL,{x,y}=laundryClock;
  pixCircle(g,x+1,y+2,11,p.washGrout);pixCircle(g,x,y,10,p.washInk);
  pixCircle(g,x,y,9,p.washMintDeep);pixCircle(g,x,y,8,p.washPorcelain);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    px(g,x+Math.round(Math.sin(a)*6),y-Math.round(Math.cos(a)*6),i%3?p.washSteelDark:p.washInk);
  }
  px(g,x-4,y-5,p.washSteelLight);
}

function drawLaundryClockHands(g,hour) {
  const p=PAL,{x,y}=laundryClock;
  for (const [phase,length,color] of [[hour/12,4,p.washInk],[hour%1,6,p.washMintDeep]]) {
    const angle=phase*TAU;
    townPixelLine(g,x,y,x+Math.round(length*Math.sin(angle)),y-Math.round(length*Math.cos(angle)),color);
  }
  px(g,x,y,p.washCoralDeep);
}

function drawLaundryNotices(g) {
  const p=PAL;
  rect(g,109,26,36,24,p.washOakDark);
  rect(g,110,27,34,22,p.washPorcelain);
  rect(g,112,29,30,4,p.washMintDeep);
  rect(g,114,30,19,1,p.washPorcelain);
  for(let y=36;y<47;y+=4) {
    rect(g,114,y,16,1,p.washSteelDark);
    rect(g,135,y,5,1,p.washCoral);
  }
  rect(g,260,24,41,31,p.washMintDeep);
  rect(g,261,25,39,29,p.washPorcelain);
  rect(g,262,26,37,15,p.washMintPale);
  pixCircle(g,280,33,6,p.washMintDeep);pixCircle(g,280,33,5,p.washPorcelain);
  flat(g,280,34,4,2,p.washGlassLight);px(g,278,32,p.washSteelDark);
  for(let i=0;i<3;i++) rect(g,266,44+3*i,24-i*3,1,p.washSteelDark);
  rect(g,258,60,19,11,p.washOakDark);rect(g,259,61,17,9,p.washPorcelain);
  rect(g,261,63,13,1,p.washCoral);rect(g,261,66,9,1,p.washSteelDark);
}

const laundryClothesBasketOffset={x:-7,y:3};

function drawLaundryBasket(g,groundShadow=true) {
  const p=PAL;
  g.save();
  g.translate(laundryClothesBasketOffset.x,laundryClothesBasketOffset.y);
  if (groundShadow) {
    flat(g,27,172,18,3,p.washGrout);
    flat(g,27,172,13,1,p.washSteelDark);
  }
  laundryFacet(g,[[11,153],[16,148],[38,148],[44,153],[41,168],[37,172],[16,172]],p.washInk);
  laundryFacet(g,[[12,155],[37,157],[36,171],[17,171]],p.washMintDeep);
  laundryFacet(g,[[37,157],[43,154],[40,167],[36,171]],p.washSteelDark);
  laundryFacet(g,[[11,153],[16,148],[38,148],[44,153],[37,157],[15,156]],p.washMintPale);
  laundryFacet(g,[[14,153],[17,149],[37,149],[41,152],[36,155],[17,154]],p.washInk);

  laundryFacet(g,[[17,152],[19,148],[24,146],[29,147],[33,150],[31,154],[20,154]],p.washCoral);
  rect(g,21,147,5,1,p.washOak);
  laundryFacet(g,[[16,152],[21,149],[26,150],[29,154],[18,154]],p.washPorcelain);
  townPixelLine(g,19,152,24,151,p.washGrout);
  laundryFacet(g,[[28,153],[32,148],[36,149],[39,151],[37,154],[30,155]],p.washGlassLight);
  rect(g,33,149,3,1,p.washSteelLight);

  townPixelLine(g,12,154,36,156,p.washMintPale);
  townPixelLine(g,36,156,43,153,p.washMint);
  for (const [x,y,w] of [[15,159,20],[16,162,18],[17,165,16],[18,168,15]]) {
    for (let i=0;i<w-2;i+=5) rect(g,x+i+(y%2),y,3,1,p.washMint);
  }
  for (let y=159;y<=165;y+=3) townPixelLine(g,38,y,41,y-2,p.washMint);
  rect(g,23,158,7,2,p.washInk);
  rect(g,24,159,5,1,p.washSteelDark);
  g.restore();
}

function drawLaundryUmbrellaStand(g,groundShadow=true) {
  const p=PAL;
  if(groundShadow)flat(g,112,153,8,1.5,p.washGrout);
  laundryFacet(g,[[106,140],[108,138],[116,138],[118,140],[116,152],[109,152]],p.washOakDark);
  rect(g,108,140,8,2,p.washInk);

  rect(g,109,127,3,1,p.washInk);px(g,108,128,p.washInk);
  townPixelLine(g,112,128,111,142,p.washInk);
  laundryFacet(g,[[111,131],[114,134],[112,143],[109,141]],p.washCoralDeep);
  townPixelLine(g,112,132,111,139,p.washCoral);
  px(g,112,136,p.washOak);

  rect(g,115,129,3,1,p.washOakDark);px(g,118,130,p.washOakDark);
  townPixelLine(g,115,130,113,144,p.washInk);
  laundryFacet(g,[[115,133],[117,136],[114,144],[112,141]],p.washGlass);
  townPixelLine(g,115,134,114,140,p.washGlassLight);
  px(g,115,137,p.washMintPale);

  laundryFacet(g,[[106,141],[114,142],[118,140],[116,151],[109,152]],p.washOak);
  laundryFacet(g,[[114,142],[118,140],[116,152],[114,152]],p.washOakDark);
  townPixelLine(g,107,141,113,142,p.washPorcelain);
  for (let y=144;y<=149;y+=2) {
    rect(g,109,y,4,1,p.washOakDark);
    px(g,115,y-1,p.washOak);
  }
}

function drawLaundryCleaningTools(g) {
  const p=PAL;
  rect(g,310,136,8,14,p.washSteelDark);rect(g,311,137,6,12,p.washSteel);
  rect(g,309,135,10,2,p.washSteelLight);rect(g,311,139,6,1,p.washInk);
  townPixelLine(g,308,130,305,149,p.washOakDark);px(g,308,130,p.washPorcelain);
  laundryFacet(g,[[302,145],[309,145],[308,152],[303,152]],p.washGlass);
  rect(g,302,145,8,1,p.washGlassLight);
}

function drawLaundryProps(g) {
  laundryPlant(g,293,83);
  drawLaundryBasket(g);
  drawLaundryCleaningTools(g);
  drawLaundryUmbrellaStand(g);
}

function drawLaundrySill(g) {
  const p=PAL;
  rect(g,5,142,57,4,p.washOakDark);rect(g,5,142,57,1,p.washOak);
  rect(g,44,138,13,5,p.washOak);
  laundryFolded(g,45,140,10,[p.washMintPale,p.washPorcelain]);
}

function drawLaundryStorefront(g) {
  const p=PAL;
  rect(g,3,22,105,125,p.washInk);
  rect(g,4,23,104,2,p.washSteelLight);
  rect(g,5,25,101,2,p.washSteelDark);
  rect(g,5,26,3,119,p.washSteelDark);
  rect(g,62,26,3,119,p.washSteelDark);
  rect(g,63,27,1,116,p.washSteelLight);
  rect(g,104,26,3,120,p.washSteelDark);
  rect(g,105,27,1,116,p.washSteelLight);
  rect(g,29,145,79,2,p.washSteelDark);
  rect(g,30,145,75,1,p.washSteelLight);
  rect(g,84,18,1,4,p.washInk);
  rect(g,81,21,8,3,p.washOakDark);rect(g,82,21,6,1,p.washOak);
  px(g,85,24,p.washInk);
}

const laundryDoorDuration=1.95;
function laundryDoorShape(timer) {
  const slide=smooth01((laundryDoorDuration-timer)/.42)*smooth01(timer/.47);
  const left=65-Math.round(slide*35),right=left+39;
  return [[left,27],[right,27],[right,145],[left,145]];
}

function laundryDoorPoint(door,u,v) {
  return [Math.round(lerp(door[0][0],door[1][0],u)),
    Math.round(lerp(lerp(door[0][1],door[3][1],v),lerp(door[1][1],door[2][1],v),u))];
}

function drawLaundryDoor(g,door,shapeOnly=false) {
  const p=PAL,[a,b,c,d]=door;
  if(shapeOnly){laundryFacet(g,door,'#fff');return;}
  for(const [from,to] of [[a,b],[b,c],[c,d],[d,a]]) {
    townPixelLine(g,...from,...to,p.washInk);
    townPixelLine(g,from[0]-1,from[1]+1,to[0]-1,to[1]+1,p.washSteelDark);
  }
  const from=laundryDoorPoint(door,.04,.58),to=laundryDoorPoint(door,.97,.58);
  townPixelLine(g,...from,...to,p.washSteelDark);
  townPixelLine(g,from[0],from[1]-1,to[0],to[1]-1,p.washSteelLight);
  const [x,y]=laundryDoorPoint(door,.85,.53);
  rect(g,x-1,y,3,10,p.washInk);rect(g,x-1,y-1,2,9,p.washSteelLight);
  const [sx,sy]=laundryDoorPoint(door,.50,.15), w=Math.max(7,Math.round((b[0]-a[0])*.34));
  townPixelLine(g,sx-3,sy,sx,sy-4,p.washSteelDark);
  townPixelLine(g,sx,sy-4,sx+3,sy,p.washSteelDark);
  rect(g,sx-(w>>1),sy,w,5,p.washPorcelain);
  rect(g,sx-(w>>1)+1,sy+1,w-2,1,p.washMintDeep);
}

const laundryStreetRain=(()=>{
  const R=seeded(128);
  return Array.from({length:62},(_,i)=>{
    const near=i%3===0;
    return {x:R()*108, offset:R()*129, speed:(near?108:56)+R()*55,
      length:(near?7:3)+Math.round(R()*5), alpha:(near?.24:.13)+R()*.1};
  });
})();
const laundryRoadDrops=[[17,135,.16],[25,141,.82],[40,138,.57],[48,134,.34],[71,139,.07],[78,143,.91],[93,138,.41],[98,141,.68]];

function drawLaundryStreetRain(g,t,rain,dn) {
  if(rain<=.015)return;
  for(const [i,drop] of laundryStreetRain.entries()){
    const opacity=clamp((rain-i/laundryStreetRain.length)*6,0,1)*drop.alpha;
    if(opacity<=0)continue;
    const fall=(drop.offset+t*drop.speed)%129, x=6+(drop.x+110-fall*.23)%108, y=19+fall;
    g.globalAlpha=opacity;
    townPixelLine(g,Math.round(x),Math.round(y),Math.round(x-drop.length*.23),Math.round(y+drop.length),'#cfdee1');
    if(i%5===0)px(g,x-1,y+drop.length,'#edf0e1');
  }
  for(const [x,y,offset] of laundryRoadDrops){
    const age=(t*.78+offset)%1;
    g.globalAlpha=rain*(1-age)*(.32+dn.lit*.17);
    const r=1+Math.round(age*3);
    px(g,x-r,y,'#d9e1df');px(g,x+r,y,'#d9e1df');
    if(r>1)rect(g,x-1,y+1,3,1,'#beced1');
    if(age<.14)px(g,x,y-1,'#e0e8e4');
  }
  g.globalAlpha=1;
}

function drawLaundryOutdoorSky(g,t,dn,cover) {
  const {dry,wet}=FARM.skyGradient;
  const horizonOffset=16;
  const sky=g.createLinearGradient(0,0,0,HORIZON+horizonOffset);
  for (const [i,key] of dry.entries()) {
    const a=PAL_KEYS.indexOf(key)*3,b=PAL_KEYS.indexOf(wet[i])*3;
    const tone=[0,1,2].map(c=>Math.round(lerp(dn.table[a+c],dn.table[b+c],cover)));
    sky.addColorStop(i/2,'rgb('+tone.join(',')+')');
  }
  g.fillStyle=sky;g.fillRect(0,0,W,H);
  const haze=1-.8*cover;

  // 门窗只裁切整幅天空。街景地平线略低，日月与云层一起平移。
  g.save();
  g.translate(0,horizonOffset);
  drawSkyBodies(g,LAUNDRY,{...dn,sun:{...dn.sun,k:dn.sun.k*haze},moon:{...dn.moon,k:dn.moon.k*haze}},t);
  FARM.paintClouds(g,t,dn,cover);
  g.restore();
}

function drawLaundryStreetTree(g,trunk,leaves,lightLeaves,winter) {
  rect(g,58,99,3,30,trunk);
  for (const [x,y] of [[51,96],[58,89],[65,94],[68,99]])townPixelLine(g,59,109,x,y,trunk);
  g.save();g.globalAlpha=1-winter*.74;
  flat(g,58,98,9,6,leaves);flat(g,54,93,6,7,leaves);flat(g,60,91,5,4,lightLeaves);
  flat(g,65,95,6,4,leaves);flat(g,54,90,4,4,lightLeaves);
  g.restore();
}

function drawLaundryStreet(g,t,dn,rain,play,cover=rain,snowfall=0) {
  const day=dn.day,lit=dn.lit;
  const winter=dn.snowCover;
  const snow=farmSeasonTone(dn,'farmSnow'),shade=farmSeasonTone(dn,'farmSnowSlope');
  const color=(a,b)=>'rgb('+a.map((v,i)=>Math.round(lerp(b[i],v,day))).join(',')+')';
  const face=(x,y,w,h,a,b)=>rect(g,x,y,w,h,color(a,b));
  g.save();
  g.beginPath();g.rect(...laundryWindow);g.rect(...laundryEntry);g.clip();
  drawLaundryOutdoorSky(g,t,dn,cover);
  for(const [x,y,w,shade] of laundrySkyline) {
    face(x,y,w,124-y,shade?[138,162,170]:[155,175,179],[49,59,79]);
    face(x+3,y-4,Math.max(7,w-8),4,[163,183,184],[54,66,84]);
    seasonSnowLedge(g,x+3,y-4,Math.max(7,w-8),1,winter*.65,snow,shade);
    for(let wx=x+4;wx<x+w-2;wx+=5)for(let wy=y+6;wy<116;wy+=8) {
      face(wx,wy,2,4,[188,201,198],(wx+wy)%3?[101,105,112]:[63,76,92]);
    }
  }
  face(8,83,43,44,[167,127,102],[69,56,60]);
  face(8,80,44,3,[118,100,93],[50,51,65]);
  seasonSnowLedge(g,8,79,44,3,winter,snow,shade);
  for(let y=89;y<126;y+=5)for(let x=10+(y%2)*4;x<49;x+=9)face(x,y,6,1,[190,153,126],[92,73,74]);
  face(13,99,29,19,[86,107,112],[88,79,76]);
  face(15,101,10,13,[159,186,181],[214,162,100]);face(27,101,12,13,[130,157,158],[177,134,94]);
  face(25,100,2,17,[120,107,97],[69,61,64]);
  for(let i=0;i<7;i++)face(10+i*6,95,5,4,i%2?[204,181,143]:[157,112,99],i%2?[137,113,89]:[99,74,74]);
  face(8,118,43,4,[162,132,112],[89,68,64]);
  face(42,104,8,21,[91,106,103],[48,58,64]);face(44,106,4,10,[135,159,149],[146,111,82]);
  face(82,70,27,57,[219,208,181],[79,74,78]);
  face(80,69,29,3,[177,165,151],[63,61,72]);
  seasonSnowLedge(g,80,68,29,2,winter,snow,shade);
  for(let y=78;y<124;y+=13)for(let x=85;x<107;x+=9) {
    face(x-1,y-1,8,10,[169,164,148],[64,60,72]);
    face(x,y,6,7,[102,134,145],(x+y)%3?[201,160,112]:[55,71,93]);
    face(x,y+7,7,1,[133,137,126],[83,73,77]);
  }
  face(8,125,99,5,[182,184,167],[71,78,87]);face(8,129,99,2,[134,145,139],[50,58,76]);
  rect(g,8,131,99,17,color([102+rain*8,124,128],[40,53,73]));
  for(let i=0;i<4;i++){
    const x=71+i*8;
    laundryFacet(g,[[x,133],[x+4,133],[x+6,144],[x+1,144]],color([176,182,166],[82,91,98]));
  }
  for(const [x,y,w] of [[14,137,11],[24,140,19],[50,134,10],[87,143,15]]) {
    face(x,y,w,1,[153,174,174],[66,83,106]);
    if(rain>.25)face(x+3,y+1,Math.max(2,w-5),1,[111,147,154],[60,79,102]);
  }
  for(const [x,y,w,d] of [[8,125,29,3],[44,125,24,2],[69,126,34,3],[13,132,16,2],[88,133,15,2]]) {
    seasonSnowLedge(g,x,y,w,d,winter*.92,snow,shade);
  }
  g.save();
  g.globalAlpha=dn.season.spring*.8+dn.season.summer*.6+dn.season.autumn*.72;
  for(const [x,y] of [[49,128],[52,127],[61,128],[64,129],[67,127]]) {
    px(g,x,y,seasonOutsideColor(day,[125,157,95],[54,72,62],'green',dn.season));
    px(g,x,y-1,dn.season.autumn>.5?shade:color([213,173,144],[113,86,85]));
  }
  g.restore();
  drawLaundryStreetShadows(g,dn,cover,rain);
  drawLaundryStreetTree(g,color([118,101,88],[55,53,62]),
    seasonOutsideColor(day,[91,130,112],[39,67,69],'green',dn.season),
    seasonOutsideColor(day,[122,155,124],[52,77,76],'green',dn.season),winter);
  seasonSnowLedge(g,53,94,12,1,winter*.68,snow,shade);
  face(73,95,2,34,[99,116,115],[43,57,76]);
  face(69,92,9,2,[100,117,115],[43,53,68]);face(70,94,7,2,[209,213,189],[248,196,111]);
  if(lit>.04) {
    const glow=g.createRadialGradient(73,95,0,73,95,15);
    glow.addColorStop(0,'rgba(255,205,130,'+(.37*lit)+')');glow.addColorStop(1,'rgba(255,205,130,0)');
    g.fillStyle=glow;g.fillRect(58,80,30,30);
  }
  drawLaundryUmbrellaWalker(g,play,dn,rain);
  drawLaundryStreetRain(g,t,rain,dn);
  drawSceneSnowfall(g,dn,t,snowfall,laundryPanes);
  g.restore();
}

const laundryPanes=[laundryWindow,laundryEntry];
function createLaundryGlassWeather() {
  return {glassWet:.68,glassWait:.20,
    glassDrops:laundryPanes.flatMap(pane=>Array.from({length:4},()=>studyNewGlassDrop(pane,rand(.1,1.7))))};
}

function updateLaundryGlassWeather(e,dt,rain) {
  e.glassWet=lerp(e.glassWet,rain,1-Math.exp(-dt/(rain>e.glassWet?1.05:2.35)));
  for(let i=e.glassDrops.length-1;i>=0;i--){
    const drop=e.glassDrops[i];
    if((drop.age+=dt)>=drop.pause+drop.duration)e.glassDrops.splice(i,1);
  }
  if(rain>.14&&(e.glassWait-=dt)<=0){
    e.glassWait=rand(.15,.34)/(.42+.58*rain);
    if(e.glassDrops.length<21)e.glassDrops.push(studyNewGlassDrop(pick(laundryPanes)));
  }
}

function drawLaundryGlass(g,weather,door) {
  const window=[[8,27],[61,27],[61,143],[8,143]];
  for(const [j,shape] of [window,door].entries()){
    const box=laundryPanes[j], shift=shape[0][0]-box[0];
    g.save();
    g.beginPath();g.moveTo(...shape[0]);for(const point of shape.slice(1))g.lineTo(...point);g.closePath();g.clip();
    g.globalAlpha=.11;
    laundryFacet(g,[laundryDoorPoint(shape,.12,.06),laundryDoorPoint(shape,.24,.08),
      laundryDoorPoint(shape,.09,.42),laundryDoorPoint(shape,.04,.46)],'#d2ebea');
    g.globalAlpha=weather.glassWet*.18;
    rect(g,shape[0][0],shape[3][1]-3,shape[1][0]-shape[0][0],2,'#a2bbc3');
    for(const drop of weather.glassDrops){
      if(drop.pane!==box)continue;
      const opacity=smooth01(drop.age/.32)*clamp(weather.glassWet*1.2,0,1);
      const current=studyGlassDropPoint(drop,drop.age),x=current.x+shift,y=current.y;
      if(drop.age>drop.pause) {
        const past=studyGlassDropPoint(drop,drop.age-.30);
        const top=Math.max(past.y,y-Math.round(drop.trail)-2);
        for(let row=top;row<y;row++){
          const px0=Math.round(lerp(past.x+shift,x,(row-top)/Math.max(1,y-top)));
          g.globalAlpha=opacity*.36*(row-top+1)/(y-top);
          px(g,px0,row,'#405d6a');px(g,px0+1,row,'#b8d0d5');
        }
      }
      g.globalAlpha=opacity*.52;
      rect(g,x,y-1,drop.size+1,3,'#435f70');
      g.globalAlpha=opacity*.85;
      px(g,x,y-1,'#dee9e6');px(g,x,y,'#b5d5dc');
      if(drop.size>1)px(g,x+1,y+1,'#d2e1de');
    }
    g.restore();
  }
}
