// Plain data crosses the authoring / reader boundary. Only the compiler produces HTML.
export type Block = {html:string} | {widget:string}
export interface Question {
  id:string
  kind:'guided'|'independent'|'exam'
  title:string
  prompt:string
  feedback?:string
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
  id:string
  revision:number
  title:string
  subtitle:string
  examMinutes:number
  glossary:Record<string,string>
  sources:Record<string,Link>
  coverage:{source:string,part:string,skill:string,lesson:string,practice:string}[]
  lessons:Lesson[]
}
