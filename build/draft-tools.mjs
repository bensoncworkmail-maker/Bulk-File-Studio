// Bundle into the sandbox as a local script. Only application styles are adopted.
// This avoids style tags or an inline-style exception in the draft window CSP.
import {StyleModule} from 'style-mod'
const sheets = new WeakMap()
StyleModule.mount = (root, modules) => {
 const list = Array.isArray(modules) ? modules : [modules]
 let state = sheets.get(root)
 if (!state) {
  const sheet = new CSSStyleSheet()
  root.adoptedStyleSheets = [sheet, ...root.adoptedStyleSheets]
  sheets.set(root, state = {sheet, rules:new Map()})
 }
 const before = state.rules.size
 for (const module of list) if (!state.rules.has(module)) state.rules.set(module, module.getRules())
 if (state.rules.size !== before) state.sheet.replaceSync([...state.rules.values()].join('\n'))
}
export const notices = DRAFT_THIRD_PARTY
// Use the same offline comparison library as the text comparison engine.
export {diffArrays} from 'diff'
import {Decoration,EditorView,keymap,lineNumbers,highlightActiveLine,highlightActiveLineGutter,drawSelection,highlightSpecialChars,highlightWhitespace} from '@codemirror/view'
import {EditorState} from '@codemirror/state'
import {StreamLanguage,bracketMatching,indentOnInput,syntaxHighlighting,HighlightStyle,foldGutter,foldKeymap,foldAll,unfoldAll,indentUnit,codeFolding,foldService} from '@codemirror/language'
import {tags as t} from '@lezer/highlight'
import {searchKeymap,highlightSelectionMatches,gotoLine} from '@codemirror/search'
import {defaultKeymap,indentWithTab} from '@codemirror/commands'
import {sql, StandardSQL,PLSQL, PostgreSQL, MySQL} from '@codemirror/lang-sql'
import {javascript} from '@codemirror/lang-javascript'
import {css} from '@codemirror/lang-css'
import {html} from '@codemirror/lang-html'
import {json} from '@codemirror/lang-json'
import {xml} from '@codemirror/lang-xml'
import {python} from '@codemirror/lang-python'
import {cpp,c,csharp,dart,java,kotlin} from '@codemirror/legacy-modes/mode/clike'
import {powerShell} from '@codemirror/legacy-modes/mode/powershell'
import {yaml} from '@codemirror/legacy-modes/mode/yaml'
import {shell} from '@codemirror/legacy-modes/mode/shell'
import {go} from '@codemirror/legacy-modes/mode/go'
import {ruby} from '@codemirror/legacy-modes/mode/ruby'
import {rust} from '@codemirror/legacy-modes/mode/rust'
import * as pretty from 'prettier/standalone'
import * as babel from 'prettier/plugins/babel'
import * as estree from 'prettier/plugins/estree'
import * as typescript from 'prettier/plugins/typescript'
import * as htmlP from 'prettier/plugins/html'
import * as postcss from 'prettier/plugins/postcss'
import {format as sqlformat} from 'sql-formatter'
import MD from 'markdown-it'
let stream={cpp,c,csharp,dart,java,kotlin,ps1:powerShell,yaml,sh:shell,go,rb:ruby,rs:rust}
const syntax=k=>stream[k]?StreamLanguage.define(stream[k]):({sql:()=>sql({dialect:StandardSQL}),plsql:()=>sql({dialect:PLSQL}),pgsql:()=>sql({dialect:PostgreSQL}),mysql:()=>sql({dialect:MySQL}),js:()=>javascript({jsx:true}),ts:()=>javascript({typescript:true,jsx:true}),json,xml,css,html,py:python})[k]?.()||[]
const colors=HighlightStyle.define([
 {tag:[t.keyword,t.modifier,t.operatorKeyword,t.controlKeyword,t.meta],color:'var(--key)',fontWeight:'600'},
 {tag:[t.string,t.regexp,t.special(t.string)],color:'var(--str)'},
 {tag:[t.number,t.bool,t.null,t.constant(t.name)],color:'var(--num)'},
 {tag:[t.typeName,t.tagName,t.function(t.variableName),t.attributeName,t.className,t.propertyName],color:'var(--fun)'},
 {tag:t.comment,color:'var(--muted)',fontStyle:'italic'},{tag:[t.operator,t.bracket],color:'var(--op)'}])
