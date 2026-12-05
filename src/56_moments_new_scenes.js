'use strict';

{
  const {c,g}=makeCanvas(17,12);
  townPixelLine(g,11,5,14,3,PAL.glassDeep);
  townPixelLine(g,14,3,16,5,PAL.glassEdge);
  townPixelLine(g,16,5,13,9,PAL.glassDeep);
  townPixelLine(g,7,8,2,4,PAL.glassSteel);
  townPixelLine(g,7,7,2,3,PAL.glassEdge);
  rect(g,0,2,3,3,PAL.glassPale);px(g,0,4,PAL.glassSteel);
  rect(g,6,4,8,6,PAL.glassFrame);rect(g,7,4,6,1,PAL.glassPale);
  rect(g,7,5,6,4,PAL.glassBasin);rect(g,7,5,1,4,PAL.glassEdge);
  momentImages.wateringCan=c;
}
{
  const {c,g}=makeCanvas(10,12);
  rect(g,1,1,8,10,PAL.glassWood);
  rect(g,2,1,6,8,PAL.glassWoodTop);rect(g,2,1,6,1,PAL.glassPale);
  rect(g,3,4,4,3,PAL.glassPale);px(g,5,5,PAL.glassLeaf);
  momentImages.seedPacket=c;
}

function glassWateringPoint(x,y,angle,dx,dy) {
  const cos=Math.cos(angle),sin=Math.sin(angle);
  return [x+dx*cos-dy*sin,y+dx*sin+dy*cos];
}

function glassWateringClimb(u) {
  return smooth01((u-.035)/.16)*smooth01((.99-u)/.16);
}

const glassSeedSounds = [
  {phase:.365,offset:.08,duration:.29,gain:.65},
  {phase:.476,offset:.37,duration:.47,gain:.6},
  {phase:.517,offset:.84,duration:.68,gain:.62},
];

sceneMoments.greenhouse=[
  momentDefinition('water-seedling','给育苗盆浇水','两只宠物跳到育苗盆旁，水壶倾斜，水缓缓浇进盆土。',[[149,154,1],[179,154,-1]],[
    momentTrack('wateringCan',[0,...glassWateringCanRest,0],[.26,...glassWateringCanRest,0],
      [.27,...glassWateringCanRest],[.36,176,119,0],[.44,172,117,-.56],[.64,172,117,-.56],
      [.74,176,119,0],[.82,...glassWateringCanRest],[.83,...glassWateringCanRest,0],[1,...glassWateringCanRest,0]),
  ],{duration:5.0,gestures:['look','look'],auto:true,preview:{clock:20.4,rain:true,focus:[125,97,197,159]},
    events:[[.42,()=>playGardenPropSound('gardenTea')]],
    pose(u,i){
      const climb=glassWateringClimb(u);
      return {dy:-Math.round((i?24:22)*climb+Math.sin(climb*Math.PI)*3),shadow:climb<.18};
    },
    back(g,u,job){
      const climb=glassWateringClimb(u);
      if(climb<.83)return;
      g.globalAlpha=smooth01((climb-.83)/.17)*.5;
      for(const {pet} of job.actors){
        const {x,y}=momentPose(pet);
        farmOval(g,x,y+1,5,1,PAL.glassGrout);
      }
    },
    front(g,u,job){
      const [x,y,angle]=momentTrackAt(job.def.tracks[0],job,u);
      const pour=smooth01((-angle-.34)/.16);
      if(pour>0) {
        const [nozzleX,nozzleY]=glassWateringPoint(x,y,angle,-8,-2);
        g.save();
        g.beginPath();g.rect(154,109,15,15);g.clip();
        g.globalAlpha=pour*.86;
        for(let i=0;i<6;i++) {
          const p=(u*12+i*.16)%1,xx=lerp(nozzleX,163,p),yy=lerp(nozzleY,124,p*p);
          rect(g,xx,yy,1,i<2?2:1,i%2?PAL.X:PAL.glassReflection);
        }
        g.restore();
      }
      if(u>.53 && u<.83) {
        const p=(u*15)%1;
        const fade=smooth01((u-.53)/.06)*smooth01((.83-u)/.10);
        g.globalAlpha=fade*.72;px(g,162,129+p*p*2,PAL.glassReflection);
        g.globalAlpha=fade*(1-p)*.58;rect(g,160-p*2,131,2+p*4,1,PAL.glassPale);g.globalAlpha=1;
      }
    }}),
  momentDefinition('sow-seeds','在育苗箱播种','拿起种子纸袋，沿育苗箱撒下种子。随后土里会冒出几片小叶。',[[275,167,-1]],[
    momentTrack('seedPacket',[0,263,141,0,.9,0],[.12,263,141,0,.9,1],[.24,'a',-7,-10,-.2,.9],
      [.35,260,133,-1.3,.9],[.64,237,133,-1.3,.9],[.77,'a',-7,-8,-.4,.9],[.95,263,141,0,.9,0]),
  ],{duration:4.8,gestures:['reach'],preview:{clock:20.4,rain:true,focus:[208,114,295,177]},
    events:glassSeedSounds.map(({phase,...track})=>
      [phase,()=>playScenePropSound({id:'greenhouse-seed-sowing-01',...track},null,AE.bus)]),
    finish(){
      if(fx.environment.plantedAt===null)fx.environment.plantedAt=time;
    },
    front(g,u){
      for(const [i,x] of [...glassPlantSlots].reverse().entries()){
        const v=(u-.34-i*.086)/.095;
        if(v<0||v>1)continue;
        const y=lerp(135,148,v*v);
        px(g,x,y,PAL.glassGold);px(g,x+2,y-2,PAL.glassWoodTop);
        if(v>.7)px(g,x-1,149,PAL.glassWoodTop);
      }
    }}),
];

