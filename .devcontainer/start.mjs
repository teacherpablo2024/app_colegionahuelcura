import { spawn } from 'node:child_process'
import { openSync, closeSync, mkdirSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { cloudOrigin } from '../server.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const port=3210
const origin=cloudOrigin(process.env,port)
if (!origin) throw Error('Este arranque requiere GitHub Codespaces.')
async function ready(){
  try {
    const response=await fetch('http://127.0.0.1:'+port+'/api/status',{
      method:'POST',headers:{origin,'Content-Type':'application/json'},
      body:'{}',signal:AbortSignal.timeout(1200)
    })
    return response.ok && typeof (await response.json()).configured==='boolean'
  } catch { return false }
}
if (!await ready()) {
  mkdirSync('data',{recursive:true})
  const log=openSync('data/servidor.log','a',0o600)
  const child=spawn(process.execPath,['server.mjs'],{
    detached:true,stdio:['ignore',log,log],env:{...process.env,PORT:String(port)}
  })
  closeSync(log)
  child.unref()
  for(let i=0;i<40;i++){
    await delay(250)
    if(await ready()) break
  }
  if(!await ready()) throw Error('El panel no arrancó. Revisa data/servidor.log.')
}
console.log('Panel disponible en '+origin)
