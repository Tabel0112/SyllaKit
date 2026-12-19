import {test,type TestContext} from 'node:test'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {review} from '../scripts/review'

const part={source:'field',part:'1a',skill:'Convert distance',lesson:'scale',practice:'outward'}
const coverage=[part,{...part,practice:'return'}]
const pass={status:'passed',reviewer:'Alex',location:'Scale §2',evidence:'Both distances use metres.'}
const second={...pass,reviewer:'Lee',location:'Scale §3',evidence:'The reverse conversion restores the input.'}
function page(rows=coverage){
  return `<script id="course" type="application/json">${JSON.stringify({coverage:rows})}</script>
    <script>throw new Error("never execute")</script>`
}
function fixture(t:TestContext,rows=coverage){
  const dir=mkdtempSync(join(tmpdir(),'syllakit-review-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const html=join(dir,'guide.html')
  const path=join(dir,'private','review.json')
  writeFileSync(html,page(rows))
  const init=()=>review(['init',html,path])
  init()
  const original=JSON.parse(readFileSync(path,'utf8'))
  function check(rows:unknown[]=original.rows){
    writeFileSync(path,JSON.stringify({...original,rows}))
    return review(['check',html,path])
  }
  return {html,init,original,check}
}

test('init freezes exact bytes, starts unverified and refuses to overwrite',t=>{
  const {html,init,original,check}=fixture(t)
  assert.deepEqual(original,{
    htmlSha256:createHash('sha256').update(page()).digest('hex'),
    rows:coverage.map(row=>({...row,status:'unverified',reviewer:'',location:'',evidence:'',risk:''}))
  })
  assert.throws(init,/EEXIST/)
  assert.throws(check,/2 unverified.*2 outstanding/)
  writeFileSync(html,page()+' ')
  assert.throws(check,/Stale/)
  for(const source of ['',page()+page(),page([]),page([part,part])]){
    writeFileSync(html,source)
    assert.throws(check,/embedded|coverage/)
  }
})

test('review matches each full mapping exactly once in any order',t=>{
  const {check}=fixture(t)
  const [one,two]=coverage.map(row=>({...row,...pass,risk:''}))
  assert.match(check([two,one]),/2 passed.*0 outstanding/)
  assert.throws(()=>check([one]),/Missing 1/)
  assert.throws(()=>check([one,one]),/Duplicate/)
  assert.throws(()=>check([one,two,{...two,part:'B'}]),/Unexpected/)
  for(const field of Object.keys(part))
    assert.throws(()=>check([one,{...two,[field]:'changed'}]),/altered/)
  assert.throws(()=>check([one,{...two,status:'approved'}]),/status/)
  assert.throws(()=>check([one,{...two,extra:true}]),/extra/)
})

test('partial reviews count only documented decisions and block open rows',t=>{
  const {check,original}=fixture(t)
  const one={...part,...pass,risk:''}
  const two={...coverage[1],...pass,risk:'',status:'inapplicable'}
  assert.match(check([one,two]),/1 passed, 1 inapplicable.*0 outstanding/)
  assert.throws(()=>check([one,original.rows[1]]),/1 passed.*1 unverified.*1 outstanding/)
  for(const status of ['failed','unverified'])
    assert.throws(()=>check([one,{...two,status}]),new RegExp('1 '+status+'.*1 outstanding'))
  for(const field of ['reviewer','location','evidence']){
    assert.throws(()=>check([{...one,[field]:' '},two]),/0 passed.*1 incomplete/)
    assert.throws(()=>check([one,{...two,[field]:' '}]),/0 inapplicable.*1 incomplete/)
  }
})

test('risk requires a distinct, documented, agreeing second opinion',t=>{
  const {check}=fixture(t)
  const one={...part,...pass,risk:'unit conversion'}
  const two={...coverage[1],...pass,risk:''}
  assert.throws(()=>check([one,two]),/requires a second opinion/)
  assert.match(check([{...one,second},two]),/2 passed.*0 outstanding/)
  for(const field of ['reviewer','location','evidence'])
    assert.throws(()=>check([{...one,second:{...second,[field]:' '}},two]),/second opinion: missing/)
  assert.throws(()=>check([{...one,second:{...second,reviewer:' ALEX '}},two]),/different reviewer/)
  for(const status of ['failed','unverified','inapplicable'])
    assert.throws(()=>check([{...one,second:{...second,status}},two]),/disagree/)
  assert.throws(()=>check([{...one,second:{...second,status:'done'}},two]),/status/)
})

test('bounded diagnostics surface failures and missing opinions before untouched rows',t=>{
  const {check,original}=fixture(t,Array.from({length:12},(_,i)=>({...part,practice:'q'+i})))
  Object.assign(original.rows[10],pass,{risk:'unit conversion'})
  Object.assign(original.rows[11],pass,{status:'failed'})
  assert.throws(check,(error:Error)=>{
    const lines=error.message.split('\n')
    assert.equal(lines.length,9)
    assert.match(lines[0],/12 outstanding/)
    assert.match(lines[1],/q11.*failed/)
    assert.match(lines[2],/q10.*second opinion/)
    return true
  })
})

function comparison(t:TestContext){
  const dir=mkdtempSync(join(tmpdir(),'syllakit-diff-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const oldPath=join(dir,'old.html'),newPath=join(dir,'new.html')
  const ids=['intro','scale','slope','trail']
  const old={
    schema:1,id:'map',revision:1,glossary:{run:'Private definition'},
    lessons:ids.map(id=>({
      id,blocks:[{html:'Private teaching'}],
      questions:[{id:'q-'+id,prompt:'Private prompt',answer:7,marks:1,review:[] as {lesson:string}[]}]
    })),
    coverage:ids.map(lesson=>({...part,lesson,practice:'q-'+lesson}))
  }
  const next=structuredClone(old)
  const render=(data:unknown)=>`<script id="course" type="application/json">${JSON.stringify(data)}</script>
    <script>throw new Error("never execute")</script>`
  function diff(before=render(old),after=render(next)){
    writeFileSync(oldPath,before)
    writeFileSync(newPath,after)
    const report=review(['diff',oldPath,newPath])
    assert.equal(readFileSync(oldPath,'utf8'),before)
    assert.equal(readFileSync(newPath,'utf8'),after)
    assert.doesNotMatch(report,/Private|passed|never execute/)
    return report
  }
  return {old,next,render,diff}
}

test('diff distinguishes byte identity, revision, reader and shared changes',t=>{
  const {old,next,render,diff}=comparison(t)
  assert.match(diff(),/Identical HTML bytes/)
  assert.match(diff(render(old),render(old).replace('{"schema"', '{ "schema"')),/whole guide/)
  next.revision++
  assert.match(diff(),/new review map[\s\S]*Revision changed/)
  assert.doesNotMatch(diff(),/Identical|Lesson changed|Question changed/)
  assert.match(diff(render(old),render(old)+' '),/outside course data[\s\S]*affected lessons: intro, scale, slope, trail/)
  next.glossary.run='Private correction'
  assert.match(diff(),/Shared course data changed[\s\S]*affected lessons: intro, scale, slope, trail/)
})

test('diff follows changed teaching through later lessons and explicit forward links',t=>{
  const {old,next,diff}=comparison(t)
  next.lessons[2].blocks[0].html='<svg>Private diagram</svg>'
  assert.match(diff(),/Lesson changed: slope \(blocks\)\nPotentially affected lessons: slope, trail/)
  assert.doesNotMatch(diff(),/Question changed/)
  for(const guide of [old,next]){
    guide.lessons[1].questions[0].review.push({lesson:'trail'})
    guide.lessons[0].blocks[0].html='<a data-lesson="scale">Private link</a>'
  }
  assert.match(diff(),/affected lessons: intro, scale, slope, trail/)
})

test('diff names changed grading and coverage fields without revealing answers',t=>{
  const {next,diff}=comparison(t)
  Object.assign(next.lessons[1].questions[0],{answer:12345,marks:3})
  next.coverage[1].skill='Private skill'
  assert.match(diff(),/Question changed: q-scale \(answer, marks, coverage\)\nPotentially affected lessons: scale, slope, trail/)
  assert.doesNotMatch(diff(),/12345|prompt/)
})

test('diff handles reordering, removed IDs and replacements',t=>{
  const {next,diff}=comparison(t)
  next.lessons.splice(1,2,next.lessons[2],next.lessons[1])
  assert.match(diff(),/Lesson changed: slope \(position\)[\s\S]*affected lessons: slope, scale, trail/)
  assert.doesNotMatch(diff(),/Question changed/)
  next.lessons[3].questions[0].id=next.coverage[3].practice='final'
  next.lessons.splice(2,1)
  next.coverage.splice(1,1)
  const report=diff()
  assert.match(report,/Lesson removed: scale\nQuestion removed: q-scale/)
  assert.match(report,/Question removed: q-trail\nQuestion added: final/)
})

test('diff rejects ambiguous data and malformed JSON without quoting its contents',t=>{
  const {old,next,diff,render}=comparison(t)
  assert.throws(()=>diff('missing'),/embedded/)
  assert.throws(()=>diff(render(old)+render(old)),/embedded/)
  assert.throws(()=>diff(render(old).replace('"map"','Private')),/^Error: Invalid embedded course JSON$/)
  next.coverage[0].practice='q-scale'
  assert.throws(()=>diff(),/coverage/)
  next.lessons[1].id='intro'
  assert.throws(()=>diff(),/Duplicate/)
  next.lessons[1].id='Private teaching'
  assert.throws(()=>diff(),/^Error: Expected a compiled/)
})
