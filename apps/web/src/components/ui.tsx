import type { ReactNode, ButtonHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n.js'

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-4">
      <div className="mx-auto flex min-h-screen flex-col">{children}</div>
    </div>
  )
}

export function Header({ title, backTo }: { title: string; backTo?: string }) {
  const { t } = useI18n()
  return (
    <header className="mb-4 flex items-center gap-3">
      {backTo ? (
        <Link
          to={backTo}
          className="touch-target inline-flex items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-base font-medium text-[var(--color-primary)]"
          aria-label={t('back')}
        >
          ← {t('back')}
        </Link>
      ) : (
        <span className="touch-target inline-flex items-center rounded-xl bg-[var(--color-primary)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-primary)]">
          {t('appName')}
        </span>
      )}
      <h1 className="m-0 text-2xl font-bold leading-tight">{title}</h1>
    </header>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow)] ${className}`}
    >
      {children}
    </section>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  full?: boolean
}

export function Button({ variant = 'primary', full, className = '', ...rest }: ButtonProps) {
  const base =
    'touch-target inline-flex items-center justify-center gap-2 rounded-[var(--radius)] px-5 py-3 text-lg font-semibold transition-colors disabled:opacity-50'
  const styles: Record<ButtonVariant, string> = {
    primary: 'bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:bg-[var(--color-primary-strong)]',
    secondary:
      'bg-[var(--color-surface)] text-[var(--color-primary)] border border-[var(--color-primary)] hover:bg-[#eef6f1]',
    danger: 'bg-[var(--color-risk-high)] text-white hover:opacity-90',
    ghost: 'bg-transparent text-[var(--color-primary)] hover:bg-[#eef6f1]'
  }
  return (
    <button className={`${base} ${styles[variant]} ${full ? 'w-full' : ''} ${className}`} {...rest} />
  )
}

export function RiskBadge({ risk }: { risk: 'low' | 'medium' | 'high' }) {
  const { t } = useI18n()
  const map = {
    low: { label: t('riskLow'), bg: 'var(--color-risk-low-bg)', fg: 'var(--color-risk-low)' },
    medium: { label: t('riskMedium'), bg: 'var(--color-risk-medium-bg)', fg: 'var(--color-risk-medium)' },
    high: { label: t('riskHigh'), bg: 'var(--color-risk-high-bg)', fg: 'var(--color-risk-high)' }
  }
  const m = map[risk]
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-base font-bold"
      style={{ background: m.bg, color: m.fg }}
    >
      <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: m.fg }} />
      {m.label}
    </span>
  )
}

export function StatusPill({ text, tone = 'neutral' }: { text: string; tone?: 'ok' | 'warn' | 'bad' | 'neutral' }) {
  const colors = {
    ok: { bg: 'var(--color-risk-low-bg)', fg: 'var(--color-risk-low)' },
    warn: { bg: 'var(--color-risk-medium-bg)', fg: 'var(--color-risk-medium)' },
    bad: { bg: 'var(--color-risk-high-bg)', fg: 'var(--color-risk-high)' },
    neutral: { bg: '#eef1f4', fg: 'var(--color-muted)' }
  }
  const c = colors[tone]
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold"
      style={{ background: c.bg, color: c.fg }}
    >
      <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: c.fg }} />
      {text}
    </span>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3" role="status" aria-live="polite">
      <span
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-4 border-[var(--color-border)] border-t-[var(--color-primary)]"
      />
      {label ? <span className="text-[var(--color-muted)]">{label}</span> : null}
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onCancel
}: {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  if (!open) return null
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-md rounded-[var(--radius-lg)] bg-[var(--color-surface)] p-6 shadow-xl">
        <h2 id="confirm-title" className="m-0 text-xl font-bold">
          {title}
        </h2>
        <p className="mt-2 text-[var(--color-muted)]">{body}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onCancel}>
            {t('cancel')}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
