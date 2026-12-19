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
async function unlockBundle(code,bytes){
 const match=/^([amp])\.([A-Za-z0-9_-]{43})$/.exec(code)
 if(!match)throw Error('Проверьте код или откройте личную ссылку.')
 const [,id,token]=match
 const key=await keyOf(decode(token))
 const offset='amp'.indexOf(id)*60
 const pageKey=await keyOf(await unseal(key,'ciao:wrap:'+id,bytes.subarray(offset,offset+60)))
 const html=str(await unseal(pageKey,'ciao:app:1',bytes.subarray(180)))
 return {html,vault:profileVault(id,key)}
}
function profileVault(id,key){
 const name='ciao-italia.'+id+'.state',scope='ciao:state:'+id
 let prior
 return Object.freeze({id,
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
export {encode,decode,keyOf,random,seal,unlockBundle}
