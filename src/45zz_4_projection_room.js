'use strict';

function filmReelHit(x,y) {
  const [cx,cy]=filmReelBox;
  return x>=cx-9&&x<=cx+10&&y>=cy-5&&y<=cy+3;
}

function drawFilmReelBox(g) {
  const c=PAL,[x,y]=filmReelBox;
  bambooPolygon(g,[[x-8,y],[x+10,y],[x+7,y-5],[x-6,y-5]],c.filmIron);
  rect(g,x-8,y,18,4,c.filmBox);
  townPixelLine(g,x-8,y,x+9,y,c.filmSilver);
  rect(g,x-2,y+1,5,2,c.filmBrass);
  farmOval(g,x+1,y-3,5,2,c.filmBlack);
  farmOval(g,x+1,y-4,4,1,c.filmRim);
}

function drawFilmCases(g) {
  const c=PAL,{left,right,back,front,height}=filmCaseCabinet;
  const at=(x,z,h=0)=>filmFloorPoint(x,z,h);
  const top=[at(left,back,height),at(right,back,height),at(right,front,height),at(left,front,height)];
  const [from,to]=[at(left,front),at(right,front)],faceY=top[3][1],width=to[0]-from[0];
  const x=from[0],foot=from[1];
  bambooPolygon(g,[top[0],top[3],at(left,front,5),at(left,back,5)],c.filmOakShade);
  bambooPolygon(g,[at(left,back,42),at(left,front,42),at(left,front,10),at(left,back,10)],c.filmWood);
  townPixelLine(g,...at(left,back,43),...at(left,front,43),c.filmOak);
  townPixelLine(g,...at(left,back,10),...at(left,front,10),c.filmOak);
  rect(g,x,faceY,width,foot-faceY-4,c.filmOakShade);
  rect(g,x+3,faceY+4,width-6,10,c.filmBlack);
  rect(g,x+3,faceY+15,width-6,6,c.filmWood);
  rect(g,x+3,faceY+14,width-6,1,c.filmOak);
  rect(g,x+8,faceY+17,13,2,c.filmBrass);
  rect(g,x+3,foot-5,width-6,1,c.filmBlack);
  for(const leg of [x+2,x+width-6]) {
    rect(g,leg,foot-6,4,6,c.filmOakShade);
    px(g,leg+1,foot-2,c.filmOak);
  }
  for(const [i,offset] of [6,13,20,27].entries()){
    const xx=x+offset,yy=faceY+5+i%2;
    rect(g,xx,yy,5,8,i%2?c.filmVelvet:c.filmBox);
    rect(g,xx+1,yy,2,6,i%2?c.filmSeatCloth:c.filmIron);
    rect(g,xx+1,yy+3,3,1,c.filmSilver);
  }
  bambooPolygon(g,top,c.filmOak);
  townPixelLine(g,...top[3],...top[2],c.filmBrass);
  townPixelLine(g,...top[0],...top[3],c.filmGold);
  for(const [world,z] of [[377,129],[421,127],[445,131]]) {
    const [cx,cy]=at(world,z,height);
    farmOval(g,cx,cy,6,2,c.filmOakShade);
    farmOval(g,cx,cy-2,6,2,c.filmIron);
    farmOval(g,cx,cy-2,4,1,c.filmSilver);
    px(g,cx+1,cy-2,c.filmBox);
  }
  drawFilmReelBox(g);
}

function drawProjectionWallArt(g) {
  const c=PAL;
  // Two hand-printed lobby cards, hung flush on the rear wall.
  for(const [x,y,w,h,theme] of [[106,39,30,48,0],[143,45,25,37,1]]) {
    rect(g,x+2,y+2,w,h,c.filmBlack);
    rect(g,x,y,w,h,c.filmOak);rect(g,x+1,y+1,w-2,h-2,c.filmBrass);
    rect(g,x+3,y+3,w-6,h-6,theme?c.movieNight:c.movieSand);
    rect(g,x+5,y+5,w-10,3,theme?c.movieFoam:c.movieRust);
    rect(g,x+8,y+10,w-16,1,theme?c.movieHaze:c.filmPaper);
    if(theme){
      pixCircle(g,x+17,y+17,4,c.movieSnow);pixCircle(g,x+18,y+16,3,c.movieNight);
      bambooPolygon(g,[[x+4,y+h-9],[x+10,y+18],[x+16,y+h-11],[x+w-4,y+20],[x+w-4,y+h-9]],c.movieHaze);
      for(const off of [7,11,15])px(g,x+off,y+14+off%4,c.movieFoam);
    }else{
      pixCircle(g,x+18,y+18,6,c.movieRose);
      bambooPolygon(g,[[x+4,y+29],[x+12,y+25],[x+20,y+27],[x+w-4,y+24],[x+w-4,y+h-9],[x+4,y+h-9]],c.moviePine);
      rect(g,x+17,y+23,4,13,c.movieCloud);
      rect(g,x+16,y+21,6,3,c.movieRust);
      for(const off of [5,9,12])rect(g,x+off,y+33+off%2,5,1,c.movieFoam);
    }
    rect(g,x+6,y+h-6,w-12,1,theme?c.filmSilver:c.filmPaper);
    px(g,x+w/2,y-2,c.filmBrass);
  }
  // Framed reel beside the ventilation grille.
  const [x,y]=[205,47];
  pixCircle(g,x+1,y+1,15,c.filmBlack);pixCircle(g,x,y,14,c.filmOakShade);
  pixCircle(g,x,y,12,c.filmOak);
  sceneReel(g,x,y,10,.24,[c.filmBlack,c.filmIron,c.filmBrass],5);
  px(g,x,y-12,c.filmSilver);
  rect(g,291,81,19,16,c.filmBlack);rect(g,293,82,16,13,c.filmOak);
  rect(g,295,84,12,9,c.movieCloud);rect(g,296,85,10,1,c.movieRust);
  for(const yy of [88,90])rect(g,296,yy,8,1,c.filmPaper);
}

