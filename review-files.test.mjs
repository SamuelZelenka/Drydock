import {test} from 'node:test'
import assert from 'node:assert/strict'
import {webLink,documentPage,related,localFile,addLink} from './review-files.mjs'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
test('a document preview escapes embedded HTML',()=>{
 const html=documentPage('note.md','Desk','# Target\n<script>alert(1)</script>')
 assert.match(html,/<h1>Target/)
 assert.doesNotMatch(html,/<script>/)
})
test('links and references resolve only known project files',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'drydock-doc-'))
 execFileSync('git',['init','-q',dir])
 fs.writeFileSync(path.join(dir,'note.md'),'# Goal')
 const t={report:'See note.md'}
 assert.deepEqual(related(t,['note.md','other.txt']),['note.md'])
 assert.ok(localFile(dir,'note.md').full)
 assert.throws(()=>localFile(dir,'../note.md'))
 assert.throws(()=>localFile(dir,'.git/config'))
 assert.equal(webLink('javascript:alert()'),'')
 addLink(t,dir,{value:'note.md'})
 assert.throws(()=>addLink(t,dir,{value:'note.md'}))
 addLink(t,dir,{value:'https://example.com/doc'})
 assert.equal(t.reviewLinks.length,2)
})
