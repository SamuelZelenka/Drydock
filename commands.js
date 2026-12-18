if(!floating)window.addEventListener('hashchange',()=>{
 if(location.hash==='#commands'&&typeof state!=='undefined'&&state)go('commands','All')
})
function playtestEvidence(run){
 if(!run)return ''
 const label='Two-client check · '+esc(run.reviewer)+(run.number?' · #'+run.number:'')
 if(!run.passed)return '<p class="question">'+label+' · '+esc(run.error)+'</p>'
 const frames=['host','guest'].map(role=>'<h3>'+role.toUpperCase()+'</h3><div class="qaFrames">'+
  run.views[role].map(row=>{
   const url='/qa-frames/'+run.id+'/'+role+'-'+row.step+'.png'
   return '<a href="'+url+'" target="_blank" rel="noopener"><img src="'+url+'" loading="lazy" alt="'+role+' '+row.step+'"><b>'+row.step+'</b> · '+row.players+' players</a>'
  }).join('')+'</div>').join('')
 return '<details class="qaProof"><summary>'+label+' · Passed · View 6 frames</summary><p>'+esc(run.map)+' · '+esc(run.mode)+' · '+esc(run.revision.slice(0,9))+' · '+esc(new Date(run.at).toLocaleString())+'</p>'+frames+'</details>'
}
function renderCommands(){
 const list=state.commands||[],run=state.gameRun
 const pending=state.board.filter(t=>t.qaCommand&&!list.some(c=>c.id===t.id))
 const html='<div class="line"><h2>Command library</h2><span class="spacer"></span><button class="primary" id="requestCommand">＋ Request from QA</button></div>'+
 '<p class="muted">Request a command from a QA employee. A second reviewer checks it before publication. Review scripts before copying them into PowerShell.</p>'+
  (state.windowRun?'<p role="status">'+esc(state.windowRun.reviewer)+' · '+esc(state.windowRun.message)+'</p>':'')+playtestEvidence(state.scrum.lastPlaytest)+
  (pending.length?'<h3>Requests</h3>'+pending.map(t=>'<button class="cmdRequest" data-more="'+t.id+'">#'+t.number+' · '+esc(t.title)+' · '+esc(t.qaCommand)+' · '+esc(t.stage)+'</button>').join(''):'')+
 '<div class="cmdGrid">'+list.map(c=>{
  const p=state.projects.find(x=>x.id===c.project)
  const steps=c.pair?c.code.split('\n'):[c.code]
  return '<article class="panel"><div class="line"><small>'+esc(p?.name||'Missing project')+' · '+esc(c.author)+'</small><span class="spacer"></span>'+
   (c.number?'<button data-more="'+c.id+'">Ticket #'+c.number+' ↗</button>':'')+'</div><h2>'+esc(c.title)+'</h2>'+
   '<p class="cmdNotes">'+esc(c.notes)+'</p><p class="muted">'+esc(p?.dir||'Restore this project to run commands.')+'</p>'+
   steps.map((step,i)=>'<div class="cmdStep"><div class="line"><b>'+(c.pair?['1 · Host','2 · Join in a second terminal'][i]:'PowerShell')+'</b><span class="spacer"></span><button class="tiny" data-copycmd="'+c.id+'" data-step="'+i+'">Copy</button></div><pre>'+esc(step)+'</pre></div>').join('')+
   (c.pair?'<button class="primary" data-launchcmd="'+c.id+'" '+(!state.godotReady||!p||run?.busy?'disabled':'')+'>▶ Launch two clients</button>'+
   (!state.godotReady?'<p>Set DRYDOCK_GODOT to the Godot executable and restart Drydock.</p>':''):'')+
   (c.pair&&c.project==='default'?'<button data-testcmd="'+c.id+'" '+(!state.godotReady||state.windowRun?'disabled':'')+'>Run QA check</button><p class="muted">QA launches a temporary host and guest, checks both windows, pauses and resumes, then closes the pair. Matching game reviews run this automatically.</p>':'')+
   (run?.id===c.id?'<p role="status">'+esc(run.message)+'</p>':'')+'</article>'
 }).join('')+'</div>'
 if($('#commands')._last!==html){
  $('#commands').innerHTML=html
  $('#commands')._last=html
 }
}
$('#commands').addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.id==='requestCommand'){
  const qa=state.team.filter(a=>a.department==='QA').sort((a,b)=>Number(b.name==='Pip')-Number(a.name==='Pip'))
  if(!qa.length)return toast('Add a QA employee first.')
  modal('Request a command','<form id="cmdForm"><label>QA author<select name="id">'+qa.map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('')+
   '</select></label><label>Project<select name="project">'+state.projects.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('')+
   '</select></label><label>Command name<input name="title" maxlength="95" required placeholder="Two clients · London Streets"></label>'+
   '<label>What should it do?<textarea name="goal" maxlength="1600" required placeholder="Start a local CTF host and connect a second player on this PC."></textarea></label>'+
   '<p class="muted">Creates a QA ticket in Todo. Only recognized local multiplayer pairs get a launch button. Other commands are copy-only.</p><button class="primary">Create QA ticket</button></form>')
  $('#cmdForm').onsubmit=async ev=>{
   ev.preventDefault()
   ev.submitter.disabled=true
   if(await act({action:'requestCommand',...Object.fromEntries(new FormData(ev.target))})){
    $('#modal').close();toast('Command requested · track the ticket in Commands')
   }else ev.submitter.disabled=false
  }
  return
 }
 const c=state.commands.find(c=>c.id===(b.dataset.copycmd||b.dataset.launchcmd||b.dataset.testcmd))
 if(!c)return
 if(b.dataset.copycmd){
  try{await navigator.clipboard.writeText(c.pair?c.code.split('\n')[Number(b.dataset.step)]:c.code);toast('Copied to clipboard')}
  catch{toast('Select and copy the command manually.')}
 }else{
  b.disabled=true
  if(!await act({action:b.dataset.testcmd?'testPair':'launchPair',command:c.id,code:c.code,dir:state.projects.find(p=>p.id===c.project)?.dir}))b.disabled=false
 }
})
