// Desktop pack v1. Standalone pages and old archives still use raw DIO1/YRD2.
// Recover the exact byte layout, including the delta-coded triangle indices.
function unpackSceneMesh(bytes) {
  const header = new DataView(bytes);
  if (header.getUint32(0,true) !== 0x314b5057) return { bytes }; // WPK1
  const checksum = header.getUint32(4,true);
  const magic = header.getUint32(8,true);
  const n = header.getUint32(12,true), count = header.getUint32(16,true);
  const dio = magic === 0x314f4944;
  const stride = dio ? 32 : 12, size = dio ? 20 : 12;
  const end = size + n * stride;
  if ((!dio && magic !== 0x32445259) || !n || !count || count%3 ||
      end+count+8 > bytes.byteLength || end+count*4 > 128*1024*1024)
    throw new Error('无效的场景数据长度');
  const src = new Uint8Array(bytes);
  const out = new ArrayBuffer(end+count*4);
  new Uint8Array(out,0,size).set(src.subarray(8,8+size));
  const words = new Uint16Array(out,size,n*stride/2);
  let cursor = 8+size;
  for (let x=0; x<stride/2; x++) {
    let value=0;
    for (let i=0, j=x; i<n; i++, j+=stride/2) {
      const zig = src[cursor+i] | (src[cursor+n+i]<<8);
      value += (zig>>>1) ^ -(zig&1);
      words[j] = value;
    }
    cursor += n*2;
  }
  const indices = new Uint32Array(out,end,count);
  for (let i=0; i<count; i++) {
    let zig=0, shift=0, b;
    do {
      if (cursor>=src.length || shift>28) throw new Error('无效的场景索引');
      b = src[cursor++];
      zig |= (b&127)<<shift;
      shift += 7;
    } while (b&128);
    indices[i] = (zig>>>1) ^ -(zig&1);
  }
  if (cursor!==src.length) throw new Error('场景数据长度不匹配');
  return {bytes:out, checksum};
}

