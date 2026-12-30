// Lossless prefilter for gzip. Split 16-bit attribute deltas into byte planes
// and encode signed index deltas as varints. No vertex or face is reordered.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const vm = require('node:vm');
const crypto = require('node:crypto');
const unpack = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/58_mesh_codec.js'),'utf8') + '\nunpackSceneMesh');

function pack(src, crc) {
  const dio = src.toString('ascii',0,4)==='DIO1';
  const size=dio?20:12, stride=dio?32:12;
  const n=src.readUInt32LE(4), count=src.readUInt32LE(8), end=size+n*stride;
  if (end+4*count!==src.length) throw Error('Unexpected mesh size');
  const out=Buffer.allocUnsafe(8+end+5*count);
  out.write('WPK1');
  out.writeUInt32LE(crc,4);
  src.copy(out,8,0,size);
  let cursor=8+size;
  for(let x=0;x<stride;x+=2) {
    let last=0;
    for(let i=0,pos=x+size;i<n;i++,pos+=stride){
      const cur=src.readUInt16LE(pos), diff=(cur-last)<<16>>16;
      const zig=(diff<<1)^(diff>>15);
      out[cursor+i]=zig;
      out[cursor+n+i]=zig>>8;
      last=cur;
    }
    cursor+=2*n;
  }
  for(let i=end;i<src.length;i+=4){
    const delta=src.readInt32LE(i);
    let zig=((delta<<1)^(delta>>31))>>>0;
    while(zig>127){out[cursor++]=(zig&127)|128; zig>>>=7;}
    out[cursor++]=zig;
  }
  return zlib.gzipSync(out.subarray(0,cursor),{level:7});
}

const verifyOnly = process.argv[2] === '--verify';
const [dest, ...pairs]=process.argv.slice(verifyOnly ? 3 : 2);
const cache=path.join(__dirname,'out','mesh-pack');
fs.mkdirSync(cache,{recursive:true});
let before=0, after=0;
for(let i=0;i<pairs.length;i+=2) {
  const original=fs.readFileSync(pairs[i]);
  const raw=zlib.gunzipSync(original);
  const crc=original.readUInt32LE(original.length-8);
  const key=crypto.createHash('sha256').update(fs.readFileSync(__filename)).update(original).digest('hex');
  const file=path.join(cache,key+'.gz');
  const target=path.join(dest,pairs[i+1]);
  const packed=verifyOnly ? fs.readFileSync(target) :
    fs.existsSync(file)?fs.readFileSync(file):pack(raw,crc);
  if (verifyOnly && packed.equals(original)) continue;
  const encoded=zlib.gunzipSync(packed);
  const restored=unpack(encoded.buffer.slice(encoded.byteOffset,encoded.byteOffset+encoded.byteLength));
  if (restored.checksum!==crc || !Buffer.from(restored.bytes).equals(raw))
    throw Error('Mesh verification failed: '+pairs[i]);
  if(verifyOnly) continue;
  if(!fs.existsSync(file))fs.writeFileSync(file,packed);
  const smaller=packed.length<original.length?packed:original;
  fs.writeFileSync(path.join(dest,pairs[i+1]),smaller);
  before+=original.length;
  after+=smaller.length;
}
if(verifyOnly) console.log('Verified desktop meshes:', pairs.length/2);
else console.log('Mesh bytes (verified):',before,'->',after);

