'use strict';

const desertHorizon = [[0,86],[16,82],[25,71],[44,69],[50,74],[67,75],[88,85],[107,79],[124,74],[140,72],
  [158,78],[173,75],[192,85],[209,76],[240,74],[258,63],[271,62],[278,70],[287,71],[301,82],[320,86]];
const desertDunes = [
  [[0,90],[23,89],[47,82],[69,70],[82,70],[110,79],[149,98],[172,101],[197,95],[214,93],[234,93],[268,100],[290,100],[320,96]],
  [[0,110],[21,105],[39,104],[65,96],[91,92],[112,98],[144,109],[170,112],[197,113],[244,105],[277,96],[320,107]],
];
const desertAwning = {left:26,right:178,back:87,front:106,postY:151};
const desertRugs = [{x:73,y:144,w:42},{x:132,y:144,w:46}];
const desertRugSeats=desertRugs.map(({x,y},i)=>({x,y:y+2,approach:{x,y:153},
  hit:[x-8,y-5,x+8,y+6],facing:i?-1:1}));
const desertCushionHome={x:83,y:146};
const desertCushionRows=[4,6,7,8,7,5];
const desertJar = {x:259,y:151}, desertLamp = [211,115];
const desertChime=[148,110];
const desertBenchSeats=sceneBenchSeats('desertBench',[232,254],162,173);
const desertTop=[34,163];
const desertTower={left:233,right:282,top:33,base:77};

function drawDesertPalm(g,x,y,h) {
  const c=PAL,crownX=x-6,crownY=y-h;
  for(let j=0;j<h;j++) {
    const u=j/h,xx=x-6*(u**1.45),w=Math.round(4-2*u);
    rect(g,xx-1,y-j,w,1,c.duneWood);
    px(g,xx-1,y-j,j%5<2?c.duneCliff:c.duneMortar);
    if(j%5===1)rect(g,xx,y-j,Math.max(1,w-2),1,c.duneStone);
  }
  for(const [dx,dy] of [[-24,-5],[-20,5],[-14,-13],[-6,-15],[6,-13],[17,-9],[22,1],[16,7]]) {
    for(let i=0;i<=8;i++) {
      const u=i/8,xx=crownX+dx*u,yy=crownY+dy*u-Math.sin(u*Math.PI)*5;
      const fan=(1-u)*3.6,side=Math.sign(dx);
      townPixelLine(g,xx,yy,xx-side*fan*.68,yy+fan+1,c.dunePalm);
      townPixelLine(g,xx,yy,xx+side*fan*.63,yy-fan*.62,c.dunePalmLit);
      if(i%3===0)px(g,xx+side,yy,c.duneIndigo);
    }
  }
  farmOval(g,crownX+2,crownY+3,3,3,c.duneWood);
  px(g,crownX+2,crownY+2,c.duneOchre);px(g,crownX+4,crownY+4,c.duneCrease);
}

function drawDesertWindow(g,x,y,w,h) {
  const c=PAL;
  rect(g,x-1,y+3,w+2,h-3,c.duneMortar);
  rect(g,x,y+4,w,h-4,c.duneFrame);
  rect(g,x+3,y-1,w-6,6,c.duneArch);rect(g,x+4,y+1,w-8,5,c.duneFrame);
  rect(g,x+3,y+5,w-6,h-8,c.duneWood);
  for(let i=4;i<w-3;i+=3)rect(g,x+i,y+6,1,h-10,i%2?c.duneGlaze:c.duneIndigo);
  for(let i=8;i<h-2;i+=5)rect(g,x+3,y+i,w-6,1,c.duneFrame);
  rect(g,x+2,y+h-3,w-4,2,c.duneWood);
  rect(g,x-2,y+h,w+4,3,c.duneMortar);rect(g,x-2,y+h,w+4,1,c.duneWallLit);
}

