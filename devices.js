import {protectDevice,restoreDevice,reserveAttempt} from './pin.js'
const storeName='access'
let dbTask
function connect(){
 if(!dbTask)dbTask=new Promise((resolve,reject)=>{
  const request=indexedDB.open('ciao-italia.trusted.v1',1)
  request.onupgradeneeded=()=>request.result.createObjectStore(storeName)
  request.onerror=()=>reject(Error('Браузер не разрешил запомнить профиль.'))
  request.onblocked=()=>reject(Error('Закройте другие вкладки и повторите.'))
  request.onsuccess=()=>{
   const db=request.result
   db.onversionchange=()=>{db.close();dbTask=null}
   db.onclose=()=>{dbTask=null}
   resolve(db)
  }
 }).catch(e=>{dbTask=null;throw e})
 return dbTask
}
// Чтение и изменение счётчика в одной транзакции для всех вкладок.
async function transaction(key,update){
 const db=await connect()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(storeName,update?'readwrite':'readonly')
  const store=tx.objectStore(storeName)
  const read=store.get(key)
  let result
  read.onsuccess=()=>{
   try{
    result=update?update(read.result):read.result
    if(update){
     if(result===null)store.delete(key)
     else if(result!==undefined)store.put(result,key)
    }
   }catch(e){reject(e);tx.abort()}
  }
  tx.oncomplete=()=>resolve(result)
  tx.onabort=()=>reject(tx.error||Error('Не удалось обратиться к памяти браузера.'))
 })
}
const deviceKey=id=>'profile:'+id
const limitKey=id=>'limit:'+id
export async function savedProfiles(){
 const rows=await Promise.all([...'amp'].map(id=>transaction(deviceKey(id))))
 return rows.filter(Boolean).sort((a,b)=>b.used-a.used).map(({id,label})=>({id,label}))
}
export async function remember(code,pin,label){
 const entry=await protectDevice(code,pin)
 await transaction(deviceKey(entry.id),()=>({...entry,used:Date.now(),label}))
}
export async function forget(id){await transaction(deviceKey(id),()=>null)}
export async function startAttempt(id){
 return transaction(limitKey(id),previous=>reserveAttempt(previous))
}
export async function finishAttempt(id,ok,attempt){
 if(ok){
  await transaction(limitKey(id),()=>null)
  await transaction(deviceKey(id),entry=>entry&&({...entry,used:Date.now()}))
 }else if(attempt.failures>=5){
  await forget(id)
 }
}
export async function savedCode(id,pin){
 const entry=await transaction(deviceKey(id))
 if(!entry)throw Error('Снова откройте свою личную ссылку.')
 return restoreDevice(entry,pin)
}

export async function renameDevice(id,name){
 if(!name||typeof name!=='string')return
 await transaction(deviceKey(id),entry=>entry&&({...entry,label:name.slice(0,45)}))
}
