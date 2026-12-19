import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'
import katex from 'katex'
import type { Block, Course } from '../src/model'
import { labs } from '../src/widgets'

const label=z.string().trim().min(1)
const id=label.regex(/^[a-z][a-z0-9-]*$/).refine(x=>!(x in Object.prototype))
const count=z.int().positive()
const link=z.strictObject({label,parts:z.array(label).min(1).optional(),url:z.url({protocol:/^https?$/}).optional()})
const mapping=z.strictObject({source:id,part:label,skill:label,lesson:id,practice:id})
const diagram=z.strictObject({
  alt:label,height:count,
  paths:z.array(z.tuple([label.regex(/^[MmLlHhVvCcSsQqTtAaZz0-9., +eE-]+$/),z.enum(['ink','accent','edge','wash','shade','gold','point','open','dash'])])),
  labels:z.array(z.tuple([z.number(),z.number(),label]))
})
const manifest=z.strictObject({
  diagrams:z.record(id,diagram).optional(),
  schema:z.literal(1),id,revision:count,title:label,code:label.optional(),subtitle:label,examMinutes:count,examReference:label.optional(),
  glossary:z.record(id,label),sources:z.record(id,link),coverage:z.array(mapping).min(1),
  lessons:z.array(id).min(1)
})
const lesson=z.strictObject({title:label,group:label.optional(),chapter:label.optional(),goal:label,minutes:count,recap:label})
const item=z.strictObject({
  id,title:label,kind:z.enum(['guided','independent','exam']),
  review:z.array(z.strictObject({label,lesson:id,heading:label.optional()})).min(1).optional(),
  feedback:label.optional(),answer:z.number().optional(),options:z.array(label).min(2).optional(),
  tolerance:z.number().nonnegative().default(0),marks:z.number().positive().multipleOf(0.5).default(1)
})