function drawDesertEastWing(g) {
  const c=PAL,left=216,right=301,roof=78,base=134;
  rect(g,left,roof,right-left,base-roof,c.dunePlaster);
  rect(g,left,107,right-left,base-107,c.duneBrick);
  rect(g,left,108,right-left,1,c.duneArch);
  rect(g,left,roof-2,right-left+1,4,c.duneMortar);
  rect(g,left,roof-2,right-left+1,1,c.duneWallLit);
  rect(g,left,roof+3,right-left,1,c.duneArch);
  rect(g,231,roof-1,54,1,c.duneOchre);
  for(const [x,y,w] of [[238,95,12],[264,102,13],[287,91,8],[240,114,16],[273,116,8],[251,124,16],[287,127,10]]) {
    rect(g,x,y,w,1,c.duneBrick);
    rect(g,x+2,y+1,w-3,1,c.duneArch);
  }
  rect(g,230,base-3,right-230,3,c.duneBrick);
  rect(g,231,base-1,right-231,1,c.duneMortar);
}

function drawDesertTowerVent(g,x,y,w,h) {
  const c=PAL;
  const face=(points,ink)=>bambooPolygon(g,points.map(([u,v])=>[x+u,y+v]),ink);
  face([[0,5],[2,1],[4,0],[w-3,0],[w-1,2],[w,5],[w,h],[0,h]],c.duneWallLit);
  face([[1,5],[3,2],[w-3,2],[w-1,5],[w-1,h-2],[1,h-2]],c.duneFrame);
  face([[w-3,3],[w-1,5],[w-1,h-2],[w-4,h-2]],c.duneMortar);
  face([[2,6],[3,4],[3,h-3],[2,h-2]],c.duneIndigo);
  face([[0,h-2],[w,h-2],[w,h],[0,h]],c.duneOchre);
}

function drawDesertTower(g) {
  const c=PAL,{left,right,top,base}=desertTower;
  rect(g,left,top,right-left,base-top,c.dunePlaster);
  for(const x of [left+2,right-3])rect(g,x,top+3,1,base-top-7,c.duneArch);
  for(const x of [238,253,268])drawDesertTowerVent(g,x,39,9,23);

  rect(g,left+4,64,right-left-8,2,c.duneArch);
  for(let x=240;x<=275;x+=7){
    px(g,x,64,c.duneIndigo);
    px(g,x-1,65,c.duneGlaze);px(g,x+1,65,c.duneGlaze);
    px(g,x,66,c.duneIndigo);
  }
  rect(g,left-2,72,right-left+5,4,c.duneBrick);
  rect(g,left-2,72,right-left+5,1,c.duneWallLit);
  rect(g,left-1,76,right-left+5,1,c.duneMortar);

  rect(g,left-2,27,right-left+4,3,c.duneArch);
  rect(g,left-2,27,right-left+4,1,c.duneWallLit);
  rect(g,left-4,30,right-left+8,4,c.duneMortar);
  rect(g,left-4,30,right-left+8,2,c.duneWallLit);
  rect(g,left-1,34,right-left+2,2,c.duneOchre);
}

function desertCushionPosition(fx) {
  const job=fx.moment;
  if(!job?.playing||job.def.id!=='return-desert-cushion')return fx.environment.cushion;
  const u=clamp(job.age/job.def.duration,0,1),pet=job.actors[0].pet,from=job.data.cushion;
  const place=smooth01((u-.53)/.29),reach=smooth01((u-.18)/.31);
  return {
    x:Math.round(lerp(lerp(from.x,pet.x-6,reach),desertCushionHome.x,place)),
    y:Math.round(lerp(lerp(from.y,pet.y-5,reach),desertCushionHome.y,place)),
  };
}

function desertCushionHit(x,y,fx) {
  const position=desertCushionPosition(fx);
  const halfWidth=desertCushionRows[y-position.y+4];
  return halfWidth!==undefined&&Math.abs(x-position.x)<=halfWidth;
}

function drawDesertCushion(g,{x,y}) {
  const c=PAL;
  const inks=[c.duneRugStripe,c.duneClothLit,c.duneCloth,c.duneCloth,c.duneClothDark,c.duneFrame];
  for(const [i,w] of desertCushionRows.entries())rect(g,x-w,y+i-4,w*2+1,1,inks[i]);
  rect(g,x-3,y-2,7,1,c.duneOchre);
}

const desertTowerAlpha=(()=>{
  const {g}=makeCanvas(W,H,{willReadFrequently:true});
  drawDesertTower(g);
  return g.getImageData(0,0,W,H).data;
})();

