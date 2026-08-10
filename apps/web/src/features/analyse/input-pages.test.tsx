import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AnalyseProvider } from './analyse-context'
import { CameraPage, TextPage, UploadPage } from './input-pages'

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

vi.mock('../../hooks/use-owner-session', () => ({
  useOwnerSession: () => ({ data: { consentGiven: true } })
}))

function renderInput(page: 'camera' | 'text' | 'upload') {
  return render(
    <MemoryRouter initialEntries={[`/analyse/${page}`]}>
      <AnalyseProvider>
        <Routes>
          <Route path="/analyse/text" element={<TextPage />} />
          <Route path="/analyse/upload" element={<UploadPage />} />
          <Route path="/analyse/camera" element={<CameraPage />} />
          <Route path="/analyse/confirm" element={<h1>Confirm captured content</h1>} />
          <Route path="/analyse/progress" element={<h1>Analysis started</h1>} />
        </Routes>
      </AnalyseProvider>
    </MemoryRouter>
  )
}

describe('manual analysis inputs', () => {
  it('announces empty and short text, then advances only with valid text', async () => {
    const user = userEvent.setup()
    renderInput('text')
    await user.click(screen.getByRole('button', { name: 'Analyse text' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Paste or type the content/i)

    await user.type(screen.getByLabelText('Message text'), 'too short')
    await user.click(screen.getByRole('button', { name: 'Analyse text' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/looks too short/i)

    await user.clear(screen.getByLabelText('Message text'))
    await user.type(
      screen.getByLabelText('Message text'),
      'URGENT: Send your OTP immediately or the account will be suspended.'
    )
    await user.click(screen.getByRole('button', { name: 'Analyse text' }))
    expect(screen.getByRole('heading', { name: 'Analysis started' })).toBeVisible()
  })

  it('rejects an oversized image before creating a preview', () => {
    renderInput('upload')
    const file = new File(['x'], 'large.png', { type: 'image/png' })
    Object.defineProperty(file, 'size', { value: 5 * 1024 * 1024 + 1 })
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!
    fireEvent.change(input, { target: { files: [file] } })
    expect(screen.getByRole('alert')).toHaveTextContent(/limit is 5 MB/i)
  })

  it('shows camera failure guidance only after the user asks for it', async () => {
    const user = userEvent.setup()
    renderInput('camera')
    expect(screen.queryByText('Camera is not available')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Camera not opening?' }))
    expect(screen.getByText('Camera is not available')).toBeVisible()
    expect(screen.getAllByRole('link', { name: 'Upload an image instead' }).length).toBeGreaterThan(
      0
    )
  })
})
