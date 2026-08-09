import type { ReactNode } from 'react'
import { Card } from './primitives'

export function ResultHero({ children }: { children: ReactNode }) {
  return <section className="result-hero">{children}</section>
}

export function AnswerBlock({
  title,
  children,
  accent = false
}: {
  title: string
  children: ReactNode
  accent?: boolean
}) {
  return (
    <div className={`answer-block${accent ? ' answer-block--accent' : ''}`}>
      <h3>{title}</h3>
      {children}
    </div>
  )
}

export function EvidenceList({ items }: { items: string[] }) {
  return (
    <ul className="evidence">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

export function SafeActionPanel({
  title,
  children,
  note
}: {
  title: string
  children: ReactNode
  note?: ReactNode
}) {
  return (
    <Card surface>
      <h4>{title}</h4>
      <div className="stack mt-2">{children}</div>
      {note ? <div className="muted mt-2 caption-copy">{note}</div> : null}
    </Card>
  )
}
