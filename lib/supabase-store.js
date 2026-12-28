import {randomBytes} from 'node:crypto';
import {Conflict} from './storage-errors.js';
const expiry=24*60*60*1000;
const newEtag=()=>randomBytes(16).toString('hex');

function anonJwt(key){
  try{return JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon';}catch{return false;}
}
export function supabaseSettings(env=process.env){
  const url=env.SUPABASE_URL||env.NEXT_PUBLIC_SUPABASE_URL||'';
  const secret=env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY||'';
  const candidate=env.SUPABASE_PUBLISHABLE_KEY||env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_ANON_KEY||env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'';
  // Never return a server key to a browser, even after a mistaken env binding.
  const publishable=candidate!==secret&&(candidate.startsWith('sb_publishable_')||anonJwt(candidate))?candidate:'';
  return {url,secret,publishable};
}
export function supabaseRealtimeConfig(room,env=process.env){
  const {url,secret,publishable}=supabaseSettings(env);
  if(!url||!secret||!publishable||!room?.identity)return null;
  return {url,key:publishable,topic:'srub:'+room.identity};
}

// Server-only REST adapter. A unique row tag is the compare-and-swap version;
// unlike Blob, the row and its tag are fetched atomically in one SQL read.
export function createSupabaseStore({url,secret,fetchImpl=globalThis.fetch,now=Date.now,etagFactory=newEtag}){
  if(!url||!secret)throw Error('Srub Supabase configuration missing: SUPABASE_URL or SUPABASE_SECRET_KEY.');
  const base=new URL(url);
  if(base.protocol!=='https:'||base.username||base.password)throw Error('Invalid Supabase URL.');
  const headers={apikey:secret,'Content-Type':'application/json'};
  if(!secret.startsWith('sb_secret_'))headers.Authorization='Bearer '+secret;
  async function api(table,params,method='GET',body){
    const endpoint=new URL('/rest/v1/'+table,base);
    for(const [key,value] of Object.entries(params))endpoint.searchParams.set(key,value);
    const res=await fetchImpl(endpoint,{method,headers:{...headers,...(method==='GET'?{}:{Prefer:'return=representation'})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(10000)});
    // Error bodies can contain serialized data or credentials; only log status
    // and the SQL/PostgREST code, never full bodies.
    if(!res.ok){
      let code='';try{const e=await res.json();if(/^[A-Z0-9]{5,12}$/.test(e.code))code=e.code;}catch{}
      if(res.status===409||code==='23505')throw new Conflict('Supabase conditional write rejected');
      throw Error('Supabase data API '+res.status+(code?' ('+code+')':''));
    }
    return await res.json();
  }
  async function get(table,idField,id,extra={}){
    const rows=await api(table,{select:'body,etag',[idField]:'eq.'+id,limit:'1',...extra});
    return rows[0]??null;
  }
  async function put(table,idField,id,body,etag,extra={},filters={}){
    const value={body,etag:etagFactory(),...extra};
    const rows=etag===null
      ?await api(table,{select:'etag'},'POST',{[idField]:id,...value})
      :await api(table,{select:'etag',[idField]:'eq.'+id,etag:'eq.'+etag,...filters},'PATCH',value);
    if(!Array.isArray(rows)||rows.length!==1)throw new Conflict('Supabase conditional write rejected');
  }
  return {
    async readRoom(code){
      const row=await get('srub_rooms','code',code,{expires_at:'gt.'+new Date(now()).toISOString()});
      if(!row||now()-row.body.updatedAt>expiry)return null;
      return {room:row.body,etag:row.etag};
    },
    async writeRoom(code,room,etag=null){
      const time=now();
      room.updatedAt=time;
      await put('srub_rooms','code',code,room,etag,{expires_at:new Date(time+expiry).toISOString()},{expires_at:'gt.'+new Date(time).toISOString()});
    },
    async readProfile(id){
      const row=await get('srub_profiles','id',id);
      return row?{profile:row.body,etag:row.etag}:null;
    },
    async writeProfile(id,profile,etag=null){
      await put('srub_profiles','id',id,profile,etag);
    }
  };
}
