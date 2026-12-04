'use strict';

const filmFloorRows=[122,133,147,162,H],filmFloorBack=filmFloorRows[0];
const filmWallVanishingX=154,filmTileWidth=42,filmWallTile=-4;
const filmFloorBackScale=sceneTileDepthScale(filmFloorBack,filmFloorBack);
// The wall meets the floor on the same depth line as the left grout seam.
const filmWallCorner=filmWallVanishingX+filmWallTile*filmTileWidth*filmFloorBackScale;
const filmWallHorizon=filmFloorBack-(H-filmFloorBack)*filmFloorBackScale/
  (sceneTileDepthScale(H,filmFloorBack)-filmFloorBackScale);
const filmMachineOffsetX=26,filmMachineOffsetY=7,filmMachineLensY=102,filmLensMountX=167;
const filmTable={left:191,right:280,back:151,front:162,height:44};
const filmCaseCabinet={left:355,right:461,back:122,front:134,height:48};
const filmServiceSpot=[241,168,-1];
const filmFace={left:14,right:80,top:64,bottom:111};
const filmFrame=[7,59,85,115];

function filmWallY(x,y) {
  return filmWallHorizon+(y-filmWallHorizon)*(filmWallVanishingX-x)/(filmWallVanishingX-filmWallCorner);
}

function filmWallQuad(left,top,right,bottom) {
  return [[left,filmWallY(left,top)],[right,filmWallY(right,top)],
    [right,filmWallY(right,bottom)],[left,filmWallY(left,bottom)]];
}

function filmWallX(u,left,right) {
  return filmWallVanishingX-1/lerp(1/(filmWallVanishingX-left),1/(filmWallVanishingX-right),u);
}

const filmScreenCenterX=filmWallX(.5,filmFace.left,filmFace.right);
const filmScreenCenterY=filmWallY(filmScreenCenterX,(filmFace.top+filmFace.bottom)*.5);
const filmLensPitch=Math.atan2(filmMachineLensY+filmMachineOffsetY-filmScreenCenterY,
  filmLensMountX+filmMachineOffsetX-filmScreenCenterX);
const filmLens=[filmLensMountX+filmMachineOffsetX-11*Math.cos(filmLensPitch),
  filmMachineLensY+filmMachineOffsetY-11*Math.sin(filmLensPitch)];
const filmWalkBack=128;
const filmWallObstacles=[];
for(let x=8;filmWallY(x,filmFloorBack)>filmWalkBack;x+=8) {
  filmWallObstacles.push({x:x+1,y:filmWalkBack-2,w:6,h:Math.ceil(filmWallY(x,filmFloorBack))-filmWalkBack});
}

function filmFloorPoint(x,y,height=0) {
  const scale=sceneTileDepthScale(y,filmFloorBack);
  return [filmWallVanishingX+(x-filmWallVanishingX)*scale,y-height*scale];
}

const filmReelBox=filmFloorPoint(435,filmCaseCabinet.front,20).map(Math.round);
const filmReelPickup=[filmReelBox[0]-2,filmCaseCabinet.front+7,-1];
const [filmCabinetLeft]=filmFloorPoint(filmCaseCabinet.left,filmCaseCabinet.back);
const [filmCabinetRight]=filmFloorPoint(filmCaseCabinet.right,filmCaseCabinet.front);
const filmCabinetObstacle={x:Math.floor(filmCabinetLeft),y:filmCaseCabinet.back,
  w:Math.ceil(filmCabinetRight-filmCabinetLeft),h:filmCaseCabinet.front-filmCaseCabinet.back};

function filmChairPoint(seat,x,depth,height=0) {
  return filmFloorPoint(seat.floorX+x,seat.floorY+depth,height);
}

