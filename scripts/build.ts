import { build } from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {compile,escapeHTML} from './compile'
const folder=process.argv[2]||'examples/map'
const out=resolve(process.argv[3]||'dist/map.html')
if (!out.endsWith('.html')) throw new Error('Target must be an HTML file')
const course=compile(folder)
const result=await build({entryPoints:['src/main.tsx'],bundle:true,write:false,format:'iife',minify:true,target:'es2022',legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'}})
const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const tex='node_modules/katex/dist/'
const css=readFileSync(tex+'katex.min.css','utf8').replace(/url\((fonts\/[\w-]+\.woff2)\)[^}]+/g,(_,f)=>'url(data:font/woff2;base64,'+readFileSync(tex+f).toString('base64')+') format("woff2")')
const data=JSON.stringify(course).replaceAll('<','\\u003c')
const readerLicense=readFileSync('LICENSE','utf8')
const notices=['react','react-dom','scheduler','katex'].map(name=>
  name+'\n'+readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n')
const file=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
<title>${escapeHTML(course.title)} · SyllaKit</title>
<style>${css}\n${readFileSync('src/style.css','utf8')}</style>
<template id="syllakit-license">${escapeHTML(readerLicense)}</template>
<template id="third-party-notices">${escapeHTML(notices)}</template>
<div id="root"></div><script id="course" type="application/json">${data}</script>
<script>${js}</script></html>`
mkdirSync(dirname(out),{recursive:true})
writeFileSync(out,file)
console.log(out,course.lessons.length,'lessons,',course.coverage.length,'source mappings,',Buffer.byteLength(file),'bytes')
