import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash,scryptSync,timingSafeEqual} from 'node:crypto'
import {createServer} from 'node:http'
import {readFileSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {resolve,extname} from 'node:path'
import {fileURLToPath} from 'node:url'

const token=()=>randomBytes(24).toString('hex')
const hash=s=>createHash('sha256').update(s).digest('hex')
function check(ok,message='Datos inválidos',status=400){
 if(!ok) throw Object.assign(Error(message),{status})
}
function clean(s,max=80){
 check(typeof s==='string' && s.trim() && s.length<=max)
 return s.trim()
}
function integer(n){check(Number.isSafeInteger(n)&&n>0);return n}
function card(s){check(typeof s==='string'&&/^(?:[a-f0-9]{2}){3,32}$/.test(s));return hash(s)}
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}
export function cloudOrigin(env,port){
 if(env.CODESPACES!=='true')return null
 const name=env.CODESPACE_NAME
 const domain=env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN||'app.github.dev'
 check(name&&/^[a-z0-9-]+$/.test(name)&&domain==='app.github.dev','Entorno de Codespaces inválido')
 return 'https://'+name+'-'+port+'.'+domain
}
export function app(file,origin,{forwardedPort,setupPath}={}){
 const db=new DatabaseSync(file)
 const get=(q,...p)=>db.prepare(q).get(...p)
 const all=(q,...p)=>db.prepare(q).all(...p)
 const run=(q,...p)=>db.prepare(q).run(...p)
 check(get('PRAGMA user_version').user_version<=1,'Versión de datos incompatible')
 db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'))
 const configured=()=>!!get('SELECT id FROM teacher')
 const setup=configured()?null:token()
 const sessions=new Map()
 let failures=[]
 const students='SELECT id,name,course,active,card IS NOT NULL linked,access IS NOT NULL enabled,COALESCE((SELECT SUM(amount) FROM movements WHERE student=students.id),0) balance FROM students'
 function operate(b){
   const student=integer(b.student)
   check(typeof b.request==='string'&&/^[a-f0-9-]{36}$/.test(b.request))
   db.exec('BEGIN IMMEDIATE')
   try{
     check(!get('SELECT id FROM movements WHERE request=?',b.request),'Operación ya registrada. Actualiza el perfil.',409)
     const row=get(students+' WHERE active=1 AND id=?',student)
     check(row,'Estudiante inactivo')
     let amount,reason,item=null
     if(b.kind==='fix'){
       reason=clean(b.reason,160)
       amount=b.amount
       check(Number.isInteger(amount)&&amount!==0&&Math.abs(amount)<=100000)
     }else{
       item=integer(b.item)
       const it=get('SELECT * FROM items WHERE active=1 AND id=?',item)
       check(it&&it.kind===b.kind&&it.name===b.name&&it.cost===b.cost,'El catálogo cambió. Actualiza y confirma de nuevo.',409)
       amount=it.kind==='reward'?-it.cost:it.cost
       reason=it.name
     }
     check(row.balance+amount>=0,'Saldo insuficiente',409)
     run('INSERT INTO movements(request,student,item,kind,reason,amount) VALUES(?,?,?,?,?,?)',b.request,student,item,b.kind,reason,amount)
     db.exec('COMMIT')
     return {balance:row.balance+amount}
   }catch(e){db.exec('ROLLBACK');throw e}
 }
 function api(action,b,req,res){
   const sid=req.headers.cookie?.match(/(?:^|; )ep=([a-f0-9]{48})(?:;|$)/)?.[1]
   const now=Date.now()
   for(const [k,v] of sessions) if(v.until<=now)sessions.delete(k)
   const session=sessions.get(sid)
   const cookie=(id,age)=>res.setHeader('Set-Cookie','ep='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age+(origin.startsWith('https:')?'; Secure':''))
   if(action==='status')return {configured:configured(),signed:!!session}
   if(action==='logout'){sessions.delete(sid);cookie('',0);return {}}
   if(['setup','login','consult'].includes(action)){
     failures=failures.filter(t=>t>now-60000)
     check(failures.length<10,'Espera un minuto y vuelve a intentar',429)
     failures.push(now)
     let student=null
     const pass=clean(b.password,128)
     if(action==='setup'){
       check(!configured()&&setup&&setup===b.key,'Código de instalación inválido',403)
       check(pass.length>=12,'Usa al menos 12 caracteres')
       const salt=token()
       run('INSERT INTO teacher VALUES(1,?,?)',salt,scryptSync(pass,salt,64).toString('hex'))
       if(setupPath)rmSync(setupPath,{force:true})
     }else if(action==='login'){
       const t=get('SELECT * FROM teacher')
       check(t&&timingSafeEqual(scryptSync(pass,t.salt,64),Buffer.from(t.hash,'hex')),'Acceso incorrecto',401)
     }else{
       student=get('SELECT id FROM students WHERE active=1 AND access=?',hash(pass))?.id
       check(student,'Acceso incorrecto',401)
     }
     failures.pop()
     sessions.delete(sid)
     const id=token(),age=student?600:7200
     sessions.set(id,{student,until:now+age*1000})
     cookie(id,age)
     return {}
   }
   check(session,'Inicia sesión de nuevo',401)
   const own=session.student
   if(action==='state')return {
     teacher:!own,
     students:own?all(students+' WHERE active=1 AND id=?',own):all(students+' ORDER BY name COLLATE NOCASE'),
     items:own?all("SELECT * FROM items WHERE kind='reward' AND active=1"):all('SELECT * FROM items ORDER BY id'),
     history:own?all('SELECT * FROM movements WHERE student=? ORDER BY id DESC',own):all('SELECT * FROM movements ORDER BY id DESC')
   }
   check(!own,'Solo el docente puede realizar esta acción',403)
   if(action==='move')return operate(b)
   if(action==='find'){
     const s=get('SELECT id FROM students WHERE active=1 AND card=?',card(b.card))
     check(s,'Tarjeta sin vínculo activo. Busca al estudiante por nombre.',404)
     return s
   }
   if(action==='student'){
     const p=[clean(b.name),clean(b.course,40)]
     if(b.id===undefined)return {id:run('INSERT INTO students(name,course) VALUES(?,?)',...p).lastInsertRowid}
     check(run('UPDATE students SET name=?,course=? WHERE id=?',...p,integer(b.id)).changes)
     return {id:b.id}
   }
   if(action==='item'){
     const p=[clean(b.name),integer(b.cost)]
     check(b.cost<=100000&&['award','reward'].includes(b.kind))
     if(b.id===undefined)run('INSERT INTO items(name,cost,kind) VALUES(?,?,?)',...p,b.kind)
     else check(run('UPDATE items SET name=?,cost=? WHERE id=? AND kind=?',...p,integer(b.id),b.kind).changes)
     return {}
   }
   const id=integer(b.id)
   if(action==='active'){
     check([0,1].includes(b.active)&&['students','items'].includes(b.table))
     check(run('UPDATE '+b.table+' SET active=? WHERE id=?',b.active,id).changes)
   }else if(action==='link'){
     if(b.card===null) check(run('UPDATE students SET card=NULL WHERE id=?',id).changes)
     else {
       const value=card(b.card)
       check(!get('SELECT id FROM students WHERE card=?',value),'Tarjeta ya vinculada',409)
       check(run('UPDATE students SET card=? WHERE id=? AND active=1 AND card IS NULL',value,id).changes,'Quita el vínculo anterior primero',409)
     }
   }else if(action==='access'){
     const code=b.revoke?null:randomBytes(12).toString('base64url')
     check(run('UPDATE students SET access=? WHERE id=? AND active=1',code?hash(code):null,id).changes)
     for(const [k,v] of sessions)if(v.student===id)sessions.delete(k)
     return {code}
   }else check(false)
   if(action==='active'&&b.table==='students'&&!b.active){
     run('UPDATE students SET access=NULL WHERE id=?',id)
     for(const [k,v] of sessions)if(v.student===id)sessions.delete(k)
   }
   return {}
 }
 const server=createServer(async(req,res)=>{
   origin??='http://127.0.0.1:'+server.address().port
   res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('Cache-Control','no-store')
   res.setHeader('Content-Type','application/json; charset=utf-8')
   try{
     const localProxy=forwardedPort&&['localhost','127.0.0.1','[::1]'].some(h=>req.headers.host===h+':'+server.address().port||req.headers.host===h)
     check(req.headers.host===new URL(origin).host||localProxy,'Host inválido',403)
     const resource=req.url.split('?')[0]
     const path=resource==='/'?'/index.html':resource
     if(req.method==='GET'){
       check(/^\/[a-z]+\.(html|css|js|svg|webmanifest)$/.test(path),'No encontrado',404)
       let data
       try{data=readFileSync(new URL('public'+path,import.meta.url))}catch{check(false,'No encontrado',404)}
       res.setHeader('Content-Type',types[extname(path)]+'; charset=utf-8')
       return res.end(data)
     }
     // A browser needs a CORS preflight for this custom header. This server never grants one.
     // The tunnel can rewrite Origin, so verify the page origin separately.
     const fromTunnel=forwardedPort&&req.headers['x-panel-origin']===origin&&
       (!req.headers['sec-fetch-site']||req.headers['sec-fetch-site']==='same-origin')
     check(req.method==='POST'&&(req.headers.origin===origin||fromTunnel)&&req.headers['content-type']==='application/json'&&path.startsWith('/api/'),'Solicitud inválida',403)
     let raw=''
     req.setEncoding('utf8')
     for await(const chunk of req){raw+=chunk;check(raw.length<4096)}
     let body
     try{body=JSON.parse(raw)}catch{check(false)}
     check(body&&typeof body==='object')
     res.end(JSON.stringify(api(path.slice(5),body,req,res)))
   }catch(e){
     res.statusCode=e.status||500
     res.end(JSON.stringify({error:e.status?e.message:'Error interno del servidor'}))
   }
 })
 server.on('close',()=>db.close())
 return {server,setup}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 mkdirSync('data',{recursive:true})
 const port=Number(process.env.PORT||3210)
 const cloud=cloudOrigin(process.env,port)
 const origin=cloud||process.env.ORIGIN||'http://localhost:'+port
 check(origin==='http://localhost:'+port||(origin.startsWith('https://')&&new URL(origin).origin===origin),'Origen inválido')
 const setupPath=cloud?'data/instalacion.txt':undefined
 const {server,setup}=app('data/edu.sqlite',origin,{forwardedPort:cloud?port:undefined,setupPath})
 server.listen(port,'127.0.0.1',()=>{
   console.log(origin)
   if(setupPath&&setup)writeFileSync(setupPath,setup+'\n',{mode:0o600})
   else if(setup)console.log('Código de instalación de un solo uso:',setup)
 })
}
