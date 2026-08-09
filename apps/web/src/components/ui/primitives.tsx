import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'

export function Container({
  reading = false,
  className = '',
  children
}: {
  reading?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={`container${reading ? ' container--reading' : ''}${className ? ` ${className}` : ''}`}
    >
      {children}
    </div>
  )
}

export function PageSection({
  children,
  className = '',
  id
}: {
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section className={`section${className ? ` ${className}` : ''}`} data-od-id={id}>
      {children}
    </section>
  )
}

export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`eyebrow${className ? ` ${className}` : ''}`}>{children}</p>
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="backlink" to={to}>
      {children}
    </Link>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'quiet'

function buttonClasses(
  variant: ButtonVariant,
  block: boolean,
  small: boolean,
  className: string
): string {
  return [
    'btn',
    variant === 'secondary' ? 'btn--secondary' : '',
    variant === 'accent' ? 'btn--accent' : '',
    variant === 'ghost' ? 'btn--ghost' : '',
    variant === 'quiet' ? 'btn--quiet' : '',
    block ? 'btn--block' : '',
    small ? 'btn--sm' : '',
    className
  ]
    .filter(Boolean)
    .join(' ')
}

export function Button({
  variant = 'primary',
  block = false,
  small = false,
  loading = false,
  className = '',
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  block?: boolean
  small?: boolean
  loading?: boolean
}) {
  return (
    <button
      {...props}
      className={buttonClasses(
        variant,
        block,
        small,
        `${className}${loading ? ' is-loading' : ''}`
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? <span className="btn__spinner" aria-hidden="true" /> : null}
      {children}
    </button>
  )
}

export function ButtonLink({
  variant = 'primary',
  block = false,
  small = false,
  className = '',
  children,
  ...props
}: LinkProps & {
  variant?: ButtonVariant
  block?: boolean
  small?: boolean
}) {
  return (
    <Link {...props} className={buttonClasses(variant, block, small, className)}>
      {children}
    </Link>
  )
}

export function ExternalButtonLink({
  href,
  variant = 'primary',
  block = false,
  small = false,
  className = '',
  children
}: {
  href: string
  variant?: ButtonVariant
  block?: boolean
  small?: boolean
  className?: string
  children: ReactNode
}) {
  const external = href.startsWith('http')
  return (
    <a
      className={buttonClasses(variant, block, small, className)}
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
    >
      {children}
    </a>
  )
}

export function Card({
  children,
  surface = false,
  className = ''
}: {
  children: ReactNode
  surface?: boolean
  className?: string
}) {
  return (
    <div className={`card${surface ? ' card--surface' : ''}${className ? ` ${className}` : ''}`}>
      {children}
    </div>
  )
}

export function Notice({
  title,
  children,
  variant = 'default',
  className = '',
  role
}: {
  title?: string
  children: ReactNode
  variant?: 'default' | 'strong' | 'accent' | 'alert'
  className?: string
  role?: 'alert' | 'status'
}) {
  const variantClass = variant === 'default' ? '' : ` notice--${variant}`
  return (
    <div className={`notice${variantClass}${className ? ` ${className}` : ''}`} role={role}>
      {title ? <p className="notice__title">{title}</p> : null}
      {typeof children === 'string' ? <p>{children}</p> : children}
    </div>
  )
}

export function InfoList({ items }: { items: Array<{ label: ReactNode; value: ReactNode }> }) {
  return (
    <ul className="infolist">
      {items.map((item, index) => (
        <li key={index}>
          <span className="k">{item.label}</span>
          <span className="v">{item.value}</span>
        </li>
      ))}
    </ul>
  )
}

export function Checklist({
  items,
  negative = false,
  numbered = false
}: {
  items: ReactNode[]
  negative?: boolean
  numbered?: boolean
}) {
  return (
    <ul className={`checklist${negative ? ' checklist--no' : ''}`}>
      {items.map((item, index) => (
        <li key={index}>
          <span className="mk">{numbered ? index + 1 : negative ? '×' : '✓'}</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

export function EmptyState({
  title,
  body,
  icon,
  children
}: {
  title: string
  body: string
  icon?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="empty__icon" aria-hidden="true">
        {icon ?? '—'}
      </div>
      <h1>{title}</h1>
      <p>{body}</p>
      {children}
    </div>
  )
}

export function LoadingPage({ label }: { label: string }) {
  return (
    <PageSection>
      <Container reading className="center">
        <div className="spinner" role="status" aria-label={label} />
        <p className="muted mt-3">{label}</p>
      </Container>
    </PageSection>
  )
}
