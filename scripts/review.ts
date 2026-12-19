import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {z} from 'zod'

const label=z.string().regex(/\S/)
const mapping=z.strictObject({source:label,part:label,skill:label,lesson:label,practice:label})
const course=z.object({coverage:z.array(mapping).min(1)})
const opinion=z.strictObject({
  status:z.enum(['unverified','passed','failed','inapplicable']),
  reviewer:z.string(),location:z.string(),evidence:z.string()
})
const record=z.strictObject({
  htmlSha256:z.string().regex(/^[a-f0-9]{64}$/),
  rows:z.array(z.strictObject({
    ...mapping.shape,...opinion.shape,risk:z.union([z.literal(''),label]),second:opinion.optional()
  }))
})

// A part can be taught or practised more than once. Match the complete mapping.
function key({source,part,skill,lesson,practice}:z.infer<typeof mapping>){
  return JSON.stringify([source,part,skill,lesson,practice])
}

function inspect({status,reviewer,location,evidence}:z.infer<typeof opinion>){
  const issues:string[]=[]
  if(status==='failed'||status==='unverified') issues.push(status)
  if(!reviewer.trim()) issues.push('missing reviewer')
  if(!location.trim()) issues.push('missing location')
  if(!evidence.trim()) issues.push('missing evidence')
  return issues
}

function frozen(htmlPath:string){
  const bytes=readFileSync(htmlPath)
  // Read only the inert data block emitted by build.ts. Never run the reader.
  const parts=bytes.toString('utf8').split('<script id="course" type="application/json">')
  const end=parts[1]?.indexOf('</script>')
  if(parts.length!==2||end<0)
    throw new Error('Expected one embedded SyllaKit course JSON block')
  let data:unknown
  try{data=JSON.parse(parts[1].slice(0,end))}
  catch{throw new Error('Invalid embedded course JSON')}
  return {bytes,data,before:parts[0],after:parts[1].slice(end)}
}

// Validate the IDs we print and keep every field, including future additions.
const id=z.string().regex(/^[a-z][a-z0-9-]*$/)
const guide=z.looseObject({
  schema:z.literal(1),id,revision:z.int().positive(),...course.shape,
  lessons:z.array(z.looseObject({
    id,blocks:z.array(z.union([z.looseObject({html:z.string()}),z.looseObject({widget:id})])).min(1),
    questions:z.array(z.looseObject({
      id,review:z.array(z.looseObject({lesson:id})).optional()
    })).min(1)
  })).min(1)
})

