import {Fragment, useLayoutEffect, useRef, useState} from 'react'
import type {ReactNode} from 'react'
import type {Chapter, Course, Lesson} from './model'
import {restore, serialize, type Session} from './session'

export type Destination = {lesson:string, id?:string, paragraph?:number}
type Visit = (target:Destination)=>void
interface Tools {
  course:Course
  state:Session
  visit:Visit
  replace:(loaded:Session)=>void
}

export function Panel({title,close,children}:{title:string,close:()=>void,children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLInputElement>('input[type=search]')?.focus()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} aria-labelledby="panel-title" onCancel={close}>
    <div className="panel-head">
      <h2 id="panel-title">{title}</h2>
      <button className="light" onClick={close}>Close</button>
    </div>
    {children}
  </dialog>
}

function Transfer({course,state,replace}:Omit<Tools,'visit'>) {
  const [candidate,setCandidate] = useState<Session>()
  const [error,setError] = useState('')
  function download() {
    const blob = new Blob([serialize(course,state)],{type:'application/json'})
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = course.id+'-progress.json'
    link.click()
    window.setTimeout(()=>URL.revokeObjectURL(link.href),10000)
  }
  async function read(file:File|undefined) {
    setCandidate(undefined)
    setError('')
    if (!file) return
    try {
      if (file.size>5*1024*1024) throw Error()
      const next = restore(course,await file.text())
      if (next.exam.deadline) throw Error()
      setCandidate(next)
    } catch {
      setError('Choose a valid progress file for this course, up to 5 MB, without a running exam.')
    }
  }
  return <details>
    <summary>Save or restore progress</summary>
    <p>This file includes your personal notes and answers. Keep it private.</p>
    <button onClick={download}>Export progress</button>
    <label>Import progress
      <input type="file" accept=".json,application/json" onChange={e=>read(e.target.files?.[0])}/>
    </label>
    {error && <p role="alert" className="warning">{error}</p>}
    {candidate && <div className="warning">
      <p>This backup contains {candidate.done.length} completed lessons. Restoring it replaces all current notes, answers and progress. Export your current progress first if you want to keep it.</p>
      <button onClick={()=>replace(candidate)}>Replace current progress</button>
    </div>}
  </details>
}

type Hit = Destination & {title:string,text:string,heading?:string}
const indexes = new WeakMap<Course,Hit[]>()
function searchIndex(course:Course) {
  const existing = indexes.get(course)
  if (existing) return existing
  const hits:Hit[] = []
  const parser = new DOMParser()
  for (const l of course.lessons) {
    const chapter = {lesson:l.id,title:l.title}
    hits.push({...chapter,text:[l.chapter,l.title,l.goal].filter(Boolean).join(' · ')})
    l.blocks.forEach((block,i)=>{
      if (!('html' in block)) return
      const body = parser.parseFromString(block.html,'text/html').body
      body.querySelectorAll('.katex-html,annotation').forEach(node=>node.remove())
      Array.from(body.children).forEach((part,paragraph)=>{
        const terms = Array.from(part.querySelectorAll<HTMLButtonElement>('[data-term]'),button=>{
          const term = button.dataset.term!
          return term+' · '+course.glossary[term]
        })
        const text = [part.textContent,...terms].join(' ').trim()
        const heading = part.matches('h2,h3') ? part.textContent?.trim() : undefined
        hits.push({...chapter,id:'block-'+i,paragraph,text,heading})
      })
    })
    for (const q of l.questions) if (q.kind!=='exam') {
      const text = q.title+' · '+parser.parseFromString(q.prompt,'text/html').body.textContent
      hits.push({...chapter,id:'task-'+q.id,text})
    }
  }
  indexes.set(course,hits)
  return hits
}

function Sources({course,state,visit}:Omit<Tools,'replace'>) {
  const hidden=new Set(state.exam.finished ? [] : course.lessons.flatMap(l=>l.questions.filter(q=>q.kind==='exam').map(q=>q.id)))
  return <details id="sources"><summary>Sources and coverage</summary>
    {hidden.size>0 && <p>Timed question details appear after submission.</p>}
    {Object.entries(course.sources).map(([id,source])=>{
      const rows=course.coverage.filter(row=>row.source===id && !hidden.has(row.practice))
      const links=rows.map((row,i)=>{
        const lesson=course.lessons.find(l=>l.id===row.lesson)!
        const q=lesson.questions.find(x=>x.id===row.practice)!
        return <div key={i} className="mapping">
          <span>{row.part} · {row.skill}</span>
          <button className="text-link" onClick={()=>visit({lesson:lesson.id,id:q.kind==='exam'?'lesson':'task-'+q.id})}>{lesson.title} · {q.title}</button>
        </div>
      })
      return <div key={id}>
      <h3>{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label} ↗</a> : source.label}</h3>
      {rows.length>8 ? <details><summary>Show {rows.length} connections to practice</summary>{links}</details> : links}
    </div>})}
  </details>
}

