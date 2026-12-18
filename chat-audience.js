// Shared by the browser preview and server dispatch. Never widen the selected audience.
function chatAudience(team,selected,message,intent='chat'){
 const unchanged={people:selected,body:message,directed:false}
 const labels=new Map()
 const aliases={Programming:['programmer','programmers','developers','devs'],QA:['testers','tester','quality assurance'],Management:['manager','managers'],Art:['artist','artists']}
 function add(label,a){
  const key=label?.trim().toLowerCase().replace(/\s+/g,' ')
  if(!key)return
  if(!labels.has(key))labels.set(key,new Set())
  labels.get(key).add(a.id)
 }
 for(const a of team){
  for(const label of [a.name,a.role,a.department,...(aliases[a.department]||[])])add(label,a)
 }
 const escape=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+')
 const pattern=[...labels.keys()].sort((a,b)=>b.length-a.length).map(escape).join('|')
 if(!pattern)return unchanged
 const label=new RegExp('^(?:'+pattern+')(?![\\p{L}\\p{N}_-])','iu')
 const ids=new Set()
 function include(text){
  for(const id of labels.get(text.toLowerCase().replace(/\s+/g,' ')))ids.add(id)
 }
 // Explicit addresses win over incidental names, including a stakeholder in a ticket request.
 for(const at of message.matchAll(/(?<![\p{L}\p{N}_.+-])@(?=\S)/gu)){
  const rest=message.slice(at.index+1),match=rest.match(label)
  if(!match)return {...unchanged,error:'Unknown recipient @'+rest.split(/[\s,:!?]/)[0]+'. Check the name or role.'}
  include(match[0])
 }
 const explicit=ids.size>0
 const filing=intent!=='chat'||/^\/(?:ticket|work)\b/i.test(message)||/\b(?:make|create|file|write|add|open|log|submit)\b[^.!?\n]{0,80}\b(?:tickets?|tasks?|cards?|backlog)\b/i.test(message)
 let rest=message.trim().replace(/^(?:hey|hi|hello|dear|okay|ok)[,\s]+/i,'')
 let body=message
 while(rest){
  const tagged=rest.startsWith('@')
  if(explicit&&!tagged)break
  const head=rest.slice(tagged?1:0).match(label)
  if(!head)break
  const tail=rest.slice(head[0].length+(tagged?1:0))
  if(!tagged&&/^(?:['’]s\b|\s+(?:needs?|wants?|has|is|was|said|asked|reported|requires?|should|will)\b)/i.test(tail))break
  if(!tagged&&intent!=='chat'&&!/^\s*[:,]/.test(tail))break
  include(head[0])
  body=tail.replace(/^[\s,:;!–—-]+/,'')||message
  const separator=tail.match(/^(?:\s*(?:,|&|\+)\s*(?:and\s+)?|\s+and\s+|\s+(?=@))/i)
  if(!separator)break
  rest=tail.slice(separator[0].length)
 }
 if(!ids.size&&!filing){
  // Match whole names in conversational questions, never fragments or email addresses.
  const call=new RegExp('(?<![\\p{L}\\p{N}_@.-])(?:'+pattern+')(?![\\p{L}\\p{N}_-])','giu')
  for(const match of message.matchAll(call))include(match[0])
 }
 if(!ids.size)return unchanged
 const people=selected.filter(a=>ids.has(a.id))
 if(people.length!==ids.size){
  if(!explicit&&selected.length===1)return unchanged
  return {...unchanged,error:'Mention outside the selected audience. Choose Everyone or change the recipient.'}
 }
 return {people,body,directed:true}
}
if(typeof module!=='undefined')module.exports=chatAudience
