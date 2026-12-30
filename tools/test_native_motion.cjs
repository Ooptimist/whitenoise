// Exercise the same packaged simulation entrypoint used by the QuickJS worker.
// No WebView, timers, real audio device, network or changes to Explorer.
'use strict';
const assert = require('node:assert/strict');
global.window=global;
global.packet={live:{festival:'none'}};
let last;
global.Farm3D={isEnabled:()=>true,syncFromApp(data){last=data;}};
require('../dist/desktop/native-logic.js');
let seed=53;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const sim=nativeSimulation;
assert.equal(sim.scenes.length,28);
for(const scene of sim.scenes){
  const pets=scene.pets.map(()=>({}));
  const items=scene.sources.map(def=>({
    on:def.defaultOn!==false,vol:1,vis:1,disp:0,prox:1,level:1,k:8,npcs:[],aT:0,bT:0
  }));
  const controls=scene.sources.filter((d,i)=>items[i].on).map((d,i)=>({
    i,id:d.id,cue:false,acc:[]
  }));
  if(scene.id==='hotspring'){
    const b=controls.find(c=>c.id==='bubbles');
    Object.assign(b,{cue:true,acc:[{type:'springBubble',next:0,every:3.1}]});
  }
  sim.init({time:1,frames:Object.fromEntries(scene.pets.map(d=>[d.spr,5])),
    state:{sceneId:scene.id,active:0,roam:true,season:0,clock:15,clockMode:'flow',
      mode:'free',px:0,py:0,ear:{x:100,y:120},spatial:'binaural'},
    pets,items,controls,cover:0,rainI:.5,decors:[]});
  let cues=0;
  for(let i=0;i<240;i++){
    sim.advance(1/12);
    const mix=JSON.parse(sim.pollMix());
    assert.equal(mix.params.length,controls.length,scene.id);
    for (const p of mix.params){
      assert(Object.values(p).every(Number.isFinite),scene.id+' invalid audio parameter');
    }
    cues+=mix.cues.length;
    assert(last.pets.every(p=>Number.isFinite(p.x+p.y)),scene.id+' non-finite pet position');
  }
  if(scene.id==='hotspring')assert(cues>0);
  if(scene.daynight)assert(last.clock>15);
}
console.log('Passed 28 scenes x 240 ticks, pet positions, lighting clock, audio parameters and hot spring cues');
