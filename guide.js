import {catalog,cats,included} from './catalog.js'
import {installAccess} from './access.js'
import {installGallery,photoElement,galleryView,reviewNotes,activityBar,searchTerms} from './gallery.js'
import {photoIndex} from './photographs.js'
installGallery()
const $=s=>document.querySelector(s)
const detail=$('#detail')
installAccess()
const views=[['hero','Белладжо, озеро Комо'],[1,'Флоренция, Тоскана'],[2,'Венеция, Венето'],[0,'Милан, Ломбардия']]
let slide=0
function go(dir){
 slide=(slide+dir+views.length)%views.length
 const [src,text]=views[slide]
 $('.heroImage').src=`assets/${src}.webp`
 $('.heroImage').alt=$('#caption').textContent=text
}
$('#next').onclick=()=>go(1)
$('#prev').onclick=()=>go(-1)
const all=Object.values(catalog)
const top=['roof','beach','venice','tram','fountain','piani','pizza','interLive','glass','david','venetianRow','view','parcoDora','gelatoLab','gondola','chopinConcert','gardens','idroscalo','vigilio','car','panino','rose']
const options=[...top.map(k=>catalog[k]),...all.filter(p=>!top.includes(p.id))]
for(const c of new Set(all.map(p=>p.city)))$('#city').add(new Option(c,c))
cats.forEach((s,i)=>$('#category').add(new Option(s,i)))
const price=p=>included[p.id]?'По билету музея':p.price?'≈ '+p.price+' '+(p.currency==='EUR'?'€':'zł'):'Бесплатно'
const stats=p=>`${p.min} мин · ${price(p)}${p.book?' · Бронь':''}`
let results=[],count=12
$('#quick').onclick=e=>{
 const b=e.target.closest('[data-pick]')
 if(!b)return
 $('#category').value=$('#category').value===b.dataset.pick?'':b.dataset.pick
 draw()
}
function draw(reset=true){
 if(reset)count=12
 $('#quick').innerHTML=activityBar('data-pick',$('#category').value)
 const city=$('#city').value,cat=$('#category').value,query=$('#search').value.toLowerCase().trim()
 results=options.filter(p=>(!city||p.city===city)&&(!cat||p.tags.includes(+cat))&&searchTerms(p).includes(query.replaceAll('ё','е')))
 $('.count').textContent=results.length?'Найдено мест и занятий · '+results.length:'Ничего не нашли. Попробуйте другой город или уберите фильтр.'
 if(reset)$('#grid').replaceChildren()
 const cards=results.slice($('#grid').childElementCount,count).map(p=>`<button class="card" data-id="${p.id}"><div class="scene">${photoElement(p)}<i class="gallery-badge">${photoIndex[p.id].length} фото</i><span>${p.city}</span></div><h3>${p.title}</h3><small>${p.tags.includes(16)?'По афише · ':''}${stats(p)}</small></button>`).join('')
 $('#grid').insertAdjacentHTML('beforeend',cards)
 $('#more').hidden=count>=results.length
}
$('#more').onclick=()=>{count+=12;draw(false)}
for(const sel of ['#search','#city','#category'])$(sel).oninput=()=>draw()
$('#grid').onclick=e=>{const card=e.target.closest('[data-id]');if(card)showPlace(catalog[card.dataset.id])}
function showPlace(p){
 const coords=p.coords.join(',')
 const link=(url,title)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`
 $('article').innerHTML=`${galleryView(p)}<section class="place-body"><small>${p.city} · ${cats[p.tags[0]]}</small><h2>${p.title}</h2><i>${p.original}</i><p>${p.desc}</p><strong>${stats(p)}</strong>${reviewNotes(p)}<small>Ориентир за человека. Перед поездкой уточните цены и время работы.</small><div class="links">${link('https://www.google.com/maps/search/?api=1&query='+coords,'Google Maps')}${link('https://maps.apple.com/?q='+coords,'Apple Maps')}${p.url?link(p.url,'Сайт'):''}</div></section>`
 detail.showModal();detail.scrollTop=0
}
for(const btn of document.querySelectorAll('.surprise'))btn.onclick=()=>{const a=results.length>0?results:all;showPlace(a[Math.floor(Math.random()*a.length)])}
for(const btn of document.querySelectorAll('.x'))btn.onclick=()=>btn.closest('dialog').close()
draw()
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})

