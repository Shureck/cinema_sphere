import fs from 'node:fs'
import {build} from 'esbuild'
const dest='release/CinemaSphere'
fs.mkdirSync(dest+'/scripts',{recursive:true})
fs.cpSync('dist',dest+'/dist',{recursive:true})
if(process.platform==='win32'&&fs.existsSync('qa/node-LICENSE.txt')){
  fs.mkdirSync(dest+'/runtime',{recursive:true})
  fs.copyFileSync(process.execPath,dest+'/runtime/node.exe')
  fs.copyFileSync('qa/node-LICENSE.txt',dest+'/runtime/LICENSE.txt')
}
await build({entryPoints:['scripts/server.cjs'],bundle:true,format:'cjs',platform:'node',outfile:dest+'/scripts/server.cjs',target:'node20',legalComments:'eof'})
for(const file of ['Start.cmd','Phone.cmd','README.md','NOTICE.md'])fs.copyFileSync(file,dest+'/'+file)


const notices=dest+'/licenses'
fs.mkdirSync(notices,{recursive:true})
const packages=JSON.parse(fs.readFileSync('package-lock.json','utf8')).packages
for(const p of Object.keys(packages)){
 if(!p||!fs.existsSync(p))continue
 const n=p.split('node_modules/').pop().replace('/','-')
 for(const file of fs.readdirSync(p)){
   if(/^(licen[sc]e|copying)([.-].*)?$/i.test(file)&&fs.statSync(p+'/'+file).isFile())fs.copyFileSync(p+'/'+file,notices+'/'+n+'-'+file+'.txt')
 }
}
fs.cpSync('node_modules/@mediabunny/ac3/licenses/ffmpeg',notices+'/ffmpeg',{recursive:true})
