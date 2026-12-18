import {readCard} from './nfc.js'
const $=s=>document.querySelector(s)
const main=$('main'),nav=$('nav'),dialog=$('dialog'),form=$('#form')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
 students:'M16 21v-2a6 6 0 0 0-6-6H8a6 6 0 0 0-6 6v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4q6 3 0 6 M18 14q4 1 4 7',
 award:'M12 2 15 9 22 9 17 14 18 22 12 18 6 22 7 14 2 9 9 9Z',
 reward:'M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C-1 8 7-5 12 8 17-5 25 8 12 8',
 history:'M3 12a9 9 0 1 0 2-6L3 8M3 3v5h5M12 7v5l3 2',
 scan:'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M8 10q2 2 0 4M12 8q3 4 0 8M16 6q4 6 0 12',
 add:'M12 5v14M5 12h14',back:'M20 12H4M11 5l-7 7 7 7'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'
const btn=(a,label,id='',cls='soft',i='')=>'<button type="button" class="'+cls+'" data-a="'+a+'" data-id="'+id+'">'+(i?icon(i):'')+label+'</button>'
const field=(label,key,value='',type='text',extra='')=>'<label>'+label+'<input required type="'+type+'" name="'+key+'" value="'+esc(value)+'" '+extra+'></label>'
const sections={students:'Estudiantes',award:'Categorías',reward:'Premios',history:'Historial'}
const kinds={award:'Asignación',reward:'Canje',fix:'Corrección'}
let state,page='students',selected,archived=false,timer,busy=false,reader
function toast(s){clearTimeout(timer);$('#notice').textContent=s;timer=setTimeout(()=>$('#notice').textContent='',4500)}
async function api(action,body={}){
 const r=await fetch('/api/'+action,{method:'POST',mode:'same-origin',headers:{'Content-Type':'application/json','X-Panel-Origin':location.origin},body:JSON.stringify(body)})
 const data=await r.json()
 if(!r.ok){
   if(r.status===401&&state){dialog.close();login('login')}
   throw Error(data.error)
 }
 return data
}
function fail(e){
 const error=$('#error')
 if(dialog.open&&error)error.textContent=e.message
 else toast(e.message)
}
function login(mode){
 state=null;selected=null;page='students';archived=false
 nav.hidden=true;nav.innerHTML='';$('#role').textContent=''
 const setup=mode==='setup',consult=mode==='consult'
 main.innerHTML='<div class="auth"><div class="hero"><h1>Mi aula</h1><p>Reconoce cada avance de tu curso.</p></div><form class="card"><h1>'+
 (setup?'Configura tu acceso':consult?'Mi progreso':'Acceso docente')+'</h1>'+
 (setup?(location.hostname.endsWith('.app.github.dev')?'<p>En el explorador de tu Codespace abre <b>data/instalacion.txt</b>. Copia el código aquí y elige tu contraseña. Usa datos ficticios para las pruebas.</p>':'<p>Copia el código que aparece en la ventana del servidor y crea tu contraseña.</p>')+field('Código de instalación','key','','text','autocomplete="off"'):'')+
 field(consult?'Código personal':setup?'Nueva contraseña (mínimo 12 caracteres)':'Contraseña','password','','password',setup?'minlength="12" autocomplete="new-password"':'autocomplete="'+(consult?'off':'current-password')+'"')+
 '<div class="actions"><button>'+(setup?'Crear acceso docente':consult?'Consultar saldo':'Ingresar')+'</button></div>'+
 (setup?'':btn(consult?'login':'consult',consult?'Soy docente':'Soy estudiante','','plain'))+'</form><p class="center" style="margin-top:20px"><a href="/prueba.html">Probar tarjeta NFC</a></p></div>'
 $('main form').onsubmit=async e=>{
   e.preventDefault()
   const f=e.currentTarget
   f.querySelector('button').disabled=true
   try{await api(mode,Object.fromEntries(new FormData(f)));await refresh()}catch(err){fail(err)}
   finally{f.querySelector('button').disabled=false}
 }
}
async function refresh(){
 state=await api('state')
 if(!state.teacher)selected=state.students[0].id
 render()
}
function history(id){
 return state.history.filter(h=>!id||h.student===id).map(h=>{
   const date=new Date(h.date.replace(' ','T')+'Z').toLocaleString('es-CL')
   return '<div class="row"><div class="grow"><b>'+esc(h.reason)+'</b>'+
    (id?'':'<span>'+esc(state.students.find(s=>s.id===h.student)?.name)+'</span>')+
    '<small>'+kinds[h.kind]+' · '+esc(h.actor)+'<br>'+date+'</small></div><strong class="'+(h.amount>0?'plus">+':'minus">')+h.amount+' pts</strong></div>'
 }).join('')||'<p class="card">Todavía no hay movimientos.</p>'
}
function roster(){
 const q=$('#search').value.toLowerCase().trim()
 $('#list').innerHTML=state.students.filter(s=>!!s.active!==archived&&(s.name+' '+s.course).toLowerCase().includes(q)).map(s=>
 btn('open','<span class="avatar">'+esc(s.name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())+'</span><b>'+esc(s.name)+'<small>'+esc(s.course)+(s.linked?' · NFC':'')+'</small></b><span class="tag">'+s.balance+' pts</span>',s.id,'row')).join('')||
 '<div class="card center"><h3>'+(q?'Sin coincidencias':archived?'No hay estudiantes inactivos':'Tu lista está vacía')+'</h3><p>'+(q?'Prueba con otro nombre o curso.':archived?'Aquí aparecerán los perfiles desactivados.':'Usa “Agregar” para registrar a tu primer estudiante.')+'</p></div>'
}
function catalog(kind,s){
 return state.items.filter(i=>i.kind===kind&&(!s||i.active)).map(i=>{
   const enough=kind==='award'||s?.balance>=i.cost
   return '<div class="row"><span class="avatar">'+icon(kind)+'</span><b>'+esc(i.name)+'<small>'+(kind==='award'?'+':'')+i.cost+' pts'+(i.active?'':' · Inactiva')+'</small></b>'+
    (!s?btn('item','Editar',i.id)+btn('toggleItem',i.active?'Desactivar':'Activar',i.id,'plain'):
    !enough?'<small>Faltan '+(i.cost-s.balance)+' pts</small>':!state.teacher?'<span class="tag">Disponible</span>':btn('move',kind==='award'?'Entregar':'Canjear',i.id))+'</div>'
 }).join('')||'<p>No hay opciones disponibles.</p>'
}
function profile(s){
 const manage=state.teacher
 return (manage?btn('home','Estudiantes','','plain','back'):'')+
 '<div class="hero"><small>'+esc(s.course)+(s.active?'':' · Inactivo')+'</small><h1>'+esc(s.name)+'</h1><strong>'+s.balance+' pts</strong><small>Saldo disponible</small></div>'+
 (manage?'<div class="actions">'+btn('student','Editar',s.id)+btn('link',s.linked?'Quitar NFC':'Vincular NFC',s.id,'soft','scan')+
 (s.active?btn('access','Acceso de consulta')+btn('fix','Corregir saldo'):'')+btn('toggle',s.active?'Desactivar':'Reactivar',s.id,'plain')+'</div>':'')+
 (manage&&s.active?'<h2>Puntos por entregar</h2>'+catalog('award',s):'')+
 (s.active?'<h2>Recompensas</h2>'+catalog('reward',s):'')+'<h2>Historial</h2>'+history(s.id)
}
function render(){
 $('#role').innerHTML=btn('logout','Salir','','plain')
 nav.hidden=!state.teacher
 nav.innerHTML=Object.entries(sections).map(([k,v])=>btn('nav',v,k,'',k).replace('<button','<button aria-current="'+(k===page)+'"')).join('')
 if(selected)main.innerHTML=profile(state.students.find(s=>s.id===selected))
 else if(page==='students'){
   const count=state.students.filter(s=>s.active).length
   main.innerHTML='<div class="hero"><small>Panel docente</small><h1>Mi aula</h1><p>'+count+(count===1?' estudiante activo':' estudiantes activos')+'</p>'+btn('scan','Leer tarjeta','','','scan')+'</div>'+
   '<div class="between"><h1>Estudiantes</h1>'+btn('student','Agregar','','','add')+'</div><input type="search" aria-label="Buscar por nombre o curso" id="search" placeholder="Buscar por nombre o curso">'+
   '<div id="list"></div><div class="between">'+btn('archive',archived?'Ver activos':'Ver inactivos','','plain')+'<a href="/prueba.html">Probar NFC</a></div>'
   $('#search').oninput=roster;roster()
 }else if(page==='history')main.innerHTML='<h1>Historial</h1>'+history()
 else main.innerHTML='<div class="between"><h1>'+(page==='award'?'Categorías':'Recompensas')+'</h1>'+btn('item','Crear','','','add')+'</div><p>'+(page==='award'?'Define cuántos puntos entregar por cada logro.':'Define el costo de cada premio.')+'</p>'+catalog(page)
 window.scrollTo(0,0)
}
function modal(title,body,label,save){
 form.innerHTML='<h2 id="title">'+title+'</h2>'+body+'<p role="alert" class="error" id="error"></p><div class="actions">'+btn('close',label?'Cancelar':'Cerrar')+(label?'<button>'+label+'</button>':'')+'</div>'
 dialog.setAttribute('aria-labelledby','title')
 if(!dialog.open)dialog.showModal()
 form.onsubmit=async e=>{
   e.preventDefault()
   if(busy||!save)return
   busy=true
   const submit=form.querySelector('button:not([type])')
   submit.disabled=true
   try{
     const next=await save(Object.fromEntries(new FormData(form)))
     dialog.close()
     if(typeof next==='function')next()
   }catch(err){fail(err)}
   finally{busy=false;submit.disabled=false}
 }
}
dialog.oncancel=e=>{if(busy)e.preventDefault()}
dialog.onclose=()=>{reader?.abort();if(!dialog.open)form.innerHTML=''}
async function change(action,b,message='Cambios guardados'){
 const result=await api(action,b)
 await refresh()
 toast(message)
 return result
}
function confirmMove(s,i,fix){
 const amount=i?(i.kind==='award'?i.cost:-i.cost):fix.amount
 const body={student:s.id,request:crypto.randomUUID(),...(i?{kind:i.kind,item:i.id,cost:i.cost,name:i.name}:fix)}
 modal('Confirmar '+kinds[body.kind].toLowerCase(),'<p>'+esc(s.name)+' · '+esc(s.course)+'</p><h3>'+esc(i?.name||fix?.reason)+'</h3><p>'+s.balance+' pts '+(amount>0?'+':'−')+' '+Math.abs(amount)+' pts</p><h3>Nuevo saldo: '+(s.balance+amount)+' pts</h3>','Confirmar',async()=>{await change('move',body,'Movimiento registrado')})
}
async function scan(s){
 modal('Acerca la tarjeta','<p>Coloca una sola tarjeta detrás del teléfono. Esta lectura no cambia el saldo.</p>')
 reader=new AbortController()
 try{
   const {id}=await readCard(reader.signal)
   if(s)modal('Vincular tarjeta','<p>¿Asociar la tarjeta a '+esc(s.name)+'?</p>','Vincular',async()=>{await change('link',{id:s.id,card:id})})
   else{
     const found=await api('find',{card:id})
     if(!dialog.open)return
     dialog.close();selected=found.id;await refresh()
   }
 }catch(e){if(dialog.open)fail(e)}
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]')
 if(!b||busy)return
 const a=b.dataset.a,id=Number(b.dataset.id)||undefined
 const s=state?.students.find(v=>v.id===selected),i=state?.items.find(v=>v.id===id)
 try{
   if(a==='close')return dialog.close()
   if(a==='login'||a==='consult')return login(a)
   if(a==='logout'){await api('logout');return login('login')}
   if(a==='nav'||a==='home'){selected=null;page=a==='home'?'students':b.dataset.id;archived=false;return await refresh()}
   if(a==='archive'){archived=!archived;return render()}
   if(a==='open'){selected=id;return render()}
   if(a==='scan')return await scan()
   if(a==='link'&&!s.linked)return await scan(s)
   if(a==='link')return modal('Quitar tarjeta','<p>'+esc(s.name)+'</p>','Desvincular',async()=>{await change('link',{id,card:null})})
   if(a==='student')return modal(id?'Editar estudiante':'Agregar estudiante',field('Nombre','name',s?.name,'text','maxlength="80"')+field('Curso','course',s?.course,'text','maxlength="40"'),'Guardar',async v=>{
     selected=(await api('student',{id,...v})).id;await refresh()
   })
   if(a==='item')return modal((i?'Editar ':'Crear ')+(page==='award'?'categoría':'recompensa'),field('Nombre','name',i?.name,'text','maxlength="80"')+field('Puntos','cost',i?.cost,'number','min="1" max="100000"'),'Guardar',async v=>{await change('item',{id,kind:page,name:v.name,cost:Number(v.cost)})})
   if(a==='toggle'||a==='toggleItem'){
     const obj=i&&a==='toggleItem'?i:s
     return modal(obj.active?'Desactivar':'Activar','<p>'+esc(obj.name)+'. Se conserva el historial.</p>','Confirmar',async()=>{await change('active',{table:a==='toggle'?'students':'items',id,active:1-obj.active})})
   }
   if(a==='move')return confirmMove(s,i)
   if(a==='fix')return modal('Corregir saldo',field('Motivo','reason','','text','maxlength="160"')+field('Puntos (usa − para restar)','amount','','number','min="-100000" max="100000"'),'Revisar',async v=>{
     const amount=Number(v.amount)
     if(!amount||s.balance+amount<0)throw Error('Revisa la cantidad y el saldo disponible.')
     return ()=>confirmMove(s,null,{amount,reason:v.reason,kind:'fix'})
   })
   if(a==='access')return modal('Consulta personal','<p>Un código nuevo invalida el anterior. Comparte el código solo con '+esc(s.name)+'.</p>'+(s.enabled?btn('revoke','Revocar acceso') :''),'Generar código',async()=>{
     const {code}=await change('access',{id:selected})
     return ()=>modal('Código personal','<code>'+esc(code)+'</code><p>Cópialo ahora. Solo se muestra una vez.</p>')
   })
   if(a==='revoke'){await change('access',{id:selected,revoke:true});dialog.close()}
 }catch(err){fail(err)}
})
async function start(){
 if(location.hostname.endsWith('.github.io')){
   location.replace(new URL('../',location.href))
   return
 }
 const status=await api('status')
 if(status.signed)await refresh()
 else login(status.configured?'login':'setup')
}
start().catch(()=>{
 main.innerHTML='<section class="card"><h1>Panel sin conexión</h1><p>Reanuda tu Codespace y revisa el puerto 3210. Si usas Windows en local, comprueba que Iniciar.cmd esté abierto.</p><a href="./">Volver a intentar</a></section>'
})
setInterval(async()=>{
 if(!state)return
 try{
   if((await api('status')).signed)return
 }catch{ /* Ocultar datos si el servidor deja de responder. */ }
 dialog.close()
 login('login')
},30000)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