const filmSeatRows=[43,105,148];
const projectSeats=[128,141,155,169].flatMap((floorY,i)=>filmSeatRows.map((floorX,j)=>{
  const [x,y]=filmFloorPoint(floorX-2,floorY+1,10);
  const [left]=filmFloorPoint(floorX-12,floorY+5);
  const [right,top]=filmFloorPoint(floorX+13,floorY-4,25);
  const approachY=Math.max(filmWalkBack+1,floorY+1);
  const [approachX]=filmFloorPoint(floorX+23,approachY);
  return {caster:'projectSeat'+(i*filmSeatRows.length+j),floorX,floorY,x:Math.round(x),y:Math.round(y),facing:-1,
    approach:{x:Math.round(approachX),y:approachY},
    hit:[Math.floor(left)-1,Math.floor(top),Math.ceil(right)+1,floorY+4]};
}));
const filmChairClickOrder=projectSeats.slice().reverse();
const filmChairArms=new WeakMap();
const filmChairArmScratch=makeCanvas(1,1);
const filmSeatObstacles=projectSeats.map(seat=>{
  const [left]=filmChairPoint(seat,-9,3),[right]=filmChairPoint(seat,9,-3);
  return {x:Math.round(left),y:seat.floorY-3,w:Math.round(right-left),h:5};
});
const [filmTableLeft]=filmFloorPoint(filmTable.left,filmTable.back);
const [filmTableRight]=filmFloorPoint(filmTable.right,filmTable.front);
const filmTableObstacle={x:Math.ceil(filmTableLeft),y:filmTable.back,w:Math.round(filmTableRight-filmTableLeft),
  h:filmTable.front-filmTable.back};

const filmScreenQuad=filmWallQuad(filmFace.left,filmFace.top,filmFace.right,filmFace.bottom);
const filmScreen=scenePolygonClip([filmScreenQuad]);
const filmFramePath=scenePolygonClip([filmWallQuad(...filmFrame)]);
const filmHitContext=makeCanvas(1,1).g;
const filmBeam=[[filmLens[0],filmLens[1]-2],filmScreenQuad[1],filmScreenQuad[0],
  filmScreenQuad[3],filmScreenQuad[2],[filmLens[0],filmLens[1]+2]];
const filmBeamOutsideScreen=new Path2D();
filmBeamOutsideScreen.rect(0,0,W,H);
filmBeamOutsideScreen.addPath(filmScreen);

function paintFilmFrame(g,left,top,right,bottom,color) {
  bambooPolygon(g,filmWallQuad(left,top,right,bottom),color);
}

function projectionShowing(items,environment) {
  return items.projector.vis>.13&&!environment.swap;
}

function drawProjectedScreenLight(g,power) {
  g.save();
  g.clip(filmScreen);
  g.globalCompositeOperation='screen';
  const wash=g.createRadialGradient(filmScreenCenterX,filmScreenCenterY,0,filmScreenCenterX,filmScreenCenterY,56);
  wash.addColorStop(0,'rgba(246,231,204,'+(.21*power)+')');
  wash.addColorStop(.50,'rgba(246,231,204,'+(.14*power)+')');
  wash.addColorStop(1,'rgba(246,231,204,'+(.06*power)+')');
  g.fillStyle=wash;
  g.fillRect(0,0,W,H);
  g.restore();
}

function drawProjectionScreen(g) {
  const c=PAL;
  const [left,top,right,bottom]=filmFrame;
  paintFilmFrame(g,left,top,right,bottom,c.filmBlack);
  paintFilmFrame(g,left+2,top+1,right-1,bottom-1,c.filmGold);
  paintFilmFrame(g,left+4,top+3,right-3,bottom-3,c.filmBox);
  paintFilmFrame(g,filmFace.left,filmFace.top,filmFace.right,filmFace.bottom,c.filmRim);
  for(let y=filmFace.top+5;y<filmFace.bottom;y+=7) {
    paintFilmFrame(g,filmFace.left+1,y,filmFace.right-1,y+1,c.filmIron);
  }
}

function drawProjectionPicture(g,t,film,power) {
  paintFilmPicture(t,film);
  g.save();g.clip(filmScreen);g.globalAlpha=power;
  const {left,right,top,bottom}=filmFace,width=filmPicture.c.width,height=filmPicture.c.height;
  for(let x=left;x<right;x++) {
    const u=(x-left)*(filmWallVanishingX-right)/((right-left)*(filmWallVanishingX-x));
    const yy=Math.floor(filmWallY(x,top));
    g.drawImage(filmPicture.c,Math.floor(u*width),0,1,height,x,yy,1,Math.ceil(filmWallY(x,bottom))-yy);
  }
  g.restore();
}