sceneMoments.desert=[
  momentDefinition('return-desert-cushion','把坐垫拖回阴凉处','坐垫被风推离阴影，宠物拖回去，然后和同伴并排歇一会儿。',[[108,161,-1],[68,146,1]],[],
  {duration:5.4,gestures:['reach','sit'],transfer:{at:.53,to:[91,151,-1]},preview:{clock:15.2,focus:[42,114,138,169]},
    begin(job){job.data.cushion={...fx.environment.cushion};},
    finish(){fx.environment.cushion={...desertCushionHome};},
    front(g,u){
      const position=desertCushionPosition(fx),{x,y}=position;
      drawDesertCushion(g,position);
      if(u<.3)momentAccent(g,x,y,(u*3)%1,PAL.duneGrain,6);
    }}),
  momentDefinition('spin-desert-top','玩木陀螺','宠物把陀螺拨起来，它在编织垫上转一圈，慢下来后歪一下。',[[51,170,-1]],[],
  {duration:4.6,gestures:['reach'],preview:{clock:15.2,focus:[17,139,68,177]},
    front(g,u){
      const [x,y]=desertTop;
      const spin=smooth01((u-.14)/.86);
      const run=Math.sin(spin*Math.PI),phase=spin*(38-spin*12);
      const xx=x+Math.sin(spin*TAU)*run*6,yy=y+Math.sin(spin*5)*run*1.3;
      const wobble=spin>.69?Math.sin(spin*39)*.85*run:0;
      drawDesertSpinningTop(g,xx,yy,phase,wobble);
      if(spin>.05&&spin<.38)momentAccent(g,x,y,(spin-.05)/.33,PAL.duneGrain,8);
    }}),
];

sceneMoments.hotspring=[
  momentDefinition('bath-and-towel','坐到石沿泡脚','两只并排坐到石沿，一只踢起水花，另一只把干毛巾推过去。',[[107,161,1],[126,163,-1]],[
    momentTrack('towel',[0,'b',-4,-3,.05,.85,0],[.56,'b',-4,-3,.05,.85,0],[.65,'b',-4,-3,.05,.85,1],
      [.88,'a',5,-1,.09,.85],[1,'a',5,-1,0,.85]),
  ],{duration:5.4,gestures:['sit','sit'],preview:{clock:17.35,focus:[81,116,151,169]},auto:true,
    pose:(u,i)=>{
      const edge=smooth01(u/.22)*smooth01((1-u)/.17);
      const kick=i===0&&u>.37&&u<.68 ? Math.max(0,Math.sin((u-.37)*40))*1.5 : 0;
      return {dy:Math.round(-edge*(i?10:9)-kick)};
    },
    front(g,u){
      for(const [x,y,at] of [[108,149,.39],[112,150,.54]]) {
        const p=(u-at)/.27;
        momentWater(g,x,y,p,PAL.springRipple);
        if(p>0&&p<.77)momentAccent(g,x,y,p,PAL.springSteam,7);
      }
    }}),
];

