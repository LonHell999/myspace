const icons={layout:'M3 3H21V21H3ZM3 9H21M10 9V21',library:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',chart:'M4 20V12M11 20V4M18 20V8',external:'M13 4H20V11M20 4L10 14M9 5H4V20H19V15',out:'M10 3H4V21H10M9 12H21M16 7L21 12L16 17',pen:'M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10',upload:'M12 16V3M6 9L12 3L18 9M3 15V21H21V15',plus:'M12 4V20M4 12H20',undo:'M8 4L3 9L8 14M3 9H14Q21 9 21 15T14 21',redo:'M16 4L21 9L16 14M21 9H10Q3 9 3 15T10 21',check:'M3 12L9 18L21 5',trash:'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',audio:'M3 9V15M8 5V19M13 2V22M18 7V17M22 10V14',image:'M3 3H21V21H3ZM3 17L10 10L16 16L19 13L21 15M16 7H16.3',text:'M5 7V4H19V7M12 4V20M8 20H16',file:'M5 3H15L20 8V21H5ZM14 3V9H20'}
function decorate(b,i){b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>')}
document.querySelectorAll('[data-icon]').forEach(b=>decorate(b,b.dataset.icon))
function el(p,t,label='',cls=''){let n=document.createElement(t);n.className=cls;n.textContent=label;p.append(n);return n}
function btn(p,label,fn,cls){let b=el(p,'button',label,cls);b.onclick=fn;return b}
let timer
function toast(t){let n=$('#toast');n.hidden=false;n.textContent=t;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,4100)}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Math.round(v)))
const title=r=>r.kind==='text'?r.body.trim().split('\n')[0].slice(0,85):r.name
const rpc=async(name,data)=>request('/rest/v1/rpc/ws_'+name,'POST',data,await access())
function start(){
 const stage=$('#stage'),scroll=$('#scroll'),layers=$('#layers'),writer=$('dialog')
 let rows=[],draft={},base={},selected,undo=[],redo=[],extra=0,page='layout',editing,busy=false,drag=null
 const nodes=new Map(),layersById=new Map()
 const row=()=>rows.find(r=>r.id===selected)
 const pos=r=>draft[r.id]||nodes.get(r.id).natural
 const changes=()=>rows.filter(r=>JSON.stringify(base[r.id])!==JSON.stringify(draft[r.id])).map(r=>({id:r.id,placement:draft[r.id]}))
 function status(){
 const dirty=changes().length>0
 $('#state').textContent=dirty?'Unsaved':'Saved'
 $('#save').disabled=busy||!dirty;$('#undo').disabled=busy||!undo.length;$('#redo').disabled=busy||!redo.length
 $('#count').textContent=rows.length+' item'+(rows.length===1?'':'s')
 }
 function checkpoint(){undo.push(structuredClone(draft));if(undo.length>60)undo.shift();redo=[]}
 function history(from,to){if(!from.length)return;to.push(draft);draft=from.pop();reflow();controls()}
 $('#undo').onclick=()=>history(undo,redo);$('#redo').onclick=()=>history(redo,undo)
 $('#reset').onclick=()=>{checkpoint();for(const r of rows)draft[r.id]=null;reflow();controls()}
 function place(n,p){Object.assign(n.style,{left:p.x+'%',width:p.w+'%',top:p.y+'px',zIndex:p.z})}
 function reflow(){
 if(!stage.clientWidth)return
 let bottom=0
 for(const r of rows){let p=draft[r.id],n=nodes.get(r.id);if(p&&n){place(n,p);bottom=Math.max(bottom,p.y+n.offsetHeight)}}
 let y=bottom?bottom+40:28
 for(const r of rows){
 let n=nodes.get(r.id);if(!n||draft[r.id])continue
 const w=Math.min(92,Math.max(10,Math.round((r.kind==='audio'?520:760)*100/stage.clientWidth)))
 n.natural={x:Math.floor((100-w)/2),w,y:Math.min(100000,y),z:1}
 place(n,n.natural);y+=n.offsetHeight+40
 }
 stage.style.height=Math.max(510,y+120+extra)+'px'
 }
 function controls(){
 for(const [id,n] of nodes){n.classList.toggle('active',id===selected);layersById.get(id).classList.toggle('active',id===selected)}
 $('#props').hidden=!row();$('#selectHelp').hidden=!!row()
 if(row()){
 const p=pos(row())||{x:0,y:0,w:50}
 for(const key of ['x','y','w'])$('#'+key).value=p[key]
 $('#pct').textContent=p.w+'%';$('#edit').hidden=row().kind!=='text';$('#auto').disabled=!draft[selected]
 }
 status()
 }
 function select(id,focus=false){selected=id;controls();if(focus)nodes.get(id).scrollIntoView({block:'center',inline:'center',behavior:'smooth'})}
 function adjust(delta){
 if(!row())return
 for(const r of rows)if(!draft[r.id]&&nodes.get(r.id)?.natural)draft[r.id]={...nodes.get(r.id).natural};let p={...pos(row()),...delta}
 p.w=clamp(p.w,10,100);p.x=clamp(p.x,0,100-p.w);p.y=clamp(p.y,0,100000)
 draft[selected]=p;reflow();controls()
 }
 for(const key of ['x','y','w'])$('#'+key).onchange=e=>{checkpoint();adjust({[key]:Number(e.target.value)})}
 $('#center').onclick=()=>{checkpoint();adjust({x:(100-pos(row()).w)/2})}
 $('#front').onclick=()=>{checkpoint();adjust({z:Math.min(1000000,1+Math.max(1,...Object.values(draft).map(p=>p?.z||0)))})}
 $('#auto').onclick=()=>{checkpoint();draft[selected]=null;reflow();controls()}
 $('#more').onclick=()=>{extra+=400;reflow();scroll.scrollTop=scroll.scrollHeight}
 function bind(n,r){
 n.tabIndex=0;n.setAttribute('aria-label','Move '+title(r));n.onfocus=()=>select(r.id)
 n.onkeydown=e=>{
 const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
 if(!d)return;e.preventDefault();select(r.id);checkpoint();const p=pos(r);adjust({x:p.x+d[0]*(e.shiftKey?5:1),y:p.y+d[1]*(e.shiftKey?20:2)})
 }
 n.onpointerdown=e=>{
 if(busy||drag||e.button!==0)return
 e.preventDefault();select(r.id);n.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,p:{...pos(r)},x:e.clientX+scroll.scrollLeft,y:e.clientY+scroll.scrollTop,resize:e.target.classList.contains('handle')}
 }
 n.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 let dx=e.clientX+scroll.scrollLeft-drag.x,dy=e.clientY+scroll.scrollTop-drag.y
 if(!drag.moved){if(Math.abs(dx)+Math.abs(dy)<3)return;checkpoint();drag.moved=true}
 const p=drag.p,percent=dx*100/stage.clientWidth
 adjust(drag.resize?{w:Math.min(100-p.x,p.w+percent)}:{x:p.x+percent,y:p.y+dy})
 const box=scroll.getBoundingClientRect()
 if(e.clientY>box.bottom-22)scroll.scrollTop+=14
 if(e.clientY<box.top+22)scroll.scrollTop-=14
 if(e.clientX>box.right-22)scroll.scrollLeft+=12
 if(e.clientX<box.left+22)scroll.scrollLeft-=12
 }
 n.onlostpointercapture=n.onpointercancel=n.onpointerup=()=>drag=null
 }
 function content(n,r,canvas){
 if(r.kind==='image'){const img=el(n,'img');img.alt=r.name;img.draggable=false;if(canvas)img.onload=()=>{reflow();if(!drag)controls()};img.src=mediaURL(r)}
 if(r.kind==='audio'){let a=el(n,'audio');a.controls=true;a.tabIndex=canvas?-1:0;a.preload=canvas?'none':'metadata';a.src=mediaURL(r)}
 if(r.kind==='text')el(n,canvas?'div':'p',r.body).dir='auto'
 if(r.kind==='file')el(n,'div',r.name,'clip')
 }
 function build(){
 stage.replaceChildren();layers.replaceChildren();nodes.clear();layersById.clear()
 $('#empty').hidden=!!rows.length
 if(!rows.length)el(layers,'p','Your uploads will appear here.')
 for(const r of rows){
 let b=btn(layers,'',()=>select(r.id,true));decorate(b,r.kind);el(b,'span',title(r));layersById.set(r.id,b)
 let n=el(stage,'article');nodes.set(r.id,n);content(n,r,true);el(n,'span',title(r),'tag');el(n,'span','','handle');bind(n,r)
 }
 reflow();controls();if(page==='library')library()
 }
 async function load(){
 const data=await listPosts()
 for(const r of data)if(!Object.hasOwn(draft,r.id))base[r.id]=draft[r.id]=r.placement||null
 rows=data;undo=[];redo=[];build()
 if(rows.length&&!Object.hasOwn(rows[0],'placement'))warn('Run Update.sql in Supabase to activate layout saving and visitor reports.')
 }
 function warn(t){$('#warning').hidden=false;$('#warning').textContent=t}
 async function locked(fn){
 if(busy)return;busy=true;$('#panel').inert=true;status()
 try{await fn()}catch(e){toast(e.message)}
 finally{busy=false;$('#panel').inert=false;status()}
 }
 $('#save').onclick=()=>locked(async()=>{
 const updates=changes();if(!updates.length)return
 await rpc('arrange',{changes:updates})
 base=structuredClone(draft);toast('Layout saved to homepage')
 })
 window.onbeforeunload=e=>{if(changes().length||busy){e.preventDefault();e.returnValue=''}}
 $('#out').onclick=async()=>{if(changes().length&&!confirm('Discard unsaved layout changes?'))return;draft=structuredClone(base);await post('/logout')}
 function compose(r,body=''){editing=r;$('#writer h2').textContent=r?'Edit text':'Write text';$('#send').textContent=r?'Save changes':'Publish';$('textarea').value=r?.body||body;writer.showModal();$('textarea').focus()}
 $('#note').onclick=()=>compose();$('#edit').onclick=()=>compose(row());$('#cancel').onclick=()=>writer.close()
 $('#writer').onsubmit=e=>{e.preventDefault();locked(async()=>{
 $('#send').disabled=true
 try{const r=await post('/note'+(editing?'?id='+editing.id:''),$('textarea').value);writer.close();selected=r.id;await load();if(page==='layout')select(selected,true);toast('Text published')}
 catch(e){alert(e.message)}finally{$('#send').disabled=false}
 })}
 function remove(r){if(!r||!confirm('Permanently delete “'+title(r)+'” from your homepage?'))return
 locked(async()=>{await post('/delete?id='+r.id);if(selected===r.id)selected=null;await load();toast('Post removed')})}
 $('#remove').onclick=()=>remove(row())
 async function upload(files,point){
 if(!files.length)return
 await locked(async()=>{
 let failures=[],last
 for(const [i,f] of files.entries()){
 toast('Uploading '+(i+1)+' of '+files.length)
 try{
 if(f.size>52428800)throw Error('50 MB maximum')
 const r=/\.txt$/i.test(f.name)||f.type==='text/plain'?await post('/note',await f.text()):await post('/upload',f)
 last=r?.id
 }catch(e){failures.push(f.name+' — '+e.message)}
 }
 selected=last;await load()
 if(last&&point&&page==='layout'){checkpoint();adjust({x:point.x,y:point.y,w:row().kind==='audio'?42:34})}
 if(last&&page==='layout')select(last,!point)
 if(failures.length)alert(failures.join('\n'));else toast(point?'Published. Save layout to keep the position.':'Published to homepage')
 })
 }
 $('#empty').onclick=$('#upload').onclick=()=>$('#files').click()
 $('#files').onchange=e=>{upload([...e.target.files]);e.target.value=''}
 window.ondragover=e=>{e.preventDefault();document.body.classList.add('over')}
 window.ondragleave=()=>document.body.classList.remove('over')
 window.ondrop=e=>{e.preventDefault();document.body.classList.remove('over');if(writer.open||page==='visitors')return
 const d=e.dataTransfer,b=stage.getBoundingClientRect()
 if(d.files.length)upload([...d.files],stage.contains(e.target)&&d.files.length===1?{x:100*(e.clientX-b.left)/b.width,y:e.clientY-b.top}:null)
 else if(d.getData('text/plain'))compose(null,d.getData('text/plain'))
 }
 window.onpaste=e=>{if(page==='visitors'||writer.open||e.target.matches('input,textarea'))return
 const d=e.clipboardData;if(d.files.length)upload([...d.files]);else if(d.getData('text/plain'))compose(null,d.getData('text/plain'))}

 function library(){
 const cards=$('#cards');cards.replaceChildren()
 for(const r of rows){
 if($('#kind').value&&$('#kind').value!==r.kind)continue
 if(!(r.name+' '+r.body).toLowerCase().includes($('#q').value.toLowerCase()))continue
 const card=el(cards,'article','','box')
 content(card,r,false)
 el(card,'div',r.kind==='text'?(r.created_at?new Date(r.created_at).toLocaleDateString():'Text'):r.name,'clip')
 const tools=el(card,'div','','buttons')
 btn(tools,'Position',()=>{show('layout');select(r.id,true)})
 if(r.kind==='text')btn(tools,'Edit',()=>compose(r))
 else{const a=el(tools,'a','Download');a.href=mediaURL(r)+'?download='+encodeURIComponent(r.name)}
 btn(tools,'Delete',()=>remove(r),'danger')
 }
 if(!cards.children.length)el(cards,'p',rows.length?'No matching items.':'Upload files or write your first post.')
 }
 $('#q').oninput=$('#kind').onchange=library
 let reportSeq=0
 async function report(){
 const seq=++reportSeq,stats=$('#stats'),bars=$('#bars'),list=$('tbody')
 try{
 const data=await rpc('report',{days_back:Number($('#range').value)})
 if(seq!==reportSeq)return
 stats.replaceChildren();bars.replaceChildren();list.replaceChildren()
 for(const [key,label] of Object.entries({views:'Page views',sessions:'Sessions',plays:'Audio starts',opens:'Photo opens'})){
 const box=el(stats,'div','','box');el(box,'p',label);el(box,'strong',Number(data[key]).toLocaleString())
 }
 const peak=Math.max(1,...data.daily.map(d=>d.hits))
 data.daily.forEach((d,i)=>{
 const bar=el(bars,'div');bar.style.height=Math.max(1,90*d.hits/peak)+'%';bar.title=d.dt+' · '+d.hits+' views'
 if(data.daily.length<10||i%6===0||i===29){el(bar,'span',String(d.hits));el(bar,'small',d.dt.slice(5))}
 })
 for(const r of data.recent){
 const tr=el(list,'tr')
 for(const v of ['#'+r.label,new Date(r.last_seen).toLocaleString('en-GB',{timeZone:'Asia/Baghdad',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}),r.device,r.source,r.views,r.plays,r.opens])el(tr,'td',String(v))
 }
 if(!list.children.length)el(el(list,'tr'),'td','No sessions recorded yet.').colSpan=7
 }catch(e){stats.replaceChildren();bars.replaceChildren();list.replaceChildren();el(stats,'p','Report unavailable. Check Update.sql and your connection. '+e.message)}
 }
 $('#range').onchange=report
 function show(name){
 page=name
 document.querySelectorAll('[data-page]').forEach(b=>{b.classList.toggle('active',b.dataset.page===page);$('#'+b.dataset.page).hidden=b.dataset.page!==page})
 $('#title').textContent={layout:'Page layout',library:'Library',visitors:'Visitors'}[page]
 $('#subtitle').textContent={layout:'Drag items to move them. Save to update the homepage.',library:'Uploads and new text go live immediately. Select Position to move an item.',visitors:'Anonymous homepage activity. Counts may include repeat visits.'}[page]
 $('#publish').hidden=page==='visitors';$('#range').hidden=page!=='visitors'
 if(page==='library')library();else $('#cards').replaceChildren()
 if(page==='visitors')report()
 if(page==='layout'){reflow();controls()}
 }
 document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>show(b.dataset.page))
 window.onresize=()=>{if(page==='layout'){reflow();controls()}}
 window.onpageshow=e=>{if(e.persisted)location.reload()}
 setInterval(()=>{if(!document.hidden&&page==='visitors')report()},60000)
 load().catch(e=>warn('Unable to load posts. '+e.message))
}
init()