function drawFilmMachine(g,angle=0,on=false,loaded=0) {
  const c=PAL;
  const {left,right,back,front,height}=filmTable;
  const feet=[[left+8,back],[right-8,back],[left+8,front],[right-8,front]];
  for(const [x,y] of feet) {
    const [xx,base]=filmFloorPoint(x,y),[,top]=filmFloorPoint(x,y,height);
    const w=Math.round(3+3*sceneTileDepthScale(y,filmFloorBack));
    rect(g,xx,top,w,base-top,c.filmOakShade);
    rect(g,xx+1,top+2,2,base-top-3,c.filmWood);
    rect(g,xx,base-2,w,2,c.filmBlack);
  }
  const table=[[left,back],[right,back],[right,front],[left,front]].map(([x,y])=>filmFloorPoint(x,y,height));
  const [frontRight,frontLeft]=table.slice(2);
  const width=frontRight[0]-frontLeft[0];
  rect(g,frontLeft[0],frontLeft[1],width,7,c.filmOakShade);
  rect(g,frontLeft[0]+4,frontLeft[1]+2,width-8,3,c.filmWood);
  rect(g,frontLeft[0]+width/2-5,frontLeft[1]+2,10,2,c.filmBrass);
  rect(g,frontLeft[0]+2,frontLeft[1]+6,width-4,1,c.filmBlack);
  bambooPolygon(g,table,c.filmOak);
  const [backLeft,backRight]=table;
  townPixelLine(g,...backLeft,...backRight,c.filmWood);
  townPixelLine(g,...frontLeft,...frontRight,c.filmGold);
  g.save();g.translate(filmMachineOffsetX,filmMachineOffsetY);
  rect(g,160,114,63,6,c.filmBlack);rect(g,163,115,56,2,c.filmIron);
  rect(g,163,103,58,12,c.filmBlack);rect(g,165,87,49,25,c.filmBox);
  rect(g,168,87,43,3,c.filmIron);rect(g,203,92,11,14,c.filmIron);
  g.save();g.translate(filmLensMountX,filmMachineLensY);g.rotate(filmLensPitch);
  rect(g,-9,-5,13,10,c.filmBlack);
  rect(g,-10,-4,5,8,c.filmRim);
  rect(g,-12,-3,3,6,on?c.filmScreen:c.filmIron);
  g.restore();
  rect(g,173,101,22,6,c.filmBlack);rect(g,176,103,6,1,on?c.filmGold:c.filmIron);
  px(g,189,103,c.filmPeach);px(g,192,103,on?c.filmScreen:c.filmIron);
  townPixelLine(g,179,89,181,69,c.filmIron);townPixelLine(g,201,90,202,79,c.filmSilver);
  sceneReel(g,181,70,14,angle,[c.filmBlack,c.filmIron,loaded?c.filmGold:c.filmSilver]);
  sceneReel(g,206,77,10,-angle*.83,[c.filmBlack,c.filmIron,c.filmRim]);
  townPixelLine(g,181,84,201,86,c.filmBlack);
  rect(g,205,94,5,1,c.filmSilver);rect(g,205,98,5,1,c.filmBox);
  for(const x of [168,209])px(g,x,110,c.filmSilver);
  for(const x of [177,194])rect(g,x,108,3,1,c.filmIron);
  g.restore();
}

function drawProjectionVent(g,on=false,t=0) {
  const c=PAL;
  rect(g,258,48,39,28,c.filmBlack);rect(g,260,49,35,25,c.filmWood);
  rect(g,263,52,29,19,c.filmBox);
  sceneReel(g,277,61,8,on?t*5:0,[c.filmBlack,c.filmIron,c.filmRim],4);
  for(const y of [54,59,64,69])rect(g,262,y,30,1,c.filmBlack);
  for(const x of [261,294])for(const y of [51,72])px(g,x,y,c.filmGold);
}