sceneMoments.nightferry=[
  momentDefinition('signal-night-ferry','提灯迎接渡船','提灯走到岸边。渡船里的灯回应后，船慢慢驶回雾里。',[[117,151,1]],[
    momentTrack('lantern',[0,113,137,0,.80],[.21,'a',4,-7,.17,.84],[.52,'a',5,-8,0,.83],
      [.66,'a',5,-15,-.12,.84],[.85,'a',5,-15,.12,.84],[1,'a',5,-7,0,.84]),
  ],{duration:6.3,gestures:['wave'],transfer:{at:.43,to:[182,146,1]},
    needs:'先开启往返渡船',available:()=>itemById.ferry.on,preview:{clock:4.95,focus:[98,81,292,158]},
    begin(){fx.environment.travel=9.9;},
    events:[[.64,()=>playFerryCue(itemById.ferry,'ferryCall')],[.90,()=>{fx.environment.travel=25.7;}]],
    front(g,u,job){
      if(u<.55||u>.89)return;
      const p=ferryTripPose(fx.environment.travel), a=job.actors[0].pet;
      g.globalAlpha=.12+Math.sin((u-.55)*32)**2*.25;
      farmOval(g,a.x+5,a.y-14,8,5,PAL.ferryLamp);
      if(u>.66)farmOval(g,p.x-16,p.y-15,9,5,PAL.ferryLight);
      g.globalAlpha=1;
    }}),
  momentDefinition('launch-paper-boat','放一只纸船','从矮桌取走纸船，走到石阶旁放进水里，纸船顺着水面慢慢漂远。',[[249,168,-1]],[],
  {duration:5.5,gestures:['reach'],transfer:{at:.32,to:[179,147,-1]},
    preview:{clock:4.95,focus:[142,104,291,175]},
    events:[[.68,()=>{fx.environment.paperBoatAt=time;}]],
    front(g,u,job){
      if(u>=.68){
        momentWater(g,...ferryPaperLaunch,(u-.68)/.18,PAL.ferryFoam);
        return;
      }
      const pet=job.actors[0].pet,pose=momentPose(pet)??pet;
      const lift=smooth01(u/.20),release=smooth01((u-.44)/.24);
      const x=lerp(lerp(ferryPaperStation[0]-5,pose.x-6,lift),ferryPaperLaunch[0],release);
      const y=lerp(lerp(ferryPaperStation[1]-3,pose.y-7,lift),ferryPaperLaunch[1],release);
      drawFerryPaperBoat(g,x,y-Math.sin(release*Math.PI)*3);
    }}),
  momentDefinition('watch-ferry-binoculars','用望远镜看渡船','拿起旧行李箱上的望远镜，抬头向着渡船扫一圈，看完放回箱面。',[[49,166,-1]],[],
  {duration:4.4,gestures:['look'],preview:{clock:4.95,focus:[13,126,79,177]},
    face:u=>u>.27&&u<.79?1:-1,
    front(g,u,job){
      const {x,y}=momentPose(job.actors[0].pet);
      const lift=smooth01((u-.06)/.24)*smooth01((.97-u)/.22);
      const look=smooth01((u-.24)/.13)*smooth01((.83-u)/.14);
      const xx=lerp(ferryBinoculars[0],x-5+9*look,lift);
      const yy=lerp(ferryBinoculars[1],y-7-Math.round(look*2+Math.sin(u*19)*look*.7),lift);
      drawFerryBinoculars(g,xx,yy,look>.8&&Math.sin(u*21)>.35);
    }}),
];
