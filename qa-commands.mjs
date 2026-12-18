import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'

export const example='godot --path . -- --listen --port 7777 --map seaside_town --mode deathmatch\ngodot --path . -- --join 127.0.0.1 --port 7777'
export function extractCommand(report){
 const blocks=[...String(report||'').matchAll(/^```(?:powershell|pwsh)\s*\r?\n([\s\S]*?)^```[ \t]*\r?$/gim)]
 if(blocks.length!==1)return ''
 const code=blocks[0][1].trim().replaceAll('\r\n','\n')
 return code.length<=4000&&!/[\x00-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(code)?code:''
}
export function localPair(code){
 const m=/^godot --path \. -- --listen --port ([1-9]\d{3,4}) --map ([a-z0-9_]{1,48}) --mode ([a-z0-9_]{1,32})\ngodot --path \. -- --join 127\.0\.0\.1 --port \1$/.exec(code)
 if(!m||Number(m[1])<1024||Number(m[1])>65535)return null
 return {port:m[1],map:m[2],mode:m[3],args:code.split('\n').map(line=>line.split(' ').slice(1))}
}
export function engine(){
 if(process.env.DRYDOCK_GODOT)return path.isAbsolute(process.env.DRYDOCK_GODOT)&&fs.existsSync(process.env.DRYDOCK_GODOT)?process.env.DRYDOCK_GODOT:''
 for(const dir of (process.env.PATH||'').split(path.delimiter)){
  if(!path.isAbsolute(dir))continue
  for(const name of process.platform==='win32'?['Godot_v4.8-stable_win64.exe','godot.exe']:['godot','godot4']){
   const bin=path.join(dir,name)
   if(fs.existsSync(bin))return bin
  }
 }
 return ''
}
export function launcher(start=spawn,timeout=45000){
 let current=null
 return {
  status:()=>current&&{id:current.id,message:current.message,busy:current.children.size>0},
  launch(id,bin,cwd,pair){
   if(current?.children.size)throw Error('Close the running game windows before starting another pair.')
   if(!bin||!pair||!fs.existsSync(path.join(cwd,'project.godot')))throw Error('Check the Godot executable and project folder.')
   const run=current={id,children:new Set(),message:'Starting host…'}
   let timer,output='',joining=false,failed=false
   function fail(reason){
    clearTimeout(timer)
    failed=true
    run.message=reason
   }
   function open(index){
    const child=start(bin,pair.args[index],{cwd,stdio:['ignore','pipe','ignore'],shell:false})
    run.children.add(child)
    child.once('error',()=>{run.children.delete(child);fail('Could not launch '+(index?'the second client. Close the host and retry.':'Godot. Check the executable.'))})
    child.once('exit',code=>{
     run.children.delete(child)
     if(!index&&!joining)return fail('Host exited before listening. Check port '+pair.port+' and the project.')
     if(code)fail('A game window exited with code '+code+'.')
     if(!failed)run.message=run.children.size?'One window remains open.':'Both windows closed.'
    })
    if(index){
     child.once('spawn',()=>{if(!failed&&run.children.size===2)run.message='Both clients launched · check the connection in game.'})
     child.stdout.resume()
    }else child.stdout.on('data',data=>{
     if(failed||joining||!run.children.has(child))return
     output=(output+data).slice(-8192)
     if(!output.includes('LISTENING port='+pair.port+' map='+pair.map+' mode='+pair.mode))return
     clearTimeout(timer)
     joining=true
     run.message='Host listening · starting second client…'
     try{open(1)}catch{fail('Could not start the second client. Close the host and retry.')}
    })
   }
   open(0)
   timer=setTimeout(()=>fail('Host did not confirm the requested settings. Close the host and check the map, mode and port.'),timeout)
  }
 }
}
