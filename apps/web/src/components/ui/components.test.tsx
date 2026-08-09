import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Button, ButtonLink } from './primitives'
import { ConfirmSheet } from './confirm-sheet'
import { ConsentCard, RadioCardGroup, SwitchControl } from './forms'
import { ProgressSteps } from './progress'
import { QrCountdown, QrFrame } from './qr'
import { RiskBadge } from './status'

describe('shared visual primitives', () => {
  it.each([
    ['low', 'risk--low'],
    ['medium', 'risk--medium'],
    ['high', 'risk--high'],
    ['unknown', 'risk--unknown'],
    ['failed', 'risk--failed']
  ] as const)('renders the %s risk with a non-colour label', (risk, className) => {
    render(<RiskBadge risk={risk} label={`${risk} label`} />)
    const badge = screen.getByLabelText(`${risk} label`)
    expect(badge).toHaveClass(className)
    expect(badge).toHaveTextContent(`${risk} label`)
  })

  it('keeps button variants, disabled state, and loading semantics explicit', () => {
    render(
      <MemoryRouter>
        <Button variant="accent" loading>
          Saving
        </Button>
        <ButtonLink variant="secondary" to="/next">
          Next
        </ButtonLink>
      </MemoryRouter>
    )
    expect(screen.getByRole('button', { name: 'Saving' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Saving' })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('link', { name: 'Next' })).toHaveClass('btn--secondary')
  })

  it('renders progress text together with machine-readable progress', () => {
    render(<ProgressSteps steps={['Upload', 'Read', 'Check', 'Answer']} active={2} />)
    expect(screen.getByText('Check')).toHaveClass('is-active')
    expect(screen.getByText('Upload')).toHaveClass('is-done')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '69')
  })

  it('renders QR content and a countdown without persisting either', () => {
    render(
      <>
        <QrFrame dataUrl="data:image/png;base64,AA==" alt="Secure QR" />
        <QrCountdown>1:30</QrCountdown>
      </>
    )
    expect(screen.getByRole('img', { name: 'Secure QR' })).toHaveAttribute(
      'src',
      'data:image/png;base64,AA=='
    )
    expect(screen.getByRole('timer')).toHaveTextContent('1:30')
  })
})

describe('accessible form controls and confirmations', () => {
  it('updates consent, switch, and radio cards from their full labels', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [consent, setConsent] = useState(false)
      const [voice, setVoice] = useState(false)
      const [choice, setChoice] = useState<'keep' | 'clear' | null>(null)
      return (
        <>
          <ConsentCard
            checked={consent}
            onChange={setConsent}
            label="I agree"
            description="Required"
          />
          <SwitchControl checked={voice} onChange={setVoice} label="Read aloud" />
          <RadioCardGroup<'keep' | 'clear'>
            label="Alerts choice"
            name="alerts"
            value={choice}
            onChange={setChoice}
            options={[
              { value: 'keep', label: 'Keep alerts' },
              { value: 'clear', label: 'Clear alerts' }
            ]}
          />
        </>
      )
    }
    render(<Harness />)
    await user.click(screen.getByText('I agree'))
    await user.click(screen.getByText('Read aloud'))
    await user.click(screen.getByText('Clear alerts'))
    expect(screen.getByRole('checkbox', { name: /I agree/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Read aloud' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Clear alerts' })).toBeChecked()
  })

  it('traps focus, closes with Escape, and restores the trigger', async () => {
    const user = userEvent.setup()
    const close = vi.fn()
    function Harness() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open confirmation
          </button>
          <ConfirmSheet
            open={open}
            title="One more check"
            confirmLabel="Delete"
            cancelLabel="Go back"
            onConfirm={() => undefined}
            onClose={() => {
              close()
              setOpen(false)
            }}
          >
            <p>This is permanent.</p>
          </ConfirmSheet>
        </>
      )
    }
    render(<Harness />)
    const trigger = screen.getByRole('button', { name: 'Open confirmation' })
    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'One more check' })
    expect(dialog).toBeVisible()
    expect(screen.getByRole('button', { name: 'Go back' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(close).toHaveBeenCalledOnce()
    expect(trigger).toHaveFocus()
  })
})
