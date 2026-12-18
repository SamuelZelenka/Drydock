import fs from 'node:fs'

export const contract=fs.readFileSync(new URL('./STUDIO-CONTRACT.md',import.meta.url),'utf8')
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export const contractPage='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Studio operating contract · Drydock</title><link rel="stylesheet" href="/style.css"><body class="contractPage"><article>'+
 contract.trim().split(/\r?\n/).filter(Boolean).map(line=>{
  const tag=line.startsWith('# ')?'h1':line.startsWith('## ')?'h2':'p'
  return '<'+tag+'>'+escape(line.replace(/^#{1,2} /,''))+'</'+tag+'>'
 }).join('')+'</article></body></html>'
const sections=new Map(contract.split(/^## /m).slice(1).map(block=>{
 const [heading,...lines]=block.trim().split(/\r?\n/)
 return [heading,lines.join('\n').trim()]
}))
const version=contract.match(/^Version ([\d.]+)/m)?.[1]
if(!version||['Every desk','Programming','QA','Art','Management','Recovery'].some(k=>!sections.get(k)))throw Error('Incomplete studio operating contract')
export function policyFor(a,task=false){
 const role=sections.get(a.department)
 if(!role)throw Error('Missing department contract for '+a.department)
 return ['Studio contract v'+version+' · '+a.department,sections.get('Every desk'),role,task?sections.get('Recovery'):''].filter(Boolean).join('\n')
}
