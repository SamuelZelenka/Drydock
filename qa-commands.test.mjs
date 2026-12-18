import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'
import {mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {example,localPair,launcher} from './qa-commands.mjs'
const cwd=mkdtempSync(join(tmpdir(),'dock-qa-'))
writeFileSync(join(cwd,'project.godot'),'')
const pair=localPair(example)
function fixture(timeout){
 const children=[]
 const game=launcher((bin,args,opts)=>{
  assert.equal(opts.shell,false)
  const child=Object.assign(new EventEmitter(),{stdout:new PassThrough(),args})
  children.push(child)
  return child
 },timeout)
 const run=()=>game.launch('pair','godot',cwd,pair)
 run()
 return {game,run,children,host:children[0]}
}
test('reject arbitrary scripts, external hosts and mismatched ports',()=>{
 for(const bad of [example+'; echo x',example.replace('127.0.0.1','localhost'),example.replace('7777','7778'),example.replaceAll('7777','70000')])assert.equal(localPair(bad),null)
})
test('wait for matching host, prevent duplicates and release when both close',()=>{
 const {game,run,children,host}=fixture()
 host.stdout.write('LISTENING port=7778 map=seaside_town mode=deathmatch\nLISTEN')
 assert.equal(children.length,1)
 assert.throws(run,/Close/)
 host.stdout.write('ING port=7777 map=seaside_town mode=deathmatch\n')
 assert.equal(children.length,2)
 assert.deepEqual(children[1].args,pair.args[1])
 host.emit('exit',0)
 assert.equal(game.status().busy,true)
 children[1].emit('exit',0)
 assert.equal(game.status().busy,false)
})
test('failed host does not start client',()=>{
 const {game,host,children}=fixture()
 host.emit('exit',1)
 assert.match(game.status().message,/before listening/)
 assert.equal(children.length,1)
})
test('late readiness after timeout never launches a client',async()=>{
 const {game,host,children}=fixture(5)
 await new Promise(resolve=>setTimeout(resolve,25))
 host.stdout.write('LISTENING port=7777 map=seaside_town mode=deathmatch\n')
 assert.match(game.status().message,/did not confirm/)
 assert.equal(children.length,1)
})
