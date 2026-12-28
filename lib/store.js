import { randomBytes } from 'node:crypto';
// Development uses process memory; production uses private Vercel Blob.
const memory=new Map();
const cloud=Boolean(process.env.VERCEL||process.env.BLOB_READ_WRITE_TOKEN);
const path=code=>`srub-v6/${code}.json`;
const expiry=24*60*60*1000;
export const expires=(room)=>Date.now()-room.updatedAt>expiry;
export class Conflict extends Error {}
let sdk;
async function blob(){return sdk??=await import('@vercel/blob');}

// The delivery ETag from GET is an HTTP representation validator. For example,
// a compressed response may not have the same ETag as the stored object.
// Use the storage metadata's ETag to condition an overwrite. Read metadata
// BEFORE the consistent body read: if a writer changes the object in between,
// the older metadata ETag prevents our subsequent write from overwriting it.
// Polling needs only the body, not an additional metadata operation.
export function createBlobStore({head,get,put,BlobNotFoundError,BlobPreconditionFailedError}){
  return {
    async readRoom(code,{forWrite=false}={}){
      const pathname=path(code);
      let etag=null;
      if(forWrite){
        try{
          const metadata=await head(pathname);
          etag=metadata.etag;
          if(typeof etag!=='string'||!etag)throw Error('Blob metadata has no ETag; refusing an unconditional room overwrite.');
        }catch(e){
          if(e instanceof BlobNotFoundError)return null;
          throw e;
        }
      }
      const result=await get(pathname,{access:'private',useCache:false,headers:{'accept-encoding':'identity'}});
      if(!result||result.statusCode!==200)return null;
      const room=JSON.parse(await new Response(result.stream).text());
      if(expires(room))return null;
      // Safe diagnostic: only report a mismatch, not the room contents or token.
      if(forWrite&&result.blob.etag!==etag)console.info('Room storage: delivery ETag differs from metadata; using storage metadata.');
      return {room,etag};
    },
    async writeRoom(code,room,etag=null){
      room.updatedAt=Date.now();
      try{
        await put(path(code),JSON.stringify(room),{access:'private',addRandomSuffix:false,allowOverwrite:etag!==null,...(etag?{ifMatch:etag}:{}),contentType:'application/json',ttlDays:1});
      }catch(e){
        if(e instanceof BlobPreconditionFailedError||/already exists|precondition/i.test(e.message))throw new Conflict('Blob conditional write rejected');
        throw e;
      }
    }
  };
}
export async function readRoom(code,options={}){
  if(cloud)return createBlobStore(await blob()).readRoom(code,options);
  const item=memory.get(code);
  if(!item||expires(item.room)){memory.delete(code);return null;}
  return structuredClone(item);
}
export async function writeRoom(code,room,etag=null){
  if(cloud)return createBlobStore(await blob()).writeRoom(code,room,etag);
  room.updatedAt=Date.now();
  const prev=memory.get(code);
  if(etag===null?Boolean(prev&&!expires(prev.room)):prev?.etag!==etag)throw new Conflict();
  memory.set(code,{room:structuredClone(room),etag:randomBytes(12).toString('hex')});
}
