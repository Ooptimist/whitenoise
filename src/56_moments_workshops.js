'use strict';

{
  const {c,g}=makeCanvas(18,12);
  farmOval(g,9,6,8,4,PAL.filmBlack);
  farmOval(g,9,5,7,4,PAL.filmRim);
  farmOval(g,9,4,6,3,PAL.filmSilver);
  for(const x of [5,9,13])rect(g,x,4+(x===9),2,1,PAL.filmBox);
  px(g,9,3,PAL.filmGold);
  momentImages.workshopFilm=c;
}

function playPrintPaper() {
  playScenePropSound({...cabinPropRecordings.page,gain:.42},null,AE.bus);
}

function playPrintType() {
  const track=printshopRecordingGroups.type.tracks[0];
  playScenePropSound({...track,gain:track.gain*.3},null,AE.bus);
}

sceneMoments.printshop=[
  momentDefinition('print-a-proof','试印一张画','宠物走到手柄旁，压版落下再抬起，留下一张新印好的小画。',[[182,144,1]],[],{
    duration:4.7,gestures:['look'],preview:{clock:15.8,focus:[165,69,271,155]},
    begin(){fx.environment.proof=false;},
    events:[[.52,()=>sceneMomentAccent('pressType',itemById.type)],[.75,()=>{fx.environment.proof=true;}]],
  }),
  momentDefinition('stamp-a-proof','给校样盖章','宠物来到工作台旁，给印好的校样盖一枚红印。',[[166,146,-1]],[],{
    duration:3.5,gestures:['look'],preview:{clock:19.2,focus:[101,77,182,155]},
    begin(){fx.environment.sealed=false;},
    events:[[.51,()=>{fx.environment.sealed=true;playScenePropSound(studyPropRecordings.studyLoanStamp,null,AE.bus);}]],
  }),
  momentDefinition('print-roll-paper','拨一拨纸团','宠物把纸团拨出去，绕到另一边再把它推回来。',[[38,165,1]],[],{
    duration:3.7,gestures:['look'],preview:{clock:15.8,focus:[25,132,89,175]},commitWalk:true,
    motion:u=>u>.31&&u<.68,face:u=>u<.69?1:-1,
    pose(u){
      const walk=printToyEase(u,.31,.68),loop=Math.sin(walk*Math.PI);
      const nudge=smooth01(1-Math.abs(u-.24)/.09)+smooth01(1-Math.abs(u-.73)/.08);
      return {dx:Math.round(walk*36+nudge*(u<.5?2:-2)),dy:Math.round(loop*5-nudge)};
    },
    events:[[.25,playPrintPaper],[.74,playPrintPaper]],
  }),
  momentDefinition('print-stack-type','玩活字积木','宠物轻碰两块旧活字，看它们晃开，再轻轻拨拢。',[[86,153,1]],[],{
    duration:2.75,gestures:['look'],preview:{clock:15.8,focus:[73,125,111,160]},
    pose(u){
      const nudge=smooth01(1-Math.abs(u-.31)/.1)+smooth01(1-Math.abs(u-.72)/.12);
      return {dx:Math.round(nudge*3),dy:Math.round(-nudge*2)};
    },
    events:[[.33,playPrintType],[.73,playPrintType]],
  }),
  momentDefinition('print-paper-bird','逗一逗折纸鸟','宠物碰一下纸鸟，纸翼轻轻扇动，飞起一小圈又落回纸垫。',[[281,159,1]],[],{
    duration:3.15,gestures:['look'],preview:{clock:15.8,focus:[262,125,316,173]},
    pose(u){
      const nudge=smooth01(1-Math.abs(u-.27)/.1);
      const hop=Math.sin(clamp((u-.47)/.23,0,1)*Math.PI);
      return {dx:Math.round(nudge*3),dy:Math.round(-nudge-hop*3)};
    },
    events:[[.28,playPrintPaper],[.82,playPrintPaper]],
  }),
];

sceneMoments.karst=[
  momentDefinition('tap-karst','敲一敲石钟','宠物靠近岸边的石钟，洞中传出几声回音，水面漾开小圈。',[[244,149,-1]],[],{
    duration:3.8,gestures:['look'],preview:{clock:17.5,focus:[169,87,269,167]},
    events:[[.33,()=>{
      fx.environment.echoAt=time;
      sceneMomentAccent('caveStoneTap',itemById.echo);
    }]],
    front(g,u){
      if(u>.32&&u<.69)momentAccent(g,239,130,(u-.32)/.37,PAL.caveVein,6);
    }
  }),
  momentDefinition('karst-pearls','观察水里的洞珠','宠物到池边低头看，浅水轻轻晃出两圈涟漪，露出水里的圆珠。',[[128,151,-1]],[],{
    duration:3.7,gestures:['look'],preview:{clock:17.5,focus:[89,103,150,170]},
    pose(u){
      const bend=smooth01((u-.13)/.25)*(1-smooth01((u-.68)/.18));
      return {dx:-Math.round(bend*2),dy:Math.round(bend*2)};
    },
    back(g,u){
      const [x,y]=cavePearlPool;
      for(let i=0;i<2;i++){
        const ripple=(u-.32-i*.16)/.31;
        if(ripple>=0&&ripple<1){
          const r=1+Math.round(ripple*5);
          rect(g,x-r,y-4,r*2,1,ripple<.50?PAL.caveGlint:PAL.caveReflect);
          if(ripple<.38)px(g,x+2,y-2,PAL.cavePearl);
        }
      }
    },
    events:[[.35,()=>{
      const pool=itemById.rims;
      if(pool.on&&pool.src)playScenePropSound({id:'greenhouse-leaf-drip-01',gain:.7},null,pool.src.gain);
    }]],
  }),
  momentDefinition('karst-survey-map','翻看洞穴图','宠物在勘测台旁翻开手绘洞穴图，停下来看看河道。',[[158,158,1]],[],{
    duration:3.5,gestures:['look'],preview:{clock:17.5,focus:[135,113,193,174]},
    events:[[.34,()=>playCabinPropSound('page')]],
  }),
];

