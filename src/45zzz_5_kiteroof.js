'use strict';

const roofLine=[[0,77],[18,73],[37,75],[58,69],[81,74],[99,77],[118,70],[143,65],[169,71],
  [188,68],[214,74],[232,70],[250,64],[272,68],[297,74],[320,68]];
const roofFloorY=132,roofCenter=160;
const roofTileRows=[132,140,150,164,180],roofSkyStops=['kiteSky','kiteSkyMid','kiteHaze'];
const roofScale=y=>sceneTileDepthScale(y,roofFloorY);
const roofProject=(column,y,height=0)=>[roofCenter+column*roofScale(y),y-height*roofScale(y)];
const roofAnchor=(x,y)=>[(x-roofCenter)/roofScale(y),y];
const roofAt=([column,y],u,v,height=0)=>roofProject(column+u,y+v,height);
const roofShadeAt=roofAnchor(54,155);
const roofShadeFootprint={left:-53,right:54,back:-17,front:0};
const roofMatFootprint={left:-50,right:51,back:-13,front:-2};
const roofParapetPosts=[9,106,210,308];
const roofTakeoff=[145,147];
const roofReelAt=roofAnchor(...roofTakeoff);
const roofBenchAt=roofAnchor(254,154);
const roofSeats=sceneBenchSeats('kiteBench',[240,262],145,160);
const roofKitePositions=[[37,45,.60,'kiteTurq',0],[255,39,.69,'kiteGold',1],[111,33,.48,'kiteViolet',0]];

function roofKitePose(e,i) {
  const u=e.windAge;
  if(i===3) return [lerp(177,173+Math.sin(u*.61)*15,e.flight),lerp(122,30+Math.sin(u*.94)*6,e.flight),
    lerp(.59,1,e.flight),lerp(-.75,Math.sin(u*.97)*.36,e.flight),'kiteCoral',1];
  const [x,y,s,color,kind]=roofKitePositions[i];
  return [x+Math.sin(u*.56+i)*11,y+Math.sin(u*.84+i*1.26)*6,s,Math.sin(u*.79+i)*.36,color,kind];
}

function roofKiteAt(e,x,y) {
  for(let i=0;i<=3;i++){
    const [cx,cy,size]=roofKitePose(e,i);
    if(Math.hypot(x-cx,y-cy)<10*size)return i;
  }
  return -1;
}

function drawRoofKite(g,x,y,size,tilt,color,kind,t) {
  const c=PAL,cos=Math.cos(tilt),sin=Math.sin(tilt);
  const fest=activeSceneFestival('kiteroof');
  const [fabric,shade,trim]=sceneFestivalColors[fest]??[c[color],c.kiteCanvas,c.kiteGold];
  const p=(dx,dy)=>[x+(dx*cos-dy*sin)*size,y+(dx*sin+dy*cos)*size];
  const tile=(points,ink)=>bambooPolygon(g,points.map(([a,b])=>p(a,b)),ink);
  let next=p(0,8);
  for(let i=1;i<=9;i++){
    const tangent=Math.sin(t*2-i*.75)*i*.63;
    const [xx,yy]=p(tangent,8+i*2.3);
    townPixelLine(g,...next,xx,yy,c.kiteWire);
    if(i%3===0)tile([[tangent,7+i*2.3],[tangent+3,8+i*2.3],[tangent-2,10+i*2.3]],fabric);
    next=[xx,yy];
  }
  if(kind===1){
    tile([[0,-7],[9,-7],[8,-1],[5,7],[0,4],[-5,7],[-8,-1],[-9,-7]],c.kiteDark);
    tile([[0,-6],[8,-6],[6,0],[5,5],[0,3]],fabric);
    tile([[0,-6],[-8,-6],[-6,0],[-5,5],[0,3]],shade);
    townPixelLine(g,...p(-8,-5),...p(8,-5),c.kiteDark);
  }else{
    tile([[0,-10],[8,-1],[0,9],[-8,-1]],c.kiteDark);
    tile([[0,-9],[7,-1],[0,-1]],fabric);tile([[7,-1],[0,8],[0,-1]],shade);
    tile([[0,8],[-7,-1],[0,-1]],fabric);tile([[0,-1],[-7,-1],[0,-9]],trim);
  }
  townPixelLine(g,...p(0,-7),...p(0,6),c.kiteDark);
  if(size>.55){
    townPixelLine(g,...p(-4,-3),...p(-1,-6),c.kiteWire);
    const [u,v]=p(1,-1);
    if(kind)px(g,u,v,c.kiteStucco);
    if(fest!=='none')townPixelLine(g,...p(1,2),...p(5,0),trim);
  }
}