function drawProjectionChair(g,seat) {
  const c=PAL;
  const point=(x,depth,height)=>filmChairPoint(seat,x,depth,height);
  for(const [x,depth] of [[-8,-4],[9,-4],[-8,4],[9,4]]) {
    const [xx,y]=point(x,depth,0),[,top]=point(x,depth,10);
    rect(g,xx,top,2,y-top,c.filmBlack);
    if(depth===4)px(g,xx,y-1,c.filmGold);
  }
  drawProjectionChairArm(g,seat,-5);
  bambooPolygon(g,[point(-10,-5,10),point(-7,-6,11),point(7,-6,11),point(9,5,10),point(-9,5,10)],c.filmSeatCloth);
  bambooPolygon(g,[point(-9,5,10),point(9,5,10),point(9,5,6),point(-9,5,6)],c.filmFold);
  townPixelLine(g,...point(-8,4,10),...point(7,4,10),c.filmVelvet);
  bambooPolygon(g,[point(7,-5,9),point(7,-5,23),point(10,-4,26),point(10,4,26),point(7,5,23),point(7,5,9)],c.filmFold);
  bambooPolygon(g,[point(7,-4,12),point(7,-4,23),point(9,-3,24),point(9,3,24),point(7,4,23),point(7,4,11)],c.filmSeatCloth);
  bambooPolygon(g,[point(7,5,9),point(7,5,23),point(10,4,26),point(12,4,23),point(12,4,7)],c.filmWood);
  townPixelLine(g,...point(7,-4,23),...point(8,3,24),c.filmPeach);
  townPixelLine(g,...point(7,4,11),...point(7,4,22),c.filmFold);
  drawProjectionChairArm(g,seat,5);
}

function drawProjectionChairArm(g,seat,depth) {
  const c=PAL,at=(x,height)=>filmChairPoint(seat,x,depth,height);
  townPixelLine(g,...at(-7,7),...at(-7,14),c.filmBlack);
  townPixelLine(g,...at(-8,13),...at(8,13),c.filmWood);
  townPixelLine(g,...at(-7,14),...at(7,14),c.filmGold);
}

function filmSeatedForeground(pet,box) {
  const seat=pet.seat;
  if(!seat||!projectSeats.includes(seat))return [];
  if(!filmChairArms.has(seat)) {
    const [left,top,right,bottom]=seat.hit;
    const layer=makeCanvas(right-left+1,bottom-top+1);
    filmChairArms.set(seat,drawPetOccluder(filmChairArmScratch.g,layer,left,top,seat.floorY+5,g=>{
      g.save();g.translate(-left,-top);drawProjectionChairArm(g,seat,5);g.restore();
    }));
  }
  const arm=filmChairArms.get(seat);
  return petMaskIntersects(arm,box)?[arm]:[];
}

function drawProjectionSeatShadows(g) {
  const c=PAL;
  for(const seat of projectSeats) {
    const [x,y]=filmChairPoint(seat,1,4,0);
    farmOval(g,x,y,Math.round(9*sceneTileDepthScale(y,filmFloorBack)),2,c.filmWall);
  }
}

function paintProjectionLeftWall(g) {
  const c=PAL;
  paintFilmFrame(g,0,25,filmWallCorner,filmFloorBack,c.filmWood);
  for(let i=0;i<5;i++) {
    const left=filmWallX(i/5,0,filmWallCorner)+1,right=filmWallX((i+1)/5,0,filmWallCorner)-1;
    paintFilmFrame(g,left,26,right,111,c.filmWall);
    paintFilmFrame(g,right-1,26,right,111,c.filmPaper);
  }
  for(const y of [24,30,109,115,120]){
    paintFilmFrame(g,0,y,filmWallCorner,y+2,c.filmBlack);
    paintFilmFrame(g,0,y,filmWallCorner,y+.7,c.filmGold);
  }
  rect(g,filmWallCorner-1,25,2,filmFloorBack-25,c.filmBlack);
  for(const [left,right] of [[0,10],[82,filmWallCorner-1]]) {
    for(let i=0;i<3;i++) {
      const x=filmWallX(i/3,left,right),end=filmWallX((i+1)/3,left,right);
      paintFilmFrame(g,x,54,end,113,i%2?c.filmFold:c.filmVelvet);
    }
    paintFilmFrame(g,left,93,right,94,c.filmGold);
  }
  paintFilmFrame(g,0,54,filmWallCorner-1,55.5,c.filmGold);
}