function drawDesertRug(g,x,y,w,base=PAL.duneRug) {
  const c=PAL, left=x-Math.floor(w/2),right=x+Math.floor(w/2);
  bambooPolygon(g,[[left-7,y+7],[right+7,y+7],[right,y-6],[left,y-6]],c.duneStone);
  bambooPolygon(g,[[left-6,y+6],[right+6,y+6],[right,y-6],[left,y-6]],base);
  for(const off of [-5,4])rect(g,left-2,y+off,w+4,1,c.duneRugStripe);
  for(let dx=-((w>>1)-5);dx<(w>>1)-2;dx+=8) {
    const xx=x+dx;
    townPixelLine(g,xx,y,xx+3,y-2,c.duneRugStripe);townPixelLine(g,xx+3,y-2,xx+6,y,c.duneRugStripe);
    townPixelLine(g,xx,y,xx+3,y+2,c.duneRugStripe);townPixelLine(g,xx+3,y+2,xx+6,y,c.duneRugStripe);
    px(g,xx+3,y,c.duneCanvas);px(g,xx+3,y+6,c.duneGrain);px(g,xx,y+7,c.duneOchre);
  }
}

function drawDesertJar(g,x=desertJar.x,y=desertJar.y,size=1) {
  const c=PAL;
  farmOval(g,x+2,y+2,9*size,2,c.duneShade);
  farmOval(g,x,y-6*size,7*size,7*size,c.dunePot);
  farmOval(g,x-1,y-7*size,5*size,6*size,c.duneJar);
  rect(g,x-4*size,y-14*size,8*size,2,c.duneFrame);
  rect(g,x-4*size,y-12*size,8*size,1,c.duneWallLit);
  rect(g,x-6*size,y-7*size,10*size,1,c.duneWall);
  rect(g,x-5*size,y-6*size,9*size,1,c.duneClothLit);
  rect(g,x-4*size,y-4*size,8*size,1,c.duneGlaze);
  for(let i=0;i<4;i++)px(g,x-3*size+i*2*size,y-3*size,i%2?c.duneRugStripe:c.duneIndigo);
  if(size>.65) {
    townPixelLine(g,x-6*size,y-10*size,x-9*size,y-7*size,c.duneMortar);
    townPixelLine(g,x-9*size,y-7*size,x-6*size,y-5*size,c.duneOchre);
  }
  px(g,x+5*size,y-5*size,c.duneMortar);
}

function drawDesertCanopy(g,t=0,wind=0,supports=true) {
  const {left,right,back,front,postY}=desertAwning,c=PAL;
  if(supports)for(const [x,y,foot] of [[left+27,back+3,136],[right-17,back+3,136],[left,front,postY],[right,front,postY]]) {
    rect(g,x,y,4,foot-y,c.duneFrame);rect(g,x+1,y+2,2,foot-y-5,c.duneWood);
    rect(g,x+1,y+9,1,Math.max(1,foot-y-15),c.duneStone);
    rect(g,x-1,foot-2,6,3,c.duneStone);rect(g,x-1,foot-2,5,1,c.duneRugStripe);
    rect(g,x-1,y+5,6,2,c.duneMortar);px(g,x+1,y+5,c.duneCanvas);
  }
  const rafter=[left+27,back-8,right-17,back-8];
  bambooPolygon(g,[[left-2,front],[rafter[0],rafter[1]],[rafter[2],rafter[3]],[right+4,front]],c.duneCloth);
  for(let i=0;i<8;i++) {
    const a=i/8,b=(i+1)/8,x=lerp(left-2,right+4,a),xx=lerp(left-2,right+4,b);
    const top=lerp(rafter[0],rafter[2],a),topRight=lerp(rafter[0],rafter[2],b);
    bambooPolygon(g,[[x,front],[top,back-8],[topRight,back-8],[xx,front]],i%2?c.duneClothLit:c.duneCloth);
    townPixelLine(g,top,back-8,x,front,i%2?c.duneCanvas:c.duneCrease);
    townPixelLine(g,top+2,back-6,x+2,front-2,i%2?c.duneClothLit:c.duneOchre);
  }
  townPixelLine(g,rafter[0],back-8,rafter[2],back-8,c.duneWallLit);
  for(let x=left-2;x<=right+3;x++) {
    const u=(x-left+2)/(right-left+6),seam=u*8%1;
    const flap=Math.round((Math.sin(u*15-t*1.65)+.43*Math.sin(t*2.2-u*18))*wind*1.55);
    const lip=front-3+Math.round(Math.sin(u*Math.PI)*2)+flap;
    const y=lip+4+Math.round(Math.sin(Math.PI*seam)*3);
    const ink=Math.floor(u*8)%2?c.duneOchre:c.duneCrease;
    rect(g,x,lip,1,y-lip,ink);px(g,x,lip,Math.floor(u*8)%2?c.duneCanvas:c.duneClothLit);
    px(g,x,y-1,c.duneClothDark);
    if(x%4===0)rect(g,x,y,1,2,x%8?c.duneClothLit:c.duneCanvas);
  }
  if(supports)for(const [x,y] of [[left+17,109],[right-13,111]]) {
    townPixelLine(g,x,y,x+1+wind*Math.sin(t*2+x)*2,y+8,c.duneWood);
    rect(g,x,y+7,3,2,c.duneOchre);
  }
}

