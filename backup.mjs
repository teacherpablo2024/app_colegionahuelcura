import {DatabaseSync,backup} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
const source=new DatabaseSync('data/edu.sqlite',{readOnly:true})
mkdirSync('backups',{recursive:true})
const file='backups/edu-'+Date.now()+'.sqlite'
try{
 await backup(source,file)
 const copy=new DatabaseSync(file,{readOnly:true})
 try{
   if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Copia inválida')
   console.log('Respaldo verificado:',file)
 }finally{copy.close()}
}finally{source.close()}
