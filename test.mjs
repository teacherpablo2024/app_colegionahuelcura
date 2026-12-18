import {test} from 'node:test'
import assert from 'node:assert/strict'
import {app,cloudOrigin} from './server.mjs'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
test('Codespaces · origen, sesión segura y rutas privadas',async t=>{
 const origin=cloudOrigin({CODESPACES:'true',CODESPACE_NAME:'test'},3210)
 assert.equal(origin,'https://test-3210.app.github.dev')
 const {server,setup}=app(':memory:',origin,{forwardedPort:3210})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>new Promise(done=>server.close(done)))
 const url='http://127.0.0.1:'+server.address().port
 assert.equal((await fetch(url+'/?test')).status,200)
 assert.equal((await fetch(url+'/data/instalacion.txt')).status,404)
 const send=source=>fetch(url+'/api/setup',{method:'POST',headers:{origin:source,'content-type':'application/json'},body:JSON.stringify({key:setup,password:randomUUID()})})
 assert.equal((await send('https://example.org')).status,403)
 const tunnel=(site,panel=origin)=>fetch(url+'/api/status',{method:'POST',headers:{origin:url,'sec-fetch-site':site,'x-panel-origin':panel,'content-type':'application/json'},body:'{}'})
 assert.equal((await tunnel('same-origin')).status,200)
 assert.equal((await tunnel('cross-site')).status,403)
 assert.equal((await tunnel('same-origin','https://example.org')).status,403)
 assert.equal((await fetch(url+'/api/status',{method:'OPTIONS',headers:{origin:'https://example.org','access-control-request-headers':'x-panel-origin'}})).status,403)
 const r=await send(origin)
 assert.equal(r.status,200)
 assert.match(r.headers.get('set-cookie'),/HttpOnly; SameSite=Strict;.*Secure/)
})
test('profepablo_stem · integración',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'profepablo_stem-'))
 let server,origin,setup,cookie=''
 const password=randomUUID()
 async function start(){
   const a=app(join(dir,'test.sqlite'))
   server=a.server;setup=a.setup
   server.listen(0,'127.0.0.1')
   await once(server,'listening')
   origin='http://127.0.0.1:'+server.address().port
 }
 async function call(action,b={},status=200){
   const r=await fetch(origin+'/api/'+action,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(b)})
   const data=await r.json()
   assert.equal(r.status,status,JSON.stringify(data))
   cookie=r.headers.get('set-cookie')?.split(';')[0]??cookie
   return data
 }
 await start()
 t.after(async()=>{await new Promise(done=>server.close(done));rmSync(dir,{recursive:true,force:true})})
 await t.test('Acceso y alta',async()=>{
   await call('state',{},401)
   await call('setup',{password,key:setup})
   for(const name of ['Uno','Dos'])await call('student',{name,course:'7° A'})
 })
 const card='abcd1234'
 await t.test('NFC único, lecturas sin movimientos',async()=>{
   await call('link',{id:1,card});await call('link',{id:2,card},409)
   for(let i=0;i<2;i++)assert.equal((await call('find',{card})).id,1)
   assert.equal((await call('state')).history.length,0)
 })
 const move=(kind,item,name,cost)=>({kind,student:1,item,name,cost,request:randomUUID()})
 const reward=()=>move('reward',4,'Elegir la música de la clase',20)
 await t.test('Saldo, canje y duplicados',async()=>{
   await call('move',reward(),409)
   const award=move('award',2,'Trabajo en equipo',10)
   await call('move',award);await call('move',award,409)
   await call('move',{...award,request:randomUUID()})
   const r=reward()
   await call('move',r);await call('move',r,409)
   await call('move',reward(),409)
   await call('move',{kind:'fix',student:1,amount:2,reason:'Ajuste',request:randomUUID()})
   await call('item',{id:2,name:'Nuevo',cost:50,kind:'award'})
   await call('move',{...award,request:randomUUID()},409)
 })
 await t.test('Consulta aislada y permisos',async()=>{
   const {code}=await call('access',{id:1})
   await call('consult',{password:code})
   assert.equal((await call('state',{student:2})).students.length,1)
   for(const action of ['student','item','access','move','link','find','active'])await call(action,{teacher:true},403)
 })
 await t.test('Reinicio, historial y desactivación',async()=>{
   await new Promise(done=>server.close(done));await start()
   await call('login',{password})
   const state=await call('state')
   assert.equal(state.students.find(s=>s.id===1).balance,2)
   assert.equal(state.history[3].reason,'Trabajo en equipo')
   assert.equal((await call('find',{card})).id,1)
   await call('active',{id:1,table:'students',active:0})
   await call('find',{card},404)
 })
})
