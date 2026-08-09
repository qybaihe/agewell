import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalysisOutcome } from '@kakisteps/domain'
import { ResultPage } from './result-page'
import { createQueryClient } from '../../lib/query-client'

const state = vi.hoisted(() => ({ outcome: null as AnalysisOutcome | null }))

vi.mock('./analyse-context', () => ({
  useAnalyse: () => ({
    input: { kind: 'text', text: 'fixture', demoLabel: null },
    outcome: state.outcome,
    reset: vi.fn()
  })
}))

vi.mock('../../hooks/use-owner-session', () => ({
  useOwnerSession: () => ({ data: { speechEnabled: false } })
}))

vi.mock('../../i18n/i18n-provider', async () => {
  const { translate } = await import('../../i18n/copy')
  return {
    useI18n: () => ({
      language: 'en',
      isSaving: false,
      setLanguage: () => undefined,
      t: (key: Parameters<typeof translate>[1], values?: Record<string, string | number>) =>
        translate('en', key, values)
    })
  }
})

vi.mock('../../app/realtime-provider', () => ({
  useRealtime: () => ({ connection: 'open' })
}))

vi.mock('../../app/toast-provider', () => ({
  useToast: () => ({ showToast: vi.fn() })
}))

function outcome(risk: 'low' | 'medium' | 'high', confidence = 0.94): AnalysisOutcome {
  return {
    status: 'ok',
    result: {
      kind: risk === 'low' ? 'appointment' : 'suspicious_message',
      risk,
      title: `${risk} fixture title`,
      simpleSummary: `${risk} fixture summary`,
      nextStep: `${risk} fixture next step`,
      deadline: risk === 'low' ? '2026-09-01T10:00:00+08:00' : null,
      location: risk === 'low' ? 'AMK Polyclinic' : null,
      evidence: ['Bounded evidence'],
      actions: risk === 'high' ? ['call_1799'] : [],
      officialUrl: null,
      confidence
    }
  }
}

function renderResult(): void {
  render(
    <MemoryRouter>
      <QueryClientProvider client={createQueryClient()}>
        <ResultPage />
      </QueryClientProvider>
    </MemoryRouter>
  )
}

describe('manual result states', () => {
  beforeEach(() => {
    state.outcome = null
  })

  it.each([
    ['low', 'Low risk'],
    ['medium', 'Medium risk'],
    ['high', 'High risk']
  ] as const)('renders the %s result with a non-colour label', (risk, label) => {
    state.outcome = outcome(risk)
    renderResult()
    expect(screen.getByLabelText(label)).toBeVisible()
    expect(screen.getByText(`${risk} fixture next step`)).toBeVisible()
  })

  it('treats low confidence as uncertain rather than safe', () => {
    state.outcome = outcome('low', 0.2)
    renderResult()
    expect(screen.getByLabelText('Can’t confirm')).toBeVisible()
    expect(screen.queryByLabelText('Low risk')).not.toBeInTheDocument()
  })

  it.each(['timeout', 'provider_error', 'parse_failure', 'invalid_input'] as const)(
    'renders %s as not analysed, never low risk',
    (reason) => {
      state.outcome = { status: 'not_analyzed', reason }
      renderResult()
      expect(screen.getByLabelText('Not analysed')).toBeVisible()
      expect(screen.queryByLabelText('Low risk')).not.toBeInTheDocument()
      expect(screen.getByRole('heading', { name: /wasn’t analysed/i })).toBeVisible()
    }
  )
})
