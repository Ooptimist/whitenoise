'use strict';

sceneMoments.space = [
  momentDefinition('catch-floating-drop','追一颗漂浮的水珠','跟着水珠漂一小圈，用吸水布把它收住。',[[124,116,1]],[
    momentTrack('drop',[0,133,103,.12,1],[.24,146,94,.4,1],[.46,156,103,-.4,1],[.64,150,111,-.12,.94],
      [.82,'a',6,-10,.08,.78],[.92,'a',6,-10,0,.48,0],[1,'a',6,-10,0,.4,0]),
    momentTrack('cloth',[0,'a',4,-7,0,.8,0],[.52,'a',4,-7,0,.8,0],[.71,'a',5,-9,.3,.94,1],[1,'a',5,-9,.3,.94,1]),
  ],{gestures:['float'],pose:u=>({dx:Math.round(Math.sin(Math.PI*u)*20),dy:-Math.round(Math.sin(Math.PI*u)*12),shadow:false}),
    auto:true,front(g,u){if(u>.68)momentAccent(g,139,107,(u-.68)*3,PAL.X,5);}}),
  momentDefinition('stake-greenhouse-plant','给温室夹扶苗杆','一只扶住幼苗的叶片，另一只把小夹子扣上扶苗杆。',[[36,135,1],[65,134,-1]],[
    momentTrack('clip',[0,'b',-3,-9,0,.8],[.43,'b',-4,-9,-.18,.86],[.58,53,117,.46,.74],[.79,53,118,.02,.7],[1,53,118,0,.7]),
  ],{gestures:['float','reach'],preview:{on:[]},linger:14,
    front(g,u){townPixelLine(g,53,125,54-smooth01(u/.45)*2,114,PAL.wd2);},
    trace:g=>{townPixelLine(g,53,125,52,114,PAL.wd2);paintMomentSprite(g,'clip',53,118,0,.7);}}),
  momentDefinition('planet-photo','跃迁后拍行星照片','扶着舷窗按快门，再把照片夹到观察板上。',[[125,137,1]],[
    momentTrack('camera',[0,'a',3,-6,0,.9],[.19,'a',6,-11,-.15,.95],[.43,'a',6,-11,.1,.95],[.56,'a',3,-7,.1,.9],[1,'a',3,-7,0,.9]),
    momentTrack('photo',[0,'a',8,-8,0,.74,0],[.45,'a',8,-8,0,.72,0],[.62,146,125,.34,.82,1],[.9,158,131,.02,.92,1],[1,158,131,0,.92,1]),
  ],{gestures:['stretch'],linger:26,preview:{focus:[62,41,208,143]},
    events:[[.41,job=>{job.data.planet=orbitDestinations[fx.environment.orbit.current];}]],
    trace:(g,job)=>{rect(g,152,126,13,10,PAL.studyInk);paintMomentSprite(g,'photo',158,131,0,.92);
      farmOval(g,158,131,2,1,job.data.planet.tint);},
    front(g,u,job){if(u>.33&&u<.53)momentAccent(g,133,121,(u-.33)/.2,PAL.w,12);
      if(u>.73 && job.data.planet) {
        const [x,y]=momentTrackAt(job.def.tracks[1],job,u);
        farmOval(g,x,y,2,1,job.data.planet.tint);
      }}}),
  momentDefinition('tether-space-tool','收回漂走的工具','沿扶手漂过去，抓住工具，再扣回工具架。',[[185,135,1]],[
    momentTrack('wrench',[0,209,111,-.58],[.28,218,111,.26],[.47,219,119,.76],[.63,'a',8,-8,1.12],[.8,207,132,.17],[1,206,132,0]),
  ],{gestures:['float'],pose:u=>({dx:Math.round(Math.sin(u*Math.PI)*22),dy:-Math.round(Math.sin(u*Math.PI)*9),shadow:false}),
    linger:17,trace:g=>{rect(g,200,135,13,2,PAL.tr3);paintMomentSprite(g,'wrench',206,132);},
    front(g,u){if(u>.48&&u<.82)townPixelLine(g,206,135,213+Math.sin(u*Math.PI)*3,123,PAL.X);}}),
];

