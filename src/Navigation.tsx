import {useLayoutEffect, useRef, useState} from 'react'
import type {ReactNode} from 'react'
import type {Course} from './model'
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

type Hit = Destination & {title:string,text:string}
const indexes = new WeakMap<Course,Hit[]>()
function searchIndex(course:Course) {
  const existing = indexes.get(course)
  if (existing) return existing
  const hits:Hit[] = []
  const parser = new DOMParser()
  for (const l of course.lessons) {
    const chapter = {lesson:l.id,title:l.title}
    hits.push({...chapter,text:l.title+' · '+l.goal})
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
        hits.push({...chapter,id:'block-'+i,paragraph,text})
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
  return <details id="sources"><summary>Sources and coverage</summary>
    {Object.entries(course.sources).map(([id,source])=><div key={id}>
      <h3>{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label} ↗</a> : source.label}</h3>
      {course.coverage.filter(row=>row.source===id).map((row,i)=>{
        const lesson = course.lessons.find(l=>l.id===row.lesson)!
        const q = lesson.questions.find(x=>x.id===row.practice)!
        if (q.kind==='exam' && !state.exam.finished) return <p key={i}>Timed question · details after submission</p>
        return <div key={i} className="mapping">
          <span>{row.part} · {row.skill}</span>
          <button className="text-link" onClick={()=>visit({lesson:lesson.id,id:q.kind==='exam'?'lesson':'task-'+q.id})}>
            {lesson.title} · {q.title}
          </button>
        </div>
      })}
    </div>)}
  </details>
}

export function Contents({course,state,visit,replace}:Tools) {
  const [query,setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const results = needle ? searchIndex(course).filter(item=>item.text.toLowerCase().includes(needle)) : []
  return <>
    <input type="search" aria-label="Search lessons" placeholder="Search lessons, terms and practice" value={query} onChange={e=>setQuery(e.target.value)}/>
    {needle ? <>
      <p role="status">{results.length} {results.length===1?'match':'matches'}</p>
      {results.map((result,i)=>{
        const at = result.text.toLowerCase().indexOf(needle)
        const start = Math.max(0,at-46)
        return <button className="chapter" key={i} onClick={()=>visit(result)}>
          {result.title}
          <span>{start?'…':''}{result.text.slice(start,at)}<mark>{result.text.slice(at,at+needle.length)}</mark>{result.text.slice(at+needle.length,at+needle.length+85)}</span>
        </button>
      })}
    </> : <>
      <p className="muted">{state.done.length} of {course.lessons.length} lessons complete</p>
      {course.lessons.map((l,i)=><button key={l.id} className="chapter" data-lesson={l.id}
        aria-current={state.lesson===l.id ? 'page' : undefined} onClick={()=>visit({lesson:l.id})}>
        {i+1}. {l.title}
        <span>{l.minutes} min{state.done.includes(l.id)?' · Complete':''}{state.notes[l.id]?.trim()?' · Notes saved':''}</span>
      </button>)}
      <button className="text-link" onClick={()=>visit({lesson:state.lesson,id:'notes'})}>Open lesson notes</button>
      <Sources course={course} state={state} visit={visit}/>
      <Transfer course={course} state={state} replace={replace}/>
    </>}
  </>
}
