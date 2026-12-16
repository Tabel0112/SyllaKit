import {memo, useEffect, useLayoutEffect, useRef, useState} from 'react'
import type {Attempt, Session} from './session'
import {load, save} from './session'
import type {Course, Question} from './model'
import {Widget} from './widgets'
import {Contents, Panel, type Destination} from './Navigation'

// Only compiled blocks and question fragments cross this boundary. Memoization
// keeps an open definition and the learner's text selection intact while typing.
const Prose = memo(function Prose({html}:{html:string}) {
  return <div className="prose" dangerouslySetInnerHTML={{__html:html}}/>
})

function useDefinitions(glossary:Course['glossary'], locked:boolean) {
  useEffect(() => {
    let trigger:HTMLButtonElement|undefined
    const note = document.createElement('span')
    note.className = 'definition'
    note.id = 'definition'
    note.role = 'note'
    function close() {
      trigger?.setAttribute('aria-expanded','false')
      trigger?.removeAttribute('aria-controls')
      note.remove()
      trigger = undefined
    }
    function lookup(event:MouseEvent) {
      if (!(event.target instanceof Element)) return
      const button = event.target.closest<HTMLButtonElement>('.prose button[data-term]')
      const term = button?.dataset.term
      if (!button || !term || !Object.hasOwn(glossary,term)) return
      const same = button === trigger
      close()
      if (same) return
      trigger = button
      note.textContent = glossary[term]
      button.after(note)
      button.setAttribute('aria-expanded','true')
      button.setAttribute('aria-controls',note.id)
    }
    function escape(event:KeyboardEvent) {
      if (event.key === 'Escape' && trigger && !document.querySelector('dialog[open]')) {
        trigger.focus({preventScroll:true})
        close()
      }
    }
    if (!locked) {
      document.addEventListener('click',lookup)
      document.addEventListener('keydown',escape)
    }
    return () => {
      close()
      document.removeEventListener('click',lookup)
      document.removeEventListener('keydown',escape)
    }
  },[glossary,locked])
}

function grade(q:Question, answer='') {
  const value = answer.trim()
  if (!value || (!q.options && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value))) return
  const number = Number(value)
  if (!Number.isFinite(number) || q.answer === undefined) return
  return Math.abs(number-q.answer) <= (q.options ? 0 : q.tolerance) ? q.marks : 0
}

type Mode = 'practice'|'timed'|'marked'
interface TaskProps {
  question:Question
  attempt:Attempt
  mode:Mode
  update:(a:Attempt)=>void
}

function Task({question:q, attempt:a, mode, update}:TaskProps) {
  const root = useRef<HTMLElement>(null)
  const solution = useRef<HTMLDetailsElement>(null)
  const [error,setError] = useState('')
  const manual = q.answer === undefined
  const marked = mode === 'marked'
  const practice = mode === 'practice'
  const scored = a.score !== undefined
  const edit = (patch:Attempt) => {
    setError('')
    update({...a,...patch,score:undefined})
  }
  function check() {
    const score = grade(q,a.answer)
    if (score === undefined) {
      setError(q.options ? 'Choose an option first.' : 'Enter a number in the requested unit.')
      return
    }
    update({...a,score})
  }
  function retry() {
    edit({retry:true})
    if (solution.current) solution.current.open = false
    const target = root.current?.querySelector<HTMLInputElement|HTMLTextAreaElement>('input:checked, input[name="answer"], textarea')
    target?.focus()
    if (target?.type !== 'radio') target?.select()
  }
  return <article id={'task-'+q.id} data-question={q.id} ref={root}>
    <div className="eyebrow">{practice ? (q.kind==='guided' ? 'Guided practice' : 'On your own') : 'Timed question'} · {q.marks} {q.marks === 1 ? 'mark' : 'marks'}</div>
    <h3>{q.title}</h3>
    <Prose html={q.prompt}/>
    {!q.options && <label>Your working
      <textarea rows={manual ? 5 : 3} readOnly={marked} value={a.draft ?? ''} onChange={e=>edit({draft:e.target.value})}/>
    </label>}
    {q.options ? <fieldset disabled={marked}>
      <legend>Choose one answer</legend>
      {q.options.map((option,i)=><label key={i}>
        <input type="radio" name={'answer-'+q.id} value={i} checked={a.answer===String(i)} onChange={()=>edit({answer:String(i)})}/>
        {option}
      </label>)}
    </fieldset> : !manual && <label>Final answer <span className="muted">(number only)</span>
      <input name="answer" type="text" inputMode="decimal" readOnly={marked} value={a.answer ?? ''}
        onChange={e=>edit({answer:e.target.value})} onKeyDown={e=>{if (practice && e.key==='Enter') check()}}/>
    </label>}
    {practice && !manual && !scored && <button onClick={check}>Check answer</button>}
    <div role="status">
      {error && <p className="warning">{error}</p>}
      {scored && <p className="feedback">
        {manual ? 'Self-assessed' : a.score === q.marks ? 'Correct' : 'Check your answer'} · {a.score} / {q.marks}
        {practice && !manual && (q.options ? ' · Compare the reasoning below.' : ' · Only your number was checked. Compare your steps below.')}
      </p>}
    </div>
    {practice && scored && <button className="light" onClick={retry}>Retry</button>}
    {practice && q.hint && <details><summary>Hint</summary><Prose html={q.hint}/></details>}
    {mode !== 'timed' && <details ref={solution}>
      <summary>Worked solution{manual ? ' and self-marking' : ''}</summary>
      <Prose html={q.solution}/>
      {manual && <label>Marks earned
        <select value={a.score ?? ''} onChange={e=>update({...a,score:e.target.value==='' ? undefined : Number(e.target.value)})}>
          <option value="">Choose a score</option>
          {Array.from({length:q.marks+1},(_,i)=><option key={i} value={i}>{i} / {q.marks}</option>)}
        </select>
      </label>}
    </details>}
  </article>
}

