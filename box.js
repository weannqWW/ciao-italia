import {connection,projectURL} from './connection.js'
const txt = s=>new TextEncoder().encode(s)
const str = bytes=>new TextDecoder().decode(bytes)
function encode(bytes){
 let b=''
 for(let i=0;i<bytes.length;i+=16000)b+=String.fromCharCode(...bytes.subarray(i,i+16000))
 return btoa(b).replaceAll('/','_').replaceAll('+','-').replaceAll('=','')
}
const decode=s=>Uint8Array.from(atob(s.replaceAll('_','/').replaceAll('-','+')),x=>x.charCodeAt(0))
const keyOf=bytes=>crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt'])
const random=n=>crypto.getRandomValues(new Uint8Array(n))
async function seal(key,scope,data){
 const iv=random(12)
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:txt(scope)},key,data)
 const out=new Uint8Array(12+encrypted.byteLength)
 out.set(iv)
 out.set(new Uint8Array(encrypted),12)
 return out
}
async function unseal(key,scope,data){
 return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:txt(scope)},key,data.subarray(12)))
}
async function cloudVault(id,code,privateKey,familyKey,config){
 const endpoint=projectURL(config)
 if(!endpoint)return null
 const digest=await crypto.subtle.digest('SHA-256',txt('ciao:proof:v1:'+code))
 const proof=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
 const context='ciao:shared:'+config.project+':'
 const cache=context+id
 const rpc=async request=>{
  let reply
  try{
   reply=await fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
    headers:{'content-type':'application/json',apikey:config.publishable},signal:AbortSignal.timeout(20000),body:JSON.stringify({request:{...request,proof}})})
  }catch{throw Error('Нет ответа от семейной базы. Обновите план и проверьте, сохранилось ли изменение.')}
  if(!reply.ok){
   const denied=[401,403].includes(reply.status)
   throw Object.assign(Error(denied?'Нет доступа к семейной базе. Сверьте личную ссылку.':'Семейная база не приняла запрос. Попробуйте обновить план.'),{status:reply.status})
  }
  return reply.json()
 }
 return Object.freeze({
  read:after=>rpc({action:'read',after}),
  async prepare(body){
   const rid=crypto.randomUUID()
   const cipher=encode(await seal(familyKey,context+id+':'+rid,txt(JSON.stringify(body))))
   const scope=body.ops.map(op=>[op.type,op.id])
   return {rid,send:after=>rpc({action:'commit',after,rid,scope,cipher})}
  },
  async unpack({actor,rid,cipher}){
   return JSON.parse(str(await unseal(familyKey,context+actor+':'+rid,decode(cipher))))
  },
  async upload(photo,blob){
   const cipher=encode(await seal(familyKey,context+'media:'+photo,await blob.arrayBuffer()))
   const result=await rpc({action:'upload',photo,cipher})
   if(result.id!==photo)throw Error('Не удалось сохранить снимок.')
   return photo
  },
  async picture(photo){
   const {cipher}=await rpc({action:'photo',photo})
   if(!cipher)throw Error('Фотография не найдена')
   return new Blob([await unseal(familyKey,context+'media:'+photo,decode(cipher))],{type:'image/jpeg'})
  },
  async cached(){
   try{
    const c=localStorage.getItem(cache)
    if(c)return JSON.parse(str(await unseal(privateKey,cache,decode(c))))
   }catch{}
   return null
  },
  async remember(data){
   try{
    const bytes=await seal(privateKey,cache,txt(JSON.stringify(data)))
    localStorage.setItem(cache,encode(bytes))
    return true
   }catch{return false}
  }
 })
}

async function unlockBundle(code,bytes,config=connection,legacyToken=null){
 const match=/^([amp])\.([A-Za-z0-9_-]{43})$/.exec(code)
 if(!match)throw Error('Проверьте код или откройте личную ссылку.')
 const [,id,token]=match
 const key=await keyOf(decode(token))
 const offset='amp'.indexOf(id)*60
 const pageKey=await keyOf(await unseal(key,'ciao:wrap:'+id,bytes.subarray(offset,offset+60)))
 const html=str(await unseal(pageKey,'ciao:app:1',bytes.subarray(180)))
 const cloud=await cloudVault(id,code,key,pageKey,config)
 const localKey=legacyToken?await keyOf(decode(legacyToken)):key
 return {html,vault:profileVault(id,localKey,cloud)}
}
function profileVault(id,key,cloud){
 const name='ciao-italia.'+id+'.state',scope='ciao:state:'+id
 let prior
 return Object.freeze({id,cloud,
  async load(){
   try{
    prior=localStorage.getItem(name)
    return prior?str(await unseal(key,scope,decode(prior))):null
   }catch{throw Error('Не удалось прочитать сохранённый план. Проверьте код и доступ к памяти браузера.')}
  },
  async save(state){
   const value=encode(await seal(key,scope,txt(JSON.stringify(state))))
   const write=()=>{
    if(prior!==localStorage.getItem(name))throw Error('План изменён в другой вкладке. Заново откройте личную ссылку.')
    try{localStorage.setItem(name,value);prior=value}
    catch{throw Error('В браузере нет места для сохранения. Освободите память и повторите.')}
   }
   if(navigator.locks)await navigator.locks.request(name,write)
   else write()
  },
  async encryptPhoto(ref,blob){return seal(key,'ciao:pic:'+id+':'+ref,await blob.arrayBuffer())},
  async decryptPhoto(ref,bytes){return new Blob([await unseal(key,'ciao:pic:'+id+':'+ref,bytes)],{type:'image/jpeg'})}
 })
}
export {encode,decode,keyOf,random,seal,unseal,unlockBundle}
