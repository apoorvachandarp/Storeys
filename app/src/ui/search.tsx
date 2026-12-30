// Search: books, what you said, the words you marked, and the pages of every book.
import type { ComponentChildren } from 'preact'
import { S, T, bookOf, closeSearch, desk, openBook, pct, searchAll, searchInside, searchLocked, set, shelf, visit } from '../app'
import { lastUsed, plain, squash, type Book, type Moment } from '../core'
import { TOUCH } from '../store'
import { I, P, when } from './bits'

/** Shows which part of some text matches. */
function Hit({ text, words }: { text: string; words: string[] }) {
  const flat = plain(text), on = Array<boolean>(text.length).fill(false)
  for (const w of words) for (let i = flat.indexOf(w); i >= 0; i = flat.indexOf(w, i + 1)) on.fill(true, i, i + w.length)
  const out: ComponentChildren[] = []; for (let i = 0; i < text.length;) { let j = i; while (j < text.length && on[j] === on[i]) j++; out.push(on[i] ? <mark>{text.slice(i, j)}</mark> : text.slice(i, j)); i = j }
  return <>{out}</>
}
/** The part of a long quote where the first match is. */
const around = (s: string, words: string[]) => { const i = Math.max(0, Math.min(...words.map((w) => plain(s).indexOf(w)).filter((x) => x >= 0), s.length) - 30); return i ? '…' + s.slice(i) : s }
interface Row { key: string; run: () => void; art: ComponentChildren; main: ComponentChildren; sub?: ComponentChildren; end?: ComponentChildren }
export function Search() {
  const big = desk(), q = plain(squash(S.find)), words = q ? q.split(' ') : [], all = (s: string) => { const f = plain(s); return words.every((w) => f.includes(w)) }
  const key = (b: Book) => plain(b.title).replace(/^(the|a|an) /, ''), rank = (b: Book) => (key(b).startsWith(q) ? 0 : plain(b.title).includes(q) ? 1 : 2), recent = [...shelf()].sort((a, b) => lastUsed(b) - lastUsed(a))
  const books = q ? recent.filter((b) => all(`${b.title} ${b.author}`)).sort((a, b) => rank(a) - rank(b)) : recent
  const notes = q ? S.moments.filter((m) => m.ask === undefined && all(`${m.text} ${m.quote}`)).sort((a, b) => b.at - a.at).slice(0, 30) : []
  const tower = (b: Book) => <svg aria-hidden="true" width="30" height="38" viewBox="0 0 30 38" style="flex:none"><path d="M0 0h30v38H0z" fill={T().b[b.color]} /><path d="M5 9h8v8H5zM17 9h8v8h-8zM5 22h8v8H5zM17 22h8v8h-8z" fill={b.status === 'want' ? 'rgba(255,255,255,.25)' : '#FFE79A'} /></svg>
  const bookRow = (b: Book): Row => ({ key: `b${b.id}`, run: () => openBook(b.id), art: tower(b), main: <Hit text={b.title} words={words} />, sub: <Hit text={b.author} words={words} />, end: b.status === 'want' ? 'Not started' : b.status === 'finished' ? 'Finished' : `${pct(b)}%` })
  const noteRow = (m: Moment): Row => ({ key: `m${m.id}`, run: () => visit(m.id), art: <svg aria-hidden="true" width="30" height="30" style="flex:none"><path d="M0 0h30v30H0z" fill={m.kind === 'mark' ? '#FFE79A' : '#FF5470'} /><path d={m.kind === 'voice' ? 'M11 8l11 7-11 7z' : 'M8 9h14v3H8zM8 15h14v3H8zM8 21h8v3H8z'} fill="#200E2B" /></svg>, main: <span class="two">{m.text ? <Hit text={m.text} words={words} /> : <>“<Hit text={squash(m.quote)} words={words} />”</>}</span>, sub: m.text && !all(m.text) ? <>{bookOf(m.book)?.title}: “<Hit text={around(squash(m.quote), words)} words={words} />”</> : `${bookOf(m.book)?.title}. ${when(m.at)}` })
  const groups: { name: string; rows: Row[]; more?: Row }[] = []
  if (!q) groups.push({ name: 'Your books, latest first', rows: books.map(bookRow) })
  else {
    if (books.length) groups.push({ name: 'Books', rows: books.map(bookRow) })
    if (notes.length) groups.push({ name: 'Things you said or marked', rows: notes.map(noteRow) })
    for (const { book, found } of S.inside) {
      const b = bookOf(book); if (!b) continue
      const r: Row[] = found.slice(0, 3).map((f) => ({ key: `f${book}${f.at}`, run: () => openBook(book, f.at, '', '', [f.at, f.at + f.length]), art: null, main: <span class="two" style="font-weight:500">{f.before}<mark>{f.hit}</mark>{f.after}</span>, end: `${pct(b, f.at)}%` }))
      if (found.length > 3) r.push({ key: `a${book}`, run: () => searchInside(book), art: null, main: <span style="color:#FFE79A">See all {found.length >= 100 ? 'places' : `${found.length} places`} in {b.title}</span> })
      groups.push({ name: `Inside ${b.title}`, rows: r })
    }
  }
  const rows = groups.flatMap((g) => g.rows), at = Math.min(S.row, rows.length - 1); let n = -1
  const keys = (e: KeyboardEvent) => {
    if (e.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); set({ row: Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))) }); requestAnimationFrame(() => document.getElementById(`hit${S.row}`)?.scrollIntoView({ block: 'nearest' })) }
    else if (e.key === 'Enter') { e.preventDefault(); if (big || q) rows[Math.max(0, at)]?.run() }
  }
  const field = <div class="row" style={big ? 'flex:none;padding:16px 10px 14px 22px;border-bottom:1px solid rgba(255,255,255,.14)' : 'flex:none;padding:0 calc(var(--side) - 16px) 0 var(--side)'}>{big && <span aria-hidden="true" style="margin-right:12px"><P d={I.search} size={22} /></span>}
    <input class="field grow" role="combobox" aria-expanded={rows.length > 0} aria-controls="hits" aria-activedescendant={at >= 0 ? `hit${at}` : undefined} autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="search" ref={(e) => { if (e && !e.dataset.f) { e.dataset.f = '1'; e.focus({ preventScroll: true }) } }} aria-label="Search your books, your notes and every page" placeholder={big ? 'A book, an author, something you said, or any words in your books' : 'A book, or any words'} value={S.find} onKeyDown={keys} onInput={(e) => void searchAll(e.currentTarget.value)} style={big ? 'background:none;color:#fff;padding:0;font-size:20px;outline:none' : ''} />
    <button class="tool" style={big ? '' : 'height:48px;font-weight:700;font-size:16px'} onClick={closeSearch}>Close</button></div>
  const list = <div id="hits" role="listbox" aria-label="What was found" class="scroll grow" style={`padding:6px 0 ${big ? 14 : 40}px`}>
    {groups.map((g) => <div role="group" aria-label={g.name}><h2 class="cut" style="padding:16px var(--side) 6px;font-size:15px;color:#D9CDE6">{g.name}</h2>{g.rows.map((r) => { n++; const k = n, on = k === at && (big || !!q); return <button key={r.key} id={`hit${k}`} role="option" aria-selected={on} class="row line" style={`width:100%;min-height:${r.art ? 58 : 46}px;padding:7px var(--side);gap:14px;text-align:left;${on && big ? 'background:rgba(255,255,255,.16)' : ''}`} onClick={r.run}>{r.art}<span class="grow"><span style="display:block;font:600 17px/1.3 Gabarito,sans-serif">{r.main}</span>{r.sub && <span class="cut" style="display:block;margin-top:2px;font-size:14px;color:#E6DDF0">{r.sub}</span>}</span>{r.end && <span style="flex:none;font-weight:600;font-size:14px;color:#E6DDF0">{r.end}</span>}</button> })}</div>)}
    {q.length > 2 && !S.diving && S.shut > 0 && <div style="padding:16px var(--side) 4px"><button class="mid" onClick={() => void searchLocked()}>Look inside {S.shut === 1 ? '1 linked book' : `${S.shut} linked books`} too</button><p style="margin-top:8px;font-size:15px;line-height:1.4;color:#E6DDF0">Your browser asks for permission first.</p></div>}
    {q && S.diving && <p role="status" style="padding:16px var(--side);color:#E6DDF0">Looking inside your books…</p>}
    {q && !rows.length && !S.diving && <div style="padding:22px var(--side)"><p style="font:600 19px/1.35 Gabarito,sans-serif">Nothing matches “{squash(S.find)}”</p><p style="margin:6px 0 16px;line-height:1.4;color:#E6DDF0">{q.length < 3 ? 'Type one more letter to look inside your books too.' : 'Try fewer words, or part of a name.'}</p><button class="mid" onClick={() => { closeSearch(); set({ tab: 'choose' }) }}>Add a book</button></div>}
  </div>
  if (!big) return <div class="fill" style={`background:${T().panel};padding-top:${Math.max(S.T, 14) + 6}px;display:flex;flex-direction:column;z-index:6`}>{field}{list}</div>
  return <div class="fill" style="z-index:6;background:rgba(14,6,20,.55)" onClick={(e) => { if (e.target === e.currentTarget) closeSearch() }}><div class="pop" role="dialog" aria-label="Search" style={`--side:22px;left:50%;transform:translateX(-50%);animation:none;top:${Math.max(S.T + 10, Math.round(S.H * (TOUCH ? 0.05 : 0.09)))}px;width:min(740px,calc(100% - 32px));max-height:${Math.min(Math.round(S.H * 0.8), S.V - Math.round(S.H * 0.05) - S.T - 24)}px;display:flex;flex-direction:column;background:${T().panel};color:#fff`}>{field}{list}
    {!TOUCH && <div class="row" style="flex:none;gap:16px;padding:10px 22px;border-top:1px solid rgba(255,255,255,.14);font-size:14px;color:#D9CDE6"><span>Up and down to choose</span><span>Enter to open</span><span>Esc to close</span></div>}</div></div>
}