sceneMoments.airship = [
  momentDefinition('pigeon-message','给信鸽绑信','等信鸽落稳，把小信卷交给它，目送它飞走。',[[151,160,1]],[
    momentTrack('scroll',[0,'a',5,-7,0,.85],[.36,'a',5,-8,.22,.84],[.62,166,146,-.14,.64],[.82,177,126,-.3,.65],[1,194,108,-.3,.52,.85]),
  ],{needs:'先让甲板的信鸽出来',available:()=>itemById.pigeons.on,preview:{on:['pigeons']},
    duration:5.2,front(g,u){const inT=smooth01(u/.38),out=smooth01((u-.62)/.38);
      const x=lerp(183,163,inT)+out*31,y=lerp(125,146,inT)-out*39;
      drawSpr(g,SPR.bird[Math.floor(u*14)%2],x,y,u<.62);}}),
  momentDefinition('tighten-cargo-straps','一起收货箱绑带','一只拉紧带尾，另一只压下货箱上的卡扣。',[[112,162,1],[147,163,-1]],[
    momentTrack('strap',[0,124,145,-.37],[.23,124,145,-.37],[.47,128,143,-1.14],[.68,131,143,-1.33],[1,131,143,-1.32]),
    momentTrack('latch',[0,135,143,.33,.93],[.58,135,143,.33,.93],[.74,135,143,0,.93],[1,135,143,0,.93]),
  ],{gestures:['reach','reach'],front(g,u){const t=smooth01(u/.72);townPixelLine(g,116,146,137,143+(1-t)*3,PAL.wd1);
      if(u>.68)momentAccent(g,135,142,(u-.68)*3,PAL.studyPaper,5);}}),
  momentDefinition('wipe-telescope-fog','擦望远镜上的雾','把镜片上的雾擦掉，再凑近看云海。',[[207,164,1]],[
    momentTrack('cloth',[0,'a',5,-7,0,.78],[.21,219,125,-.29,.8],[.37,221,127,.4,.81],[.54,222,123,-.12,.81],[.68,221,124,-.21,.65,.2],[1,221,124,0,.6,0]),
  ],{gestures:['rub'],pose:u=>({dy:-Math.round(smooth01(u/.21)*smooth01((1-u)/.17)*15)}),
    front(g,u){g.save();g.globalAlpha=.68*(1-smooth01((u-.26)/.39));farmOval(g,222,124,5,3,PAL.airCloudTop);g.restore();
      if(u>.61)momentAccent(g,222,125,(u-.61)*3,PAL.X,6);}}),
  momentDefinition('wind-ribbon','看风向丝带','举起系牢的丝带，转头看它在阵风里飘向哪里。',[[179,161,1]],[
    momentTrack('ribbon',[0,'a',5,-5,-.25,.72],[.26,'a',6,-14,.1,.72],[.77,'a',6,-14,.05,.72],[1,'a',5,-7,-.2,.65,.65]),
  ],{gestures:['wave'],needs:'点击气囊开启风后可用',available:()=>itemById.wind.on,preview:{on:['wind']},auto:true,
    front(g,u,job){if(u>.25&&u<.82){const p=job.actors[0].pet;momentRibbon(g,p.x+7,p.y-14,u,14,PAL.studyRose);}}}),
];

sceneMoments.bamboo = [
  momentDefinition('sweep-with-partner','双宠扫叶','一只扫落叶，一只扶簸箕，再把收好的竹叶带走。',[[166,164,-1],[144,172,1]],[
    momentTrack('broom',[0,'a',-5,-9,-.4],[.28,159,158,-.9],[.46,158,159,.08],[.59,153,161,-.65],[.73,151,162,.04],[1,'a',-5,-7,-.22]),
    momentTrack('pan',[0,'b',5,-5,.12],[.26,148,167,0],[.76,148,167,0],[.9,'b',4,-7,-.22],[1,'b',4,-7,-.22]),
    momentTrack('bambooLeaf',[0,160,164,0,.7],[.38,160,164,.2,.7],[.62,155,166,-.35,.7],[.77,149,166,.03,.69],[.9,'b',4,-8,-.22,.68],[1,'b',4,-8,0,.68]),
  ],{gestures:['rub','reach'],duration:5.3,front(g,u){if(u>.38&&u<.79)momentAccent(g,153,167,(u-.38)/.41,PAL.bambooLeafLight,7);}}),
  momentDefinition('listen-to-temple-bell','听大钟余音','钟响后，两只宠物在钟亭前坐一会儿，等余音散去。',[[65,139,1],[80,140,-1]],[
  ],{gestures:['sit','sit'],duration:5.8,needs:'先开启寺院大钟的声音',available:()=>itemById.bell.on,preview:{on:['bell']},
    events:[[.16,()=>{triggerItem(itemById.bell);itemById.bell.annT=3.2;}]],
    front(g,u){if(u>.15&&u<.74)momentWater(g,65,112,(u-.15)/.59,PAL.bambooMetalLight);}}),
  momentDefinition('shelter-bamboo-shoot','给竹笋搭叶伞','捡一片宽竹叶搭在竹笋边，让积水沿叶尖滴下来。',[[104,160,1]],[
    momentTrack('bambooLeaf',[0,102,160,-.34,.91],[.31,'a',4,-8,.24,1.15],[.56,112,153,-.23,1.6],[1,112,153,-.23,1.6]),
    momentTrack('drop',[0,119,153,0,.53,0],[.58,119,153,0,.54,0],[.76,119,155,0,.54,.92],[.9,120,160,0,.44,.86],[1,120,161,0,.42,0]),
  ],{preview:{rain:true},linger:19,trace:g=>paintMomentSprite(g,'bambooLeaf',112,153,-.23,1.6),
    front(g,u){if(u>.51)townPixelLine(g,111,160,113,152,PAL.wd2);}}),
  momentDefinition('page-with-bookmark','把经卷翻到书签处','抽出书签、翻过一页，再把书签夹回去。',[[200,145,1]],[
    momentTrack('bookmark',[0,202,128,.12,.65],[.2,202,128,.12,.65],[.39,'a',5,-9,-.73,.72],[.64,'a',5,-9,-.73,.72],[.85,203,128,.06,.62],[1,203,129,.06,.51]),
    momentTrack('card',[0,201,130,0,.73,0],[.38,201,130,0,.73,0],[.51,201,127,-.54,.73,1],[.63,199,128,.46,.7,1],[.74,197,130,.08,.66,0],[1,197,130,0,.66,0]),
  ],{gestures:['reach'],events:[[.45,()=>{if(itemById.book.on)itemById.book.pageT=.7;}]]}),
];