function drawDesertCopperChime(g,t=0,wind=0,ring=0) {
  const [x,y]=desertChime,c=PAL;
  const swing=Math.sin(t*1.65)*wind*2.2;
  rect(g,x-1,y-2,3,5,c.duneWood);
  townPixelLine(g,x,y+1,x+swing,y+5,c.duneFrame);
  rect(g,x-6+swing,y+5,13,2,c.duneWood);rect(g,x-5+swing,y+5,11,1,c.duneCanvas);
  for(const [i,dx] of [-4,0,4].entries()) {
    const tremor=Math.sin(t*17+i)*ring*.9;
    const xx=Math.round(x+dx+swing*1.5+tremor),length=5+(i===1?4:i);
    townPixelLine(g,x+dx+swing,y+6,xx,y+9,c.duneFrame);
    rect(g,xx-1,y+8,3,length,c.duneMortar);rect(g,xx-1,y+8,1,length-1,c.duneRugStripe);
    px(g,xx,y+length+7,c.duneWood);
  }
  const tail=Math.round(x+swing*2+Math.sin(t*11)*ring*1.4);
  townPixelLine(g,x+swing,y+12,tail,y+20,c.duneFrame);
  bambooPolygon(g,[[tail,y+19],[tail+2,y+21],[tail,y+23],[tail-2,y+21]],c.duneIndigo);
  px(g,tail,y+20,c.duneGlaze);
}

function drawDesertTravelBags(g) {
  const c=PAL;
  for(const [x,y,w,h,shade,light] of [[62,135,19,16,c.duneStone,c.duneGrain],[76,138,17,12,c.duneCrease,c.duneClothLit]]) {
    farmOval(g,x+1,y+1,w*.7,2,c.duneShade);
    bambooPolygon(g,[[x-w/2,y-2],[x-w*.36,y-h+4],[x-4,y-h],[x+3,y-h],[x+w*.38,y-h+6],
      [x+w*.52,y-2],[x+w*.27,y],[x-w*.36,y]],shade);
    townPixelLine(g,x-w*.31,y-h+5,x-w*.43,y-2,light);
    rect(g,x-4,y-h+3,8,2,c.duneWood);rect(g,x-3,y-h+3,6,1,c.duneCanvas);
    rect(g,x-5,y-4,11,2,light);
    px(g,x+3,y-7,c.duneMortar);px(g,x+4,y-6,c.duneMortar);
  }
}

