import { randomBytes } from 'node:crypto';
import {Conflict} from './storage-errors.js';
import {createSupabaseStore,supabaseSettings} from './supabase-store.js';
export {Conflict};
// Development uses process memory; production uses private Supabase tables.
// Blob factories remain available for legacy profile recovery, never automatic fallback.
const memory=new Map();
const settings=supabaseSettings();
const cloud=Boolean(process.env.VERCEL||settings.url||settings.secret);
let database;
function productionStore(){return database??=createSupabaseStore(settings);}
const path=code=>`srub-v6/${code}.json`;
const expiry=24*60*60*1000;
export const expires=(room)=>Date.now()-room.updatedAt>expiry;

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
  if(cloud)return productionStore().readRoom(code,options);
  const item=memory.get(code);
  if(!item||expires(item.room)){memory.delete(code);return null;}
  return structuredClone(item);
}
export async function writeRoom(code,room,etag=null){
  if(cloud)return productionStore().writeRoom(code,room,etag);
  room.updatedAt=Date.now();
  const prev=memory.get(code);
  if(etag===null?Boolean(prev&&!expires(prev.room)):prev?.etag!==etag)throw new Conflict();
  memory.set(code,{room:structuredClone(room),etag:randomBytes(12).toString('hex')});
}

// Profiles live alongside transient room blobs, in a separate namespace
// without the room expiry or ttlDays. Same metadata-ETag CAS discipline.
const profiles=new Map();
const profilePath=id=>`srub-profiles-v1/${id}.json`;
export function createBlobProfileStore({head,get,put,BlobNotFoundError,BlobPreconditionFailedError}){
  return {
    async read(id,{forWrite=true}={}){
      let meta=null;
      if(forWrite){
        try{meta=await head(profilePath(id));}catch(e){if(e instanceof BlobNotFoundError)return null;throw e;}
        if(!meta.etag)throw Error('Missing profile ETag');
      }
      const result=await get(profilePath(id),{access:'private',useCache:false,headers:{'accept-encoding':'identity'}});
      if(!result||result.statusCode!==200)return null;
      return {profile:JSON.parse(await new Response(result.stream).text()),etag:meta?.etag??null};
    },
    async write(id,profile,etag=null){
      try{await put(profilePath(id),JSON.stringify(profile),{access:'private',addRandomSuffix:false,allowOverwrite:etag!==null,...(etag?{ifMatch:etag}:{}),contentType:'application/json'});}
      catch(e){if(e instanceof BlobPreconditionFailedError||/already exists|precondition/i.test(e.message))throw new Conflict('Profile CAS rejected');throw e;}
    }
  };
}
export async function readProfile(id,options){
  if(cloud)return productionStore().readProfile(id,options);
  return structuredClone(profiles.get(id)??null);
}
export async function writeProfile(id,profile,etag=null){
  if(cloud)return productionStore().writeProfile(id,profile,etag);
  const prev=profiles.get(id);
  if(etag===null?Boolean(prev):prev?.etag!==etag)throw new Conflict();
  profiles.set(id,{profile:structuredClone(profile),etag:randomBytes(12).toString('hex')});
}