function roofFace(g,anchor,points,color) {
  bambooPolygon(g,points.map(([x,y,z])=>roofAt(anchor,x,y,z)),color);
}

function drawRoofPost(g,anchor,x,y,height,width,face,lit,shade,foot=false) {
  const panel=(points,color)=>roofFace(g,anchor,points,color);
  const a=x-width/2,b=x+width/2;
  if(foot)panel([[a-2,y-1,0],[b+2,y-1,0],[b+2,y+2,0],[a-2,y+2,0]],shade);
  panel([[a,y,0],[b,y,0],[b,y,height],[a,y,height]],face);
  panel([[a,y,0],[a+width*.23,y,0],[a+width*.23,y,height],[a,y,height]],lit);
  panel([[b,y,0],[b,y-1.5,0],[b,y-1.5,height],[b,y,height]],shade);
}

function drawRoofSpool(g,phase=0) {
  const c=PAL,a=roofReelAt,face=(points,color)=>roofFace(g,a,points,color);
  for(const v of [-7,0])for(const u of [-24,24])drawRoofPost(g,a,u,v,17,5,c.kiteWood,c.kiteWoodLight,c.kiteOakEnd);
  face([[-25,0,10],[25,0,10],[25,0,13],[-25,0,13]],c.kiteOakEnd);
  face([[-30,1,16],[29,1,16],[29,1,20],[-30,1,20]],c.kiteOakEnd);
  face([[29,1,16],[29,-8,16],[29,-8,20],[29,1,20]],c.kiteDark);
  face([[-30,-8,20],[29,-8,20],[29,1,20],[-30,1,20]],c.kiteWoodLight);
  townPixelLine(g,...roofAt(a,-28,0,20),...roofAt(a,27,0,20),c.kiteBenchLight);
  face([[-24,-5,20],[-10,-7,20],[-7,-1,20],[-21,0,20]],c.kiteCanvas);
  townPixelLine(g,...roofAt(a,-21,-4,21),...roofAt(a,-11,-3,21),c.kiteCoral);
  const [x,y]=roofAt(a,5,-2,30);
  rect(g,x-7,y-2,14,7,c.kiteOakEnd);rect(g,x-6,y-2,12,5,c.kiteGold);
  for(let u=-4;u<=4;u+=2)rect(g,x+u,y-1,1,4,c.kiteWire);
  for(const u of [-7,7]){
    sceneReel(g,x+u,y,4,phase,[c.kiteDark,c.kiteCopper,c.kiteGold],4);
    px(g,x+u-1,y-1,c.kiteCanvas);
  }
  const [hx,hy]=roofAt(a,24,-1,22);
  rect(g,hx-2,hy-8,4,2,c.kiteIron);
  rect(g,hx-2,hy-6,5,6,c.kiteIron);
  rect(g,hx-1,hy-5,3,4,c.kiteGold);px(g,hx,hy-4,c.kiteCanvas);
  rect(g,hx-3,hy,6,1,c.kiteOakEnd);
}

