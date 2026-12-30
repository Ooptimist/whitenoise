// Run with Node. Reuse the exact offline geometry, UVs and animation pivots.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const out = path.join(__dirname,'out','dioramas');
fs.mkdirSync(out,{recursive:true});
const engine = fs.readFileSync(path.join(root,'src/58_farm3d.js'),'utf8');
const hook = 'return {\n    mount(canvasEl';
const src = engine.replaceAll('\r\n','\n').replace('atlasTex = gl.createTexture();', 'return;').replace(hook, `
  return {
    buildAtlas,
    scenes: Array.from(SUPPORTED_SCENES).filter(id=>!['farm','town','camp','sea','cabin','garden'].includes(id)),
    exportScene(id) {
      currentSceneId=id;
      SCENE_BUILDERS[id]();
      const it=buildSceneVertices();
      let step;
      do {step=it.next();} while(!step.done);
      return {...step.value, boxes:cuboids.length};
    },
    mount(canvasEl`);
const window={}, palette = new Uint8Array(256*256*3);
const context={fillRect(x,y,w,h) {
  const rgb = parseInt(this.fillStyle.slice(1),16);
  for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) {
    palette.set([rgb>>16,rgb>>8,rgb],(256*j+i)*3);
  }
}};
const document={createElement:()=>({getContext:()=>context})};
vm.runInNewContext(src,{window, document, performance, sceneFestivalColors:{},console}, {filename:'58_farm3d.js'});
window.Farm3D.buildAtlas();
fs.writeFileSync(path.join(out,'atlas.rgb'),palette);
const {scenes,exportScene}=window.Farm3D;
for (const id of scenes) {
  const {data,boxes,sheetCount,totalVerts}=exportScene(id);
  if (!data.every(Number.isFinite)) throw Error(id+' has invalid coordinates');
  const header=new Uint32Array([boxes,sheetCount,totalVerts]);
  fs.writeFileSync(path.join(out,id+'.raw'),Buffer.concat([Buffer.from(header.buffer),Buffer.from(data.buffer)]));
  console.log(id,boxes,totalVerts/3,sheetCount);
}
fs.writeFileSync(path.join(out,'scenes.json'),JSON.stringify(scenes));
