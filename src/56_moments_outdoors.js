'use strict';

sceneMoments.farm = [
  momentDefinition('catch-apples','秋天接果子','碰树枝，让果子滚下来，再拨进篮里。',[[285,115,-1],[258,115,1]],[
    momentTrack('basket',[0,248,111],[1,248,111]),
    momentTrack('apple',[0,288,78],[.22,286,78],[.41,281,110],[.48,273,105],[.6,264,110],[.73,254,111],[.8,248,108],[1,248,108]),
    momentTrack('apple',[0,277,74],[.31,277,75],[.55,269,108],[.71,257,109],[.89,250,110],[1,250,110]),
  ],{gestures:['hop','reach'],needs:'把四季轮切到秋天',available:()=>fx.season.autumn>.55,preview:{season:2},
    front(g,u){if(u<.44)momentAccent(g,287,84,(u-.15)*3,PAL.br1,10);}}),
  momentDefinition('roll-snowball','冬天滚雪球','将一小团雪滚大，在院里留下雪球。',[[109,155,1]],[
    momentTrack('snowball',[0,114,151,0,.42],[.27,119,150,.5,.62],[.57,126,148,1.3,.90],[.81,133,147,2,1.3],[1,133,147,2.8,1.42]),
  ],{gestures:['reach'],needs:'把四季轮切到冬天',available:()=>fx.season.winter>.65,preview:{season:3},
    pose:u=>({dx:Math.round(Math.min(1,u/.75)*17),dy:-Math.round(Math.sin(u*26)**2)}),linger:18,
    commitWalk:true,motion:u=>u<.73,
    trace:g=>{momentShadow(g,133,154,7);paintMomentSprite(g,'snowball',133,147,2.8,1.42);},
    front(g,u){momentAccent(g,110+u*22,155,(u*3)%1,PAL.farmSnow,7);}}),
  momentDefinition('wipe-paws','门槛擦爪','雨后抬起两只前爪，轮流在门垫上蹭两下。',[[51,101,1]],[
    momentTrack('mat',[0,56,99],[1,56,99]),
  ],{gestures:['rub'],needs:'下雨时或雨停后积水还在时可用',available:()=>!!weather?.on || fx.farm.puddles.some(wet=>wet>.14),
    auto:true, preview:{rain:true},front(g,u){if(u>.2 && u<.83)momentAccent(g,56,100,(u*6)%1,PAL.X,4);}}),
  momentDefinition('feed-hens','给鸡添谷粒','把谷粒撒进食槽，等鸡从周围走过来啄。',[[278,119,1]],[
    momentTrack('grain',[0,'a',3,-7,0,.6,0],[.29,'a',4,-5,.1,.86,1],[.43,282,111,.25,.88,1],[1,282,111,0,.75,.65]),
    momentTrack('grain',[0,286,112,0,1,0],[.46,287,113,0,.8,.89],[1,287,113,0,.75,.60]),
  ],{needs:'先打开鸡舍声源',available:()=>itemById.hen.on,events:[[.45,()=>{
    const feed=fx.farm.yard.feed;
    if (!feed.visitor) {
      feed.wait=0;feed.index=0;
      claimFarmFeed(itemById.hen.npcs.find(n=>n.state!=='sleep') ?? itemById.hen.npcs[0],feed);
    }
  }]],duration:5.4}),
];

