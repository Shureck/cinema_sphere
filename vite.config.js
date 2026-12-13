import {defineConfig} from 'vite'
import {resolve,relative} from 'node:path'
import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

export default defineConfig({
 base:'./',
 build:{rollupOptions:{input:Object.fromEntries(['index','converter','perspective'].map(id=>[id,resolve(import.meta.dirname,id+'.html')]))}},
 plugins:[{
   name:'offline-manifest',
   apply:'build',
   writeBundle(){
     const dist=resolve(import.meta.dirname,'dist')
     const paths=readdirSync(dist,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()&&e.name!=='sw.js')
       .map(e=>relative(dist,resolve(e.parentPath,e.name)).replaceAll('\\','/')).sort()
     const code=readFileSync('src/service-worker.js','utf8')
     const hash=createHash('sha256').update(code)
     for(const p of paths)hash.update(p).update(readFileSync(resolve(dist,p)))
     writeFileSync(resolve(dist,'sw.js'),code.replace('__VERSION__',hash.digest('hex').slice(0,14)).replace('__FILES__',JSON.stringify(paths)))
   }
 }]
})
