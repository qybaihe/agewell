import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'

interface FieldFrameProps {
  id: string
  label: string
  hint?: string
  error?: string | null
  children: ReactNode
}

export function FieldFrame({ id, label, hint, error, children }: FieldFrameProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint ? (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="error" id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function TextInput({
  label,
  hint,
  error,
  id: providedId,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
  error?: string | null
}) {
  const generatedId = useId()
  const id = providedId ?? generatedId
  const describedBy = [
    hint ? `${id}-hint` : '',
    error ? `${id}-error` : '',
    props['aria-describedby']
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <input
        {...props}
        id={id}
        className={`input${error ? ' is-error' : ''}${className ? ` ${className}` : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
      />
    </FieldFrame>
  )
}

export function TextArea({
  label,
  hint,
  error,
  id: providedId,
  className = '',
  children,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  hint?: string
  error?: string | null
}) {
  const generatedId = useId()
  const id = providedId ?? generatedId
  const describedBy = [
    hint ? `${id}-hint` : '',
    error ? `${id}-error` : '',
    props['aria-describedby']
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <textarea
        {...props}
        id={id}
        className={`textarea${error ? ' is-error' : ''}${className ? ` ${className}` : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
      >
        {children}
      </textarea>
    </FieldFrame>
  )
}

export function CharacterCount({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p className="char-count" id={id} aria-live="polite">
      {children}
    </p>
  )
}

export function ConsentCard({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  invalid = false
}: {
  checked: boolean
  onChange(checked: boolean): void
  label: string
  description: string
  disabled?: boolean
  invalid?: boolean
}) {
  return (
    <label className="consent">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="box" aria-hidden="true" />
      <span>
        <span className="consent__label">{label}</span>
        <span className="consent__sub">{description}</span>
      </span>
    </label>
  )
}

export function SwitchControl({
  checked,
  onChange,
  label,
  disabled = false
}: {
  checked: boolean
  onChange(checked: boolean): void
  label: string
  disabled?: boolean
}) {
  return (
    <label className="switch">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="track" aria-hidden="true" />
      <span className="switch__label">{label}</span>
    </label>
  )
}

export interface RadioCardOption<T extends string> {
  value: T
  label: string
  description?: string
}

export function RadioCardGroup<T extends string>({
  label,
  name,
  value,
  options,
  onChange
}: {
  label: string
  name: string
  value: T | null
  options: RadioCardOption<T>[]
  onChange(value: T): void
}) {
  return (
    <div className="radio-cards" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label className="radio-card" key={option.value}>
          <input
            type="radio"
            name={name}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span className="dot-out" aria-hidden="true" />
          <span>
            <span className="radio-card__label">{option.label}</span>
            {option.description ? (
              <span className="radio-card__sub">{option.description}</span>
            ) : null}
          </span>
        </label>
      ))}
    </div>
  )
}