export const escapeHTML=(x:string)=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function requireThat(ok:unknown,message:string):asserts ok {
  if(!ok) throw new Error(message)
}
// Highlight teaching snippets at build time. Keep plain traces and output literal.
const keywords = {
  python: new Set('and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield'.split(' ')),
  r: new Set('if else repeat while function for in next break TRUE FALSE NULL Inf NaN NA return'.split(' '))
}
function codeBlock(part:string) {
  const firstBreak=part.indexOf('\n')
  const lang=part.slice(3,firstBreak).trim().toLowerCase()
  const source=part.slice(firstBreak+1,-4)
  if(lang!=='python' && lang!=='r') return '<pre><code>'+escapeHTML(part.slice(3,-4).replace(/^\n/,''))+'</code></pre>'
  const tokens=/#.*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[a-zA-Z_][\w.]*|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[+*/=<>!%^&|:-]+|\s+|./gu
  const content=source.replace(tokens,(word:string,offset:number)=>{
    const kind=keywords[lang].has(word) ? 'keyword'
      : word.startsWith('#') ? 'comment'
      : /^['"]/.test(word) ? 'string'
      : /^(?:\d|\.\d)/.test(word) ? 'number'
      : /^[a-zA-Z_]/.test(word) && /^[ \t]*\(/.test(source.slice(offset+word.length)) ? 'call'
      : /^[+*/=<>!%^&|:-]/.test(word) ? 'operator' : ''
    const safe=escapeHTML(word)
    return kind ? '<span class="tok-'+kind+'">'+safe+'</span>' : safe
  })
  return '<pre class="syntax"><code>'+content+'</code></pre>'
}

const cues = {example:'Example', caution:'Watch for', error:'Common mistake', key:'Key idea'}
function html(text:string,terms:Record<string,string>,targets:string[]=[],diagrams:Record<string,z.infer<typeof diagram>>={},
  onHeading?:(heading:string,paragraph:number)=>void) {
  const math=(str:string,displayMode=false)=>katex.renderToString(str,{displayMode,trust:false,throwOnError:true,maxExpand:500,maxSize:12})
  function inline(s:string):string {
    const tokens=/(\[\[[^\]\n]+\]\]|\x60[^\x60\n]+\x60|\$[^$\n]+\$|\*\*[^*\n]+\*\*)/g
    return s.split(tokens).map((v,i)=>{
      if(!(i%2)) {
        requireThat(!v.includes('[[')&&!v.includes(']]'),'Malformed glossary link: '+v)
        return escapeHTML(v)
      }
      if(v.startsWith('$'))return math(v.slice(1,-1))
      if(v.startsWith('**'))return '<strong>'+inline(v.slice(2,-2))+'</strong>'
      if(v.startsWith('[[')) {
        const [key,word]=v.slice(2,-2).split('|')
        if(key.startsWith('lesson:')){
          const target=key.slice(7)
          requireThat(targets.includes(target)&&word?.trim(),'Invalid lesson link '+key)
          return '<a data-lesson="'+target+'" href="#lesson/'+target+'">'+escapeHTML(word)+'</a>'
        }
        requireThat(Object.hasOwn(terms,key),'Unknown term '+key)
        return '<button type="button" data-term="'+key+'">'+escapeHTML(word||key)+'</button>'
      }
      return '<code>'+escapeHTML(v.slice(1,-1))+'</code>'
    }).join('')
  }
  return text.trim().split(/\n\s*\n/).map((part,paragraph)=>{
    if(part.startsWith('::diagram ')){
      const key=part.slice(10).trim()
      requireThat(Object.hasOwn(diagrams,key),'Unknown diagram '+key)
      const fig=diagrams[key]
      const paths=fig.paths.map(([d,tone])=>'<path class="plot-'+tone+'" d="'+d+'"/>').join('')
      const labels=fig.labels.map(([x,y,word])=>'<text x="'+x+'" y="'+y+'">'+escapeHTML(word)+'</text>').join('')
      return '<figure class="diagram"><svg role="img" aria-label="'+escapeHTML(fig.alt)+'" viewBox="0 0 320 '+fig.height+'">'+paths+labels+'</svg></figure>'
    }
    if(part.startsWith('$$')) {
      requireThat(part.endsWith('$$')&&part.length>4,'Incomplete display math')
      return math(part.slice(2,-2),true)
    }
    if(part.startsWith('~~~')) {
      requireThat(part.endsWith('\n~~~'),'Incomplete code fence')
      return codeBlock(part)
    }
    if(part.startsWith('|')) {
      const rows=part.split('\n').map(line=>{
        requireThat(line.endsWith('|')&&line.startsWith('|'),'Missing table boundary')
        return line.slice(1,-1).split('|').map(cell=>cell.trim())
      })
      const [head,rule,...body]=rows
      requireThat(body.length>0 && head.every(Boolean) && rule.every(cell=>/^-{3,}$/.test(cell)) &&
        rows.every(row=>row.length===head.length),'Invalid table header, separator or row width')
      const cells=(row:string[],tag:'td'|'th')=>'<tr>'+row.map(cell=>
        '<'+tag+(tag==='th'?' scope="col"':'')+'>'+inline(cell)+'</'+tag+'>').join('')+'</tr>'
      return '<div class="comparison" tabindex="0"><table><thead>'+cells(head,'th')+
        '</thead><tbody>'+body.map(row=>cells(row,'td')).join('')+'</tbody></table></div>'
    }
    if(part.startsWith('### ') || part.startsWith('## ')) {
      const tag=part.startsWith('### ') ? 'h3' : 'h2'
      const title=part.slice(part.indexOf(' ')+1)
      const content=inline(title)
      if(!title.includes('\n') && content===escapeHTML(title)) onHeading?.(title.trim(),paragraph)
      return '<'+tag+'>'+content+'</'+tag+'>'
    }
    if(part.startsWith('> [!')) {
      const cue = /^> \[!([a-z]+)\]\s+([\s\S]+)$/.exec(part)
      requireThat(cue && Object.hasOwn(cues,cue[1]) && cue[2].trim(),'Invalid teaching cue')
      const kind = cue[1] as keyof typeof cues
      return '<blockquote class="cue '+kind+'"><b>'+cues[kind]+'</b>'+inline(cue[2])+'</blockquote>'
    }
    if(part.startsWith('> '))return '<blockquote>'+inline(part.slice(2))+'</blockquote>'
    if(part.startsWith('- '))return '<ul>'+part.slice(2).split('\n- ').map(t=>'<li>'+inline(t)+'</li>').join('')+'</ul>'
    requireThat(!/^::/m.test(part),'Unexpected directive '+part)
    return '<p>'+inline(part)+'</p>'
  }).join('\n')
}
export function compile(dir:string):Course {
  const read=(name:string)=>readFileSync(join(dir,name),'utf8').replaceAll('\r\n','\n').trim()
  const data=manifest.parse(parse(read('course.yml'),{maxAliasCount:0}))
  const ids=new Set<string>()
  function claim(key:string){requireThat(!ids.has(key),'Repeated ID '+key);ids.add(key)}
  const {diagrams,...settings}=data
  const render=(s:string)=>html(s,data.glossary,[],diagrams)
  const headings:{lesson:string,heading:string,id:string,paragraph:number}[]=[]
  const lessons=data.lessons.map(key=>{
    claim(key)
    const [head,...qs]=read(key+'.md').split(/^::question *$/m)
    const segments=head.split(/^--- *$/m)
    requireThat(segments.length===3&&!segments[0].trim(),'Expected lesson front matter in '+key)
    const meta=lesson.parse(parse(segments[1],{maxAliasCount:0}))
    const blocks:Block[]=[]
    for (const part of segments[2].split(/^(::lab .+)$/m)){
      if(!part.trim())continue
      if(part.startsWith('::lab ')){
        const widget=part.slice(6).trim()
        requireThat(Object.hasOwn(labs,widget),'Missing figure or lab '+widget)
        blocks.push({widget})
      }else {
        const id='block-'+blocks.length
        blocks.push({html:html(part,data.glossary,data.lessons,diagrams,
          (heading,paragraph)=>headings.push({lesson:key,heading,id,paragraph}))})
      }
    }
    requireThat(blocks.some(b=>'html' in b),'Missing teaching in '+key)
    const questions=qs.map(chunk=>{
      const [settings,rest,...other]=chunk.split(/^::prompt *$/m)
      requireThat(rest&&!other.length,'One ::prompt required in '+key)
      const q=item.parse(parse(settings,{maxAliasCount:0}))
      claim(q.id)
      requireThat(q.answer!==undefined||Number.isInteger(q.marks),'Written marks must be whole numbers')
      const parts=rest.split(/^::solution *$/m)
      const task=parts[0].split(/^::hint *$/m)
      requireThat(parts.length===2&&parts[1].trim()&&task.length<=2&&task[0].trim()&&(q.kind!=='guided'||task[1]?.trim()),'Incomplete question '+q.id)
      if(q.options)requireThat(new Set(q.options).size===q.options.length && q.answer!==undefined&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length&&!q.tolerance,'Invalid choices '+q.id)
      return {...q,prompt:render(task[0]),hint:task[1]?.trim()?render(task[1]):'',solution:render(parts[1])}
    })
    return {id:key,...meta,blocks,recap:render(meta.recap),questions}
  })
  const qs=lessons.flatMap(l=>l.questions)
  requireThat(qs.some(q=>q.kind==='exam'),'Missing mock')
  // Resolve after all lessons have been compiled so forward links work too.
  for(const q of qs) if(q.review) {
    requireThat(q.kind==='exam','Only exam questions can have review links: '+q.id)
    q.review=q.review.map(target=>{
      requireThat(data.lessons.includes(target.lesson),'Unknown review lesson '+target.lesson+' in '+q.id)
      if(!target.heading) return target
      const matches=headings.filter(h=>h.lesson===target.lesson && h.heading===target.heading)
      requireThat(matches.length===1,'Expected one plain review heading "'+target.heading+'" in '+target.lesson+' for '+q.id)
      return {...target,...matches[0]}
    })
  }
  for(const row of data.coverage)
    requireThat(Object.hasOwn(data.sources,row.source),'Unknown source '+row.source)
  for (const [source, info] of Object.entries(data.sources)) {
    const linked=data.coverage.filter(c=>c.source===source)
    requireThat(linked.length,'Unmapped source '+source)
    if(info.parts) {
      for(const part of info.parts) requireThat(linked.some(c=>c.part===part),'Unmapped part '+source+' '+part)
      for(const row of linked) requireThat(info.parts.includes(row.part),'Unlisted part '+source+' '+row.part)
    }
  }
  for(const row of data.coverage){
    const l=lessons.find(l=>l.id===row.lesson)
    requireThat(l?.questions.some(q=>q.id===row.practice),'Broken teaching or practice link '+row.practice)
  }
  for(const q of qs) requireThat(data.coverage.some(c=>c.practice===q.id),'Unmapped question '+q.id)
  for(const l of lessons) requireThat(l.questions.some(q=>q.kind!=='exam'),'Missing practice '+l.id)
  const examReference=data.examReference ? html(data.examReference,{}) : undefined
  return {...settings,examReference,lessons}
}
