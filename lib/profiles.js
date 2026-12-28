// Nickname identity is deliberately account-free. Never treat it as a secret.
import {createHash} from 'node:crypto';
import {initialProgress,unlockCharacter,winReward} from '../public/creatures/progression.js';
import {readProfile,writeProfile,Conflict} from './store.js';
export const cleanNickname=value=>typeof value==='string'?Array.from(value.normalize('NFC').trim().replace(/\s+/g,' ')).slice(0,24).join(''):'';
export const nicknameId=name=>createHash('sha256').update(cleanNickname(name).toLowerCase()).digest('hex');
export function publicProfile(p){
  return {id:p.id,name:p.name,unlocked:[...p.unlocked],water:{...p.water}};
}
export function createProfileService({read=readProfile,write=writeProfile,pause=ms=>new Promise(r=>setTimeout(r,ms))}={}){
  async function mutate(id,change,initial=null){
    for(let attempt=0;attempt<6;attempt++){
      const record=await read(id);
      if(!record&&!initial)throw Error('Профиль не найден.');
      const before=record?.profile??initial;
      const after=change(before);
      if(record&&after===before)return publicProfile(before);
      try{await write(id,after,record?.etag??null);return publicProfile(after);}
      catch(e){if(!(e instanceof Conflict)||attempt===5)throw e;await pause(25*(attempt+1));}
    }
  }
  return {
    resolve(name){
      const nickname=cleanNickname(name);
      if(!nickname)throw Error('Введите имя.');
      const id=nicknameId(nickname);
      return mutate(id,p=>p,{id,name:nickname,...initialProgress(),rewarded:[]});
    },
    async get(id){
      const record=await read(id,{forWrite:false});
      if(!record)throw Error('Профиль не найден.');
      return publicProfile(record.profile);
    },
    unlock(id,character){return mutate(id,p=>unlockCharacter(p,character));},
    async award(id,matchKey,character){
      const record=await read(id,{forWrite:false});
      if(record?.profile.rewarded.includes(matchKey))return publicProfile(record.profile);
      return mutate(id,p=>p.rewarded.includes(matchKey)?p:{...winReward(p,character),rewarded:[...p.rewarded,matchKey]});
    }
  };
}
export const profiles=createProfileService();