const sqlfold=foldService.of((s,a,b)=>{
 let l=s.doc.lineAt(a),v=l.text.trim(),end=0
 if(!/^(SELECT\b|BEGIN\b|DECLARE\b|CREATE\b|IF\b|LOOP\b)|\($/i.test(v))return null
 for(let i=l.number+1;i<=s.doc.lines;i++){
  let x=s.doc.line(i);if(!x.text.trim())continue
  end=x.to;if(/;\s*$/.test(x.text)&&!/^begin|^declare|^create|^if|^loop/i.test(v)||/^\s*(?:end\b|\/)/i.test(x.text))break
 }
 return end>b?{from:b,to:end}:null
})
export const mount=(node,text,lang,o={})=>{
 let ext=[syntax(lang),syntaxHighlighting(colors),bracketMatching(),highlightSpecialChars(),EditorView.contentAttributes.of({'aria-label':o.ro?'原始文字唯讀預覽':'編輯程式碼',spellcheck:'false',autocomplete:'off'}),EditorState.tabSize.of(o.tab||2),indentUnit.of(' '.repeat(o.tab||2)),indentOnInput(),highlightSelectionMatches(),EditorState.readOnly.of(!!o.ro),EditorView.editable.of(!o.ro),keymap.of([...defaultKeymap,...searchKeymap,...foldKeymap,...(o.ro?[]:[indentWithTab])]),EditorView.updateListener.of(u=>{if(u.docChanged||u.selectionSet||u.focusChanged&&u.view.hasFocus)o.change?.(u.state.doc.toString(),u.state.selection.main,u.docChanged)})]
 if(o.compare){
 let lines=text.split('\n'),d=Decoration.line({class:o.css}),offset=0,marks=[]
 for(let l of lines){if(!o.compare.has(l))marks.push(d.range(offset));offset+=l.length+1}
 ext.push(EditorView.decorations.of(Decoration.set(marks)))
 }
 if(!o.ro)ext.push(highlightActiveLine(),highlightActiveLineGutter(),drawSelection())
 if(o.lines!==false)ext.push(lineNumbers())
 if(o.fold!==false)ext.push(foldGutter(),codeFolding(),...(/sql/.test(lang)?[sqlfold]:[]))
 if(o.wrap!==false)ext.push(EditorView.lineWrapping)
 if(o.space)ext.push(highlightWhitespace())
 let view=new EditorView({parent:node,doc:text,extensions:ext})
 return view
}
export {foldAll,unfoldAll,gotoLine}
const md=new MD({html:false,linkify:false,breaks:true})
md.renderer.rules.image=(tokens,i)=>'〔圖片 · '+md.utils.escapeHtml(tokens[i].content)+'〕'
md.renderer.rules.link_open=(tokens,i)=>'<span class="inertLink" title="'+md.utils.escapeHtml(tokens[i].attrGet('href')||'')+'">'
md.renderer.rules.link_close=()=>'</span>'
export function markdown(text){return md.render(text).replace(/<li>\[([ xX])\] /g,(_,k)=>'<li class="mCheck"><input type="checkbox" disabled '+(k===' '?'':'checked')+'> ')}
export async function formatCode(text,lang,tab=2,width=90){
 if(lang.endsWith('sql')){
  let opts={language:({pgsql:'postgresql'})[lang]||lang,tabWidth:tab,keywordCase:'upper',linesBetweenQueries:1,expressionWidth:Math.min(width,64)}
  let skeleton=text.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|--[^\n]*|\/\*[\s\S]*?\*\//g,'?'),a=0
  if(/['"]|\/\*|\bselect\s+from\b|\b(?:from|where|and|or|select|join)\s*;?\s*$/i.test(skeleton))throw Error('請檢查引號、註解或 SQL 子句。')
  for(let k of skeleton)if(k==='(')a++;else if(k===')'&&--a<0)throw Error('括號不成對。')
  if(a)throw Error('括號不成對。')
  let result=text.split(/^([ \t]*\/[ \t]*\r?)$/gm).map((s,i)=>i%2?s:s.trim()?sqlformat(s,opts).trim():s.trim()).join('\n').trim()
  const literals=s=>s.match(/'(?:[^']|'')*'|"(?:[^"]|"")*"|\/\*[\s\S]*?\*\/|--[^\n]*/g)
  if(JSON.stringify(literals(text))!==JSON.stringify(literals(result)))throw Error('格式化會影響字串或註解，已停止。')
  return result
 }
 if(lang==='json')JSON.parse(text)
 const parser={js:'babel',ts:'typescript',css:'css',html:'html',json:'json'}[lang]
 if(!parser)throw Error('這個語言目前只提供閱讀、上色與縮排。')
 return (await pretty.format(text,{parser,plugins:[babel,estree,typescript,htmlP,postcss],printWidth:width,tabWidth:tab,embeddedLanguageFormatting:'off',endOfLine:'lf'})).trimEnd()
}