sceneMoments.town = [
  momentDefinition('bakery-breakfast','面包店取早点','在店门口接纸袋，带到路边打开。',[[245,102,-1]],[
    momentTrack('bag',[0,245,89,0,1,0],[.17,244,94,.12,1,1],[.32,'a',-6,-6,-.18],[.62,'a',-6,-6,0],[.71,'a',-8,-3,.16],[1,'a',-8,-3,.16]),
    momentTrack('loaf',[0,'a',-8,-4,0,.9,0],[.69,'a',-8,-5,0,.9,0],[.84,'a',-8,-9,-.18,.92,1],[1,'a',-8,-9,0,.9,1]),
  ],{transfer:{at:.45,to:[171,128,-1]},
    front(g,u){if(u>.08&&u<.32){const w=Math.round(smooth01(u/.28)*5);rect(g,244,94,w,1,PAL.studyPaper);}}}),
  momentDefinition('ring-bicycle','拨自行车铃','一只拨铃，另一只回头听。',[[218,113,1],[232,113,-1]],[
    momentTrack('bell',[0,226,94,.1,.6,0],[.29,227,93,-.22,.64,1],[.42,226,93,.32,.64,1],[.64,226,94,0,.6,0],[1,226,94,0,.6,0]),
  ],{gestures:['reach','look'],events:[[.36,playMomentBell]],front(g,u){momentAccent(g,226,94,(u-.29)*3,PAL.y,11);}
  }),
  momentDefinition('cafe-window-wave','咖啡馆隔窗打招呼','宠物轻轻跳一下，开着人声的咖啡馆里有人挥手回应。',[[78,100,-1]],[
  ],{gestures:['wave'],needs:'先开启咖啡馆人声',available:()=>itemById.cafeGuests.on,preview:{on:['cafeGuests'],focus:[62,46,95,105]},
    front(g,u){
      if(u<.22||u>.84)return;
      g.save();g.beginPath();g.rect(townCafeWindow.x,townCafeWindow.y,townCafeWindow.w,townCafeWindow.h);g.clip();
      const x=84,y=55,hand=y-3+Math.round(Math.sin(u*35)*2);
      rect(g,x-2,y-3,5,4,PAL.wd3);rect(g,x-2,y+1,6,5,PAL.townShade);
      townPixelLine(g,x+2,y+2,x+6,hand,PAL.T);px(g,x+6,hand,PAL.studyPaper);
      g.restore();
    }}),
  momentDefinition('wait-for-tram','等电车经过','站在路缘看着电车经过，视线随车从左移到右。',[[115,102,1]],[
  ],{gestures:['look'],needs:'先开启末班电车',available:()=>itemById.train.on,duration:5.8,preview:{focus:[15,57,305,111]},
    begin(){if(itemById.train.trainT<=0)itemById.train.trainT=scene.train.duration;},
    face:(u,i,job)=>townTrainX(scene,itemById.train.trainT)<job.actors[i].pet.x?-1:1,
    front(g,u,job){const p=job.actors[0].pet;momentAccent(g,p.x,p.y-14,(u-.16)*1.7,PAL.X,5);}}),
];

sceneMoments.camp = [
  momentDefinition('toast-marshmallow','烤棉花糖','转动木签烤棉花糖，举回嘴边吹凉。',[[146,144,1]],[
    momentTrack('marshmallow',[0,'a',4,-6,-.3],[.28,155,125,.17],[.62,155,125,-.26],[.82,'a',6,-10,.18],[1,'a',6,-10,.18]),
  ],{needs:'点着营地的篝火后可烤',available:()=>itemById.fire.on,
    front(g,u,job){if(u>.68)momentAccent(g,job.actors[0].pet.x+7,133,(u-.68)*3,PAL.w,5);}}),
  momentDefinition('squirrel-pinecone','松果换松鼠','放下松果后退开，让松鼠自己过来取。',[[281,135,1]],[
    momentTrack('cone',[0,'a',5,-7,0,.9],[.38,291,133,0,.92],[.79,291,133,0,.92],[1,302,124,.12,.85]),
  ],{gestures:['reach'],duration:5.2,pose:u=>({dx:-Math.round(smooth01((u-.38)/.25)*9)}),
    front(g,u){
      if(u<.55)return;
      const i=smooth01((u-.55)/.24),j=smooth01((u-.8)/.2);
      const x=lerp(301,291,i)+12*j,y=lerp(121,134,i)-10*j;
      drawCampSquirrel(g,CAMP,{x,y,dir:u<.8?-1:1,hasCone:u>.8,phase:u<.8?'approach':'return',age:u});
    }}),
  momentDefinition('camp-leaf-boat','顺溪放叶船','从上游把叶船放下，由同伴在下游等它。',[[108,153,1],[154,153,-1]],[
    momentTrack('leafBoat',[0,'a',4,-7,0,1],[.25,111,159,.1],[.42,121,161,-.1],[.75,144,163,.12],[1,156,163,-.12]),
  ],{duration:5,gestures:['reach','look'],front(g,u){if(u>.24)momentWater(g,110+u*42,162,(u*3)%1);}}),
  momentDefinition('hang-camp-lantern','收营地灯','把灯笼提回帐篷，举起挂钩挂好。',[[78,135,-1]],[
    momentTrack('lantern',[0,79,121,0,1,0],[.15,79,122,.02,1,1],[.34,'a',-5,-7,-.25],[.68,'a',-5,-7,.18],[.87,59,117,-.10],[1,59,117,0]),
  ],{gestures:['stretch'],transfer:{at:.49,to:[58,135,-1]},linger:18,
    trace:g=>paintMomentSprite(g,'lantern',59,117)}),
];

