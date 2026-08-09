import type { RiskLevel, WhatsAppConnectionStatus } from '@kakisteps/domain'
import type { ReactNode } from 'react'

export function RiskBadge({
  risk,
  label,
  large = false,
  compact = false
}: {
  risk: RiskLevel | 'unknown' | 'failed'
  label: string
  large?: boolean
  compact?: boolean
}) {
  const icon =
    risk === 'high'
      ? '!'
      : risk === 'medium'
        ? '△'
        : risk === 'low'
          ? '✓'
          : risk === 'failed'
            ? '×'
            : '?'
  return (
    <span
      className={`risk risk--${risk}${large ? ' risk--lg' : ''}${compact ? ' risk--compact' : ''}`}
      aria-label={label}
    >
      <span aria-hidden="true">{icon}</span>
      {label}
    </span>
  )
}

export function StatusBadge({
  status,
  label,
  pulse = false
}: {
  status: WhatsAppConnectionStatus | 'offline' | 'service'
  label: string
  pulse?: boolean
}) {
  const variant =
    status === 'ready'
      ? 'live'
      : status === 'paused' || status === 'reconnecting' || status === 'service'
        ? 'warn'
        : 'off'
  return (
    <span className={`status status--${variant}`}>
      <span className={pulse ? 'pulse-dot' : 'dot'} aria-hidden="true" />
      {label}
    </span>
  )
}

export function Chip({
  children,
  variant = 'default',
  className = ''
}: {
  children: ReactNode
  variant?: 'default' | 'accent' | 'solid' | 'muted'
  className?: string
}) {
  return (
    <span
      className={`chip${variant === 'default' ? '' : ` chip--${variant}`}${className ? ` ${className}` : ''}`}
    >
      {children}
    </span>
  )
}

export function FilterChip({
  pressed,
  children,
  onClick
}: {
  pressed: boolean
  children: ReactNode
  onClick(): void
}) {
  return (
    <button className="chip" type="button" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  )
}
