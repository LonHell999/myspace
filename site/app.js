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
 finally{remember(null);location.reload()}
 return
 }
 if(url.startsWith('/note')){
 if(!body.trim()||new Blob([body]).size>1048576)throw Error('Enter a nonempty note up to 1 MB.')
 const saved=id?await request(path,'PATCH',{body},token,returning):await request(posts,'POST',{kind:'text',name:'Note.txt',body},token,returning)
 if(!saved.length)throw Error('Note not saved. Refresh and try again.')
 return saved[0]
 }else if(url.startsWith('/upload')){
 if(!body.size)throw Error('This file is empty.')
 const ext=body.name.toLowerCase().match(/[.]([a-z0-9]{1,12})$/)?.[1]||'bin'
 const images={png:'png',jpg:'jpeg',jpeg:'jpeg',avif:'avif',webp:'webp',gif:'gif'}
 const sounds={mp3:'mpeg',wav:'wav',ogg:'ogg',opus:'ogg',m4a:'mp4',aac:'aac',flac:'flac',webm:'webm'}
 const kind=Object.hasOwn(images,ext)?'image':Object.hasOwn(sounds,ext)?'audio':'file'
 const mime=kind==='image'?'image/'+images[ext]:kind==='audio'?'audio/'+sounds[ext]:'application/octet-stream'
 const key=crypto.randomUUID()+'.'+(kind==='file'?'bin':ext)
 await request(store+bucket+'/'+key,'POST',body,token,{'Content-Type':mime,'Cache-Control':'max-age=60'})
 try{return (await request(posts,'POST',{name:body.name,kind,object_key:key},token,returning))[0]}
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