function paintProjection(g,R,_dry,only) {
  const c=PAL;
  if(only==='projectMachine'){drawFilmMachine(g);return;}
  if(only==='projectCases'){drawFilmCases(g);return;}
  const chair=projectSeats.find(seat=>seat.caster===only);
  if(chair){drawProjectionChair(g,chair);return;}
  if(only&&only!=='mask')return;
  rect(g,0,0,W,H,c.filmBlack);
  sceneTileFloor(g,filmFloorRows,filmWallVanishingX,filmTileWidth,[c.filmWall,c.filmFloor,c.filmWood,c.filmBlack]);
  sceneMeterSpecks(g,[129,179],453,76,[c.filmWood,c.filmFloor,c.filmPaper]);
  rect(g,filmWallCorner,25,W-filmWallCorner,filmFloorBack-25,c.filmWall);
  for(let x=filmWallCorner+4;x<W;x+=27){
    rect(g,x,25,Math.min(22,W-x),87,c.filmWood);
    rect(g,x+1,27,17,82,c.filmWall);rect(g,x+20,27,1,83,c.filmPaper);
  }
  for(const y of [23,30,107,113,119]){
    rect(g,filmWallCorner,y,W-filmWallCorner,3,c.filmBlack);
    rect(g,filmWallCorner,y,W-filmWallCorner,1,c.filmGold);
  }
  paintProjectionLeftWall(g);
  drawProjectionCeiling(g);
  drawProjectionScreen(g);
  drawProjectionWallArt(g);
  bambooPolygon(g,[[106,148],[224,148],[245,174],[89,174]],c.filmFold);
  townPixelLine(g,106,150,224,150,c.filmGold);rect(g,98,171,138,1,c.filmGold);
  for(const x of [123,153,183,213]){
    bambooPolygon(g,[[x-5,162],[x,156],[x+6,161],[x,166]],c.filmVelvet);
    px(g,x,161,c.filmGold);
  }
  drawProjectionVent(g);drawProjectionSeatShadows(g);
}

