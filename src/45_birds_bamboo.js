'use strict';

const bambooBirdColors={
  bambooJadeBird:{o:'#303e43',H:'#669f9b',B:'#4c7d84',W:'#365968',C:'#e6e0c3',p:'#ddab62',f:'#8e7258'},
  bambooRustBird:{o:'#443439',H:'#bf794f',B:'#a85f46',W:'#79524a',C:'#efd4a2',p:'#dbac58',f:'#8d674f'},
};
const bambooFlyingBirds={};
for(const [name,colors] of Object.entries(bambooBirdColors)) {
  SPR[name]=townBirdFrames(colors);
  bambooFlyingBirds[name]=[
    sprite(['...oo......','..oWWo.....','..oWBooo...','..oBBHHHo..',
      '.ooBBHohop.','oWBCCCCoo..','.oooooo....'],colors),
    sprite(['...........','......ooo..','.....oHHHo.','.oooooHohop',
      'oWBBCCCCoo.','.oWWBCCo...','..oo.o.....'],colors),
  ];
}

const bambooBirdHomes=[
  [55,54,false,'bambooJadeBird'],
  [75,54,true,'bambooRustBird'],
];
const bambooBirdPerches=[
  [bambooBirdHomes[0],[24,73],[42,124],[bambooHallAxis-60,65]],
  [bambooBirdHomes[1],[105,72],[96,125],[bambooHallAxis-46,61]],
];

function bambooBirdSprite(n,t) {
  if(n.bambooFlight)return bambooFlyingBirds[n.spr][Math.floor(t*13+n.phase)%2];
  const frame=n.state==='sleep'?2:Math.floor(n.anim*1.6)%5===1?1:0;
  return SPR[n.spr][frame];
}

function updateBambooBirds(item,dt) {
  for(const [i,npc] of item.npcs.entries()) {
    const route=npc.bambooRoute??={site:0,wait:i===0?rand(6,12):rand(12,20),next:randi(0,2),flight:null};
    const spots=bambooBirdPerches[i];
    if(!route.flight&&item.on&&(route.wait-=dt)<=0) {
      const to=route.site===0?1+route.next++%3:0;
      const [x,y]=spots[to],distance=Math.hypot(x-npc.x,y-npc.y);
      route.flight={to,age:0,duration:clamp(.52+distance/82,.68,2.55),
        lift:clamp(7+distance*.105,10,25)};
      npc.flip=x<npc.x;
    }
    if(!route.flight)continue;
    const flight=route.flight;
    const [x,y]=spots[route.site],[endX,endY]=spots[flight.to];
    const phase=clamp((flight.age+=dt)/flight.duration,0,1),travel=lerp(phase,smooth01(phase),.72);
    npc.x=lerp(x,endX,travel);
    npc.y=lerp(y,endY,travel)-Math.sin(phase*Math.PI)*flight.lift;
    npc.bambooFlight=phase<1;
    npc.state='sit';
    if(phase<1)continue;
    route.site=flight.to;route.flight=null;
    route.wait=route.site===0?rand(14,27):rand(3.4,6.5);
    npc.state=item.on?'sit':'sleep';
    if(route.site===0)npc.flip=bambooBirdHomes[i][2];
  }
}