function drawDesertBench(g,contact=true) {
  const c=PAL;
  if(contact)farmOval(g,244,171,28,3,c.duneShade);
  bambooPolygon(g,[[216,170],[218,162],[263,161],[269,166],[267,171]],c.duneWall);
  bambooPolygon(g,[[217,169],[219,162],[263,162],[266,167],[264,170]],c.duneBrick);
  rect(g,222,167,38,1,c.duneWallLit);
  for(const x of [222,229,245,257])rect(g,x,169,4,1,c.duneMortar);
  bambooPolygon(g,[[216,164],[266,164],[263,157],[223,156]],c.duneRug);
  bambooPolygon(g,[[219,163],[264,163],[262,159],[223,158]],c.duneGlaze);
  rect(g,216,164,51,2,c.duneRugStripe);rect(g,218,166,47,1,c.duneWood);
  for(let x=220;x<266;x+=4)px(g,x,166,c.duneCanvas);
  for(const [x,dy] of [[226,0],[257,-1]]) {
    farmOval(g,x,156+dy,8,4,c.duneClothDark);
    farmOval(g,x,154+dy,8,3,c.duneCloth);
    rect(g,x-5,153+dy,9,1,c.duneClothLit);
    rect(g,x-3,152+dy,1,5,c.duneCanvas);
    px(g,x+3,154+dy,c.duneCanvas);
    px(g,x+7,156+dy,c.duneRugStripe);
  }
}

function drawDesertSpinningTop(g,x,y,phase=0,tilt=0) {
  const c=PAL,width=4-Math.round(Math.abs(tilt));
  farmOval(g,x,y-3,width,3,c.duneClothDark);
  rect(g,x-width+1,y-5,width*2-1,2,c.duneClothLit);
  px(g,x+Math.round(tilt),y-7,c.duneWood);px(g,x,y,c.duneFrame);
  px(g,x+Math.round(Math.sin(phase)*2),y-4,c.duneCanvas);
  px(g,x-Math.round(Math.cos(phase)*2),y-2,c.duneGlaze);
}

function drawDesertTopMat(g) {
  const [x,y]=desertTop,c=PAL;
  farmOval(g,x-1,y+2,15,5,c.duneShade);
  farmOval(g,x-1,y+1,14,5,c.duneRugStripe);
  farmOval(g,x-1,y+1,11,3,c.duneSandCool);
  for(let i=-9;i<=9;i+=4)px(g,x+i,y+3,c.duneGlaze);
  farmOval(g,x-10,y-5,4,3,c.duneClothDark);
  rect(g,x-12,y-7,4,1,c.duneGrain);
}

function drawDesertEntry(g) {
  const c=PAL;
  rect(g,184,98,40,36,c.duneBrick);
  rect(g,187,103,34,31,c.duneArch);rect(g,190,99,28,4,c.duneArch);
  rect(g,193,94,22,6,c.duneOchre);rect(g,197,90,14,6,c.duneArch);
  rect(g,190,104,28,30,c.duneFrame);rect(g,192,100,24,6,c.duneFrame);rect(g,198,94,12,7,c.duneFrame);
  rect(g,193,105,22,28,c.duneWood);rect(g,194,102,20,4,c.duneWood);
  for(const x of [196,201,206,211]) {
    rect(g,x,104,1,29,c.duneFrame);
    rect(g,x+1,106,1,25,c.duneMortar);
  }
  for(const [y,ink] of [[108,c.duneFrame],[122,c.duneFrame],[124,c.duneOchre]])rect(g,193,y,22,1,ink);
  rect(g,204,113,3,8,c.duneIndigo);rect(g,205,114,1,3,c.duneRugStripe);
  farmOval(g,207,118,2,1,c.duneCanvas);
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/7,x=204+Math.cos(a)*16,y=104-Math.sin(a)*12;
    px(g,x,y,c.duneMortar);
    if(i%2===1)px(g,x,y-1,c.duneWallLit);
  }
  for(let i=0;i<3;i++) {
    const x=188-i*3,y=133+i*3,w=33+i*6;
    rect(g,x,y,w,2,c.duneStone);rect(g,x,y,w,1,c.duneRugStripe);rect(g,x-1,y+2,w+2,1,c.duneMortar);
    px(g,x+13+i,y+1,c.duneSandCool);
  }
}