function drawRoofBench(g) {
  const c=PAL,a=roofBenchAt,face=(points,color)=>roofFace(g,a,points,color);
  for(const v of [-9,0])for(const u of [-33,33]){
    drawRoofPost(g,a,u,v,v===-9?31:17,5,c.kiteIron,c.kiteCityGlass,c.kiteDark);
  }
  face([[-39,-9,17],[39,-9,17],[39,-9,23],[34,-9,32],[-34,-9,32],[-39,-9,28]],c.kiteIron);
  for(const z of [19,25]){
    face([[-36,-8.8,z],[36,-8.8,z],[36,-8.8,z+5],[-36,-8.8,z+5]],c.kiteWood);
    face([[-35,-8.5,z+2],[35,-8.5,z+2],[35,-8.5,z+5],[-35,-8.5,z+5]],c.kiteBenchLight);
    for(const u of [-30,30])px(g,...roofAt(a,u,-8.5,z+3),c.kiteIron);
  }
  face([[-38,1,9],[38,1,9],[38,1,13],[-38,1,13]],c.kiteOakEnd);
  for(const [v0,v1] of [[-8,-5],[-4,-2],[-1,1]]){
    face([[-38,v0,13],[38,v0,13],[38,v1,13],[-38,v1,13]],c.kiteWoodLight);
    townPixelLine(g,...roofAt(a,-37,v1,13),...roofAt(a,37,v1,13),c.kiteBenchLight);
  }
  for(const u of [-34,34]){
    const [x,y]=roofAt(a,u,-9,23),[v,w]=roofAt(a,u,1,17);
    townPixelLine(g,x,y,v,w,c.kiteIron);
    townPixelLine(g,x,y-1,v,w-1,c.kiteCityGlass);
  }
}

function drawRoofPlanter(g,x,y,rose=false) {
  const c=PAL;
  const a=roofAnchor(x,y),face=(points,color)=>roofFace(g,a,points,color);
  face([[-11,0,0],[11,0,0],[15,0,14],[-15,0,14]],c.kitePot);
  face([[11,0,0],[11,-5,0],[15,-6,14],[15,0,14]],c.kitePotShade);
  face([[-15,0,14],[-15,-7,14],[15,-7,14],[15,0,14]],c.kiteStucco);
  face([[-12,-1,14],[-12,-6,14],[12,-6,14],[12,-1,14]],c.kiteOakEnd);
  townPixelLine(g,...roofAt(a,-12,0,10),...roofAt(a,12,0,10),c.kiteRoofGlint);
  for(const [u,v,z,side] of [[-17,-2,28,-1],[-11,-3,39,-1],[-3,-5,45,1],[4,-1,37,1],[13,-4,31,1],[17,-1,24,1]]){
    const root=roofAt(a,u*.25,v,14),[b,c0]=roofAt(a,u,v,z);
    const mid=[(root[0]+b)/2+side*1.4,(root[1]+c0)/2];
    townPixelLine(g,...root,...mid,c.kiteLeafDeep);townPixelLine(g,...mid,b,c0,c.kiteGreen);
    const [mx,my]=mid;
    bambooPolygon(g,[[mx,my],[mx-side*3,my-4],[mx-side*7,my-4],[mx-side*5,my-1],[mx-side*2,my+1]],c.kiteLeafDeep);
    townPixelLine(g,mx,my,mx-side*5,my-3,c.kiteLeaf);
    bambooPolygon(g,[[b,c0+1],[b+side*2,c0-2],[b+side*6,c0-3],[b+side*5,c0],[b+side*2,c0+2]],c.kiteLeaf);
    townPixelLine(g,b,c0+1,b+side*4,c0-1,c.kitePlantAccent);
    if(Math.abs(u)>8||u===-3){
      const ink=rose?c.kiteCoral:c.kiteCanvas;
      rect(g,b-1,c0-4,3,2,ink);px(g,b,c0-5,ink);px(g,b,c0-3,c.kiteGold);
    }
  }
}