sceneMoments.sea = [
  momentDefinition('find-tide-shells','退潮捡贝壳','水退后捡起贝壳，在沙滩摆成一排。',[[33,147,1]],[
    momentTrack('shell',[0,29,143,0,.7,0],[.24,29,143,0,.7,1],[.48,'a',3,-6,-.2,.86],[.69,38,149,.08,.69],[1,38,149,.08,.69]),
    momentTrack('shell',[0,44,148,-.23,.63,0],[.64,44,148,-.23,.63,0],[.88,44,148,-.23,.63,1],[1,44,148,-.23,.63,1]),
  ],{auto:true,linger:14,trace:g=>{paintMomentSprite(g,'shell',38,149,.08,.69);paintMomentSprite(g,'shell',44,148,-.23,.63);},
    front(g,u){if(u<.35)momentWater(g,29,141,u/.35);}}),
  momentDefinition('sandcastle-flag','给沙堡插旗','把小旗插到城堡顶上，再看旗尾随海风飘动。',[[78,151,-1]],[
    momentTrack('flag',[0,'a',-4,-7,-.4,.8],[.34,77,136,-.18,.9],[.61,77,131,.12,.93],[.79,77,131,-.14,.93],[1,77,131,0,.93]),
  ],{hit:[69,134,84,146],gestures:['stretch'],linger:18,trace:g=>paintMomentSprite(g,'flag',77,131,Math.sin(time*3)*.12,.93),
    front(g,u){if(u>.55)momentRibbon(g,78,130,u,6,PAL.P);}}),
  momentDefinition('beach-ball-pass','双宠传沙滩球','一只用鼻子顶球，另一只挡住再滚回去。',[[80,165,1],[109,166,-1]],[],
  {gestures:['reach','reach'],duration:5.2,
    begin(job){job.data.ball={...fx.environment.beachBall};},
    finish(){Object.assign(fx.environment.beachBall,{x:91,y:162,angle:6,vx:0,vy:0});},
    front(g,u,job){
      const first=[[0,job.data.ball.x,job.data.ball.y,job.data.ball.angle],[.2,87,163,1],[.36,87,163,1],
        [.59,102,164,3],[.70,102,164,3],[.9,87,163,5.7],[1,91,162,6]];
      const [x,y,angle]=momentTrackAt({frames:first}, job,u);
      drawSeaBeachBall(g,{x,y,angle},state.dn?.table);
    }}),
  momentDefinition('wave-at-boat','向渔船挥手','渔船朝岸边驶过，宠物举爪目送它。',[[176,130,1]],[
  ],{gestures:['wave'],needs:'先开启渔船马达',available:()=>itemById.boat.on,duration:5.6,preview:{focus:[106,79,247,135]},
    face:(u,i,job)=>((fx.environment.fishing.pose.x ?? 175)<job.actors[i].pet.x?-1:1),
    front(g,u,job){const {pet}=job.actors[0];if(u>.23&&u<.7)momentAccent(g,pet.x,pet.y-14,(u-.23)*2.1,PAL.w,6);}}),
];

sceneMoments.garden = [
  momentDefinition('petal-under-bridge','把花瓣放进溪里','把花瓣放进水里，看它从踏石上游漂到另一侧。',[[177,133,1]],[
    momentTrack('petal',[0,'a',5,-6,-.4],[.24,190,135,.05],[.48,188,145,.3],[.67,190,152,-.3],[1,191,166,.12]),
  ],{auto:true,front(g,u){if(u>.25&&u<.46)momentWater(g,190,138,(u-.25)*4.7);}}),
  momentDefinition('rake-sand','用竹耙整理砂纹','取来竹耙，把刚踩过的区域整理成几道砂纹。',[[286,121,-1]],[
    momentTrack('rake',[0,307,107,.5],[.26,'a',2,-7,-.22],[.44,280,119,.32],[.65,273,120,-.15],[.8,272,121,.3],[1,'a',-3,-5,.3]),
  ],{gestures:['rub'],linger:16,trace:g=>paintMomentSand(g,1),front:(g,u)=>paintMomentSand(g,smooth01((u-.38)/.45))}),
  momentDefinition('copy-tanuki','和陶狸玩模仿','学陶狸一动不动，等同伴凑近才忽然转头。',[[238,110,1],[224,113,1]],[
    momentTrack('sparkle',[0,'a',0,-15,0,.6,0],[.6,'a',0,-15,0,.6,0],[.71,'a',0,-17,0,.75,1],[.83,'a',0,-18,0,.65,0],[1,'a',0,-18,0,.65,0]),
  ],{gestures:['sit','look'],face:(u,i)=>i?1:u>.67?-1:1,pose:(u,i)=>i===1?{dx:Math.round(4*smooth01(u/.64))}:null}),
  momentDefinition('catch-sakura','接一片落樱','接住飘落的花瓣，顶着走几步，再让它滑掉。',[[52,111,1]],[
    momentTrack('petal',[0,45,87,-.6],[.16,53,92,.24],[.36,'a',0,-12,.4],[.67,'a',0,-12,.12],[.87,'a',6,-4,-.4],[1,'a',6,0,.18,.86,.54]),
  ],{auto:true,gestures:['look'],commitWalk:true,motion:u=>u>.39&&u<.78,
    pose:u=>({dx:Math.round(12*smooth01((u-.39)/.39))})}),
];

