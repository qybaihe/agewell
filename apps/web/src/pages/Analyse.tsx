import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import type { DemoFixture } from '@kakisteps/domain'
import { useI18n } from '../i18n.js'
import { useSession } from '../session.js'
import { analyseImage, analyseText, getDemoFixtures, recordConsent } from '../api/client.js'
import { Page, Header, Card, Button, Spinner } from '../components/ui.js'

type Step = 'choose' | 'text' | 'confirm' | 'analysing'

const MAX_CLIENT_IMAGE_BYTES = 6 * 1024 * 1024

export default function Analyse() {
  const { t, language } = useI18n()
  const { consentGiven } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [step, setStep] = useState<Step>(params.get('demo') ? 'choose' : 'choose')
  const [text, setText] = useState('')
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [consentMonitoring, setConsentMonitoring] = useState(false)
  const [consentCloud, setConsentCloud] = useState(false)

  const cameraRef = useRef<HTMLInputElement>(null)
  const uploadRef = useRef<HTMLInputElement>(null)

  const demoQuery = useQuery({ queryKey: ['demo-fixtures'], queryFn: getDemoFixtures, retry: false })

  const startCamera = () => cameraRef.current?.click()
  const startUpload = () => uploadRef.current?.click()

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null)
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError(t('imageError'))
      return
    }
    if (file.size > MAX_CLIENT_IMAGE_BYTES) {
      setError(t('imageError'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setImageDataUrl(String(reader.result))
      setText('')
      setStep('confirm')
    }
    reader.onerror = () => setError(t('imageError'))
    reader.readAsDataURL(file)
  }

  function pickDemo(f: DemoFixture) {
    setError(null)
    setText(f.text ?? '')
    setImageDataUrl(f.imageDataUrl ?? null)
    setStep('confirm')
  }

  async function runAnalysis() {
    setError(null)
    if (!imageDataUrl && !text.trim()) {
      setError(t('emptyTextError'))
      return
    }
    if (!consentGiven && !(consentMonitoring && consentCloud)) {
      // consent UI is shown in confirm step; guard here too.
      setError(t('consentNeeded'))
      return
    }
    if (!consentGiven) {
      await recordConsent(1).catch(() => undefined)
    }
    setStep('analysing')
    try {
      const outcome = imageDataUrl
        ? await analyseImage(imageDataUrl, text, language)
        : await analyseText(text, language)
      navigate('/analyse/result', { state: { outcome, sourceText: text, sourceImage: imageDataUrl } })
    } catch (err) {
      setError((err as Error).message || t('errorGeneric'))
      setStep('confirm')
    }
  }

  const readyToAnalyse = consentGiven || (consentMonitoring && consentCloud)

  return (
    <Page>
      <Header title={t('manualAnalysis')} backTo="/" />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} aria-hidden />
      <input ref={uploadRef} type="file" accept="image/*" className="hidden" onChange={onFile} aria-hidden />

      {step === 'choose' && (
        <div className="grid gap-4">
          <h2 className="text-xl font-bold">{t('chooseInput')}</h2>
          <Button full onClick={startCamera}>
            📷 {t('takePhoto')}
          </Button>
          <Button full variant="secondary" onClick={startUpload}>
            🖼️ {t('uploadImage')}
          </Button>
          <Button full variant="secondary" onClick={() => setStep('text')}>
            ✍️ {t('typeText')}
          </Button>

          <Card>
            <h3 className="m-0 text-lg font-semibold">{t('useDemo')}</h3>
            <div className="mt-3 grid gap-2">
              {(demoQuery.data ?? []).map((f) => (
                <button
                  key={f.id}
                  onClick={() => pickDemo(f)}
                  className="touch-target rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-left"
                >
                  <span className="block font-semibold">{f.label}</span>
                  <span className="block text-sm text-[var(--color-muted)]">{f.description}</span>
                </button>
              ))}
              {demoQuery.isLoading ? <Spinner label={t('loading')} /> : null}
            </div>
          </Card>
        </div>
      )}

      {step === 'text' && (
        <div className="grid gap-4">
          <label htmlFor="analyse-text" className="sr-only">
            {t('typeText')}
          </label>
          <textarea
            id="analyse-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('textPlaceholder')}
            rows={8}
            className="w-full rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          />
          {text.trim() === '' ? <p className="text-[var(--color-muted)]">{t('emptyTextError')}</p> : null}
          <div className="flex gap-3">
            <Button variant="ghost" onClick={() => setStep('choose')}>
              {t('back')}
            </Button>
            <Button full onClick={() => setStep('confirm')} disabled={text.trim() === ''}>
              {t('continue')}
            </Button>
          </div>
        </div>
      )}

      {step === 'confirm' && (
        <div className="grid gap-4">
          <h2 className="text-xl font-bold">{t('confirmContent')}</h2>
          {imageDataUrl ? (
            <img src={imageDataUrl} alt={t('uploadImage')} className="w-full rounded-[var(--radius)] border border-[var(--color-border)]" />
          ) : (
            <Card>
              <p className="whitespace-pre-wrap break-words">{text}</p>
            </Card>
          )}
          <p className="text-[var(--color-muted)]">{t('confirmCloudNote')}</p>

          {!consentGiven ? (
            <Card>
              <p className="m-0 font-semibold">{t('consentNeeded')}</p>
              <label className="mt-3 flex items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 h-6 w-6"
                  checked={consentMonitoring}
                  onChange={(e) => setConsentMonitoring(e.target.checked)}
                />
                <span>{t('consentMonitoring')}</span>
              </label>
              <label className="mt-2 flex items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 h-6 w-6"
                  checked={consentCloud}
                  onChange={(e) => setConsentCloud(e.target.checked)}
                />
                <span>{t('consentCloud')}</span>
              </label>
            </Card>
          ) : null}

          {error ? (
            <p role="alert" className="font-semibold text-[var(--color-risk-high)]">
              {error}
            </p>
          ) : null}

          <div className="flex gap-3">
            <Button variant="ghost" onClick={() => setStep('choose')}>
              {t('changeInput')}
            </Button>
            <Button full onClick={() => void runAnalysis()} disabled={!readyToAnalyse}>
              {t('analyseNow')}
            </Button>
          </div>
        </div>
      )}

      {step === 'analysing' && (
        <div className="grid gap-4 place-items-center py-12 text-center">
          <Spinner label={t('analysing')} />
          <p className="text-[var(--color-muted)]">{t('analysingHint')}</p>
        </div>
      )}

      <Link to="/" className="mt-8 text-[var(--color-primary)] underline">
        {t('backHome')}
      </Link>
    </Page>
  )
}
