// Only a single, explicit, final approval with supporting findings can close work.
export function readVerdict(answer){
 const lines=String(answer||'').trim().split(/\r?\n/).map(s=>s.trim())
 const marker=/^(?:\*\*)?(QA_APPROVE|QA_CHANGES|QA_HOLD|QA_EVIDENCE)(?:\*\*)?$/
 const marks=lines.filter(line=>marker.test(line))
 const findings=lines.filter(line=>!marker.test(line)).join('\n').trim()
 const question=findings.match(/^QA_QUESTION:\s*(.+)$/im)?.[1]?.trim()
 let status='Inconclusive'
 if(marks.length===1&&findings){
  const code=marks[0].match(marker)[1]
  if(code==='QA_HOLD'||question)status='Needs evidence'
  else if(code==='QA_CHANGES')status='Changes requested'
  else if(code==='QA_EVIDENCE')status='Evidence requested'
  else if(lines.at(-1)==='QA_APPROVE'&&!/QA_(?:HOLD|CHANGES|EVIDENCE|QUESTION|APPROVE)\b/i.test(findings))status='Approved'
 }else if(question&&!marks.length)status='Needs evidence'
 return {status,findings,question}
}
export function questionFor(qa){
 if(!qa||qa.retry||qa.pending)return ''
 if(!['Needs evidence','Evidence requested','Changes requested','Interrupted','Review outdated','Inconclusive'].includes(qa.status))return ''
 if(qa.question)return qa.question
 const explicit=qa.text?.match(/^QA_QUESTION:\s*(.+)$/im)?.[1]
 if(explicit)return explicit
 const next=qa.text?.match(/\bNext:\**\s*([^\n]+)/i)?.[1]
 if(next)return 'Can you supply this evidence? '+next
 if(qa.status==='Needs evidence'||qa.status==='Evidence requested')return 'Can you provide the missing check results or human observations described below?'
 if(qa.status==='Changes requested')return 'The correction still needs review. What should the owner change next?'
 if(['Interrupted','Review outdated','Inconclusive'].includes(qa.status))return 'The review did not reach a reliable decision. What evidence should QA check on a fresh review?'
 return ''
}

export const practices={
 checks:'Run focused regression checks and include the exact results.',
 economy:'Start with the smallest relevant context and reuse existing checks.',
 clarity:'Give concise, reproducible handoffs with remaining risks.',
 scope:'Keep changes tightly scoped and preserve unrelated work.',
 coordination:'Identify dependencies early and send precise handoffs.'
}
export function contributors(t){
 return [...new Set([t.owner,t.createdBy,t.qa?.id,...(t.qaComments||[]).map(c=>c.id)].filter(Boolean))]
}
export function recordRating(team,t,data){
 if(t?.stage!=='Done'||!team.some(a=>a.id===data.id)||!contributors(t).includes(data.id))throw Error('Rate a contributor on completed work.')
 if(!Number.isInteger(data.stars)||data.stars<1||data.stars>5)throw Error('Choose 1–5 stars.')
 if(data.practice&&!Object.hasOwn(practices,data.practice))throw Error('Select a listed practice.')
 const old=t.ratings?.find(r=>r.id===data.id)
 if((old?.at||0)!==data.previous)throw Error('This rating changed. Reopen the ticket.')
 const practice=data.stars>=4?data.practice||'':''
 const rating={id:data.id,stars:data.stars,practice,at:Math.max(Date.now(),(old?.at||0)+1)}
 t.ratings=[...(t.ratings||[]).filter(r=>r.id!==data.id),rating]
}
// Recompute from the director's latest scores. Re-rating never adds duplicate credit.
export function standing(board,a){
 const ratings=board.filter(t=>t.stage==='Done').flatMap(t=>{
  const r=t.ratings?.find(row=>row.id===a.id)
  if(!r)return []
  const signals=[]
  if(r.stars>=4){
   if(r.practice)signals.push(r.practice)
   if(t.owner===a.id&&t.usage>0&&t.usage<=t.tokens)signals.push('economy')
   if(t.owner===a.id&&t.qa?.status==='Approved'&&!t.qaRounds&&!t.evidenceRounds&&!t.qaComments?.some(c=>c.status!=='Approved'))signals.push('checks')
   if(t.qa?.id===a.id&&t.qa?.text)signals.push('clarity')
   if(t.createdBy===a.id&&t.owner!==a.id)signals.push('coordination')
  }
  return [{...r,signals:new Set(signals)}]
 }).sort((a,b)=>b.at-a.at)
 const counts=new Map()
 for(const r of ratings.slice(0,12))for(const signal of r.signals)counts.set(signal,(counts.get(signal)||0)+1)
 const lessons=[...counts].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>practices[k])
 return {stars:ratings.reduce((n,r)=>n+r.stars,0),rated:ratings.length,lessons}
}