function drawDesertGround(g,R) {
  const c=PAL;
  for(let i=0;i<17;i++) {
    const x=R()*W, y=116+R()*59,n=12+R()*38;
    for(let j=0;j<3;j++) {
      const shift=j*3;
      townPixelLine(g,x+shift,y+shift,x+n*.47+shift,y+shift-2,j===1?c.duneSandEdge:c.duneShade);
      townPixelLine(g,x+n*.47+shift,y+shift-2,x+n+shift,y+shift-1,j===1?c.duneGrain:c.duneSandCool);
    }
  }
  for(let j=0;j<8;j++) {
    const y=141+j*4,curve=Math.sin(j*.65)*7,start=193-j*3+curve;
    for(let k=0;k<4;k++) {
      const x=start+k*9+(j%2)*3;
      rect(g,x-2,y,7+k%2,2,k%3?c.duneSandCool:c.duneStone);
      rect(g,x-2,y,6,1,c.duneGrain);
    }
  }
  for(const [x,y,s] of [[12,149,8],[23,164,6],[60,171,4],[300,151,6],[287,163,5],[305,174,8]]) {
    farmOval(g,x,y,s*.65,2,c.duneShade);
    rect(g,x-2,y-1,Math.floor(s*.65),1,c.duneStone);
    for(let i=0;i<5;i++)townPixelLine(g,x,y,x+(i-2)*2,y-2-(i%3)*2,i%2?c.dunePalm:c.dunePalmLit);
  }
  sceneMeterSpecks(g,[120,179],860,120,[c.duneShade,c.duneGrain,c.duneSand,c.duneStone]);
}

function drawDesertInn(g,R,_dry,only) {
  const c=PAL;
  if(only==='tower'){drawDesertEastWing(g);drawDesertTower(g);return;}
  if(only==='jar'){drawDesertJar(g);return;}
  if(only==='desertBench'){drawDesertBench(g,false);return;}
  if(only==='post'){
    for(const x of [26,178])rect(g,x,107,4,44,c.duneFrame);
    return;
  }
  if(only&&only!=='mask')return;
  sceneRidge(g,desertHorizon,110,c.duneFar);
  for(const [x,y,w,h] of [[4,67,29,31],[66,67,22,24],[278,69,31,28]]) {
    bambooPolygon(g,[[x,y+h],[x+w*.18,y+9],[x+w*.33,y+3],[x+w*.72,y+3],[x+w*.82,y+12],[x+w,y+h]],c.duneCliff);
    bambooPolygon(g,[[x+w*.18,y+9],[x+w*.33,y+3],[x+w*.68,y+3],[x+w*.51,y+13],[x+w*.35,y+h],[x,y+h]],c.duneFar);
    rect(g,x+w*.22,y+12,w*.49,1,c.duneOchre);
  }
  sceneRidge(g,desertDunes[0],119,c.duneRidge);
  sceneRidge(g,desertDunes[1],130,c.duneLight);
  for(const profile of desertDunes)for(let x=0;x<W;x++) {
    const y=bambooProfile(profile,x),off=(Math.sin(x*.056)+1)*3;
    rect(g,x,y+3+off,1,3,x%7<5?c.duneGrain:c.duneSandEdge);
  }
  rect(g,0,116,W,H-116,c.duneSand);
  drawDesertGround(g,R);
  drawDesertPalm(g,17,123,52);drawDesertPalm(g,42,124,41);
  drawDesertEastWing(g);
  drawDesertTower(g);
  rect(g,93,74,137,60,c.dunePlaster);
  rect(g,92,75,129,2,c.duneWallLit);rect(g,93,107,137,27,c.duneBrick);
  rect(g,93,108,137,2,c.duneArch);
  sceneChipShading(g,[95,77,132,53],354,130,[c.duneBrick,c.dunePlaster,c.duneArch]);
  rect(g,91,71,140,4,c.duneMortar);rect(g,91,70,141,2,c.duneWallLit);
  for(let x=98;x<211;x+=14){rect(g,x,66,7,5,c.dunePlaster);rect(g,x,66,7,1,c.duneWallLit);}
  rect(g,98,78,129,1,c.duneArch);
  for(let x=100;x<223;x+=7) {
    rect(g,x,80,3,1,x%2?c.duneOchre:c.duneGlaze);
    px(g,x+1,81,x%2?c.duneIndigo:c.duneMortar);
  }
  drawDesertWindow(g,113,98,23,17);drawDesertWindow(g,149,92,22,21);
  drawDesertEntry(g);
  for(const [x,y,w] of [[96,80,13],[132,81,14],[160,109,22],[171,120,13],[223,120,11],[276,128,14]]) {
    rect(g,x,y,w,1,c.duneMortar);rect(g,x+3,y+2,w-4,1,c.duneWallLit);
  }
  bambooPolygon(g,[[27,145],[51,133],[163,132],[194,148],[199,157],[16,154]],c.duneSandCool);
  bambooPolygon(g,[[40,147],[56,136],[160,136],[180,151],[147,155],[27,154]],c.duneShade);
  drawDesertTravelBags(g);
  for(const rug of desertRugs)drawDesertRug(g,rug.x,rug.y,rug.w,rug.x>90?c.duneClothDark:c.duneRug);
  for(const [x,y] of [[61,141],[147,142]]) {
    farmOval(g,x,y,8,3,c.duneFrame);farmOval(g,x,y-1,7,3,c.duneCloth);rect(g,x-5,y-3,9,1,c.duneRugStripe);
  }
  if(only==='mask')drawDesertCanopy(g);
  // The awning is drawn on the moving layer, above the shadow and below the pets.
  bambooPolygon(g,[[246,151],[291,151],[290,145],[253,145]],c.duneArch);
  rect(g,247,150,44,3,c.duneWood);rect(g,247,150,43,1,c.duneGrain);
  rect(g,250,152,4,6,c.duneFrame);rect(g,286,152,3,5,c.duneFrame);
  drawDesertJar(g);drawDesertJar(g,276,149,.7);drawDesertJar(g,286,149,.52);
  sceneLantern(g,...desertLamp,1,c.duneFrame,c.duneClothDark,c.duneRugStripe);
  drawDesertBench(g);
  drawDesertTopMat(g);
}

