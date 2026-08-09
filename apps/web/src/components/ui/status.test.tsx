import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RiskBadge, StatusBadge } from './status'

describe('status components', () => {
  it.each([
    ['low', 'Low risk'],
    ['medium', 'Medium risk'],
    ['high', 'High risk'],
    ['unknown', 'Needs review'],
    ['failed', 'Not analysed']
  ] as const)('exposes the %s risk in text', (risk, label) => {
    render(<RiskBadge risk={risk} label={label} />)
    expect(screen.getByLabelText(label)).toHaveTextContent(label)
  })

  it.each([
    ['ready', 'Listening'],
    ['paused', 'Monitoring is paused'],
    ['reconnecting', 'Restoring connection'],
    ['auth_failure', 'Scan a new QR code']
  ] as const)('exposes the %s connection state in text', (status, label) => {
    render(<StatusBadge status={status} label={label} />)
    expect(screen.getByText(label)).toBeVisible()
  })
})
