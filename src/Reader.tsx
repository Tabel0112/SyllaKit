import {memo, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react'
import type {Attempt, Session} from './session'
import {load, save} from './session'
import {chaptersOf, type Course, type Question} from './model'
import {LabContext} from './labState'
import {Widget} from './widgets'
import {Bookshelf, ChapterTabs, Contents, exercises, Panel, type Destination, type StudyPanel} from './Navigation'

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
    function position() {
      if (!trigger) return
      const rect = trigger.getBoundingClientRect()
      if (!trigger.isConnected || !rect.height || rect.bottom < 0 || rect.top > innerHeight) return close()
      const below = innerHeight-rect.bottom-14
      const above = rect.top-14
      const up = below<180 && above>below
      note.style.maxHeight = Math.max(40,up?above:below)+'px'
      note.style.top = (up ? rect.top-8-note.offsetHeight : rect.bottom+8)+'px'
      note.style.left = Math.max(10,Math.min(innerWidth-note.offsetWidth-10,rect.left-12))+'px'
    }
    function close() {
      trigger?.setAttribute('aria-expanded','false')
      trigger?.removeAttribute('aria-controls')
      trigger?.removeAttribute('aria-describedby')
      note.remove()
      trigger = undefined
    }
    function lookup(event:MouseEvent) {
      if (!(event.target instanceof Element)) return
      const button = event.target.closest<HTMLButtonElement>('.prose button[data-term]')
      if (note.contains(event.target) || event.target.closest('[aria-haspopup="dialog"], .back')) return
      if (!button) {
        if (event.target.closest('dialog') && !trigger?.closest('dialog')) return
        return close()
      }
      const term = button.dataset.term
      if (!term || !Object.hasOwn(glossary,term)) return
      const same = button === trigger
      close()
      if (same) return
      trigger = button
      note.textContent = glossary[term]
      note.tabIndex = 0
      button.setAttribute('aria-describedby',note.id)
      button.after(note)
      position()
      button.setAttribute('aria-expanded','true')
      button.setAttribute('aria-controls',note.id)
    }
    function escape(event:KeyboardEvent) {
      if (event.key === 'Escape' && trigger && (!document.querySelector('dialog[open]') || trigger.closest('dialog'))) {
        event.preventDefault()
        trigger.focus({preventScroll:true})
        close()
      }
    }
    if (!locked) {
      window.addEventListener('scroll',position,true)
      window.addEventListener('resize',position)
      document.addEventListener('click',lookup)
      document.addEventListener('keydown',escape)
    }
    return () => {
      close()
      window.removeEventListener('scroll',position,true)
      window.removeEventListener('resize',position)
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
  flag?:React.ReactNode
  review?:React.ReactNode
  originalScore?:number
  question:Question
  attempt:Attempt
  mode:Mode
  update:(a:Attempt)=>void
}

function Task({question:q, attempt:a, mode, update, flag, review, originalScore}:TaskProps) {
  const root = useRef<HTMLElement>(null)
  const solution = useRef<HTMLDetailsElement>(null)
  const [error,setError] = useState('')
  const [scratch,setScratch] = useState(!!a.draft)
  const manual = q.answer === undefined
  const marked = mode === 'marked'
  const practice = mode === 'practice'
  const instant = practice && !!q.options
  const numeric = practice && !manual && !q.options
  const scored = mode !== 'timed' && a.score !== undefined
  function choose(answer:string) {
    if (answer===a.answer) {
      if (solution.current) solution.current.open = false
      update({retry:scored ? a.score!==q.marks : a.retry})
    } else {
      update({answer,score:grade(q,answer)})
    }
  }
  const edit = (patch:Attempt) => {
    setError('')
    update({...a,...patch,score:undefined})
  }
  function check() {
    const score = grade(q,a.answer)
    if (score === undefined) {
      setError('Enter a number only, without units.')
      root.current?.querySelector<HTMLInputElement>('input[name="answer"]')?.focus()
      return
    }
    update({...a,score})
  }
  function retry() {
    edit({retry:true})
    if (solution.current) solution.current.open = false
    const target = root.current?.querySelector<HTMLInputElement|HTMLTextAreaElement>(numeric ? 'input[name="answer"]' : 'textarea')
    target?.focus()
    target?.select()
  }
  const numberField = <input name="answer" id={'number-'+q.id} type="text" inputMode="decimal"
    aria-label={numeric ? 'Your answer (number)' : undefined} placeholder={numeric ? 'Number' : undefined}
    readOnly={marked} value={a.answer ?? ''} aria-invalid={!!error} aria-describedby={error ? 'error-'+q.id : undefined}
    onChange={e=>edit({answer:e.target.value})}
    onKeyDown={e=>{if (practice && e.key==='Enter' && !e.nativeEvent.isComposing && !e.repeat) check()}}/>
  const retryButton = <button type="button" className="light" onClick={retry}>Retry</button>
  const optionsClass = 'choices'+(q.options?.some(option=>option.length>24) ? ' long' : '')
  return <article className={practice ? 'practice' : undefined} id={'task-'+q.id} data-question={q.id} ref={root}
    aria-labelledby={'title-'+q.id}>
    <div className="task-heading">
      <h3 id={'title-'+q.id}>{q.title}</h3>
      <span className="muted">
        {practice && q.kind!=='exam' && <><b>{q.kind==='guided' ? 'Guided' : 'Solo'}</b> · </>}
        {originalScore!==undefined ? <>Timed check · {originalScore} / {q.marks}</> :
          <>{q.marks} {q.marks === 1 ? 'mark' : 'marks'}</>}
      </span>
      {flag}
    </div>
    <Prose html={q.prompt}/>
    {!q.options && !numeric && <label>Your working
      <textarea rows={manual ? 5 : 3} readOnly={marked} value={a.draft ?? ''} onChange={e=>edit({draft:e.target.value})}/>
    </label>}
    {instant && q.options ? <div role="group" aria-label={q.title+' · Choose one answer'} className={optionsClass}
      data-incorrect={scored && a.score!==q.marks}>
      {q.options.map((option,i)=><button key={i} type="button"
        aria-pressed={a.answer===String(i)} onClick={()=>choose(String(i))}>{option}</button>)}
    </div> : q.options ? <fieldset disabled={marked}>
      <legend className="sr">Choose one answer</legend>
      <div className={optionsClass}>
        {q.options.map((option,i)=><label key={i}>
          <input type="radio" name={'answer-'+q.id} value={i} checked={a.answer===String(i)} onChange={()=>edit({answer:String(i)})}/>
          {option}
        </label>)}
      </div>
    </fieldset> : numeric ? <div className="answer-row">
      {numberField}
      {scored ? retryButton : <button type="button" onClick={check}>Check answer</button>}
    </div> : !manual && <label>Final answer <span className="muted">(number only)</span>
      {numberField}
    </label>}
    <div role="status" className="task-status">
      {instant && !scored && (a.answer===undefined ? 'Select an answer to check it.' : 'Select again to clear.')}
      {error && <p className="warning" id={'error-'+q.id}>{error}</p>}
      {scored && <p className={!manual && a.score!==q.marks ? 'feedback warning' : 'feedback'}>
        {manual ? 'Self-assessed' : a.score === q.marks ? 'Correct' : 'Incorrect'}{numeric && ' number'} · {a.score} / {q.marks}
        {instant && <span className="muted"> · Reselect to clear</span>}
        {practice && !manual && a.score !== q.marks && q.feedback && <span className="reason">{q.feedback}</span>}
      </p>}
    </div>
    {mode !== 'timed' && <div className="task-tools">
      {practice && scored && manual && retryButton}
      {numeric && <>
        <button type="button" className="scratch-toggle" aria-expanded={scratch} aria-controls={'scratch-'+q.id}
          onClick={()=>setScratch(!scratch)}>Scratch work</button>
        <div id={'scratch-'+q.id} hidden={!scratch}>
          <textarea rows={3} aria-label="Scratch work" value={a.draft ?? ''} onChange={e=>update({...a,draft:e.target.value})}/>
        </div>
      </>}
      {practice && q.hint && <details><summary>Hint</summary><Prose html={q.hint}/></details>}
      {practice && review && <details className="method"><summary>Review the method</summary>{review}</details>}
      <details ref={solution}>
        <summary>{manual ? 'Solution and marks' : 'Solution'}</summary>
        <Prose html={q.solution}/>
        {manual && <label>Marks earned
          <select value={a.score ?? ''} onChange={e=>update({...a,score:e.target.value==='' ? undefined : Number(e.target.value)})}>
            <option value="">Choose a score</option>
            {Array.from({length:q.marks+1},(_,i)=><option key={i} value={i}>{i} / {q.marks}</option>)}
          </select>
        </label>}
      </details>
    </div>}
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

type Visit = Destination & {fromRetry?:string, restart?:Question}
type Bookmark = Destination & {top:number,term:number,open:boolean[],editor?:string,retry?:string}
function remember(lesson:string):Bookmark {
  const terms = Array.from(document.querySelectorAll('main [data-term]'))
  return {
    lesson, top:Math.max(0,window.scrollY),
    term:terms.findIndex(el=>el.getAttribute('aria-expanded')==='true'),
    open:Array.from(document.querySelectorAll<HTMLDetailsElement>('main details'),el=>el.open)
  }
}

function linkedLesson(course:Course) {
  const id = location.hash.match(/^#lesson[=/](.+)$/)?.[1]
  return course.lessons.find(l=>l.id===id)
}

export default function Reader({course}:{course:Course}) {
  const [initial] = useState(()=>{
    const saved = load(course)
    const linked = linkedLesson(course)
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined
    if (linked && !saved.state.exam.deadline && (nav?.type!=='reload' || linked.id!==saved.state.lesson))
      saved.state = {...saved.state,lesson:linked.id,top:0}
    return saved
  })
  const [state,setState] = useState(initial.state)
  const [persistent,setPersistent] = useState(initial.persistent)
  const exam = state.exam
  const active = !!exam.deadline && !exam.finished
  const reference=useRef<HTMLDialogElement>(null)
  const [testing,setTesting] = useState(active || location.hash==='#exam')
  const lesson = course.lessons.find(l=>l.id===state.lesson) ?? course.lessons[0]
  const index = course.lessons.indexOf(lesson)
  const done = state.done.includes(lesson.id)
  const chapters = useMemo(()=>chaptersOf(course.lessons),[course])
  const chapter = chapters.find(c=>c.lessons.includes(lesson))!
  const chapterNumber = chapters.indexOf(chapter)+1
  const position = lesson.chapter ? 'Chapter '+chapterNumber+' · '+chapter.title
    : (chapters.length===course.lessons.length ? 'Lesson ' : 'Chapter ')+chapterNumber+' of '+chapters.length
  const [panel,setPanel] = useState<StudyPanel>()
  const [screen] = useState(()=>window.matchMedia('(max-width: 900px)'))
  const [mobile,setMobile] = useState(screen.matches)
  const [collapsed,setCollapsed] = useState(false)
  const [drawer,setDrawer] = useState(false)
  const showShelf = mobile ? drawer : !collapsed
  useEffect(()=>{
    function change() {
      setMobile(screen.matches)
      setDrawer(false)
    }
    screen.addEventListener('change',change)
    return ()=>screen.removeEventListener('change',change)
  },[screen])
  const [labValues] = useState(()=>new Map<string,number>())
  const editor = useRef<HTMLTextAreaElement|null>(null)
  function open(panel:StudyPanel) {
    setDrawer(false)
    setPanel(panel)
  }
  const [trail,setTrail] = useState<Bookmark[]>([])
  const [destination,setDestination] = useState<Visit|Bookmark>()
  const questions = course.lessons.flatMap(l=>l.questions.filter(q=>q.kind==='exam'))
  const top = useRef(state.top)
  useDefinitions(course.glossary,active)

  // Scrolling should never re-render the exercise or reset a widget.
  useEffect(()=>{
    const persist = () => {
      if (initial.persistent && !save(course,{...state,top:top.current})) setPersistent(false)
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
      if (active) return
      setDrawer(false)
      setPanel(undefined)
      setTesting(location.hash==='#exam')
      const linked = linkedLesson(course)
      if (linked) {
        setTrail([])
        setState(previous=>({...previous,lesson:linked.id}))
        setDestination({lesson:linked.id})
      }
    }
    window.addEventListener('hashchange',follow)
    return ()=>window.removeEventListener('hashchange',follow)
  },[active,course])

  useLayoutEffect(()=>{
    if (destination && !testing) {
      const place = destination
      setDestination(undefined)
      if ('top' in place) {
        document.querySelectorAll<HTMLDetailsElement>('main details').forEach((el,i)=>{el.open=!!place.open[i]})
        window.scrollTo(0,place.top)
        const button = document.querySelectorAll<HTMLButtonElement>('main [data-term]')[place.term]
        if (button && button.getAttribute('aria-expanded')!=='true') button.click()
        const field = place.editor && document.getElementById(place.editor)?.querySelector('textarea')
        const resume = field instanceof HTMLTextAreaElement && field.getClientRects().length ? field : null
        const retry = place.retry && document.getElementById('task-'+place.retry)
        if (retry) {
          const field = retry.querySelector<HTMLElement>('input[name="answer"], .choices button[aria-pressed=true]')
            ?? retry.querySelector<HTMLElement>('textarea, .choices button')
          field?.focus({preventScroll:true})
          field?.scrollIntoView({block:'center'})
        } else (button ?? resume ?? document.querySelector('main'))?.focus({preventScroll:true})
      } else {
        const section = document.getElementById(place.id ?? 'lesson')!
        if (section instanceof HTMLDetailsElement) section.open = true
        const target = place.paragraph!==undefined ? section.firstElementChild?.children[place.paragraph] : section
        if (target instanceof HTMLElement) {
          target.tabIndex = -1
          target.focus({preventScroll:true})
          if (place.restart) {
            target.querySelectorAll('details').forEach(el=>{el.open=false})
            const field = target.querySelector<HTMLElement>('input[name="answer"], textarea, .choices button')
            field?.focus({preventScroll:true})
          }
          const first = target.matches('#practice > article:first-of-type')
          const anchor = first ? target.parentElement! : target
          anchor.scrollIntoView({block:place.paragraph!==undefined?'center':'start'})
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

  function visit(target:Visit|Bookmark,loaded?:Session) {
    setDrawer(false)
    setPanel('top' in target && target.retry ? 'Review' : undefined)
    // Two lookups in a row should still lead back to the original draft.
    if (loaded) setTrail([])
    else if ('top' in target) setTrail(trail.slice(0,-1))
    else {
      const mark = remember(lesson.id)
      mark.retry = target.fromRetry
      const rect = editor.current?.getBoundingClientRect()
      if (rect && rect.bottom>60 && rect.top<innerHeight)
        mark.editor = editor.current?.closest('article,#notes')?.id
      setTrail([...trail.slice(-39),mark])
    }
    editor.current = null
    history.replaceState(null,'','#lesson/'+target.lesson)
    const next = {...(loaded ?? state),lesson:target.lesson}
    if ('restart' in target && target.restart) {
      const {id,options} = target.restart
      const {draft,answer} = next.practice[id]
      next.practice = {...next.practice,[id]:{draft,answer:options ? undefined : answer,retry:true}}
    }
    setState(next)
    setDestination(target)
  }
  function replace(loaded:Session) {
    labValues.clear()
    visit({lesson:loaded.lesson,top:loaded.top,term:-1,open:[]},loaded)
  }

  function enter() {
    setDrawer(false)
    top.current = Math.max(0,window.scrollY)
    location.hash = 'exam'
    setTesting(true)
  }
  function leave() {
    history.replaceState(null,'',location.href.split('#')[0])
    setTesting(false)
  }
  function start() {
    setTrail(trail.map(mark=>({...mark,retry:undefined})))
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
  const saved = state.revisit ?? []
  function flag(key:string) {
    const marked = saved.includes(key)
    return <button className="flag" aria-pressed={marked} title="Find marked items in Revisit"
      onClick={()=>setState({...state,revisit:marked?saved.filter(k=>k!==key):[...saved,key]})}>
      <span aria-hidden="true">{marked?'★':'☆'}</span> Revisit
    </button>
  }
  function task(q:Question) {
    const answers = testing ? exam.answers : state.practice
    const mode = !testing ? 'practice' : exam.finished ? 'marked' : 'timed'
    function update(attempt:Attempt) {
      if (active && exam.deadline<=Date.now()) return finish()
      const next = {...answers,[q.id]:attempt}
      setState(testing ? {...state,exam:{...exam,answers:next}} : {...state,practice:next})
    }
    return <Task flag={!testing && flag('task:'+q.id)} key={q.id} mode={mode} question={q} attempt={answers[q.id] ?? {}} update={update}/>
  }
  const marks = questions.reduce((n,q)=>n+q.marks,0)
  const score = questions.reduce((n,q)=>n+(exam.answers[q.id]?.score ?? 0),0)
  const pending = questions.filter(q=>exam.answers[q.id]?.score===undefined).length
  const practice = lesson.questions.filter(q=>q.kind!=='exam')
  const checked = practice.filter(q=>state.practice[q.id]?.score!==undefined).length
  const missed = course.lessons.flatMap(l=>l.questions.filter(q=>{
    if (q.kind==='exam' && !exam.finished) return false
    const a = q.kind==='exam' ? exam.answers[q.id] : state.practice[q.id]
    return a && ((a.score!==undefined && a.score<q.marks) || (a.score===undefined && a.retry))
  }).map(q=>({q,chapter:l.id})))
  const last = trail.at(-1)
  // A written response may have been re-marked for full credit since the lookup.
  const back = last?.retry && !missed.some(({q})=>q.id===last.retry) ? {...last,retry:undefined} : last
  const backLabel = back?.retry ? 'Back to retry' : 'Back to reading'
  const size = state.textSize ?? 1
  const anchor = useRef<{node:Element,y:number} | null>(null)
  function anchorPosition() {
    const parts = document.querySelectorAll('main .prose > *, main figure, main textarea')
    const node = Array.from(parts).find(el=>el.getBoundingClientRect().bottom>innerHeight*.35)
    if (node && window.scrollY>0) anchor.current = {node,y:node.getBoundingClientRect().top}
  }
  function resizeText() {
    anchorPosition()
    setState({...state,textSize:(size+1)%3})
  }
  useLayoutEffect(()=>{
    const mark = anchor.current
    if (!mark) return
    anchor.current = null
    window.scrollBy(0,mark.node.getBoundingClientRect().top-mark.y)
  },[size,collapsed])
  function toggleShelf() {
    if (mobile) return setDrawer(!drawer)
    anchorPosition()
    setCollapsed(!collapsed)
  }
  return <div className={'reader size-'+size}>
    {testing && <header>
      <div className="masthead">
        <svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true">
          <path d="M2 6 15 12 28 6 28 22 15 28 2 22Z" fill="#b2ddc7"/>
          <path d="M15 12 28 6 28 22 15 28Z" fill="#5ba994"/>
          <path d="M2 2 15 8 28 2" stroke="#f2c989" strokeWidth="2" fill="none"/>
        </svg>
        <strong>{course.title}</strong>
        {!active && <span>{course.subtitle}</span>}
        {active && course.examReference && <button className="light ref-trigger" onClick={()=>reference.current?.showModal()}>Aid sheet</button>}
        {active && <Clock deadline={exam.deadline} finish={finish}/>}
      </div>
    </header>}
    {!persistent && <div className="warning" role="status">Storage unavailable. Progress lasts only while this page stays open.</div>}
    {testing ? <main id="exam" className={active ? 'locked' : ''}>
      <div className="eyebrow">{course.examMinutes} min · {marks} marks</div>
      <h1>{exam.finished ? 'Mark your work' : 'Timed check'}</h1>
      {course.examReference && <dialog ref={reference} aria-label="Aid sheet" className="aid-sheet">
        <div className="panel-head"><h2>Aid sheet</h2><button onClick={()=>reference.current?.close()}>Close</button></div>
        <Prose html={course.examReference}/>
      </dialog>}
      {course.examReference && !active && <button className="light" onClick={()=>reference.current?.showModal()}>Aid sheet</button>}
      {!active && !exam.finished && <p>The clock keeps running if you leave. Your answers lock when time runs out or you finish. Solutions appear afterwards.</p>}
      {exam.finished && <p role="status">Score so far · {score} / {marks}{pending>0 && ' · Open each remaining worked solution to award your marks ('+pending+' left).'}</p>}
      {!active && <div className="actions">
        <button id="start" onClick={start}>{exam.finished?'Start a new attempt':'Start timed check'}</button>
        <button className="light" onClick={leave}>Return to lesson</button>
      </div>}
      {(active || exam.finished) && questions.map(task)}
      {active && <button id="finish" onClick={finish}>Finish check</button>}
    </main> : <div className={showShelf && !mobile ? 'spread' : 'spread full'}>
      {showShelf && <Bookshelf key={mobile?'drawer':'sidebar'} course={course} chapters={chapters} state={state}
        visit={visit} open={open} enter={questions.length ? enter : undefined}
        close={mobile ? ()=>setDrawer(false) : undefined}/>}
      <div className="page">
      <nav aria-label="Lesson shortcuts">
        <button className="menu" aria-label="Toggle chapter list" aria-expanded={showShelf}
          aria-controls={showShelf?'chapters':undefined} aria-haspopup={mobile?'dialog':undefined} onClick={toggleShelf}>
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.8">
            <path d="M2 4h16M2 10h16M2 16h16"/>
          </svg>
        </button>
        {back && <button className="back" aria-label={backLabel} title={backLabel} onClick={()=>visit(back)}>
          <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true"><path d="M8 4L3 9l5 5M3 9h13"/></svg>
          {back.retry ? 'Back to retry' : <span>Back</span>}
        </button>}
        <span className="crumb" title={lesson.title}>{lesson.title}</span>
        <button className="find" aria-label="Find" title="Find in lessons" aria-haspopup="dialog" onClick={()=>open('Contents')}>
          <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="m13 13 5 5"/></svg>
          <span className="wide">Find</span>
        </button>
        <button className="type" aria-label="Text size" title="Change text size" onClick={resizeText}>
          Aa<span className="sr" role="status">{['Compact','Standard','Large'][size]}</span>
        </button>
      </nav>
      <main key={lesson.id} tabIndex={-1} onFocusCapture={e=>{
        editor.current = e.target instanceof HTMLTextAreaElement ? e.target : null
      }}>
        <section id="lesson" onClick={e=>{
          if(e.target instanceof HTMLAnchorElement && e.target.dataset.lesson &&
            !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey){
            e.preventDefault()
            visit({lesson:e.target.dataset.lesson})
          }
        }}>
          <ChapterTabs chapter={chapter} lesson={lesson} visit={visit} open={open}/>
          {flag('lesson:'+lesson.id)}
          <div className="eyebrow">{position} · {lesson.minutes} min</div>
          <h1>{lesson.title}</h1>
          <p className="goal">{lesson.goal}</p>
          {lesson.blocks.map((block,i)=>'html' in block ?
            <div key={i} id={'block-'+i}><Prose html={block.html}/></div> : <LabContext.Provider key={i} value={{values:labValues,block:lesson.id+':'+i}}>
              <Widget name={block.widget}/>
            </LabContext.Provider>)}
        </section>
        {practice.length>0 && <section id="practice">
          <div className={practice.length===1 ? 'sr' : 'practice-heading'}>
            <h2>Practice</h2>
            <span>{checked} of {practice.length} checked</span>
            <progress aria-hidden="true" value={checked} max={practice.length}/>
          </div>
          {practice.map(task)}
        </section>}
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
      </div>
      {panel && <Panel title={panel} close={()=>setPanel(undefined)}>
        {panel==='Contents' && <Contents course={course} chapters={chapters} state={{...state,top:top.current}} visit={visit} replace={replace}/>}
        {(panel==='Guided' || panel==='Solo') && exercises(chapter,panel).map(option=>
          <button className="chapter" key={option.id} onClick={()=>visit(option)}>
            {option.title}<span>{option.topic}</span>
          </button>)}
        {panel==='Revisit' && <>
          {!saved.length && <p>Choose ☆ Revisit on a lesson or practice question to keep it here.</p>}
          {course.lessons.map(l=><div key={l.id}>
            {saved.includes('lesson:'+l.id) && <button className="chapter" onClick={()=>visit({lesson:l.id})}>★ {l.title}</button>}
            {l.questions.filter(q=>saved.includes('task:'+q.id)).map(q=>
              <button key={q.id} className="chapter" onClick={()=>visit({lesson:l.id,id:'task-'+q.id})}>★ {q.title}<span>{l.title}</span></button>)}
          </div>)}
        </>}
        {panel==='Review' && <>
          <h3>Missed questions</h3>
          {!missed.length && <p>No missed questions so far. Check your answers in practice or mark your timed check.</p>}
          {missed.some(({q})=>q.kind==='exam') && <p>Retrying keeps your original timed score.</p>}
          {missed.map(({q,chapter})=>q.kind==='exam' ?
            <Task key={q.id} question={q} mode="practice" originalScore={exam.answers[q.id].score} attempt={state.redo?.[q.id] ?? {}}
              review={q.review && <div className="actions" role="group" aria-label={'Review lessons for '+q.title}>
                {q.review.map((link,i)=><button key={i} className="text-link"
                  onClick={()=>visit({...link,fromRetry:q.id})}>{link.label}&nbsp;→</button>)}
              </div>}
              update={a=>setState({...state,redo:{...state.redo,[q.id]:a}})}/> :
            <button key={q.id} className="chapter" onClick={()=>visit({lesson:chapter,id:'task-'+q.id,restart:q})}>Retry · {q.title}</button>)}
          <h3>Lesson recaps</h3>
        </>}
        {(panel==='Review' || panel==='Quick review') &&
          (panel==='Review' ? course : chapter).lessons.filter(l=>l.recap).map(l=><div className="recap" key={l.id}>
            <button className="text-link" onClick={()=>visit({lesson:l.id})}>{l.title} →</button>
            <Prose html={l.recap}/>
          </div>)}
      </Panel>}
    </div>}
  </div>
}
