// Plain data crosses the authoring / reader boundary. Only the compiler produces HTML.
export type Block = {html:string} | {widget:string}
export interface Question {
  id:string
  kind:'guided'|'independent'|'exam'
  title:string
  prompt:string
  feedback?:string
  // The compiler resolves teaching headings to the same positions used by Find.
  review?:{label:string,lesson:string,heading?:string,id?:string,paragraph?:number}[]
  hint:string
  solution:string
  marks:number
  // One of numeric, multiple choice (zero-based answer) or self-marked
  answer?:number
  options?:string[]
  tolerance:number
}
export interface Lesson {
  group?:string
  chapter?:string
  id:string
  title:string
  minutes:number
  goal:string
  blocks:Block[]
  recap:string
  questions:Question[]
}
export type Link = {label:string,url?:string}
export interface Course {
  schema:1
  code?:string
  id:string
  revision:number
  title:string
  subtitle:string
  examReference?:string
  examMinutes:number
  glossary:Record<string,string>
  sources:Record<string,Link>
  coverage:{source:string,part:string,skill:string,lesson:string,practice:string}[]
  lessons:Lesson[]
}

export interface Chapter {
  title:string
  group?:string
  lessons:Lesson[]
}

// A repeated label starts a fresh chapter after a break in the reading order.
export function chaptersOf(lessons:Lesson[]) {
  const chapters:Chapter[] = []
  for (const lesson of lessons) {
    const previous = chapters.at(-1)
    if (lesson.chapter && previous && previous.group===lesson.group && previous.lessons[0].chapter===lesson.chapter)
      previous.lessons.push(lesson)
    else
      chapters.push({title:lesson.chapter ?? lesson.title,group:lesson.group,lessons:[lesson]})
  }
  return chapters
}
