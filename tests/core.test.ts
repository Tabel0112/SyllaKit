import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {mkdtempSync,cpSync,rmSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {compile} from '../scripts/compile'
import {fresh,restore,serialize} from '../src/session'
import {gradeValue} from '../src/Grade'
import {chaptersOf} from '../src/model'

const dir='examples/map'
const course=compile(dir)
function changed(file:string,from:string,to:string){
  const folder=mkdtempSync(join(tmpdir(),'syllakit-'))
  try{
    cpSync(dir,folder,{recursive:true})
    const source=join(folder,file)
    const original=readFileSync(source,'utf8')
    assert.ok(original.includes(from))
    writeFileSync(source,original.replace(from,to))
    return compile(folder)
  } finally {rmSync(folder,{force:true,recursive:true})}
}
test('map answer keys agree with the original measurements',()=>{
  const q=Object.fromEntries(course.lessons.flatMap(l=>l.questions).map(q=>[q.id,q]))
  assert.equal(q.outward.answer,4*25)
  assert.equal(q.return.answer,150/30)
  assert.equal(q.route.options![q.route.answer!],'200 m')
  assert.equal(q.climb.answer,(86-70)/2)
  assert.equal(q.compare.marks,3)
})
test('gradients have correct direction, units and boundaries',()=>{
  assert.equal(gradeValue(0,400),0)
  assert.equal(gradeValue(100,50),200)
  assert.equal(gradeValue(20,200),10)
  assert.equal(gradeValue(20,400),5)
  assert.throws(()=>gradeValue(10,0))
})
test('chapter labels combine only adjacent lessons in the same group',()=>{
  const [first,last]=course.lessons
  const grouped=changed('scale.md','title:', 'chapter: Distance\ntitle:').lessons[0]
  assert.equal(grouped.chapter,'Distance')
  assert.equal(changed('course.yml','title:', 'code: MAP\ntitle:').code,'MAP')
  const second={...last,chapter:grouped.chapter}
  const list=[grouped,second,{...second,group:'Next'},first,last,second]
  const chapters=chaptersOf(list)
  assert.deepEqual(chapters.map(c=>c.lessons.length),[2,1,1,1,1])
  assert.deepEqual(chapters.flatMap(c=>c.lessons),list)
  assert.deepEqual(chapters.map(c=>c.title),['Distance','Distance',first.title,last.title,'Distance'])
  assert.throws(()=>changed('scale.md','title:', 'chapter: " "\ntitle:'))
  assert.throws(()=>changed('course.yml','title:', 'code: " "\ntitle:'))
})
for(const [file,from,to,reason] of [
  ['course.yml','1a, 1b','1a, 3c, 1b','Unmapped part'],
  ['course.yml','practice: return','practice: climb','Broken teaching'],
  ['course.yml','source: trail','source: unseen','Unknown source'],
  ['course.yml','label: "Route','url: "javascript:bad", label: "Route','Invalid'],
  ['scale.md','::lab scale','::lab unknown','Missing figure'],
  ['scale.md','[[ratio]]','[[broken]]','Unknown term'],
  ['scale.md','answer: 1\n::prompt','answer: 9\n::prompt','Invalid choices'],
  ['scale.md','id: return','id: outward','Repeated ID'],
  ['scale.md','::solution','::unknown','Incomplete question'],
  ['scale.md','answer: 100','answer: false','Invalid']
])test('rejects '+to,()=>assert.throws(()=>changed(file,from,to),new RegExp(reason,'i')))
test('raw HTML is displayed literally',()=>{
  const out=changed('scale.md','A path','</script><script>alert(1)</script>')
  assert.ok(JSON.stringify(out.lessons[0].blocks).includes('&lt;script&gt;'))
})
test('a compatible edit preserves practice, notes and progress, resets stale exam',()=>{
  const s=fresh(course)
  s.top=300
  s.notes.scale='Match units'
  s.done=['scale','removed']
  s.practice.outward={answer:'100',score:1}
  s.practice.unknown={draft:'removed'}
  s.exam.deadline=1234
  const saved=serialize(course,s)
  const out=restore({...course,revision:course.revision+1},saved)
  assert.deepEqual(out.practice,{outward:{answer:'100',score:1}})
  assert.equal(out.notes.scale,'Match units')
  assert.deepEqual(out.done,['scale'])
  assert.equal(out.exam.deadline,0)
  assert.equal(out.top,0)
  assert.equal(restore(course,saved).exam.deadline,1234)
  assert.throws(()=>restore({...course,id:'other'},saved))
  assert.throws(()=>restore({...course,revision:1},saved))
  assert.throws(()=>restore(course,'{"x":1}'))
})
test('reading preferences survive import without reviving stale or timed bookmarks',()=>{
  const s=fresh(course)
  s.revisit=['lesson:slope','task:outward','lesson:slope','task:route','lesson:removed']
  s.textSize=2
  const restored=restore(course,serialize(course,s))
  assert.deepEqual(restored.revisit,['lesson:slope','task:outward'])
  assert.equal(restored.textSize,2)
  assert.throws(()=>restore(course,serialize(course,{...s,textSize:3})))
  assert.equal(restore(course,serialize(course,fresh(course))).textSize,undefined)
})
test('teaching cues retain content and forbid unknown markers',()=>{
  const html=course.lessons.flatMap(l=>l.blocks).map(b=>'html' in b?b.html:'').join('')
  for(const kind of ['key','example','error','caution']) assert.ok(html.includes('class="cue '+kind+'"'))
  const sample=changed('scale.md','[!example] Three','[!example] [[ratio]] <em>Three</em>')
  const block=sample.lessons[0].blocks[0]
  assert.ok('html' in block && block.html.includes('data-term="ratio">ratio</button> &lt;em&gt;Three&lt;/em&gt;'))
  assert.throws(()=>changed('scale.md','[!example]','[!other]'),/Invalid teaching cue/)
})

test('table headings, inline content and cell boundaries survive compilation',()=>{
  const table='| Task | Reason |\n| --- | --- |\n| [[ratio]] | <input> |'
  const block=changed('scale.md','## Read the legend',table).lessons[0].blocks[0]
  assert.ok('html' in block && block.html.includes('<th scope="col">Task</th>') &&
    block.html.includes('data-term="ratio"') && block.html.includes('&lt;input&gt;'))
  assert.throws(()=>changed('scale.md','## Read the legend',table+'\n| extra |'),/row width/)
  assert.throws(()=>changed('scale.md','## Read the legend',table.slice(0,-1)),/table boundary/)
})
