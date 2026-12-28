import { randomBytes } from 'node:crypto';
import {Conflict} from './storage-errors.js';
import {createSupabaseStore,supabaseSettings} from './supabase-store.js';
export {Conflict};
// Development uses process memory; production uses private Supabase tables.
const memory=new Map();
const settings=supabaseSettings();
const cloud=Boolean(process.env.VERCEL||settings.url||settings.secret);
let database;
function productionStore(){return database??=createSupabaseStore(settings);}
const expiry=24*60*60*1000;
export const expires=(room)=>Date.now()-room.updatedAt>expiry;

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

// Profiles persist separately from the transient room records.
const profiles=new Map();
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