sceneMoments.projection=[
  momentDefinition('change-film-reel','换一卷胶片','宠物从后墙的胶片柜取出一卷胶片，带到放映机旁装好。', [filmReelPickup],[
    momentTrack('workshopFilm',[0,...filmReelBox,0,.72,0],[.16,...filmReelBox,0,.72,1],[.30,'a',-5,-7,0,.78],
      [.58,'a',-7,-8,0,.78],[.70,215+filmMachineOffsetX,114+filmMachineOffsetY,-.18,.78],
      [.80,209+filmMachineOffsetX,103+filmMachineOffsetY,-.35,.62],[.9,209+filmMachineOffsetX,103+filmMachineOffsetY,-.4,.48,0]),
  ],{
    duration:5.2,gestures:['look'],transfer:{at:.33,to:filmServiceSpot},preview:{clock:19.4,focus:[12,32,291,174]},
    events:[[.64,()=>{fx.environment.swap=true;sceneMomentAccent('filmFlutter',itemById.film);}],
      [.86,()=>{nextProjectionFilm(fx.environment);fx.environment.filmAge=.72;fx.environment.swap=false;}]],
    cancel(){fx.environment.swap=false;},
  }),
];

sceneMoments.weatherstation=[
  momentDefinition('record-alpine-weather','记录风速','宠物到观测桌边读取风速，记录纸上留下三道铅笔记号。',[[176,164,-1]],[],{
    duration:4.5,gestures:['sit'],preview:{clock:10.6,focus:[116,109,194,172]},
    begin(job){
      fx.environment.mark=0;
      job.data.useStool=petSeatAvailable(metStoolSeat,job.actors[0].pet);
    },
    pose(u,i,job){
      if(!job.data.useStool)return null;
      const pet=job.actors[i].pet,lift=smooth01(u/.21)*(1-smooth01((u-.84)/.16));
      return {dx:(metStoolSeat.x-pet.x)*lift,dy:(metStoolSeat.y-pet.y)*lift};
    },
    events:[[.39,()=>{fx.environment.mark=1;sceneMomentAccent('metFlag',itemById.cups);}],
      [.52,()=>{fx.environment.mark=2;}],[.65,()=>{fx.environment.mark=3;}]],
  }),
];

sceneMoments.watermill=[
  momentDefinition('open-mill-sluice','拉起水闸','宠物靠近闸柄，水闸抬起，水轮随着水流短暂加快。',[[219,149,-1]],[],{
    duration:4.8,gestures:['look'],preview:{clock:15.2,focus:[115,84,248,164]},
    events:[[.48,()=>sceneMomentAccent('millCog',itemById.wheel)]],
  }),
  momentDefinition('mill-feed-fish','给河鱼撒谷粒','宠物从岸边的篮子里抓一小撮谷粒，河鱼慢慢游过来。',[[230,153,1]],[],{
    duration:5.1,gestures:['look'],preview:{clock:15.2,focus:[199,104,269,165]},
    events:[[.44,()=>{fx.environment.feedAt=time;playScenePropSound({id:'greenhouse-leaf-drip-01',gain:.18},null,AE.bus);}]],
    back(g,u){
      const c=PAL,p=clamp((u-.25)/.19,0,1);
      if(p<=0||p>=1)return;
      for(let i=0;i<5;i++)px(g,236-i*.9+p*(i-3),140-Math.sin(p*Math.PI)*10-p*12+i%2,c.millGrainGold);
    },
    pose(u){const lean=smooth01((u-.19)/.14)*(1-smooth01((u-.5)/.16));return {dx:Math.round(lean*2),dy:-Math.round(lean)};},
  }),
  momentDefinition('mill-launch-boat','试放小木船','宠物把木船放进岸边的回水，船漂过一小圈再回到岸边。',[[38,158,-1]],[],{
    duration:5.6,gestures:['look'],preview:{clock:15.2,focus:[8,112,75,165]},
    events:[[.31,()=>playGardenPropSound('gardenKoi')]],
    pose(u){
      const lean=smooth01((u-.11)/.12)*(1-smooth01((u-.34)/.14));
      return {dx:-Math.round(lean*2),dy:-Math.round(lean)};
    },
  }),
];
