import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface ChoiceContentProps {
  title: string
  description: ReactNode
  icon?: ReactNode
  aside?: ReactNode
}

function ChoiceContent({ title, description, icon, aside }: ChoiceContentProps) {
  return (
    <>
      {icon ? (
        <span className="choice__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="choice__body">
        <span className="choice__title">{title}</span>
        <span className="choice__desc">{description}</span>
      </span>
      {aside ?? (
        <span className="choice__go" aria-hidden="true">
          →
        </span>
      )}
    </>
  )
}

export function ChoiceLink({ to, ...content }: ChoiceContentProps & { to: string }) {
  return (
    <Link className="choice" to={to}>
      <ChoiceContent {...content} />
    </Link>
  )
}

export const ActionCard = ChoiceLink

export function ChoiceButton({
  onClick,
  disabled = false,
  ...content
}: ChoiceContentProps & { onClick(): void; disabled?: boolean }) {
  return (
    <button className="choice choice--button" type="button" onClick={onClick} disabled={disabled}>
      <ChoiceContent {...content} />
    </button>
  )
}
