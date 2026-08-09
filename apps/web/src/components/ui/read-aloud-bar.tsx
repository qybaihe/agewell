import type { Language } from '@kakisteps/domain'
import { useEffect, useRef } from 'react'
import { useSpeech } from '../../hooks/use-speech'
import { useI18n } from '../../i18n/i18n-provider'

export function ReadAloudBar({
  text,
  language,
  auto = false
}: {
  text: string
  language: Language
  auto?: boolean
}) {
  const { t } = useI18n()
  const speech = useSpeech(text, language)
  const autoStarted = useRef(false)

  useEffect(() => {
    if (!auto || autoStarted.current || speech.state !== 'idle') return
    autoStarted.current = true
    speech.speak()
  }, [auto, speech.speak, speech.state])

  const label =
    speech.state === 'playing'
      ? t('result.pause')
      : speech.state === 'paused'
        ? t('result.resume')
        : speech.state === 'unavailable'
          ? t('result.speechUnavailable')
          : t('result.listen')

  return (
    <div className={`readbar${speech.state === 'playing' ? ' is-playing' : ''}`}>
      <button
        type="button"
        onClick={speech.toggle}
        disabled={!speech.supported}
        aria-pressed={speech.state === 'playing'}
        aria-label={label}
      >
        <span aria-hidden="true">{speech.state === 'playing' ? 'Ⅱ' : '▶'}</span>
      </button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="label">{label}</div>
        <div className="wave" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => (
            <i key={index} />
          ))}
        </div>
      </div>
      {speech.state !== 'idle' && speech.state !== 'unavailable' ? (
        <button type="button" onClick={speech.stop} aria-label={t('result.stopSpeech')}>
          ■
        </button>
      ) : null}
    </div>
  )
}