function drawRoofShade(g,t=0,wind=0,postsOnly=false,snow=0) {
  const c=PAL,a=roofShadeAt,face=(points,color)=>roofFace(g,a,points,color),top=53;
  const {left,right,back,front}=roofShadeFootprint;
  const post=(u,v)=>drawRoofPost(g,a,u,v,top,4,c.kiteIron,c.kiteCityGlass,c.kiteDark,true);
  if(postsOnly){for(const u of [left,right])post(u,front);return;}
  for(const v of [back,front])for(const u of [left,right])post(u,v);
  for(const u of [left,right]){
    face([[u-1,back,top-3],[u+2,back,top-3],[u+2,front,top-3],[u-1,front,top-3]],c.kiteDark);
    townPixelLine(g,...roofAt(a,u,-15,top-2),...roofAt(a,u,-6,top-11),c.kiteCopper);
  }
  const fold=u=>Math.sin((u+60)*.067-t*2.05)*wind*(1.7-.56*snow)+.53*Math.sin(u*.19);
  const spread=smooth01((snow-.06)/.85);
  face([[-59,-18,top],[60,-18,top],[60,1,top],[-59,1,top]],c.kiteCanvas);
  for(let u=-59,i=0;u<60;u+=11,i++){
    const end=Math.min(60,u+11),z0=top+fold(u),z1=top+fold(end);
    const stripe=i%2?c.kiteCoral:c.kiteCanvas;
    const hem0=z0-9-Math.sin(i*.92)*1.4,hem1=z1-9-Math.sin((i+1)*.92)*1.4;
    face([[u,-18,top],[end,-18,top],[end,1,z1],[u,1,z0]],stripe);
    face([[u,1,z0],[end,1,z1],[end,1,hem1],[u,1,hem0]],i%2?c.kiteCoral:c.kiteCanvas);
    townPixelLine(g,...roofAt(a,u,1,hem0),...roofAt(a,end,1,hem1),i%2?c.kitePotShade:c.kiteShade);
    if(i%2)townPixelLine(g,...roofAt(a,u,-16,top),...roofAt(a,u,-1,z0),c.kiteCanvas);
  }
  townPixelLine(g,...roofAt(a,-59,-18,top),...roofAt(a,60,-18,top),c.kiteDark);
  for(const u of [-42,0,42])townPixelLine(g,...roofAt(a,u,1,top-1),...roofAt(a,u,1,top-5),c.kiteCopper);
  if(spread>.02){
    const edge=u=>-18+19*clamp(spread+(1-spread)*Math.sin(u*.16)*.09,0,1);
    const surface=(u,v)=>roofAt(a,u,v,top+fold(u)*(v+18)/19+1.3*snow);
    const rim=[];
    for(let u=-59;u<60;u+=4)rim.push(surface(u,edge(u)));
    rim.push(surface(60,edge(60)));
    bambooPolygon(g,[surface(-59,-18),surface(60,-18),...rim.slice().reverse()],c.farmSnow);
    if(spread>.7){
      const lip=rim.map(([x,y],i)=>[x,y+snow*(1.45+.36*Math.sin(i*.84))]);
      bambooPolygon(g,[...rim,...lip.reverse()],c.farmSnowSlope);
    }
  }
}

const roofTownBlocks=[
  [[-5,83,22,9,0],[17,86,20,8,1],[38,78,22,7,0],[58,86,21,6,2],[76,82,22,10,0],
    [98,78,24,8,1],[121,82,24,8,0],[145,84,24,8,2],[167,81,24,11,0],[192,83,23,8,1],
    [214,79,20,9,0],[233,83,23,8,2],[255,76,24,9,0],[278,83,25,6,1],[303,79,22,7,2]],
  [[-10,91,36,10,1],[23,92,23,7,2],[49,86,22,12,1],[73,98,26,10,0],[100,90,24,8,2],
    [124,96,23,8,1],[149,87,29,12,0],[181,92,22,10,2],[205,91,25,11,1],[232,98,21,8,0],
    [254,89,27,12,1],[286,94,24,7,2],[308,91,22,9,0]],
  [[-9,98,31,6,2],[35,100,20,9,0],[84,102,24,10,1],[120,101,22,8,0],[185,102,31,10,1],
    [219,98,18,10,2],[289,101,30,10,0]],
];

