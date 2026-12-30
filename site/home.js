function start(){
const main=$('main'),editor=$('#editor'),area=$('textarea'),picker=$('#files'),admin=!!editor
let old='',seq=0;$('#view').onclick=()=>$('#view').close()
function el(p,t,text=''){let n=document.createElement(t);n.textContent=text;p.append(n);return n}
async function render(){
 const ticket=++seq,rows=await listPosts(),raw=JSON.stringify(rows)
 if(ticket!==seq||raw===old)return
 old=raw;current=rows
 
 const ids=new Set(rows.map(r=>r.id))
 for(const node of [...main.children])if(!ids.has(node.id))node.remove()
 rows.forEach((row,i)=>{
 let card=document.getElementById(row.id)
 if(card){if(row.kind==='text')card.querySelector('p').textContent=row.body;return}
 card=document.createElement('article');card.id=row.id;main.insertBefore(card,main.children[i]||null)
 const u=mediaURL(row)
 if(row.kind==='text')el(card,'p',row.body).dir='auto'
 else if(row.kind==='image'){let img=el(card,'img');img.alt=row.name;img.loading='lazy';img.src=u;img.onclick=()=>{track('open');$('#view img').src=u;$('#view').showModal()}}
 else if(row.kind==='audio'){let audio=el(card,'audio');audio.controls=true;audio.preload='metadata';audio.src=u;audio.onplay=()=>track('play')}
 if(row.kind!=='file')return
 let foot=el(card,'footer')
 if(row.kind!=='text'){let a=el(foot,'a',row.name);a.download=row.name;a.href=u+'?download='+encodeURIComponent(row.name);a.title='Download '+row.name}
 })
 arrange()
}
let current=[],visitor,ref=''
try{
 if(!navigator.globalPrivacyControl&&navigator.doNotTrack!=='1'){
 visitor=sessionStorage.getItem('ws-visit')||crypto.randomUUID()
 sessionStorage.setItem('ws-visit',visitor)
 if(document.referrer){const from=new URL(document.referrer);if(from.origin!==location.origin)ref=from.hostname}
 }
}catch{}
function track(action_name){
 if(!visitor)return
 const device_type=/iPad|Tablet/i.test(navigator.userAgent)?'Tablet':/Mobile|Android/i.test(navigator.userAgent)?'Phone':'Desktop'
 request('/rest/v1/rpc/ws_event','POST',{visitor,action_name,device_type,ref_host:ref}).catch(()=>{})
}
track('view')
function arrange(){
 const desktop=current.some(r=>r.placement)&&innerWidth>=760
 main.classList.toggle('free',desktop)
 let bottom=0,flow=[]
 const sorted=current.slice().sort((a,b)=>(a.placement?.y??Infinity)-(b.placement?.y??Infinity)||(a.placement?.x??0)-(b.placement?.x??0))
 sorted.forEach((r,i)=>{
 const card=document.getElementById(r.id),p=r.placement
 if(!card)return
 card.removeAttribute('style')
 card.className=desktop&&p?'fixed':'flow'
 if(desktop&&p){
 Object.assign(card.style,{width:p.w+'%',left:p.x+'%',top:p.y+'px',zIndex:p.z})
 bottom=Math.max(bottom,p.y+card.offsetHeight)
 }else{card.style.order=i;flow.push(card)}
 })
 main.style.minHeight=desktop?bottom+40+'px':''
 if(desktop&&flow.length)flow[0].style.marginTop=bottom+40+'px'
}
window.addEventListener('resize',arrange)
main.addEventListener('load',arrange,true)

const refresh=()=>render().catch(e=>{console.warn(e.message);if(admin)$("#hint").textContent=e.message})
refresh();setInterval(()=>{if(!document.hidden)refresh()},12000)
window.onpageshow=e=>{if(e.persisted&&admin)location.reload();else refresh()}
window.onfocus=refresh;document.onvisibilitychange=()=>{if(!document.hidden)refresh()}
}

init()