const desertSandBits=(()=>{
  const R=seeded(295);
  return Array.from({length:105},()=>[R()*W,R()*36,R(),R()]);
})();

const DESERT={
  id:'desert',name:'沙漠风塔驿站',seed:292,pageBg:'#a8785b',defaultClock:15.2,
  daynight:true,groundY:116,walkBehind:true,nightMax:.55,stream:false,
  skyGradient:{dry:['duneSky','V','duneHaze'],wet:['duneSky','V','duneHaze'],y1:94},
  horizon:x=>bambooProfile(desertHorizon,x),paintClouds:FARM.paintClouds,
  nightC:{duneSky:'#24354f',duneHaze:'#4d5268',duneWallLit:'#b29481',dunePlaster:'#ae806b',
    duneSand:'#87694f',duneClothLit:'#c2846f',dunePalm:'#3d5e57'},
  walk:{x0:8,y0:137,x1:311,y1:174},
  obstacles:[{x:25,y:144,w:6,h:6},{x:176,y:144,w:6,h:6},{x:249,y:146,w:43,h:9},{x:64,y:135,w:20,h:5},
    {x:192,y:131,w:21,h:5},{x:219,y:162,w:46,h:8}],
  casters:[{id:'tower',y:134},{id:'jar',y:154},{id:'post',y:153},{id:'desertBench',y:171}],petOcclusion:{},
  pets:scenePetSpawns([69,150],[186,165],[120,157],[236,161],[42,170],[211,163],[99,169],[149,146],[301,167]),
  seats:[...desertRugSeats,...desertBenchSeats],
  paint:drawDesertInn,
  subs:{wind:['风吹过风塔','驿站风静']},
  hitShapes:{
    copperChime:(x,y)=>x>=139&&x<=157&&y>=110&&y<=133,
    wind:(x,y)=>desertTowerAlpha[(y*W+x)*4+3]>127,
    cloth(x,y){
      const {left,right,back,front}=desertAwning;
      if(y<back-8||y>front+9)return false;
      const depth=clamp((y-back+8)/(front-back+8),0,1);
      return x>=lerp(left+27,left-2,depth)&&x<=lerp(right-17,right+4,depth);
    },
    sand:(x,y)=>y>=166,
  },
  hoverShapes:{wind:drawDesertTower,cloth:(g,it,fx,t)=>drawDesertCanopy(g,t,it.vis,false),jar:g=>drawDesertJar(g),
    copperChime:(g,it,fx,t)=>drawDesertCopperChime(g,t,it.vis*itemById.wind.vis,Math.max(0,it.aT)*it.vis),
    sand:g=>rect(g,0,168,W,11,PAL.w),lamp:g=>sceneLantern(g,...desertLamp,1,PAL.duneFrame,PAL.duneClothDark,PAL.duneRugStripe)},
  actions:[
    scenePlayMoment('return-desert-cushion','把坐垫拖回阴凉处',desertCushionHit,
      (g,fx)=>drawDesertCushion(g,desertCushionPosition(fx))),
    scenePlayMoment('spin-desert-top','玩木陀螺',[24,155,45,166],g=>drawDesertSpinningTop(g,...desertTop)),
    ...sceneBenchActions(desertBenchSeats,g=>drawDesertBench(g,false),'坐到织毯矮榻上'),
  ],
  sources:[
    {id:'copperChime',name:'铜风铃',x:148,y:122,r:129,base:.22,bed:[],accents:[{type:'duneCopperChime',every:9.5}],
      activeWhen:()=>itemById.wind.vis>.1,color:'#e4af76',petReact:false,ripple:false,fade:1},
    {id:'cloth',name:'遮阳布翻动',x:100,y:102,r:138,base:.36,bed:[],accents:[{type:'canopyRustle',every:9}],color:'#d88967',fade:1},
    {id:'jar',name:'陶罐滴水',x:261,y:143,r:120,base:.42,bed:[],accents:[{type:'clayDrop',every:3.4}],hit:{x:249,y:134,w:44,h:19},color:'#d99d78'},
    {id:'lamp',name:'驿站油灯',x:211,y:114,r:100,base:.18,bed:[],accents:[{type:'crackle',every:2.4}],hit:{x:205,y:109,w:14,h:17},color:'#f2c18a',ripple:false},
    {id:'wind',name:'风穿风塔',x:248,y:65,ambient:true,base:.61,bed:['towerAir'],accents:[],color:'#d1b496',fade:1.8},
    {id:'sand',name:'细沙扫过石板',x:155,y:168,ambient:true,base:.42,bed:['driftingSand'],accents:[],color:'#e0b783',fade:1.5},
  ],
  lights:[{x:211,y:123,r:61,rx:51,ry:59,item:'lamp',dark:true,soft:true,halo:true,haloA:.24,flicker:true}],
  overlay(g,layer,{t,dn,byId,fx}) {
    if(layer!=='back')return false;
    drawDesertCanopy(g,t,byId.wind.vis*byId.cloth.vis);
    drawDesertCopperChime(g,t,byId.copperChime.vis*byId.wind.vis,Math.max(0,byId.copperChime.aT)*byId.copperChime.vis);
    if(!fx.moment?.playing||fx.moment.def.id!=='spin-desert-top')drawDesertSpinningTop(g,...desertTop);
    if(!fx.moment?.playing||fx.moment.def.id!=='return-desert-cushion') {
      drawDesertCushion(g,fx.environment.cushion);
    }
    if(dn.lit>.09 && byId.lamp.vis>.18)sceneLantern(g,...desertLamp,1,PAL.duneFrame,PAL.glassGold,PAL.glassHot);
    if(byId.jar.vis>.08) {
      const u=(t/3.3)%1;
      if(u>.45&&u<.74)px(g,266,145+Math.round(((u-.45)/.29)**2*6),PAL.X);
      if(u>.74&&u<.90)rect(g,264,153,Math.round((u-.7)*25),1,PAL.glassBasin);
    }
    return true;
  },
  environment:{create:()=>({cushion:{x:100,y:156}}),front(g,fx,byId,t){
    const wind=byId.sand.vis*(.25+.75*byId.wind.vis);
    if(wind<.04)return;
    g.save();
    for(const [x,y,s,a] of desertSandBits) {
      const yy=143+y,xx=(x+t*(9+s*19))%W;
      if((xx<178&&yy<159)||a>wind)continue;
      g.globalAlpha=wind*.3*(.42+.58*Math.sin(x+t*.64)**2);
      rect(g,xx,yy,1+Math.round(a*4),1,s>.5?PAL.duneGrain:PAL.duneShade);
    }
    g.restore();
  }},
};