function drawRoofHouse(g,[x,y,w,h,form],depth,i) {
  const c=PAL,right=x+w,v=Math.max(3,Math.round(w*.23)),ridge=x+Math.round(w*.45);
  const walls=depth===0?[c.kiteCityFar,c.kiteCityIvory,c.kiteCityMoss]:
    [c.kiteCityWall,c.kiteCityIvory,c.kiteWall,c.kiteCityRust];
  const wall=walls[i%walls.length],shade=depth===0?c.kiteCityFar:c.kiteCityShadow;
  rect(g,x,y,w,114-y,wall);
  bambooPolygon(g,[[right-v,y],[right,y-2],[right,112],[right-v,114]],shade);
  rect(g,x,y+2,w-v,1,depth===0?c.kiteCityRust:c.kiteMasonry);
  if(form===2){
    rect(g,x-1,y-3,w+2,3,depth?c.kiteRoof:c.kiteFarRoof);
    rect(g,x,y-4,w,1,c.kiteCityRoofLight);
    rect(g,ridge-4,y-h,7,h-3,wall);
    rect(g,ridge-5,y-h,9,1,c.kiteFarRoofShade);rect(g,ridge-2,y-h+2,2,2,c.kiteCityGlass);
    if(depth&&i%2){
      rect(g,ridge-4,y-h-5,7,5,c.kiteMasonry);rect(g,ridge-6,y-h-5,11,1,c.kiteCityRoofLight);
      px(g,ridge-2,y-h-3,c.kiteCityGlass);px(g,ridge+1,y-h-3,c.kiteCityLamp);
    }
  }else{
    const leftTop=form===0?ridge-2:x+Math.round(w*.25);
    const rightTop=form===0?ridge+2:right-v-2;
    const cap=[[x-2,y],[leftTop,y-h],[rightTop,y-h],[right+2,y-1],[right-1,y+2],[x,y+2]];
    bambooPolygon(g,cap,depth===0?c.kiteFarRoof:i%2?c.kiteTile:c.kiteRoof);
    bambooPolygon(g,[[rightTop,y-h],[right+2,y-1],[right-1,y+2],[right-v-2,y]],depth===0?c.kiteFarRoofShade:c.kiteRoofDeep);
    townPixelLine(g,leftTop,y-h,rightTop,y-h,c.kiteCityRoofLight);
    if(depth>0)for(const k of (w>26?[.43,.73]:[.59])){
      const a=lerp(leftTop,x-1,k),b=lerp(rightTop,right-v-2,k),row=lerp(y-h,y,k);
      rect(g,a+1,row,b-a-2,1,k>.6?c.kiteTile:c.kiteCityRoofLight);
    }
  }
  if((i+depth)%3===0&&form!==2){
    rect(g,right-v,y-h-4,3,h*.52+4,depth?c.kiteMasonry:c.kiteCityFar);
    rect(g,right-v-1,y-h-4,5,1,c.kiteCityRoofLight);
  }
  for(let u=x+3,n=0;u<right-v-2;u+=depth===0?7:8,n++){
    const sy=y+4,glass=(n+i)%3===0?c.kiteCityLamp:c.kiteCityGlass;
    rect(g,u,sy,3,depth?5:4,glass);
    if(depth>0){
      rect(g,u-1,sy,1,4,c.kiteMasonry);
      rect(g,u-1,sy+5,5,1,c.kiteCityIvory);
      if(form===1&&n===1){
        rect(g,u-2,sy+4,7,1,c.kiteOakEnd);
        for(let k=u-2;k<u+4;k+=2)px(g,k,sy+3,c.kiteIron);
      }
    }
  }
}

function drawRoofCity(g) {
  const c=PAL;
  sceneRidge(g,roofLine,118,c.kiteFar);
  for(const [depth,row] of roofTownBlocks.entries()){
    for(const [i,building] of row.entries())drawRoofHouse(g,building,depth,i);
    if(depth===0)for(const [x,y,w] of [[15,90,9],[65,90,12],[114,92,8],[139,91,8],[198,89,8],[251,88,7],[313,93,10]]){
      farmOval(g,x,y,w,6,c.kiteCityMoss);farmOval(g,x-3,y-3,w*.67,4,c.kiteFar);
    }
  }
}

