'use strict'
const $=s=>document.querySelector(s)
const form=$('#signin'),bucket='white-space-media',store='/storage/v1/object/',posts='/rest/v1/ws_posts'
let session=null,refreshing=null
function mediaURL(row){return PROJECT_URL+store+'public/'+bucket+'/'+row.object_key}
async function request(path,method='GET',body,token,extra={}){
 const headers={apikey:PUBLISHABLE_KEY,...extra}
 if(token)headers.Authorization='Bearer '+token
 if(body!==undefined&&!(body instanceof Blob)){headers['Content-Type']='application/json';body=JSON.stringify(body)}
 const res=await fetch(PROJECT_URL+path,{method,headers,body,cache:'no-store',credentials:'omit'})
 const raw=await res.text()
 let data
 try{data=JSON.parse(raw)}catch{data=raw}
 if(!res.ok)throw Error(data?.message||data?.error_description||'Request failed ('+res.status+').')
 return data
}
function remember(s){
 session=s
 if(s)sessionStorage.setItem('ws-auth',JSON.stringify(s))
 else sessionStorage.removeItem('ws-auth')
}
async function access(){
 if(!session)throw Error('Please sign in again.')
 if(session.expires_at>Date.now()/1000+60)return session.access_token
 if(!refreshing)refreshing=request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token})
 .then(s=>{remember(s);return s.access_token})
 .catch(e=>{remember(null);location.reload();throw e})
 .finally(()=>refreshing=null)
 return refreshing
}
async function listPosts(){
 const rows=[]
 for(;;){
 const part=await request(posts+'?select=*&order=created_at.desc,id.desc&limit=100&offset='+rows.length)
 if(!Array.isArray(part))throw Error('Unexpected feed response.')
 rows.push(...part)
 if(part.length<100)return rows
 }
}
async function removeFile(key,token){
 await request(store+bucket,'DELETE',{prefixes:[key]},token)
}
async function post(url,body){
 const token=await access()
 const id=new URL(url,location.href).searchParams.get('id')
 const path=posts+'?id=eq.'+encodeURIComponent(id)
 const returning={Prefer:'return=representation'}
 if(url==='/logout'){
 try{await request('/auth/v1/logout?scope=local','POST',undefined,token)}
 finally{remember(null);location.replace('/admindashbord/')}
 return
 }
 if(url.startsWith('/note')){
 if(!body.trim()||new Blob([body]).size>1048576)throw Error('Enter a nonempty note up to 1 MB.')
 const saved=id?await request(path,'PATCH',{body},token,returning):await request(posts,'POST',{kind:'text',name:'Note.txt',body},token,returning)
 if(!saved.length)throw Error('Note not saved. Refresh and try again.')
 }else if(url.startsWith('/upload')){
 if(!body.size)throw Error('This file is empty.')
 const ext=body.name.toLowerCase().match(/[.]([a-z0-9]{1,12})$/)?.[1]||'bin'
 const images={png:'png',jpg:'jpeg',jpeg:'jpeg',avif:'avif',webp:'webp',gif:'gif'}
 const sounds={mp3:'mpeg',wav:'wav',ogg:'ogg',opus:'ogg',m4a:'mp4',aac:'aac',flac:'flac',webm:'webm'}
 const kind=Object.hasOwn(images,ext)?'image':Object.hasOwn(sounds,ext)?'audio':'file'
 const mime=kind==='image'?'image/'+images[ext]:kind==='audio'?'audio/'+sounds[ext]:'application/octet-stream'
 const key=crypto.randomUUID()+'.'+(kind==='file'?'bin':ext)
 await request(store+bucket+'/'+key,'POST',body,token,{'Content-Type':mime,'Cache-Control':'max-age=60'})
 try{await request(posts,'POST',{name:body.name,kind,object_key:key},token,returning)}
 catch(err){
 const check=await request(posts+'?select=id&object_key=eq.'+key)
 if(!check.length){await removeFile(key,token);throw err}
 }
 }else if(url.startsWith('/delete')){
 const deleted=await request(path,'DELETE',undefined,token,returning)
 if(deleted[0]?.object_key)try{await removeFile(deleted[0].object_key,token)}catch{alert('Post removed. Delete this remaining file in Supabase Storage: '+deleted[0].object_key)}
 }
}
async function verify(){
 const ok=await request('/rest/v1/rpc/ws_is_admin','POST',{},await access())
 if(ok!==true)throw Error('This account is not the site owner.')
 form.hidden=true;$('#panel').hidden=false
 start()
}
async function init(){
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(PROJECT_URL)||!PUBLISHABLE_KEY.startsWith('sb_publishable_')||PUBLISHABLE_KEY.includes('REPLACE_ME')){
 if(form)$('#error').textContent='Add your Supabase project URL and publishable key to config.js first.'
 return
 }
 if(!form)return start()
 const button=$('#signin button')
 form.onsubmit=async e=>{
 e.preventDefault();button.disabled=true;$('#error').textContent=''
 try{
 const email=$('#signin input[type=email]').value.trim(),password=$('#signin input[type=password]').value
 remember(await request('/auth/v1/token?grant_type=password','POST',{email,password}))
 form.reset();await verify()
 }catch(err){remember(null);$('#error').textContent=err.message}
 finally{button.disabled=false}
 }
 try{session=JSON.parse(sessionStorage.getItem('ws-auth'));if(session)await verify()}
 catch{remember(null)}
 button.disabled=false
}
init()
function start(){
const main=$('main'),editor=$('#editor'),area=$('textarea'),picker=$('#files'),admin=!!editor
let editing,old='',seq=0
async function publish(url,body){
 try{await post(url,body);await render();return true}catch(e){alert(e.message);return false}
}
function edit(row){editing=row;area.value=row?.body||'';editor.showModal();area.focus()}
if(admin){
 $('#out').onclick=async()=>{await post('/logout');location.replace('/admindashbord')}
 $('#note').onclick=()=>edit()
 $('#cancel').onclick=()=>editor.close()
 $('#save').onclick=async()=>{if(area.value.trim()){
 $('#save').disabled=true
 if(await publish('/note'+(editing?'?id='+editing.id:''),area.value))editor.close()
 $('#save').disabled=false}}
 $('#add').onclick=$('#hint').onclick=()=>picker.click()
 async function upload(list){
 for(let f of list){
 if(f.size>52428800){alert('Maximum 50 MB per file.');continue}
 if(/\.txt$/i.test(f.name)||f.type==='text/plain')await publish('/note',await f.text())
 else await publish('/upload?name='+encodeURIComponent(f.name),f)
 }}
 picker.onchange=()=>{upload([...picker.files]);picker.value=''}
 function receive(d){if(editor.open||$('#view').open)return;if(d.files.length)upload([...d.files]);else{let body=d.getData('text/plain');if(body.trim())publish('/note',body)}}
 window.ondragover=e=>{e.preventDefault();document.body.classList.add('over')}
 window.ondragleave=()=>document.body.classList.remove('over')
 window.ondrop=e=>{e.preventDefault();document.body.classList.remove('over');receive(e.dataTransfer)}
 window.onpaste=e=>{if(!editor.open){e.preventDefault();receive(e.clipboardData)}}
}
$('#view').onclick=()=>$('#view').close()
function el(p,t,text=''){let n=document.createElement(t);n.textContent=text;p.append(n);return n}
async function render(){
 const ticket=++seq,rows=await listPosts(),raw=JSON.stringify(rows)
 if(ticket!==seq||raw===old)return
 old=raw
 if(admin)$('#hint').hidden=!!rows.length
 const ids=new Set(rows.map(r=>r.id))
 for(const node of [...main.children])if(!ids.has(node.id))node.remove()
 rows.forEach((row,i)=>{
 let card=document.getElementById(row.id)
 if(card){if(row.kind==='text')card.querySelector('p').textContent=row.body;return}
 card=document.createElement('article');card.id=row.id;main.insertBefore(card,main.children[i]||null)
 const u=mediaURL(row)
 if(row.kind==='text')el(card,'p',row.body).dir='auto'
 else if(row.kind==='image'){let img=el(card,'img');img.alt=row.name;img.loading='lazy';img.src=u;img.onclick=()=>{$('#view img').src=u;$('#view').showModal()}}
 else if(row.kind==='audio'){let audio=el(card,'audio');audio.controls=true;audio.preload='metadata';audio.src=u}
 if(!admin&&row.kind!=='file')return
 let foot=el(card,'footer')
 if(row.kind!=='text'){let a=el(foot,'a',row.name);a.download=row.name;a.href=u+'?download='+encodeURIComponent(row.name);a.title='Download '+row.name}
 if(!admin)return
 if(row.kind==='text')el(foot,'button','Edit').onclick=()=>edit(row)
 let del=el(foot,'button','×');del.title='Delete';del.setAttribute('aria-label','Delete '+row.name);del.onclick=()=>{if(confirm('Delete this post from the homepage?'))publish('/delete?id='+row.id)}
 })
}
const refresh=()=>render().catch(e=>{console.warn(e.message);if(admin)$("#hint").textContent=e.message})
refresh();setInterval(()=>{if(!document.hidden)refresh()},12000)
window.onpageshow=e=>{if(e.persisted&&admin)location.reload();else refresh()}
window.onfocus=refresh;document.onvisibilitychange=()=>{if(!document.hidden)refresh()}
}
