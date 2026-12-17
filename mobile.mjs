import {app} from './server.mjs'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({channel:'chrome',headless:true})
const {server,setup}=app(':memory:')
try{
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const url='http://127.0.0.1:'+server.address().port
 const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(3500)
 const click=name=>p.getByRole('button',{name,exact:true}).first().click()
 const fill=(name,v)=>p.locator('[name="'+name+'"]').fill(v)
 const visible=t=>p.getByText(t,{exact:true}).first().waitFor()
 const width=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.addInitScript(()=>{window.NDEFReader=class{async scan(){setTimeout(()=>this.onreading?.({serialNumber:'ab:cd:12:34',message:{records:[]}}),50)}}})
 await p.goto(url)
 const brand=async()=>{
   assert.ok((await p.title()).includes('profepablo_stem'))
   await visible('Idea original de EduPuntos')
   assert.ok((await p.locator('header').innerText()).includes('profepablo_stem'))
   await width()
 }
 await brand()
 await fill('key',setup);await fill('password',randomUUID());await width();await click('Crear acceso docente')
 await click('Agregar');await fill('name','Ana López');await fill('course','7° A');await click('Guardar')
 await visible('Puntos por entregar');await width()
 await click('Vincular NFC');await click('Vincular');await visible('Quitar NFC')
 await click('Entregar');await click('Confirmar');await visible('5 pts')
 await click('Corregir saldo');await fill('reason','Prueba');await fill('amount','15');await click('Revisar');await click('Confirmar')
 await click('Canjear');await click('Confirmar');await visible('0 pts')
 await click('Estudiantes');await visible('Mi aula')
 await brand()
 await p.waitForFunction(()=>!document.querySelector('#notice').textContent,null,{timeout:6000})
 await p.screenshot({path:'data/mobile.png'})
 await click('Leer tarjeta');await visible('Puntos por entregar')
 await click('Acceso de consulta');await click('Generar código')
 const code=await p.locator('code').innerText()
 await click('Cerrar');await click('Salir');await click('Soy estudiante')
 await fill('password',code);await click('Consultar saldo');await visible('Historial')
 await brand()
 assert.equal(await p.getByText('Entregar').count(),0)
 await p.goto(url+'/prueba.html');await click('Leer tarjeta');await click('Leer de nuevo')
 await p.getByText(/Dos lecturas/).waitFor();await width()
 await brand()
 assert.deepEqual(errors,[])
 console.log('Chrome móvil OK')
}finally{await browser.close();server.close()}