function drawRoofParapet(g) {
  const c=PAL,yTop=107;
  rect(g,0,yTop,W,25,c.kiteMasonry);
  rect(g,0,106,W,3,c.kiteShade);rect(g,0,129,W,3,c.kitePotShade);
  for(const [i,y] of [110,116,122,128].entries()){
    rect(g,0,y,W,1,c.kiteShade);
    rect(g,0,y+1,W,1,c.kiteWall);
    for(let x=(i%2)*10;x<W;x+=22)rect(g,x,y+1,1,5,c.kiteShade);
  }
  bambooPolygon(g,[[0,101],[320,101],[320,105],[0,105]],c.kiteStucco);
  rect(g,0,104,W,1,c.kiteTileRim);rect(g,0,105,W,2,c.kiteShade);
  for(const x of roofParapetPosts){
    rect(g,x-3,103,7,29,c.kiteMasonry);rect(g,x-3,105,2,27,c.kiteWall);
    rect(g,x+3,105,1,27,c.kitePotShade);
    rect(g,x-5,101,11,2,c.kiteStucco);rect(g,x-4,103,9,1,c.kiteShade);
  }
}

function drawRoofParapetSnow(g,_fx,_items,_t,dn) {
  const snow=dn.snowCover;
  if(snow<.045)return;
  const white=farmSeasonTone(dn,'farmSnow'),shade=farmSeasonTone(dn,'farmSnowSlope');
  for(let x=0;x<W;x++){
    const thickness=Math.round(4*smooth01((snow-.09-(1+Math.sin(x*.29))*.045)/.70));
    if(!thickness)continue;
    rect(g,x,101,1,thickness,white);
    if(thickness>=3)px(g,x,100+thickness,shade);
  }
  seasonSnowLedge(g,0,100,W,2,snow,white,shade);
  for(const x of roofParapetPosts)seasonSnowLedge(g,x-5,99,11,3,snow,white,shade);
}

function drawRoofMat(g) {
  const c=PAL,quad=(a,b,y0,y1,ink)=>bambooPolygon(g,[roofProject(a,y0),roofProject(b,y0),roofProject(b,y1),roofProject(a,y1)],ink);
  const [x,y]=roofShadeAt;
  const left=x+roofMatFootprint.left,right=x+roofMatFootprint.right;
  const back=y+roofMatFootprint.back,front=y+roofMatFootprint.front;
  quad(left,right,back,front+1,c.kiteShade);
  quad(left+2,right-2,back,front,c.kiteViolet);
  quad(left+5,right-5,back+1,front-1,c.kiteCanvas);
  quad(left+8,right-8,back+2,front-2,c.kiteViolet);
  for(const row of [back+3,front-4])quad(left+8,right-8,row,row+1,c.kiteRoofGlint);
  for(let u=left+5;u<right;u+=4)townPixelLine(g,...roofProject(u,front),...roofProject(u,front+2),c.kiteCanvas);
}

function drawRoofKit(g) {
  const c=PAL;
  for(const [x,y,w,h,ink] of [[70,140,24,11,c.kiteWood],[91,139,26,13,c.kitePot]]){
    const a=roofAnchor(x,y),tile=(points,color)=>roofFace(g,a,points,color);
    tile([[-w/2,0,0],[w/2,0,0],[w/2,0,h],[-w/2,0,h]],ink);
    tile([[w/2,0,0],[w/2,-5,0],[w/2,-5,h],[w/2,0,h]],c.kiteOakEnd);
    tile([[-w/2-1,-5,h],[w/2+1,-5,h],[w/2+1,0,h],[-w/2-1,0,h]],c.kiteBenchLight);
    townPixelLine(g,...roofAt(a,-w/2,0,h-3),...roofAt(a,w/2,0,h-3),c.kiteOakEnd);
    rect(g,...roofAt(a,-3,0,h-5),4,2,c.kiteGold);
  }
}

