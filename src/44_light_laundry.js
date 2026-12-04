'use strict';

const laundrySunOpening=makeCanvas(W,H);
const laundrySunWash=makeCanvas(W,H);
const laundrySunOcclusion=makeCanvas(W,H);
const laundrySunPets=makeCanvas(W,H);
const laundryStreetShade=makeCanvas(W,H);
const laundryNightStreetShade=makeCanvas(W,H);
const laundryLampField=makeCanvas(W,H);
let laundrySunDoorLeft,laundrySunCasters,laundryOutdoorCasters,laundryStreetLamp,laundryCeilingLamps;

function laundryDirectSun(dn,cloudCover) {
  return dn.day*dn.sun.k*(1-smooth01(cloudCover));
}

function projectLaundryShadow(g,ray,baseY) {
  g.transform(1,0,-ray.x,-ray.y,baseY*ray.x,baseY*(1+ray.y));
}

function laundryStreetCasters() {
  if(laundryOutdoorCasters)return laundryOutdoorCasters;
  const tone='#fff';
  const shapes=laundrySkyline.map(([x,y,w],i)=>{
    const base=115+i%3*2;
    return [base,layer=>{
      rect(layer,x,y,w,base-y,tone);
      rect(layer,x+3,y-4,Math.max(7,w-8),4,tone);
    }];
  });
  shapes.push(
    [125,layer=>{
      rect(layer,8,83,43,42,tone);rect(layer,8,80,44,3,tone);
    }],
    [125,layer=>{
      rect(layer,82,70,27,55,tone);rect(layer,80,69,29,3,tone);
    }],
    [129,layer=>drawLaundryStreetTree(layer,tone,tone,tone)],
    [129,layer=>{
      rect(layer,73,95,2,34,tone);rect(layer,69,92,9,4,tone);
    }],
  );
  laundryOutdoorCasters=shapes.map(makeLaundryLightCaster);
  return laundryOutdoorCasters;
}

function paintLaundryParallelShadows(g,ray,casters) {
  g.clearRect(0,0,W,H);
  for(const {baseY,image} of casters) {
    g.save();
    projectLaundryShadow(g,ray,baseY);
    g.drawImage(image,0,0);
    g.restore();
  }
}

function drawLaundryStreetShadows(g,dn,cover,rain=0) {
  const moon=laundryMoonPower(dn,cover),sun=laundryDirectSun(dn,cover);
  const lamplight=dn.lit;
  if(Math.max(sun,moon,lamplight)<.015)return;
  const casters=laundryStreetCasters();
  if(!laundryStreetLamp&&lamplight>.015) {
    laundryStreetLamp=makeLaundryPointLight({x:73,y:129,height:35,rx:37,ry:14,poolY:134},casters.slice(0,-1),125);
  }
  g.save();
  g.beginPath();g.rect(0,125,W,20);g.clip();
  for(const [body,strength,tone,isMoon] of [
    [dn.sun,sun,'#62758b',false],[dn.moon,moon,'#465778',true],
  ]) {
    if(strength<.015)continue;
    const v=lightVector(body),ray={x:v.kx*.55,y:.055+v.ky*.73};
    const {c,g:shade}=laundryStreetShade;
    paintLaundryParallelShadows(shade,ray,casters);
    tintLaundryLightMask(shade,tone);
    g.globalCompositeOperation='multiply';
    if(isMoon) {
      const softened=laundryNightStreetShade.g;
      softened.clearRect(0,0,W,H);
      softened.save();
      softened.filter='blur(1px)';
      softened.globalAlpha=.82;
      softened.drawImage(c,0,0);
      softened.restore();
      if(laundryStreetLamp) {
        softened.save();
        softened.globalCompositeOperation='destination-out';
        softened.globalAlpha=lamplight*.94;
        softened.drawImage(laundryStreetLamp.field,0,0);
        softened.restore();
      }
      g.globalAlpha=strength*.86;
      g.drawImage(laundryNightStreetShade.c,0,0);
    } else {
      g.globalAlpha=strength*.17;
      g.drawImage(c,1,1);
      g.globalAlpha=strength*.68;
      g.drawImage(c,0,0);
    }
  }
  if(lamplight>.015) {
    const field=laundryLampField.g;
    field.clearRect(0,0,W,H);
    field.drawImage(laundryStreetLamp.field,0,0);
    tintLaundryLightMask(field,'#f3bd79');
    g.globalCompositeOperation='screen';
    g.globalAlpha=lamplight*(.46+rain*.09);
    g.drawImage(laundryLampField.c,0,0);
  }
  g.restore();
}

function laundryMoonPower(dn,cover) {
  return dn.moon.k*(1-.90*smooth01(cover));
}

function tintLaundryLightMask(g,color) {
  g.save();
  g.globalCompositeOperation='source-in';
  rect(g,0,0,W,H,color);
  g.restore();
}

function makeLaundryLightCaster([baseY,paint]) {
  const {c,g}=makeCanvas(W,H);
  paint(g);
  return {baseY,image:c,g};
}