const filmCeilingHeight=(filmFloorBack-25)/filmFloorBackScale;
const filmCeilingFixtures=[110,269,420].map(x=>{
  const z=127,edge=(dx,dz,h)=>filmFloorPoint(x+dx,z+dz,filmCeilingHeight-h);
  const canopy=[edge(-38,-2,0),edge(38,-2,0),edge(38,2,0),edge(-38,2,0)];
  const casing=[edge(-38,-2,9),edge(38,-2,9),edge(38,2,9),edge(-38,2,9)];
  const lens=[edge(-31,-2,9.6),edge(31,-2,9.6),edge(31,2,9.6),edge(-31,2,9.6)];
  const body=scenePolygonClip([canopy,casing,[canopy[3],canopy[2],casing[2],casing[3]]]);
  return {canopy,casing,lens,body,center:edge(0,0,9)};
});

function projectionFixtureAt(x,y) {
  return filmCeilingFixtures.findIndex(fixture=>filmHitContext.isPointInPath(fixture.body,Math.floor(x)+.5,Math.floor(y)+.5));
}

function drawProjectionFixture(g,index,enabled=false) {
  const lamp=filmCeilingFixtures[index],c=PAL;
  if(!lamp)return;
  const {canopy,casing,lens}=lamp;
  bambooPolygon(g,canopy,c.filmBlack);
  bambooPolygon(g,[canopy[0],canopy[3],casing[3],casing[0]],c.filmOakShade);
  bambooPolygon(g,[canopy[3],canopy[2],casing[2],casing[3]],c.filmWood);
  bambooPolygon(g,casing,c.filmBlack);
  bambooPolygon(g,lens,enabled?c.filmLamp:c.filmRim);
  townPixelLine(g,...casing[3],...casing[2],c.filmBrass);
}

function drawProjectionCeiling(g,on=false) {
  for(const i of filmCeilingFixtures.keys())drawProjectionFixture(g,i,on);
}

const filmWallLight=makeCanvas(W,H);
const filmCastObject=makeCanvas(W,H);
const filmCeilingWash=makeCanvas(W,H);
let filmRoomLightReady=false;

function prepareProjectionRoomLight() {
  if(filmRoomLightReady)return;
  filmRoomLightReady=true;
  const bounce=filmWallLight.g;
  bounce.save();
  bounce.beginPath();bounce.rect(filmWallCorner,25,W-filmWallCorner,filmFloorBack-25);bounce.clip();
  const reflection=bounce.createRadialGradient(213,82,12,213,82,116);
  reflection.addColorStop(0,'rgba(222,209,188,.50)');
  reflection.addColorStop(.52,'rgba(202,185,179,.26)');
  reflection.addColorStop(1,'rgba(202,185,179,0)');
  bounce.fillStyle=reflection;bounce.fillRect(0,0,W,H);
  // Screen bounce comes back from the left. Project the actual reel silhouette onto the rear wall.
  drawFilmMachine(filmCastObject.g);
  bounce.globalCompositeOperation='destination-out';
  bounce.transform(1.07,0,-.065,.83,21,-3);
  bounce.globalAlpha=.74;
  bounce.drawImage(filmCastObject.c,0,0);
  bounce.globalAlpha=.31;
  bounce.drawImage(filmCastObject.c,2,1);
  bounce.restore();

  const wash=filmCeilingWash.g;
  for(const [x,y] of [[120,88],[199,94],[278,97]]) {
    wash.save();
    wash.translate(x,y);wash.scale(1,1.53);
    const pool=wash.createRadialGradient(0,0,3,0,0,82);
    pool.addColorStop(0,'rgba(241,216,171,.30)');
    pool.addColorStop(.55,'rgba(222,188,144,.15)');
    pool.addColorStop(1,'rgba(222,188,144,0)');
    wash.fillStyle=pool;wash.fillRect(-82,-82,164,164);
    wash.restore();
  }
}

function drawProjectionRoomLight(g,e,items) {
  if(!projectionShowing(items,e)&&e.ceilingVis<.01)return;
  prepareProjectionRoomLight();
  g.save();g.globalCompositeOperation='screen';
  if(projectionShowing(items,e)) {
    g.globalAlpha=items.projector.vis*(1-e.ceilingVis*.53);
    g.drawImage(filmWallLight.c,0,0);
  }
  if(e.ceilingVis>.01) {
    g.globalAlpha=e.ceilingVis;
    g.drawImage(filmCeilingWash.c,0,0);
  }
  g.restore();
}

function drawProjectionCeilingGlow(g,power) {
  if(power<.01)return;
  const c=PAL;
  g.save();g.globalCompositeOperation='screen';
  for(const {center:[x,y],lens} of filmCeilingFixtures) {
    g.globalAlpha=power*.85;
    bambooPolygon(g,lens,c.filmLamp);
    g.globalAlpha=1;
    const halo=g.createRadialGradient(x,y,1,x,y,27);
    halo.addColorStop(0,'rgba(255,221,165,'+(.36*power)+')');
    halo.addColorStop(1,'rgba(255,221,165,0)');
    g.fillStyle=halo;g.fillRect(x-27,y-27,54,54);
  }
  g.restore();
}