function paintKiteRoof(g,R,_dry,only) {
  const c=PAL;
  if(only==='kiteShade'){drawRoofShade(g);return;}
  if(only==='kiteShadePosts'){drawRoofShade(g,0,0,true);return;}
  if(only==='kiteBench'){drawRoofBench(g);return;}
  if(only==='kiteSpool'){drawRoofSpool(g);return;}
  if(only==='kitePotL'){drawRoofPlanter(g,16,153);return;}
  if(only==='kitePotR'){drawRoofPlanter(g,301,151,true);return;}
  if(only==='kiteKit'){drawRoofKit(g);return;}
  if(only&&only!=='mask')return;
  drawRoofCity(g);drawRoofParapet(g);
  sceneTileFloor(g,roofTileRows,roofCenter,48,[c.kiteFloorShade,c.kitePave,c.kitePaveLit,c.kiteGrout]);
  for(const y of roofTileRows.slice(0,-1))rect(g,0,y+1,W,1,c.kiteTileRim);
  for(let i=0;i<79;i++){
    const x=R()*W,y=136+R()*44;rect(g,x,y,1+R()*2,1,i%3?c.kitePave:c.kiteTileRim);
  }
  drawRoofMat(g);
  farmOval(g,145,148,17,2,c.kiteJoint);farmOval(g,254,154,27,2,c.kiteJoint);
  farmOval(g,16,153,11,2,c.kiteJoint);farmOval(g,301,151,11,2,c.kiteJoint);
  drawRoofKit(g);drawRoofPlanter(g,16,153);drawRoofPlanter(g,301,151,true);drawRoofBench(g);
}

function drawRoofPigeon(g,x,y,face,t) {
  const c=PAL,nod=Math.sin(t*3.7)>.85?1:0;
  g.save();g.translate(Math.round(x),Math.round(y));g.scale(face,1);
  bambooPolygon(g,[[-7,-3],[-5,-4],[-3,-5],[1,-5],[4,-3],[3,-2],[-2,-1],[-4,-2]],c.kiteBirdShade);
  bambooPolygon(g,[[-5,-3],[-3,-5],[-1,-5],[2,-4],[2,-3],[-1,-2],[-3,-2]],c.kiteWing);
  rect(g,-3,-3,3,1,c.kiteCityGlass);rect(g,1,-4,2,2,c.kiteIron);
  farmOval(g,3,-5+nod,2,2,c.kiteBirdShade);
  px(g,3,-6+nod,c.kiteDark);px(g,5,-5+nod,c.kiteGold);
  px(g,-1,-1,c.kiteCopper);px(g,2,-1,c.kiteCoral);
  g.restore();
}