function laundryLightCasterSpans(caster) {
  if(caster.spans)return caster.spans;
  const pixels=caster.g.getImageData(0,0,W,caster.baseY).data,spans=[];
  for(let y=0;y<caster.baseY;y++) {
    let x=0;
    while(x<W) {
      if(pixels[(y*W+x)*4+3]<128){x++;continue;}
      const left=x;
      while(x<W&&pixels[(y*W+x)*4+3]>=128)x++;
      spans.push([caster.baseY-y,left,x]);
    }
  }
  caster.spans=spans;
  return spans;
}

function makeLaundryPointLight(lamp,casters,floorY) {
  const {x,y,height,rx,ry,poolY}=lamp;
  const field=makeCanvas(W,H),blocked=makeCanvas(W,H),g=field.g;
  g.save();
  g.translate(x,poolY);
  g.scale(1,ry/rx);
  const glow=g.createRadialGradient(0,0,rx*.08,0,0,rx);
  glow.addColorStop(0,'#fff');
  glow.addColorStop(.43,'rgba(255,255,255,.67)');
  glow.addColorStop(.73,'rgba(255,255,255,.25)');
  glow.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=glow;g.fillRect(-rx,-rx,2*rx,2*rx);
  g.restore();
  g.clearRect(0,0,W,floorY);

  const marks=blocked.g;
  marks.beginPath();
  for(const caster of casters) {
    const depth=caster.baseY-y,sign=Math.sign(depth)||1;
    for(const [z,left,right] of laundryLightCasterSpans(caster)) {
      if(z>=height)continue;
      const near=height/(height-z+1),far=height/(height-z);
      const a=y+depth*near-sign*.55,b=y+depth*far+sign*.55;
      if(Math.max(a,b)<floorY||Math.min(a,b)>=H)continue;
      marks.moveTo(x+(left-x)*near,a);
      marks.lineTo(x+(right-x)*near,a);
      marks.lineTo(x+(right-x)*far,b);
      marks.lineTo(x+(left-x)*far,b);
      marks.closePath();
    }
  }
  marks.fill();
  g.save();
  g.globalCompositeOperation='destination-out';
  g.globalAlpha=.91;
  g.filter='blur(.8px)';
  g.drawImage(blocked.c,0,0);
  g.filter='none';
  g.globalAlpha=1;
  for(const {image} of casters)g.drawImage(image,0,0);
  g.restore();
  return {...lamp,field:field.c};
}

function prepareLaundrySunOpening(door) {
  const left=door[0][0];
  if(left===laundrySunDoorLeft)return;
  laundrySunDoorLeft=left;
  const g=laundrySunOpening.g;
  g.clearRect(0,0,W,H);
  g.save();
  // The fixed mullion and moving door hardware block the light at the window plane.
  rect(g,9,28,51,55,'rgba(255,255,255,.79)');
  rect(g,9,85,51,57,'rgba(255,255,255,.79)');
  rect(g,66,28,37,116,'#fff');
  g.globalCompositeOperation='destination-out';
  rect(g,left,28,39,116,'rgba(0,0,0,.17)');
  drawLaundryDoor(g,door);
  g.restore();
}

function laundryRoomSunCasters() {
  if(laundrySunCasters)return laundrySunCasters;
  const props=[
    [151,g=>{
      for(const {x,kind} of laundryMachines)drawLaundryMachine(g,x,kind,false);
      drawLaundryVendor(g,false);
      laundryPlant(g,293,83);
      drawLaundryShelves(g);
      drawLaundryClock(g);
      drawLaundryNotices(g);
    }],
    [152,drawLaundryCleaningTools],
    [153,g=>drawLaundryUmbrellaStand(g,false)],
    [163,g=>drawLaundryFoldTable(g,false)],
    [laundryLostBasket.y+11,g=>drawLaundryLostBasket(g,false)],
    [172,g=>drawLaundryBench(g,false)],
    [172+laundryClothesBasketOffset.y,g=>drawLaundryBasket(g,false)],
  ].sort(([a],[b])=>a-b);
  laundrySunCasters=props.map(makeLaundryLightCaster);
  return laundrySunCasters;
}

function prepareLaundryLightPets() {
  const visible=laundrySunPets.g;
  visible.clearRect(0,0,W,H);
  const actors=[];
  for(const pet of pets) {
    if(pet.vis<.02)continue;
    drawPetLayer(visible,petForeground(pet,petBox(pet)),layer=>drawPetSprite(layer,pet));
    if(!pet.on||pet.vis<.1||pet===dragPet||pet.laundryShelf)continue;
    const {x,y}=petRenderPose(pet);
    actors.push({pet,x,baseY:Math.max(laundryFloorY,pet.seat?.approach.y??y)});
  }
  return actors;
}

function paintLaundryFloorShade(g,ray,casters,actors) {
  paintLaundryParallelShadows(g,ray,casters);
  for(const {pet,baseY} of actors) {
    g.save();
    projectLaundryShadow(g,ray,baseY);
    drawPetSprite(g,pet);
    g.restore();
  }
}

