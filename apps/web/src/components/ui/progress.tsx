export function Spinner({ label }: { label: string }) {
  return <div className="spinner" role="status" aria-label={label} />
}

export function PulseDot() {
  return <span className="pulse-dot" aria-hidden="true" />
}

export function ProgressBar({ value }: { value: number }) {
  const bounded = Math.max(0, Math.min(100, value))
  return (
    <div
      className="progressbar"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={bounded}
    >
      <i style={{ width: `${bounded}%` }} />
    </div>
  )
}

export function ProgressSteps({ steps, active }: { steps: string[]; active: number }) {
  return (
    <>
      <ol className="steps" aria-live="polite">
        {steps.map((label, index) => (
          <li
            key={label}
            className={index < active ? 'is-done' : index === active ? 'is-active' : ''}
          >
            {label}
          </li>
        ))}
      </ol>
      <ProgressBar value={25 + active * 22} />
    </>
  )
}
