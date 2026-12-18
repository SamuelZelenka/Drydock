function reviewParts(text){
 const parts={scope:''}
 let section='scope'
 const labels={'acceptance criteria':'acceptance','acceptance checks':'acceptance','done when':'acceptance','verification':'evidence','dependencies':'dependency','next step':'next','next steps':'next','qa_question':'next'}
 const normalized=String(text||'').replaceAll('**','').replace(/(?:^|\s)(Acceptance criteria|Acceptance checks|Acceptance|Done when|Verification|Evidence|Dependency|Dependencies|Expected|Observed|Next steps?|Next|QA_QUESTION|Estimate|Project|Department|Scope):\s*/gi,'\n$1: ')
 for(const line of normalized.split('\n')){
  const m=line.match(/^(Acceptance criteria|Acceptance checks|Acceptance|Done when|Verification|Evidence|Dependency|Dependencies|Expected|Observed|Next steps?|Next|QA_QUESTION|Estimate|Project|Department|Scope): (.*)$/i)
  if(m)section=labels[m[1].toLowerCase()]||m[1].toLowerCase()
  parts[section]=((parts[section]||'')+'\n'+(m?m[2]:line)).trim()
 }
 return parts
}
function reviewText(text){
 const raw=String(text||'')
 const token=/\[([^\]\n]+)\]\(([^)\n]+)\)|https?:\/\/[^\s<>\x60]+|\x60([^\x60\n]+)\x60|\*\*([^*\n]+)\*\*/gi
 let html='',pos=0
 for(const m of raw.matchAll(token)){
  html+=esc(raw.slice(pos,m.index))
  if(m[2]&&!/^https?:\/\//i.test(m[2]))html+='<span data-doc-path="'+esc(m[2])+'">'+esc(m[1])+'</span>'
  else if(m[3])html+='<code data-doc-path="'+esc(m[3])+'">'+esc(m[3])+'</code>'
  else if(m[4])html+='<strong>'+esc(m[4])+'</strong>'
  else html+='<a target="_blank" rel="noopener noreferrer" href="'+esc(m[2]||m[0])+'">'+esc(m[1]||m[0])+' ↗</a>'
  pos=m.index+m[0].length
 }
 return html+esc(raw.slice(pos))
}
function reviewList(text){
 const rows=String(text||'').split(/\n+|;\s+|(?<=[.!?])\s+(?=[A-Z])/).map(s=>s.replace(/^[-•*]\s*/,'').trim()).filter(Boolean)
 return '<ul>'+rows.map(r=>'<li>'+reviewText(r)+'</li>').join('')+'</ul>'
}
function nextReviewStep(t){
 const q=t.qa||{},parts=reviewParts(q.text)
 if(t.stage==='Done')return 'Completed. No further action is required.'
 if(q.status==='Reviewing')return (q.name||'QA')+' is checking this submission.'
 if(q.retry||q.pending)return 'The team has queued a follow-up check.'
 if(t.needsProposal)return 'Publish the sprint proposal for review.'
 const ask=q.text?.match(/(?:^|[.!?]\s+|\n)((?:Please |To verify|To approve)[^\n]+?)(?=\s+(?:Expected|Observed):|\n|$)/i)?.[1]
 return q.question||parts.next||ask||(q.status==='Changes requested'?'Return the findings to the owner for correction.':t.qaQuestion)||'Ask an independent QA reviewer to check the outcome.'
}
function scopeGuide(t){
 const p=reviewParts(t.brief)
 const dep=state.board.find(b=>b.id===t.depends)
 return '<div class="reviewGuide">'+
  (p.acceptance&&p.scope?'<h4>What will change</h4><p>'+reviewText(p.scope)+'</p>':'')+
  '<h4>What to check</h4>'+reviewList(p.acceptance||p.scope||t.brief||t.title)+
  (p.evidence?'<h4>Evidence to look for</h4>'+reviewList(p.evidence):'')+
  (p.dependency||dep?'<h4>Prerequisites</h4><p>'+(dep?'#'+dep.number+' · '+esc(dep.title)+' · '+esc(dep.stage)+'<br>':'')+reviewText(p.dependency)+'</p>':'')+
  (p.estimate?'<p class="muted">Estimate · '+esc(p.estimate)+'</p>':'')+
  '<details><summary>Original brief</summary><p>'+reviewText(t.brief)+'</p></details></div>'
}
function reviewGuide(t){
 const q=t.qa||{},findings=reviewParts(q.text),brief=reviewParts(t.brief)
 const observed=findings.observed||findings.scope
 return '<section class="reviewGuide">'+
  '<div class="reviewNext"><h4>'+(t.stage==='Done'?'Decision':'Next step')+'</h4><p>'+reviewText(nextReviewStep(t))+'</p></div>'+
  '<h4>What to verify</h4>'+reviewList(brief.acceptance||findings.expected||brief.scope||t.brief||t.title)+
  (brief.acceptance&&findings.expected?'<h4>Expected result</h4>'+reviewList(findings.expected):'')+
  (observed?'<h4>What '+esc(q.name||'QA')+' found</h4>'+reviewList(observed):'')+
  (brief.evidence?'<h4>Evidence requested</h4>'+reviewList(brief.evidence):'')+
  (q.playtest?.passed?'<p class="muted">Window check passed for connection, pause and resume only. Other acceptance checks are separate.</p>':'')+
  (t.proposal?'<p>'+reviewText(t.proposal.summary)+'</p>'+reviewList(t.proposal.tickets.map(b=>'#'+b.number+' · '+b.owner+' · '+b.title).join('\n')):'')+
  '<details><summary>Original request</summary><p>'+reviewText(t.brief)+'</p></details>'+
  (q.text?'<details><summary>Full QA report</summary><p>'+reviewText(q.text)+'</p></details>':'')+
  (q.evidence?'<details><summary>Submitted evidence</summary><p>'+reviewText(q.evidence)+'</p></details>':'')+'</section>'
}
function fileLinks(t){
 return '<section class="reviewFiles" data-resources="'+t.id+'"><h4>Documents and files</h4><div class="linked"></div><div class="found muted">Finding related files…</div>'+
 '<details><summary>＋ Link a file or web document</summary><input aria-label="Project file or web address" list="paths-'+t.id+'" placeholder="Select a project file or paste an https:// link"><datalist id="paths-'+t.id+'"></datalist><input aria-label="Display name" maxlength="100" placeholder="Display name (optional)"><button type="button" data-link-save="yes">Save link</button></details></section>'
}
function reviewURL(t,file){
 return '/review-files?ticket='+encodeURIComponent(t.id)+(file?'&file='+encodeURIComponent(file):'')
}
function resourceAnchor(href,label){
 return '<a target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">'+esc(label)+' ↗</a>'
}
async function loadReviewFiles(root){
 for(const el of root.querySelectorAll('[data-resources]')){
  const t=state.board.find(t=>t.id===el.dataset.resources)
  if(!t)continue
  const files=el.querySelector('.found')
  el.querySelector('.linked').innerHTML=(t.reviewLinks||[]).map(l=>'<div>'+resourceAnchor(l.external?l.value:reviewURL(t,l.value),l.label)+' <button type="button" class="tiny" data-unlink="'+l.id+'">Remove</button></div>').join('')
  try{
   const res=await fetch(reviewURL(t))
   if(!res.ok)throw Error()
   const {source,relevant,files:names}=await res.json()
   el.querySelector('datalist').innerHTML=names.map(n=>'<option value="'+esc(n)+'"></option>').join('')
   const scope=el.closest('.sprintList li')||root
   for(const node of scope.querySelectorAll('[data-doc-path]')){
    const ref=node.dataset.docPath.replaceAll('\\','/').replace(/(?:#L|:)\d+$/,'').toLowerCase()
    const matches=names.filter(name=>ref===name.toLowerCase()||ref.endsWith('/'+name.toLowerCase()))
    if(matches.length===1)node.outerHTML=resourceAnchor(reviewURL(t,matches[0]),node.textContent)
   }
   const auto=relevant.filter(f=>!t.reviewLinks?.some(l=>l.value===f))
   files.innerHTML='<small>Current files · '+esc(source)+'</small>'+auto.map(f=>resourceAnchor(reviewURL(t,f),f)).join('')+(relevant.length?'':'<p>No file references found in this report.</p>')
  }catch{files.textContent='Project files unavailable. You can still add a web link.'}
 }
}
document.addEventListener('click',async e=>{
 const open=e.target.closest('[data-files-for]')
 if(open){
  const t=state.board.find(t=>t.id===open.dataset.filesFor)
  if(t)modal('Files · #'+t.number,'<b>'+esc(t.title)+'</b>'+fileLinks(t))
  return
 }
 const button=e.target.closest('[data-link-save],[data-unlink]')
 if(!button)return
 const el=button.closest('[data-resources]'),t=state.board.find(b=>b.id===el.dataset.resources)
 const [value,label]=el.querySelectorAll('input')
 button.disabled=true
 try{
  if(await act({action:'reviewLink',ticket:t.id,project:t.project||'default',value:value.value,label:label.value,remove:button.dataset.unlink})){
   if(!button.dataset.unlink){value.value=label.value='';el.querySelector('details').open=false}
   loadReviewFiles($('#modal'))
  }
 }finally{button.disabled=false}
})
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.target.matches('.reviewFiles input')){
  e.preventDefault()
  e.target.closest('.reviewFiles').querySelector('[data-link-save]').click()
 }
})