function drawLaundryWindowLight(g,body,strength,color,door,casters,actors,moon) {
  const v=lightVector(body),ray={x:v.kx*.92,y:.12+v.ky*.86};
  const {c,g:wash}=laundrySunWash,opening=laundrySunOpening.c;
  prepareLaundrySunOpening(door);
  paintLaundryFloorShade(laundrySunOcclusion.g,ray,casters,actors);

  wash.clearRect(0,0,W,H);
  wash.save();
  wash.beginPath();wash.rect(0,laundryFloorY,W,H-laundryFloorY);wash.clip();
  wash.save();
  projectLaundryShadow(wash,ray,laundryFloorY);
  wash.drawImage(opening,0,0);
  wash.restore();
  wash.globalCompositeOperation='destination-out';
  if(moon) {
    wash.filter='blur(.8px)';
    wash.globalAlpha=.84;
    wash.drawImage(laundrySunOcclusion.c,0,0);
    wash.filter='none';
  } else {
    wash.globalAlpha=.27;
    wash.drawImage(laundrySunOcclusion.c,.65,.75);
    wash.globalAlpha=.93;
    wash.drawImage(laundrySunOcclusion.c,0,0);
  }
  wash.globalAlpha=1;
  for(const {image} of casters)wash.drawImage(image,0,0);
  wash.drawImage(laundrySunPets.c,0,0);
  wash.globalCompositeOperation='source-in';
  const fade=wash.createLinearGradient(0,laundryFloorY,0,H);
  fade.addColorStop(0,'rgba('+color+',.67)');
  fade.addColorStop(1,'rgba('+color+',.52)');
  wash.fillStyle=fade;wash.fillRect(0,laundryFloorY,W,H-laundryFloorY);
  wash.restore();
  g.save();
  g.globalCompositeOperation='screen';
  g.globalAlpha=strength;
  g.drawImage(c,0,0);

  // Intersect the same aperture rays with each object's depth, behind closer blockers.
  for(const {baseY,image} of casters) {
    wash.clearRect(0,0,W,H);
    wash.save();
    const fromWindow=(baseY-laundryFloorY)/ray.y;
    wash.drawImage(opening,fromWindow*ray.x,fromWindow);
    wash.globalCompositeOperation='destination-out';
    for(const near of casters) {
      if(near.baseY>=baseY)break;
      const travel=(baseY-near.baseY)/ray.y;
      wash.drawImage(near.image,travel*ray.x,travel);
    }
    wash.globalCompositeOperation='destination-in';
    wash.drawImage(image,0,0);
    wash.globalCompositeOperation='destination-out';
    wash.drawImage(laundrySunPets.c,0,0);
    wash.globalCompositeOperation='source-in';
    rect(wash,0,0,W,H,'rgba('+color+',.38)');
    wash.restore();
    g.drawImage(c,0,0);
  }
  g.restore();
}

function drawLaundryCeilingFloorLights(g,strength,casters,actors) {
  if(!laundryCeilingLamps) {
    laundryCeilingLamps=laundryFixtures.map(([x,w])=>
      makeLaundryPointLight({x:x+w/2,y:157,height:139,rx:84,ry:27,poolY:159},casters,laundryFloorY));
  }
  const {c,g:field}=laundryLampField;
  g.save();
  g.beginPath();g.rect(0,laundryFloorY,W,H-laundryFloorY);g.clip();
  g.globalCompositeOperation='screen';
  g.globalAlpha=strength*.41;
  for(const lamp of laundryCeilingLamps) {
    field.clearRect(0,0,W,H);
    field.drawImage(lamp.field,0,0);
    field.save();
    field.globalCompositeOperation='destination-out';
    field.drawImage(laundrySunPets.c,0,0);
    for(const {pet,x,baseY} of actors) {
      if(Math.abs(x-lamp.x)>lamp.rx+12)continue;
      field.save();
      const reach=lamp.height-8;
      projectLaundryShadow(field,{x:(x-lamp.x)/reach,y:(baseY-lamp.y)/reach},baseY);
      field.globalAlpha=.82;
      drawPetSprite(field,pet);
      field.restore();
    }
    field.restore();
    tintLaundryLightMask(field,'#d9e0cf');
    g.drawImage(c,0,0);
  }
  g.restore();
}

function drawLaundryRoomLighting(g,fx,dn,door,lampPower) {
  const cover=fx.environment.cloudCover;
  const sun=laundryDirectSun(dn,cover),moon=laundryMoonPower(dn,cover),lamps=lampPower*dn.lit;
  if(sun<.02&&moon<.04&&lamps<.02)return;
  const casters=laundryRoomSunCasters(),actors=prepareLaundryLightPets();
  if(sun>=.02) {
    const color='255,'+Math.round(lerp(222,188,dn.warm))+','+Math.round(lerp(167,119,dn.warm));
    drawLaundryWindowLight(g,dn.sun,sun,color,door,casters,actors,false);
  }
  if(moon>=.04)drawLaundryWindowLight(g,dn.moon,moon*.26,'174,201,255',door,casters,actors,true);
  if(lamps>=.02)drawLaundryCeilingFloorLights(g,lamps,casters,actors);
}
