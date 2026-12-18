import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'

const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',pdf:'application/pdf'}
const extensions=/\.(?:md|txt|gd|tscn|tres|godot|gdshader|json|ps1|sh|py|js|mjs|ts|tsx|css|html|cs|cpp|h|csv|yaml|yml|png|jpe?g|webp|pdf)$/i
export function webLink(value){
 try{
  const url=new URL(value)
  if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password)return url.href
 }catch{}
 return ''
}
export function catalog(dir){
 const base=fs.realpathSync(dir)
 const names=execFileSync('git',['-C',base,'ls-files','--cached','--others','--exclude-standard','-z'],{windowsHide:true,encoding:'utf8',maxBuffer:8000000,timeout:5000,stdio:['ignore','pipe','pipe']})
 return [...new Set(names.split('\0').filter(name=>extensions.test(name)&&!/(^|\/)\.|[\\:\x00-\x1f]|(?:^|\/)(?:credentials|secrets?|tokens?|passwords?)\./i.test(name)))].sort()
}
export function localFile(dir,name){
 if(!catalog(dir).includes(name))throw Error('Choose a project file from the list.')
 const root=fs.realpathSync(dir),full=path.resolve(root,name)
 if(!full.startsWith(root+path.sep)||fs.realpathSync(full)!==full)throw Error('Linked paths are unavailable.')
 const stat=fs.lstatSync(full)
 if(!stat.isFile()||stat.size>12000000)throw Error('Preview requires a file under 12 MB.')
 return {full,type:types[path.extname(name).slice(1).toLowerCase()]||'text/plain; charset=utf-8'}
}
export function related(t,files,changes=''){
 const notes=[t.brief,t.report,t.qa?.text,t.qa?.evidence,t.proposal?.summary,changes,...(t.files||[])].join('\n').toLowerCase()
 const hits=files.filter(name=>notes.includes(name.toLowerCase()))
 for(const match of notes.matchAll(/[\w-]+\.[a-z0-9]+/g)){
  if(!extensions.test(match[0]))continue
  const same=files.filter(f=>path.posix.basename(f).toLowerCase()===match[0])
  if(same.length===1&&!hits.includes(same[0]))hits.push(same[0])
 }
 return hits.slice(0,20)
}
export function addLink(t,dir,data){
 const value=String(data.value||'').trim(),label=String(data.label||'').trim().slice(0,100)
 if(!value||value.length>2000)throw Error('Choose a file or enter a URL.')
 const url=webLink(value)
 if(!url)localFile(dir,value)
 const links=t.reviewLinks||[]
 if(links.length>=16||links.some(l=>l.value===(url||value)))throw Error('Already linked or 16 links reached.')
 t.reviewLinks=[...links,{id:randomUUID(),label:label||value,value:url||value,external:!!url}]
}

export function documentPage(name,source,body){
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const inline=s=>escape(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>')
 let code=false
 const lines=body.split(/\r?\n/).map(line=>{
  if(line.startsWith('```')){code=!code;return code?'<pre>':'</pre>'}
  if(code)return escape(line)
  const heading=line.match(/^(#{1,4}) (.+)/)
  if(heading)return '<h'+heading[1].length+'>'+inline(heading[2])+'</h'+heading[1].length+'>'
  if(/^[-*] /.test(line))return '<div class="item">• '+inline(line.slice(2))+'</div>'
  return line?'<div>'+inline(line)+'</div>':'<br>'
 }).join('\n')
 return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escape(name)+'</title><style>body{background:#10191e;color:#eef6fa;max-width:760px;margin:40px auto;padding:0 20px;font:16px/1.6 system-ui;overflow-wrap:anywhere}small,h2,h3{color:#b5f2ce}h1,h2,h3{line-height:1.25}pre,code{background:#21353b;color:#ffdc91;white-space:pre-wrap}pre{padding:14px}.item{margin:6px 0;padding-left:1em;text-indent:-1em}</style><small>'+escape(source)+' · '+escape(name)+'</small><main>'+lines+'</main>'
}
