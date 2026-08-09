import { afterEach, describe, expect, it, vi } from 'vitest'
import { shareSafeSummary } from './share'

function setNavigatorProperty(name: 'share' | 'clipboard', value: unknown): void {
  Object.defineProperty(navigator, name, { configurable: true, value })
}

describe('family sharing', () => {
  afterEach(() => vi.restoreAllMocks())

  it('prefers Web Share without changing the supplied summary', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    setNavigatorProperty('share', share)
    await expect(shareSafeSummary('KakiSteps SG', 'Safe summary')).resolves.toBe('shared')
    expect(share).toHaveBeenCalledWith({ title: 'KakiSteps SG', text: 'Safe summary' })
  })

  it('falls back to the clipboard when Web Share fails', async () => {
    setNavigatorProperty('share', vi.fn().mockRejectedValue(new Error('not supported')))
    const writeText = vi.fn().mockResolvedValue(undefined)
    setNavigatorProperty('clipboard', { writeText })
    await expect(shareSafeSummary('Title', 'Only this text')).resolves.toBe('copied')
    expect(writeText).toHaveBeenCalledWith('Only this text')
  })

  it('uses an encoded user-initiated WhatsApp link as the final fallback', async () => {
    setNavigatorProperty('share', undefined)
    setNavigatorProperty('clipboard', undefined)
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    await expect(shareSafeSummary('Title', 'Call family, not 123')).resolves.toBe('whatsapp')
    expect(open).toHaveBeenCalledWith(
      'https://wa.me/?text=Call%20family%2C%20not%20123',
      '_blank',
      'noopener,noreferrer'
    )
  })
})
