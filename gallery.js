import {catalog,cats} from './catalog.js'
import {photoIndex} from './photographs.js'
import {experienceNotes} from './insights.js'
const htmlText=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]))
const briefFilters=[['','Все'],[16,'Афиша'],[6,'Еда'],[13,'Активный отдых'],[4,'У воды'],[8,'Необычное'],[9,'Бесплатно']]
export const activityBar=(sel,active='')=>`<div class="quick-picks" role="group" aria-label="Быстрый выбор">${briefFilters.map(([id,label])=>`<button type="button" ${sel}="${id}" aria-pressed="${String(id)===String(active)}">${label}</button>`).join('')}</div>`
export const searchTerms=p=>[p.title,p.original,p.city,p.desc,...p.tags.map(t=>cats[t]),experienceNotes[p.id]?.see].join(' ').toLowerCase().replaceAll('ё','е')
export function commonsInfo(record,width=1280){
 const [name,author,lic,w,h,caption,folder]=record
 const title=encodeURIComponent(name.normalize('NFC').replaceAll(' ','_')).replaceAll("'",'%27')
 const path=folder+'/'+title,base='https://upload.wikimedia.org/wikipedia/commons/'
 const original=base+path
 const thumb=base+'thumb/'+path+'/'+width+'px-'+title
 const source='https://commons.wikimedia.org/wiki/File:'+title
 const unrestricted=lic==='pd'||/^mark\//.test(lic)
 const isCC0=lic.startsWith('zero/')
 const rights=unrestricted?'Public Domain':isCC0?'CC0':'CC '+lic.replaceAll('/',' ').toUpperCase()
 const terms=unrestricted?'https://creativecommons.org/publicdomain/mark/1.0/':isCC0?'https://creativecommons.org/publicdomain/zero/1.0/':'https://creativecommons.org/licenses/'+lic+'/'
 return {src:width>=w?original:thumb,original,author,source,terms,rights,name,caption,w,h}
}
export function photoElement(p,cls='',i=0,size=960,eager=false){
 const rows=photoIndex[p.id]
 if(!rows)return ''
 const f=commonsInfo(rows[i],size)
 const fallback=commonsInfo(rows[i],size===960?1280:960)
 const alternatives=[...(f.src===f.original?[]:[f.src.replace('upload.wikimedia.org','thumb.wikimedia.org')]),fallback.src,...(f.w*f.h<21000000?[f.original]:[]),...rows.filter((_,k)=>i!==k).map((_,k)=>'@'+(i===0?k+1:k>=i?k+1:k))]
 const alt=f.caption||p.title+' · '+p.city
 return `<img class="${htmlText(cls)}" data-guide-photo="${p.id}" data-photo-index="${i}" data-sources="${htmlText(alternatives.filter(x=>x!==f.src).join(' '))}" src="${htmlText(f.src)}" alt="${htmlText(alt)}" title="${htmlText(f.author+' · '+f.rights+' · Wikimedia Commons')}" ${eager?'fetchpriority="high"':'loading="lazy"'} referrerpolicy="no-referrer" decoding="async">`
}
export function galleryAttribution(p,i){
 const f=commonsInfo(photoIndex[p.id][i])
 return `<div class="ph-credit"><a href="${f.source}" target="_blank" rel="noopener noreferrer" title="${htmlText(f.name)}">${htmlText(f.author)} · Wikimedia Commons</a><a href="${f.terms}" target="_blank" rel="noopener noreferrer">${htmlText(f.rights)}</a></div>`
}
export const reviewNotes=p=>{
 const n=experienceNotes[p.id]
 if(!n)return ''
 const advisory=p.tags.includes(16)?'<p class="ph-season">'+(p.id==='parcoDora'?'Анонс организатора. Проверьте стоимость и тип билета на выбранный день.':'По афише. Перед поездкой проверьте сезон 2027, условия входа и время. В описании учтены прошлые сезоны.')+'</p>':''
 return `${advisory}<div class="why"><section><h3>Что посмотреть</h3><p>${htmlText(n.see)}</p></section><section><h3>Почему стоит</h3><p>${htmlText(n.worth)}</p></section><section><h3>Когда лучше пропустить</h3><p>${htmlText(n.skip)}</p></section></div>`
}
function galleryFrame(p,i,zoom=false){
 const rows=photoIndex[p.id],f=commonsInfo(rows[i])
 return `<div class="ph-stage"><button type="button" class="ph-open" aria-label="${zoom?'Увеличить или уменьшить':'Открыть на весь экран'}" data-gallery="${zoom?'scale':'open'}">${photoElement(p,'ph-image',i,zoom?1920:1280,true)}</button>
 <button type="button" aria-label="Предыдущее фото" class="ph-nav left" data-gallery="-1">‹</button><button type="button" aria-label="Следующее фото" class="ph-nav right" data-gallery="1">›</button>
 <span class="ph-count" aria-live="polite">${i+1} / ${rows.length}</span>${zoom?'':'<button type="button" class="ph-expand" aria-label="Развернуть фото" data-gallery="open">⛶</button>'}</div>
 <div class="ph-tail"><div class="ph-tabs">${rows.map((r,j)=>`<button type="button" data-gallery="pick-${j}" aria-label="Фото ${j+1}" aria-pressed="${i===j}">${photoElement(p,'',j,250)}</button>`).join('')}</div>
 <div class="ph-copy">${f.caption?`<span>${htmlText(f.caption)}</span>`:''}${galleryAttribution(p,i)}</div></div>`
}
export function galleryView(p,i=0,zoom=false){
 if(!photoIndex[p.id])return ''
 return `<div class="ph-gallery${zoom?' ph-large':''}" data-place="${htmlText(p.id)}" data-i="${i}" role="group" aria-label="Фотогалерея">${galleryFrame(p,i,zoom)}</div>`
}
export function installGallery(){
 if(window.ciaoGalleryInstalled)return
 window.ciaoGalleryInstalled=true
 function rotate(el,op){
  const p=catalog[el.dataset.place],n=photoIndex[p.id].length,i=+el.dataset.i
  const zoom=el.classList.contains('ph-large')
  if(op==='open'){
   const d=document.createElement('dialog')
   d.className='ph-full'
   d.innerHTML=`<div class="ph-line"><b>${htmlText(p.title)}</b><button type="button" aria-label="Закрыть фото" data-gallery="close">×</button></div>${galleryView(p,i,true)}`
   d.setAttribute('aria-label',p.title)
   document.body.append(d)
   d.onclose=()=>{const j=d.querySelector('.ph-gallery').dataset.i;d.remove();if(el.isConnected&&+j!==i)rotate(el,'pick-'+j)}
   d.showModal()
   return
  }
  if(op==='scale'){el.classList.toggle('magnify');return}
  const index=op.startsWith('pick-')?+op.slice(5):(i+Number(op)+n)%n
  if(!Number.isInteger(index)||index<0||index>=n)return
  const keep=el.contains(document.activeElement)
  el.classList.remove('magnify')
  el.dataset.i=index
  el.innerHTML=galleryFrame(p,index,zoom)
  if(keep)el.querySelector('[data-gallery="'+op+'"]')?.focus({preventScroll:true})
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-gallery]')
  if(!b)return
  if(b.dataset.gallery==='close')b.closest('dialog').close()
  else rotate(b.closest('.ph-gallery'),b.dataset.gallery)
 })
 document.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key)||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return
  const g=document.querySelector('dialog.ph-full[open] .ph-gallery')||document.querySelector('dialog[open] .ph-gallery')||document.querySelector('.voting .ph-gallery')
  if(g){e.preventDefault();rotate(g,e.key==='ArrowRight'?'1':'-1')}
 })
 let touch
 document.addEventListener('touchstart',e=>{
  const g=e.target.closest('.ph-gallery:not(.magnify) .ph-stage')?.closest('.ph-gallery')
  touch=g&&e.touches.length===1?[g,e.touches[0].clientX,e.touches[0].clientY]:null
 },{passive:true})
 document.addEventListener('touchend',e=>{
  if(!touch)return
  const [g,x,y]=touch;touch=null
  const d=e.changedTouches[0].clientX-x
  if(Math.abs(d)>55&&Math.abs(d)>1.5*Math.abs(e.changedTouches[0].clientY-y)&&g.isConnected)rotate(g,d<0?'1':'-1')
 },{passive:true})
 document.addEventListener('error',e=>{
  const img=e.target
  if(!img?.dataset?.guidePhoto)return
  const sources=img.dataset.sources.split(' ').filter(Boolean)
  const next=sources.shift()
  img.dataset.sources=sources.join(' ')
  const p=catalog[img.dataset.guidePhoto]
  if(next?.startsWith('@')){
   if(!img.closest('.ph-gallery')){
    const j=+next.slice(1),f=commonsInfo(photoIndex[p.id][j],960)
    img.dataset.photoIndex=j
    img.title=f.author+' · '+f.rights+' · Wikimedia Commons'
    img.src=f.src
    return
   }
  }else if(next){img.src=next;return}
  const text=document.createElement('span')
  text.className='ph-unavailable'
  text.textContent=img.closest('.ph-tabs')?String(+img.dataset.photoIndex+1):'Фото недоступно · '+p.title
  img.replaceWith(text)
 },true)
}

