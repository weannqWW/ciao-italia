import {connection,projectURL} from './connection.js'
import {openPlan,personalCode} from './pin.js'
import {savedProfiles,remember,forget,savedCode,startAttempt,finishAttempt,renameDevice} from './devices.js'

const aliases={a:'Организатор',m:'Мама',p:'Папа'}
function mount({html,vault},keep,notice){
 const doc=new DOMParser().parseFromString(html,'text/html')
 const program=doc.querySelector('script')
 if(!program)throw Error('Не удалось прочитать приложение.')
 program.remove()
 const url=URL.createObjectURL(new Blob([program.textContent],{type:'text/javascript'}))
 // В профиле нет персональной ссылки, PIN или ключей, доступных в открытом виде.
 window.ciaoVault=Object.freeze({...vault,notice,rememberName:keep?name=>renameDevice(vault.id,name).catch(()=>{}):null})
 document.head.replaceChildren(...doc.head.childNodes)
 document.body.replaceChildren(...doc.body.childNodes)
 const script=document.createElement('script')
 const release=()=>{delete window.ciaoVault;URL.revokeObjectURL(url);script.remove()}
 script.onload=release
 script.onerror=()=>{
  release()
  const reload=document.createElement('button')
  reload.textContent='Не удалось открыть приложение. Обновить'
  reload.onclick=()=>location.reload()
  document.body.replaceChildren(reload)
 }
 script.src=url
 document.body.append(script)
 window.scrollTo(0,0)
 window.addEventListener('pageshow',event=>{if(event.persisted)location.replace(location.pathname)})
}

