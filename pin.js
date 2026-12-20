import {encode,decode,random,seal,unseal,unlockBundle} from './box.js'

const text=value=>new TextEncoder().encode(value)
const string=value=>new TextDecoder().decode(value)
const prefix='CIAOPIN1'
const slots='amp'
const recordSize=60
export const prefixBytes=text(prefix)
export const headerSize=prefixBytes.length+recordSize*slots.length
export function personalCode(value){
 const code=value.trim().split('#open=').at(-1)
 if(!/^[amp]\.[A-Za-z0-9_-]{43}$/.test(code)||encode(decode(code.slice(2)))!==code.slice(2))throw Error('Скопируйте личную ссылку целиком.')
 return code
}
async function derive(pin,salt){
 if(typeof pin!=='string'||!/^[0-9]{4}$/.test(pin))throw Error('Введите четыре цифры.')
 const material=await crypto.subtle.importKey('raw',text(pin),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
const invitationKey=(code,pin)=>derive(pin,text('ciao:invitation:v1:'+personalCode(code)))
export async function sealGrant(code,pin,grant){
 const key=await invitationKey(code,pin)
 return seal(key,'ciao:grant:'+code[0],decode(grant))
}
export async function readGrant(code,pin,envelope){
 const key=await invitationKey(code,pin)
 return encode(await unseal(key,'ciao:grant:'+code[0],envelope))
}
export async function openPlan(code,pin,bytes,config){
 const id=personalCode(code)[0]
 if(string(bytes.subarray(0,prefixBytes.length))!==prefix)throw Error('Обновите страницу для входа по PIN.')
 const offset=prefixBytes.length+slots.indexOf(id)*recordSize
 const secret=await readGrant(code,pin,bytes.subarray(offset,offset+recordSize))
 return unlockBundle(id+'.'+secret,bytes.subarray(headerSize),config,code.slice(2))
}

// Два слоя для запомненной ссылки. Ключ браузера хранится только в IndexedDB.
// При потере доступа к этому хранилищу достаточно снова открыть личную ссылку.
export async function protectDevice(code,pin){
 const id=personalCode(code)[0],salt=random(24)
 const device=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 const inner=await seal(await derive(pin,salt),'ciao:remember:'+id,text(code))
 const wrapped=await seal(device,'ciao:device:'+id,inner)
 return {id,salt,device,wrapped,version:encode(random(16))}
}
export async function restoreDevice(entry,pin){
 const {id,device,wrapped,salt}=entry
 const inner=await unseal(device,'ciao:device:'+id,wrapped)
 const code=string(await unseal(await derive(pin,salt),'ciao:remember:'+id,inner))
 if(personalCode(code)[0]!==id)throw Error('Снова откройте свою личную ссылку.')
 return code
}
export function reserveAttempt(state,now=Date.now()){
 if(state?.until>now)throw Error('Попробуйте снова через '+Math.ceil((state.until-now)/1000)+' с.')
 const failures=Math.min(5,(state?.failures||0)+1)
 const seconds=[0,0,10,30,120][failures-1]
 return {failures,until:now+seconds*1000}
}
