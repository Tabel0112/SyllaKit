import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {cpSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {compile} from '../scripts/compile'

test('exam review links resolve only to lessons or unique plain teaching headings',t=>{
  const dir=mkdtempSync(join(tmpdir(),'syllakit-recovery-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  cpSync('examples/map',dir,{recursive:true})
  const path=join(dir,'scale.md')
  const original=readFileSync(path,'utf8')
  function read(source:string) {
    writeFileSync(path,source)
    return compile(dir).lessons[0].questions.find(q=>q.id==='compare')!.review
  }
  const links=read(original)!
  assert.deepEqual(links.map(l=>[l.lesson,l.id,l.paragraph]),[['scale','block-0',1],['scale','block-2',0]])
  const replace=(target:string)=>original.replace('lesson: scale, heading: Reverse the trip',target)
  assert.deepEqual(read(replace('lesson: slope'))![1],{label:links[1].label,lesson:'slope'})
  assert.equal(read(replace('lesson: slope, heading: "What can the map hide?"'))![1].id,'block-2')
  assert.equal(read(original.replace('## Reverse','### Reverse'))![1].paragraph,0)
  assert.throws(()=>read(replace('lesson: missing')),/Unknown review lesson/)
  assert.throws(()=>read(replace('lesson: slope, heading: Reverse the trip')),/review heading/)
  assert.throws(()=>read(original.replace('::lab scale','## Reverse the trip\n\n::lab scale')),/review heading/)
  assert.throws(()=>read(original.replace('## Reverse the trip','## **Reverse the trip**')),/review heading/)
  assert.throws(()=>read(original.replace('## Reverse the trip','').replace('::solution','::solution\n## Reverse the trip\n')),/review heading/)
  assert.throws(()=>read(original.replace('kind: guided','kind: guided\nreview: [{lesson: scale, label: Check}]')),/Only exam/)
  assert.throws(()=>read(replace('lesson: scale, id: task-outward')),/Unrecognized key/)
})
