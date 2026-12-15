import type { ReactNode } from 'react'

/** Inline: **fett**, _kursiv_ / *kursiv*, `code`, [[Wikilink|Text]], [Text](url). */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\)|(?<![\w*])_[^_]+_(?![\w])|(?<![\w*])\*[^*]+\*(?![\w*]))/g
  let last = 0
  let m: RegExpExecArray | null
  let n = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    const k = `${keyBase}-${n++}`
    if (t.startsWith('**')) out.push(<strong key={k}>{t.slice(2, -2)}</strong>)
    else if (t.startsWith('`')) out.push(<code key={k}>{t.slice(1, -1)}</code>)
    else if (t.startsWith('[[')) out.push(<span key={k} className="md-link">{t.slice(2, -2).split('|').pop()}</span>)
    else if (t.startsWith('[')) {
      const [, label, url] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t) ?? []
      out.push(/^https?:\/\//.test(url ?? '') ? <a key={k} href={url} target="_blank" rel="noreferrer">{label}</a> : <span key={k}>{label}</span>)
    } else out.push(<em key={k}>{t.slice(1, -1)}</em>)
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

const cells = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))

/** Kleiner, sicherer Markdown-Renderer (ohne HTML-Injektion) für Vault-Dokumente. */
export default function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let key = 0
  while (i < lines.length) {
    const line = lines[i]
    const t = line.trim()
    const k = `b${key++}`
    if (!t) { i++; continue }
    const h = /^(#{1,6})\s+(.+)$/.exec(t)
    if (h) {
      const level = Math.min(4, h[1].length + 1)
      const Tag = `h${level}` as 'h2'
      blocks.push(<Tag key={k} className="md-h">{inline(h[2], k)}</Tag>)
      i++
      continue
    }
    if (t.startsWith('|') && /^\|?\s*:?-{3,}/.test(lines[i + 1]?.trim() ?? '')) {
      const header = cells(t)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(cells(lines[i++]))
      blocks.push(
        <div key={k} className="md-table-wrap">
          <table className="md-table">
            <thead><tr>{header.map((c, j) => <th key={j}>{inline(c, `${k}h${j}`)}</th>)}</tr></thead>
            <tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c, `${k}r${ri}c${j}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      )
      continue
    }
    if (/^([-*+]|\d+\.)\s+/.test(t)) {
      const items: ReactNode[] = []
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        const raw = lines[i].trim().replace(/^([-*+]|\d+\.)\s+/, '')
        const task = /^\[([ xX])\]\s+(.*)$/.exec(raw)
        items.push(
          <li key={i} className={task ? 'md-task' : undefined}>
            {task && <span className={`md-check${task[1] !== ' ' ? ' on' : ''}`}>{task[1] !== ' ' ? '✓' : ''}</span>}
            {inline(task ? task[2] : raw, `${k}l${i}`)}
          </li>,
        )
        i++
      }
      blocks.push(/^\d+\./.test(t) ? <ol key={k}>{items}</ol> : <ul key={k}>{items}</ul>)
      continue
    }
    if (t.startsWith('>')) {
      const quote: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) quote.push(lines[i++].trim().replace(/^>\s?/, ''))
      blocks.push(<blockquote key={k}>{inline(quote.join(' '), k)}</blockquote>)
      continue
    }
    if (/^(-{3,}|\*{3,})$/.test(t)) { blocks.push(<hr key={k} />); i++; continue }
    const para: string[] = []
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\||[-*+]\s|\d+\.\s|>)/.test(lines[i].trim())) para.push(lines[i++].trim())
    if (para.length === 0) { para.push(t); i++ }
    blocks.push(<p key={k}>{inline(para.join(' '), k)}</p>)
  }
  return <div className="markdown">{blocks}</div>
}