export function Contents({course,state,visit,replace,chapters}:Tools & {chapters:Chapter[]}) {
  const [query,setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const hits = searchIndex(course)
  // Prefer whole words (e.g. a short acronym) over incidental substrings.
  const results = needle ? hits.flatMap(item=>{
    const text = item.text.toLowerCase()
    const first = text.indexOf(needle)
    if (first<0) return []
    const word = (s:string)=>/[\p{L}\p{N}_]/u.test(s)
    for(let at=first;at>=0;at=text.indexOf(needle,at+1)){
      if(!word(text.charAt(at-1)) && !word(text.charAt(at+needle.length)))
        return [{...item,at,rank:item.heading || (!item.id && item.title.toLowerCase().includes(needle)) ? 0 : 1}]
    }
    return [{...item,at:first,rank:2}]
  }).sort((a,b)=>a.rank-b.rank) : []
  const headings = hits.filter(hit=>hit.heading)
  return <>
    <input type="search" aria-label="Search lessons" placeholder="Search lessons, terms and practice" value={query} onChange={e=>setQuery(e.target.value)}/>
    {needle ? <>
      <p role="status">{results.length} {results.length===1?'match':'matches'}</p>
      {results.map((result,i)=>{
        const at = result.at
        const start = Math.max(0,at-46)
        return <button className="chapter" key={i} onClick={()=>visit(result)}>
          {result.title}
          <span>{start?'…':''}{result.text.slice(start,at)}<mark>{result.text.slice(at,at+needle.length)}</mark>{result.text.slice(at+needle.length,at+needle.length+85)}</span>
        </button>
      })}
    </> : <>
      <p><strong>{course.title}</strong> · {course.subtitle}</p>
      <p className="muted">{state.done.length} of {course.lessons.length} lessons complete</p>
      <button className="text-link notes-link" onClick={()=>visit({lesson:state.lesson,id:'notes'})}>Open lesson notes</button>
      {chapters.map(({title,group,lessons},i)=><Fragment key={lessons[0].id}>
        {group && group!==chapters[i-1]?.group && <h3>{group}</h3>}
        {lessons[0].chapter && <strong>{i+1}. {title}</strong>}
        {lessons.map((l,j)=>{
          const sections = headings.filter(hit=>hit.lesson===l.id)
          return <Fragment key={l.id}>
            <button className="chapter" data-lesson={l.id}
              aria-current={state.lesson===l.id ? 'page' : undefined} onClick={()=>visit({lesson:l.id})}>
              {lessons.length>1 ? (i+1)+'.'+(j+1)+' ' : l.chapter ? '' : (i+1)+'. '}{l.title}
              <span>{l.minutes} min{state.revisit?.includes('lesson:'+l.id)?' · ★ Revisit':''}{state.done.includes(l.id)?' · Complete':''}{state.notes[l.id]?.trim()?' · Notes saved':''}</span>
            </button>
            {!!sections.length && <details className="outline">
              <summary>Sections<span className="sr"> in {l.title}</span></summary>
              {sections.map((section,k)=><button key={k} className="text-link" onClick={()=>visit(section)}>{section.heading}</button>)}
            </details>}
          </Fragment>
        })}
      </Fragment>)}
      <Sources course={course} state={state} visit={visit}/>
      <Transfer course={course} state={state} replace={replace}/>
    </>}
  </>
}

type Shortcut = 'Contents'|'Review'|'Revisit'
export type StudyPanel = Shortcut|'Guided'|'Solo'|'Quick review'

type ShelfProps = Omit<Tools,'replace'> & {
  chapters:Chapter[]
  open:(panel:Shortcut)=>void
  enter?:()=>void
  close?:()=>void
}
export function Bookshelf({course,chapters,state,visit,open,enter,close}:ShelfProps) {
  const list = useRef<HTMLElement>(null)
  const drawer = useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{
    const dialog = drawer.current
    dialog?.showModal()
    return ()=>dialog?.close()
  },[])
  useLayoutEffect(()=>{
    const box = list.current!
    const current = box.querySelector<HTMLElement>('[aria-current]')
    if (!current) return
    if (drawer.current) current.focus({preventScroll:true})
    const offset = current.getBoundingClientRect().top-box.getBoundingClientRect().top
    if (offset<0 || offset+current.offsetHeight>box.clientHeight)
      box.scrollTop += offset-box.clientHeight/2
  },[state.lesson])
  const count = state.revisit?.length
  const rail = <aside ref={list} id="chapters" aria-label="Course lessons">
    <div className="book-title">
      <svg aria-hidden="true" width="30" height="32" viewBox="0 0 30 32">
        <path fill="#a3d7c0" d="M1 7q9 0 13 4v18Q10 25 1 25z"/>
        <path fill="#73b79e" d="M29 7q-9 0-13 4v18q4-4 13-4z"/>
        <path fill="#ffd191" d="M15 0q0 5-5 5 5 0 5 5 0-5 5-5-5 0-5-5"/>
      </svg>
      <strong title={course.title}>{course.code ?? course.title}</strong>
      {close && <button aria-label="Close chapter list" onClick={close}>×</button>}
    </div>
    <small>{state.done.length} of {course.lessons.length} lessons complete</small>
    <progress value={state.done.length} max={course.lessons.length} aria-label="Lesson progress"/>
    <div className="shortcuts">
      <button aria-haspopup="dialog" onClick={()=>open('Contents')}>Contents</button>
      <button aria-label="Revisit" aria-description={count ? count+' marked' : undefined}
        aria-haspopup="dialog" onClick={()=>open('Revisit')}>Revisit {!!count && <span>{count}</span>}</button>
      <button aria-haspopup="dialog" onClick={()=>open('Review')}>Review</button>
      {enter && <button className="timed" onClick={enter}>Timed check</button>}
    </div>
    <div className="shelf">
      {chapters.map(({title,group,lessons},i)=>{
        const active = lessons.some(l=>l.id===state.lesson)
        const complete = lessons.every(l=>state.done.includes(l.id))
        const marked = lessons.some(l=>state.revisit?.includes('lesson:'+l.id))
        return <Fragment key={lessons[0].id}>
          {group && group!==chapters[i-1]?.group && <div className="group">{group}</div>}
          <button aria-current={active?'page':undefined} onClick={()=>visit({lesson:lessons[0].id})}>
            <span>{String(i+1).padStart(2,'0')}</span>{title}
            {complete && <b aria-label="Completed">✓</b>}
            {marked && <b aria-label="Marked for review">★</b>}
          </button>
        </Fragment>
      })}
    </div>
  </aside>
  return close ? <dialog className="drawer" ref={drawer} aria-label="Chapter list" onCancel={close}
    onClick={event=>{if(event.target===event.currentTarget) close()}}>{rail}</dialog> : rail
}

