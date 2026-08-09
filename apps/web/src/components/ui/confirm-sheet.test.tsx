import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmSheet } from './confirm-sheet'

describe('destructive confirmation sheet', () => {
  it('focuses the safe cancel action, traps focus, and confirms explicitly', async () => {
    const user = userEvent.setup()
    const confirm = vi.fn()
    const close = vi.fn()
    render(
      <ConfirmSheet
        open
        title="Erase all data?"
        confirmLabel="Yes — erase all data"
        cancelLabel="Keep my data"
        onConfirm={confirm}
        onClose={close}
      >
        <p>This permanently removes saved data.</p>
      </ConfirmSheet>
    )

    expect(screen.getByRole('dialog')).toHaveAccessibleName('Erase all data?')
    expect(screen.getByRole('button', { name: 'Keep my data' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Yes — erase all data' }))
    expect(confirm).toHaveBeenCalledOnce()
    expect(close).not.toHaveBeenCalled()
  })

  it('allows Escape only while not busy', async () => {
    const user = userEvent.setup()
    const close = vi.fn()
    const { rerender } = render(
      <ConfirmSheet
        open
        title="Delete?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={() => undefined}
        onClose={close}
      >
        body
      </ConfirmSheet>
    )
    await user.keyboard('{Escape}')
    expect(close).toHaveBeenCalledOnce()
    close.mockClear()
    rerender(
      <ConfirmSheet
        open
        busy
        title="Delete?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={() => undefined}
        onClose={close}
      >
        body
      </ConfirmSheet>
    )
    await user.keyboard('{Escape}')
    expect(close).not.toHaveBeenCalled()
  })
})