export function installAccess(){
 const panel=document.querySelector('#access')
 const $=selector=>panel.querySelector(selector)
 const form=$('#keyform'),key=$('#key'),pin=$('#pin'),feedback=$('#feedback')
 const title=$('#accessTitle'),choices=$('#localProfiles'),save=$('#remember')
 const invitation=$('#byLink'),quick=$('#byPin')
 const linkParam=new URLSearchParams(location.hash.slice(1))
 const locked=new URLSearchParams(location.search).has('lock')
 let input=linkParam.get('open')||''
 linkParam.delete('open')
 if(input||location.search)history.replaceState(null,'',location.pathname)
 if(projectURL(connection))$('#connection').textContent='Общий план семьи · Изменения шифруются до отправки в базу.'
 let members=[],code='',slot='',pending=false,counter=0,storage=false
 const feedbackText=value=>{feedback.textContent=value}
 function reset(){
  counter++
  key.value=pin.value=code=slot=''
  save.checked=true
  feedbackText('')
  setBusy(false)
  $('#confirmForget').hidden=true
 }
 function setBusy(flag){
  pending=flag
  for(const node of form.elements)node.disabled=flag
  form.setAttribute('aria-busy',String(flag))
 }
 function openLink(){
  reset()
  title.textContent='Моя поездка'
  invitation.hidden=false
  quick.hidden=true
  $('#savedChoice').hidden=!members.length
  title.focus({preventScroll:true})
  panel.scrollTop=0
 }
 function showPin(id,link=''){
  reset()
  slot=id
  code=link
  invitation.hidden=true
  quick.hidden=false
  title.textContent='Ваш PIN'
  $('#saveChoice').hidden=!link||!storage
  $('#forget').hidden=!!link
  const profiles=link?[{id,label:members.find(m=>m.id===id)?.label||aliases[id]}]:members
  choices.replaceChildren()
  for(const member of profiles){
   const el=document.createElement(profiles.length>1?'button':'div')
   const initial=document.createElement('span')
   initial.className='initial'
   initial.setAttribute('aria-hidden','true')
   initial.textContent=member.label.slice(0,1).toUpperCase()
   el.append(initial,document.createTextNode(member.label))
   el.dataset.slot=member.id
   if(profiles.length>1){
    el.type='button'
    el.setAttribute('aria-pressed',String(member.id===id))
    el.onclick=()=>showPin(member.id)
   }
   choices.append(el)
  }
  pin.focus({preventScroll:true})
  panel.scrollTop=0
  if(!storage)feedbackText('Браузер не разрешил быстрый вход. В следующий раз снова понадобится ссылка.')
 }
 function useLink(value){
  try{
   const link=personalCode(value)
   showPin(link[0],link)
  }catch(error){openLink();feedbackText(error.message)}
 }
 async function start(value=''){
  if(panel.open)return
  reset()
  openLink()
  panel.showModal()
  const current=counter
  setBusy(true)
  try{members=await savedProfiles();storage=true}
  catch{members=[];storage=false}
  if(!panel.open||current!==counter)return
  if(value)useLink(value)
  else if(members.length)showPin(members[0].id)
  else openLink()
 }
 for(const button of document.querySelectorAll('.enter'))button.onclick=()=>start()
 panel.onclose=()=>{reset();members=[]}
 $('#otherCode').onclick=openLink
 $('#savedChoice').onclick=()=>showPin(members[0].id)
 $('#forget').onclick=()=>{
  pin.value=''
  feedbackText('')
  $('#confirmForget').hidden=false
  $('#confirmNo').focus()
 }
 $('#confirmNo').onclick=()=>showPin(slot)
 $('#confirmYes').onclick=async()=>{
  const id=slot
  try{
   await forget(id)
   members=members.filter(m=>m.id!==id)
   if(members.length)showPin(members[0].id)
   else openLink()
   feedbackText('Быстрый вход удалён только из этого браузера.')
  }catch{feedbackText('Не удалось удалить быстрый вход. Повторите ещё раз.')}
 }
 pin.oninput=()=>{pin.value=pin.value.replace(/[^0-9]/g,'').slice(0,4);feedbackText('')}
 form.onsubmit=async event=>{
  event.preventDefault()
  if(pending||!$('#confirmForget').hidden)return
  if(!invitation.hidden){useLink(key.value);return}
  if(!/^[0-9]{4}$/.test(pin.value)){feedbackText('Введите все четыре цифры.');pin.focus();return}
  const current=counter,id=slot,secret=pin.value,fromLink=!!code
  const keep=storage&&(!fromLink||save.checked)
  const active=()=>current===counter&&panel.open
  let attempt,notice=''
  pin.value=''
  setBusy(true)
  feedbackText('Открываем поездку…')
  try{
   if(!crypto.subtle)throw Error('Для открытия нужен браузер с HTTPS.')
   const response=await fetch('./trip.bin',{cache:'no-cache',credentials:'omit'})
   if(!response.ok)throw Error('Не удалось загрузить план. Проверьте соединение и повторите.')
   const bytes=new Uint8Array(await response.arrayBuffer())
   if(!active())return
   if(storage)attempt=await startAttempt(id)
   const personal=code||await savedCode(id,secret)
   const result=await openPlan(personal,secret,bytes)
   if(!active())return
   if(attempt)await finishAttempt(id,true,attempt)
   if(keep&&fromLink){
    try{await remember(personal,secret,aliases[id])}
    catch{notice='Не удалось запомнить профиль. Не теряйте личную ссылку.'}
   }
   if(!active())return
   code=''
   panel.close()
   mount(result,keep,notice)
  }catch(error){
   if(!active())return
   setBusy(false)
   if(error.name==='OperationError'){
    if(attempt)await finishAttempt(id,false,attempt).catch(()=>{})
    if(!active())return
    if(attempt?.failures>=5){
     members=members.filter(m=>m.id!==id)
     openLink()
     feedbackText('После пяти ошибок нужен повторный вход по личной ссылке. Подождите две минуты.')
     return
    }
    const wait=Math.ceil(((attempt?.until||0)-Date.now())/1000)
    feedbackText((fromLink?'Не подошёл PIN или ссылка.':'Неверный PIN.')+(wait>0?' Повторите через '+wait+' с.':''))
   }else feedbackText(error.name==='TypeError'?'Не удалось открыть поездку. Проверьте интернет и обновите сайт.':error.message)
   pin.focus()
  }
 }
 if(input){start(input);input=''}
 else if(locked)start()
}