const KITE_ROOF={
  id:'kiteroof',name:'盛夏风筝台',seed:725,pageBg:'#a6b4aa',defaultClock:12.25,daynight:true,groundY:132,
  subs:{cloth:['屋顶有风','风暂歇']},
  stream:false,walkBehind:true,nightMax:.41,horizon:x=>bambooProfile(roofLine,x),paintClouds:FARM.paintClouds,
  skyGradient:{dry:roofSkyStops,wet:roofSkyStops,y1:106},
  nightC:{kiteSky:'#223b5c',kiteSkyMid:'#3b5370',kiteHaze:'#58677d',kiteFar:'#4d6576',kiteWall:'#9c7d7e',
    kiteStucco:'#b88f89',kitePave:'#83747c',kitePaveLit:'#a08888',kiteCanvas:'#c2b29e',
    kiteCityFar:'#746d83',kiteCityMoss:'#607782',kiteCityWall:'#a48282',kiteCityIvory:'#af8e87',kiteCityRust:'#876f84',
    kiteCityShadow:'#6c5d77',kiteCityGlass:'#485870',kiteCityLamp:'#dfb775',kiteRoofDeep:'#755f74',
    kiteRoofGlint:'#ad7d7d',kiteWoodLight:'#a0837e',kiteBenchLight:'#bc9988',kiteIron:'#506772',
    kiteTileRim:'#a28b88',kiteMasonry:'#8d7280',kiteGrout:'#6f6479',kiteFloorShade:'#796770',
    kiteFarRoof:'#816b83',kiteFarRoofShade:'#6b5c77',kiteCityRoofLight:'#b18083'},
  walk:{x0:9,y0:147,x1:311,y1:175},
  obstacles:[{x:229,y:147,w:50,h:6},{x:130,y:142,w:31,h:5},{x:8,y:147,w:16,h:7},
    {x:294,y:146,w:14,h:5},{x:18,y:152,w:3,h:4},{x:88,y:152,w:3,h:4}],
  casters:[{id:'kiteShade',y:155,petOcclusion:false},{id:'kiteShadePosts',y:155,shadowAlpha:0},
    {id:'kiteBench',y:154},{id:'kiteSpool',y:148},{id:'kitePotL',y:153},{id:'kitePotR',y:151},{id:'kiteKit',y:140}],
  petOcclusion:{},
  pets:scenePetSpawns([53,161],[186,166],[249,172],[301,166],[16,170],[92,169],[150,173],[216,157],[263,162]),
  seats:roofSeats,paint:paintKiteRoof,
  actions:[scenePlayMoment('fly-a-kite-together','两只宠物一起放风筝',
    (x,y)=>sceneWorkshopCasterHit(KITE_ROOF,'kiteSpool',x,y),g=>drawRoofSpool(g)),
    ...sceneBenchActions(roofSeats,drawRoofBench)],
  hitShapes:{line:(x,y)=>roofKiteAt(fx.environment,x,y)>=0,
    cloth:(x,y)=>y<127&&sceneWorkshopCasterHit(KITE_ROOF,'kiteShade',x,y)},
  hoverShapes:{line:(g,_it,fx)=>{
    const e=fx.environment,at=roofKiteAt(e,state.px,state.py);
    drawRoofKite(g,...roofKitePose(e,at<0?3:at),e.windAge);
  },cloth:(g,_it,fx)=>drawRoofShade(g,fx.environment.windAge,itemById.cloth.vis,false,fx.snowCover),
    birds:g=>{drawRoofPigeon(g,263,103,1,0);drawRoofPigeon(g,279,103,-1,0);}},
  sources:[
    {id:'line',name:'筝线轻振',x:170,y:63,base:.24,ambient:true,bed:[],accents:[{type:'kiteLine',every:8.3}],color:'#d9bea3',petReact:false,ripple:false},
    {id:'cloth',name:'遮布轻拍',x:64,y:115,r:147,base:.33,bed:['air'],accents:[{type:'kiteCloth',every:6.4}],color:'#d9a890',petReact:false},
    {id:'birds',name:'远处鸽鸣',x:272,y:101,r:151,base:.24,bed:[],accents:[{type:'coo',every:11}],hit:{x:255,y:94,w:31,h:10},color:'#b6b2ad',ripple:false},
  ],
  lights:[{x:157,y:130,r:64,rx:75,ry:48,halo:true,haloA:.21,soft:true}],
  environment:{create:()=>({flight:0,windAge:0}),ground:drawRoofParapetSnow,update(dt,fx,byId){
    const e=fx.environment,job=fx.moment,runner=job?.def.id==='fly-a-kite-together'?job.traveling:null;
    const work=runner?lerp(.18,.87,smooth01((runner.x-170)/48)):
      sceneWorkshopPull(fx,'fly-a-kite-together',.17,.48,.93,1.08);
    e.flight=lerp(e.flight,work,1-Math.exp(-dt*(work>e.flight?2.6:.40)));
    e.windAge+=dt*(.23+.53*byId.cloth.vis+.24*byId.roofWind.vis);
  }},
  overlay(g,layer,{t,fx,byId}){
    if(layer!=='back')return false;
    const e=fx.environment,c=PAL,u=e.windAge;
    for(let i=0;i<3;i++)drawRoofKite(g,...roofKitePose(e,i),u);
    const kite=roofKitePose(e,3),[x,y]=kite;
    const [guideX,guideY]=roofAt(roofReelAt,15,-2,30);
    const elbowX=lerp(guideX,x,.55)-7*e.flight,elbowY=lerp(guideY,y+7,.57)+7*e.flight;
    townPixelLine(g,guideX,guideY,elbowX,elbowY,c.kiteJoint);townPixelLine(g,elbowX,elbowY,x,y+4,c.kiteWire);
    drawRoofKite(g,...kite,u);
    drawRoofShade(g,u,byId.cloth.vis,false,fx.snowCover);drawRoofSpool(g,e.flight*TAU*2.6);
    for(const [i,x] of [263,279].entries()){
      const motion=byId.birds.vis*Math.max(0,Math.sin(t*.37+i*1.9)-.75);
      drawRoofPigeon(g,x+motion*(i?8:-8),103-motion*13,i?-1:1,t+i);
    }
    return true;
  },
};
SCENES.push(KITE_ROOF);