function paintMomentSand(g,progress) {
  if(progress<=0)return;
  g.save();g.globalAlpha*=.73;
  const length=Math.round(20*progress);
  for(let i=0;i<4;i++) {
    rect(g,272,120+i*2,length,1,i%2?PAL.studyPaper:PAL.wd1);
    if(length>7)px(g,272+length,121+i*2,PAL.studyPaper);
  }
  g.restore();
}

sceneMoments.pond = [
  momentDefinition('wear-straw-hat','草帽挡太阳','从甲板顶起草帽，坐稳后让帽檐落下来。',[[82,172,1]],[
    momentTrack('hat',[0,96,168,.18,1],[.25,96,169,-.25,1],[.52,'a',1,-13,.12,.97],[.7,'a',1,-11,-.06,1],[1,'a',1,-10,.02,1]),
  ],{gestures:['sit'],needs:'等太阳出来再戴草帽',available:()=>state.dn?.day>.7,preview:{clock:12},auto:true}),
  momentDefinition('feed-field-bird','稻草人喂鸟','在田边放下麦粒，走开后让稻草人上的鸟来啄。',[[273,83,-1]],[
    momentTrack('grain',[0,'a',-3,-6,0,.7,0],[.30,'a',-3,-6,0,.7,1],[.52,264,81,.2,.82],[1,264,81,0,.65]),
  ],{needs:'先唤醒稻草人上的小鸟',available:()=>itemById.fieldBird.on,preview:{on:['fieldBird']},
    pose:u=>({dx:Math.round(7*smooth01((u-.48)/.4))}),
    front(g,u){if(u>.56){const t=smooth01((u-.56)/.24);const bird=fx.environment.fieldBird;
      const b={...bird,x:lerp(278,264,t),y:lerp(65,78,t)-Math.sin(t*Math.PI)*6,asleep:false};
      drawPondFieldBird(g,b,time);}}}),
  momentDefinition('fish-and-basket','双宠一起收鱼','一只拉竿、捡鱼并送过去，另一只掀着篓盖接鱼。',[[152,169,-1],[70,172,-1]],[
    momentTrack('fish',[0,132,143,0,.85,0],[.29,133,143,-.2,.85,1],[.43,141,151,-.6,.95],[.55,'a',-4,-7,.25,.92],[.72,'a',-4,-7,.25,.90],
      [.88,58,160,.8,.8],[.96,58,166,1.3,.46,0],[1,58,166,1.3,.46,0]),
    momentTrack('lid',[0,58,161,0,.91],[.51,58,160,0,.91],[.62,61,151,-.55,.91],[.91,61,151,-.55,.91],[1,58,161,0,.91]),
  ],{gestures:['stretch','reach'],duration:5.4,transfer:{at:.68,to:[61,171,-1]},
    finish(){const e=fx.environment;e.fishInBasket=[...e.fishInBasket.slice(-1),randi(0,pondCatchStyles.length-1)];},
    front(g,u){if(u<.57){const t=smooth01(u/.34);townPixelLine(g,151,159,143,145-t*8,PAL.wd1);townPixelLine(g,143,145-t*8,132,143,PAL.X);}
      if(u>.27&&u<.57)momentWater(g,132,145,(u-.27)/.3);}}),
  momentDefinition('pond-sluice','拨引水闸板','抬起小闸片，细水流出来，松手后回到原来的水势。',[[194,87,-1]],[
    momentTrack('latch',[0,187,83,0,.85],[.3,187,80,-.4,.85],[.7,187,80,-.4,.85],[1,187,83,0,.85]),
  ],{gestures:['reach'],front(g,u){const flow=smooth01((u-.18)/.2)*smooth01((.94-u)/.24);
    if(flow<=0)return;g.globalAlpha=flow*.85;
    for(let i=0;i<5;i++){const v=(u*7+i*.24)%1;px(g,186-v*9,84+v*13,i%2?PAL.X:PAL.m);}
    g.globalAlpha=1;momentWater(g,177,97,(u*4)%1);}}),
];
