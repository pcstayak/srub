import { randomBytes } from 'node:crypto';
// No external database. Development uses process memory; production uses private Vercel Blob.
const memory=new Map();
const cloud=Boolean(process.env.VERCEL||process.env.BLOB_READ_WRITE_TOKEN);
const path=code=>`srub-v6/${code}.json`;
const expiry=24*60*60*1000;
export const expires=(room)=>Date.now()-room.updatedAt>expiry;
export class Conflict extends Error {}
let sdk;
async function blob(){return sdk??=await import('@vercel/blob');}
export async function readRoom(code) {
  if(!cloud) {
    const item=memory.get(code);
    if(!item||expires(item.room)){memory.delete(code);return null;}
    return structuredClone(item);
  }
  const {get}=await blob();
  const result=await get(path(code),{access:'private',useCache:false});
  if(!result||result.statusCode!==200) return null;
  const room=JSON.parse(await new Response(result.stream).text());
  if(expires(room)) return null;
  return {room,etag:result.blob.etag};
}
export async function writeRoom(code, room, etag=null) {
  room.updatedAt=Date.now();
  if(!cloud) {
    const prev=memory.get(code);
    if(etag===null?Boolean(prev&&!expires(prev.room)):prev?.etag!==etag) throw new Conflict();
    memory.set(code,{room:structuredClone(room),etag:randomBytes(12).toString('hex')});
    return;
  }
  const {put,BlobPreconditionFailedError}=await blob();
  try {
    await put(path(code),JSON.stringify(room),{access:'private',addRandomSuffix:false,allowOverwrite:etag!==null,...(etag?{ifMatch:etag}:{}),contentType:'application/json',ttlDays:1});
  } catch(e) {
    if(e instanceof BlobPreconditionFailedError || /already exists|precondition/i.test(e.message)) throw new Conflict();
    throw e;
  }
}
