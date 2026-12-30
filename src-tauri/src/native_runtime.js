// Private QuickJS global. Only the packaged renderer and this module execute here.
'use strict';
const window=globalThis, document={hidden:false}, performance={now:()=>0};
const FESTIVAL_DEFS=[];
const console={warn(){},log(){},error(){}};
const glOps={...gpu};
gpu.getExtension=()=>null;
gpu.isContextLost=()=>false;
gpu.createProgram=()=>new Number(glOps.createProgram());
gpu.getUniformLocation=(p,n)=>{
  const id=glOps.getUniformLocation(p,n);
  return id<0?null:new Number(id);
};
for(const name of ['uniform1f','uniform2f','uniform3f','uniform4f','uniform1i','uniform2fv','uniform3fv','uniform4fv','uniformMatrix4fv']){
  gpu[name]=(loc,...args)=>{
    if(loc==null)return;
    if(name.endsWith('fv') && !(args.at(-1) instanceof Float32Array))
      args[args.length-1]=new Float32Array(args.at(-1));
    glOps[name](loc,...args);
  };
}
gpu.bufferSubData=(target,offset,bytes,start=0,n=bytes.length)=>
  glOps.bufferSubData(target,offset,bytes.subarray(start,start+n));
gpu.drawBuffers=a=>glOps.drawBuffers(new Uint32Array(a));
gpu.invalidateFramebuffer=(t,a)=>glOps.invalidateFramebuffer(t,new Uint32Array(a));
gpu.clearBufferfv=(t,i,a)=>glOps.clearBufferfv(t,i,new Float32Array(a));

let packet, images=Object.create(null), layers=0, failure, ready=false;
function setup(info){
  packet=info;
  for(const id of packet.festivals)FESTIVAL_DEFS.push({id});
}
function supply(buf){
  const desc=packet.images[0];
  if(!desc)throw Error('Excess image');
  const {name,w,h,count,params}=desc;
  const g=gpu,t=count?g.TEXTURE_2D_ARRAY:g.TEXTURE_2D;
  if(buf.byteLength!==w*h*4)throw Error('Invalid image span');
  const image=images[name]??=g.createTexture();
  g.bindTexture(t,image);
  const pixels=new Uint8Array(buf);
  if(count){
    if(!layers)g.texStorage3D(t,11,g.RGBA8,w,h,count);
    g.texSubImage3D(t,0,0,0,layers++,w,h,1,g.RGBA,g.UNSIGNED_BYTE,pixels);
    if(layers<count)return;
    layers=0;
  }else g.texImage2D(t,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,pixels);
  for(const [mode,value] of params)g.texParameteri(t,mode,value);
  if(count || params.some(([m,x])=>m===g.TEXTURE_MIN_FILTER && x>=9984))g.generateMipmap(t);
  packet.images.shift();
}
const assets=[];
function modelBytes(buf){assets.push(buf);}
function begin(){
  if(packet.images.length)throw Error('Missing textures');
  Farm3D.nativeStart(packet,images,gpu,assets).then(()=>ready=true,e=>failure=e);
}
function updateLive(data){ Farm3D.syncFromApp(data); }
let alone=false,previous;
function detach(motion){
  nativeSimulation.init(motion);
  nativeSimulation.advance(0);
  alone=true;
}
function advanceOnly(ms){
  if(alone)nativeSimulation.advance(previous==null?0:Math.min(1,(ms-previous)/1000));
  previous=ms;
}
function frame(ms){
  advanceOnly(ms);
  if(!ready)throw failure||Error('Renderer not ready');
  Farm3D.renderAt(ms,packet.idle?packet.width*packet.height+1:Infinity);
}