function snapshot(path:string){
  const file=frozen(path)
  const parsed=guide.safeParse(file.data)
  if(!parsed.success) throw new Error('Expected a compiled SyllaKit guide for comparison')
  const {lessons,coverage,revision,...shared}=parsed.data
  const items=new Map<string,{kind:string,index:number,value:Record<string,unknown>}>()
  const rows=new Map<string,string[]>()
  const links:number[][]=[]
  const positions=new Map(lessons.map((lesson,i)=>[lesson.id,i]))
  function add(kind:string,key:string,index:number,value:Record<string,unknown>){
    if(items.has(key)) throw new Error('Duplicate lesson or question ID')
    items.set(key,{kind,index,value})
  }
  lessons.forEach(({questions,...teaching},i)=>{
    add('Lesson',teaching.id,i,{...teaching,position:i})
    const targets=teaching.blocks.flatMap(block=>typeof block.html==='string'
      ? Array.from(block.html.matchAll(/data-lesson="([^"]+)"/g),match=>match[1]) : [])
    questions.forEach((question,order)=>{
      const mapped:string[]=[]
      rows.set(question.id,mapped)
      add('Question',question.id,i,{...question,order,coverage:mapped})
      for(const link of question.review??[]) targets.push(link.lesson)
    })
    links.push(targets.map(target=>{
      const position=positions.get(target)
      if(position===undefined) throw new Error('Broken lesson reference')
      return position
    }))
  })
  for(const row of coverage){
    const mapped=rows.get(row.practice)
    if(!mapped||items.get(row.practice)?.index!==positions.get(row.lesson))
      throw new Error('Broken coverage reference')
    mapped.push(key(row))
  }
  for(const mapped of rows.values()){
    if(!mapped.length||new Set(mapped).size!==mapped.length) throw new Error('Missing or duplicate coverage')
  }
  return {...file,revision,shared,items,links,lessons,coverage}
}

function diff(oldPath:string,newPath:string){
  const old=snapshot(oldPath), next=snapshot(newPath)
  const lines=['Review suggestions only. Verify original sources and dependencies separately.']
  if(old.bytes.equals(next.bytes)) return [...lines,'Identical HTML bytes.'].join('\n')
  lines.push('HTML changed. Initialize a new review map.')
  if(old.revision!==next.revision) lines.push('Revision changed.')
  let start=Infinity
  if(old.before!==next.before||old.after!==next.after){
    lines.push('HTML outside course data changed. Recheck rendering and interactions.')
    start=0
  }
  if(JSON.stringify(old.shared)!==JSON.stringify(next.shared)){
    lines.push('Shared course data changed.')
    start=0
  }
  for(const key of new Set([...old.items.keys(),...next.items.keys()])){
    const a=old.items.get(key), b=next.items.get(key)
    if(a?.kind===b?.kind&&JSON.stringify(a?.value)===JSON.stringify(b?.value)) continue
    start=Math.min(start,a?.index??Infinity,b?.index??Infinity)
    if(!b||!a||a.kind!==b.kind){
      if(a) lines.push(`${a.kind} removed: ${key}`)
      if(b) lines.push(`${b.kind} added: ${key}`)
      continue
    }
    const fields=['blocks','recap','position','kind','prompt','solution','hint','review','options','answer','tolerance','marks','feedback','order','coverage']
      .filter(field=>JSON.stringify(a.value[field])!==JSON.stringify(b.value[field]))
    lines.push(`${a.kind} changed: ${key} (${fields.join(', ')||'other fields'})`)
  }
  if(start===Infinity&&(old.revision===next.revision||JSON.stringify(old.coverage)!==JSON.stringify(next.coverage))){
    lines.push('Could not localize the difference. Recheck the whole guide.')
    start=0
  }
  // Later lessons may rely on earlier ones. Follow forward references in both
  // builds as well, including links to material that has since been removed.
  for(let i=Math.min(start,Math.max(old.links.length,next.links.length))-1;i>=0;i--){
    if([...(old.links[i]??[]),...(next.links[i]??[])].some(target=>target>=start)) start=i
  }
  const scope=next.lessons.slice(start).map(lesson=>lesson.id)
  lines.push(scope.length?'Potentially affected lessons: '+scope.join(', '):'No additional lessons identified. Check changes manually.')
  return lines.join('\n')
}

export function review(args:string[]){
  const [action,htmlPath,mapPath]=args
  if(args.length!==3||!['init','check','diff'].includes(action))
    throw new Error('Usage: npm run review -- init|check <frozen.html> <private.json> or diff <old.html> <new.html>')
  if(action==='diff') return diff(htmlPath,mapPath)
  const {bytes,data}=frozen(htmlPath)
  const htmlSha256=createHash('sha256').update(bytes).digest('hex')
  const {coverage}=course.parse(data)
  const expected=new Set(coverage.map(key))
  if(expected.size!==coverage.length) throw new Error('Duplicate coverage in frozen HTML')

  if(action==='init'){
    const rows=coverage.map(row=>({...row,status:'unverified',reviewer:'',location:'',evidence:'',risk:''}))
    mkdirSync(dirname(mapPath),{recursive:true,mode:0o700})
    writeFileSync(mapPath,JSON.stringify({htmlSha256,rows},null,2)+'\n',{flag:'wx',mode:0o600})
    return `Created ${mapPath} with ${rows.length} unverified rows`
  }

  const map=record.parse(JSON.parse(readFileSync(mapPath,'utf8')))
  if(map.htmlSha256!==htmlSha256) throw new Error('Stale review map. Initialize a new file for this HTML.')
  const counts={passed:0,inapplicable:0,failed:0,unverified:0,incomplete:0}
  const errors:{priority:number,message:string}[]=[]
  const seen=new Set<string>()
  for(const row of map.rows){
    const id=key(row)
    if(seen.has(id)) throw new Error('Duplicate review row '+id)
    if(!expected.delete(id)) throw new Error('Unexpected or altered review row '+id)
    seen.add(id)
    const issues=inspect(row)
    const second=row.second
    if(row.risk&&!second) issues.push('risk requires a second opinion')
    if(second){
      issues.push(...inspect(second).map(issue=>'second opinion: '+issue))
      if(second.reviewer.trim().toLowerCase()===row.reviewer.trim().toLowerCase())
        issues.push('second opinion requires a different reviewer')
      if(second.status!==row.status) issues.push('reviewers disagree')
    }
    if(issues.length){
      // Don't bury findings behind untouched rows in a partial review.
      const failed=row.status==='failed'||second?.status==='failed'
      const untouched=row.status==='unverified'&&!row.risk&&!second&&!row.reviewer&&!row.location&&!row.evidence
      const priority=failed?0:untouched?2:1
      errors.push({priority,message:`${row.source} ${row.part} (${row.practice}): ${issues.join(', ')}`})
      if(row.status==='failed'||row.status==='unverified') counts[row.status]++
      else counts.incomplete++
    }else counts[row.status]++
  }
  if(expected.size) throw new Error(`Missing ${expected.size} review row(s), starting with ${expected.keys().next().value}`)
  const totals=Object.entries(counts).map(([name,count])=>count+' '+name).join(', ')
  const summary=`Coverage review (${coverage.length} rows): ${totals}, ${errors.length} outstanding`
  if(errors.length){
    const details=errors.sort((a,b)=>a.priority-b.priority).slice(0,8).map(error=>error.message)
    throw new Error([summary,...details].join('\n'))
  }
  return summary
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{console.log(review(process.argv.slice(2)))}
  catch(error){
    if(error instanceof z.ZodError){
      for(const issue of error.issues.slice(0,8)) console.error(issue.path.join('.'),issue.message)
    }else console.error(error instanceof Error?error.message:error)
    process.exitCode=1
  }
}
