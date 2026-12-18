import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {spawn,execFileSync} from 'node:child_process'
import {randomUUID,randomInt} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {example,localPair} from './qa-commands.mjs'

export function needsWindowCheck(t){
 return !t.qaCommand&&t.mode!=='brief'&&(t.project||'default')==='default'&&
  /\b(multiplayer|p2p|peer.to.peer|clients?|listen host|godot|deathmatch|match.over|gameplay|hud|playtest|winner|scoreboard|ctf|capture the flag|defuse|pause menu|seaside_town|london_streets|pirate_ship)\b/i.test(t.title+' '+t.brief)
}
export function ticketPair(t){
 const text=(t.title+' '+t.brief).toLowerCase()
 const map=text.match(/\b(seaside_town|london_streets|pirate_ship)\b/)?.[0]||'seaside_town'
 const mode=text.match(/\b(deathmatch|ctf|defuse|capture the flag)\b/)?.[0]||'deathmatch'
 return localPair(example.replace('seaside_town',map).replace('deathmatch',mode==='capture the flag'?'ctf':mode))
}
export const steps=['play','pause','resume']
export function verifyViews(views){
 for(const role of ['host','guest']){
  const rows=views[role]
  if(rows?.length!==3)return role+' did not capture all three frames'
  for(const [i,row] of rows.entries()){
   if(row.step!==steps[i]||row.players!==2||!(row.colors>=16)||!row.labels?.length)return role+' missing players, rendered content or text at '+steps[i]
   if(row.labels.includes('Resume')!==(i===1))return role+' pause menu did not toggle at '+steps[i]
   if(row.peer!==rows[0].peer||!(role==='host'?row.peer===1:row.peer>1))return role+' peer identity changed'
  }
 }
 return ''
}
function snapshot(dir,tmp){
 const names=execFileSync('git',['-C',dir,'ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8',windowsHide:true,maxBuffer:8000000}).split('\0')
 for(const name of names){
  if(!name||name.startsWith('.godot/')||name.startsWith('.git/'))continue
  const src=path.join(dir,name),dest=path.join(tmp,name)
  if(!fs.existsSync(src))continue
  if(path.relative(dir,fs.realpathSync(src)).startsWith('..')||!fs.lstatSync(src).isFile())throw Error('Unsupported file in game snapshot')
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.copyFileSync(src,dest)
 }
 const config=path.join(tmp,'project.godot')
 let ini=fs.readFileSync(config,'utf8')
 if(!ini.includes('[autoload]')||!ini.includes('scripts/match.gd'))throw Error('Unsupported project for the local multiplayer probe.')
 ini=ini.replace('[autoload]','[autoload]\nDrydockProbe="*res://drydock_probe.gd"')
 fs.copyFileSync(new URL('./qa-viewport.gd',import.meta.url),path.join(tmp,'drydock_probe.gd'))
 fs.writeFileSync(config,ini)
}
export async function playtest({bin,dir,store,signal,progress=()=>{},pair=localPair(example)}){
 if(!bin)throw Error('Godot is unavailable')
 const id=randomUUID(),output=path.join(store,id),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'drydock-play-'))
 const children=[],views={host:[],guest:[]},port=String(randomInt(20000,48000))
 let problem='',exitCode,started=false,connected=false,ready=false
 const stop=()=>{for(const child of children)if(child.exitCode===null&&!child.killed)child.kill()}
 const launch=(role,args)=>{
  const child=spawn(bin,['--path',tmp,'--log-file',path.join(output,role+'.log'),...args],{cwd:tmp,windowsHide:false,stdio:['ignore','pipe','pipe'],env:{...process.env,DRYDOCK_CAPTURE:path.join(output,role)}})
  children.push(child)
  let buffer=''
  const line=s=>{
   if(role==='host'&&s.trim()==='LISTENING port='+port+' map='+pair.map+' mode='+pair.mode)started=true
   if(role==='guest'&&s.trim()==='CONNECTED')connected=true
   if(role==='guest'&&s.startsWith('CLIENT READY '))ready=true
   if(s.startsWith('DRYDOCK_VIEW ')&&views[role]){
    try{views[role].push(JSON.parse(s.slice('DRYDOCK_VIEW '.length)))}catch{problem='Invalid viewport result'}
   }
   if(/SCRIPT ERROR:|^ERROR:|^CONNECT_FAIL|^DROPPED/.test(s)&&!problem)problem=role+' '+s.slice(0,280)
  }
  child.stdout.on('data',d=>{
   const lines=(buffer+d).split(/\r?\n/)
   buffer=lines.pop().slice(-16000)
   lines.forEach(line)
  })
  child.stderr.on('data',d=>String(d).split(/\r?\n/).forEach(line))
  child.on('error',e=>{problem=e.message})
  child.on('close',code=>{
   if(role==='import')exitCode=code
   else if(!problem)problem=role+' exited before completion ('+code+')'
  })
 }
 async function until(done,ms){
  const end=Date.now()+ms
  while(!done()){
   if(signal?.aborted)throw Error('Check cancelled')
   if(problem)throw Error(problem)
   if(Date.now()>end)throw Error('Timed out waiting for '+(ready?'rendered frames':started?'client connection':'host or import'))
   await wait(100)
  }
  if(problem)throw Error(problem)
 }
 try{
  fs.mkdirSync(output,{recursive:true})
  progress('Preparing isolated project')
  snapshot(dir,tmp)
  launch('import',['--headless','--import'])
  await until(()=>exitCode!==undefined,90000)
  if(exitCode!==0)throw Error('Godot import failed ('+exitCode+')')
  const open=(role,i)=>launch(role,['--windowed','--resolution','800x450','--position',i?'820,90':'10,90','--max-fps','30','--audio-driver','Dummy',...pair.args[i].slice(2).map((v,j,arr)=>arr[j-1]==='--port'?port:v)])
  progress('Launching listen host')
  open('host',0)
  await until(()=>started,40000)
  progress('Connecting guest and reading both windows')
  open('guest',1)
  await until(()=>connected&&ready&&views.host.length>=3&&views.guest.length>=3,45000)
  const issue=verifyViews(views)
  if(issue)throw Error(issue)
  for(const role of ['host','guest'])for(const step of steps){
   const f=path.join(output,role+'-'+step+'.png')
   if(!fs.lstatSync(f).isFile()||fs.statSync(f).size<1024)throw Error('Missing capture')
  }
  return {id,passed:true,views,port,map:pair.map,mode:pair.mode}
 }catch(e){return {id,passed:false,error:e.message,port,views}}
 finally{
  stop()
  await Promise.all(children.map(child=>child.exitCode!==null||child.signalCode||!child.pid?null:new Promise(resolve=>{child.once('close',resolve);setTimeout(resolve,2000).unref()})))
  fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3})
 }
}
