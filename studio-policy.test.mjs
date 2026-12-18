import test from 'node:test'
import assert from 'node:assert/strict'
import {readVerdict,questionFor,recordRating,standing,practices,contributors} from './studio-policy.mjs'

const team=['owner','planner','reviewer','peer'].map(id=>({id}))
const ticket=()=>({stage:'Done',owner:'owner',createdBy:'planner',qa:{id:'reviewer',status:'Approved',text:'Checks passed'}})
const rate=(t,stars,extra={})=>recordRating(team,t,{id:'owner',stars,previous:0,...extra})

test('only one explicit final approval with findings closes a review',()=>{
 assert.equal(readVerdict('Boundary checks passed\nQA_APPROVE').status,'Approved')
 for(const s of ['QA_APPROVE','QA_APPROVE\nfindings','mixed\nQA_HOLD\nQA_APPROVE','mixed\n**QA_APPROVE**','QA_QUESTION: Build?\nQA_APPROVE','QA_CHANGES expected\nQA_APPROVE'])
  assert.notEqual(readVerdict(s).status,'Approved')
})
test('legacy holds and direct questions surface once',()=>{
 const legacy=readVerdict('**QA_HOLD**\nNext: attach logs')
 assert.equal(legacy.status,'Needs evidence')
 assert.match(questionFor({...legacy,text:legacy.findings}),/attach logs/)
 const q=readVerdict('QA_QUESTION: Which build?\nQA_HOLD')
 assert.equal(questionFor(q),'Which build?')
 for(const update of [{retry:true},{pending:true},{status:'Approved'}])assert.equal(questionFor({...q,...update}),'')
})
test('reject invalid scores, unrelated employees and unfinished work',()=>{
 for(const score of [0,6,2.4,'5',null])assert.throws(()=>rate(ticket(),score))
 assert.throws(()=>rate(ticket(),5,{id:'peer'}))
 assert.throws(()=>rate(ticket(),5,{practice:'untrusted'}))
 assert.throws(()=>rate({...ticket(),stage:'Review'},5))
})
test('separate contributor ratings and stale edits',()=>{
 const t=ticket()
 assert.deepEqual(contributors(t),['owner','planner','reviewer'])
 for(const id of contributors(t))rate(t,4,{id})
 assert.throws(()=>rate(t,1))
 rate(t,2,{previous:t.ratings[0].at})
 assert.deepEqual(team.map(a=>standing([t],a).stars),[2,4,4,0])
})
test('repeated distinct successes reinforce a habit and edits reverse it',()=>{
 const a=ticket(),b=ticket()
 for(const t of [a,b])rate(t,5,{practice:'checks'})
 assert.deepEqual(standing([a],team[0]).lessons,[])
 assert.deepEqual(standing([a,b],team[0]).lessons,[practices.checks])
 rate(a,3,{previous:a.ratings[0].at})
 assert.deepEqual(standing([a,b],team[0]),{stars:8,rated:2,lessons:[]})
})
test('older scores count toward stars while habits age out',()=>{
 const board=Array.from({length:14},(_,at)=>({...ticket(),ratings:[{id:'owner',stars:at<2?5:3,at}]}))
 assert.deepEqual(standing(board,team[0]),{stars:46,rated:14,lessons:[]})
})