export function exercises(chapter:Chapter,mode:'Guided'|'Solo') {
  const kind = mode==='Guided' ? 'guided' : 'independent'
  return chapter.lessons.flatMap(lesson=>lesson.questions.filter(q=>q.kind===kind)
    .map(q=>({lesson:lesson.id,id:'task-'+q.id,title:q.title,topic:lesson.title})))
}

interface TabsProps {
  chapter:Chapter
  lesson:Lesson
  visit:Visit
  open:(panel:StudyPanel)=>void
}
export function ChapterTabs({chapter,lesson,visit,open}:TabsProps) {
  return <div className="tabs" role="group" aria-label={chapter.title}>
    {chapter.lessons.length>1 && chapter.lessons.map((l,i)=>
      <button key={l.id} title={l.title} aria-label={(i+1)+'. '+l.title}
        aria-current={lesson===l?'page':undefined} onClick={()=>visit({lesson:l.id})}>{i+1}</button>)}
    {(['Guided','Solo'] as const).map(mode=>{
      const options = exercises(chapter,mode)
      if (!options.length) return null
      return <button key={mode} aria-haspopup={options.length>1?'dialog':undefined}
        onClick={()=>options.length===1 ? visit(options[0]) : open(mode)}>{mode}</button>
    })}
    {chapter.lessons.some(l=>l.recap) && <button className="quick" aria-haspopup="dialog"
      onClick={()=>open('Quick review')}>Quick review</button>}
  </div>
}