const PROJECTION={
  id:'projection',name:'旧戏院放映室',seed:491,pageBg:'#69525c',defaultClock:19.4,lightingHour:21,daynight:true,indoor:true,
  subs:{projector:['胶片放映中','放映机待机']},
  groundY:122,castShadows:false,nightMax:.5,stream:false,walkBehind:true,
  nightC:{filmBlack:'#261f31',filmWall:'#4d343e',filmScreen:'#f3dfae',filmPeach:'#c48574',
    filmFloor:'#503e50',filmWood:'#6c4c4c',filmVelvet:'#76374a',filmFold:'#5b2c43',filmSeatCloth:'#8e4056',filmBox:'#445062',
    filmGold:'#be9a71',filmRim:'#81828c',filmInk:'#78799a',filmFern:'#658a86',filmIron:'#736e80',filmSilver:'#ada8a2'},
  walk:{x0:8,y0:filmWalkBack,x1:312,y1:175},
  obstacles:[...filmWallObstacles,...filmSeatObstacles,filmTableObstacle,filmCabinetObstacle],
  casters:[{id:'projectMachine',y:filmTable.front},{id:'projectCases',y:filmCaseCabinet.front},
    ...projectSeats.map(seat=>({id:seat.caster,y:seat.floorY+4}))],petOcclusion:{},
  pets:scenePetSpawns([167,159],[235,171],[41,173],[285,170],[18,170],[175,168],[128,172],[259,164],[305,155]),
  paint:paintProjection,seats:projectSeats,
  actions:[scenePlayMoment('change-film-reel','换一卷胶片',filmReelHit,g=>drawFilmReelBox(g)),
    {name:'放映室顶灯',hit:(x,y)=>projectionFixtureAt(x,y)!==-1,
      tip:fx=>fx.environment.ceilingOn?'点击关灯':'点击开灯',
      activate:fx=>{fx.environment.ceilingOn=!fx.environment.ceilingOn;},
      outline:g=>drawProjectionFixture(g,projectionFixtureAt(state.px,state.py))},
    ...sceneBenchActions(filmChairClickOrder,drawProjectionChair,'坐下看电影').map((action,i)=>({
    ...action,hit:(x,y)=>sceneWorkshopCasterHit(PROJECTION,filmChairClickOrder[i].caster,x,y),
  }))],
  hitShapes:{
    projector:(x,y)=>y<118+filmMachineOffsetY&&sceneWorkshopCasterHit(PROJECTION,'projectMachine',x,y),
    screen:(x,y)=>filmHitContext.isPointInPath(filmFramePath,x+.5,y+.5),
    film:(x,y)=>sceneWorkshopCasterHit(PROJECTION,'projectCases',x,y),
  },
  hoverShapes:{projector:g=>drawFilmMachine(g),film:g=>drawFilmCases(g),vent:g=>drawProjectionVent(g),screen:g=>drawProjectionScreen(g)},
  sources:[
    {id:'projector',name:'放映机齿轮',x:182+filmMachineOffsetX,y:91+filmMachineOffsetY,base:.42,r:152,bed:['projectorRoll'],accents:[],color:'#dfbd87',petReact:false,fade:.65},
    {id:'film',name:'胶片沙沙',x:filmReelBox[0],y:filmReelBox[1],base:.26,r:110,bed:[],accents:[{type:'filmFlutter',every:5.4}],color:'#ce9e8b'},
    {id:'vent',name:'排风扇低转',x:277,y:58,base:.22,r:126,bed:['fan'],accents:[],hit:{x:258,y:48,w:39,h:28},color:'#97a8b1',petReact:false},
    {id:'screen',name:'银幕后的电流',x:filmScreenCenterX,y:filmScreenCenterY,base:.12,r:113,bed:['hum'],accents:[],color:'#c8b8a0',ripple:false,petReact:false},
  ],
  lights:[{x:filmLens[0],y:filmLens[1],r:29,rx:29,ry:20,item:'projector',halo:true,haloA:.13,soft:true},
    {x:filmScreenCenterX,y:filmScreenCenterY,r:65,rx:54,ry:89,item:'projector',a:.87,soft:true,
      strength:fx=>fx.environment.swap?0:1},
    ...[120,200,275].map(x=>({x,y:115,r:105,rx:92,ry:122,a:.69,soft:true,strength:fx=>fx.environment.ceilingVis})),
  ],
  environment:{create:()=>({speed:0,filmIndex:0,filmAge:2.5,swap:false,ceilingOn:false,ceilingVis:0}),
    update(dt,fx,items) {
      const e=fx.environment;
      e.speed+=dt*items.projector.vis;
      e.ceilingVis=lerp(e.ceilingVis,Number(e.ceilingOn),1-Math.exp(-dt*8));
      if(projectionShowing(items,e)){
        e.filmAge+=dt*items.projector.vis;
        if(e.filmAge>=filmReelDuration&&fx.moment?.def.id!=='change-film-reel')nextProjectionFilm(e);
      }
    },
    ground(g,fx,items){
      const e=fx.environment;
      drawProjectionRoomLight(g,e,items);
      if(projectionShowing(items,e))drawProjectionPicture(g,e.filmAge,e.filmIndex,items.projector.vis);
    },
    petForeground(fx,pet,box){return filmSeatedForeground(pet,box);},
    glow(g,fx,items){
      if(projectionShowing(items,fx.environment))drawProjectedScreenLight(g,items.projector.vis);
      drawProjectionCeilingGlow(g,fx.environment.ceilingVis);
    },
  },
  overlay(g,layer,{t,fx,byId,raw}){
    const e=fx.environment,show=projectionShowing(byId,e);
    if(layer==='glow'&&show){
      raw.save();
      raw.clip(filmBeamOutsideScreen,'evenodd');
      const light=raw.createLinearGradient(filmLens[0],filmLens[1],filmFace.left,filmLens[1]);
      const pulse=(.91+Math.sin(t*8.5)*.09)*byId.projector.vis;
      light.addColorStop(0,'rgba(252,227,183,'+(.40*pulse)+')');
      light.addColorStop(.25,'rgba(252,227,183,'+(.16*pulse)+')');
      light.addColorStop(1,'rgba(252,227,183,'+(.04*pulse)+')');
      bambooPolygon(raw,filmBeam,light);
      raw.restore();
    }
    if(layer!=='back')return false;
    if(e.ceilingVis>.14)drawProjectionCeiling(g,true);
    drawProjectionVent(g,byId.vent.vis>.15,t);
    drawFilmCases(g);
    drawFilmMachine(g,e.speed*3,show,e.filmIndex);
    for(const seat of projectSeats)drawProjectionChair(g,seat);
    return true;
  },
};
SCENES.push(PROJECTION);