function Clock({deadline,finish}:{deadline:number,finish:()=>void}) {
  const [left,setLeft] = useState(0)
  useEffect(()=>{
    function tick() {
      const seconds = Math.ceil((deadline-Date.now())/1000)
      if (seconds<=0) finish()
      else setLeft(seconds)
    }
    const timer = window.setInterval(tick,500)
    tick()
    return ()=>clearInterval(timer)
  },[deadline,finish])
  return <span id="clock" role="timer">{Math.floor(left/60)}:{String(left%60).padStart(2,'0')} left</span>
}

type Bookmark = Destination & {top:number,term:number,open:boolean[]}
function remember(lesson:string):Bookmark {
  const terms = Array.from(document.querySelectorAll('main [data-term]'))
  return {
    lesson, top:Math.max(0,window.scrollY),
    term:terms.findIndex(el=>el.getAttribute('aria-expanded')==='true'),
    open:Array.from(document.querySelectorAll<HTMLDetailsElement>('main details'),el=>el.open)
  }
}

export default function Reader({course}:{course:Course}) {
  const [initial] = useState(()=>load(course))
  const [state,setState] = useState(initial.state)
  const [persistent,setPersistent] = useState(initial.persistent)
  const exam = state.exam
  const active = !!exam.deadline && !exam.finished
  const [testing,setTesting] = useState(active || location.hash==='#exam')
  const lesson = course.lessons.find(l=>l.id===state.lesson) ?? course.lessons[0]
  const index = course.lessons.indexOf(lesson)
  const done = state.done.includes(lesson.id)
  const [panel,setPanel] = useState<'Contents'|'Review'>()
  const [back,setBack] = useState<Bookmark>()
  const [destination,setDestination] = useState<Destination|Bookmark>()
  const questions = course.lessons.flatMap(l=>l.questions.filter(q=>q.kind==='exam'))
  const top = useRef(state.top)
  useDefinitions(course.glossary,active)

  // Scrolling should never re-render the exercise or reset a widget.
  useEffect(()=>{
    const persist = () => {
      if (!save(course,{...state,top:top.current})) setPersistent(false)
    }
    persist()
    let timer = 0
    function scroll() {
      top.current = Math.max(0,window.scrollY)
      clearTimeout(timer)
      timer = window.setTimeout(persist,200)
    }
    if (!testing) window.addEventListener('scroll',scroll)
    window.addEventListener('pagehide',persist)
    return ()=>{
      clearTimeout(timer)
      window.removeEventListener('scroll',scroll)
      window.removeEventListener('pagehide',persist)
    }
  },[state,testing,course])

  useLayoutEffect(()=>{
    history.scrollRestoration = 'manual'
    function follow() {
      if (!active) setTesting(location.hash==='#exam')
    }
    window.addEventListener('hashchange',follow)
    return ()=>window.removeEventListener('hashchange',follow)
  },[active])

  useLayoutEffect(()=>{
    if (destination && !testing) {
      const place = destination
      setDestination(undefined)
      if ('top' in place) {
        document.querySelectorAll<HTMLDetailsElement>('main details').forEach((el,i)=>{el.open=!!place.open[i]})
        const button = document.querySelectorAll<HTMLButtonElement>('main [data-term]')[place.term]
        if (button && button.getAttribute('aria-expanded')!=='true') button.click()
        ;(button ?? document.querySelector('main'))?.focus({preventScroll:true})
        window.scrollTo(0,place.top)
      } else {
        const section = document.getElementById(place.id ?? 'lesson')!
        if (section instanceof HTMLDetailsElement) section.open = true
        const target = place.paragraph!==undefined ? section.firstElementChild?.children[place.paragraph] : section
        if (target instanceof HTMLElement) {
          target.tabIndex = -1
          target.focus({preventScroll:true})
          target.scrollIntoView({block:place.paragraph!==undefined?'center':'start'})
        }
      }
      top.current = Math.max(0,window.scrollY)
      return
    }
    const id = location.hash.slice(1)
    if (testing) {
      window.scrollTo(0,0)
      return
    }
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined
    const restore = top.current
    if (navigation?.type === 'reload' && restore > 0) {
      // Native fragment scrolling may run during load, after React has mounted.
      const resume = () => window.scrollTo(0,restore)
      if (document.readyState==='complete') resume()
      else window.addEventListener('load',resume,{once:true})
      return ()=>window.removeEventListener('load',resume)
    }
    if (['lesson','practice','review'].includes(id)) document.getElementById(id)?.scrollIntoView()
    else window.scrollTo(0,restore)
  },[testing,lesson.id,exam.finished,destination])

  function visit(target:Destination|Bookmark,loaded?:Session) {
    setPanel(undefined)
    setBack('top' in target ? undefined : remember(lesson.id))
    history.replaceState(null,'',location.href.split('#')[0])
    setState({...(loaded ?? state),lesson:target.lesson})
    setDestination(target)
  }
  function replace(loaded:Session) {
    visit({lesson:loaded.lesson,top:loaded.top,term:-1,open:[]},loaded)
  }

  function enter() {
    top.current = Math.max(0,window.scrollY)
    location.hash = 'exam'
    setTesting(true)
  }
  function leave() {
    history.replaceState(null,'',location.href.split('#')[0])
    setTesting(false)
  }
  function start() {
    setState({...state,redo:{},exam:{deadline:Date.now()+course.examMinutes*60000,finished:false,answers:{}}})
    window.scrollTo(0,0)
  }
  function finish() {
    setState(previous=>{
      if (previous.exam.finished) return previous
      const answers = {...previous.exam.answers}
      for (const q of questions) if (q.answer!==undefined) {
        const attempt = answers[q.id] ?? {}
        answers[q.id] = {...attempt,score:grade(q,attempt.answer) ?? 0}
      }
      return {...previous,exam:{deadline:0,finished:true,answers}}
    })
  }
  function task(q:Question) {
    const answers = testing ? exam.answers : state.practice
    const mode = !testing ? 'practice' : exam.finished ? 'marked' : 'timed'
    function update(attempt:Attempt) {
      if (active && exam.deadline<=Date.now()) return finish()
      const next = {...answers,[q.id]:attempt}
      setState(testing ? {...state,exam:{...exam,answers:next}} : {...state,practice:next})
    }
    return <Task key={q.id} mode={mode} question={q} attempt={answers[q.id] ?? {}} update={update}/>
  }
  const marks = questions.reduce((n,q)=>n+q.marks,0)
  const score = questions.reduce((n,q)=>n+(exam.answers[q.id]?.score ?? 0),0)
  const pending = questions.filter(q=>exam.answers[q.id]?.score===undefined).length
  const practice = lesson.questions.filter(q=>q.kind!=='exam')
  const missed = course.lessons.flatMap(l=>l.questions.filter(q=>{
    if (q.kind==='exam' && !exam.finished) return false
    const a = q.kind==='exam' ? exam.answers[q.id] : state.practice[q.id]
    return a && ((a.score!==undefined && a.score<q.marks) || (a.score===undefined && a.retry))
  }).map(q=>({q,chapter:l.id})))
  return <>
    <header>
      <div className="masthead">
        <svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true">
          <path d="M2 6 15 12 28 6 28 22 15 28 2 22Z" fill="#b2ddc7"/>
          <path d="M15 12 28 6 28 22 15 28Z" fill="#5ba994"/>
          <path d="M2 2 15 8 28 2" stroke="#f2c989" strokeWidth="2" fill="none"/>
        </svg>
        <strong>{course.title}</strong>
        {!active && <span>{course.subtitle}</span>}
        {active && <Clock deadline={exam.deadline} finish={finish}/>}
      </div>
      {!persistent && <div className="warning" role="status">Storage unavailable. Progress lasts only while this page stays open.</div>}
    </header>
    {testing ? <main id="exam" className={active ? 'locked' : ''}>
      <div className="eyebrow">{course.examMinutes} min · {marks} marks</div>
      <h1>{exam.finished ? 'Mark your work' : 'Timed check'}</h1>
      {!active && !exam.finished && <p>The clock keeps running if you leave. Your answers lock when time runs out or you finish. Solutions appear afterwards.</p>}
      {exam.finished && <p role="status">Score so far · {score} / {marks}{pending>0 && ' · Open each remaining worked solution to award your marks ('+pending+' left).'}</p>}
      {!active && <div className="actions">
        <button id="start" onClick={start}>{exam.finished?'Start a new attempt':'Start timed check'}</button>
        <button className="light" onClick={leave}>Return to lesson</button>
      </div>}
      {(active || exam.finished) && questions.map(task)}
      {active && <button id="finish" onClick={finish}>Finish check</button>}
    </main> : <div className="spread">
      <nav aria-label="Lesson shortcuts">
        <div className="eyebrow">{state.done.length} / {course.lessons.length} complete</div>
        <button className="shortcut" aria-haspopup="dialog" onClick={()=>setPanel('Contents')}>Contents</button>
        <a className="wide" href="#lesson">Learn</a>
        {practice.length>0 && <a href="#practice">Practice</a>}
        <button className="shortcut" aria-haspopup="dialog" onClick={()=>setPanel('Review')}>Review</button>
        <button className="shortcut wide" onClick={()=>visit({lesson:lesson.id,id:'notes'})}>Notes</button>
        {questions.length>0 && <button onClick={enter}>Timed check</button>}
        {back && <button className="back" onClick={()=>visit(back)}>Back to reading</button>}
      </nav>
      <main key={lesson.id} tabIndex={-1}>
        <section id="lesson">
          <div className="eyebrow">Lesson {course.lessons.indexOf(lesson)+1} · {lesson.minutes} min</div>
          <h1>{lesson.title}</h1>
          <p className="goal">{lesson.goal}</p>
          {lesson.blocks.map((block,i)=>'html' in block ?
            <div key={i} id={'block-'+i}><Prose html={block.html}/></div> : <Widget key={i} name={block.widget}/>)}
        </section>
        {practice.length>0 && <section id="practice"><h2>Practice</h2>{practice.map(task)}</section>}
        {lesson.recap && <section id="review"><h2>Quick review</h2><Prose html={lesson.recap}/></section>}
        <details id="notes"><summary>Lesson notes</summary>
          <label>Your notes for {lesson.title}
            <textarea rows={5} value={state.notes[lesson.id] ?? ''}
              onChange={e=>setState({...state,notes:{...state.notes,[lesson.id]:e.target.value}})}/>
          </label>
        </details>
        <div className="actions">
          <button aria-pressed={done} onClick={()=>setState({...state,done:done?state.done.filter(id=>id!==lesson.id):[...state.done,lesson.id]})}>
            {done?'Completed · undo':'Mark complete'}
          </button>
          {index>0 && <button className="light" onClick={()=>visit({lesson:course.lessons[index-1].id})}>Previous lesson</button>}
          {index<course.lessons.length-1 && <button className="light" onClick={()=>visit({lesson:course.lessons[index+1].id})}>Next lesson →</button>}
        </div>
      </main>
      {panel && <Panel title={panel} close={()=>setPanel(undefined)}>
        {panel==='Contents' ? <Contents course={course} state={{...state,top:top.current}} visit={visit} replace={replace}/> : <>
          <h3>Missed questions</h3>
          {!missed.length && <p>No missed questions so far. Check your answers in practice or mark your timed check.</p>}
          {missed.map(({q,chapter})=>q.kind==='exam' ?
            <div key={q.id}>
              <p>Timed check · {exam.answers[q.id].score} / {q.marks}. Retrying keeps the original score.</p>
              <Task question={q} mode="practice" attempt={state.redo?.[q.id] ?? {}}
                update={a=>setState({...state,redo:{...state.redo,[q.id]:a}})}/>
            </div> :
            <button key={q.id} className="chapter" onClick={()=>visit({lesson:chapter,id:'task-'+q.id})}>Retry · {q.title}</button>)}
          <h3>Lesson recaps</h3>
          {course.lessons.map(l=><div className="recap" key={l.id}>
            <button className="text-link" onClick={()=>visit({lesson:l.id})}>{l.title} →</button>
            <Prose html={l.recap}/>
          </div>)}
        </>}
      </Panel>}
    </div>}
  </>
}
