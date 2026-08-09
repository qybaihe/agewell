import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { RealtimeEvent } from '@kakisteps/domain'
import { useI18n } from '../i18n.js'
import { useSession } from '../session.js'
import { useRealtime } from '../api/ws.js'
import { connectAccount, createAccount, recordConsent, simulateScan } from '../api/client.js'
import { Page, Header, Card, Button, Spinner } from '../components/ui.js'

type Step = 'intro' | 'consent' | 'name' | 'qr' | 'done' | 'failed'

export default function GuardSetup() {
  const { t } = useI18n()
  const { refresh } = useSession()
  const navigate = useNavigate()

  const [step, setStep] = useState<Step>('intro')
  const [consentMonitoring, setConsentMonitoring] = useState(false)
  const [consentCloud, setConsentCloud] = useState(false)
  const [label, setLabel] = useState('')
  const [accountId, setAccountId] = useState<string | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [qrExpiresAt, setQrExpiresAt] = useState<string | null>(null)
  const [qrExpired, setQrExpired] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string>('idle')
  const qrShownAt = useRef<number>(0)

  const onEvent = useCallback(
    (ev: RealtimeEvent) => {
      if (ev.type === 'whatsapp.qr') {
        setQr(ev.payload.dataUrl)
        setQrExpiresAt(ev.payload.expiresAt)
        setQrExpired(false)
        qrShownAt.current = Date.now()
        setStatus('qr')
      } else if (ev.type === 'whatsapp.state') {
        setStatus(ev.payload.status)
        if (ev.payload.status === 'ready') {
          setQr(null)
          setStep('done')
          void refresh()
        } else if (ev.payload.status === 'auth_failure' || ev.payload.status === 'disconnected') {
          setStep('failed')
        }
      }
    },
    [refresh]
  )
  useRealtime(onEvent)

  // QR expiry watcher.
  useEffect(() => {
    if (!qrExpiresAt) return
    const id = setInterval(() => {
      if (new Date(qrExpiresAt).getTime() < Date.now()) setQrExpired(true)
    }, 1000)
    return () => clearInterval(id)
  }, [qrExpiresAt])

  async function beginConnect() {
    setError(null)
    setBusy(true)
    try {
      await recordConsent(1)
      const acc = await createAccount(label.trim() || 'My WhatsApp')
      setAccountId(acc.id)
      await connectAccount(acc.id)
      setStep('qr')
    } catch (err) {
      setError((err as Error).message || t('errorGeneric'))
      setStep('failed')
    } finally {
      setBusy(false)
    }
  }

  async function regenerate() {
    if (!accountId) return
    setQrExpired(false)
    setQr(null)
    setBusy(true)
    try {
      await connectAccount(accountId)
    } catch (err) {
      setError((err as Error).message || t('errorGeneric'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page>
      <Header title={t('whatsappGuard')} backTo="/guard" />

      {step === 'intro' && (
        <div className="grid gap-4">
          <Card>
            <h2 className="m-0 text-xl font-bold">{t('guardIntroTitle')}</h2>
            <p className="mt-2">{t('guardDoes')}</p>
            <p className="text-[var(--color-muted)]">{t('guardDoesNot')}</p>
          </Card>
          <Card>
            <h3 className="m-0 font-semibold">{t('dataHandling')}</h3>
            <p className="text-[var(--color-muted)]">{t('dataHandlingBody')}</p>
          </Card>
          <Button full onClick={() => setStep('consent')}>
            {t('startSetup')}
          </Button>
        </div>
      )}

      {step === 'consent' && (
        <div className="grid gap-4">
          <Card>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-6 w-6"
                checked={consentMonitoring}
                onChange={(e) => setConsentMonitoring(e.target.checked)}
              />
              <span>{t('consentMonitoring')}</span>
            </label>
            <label className="mt-3 flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-6 w-6"
                checked={consentCloud}
                onChange={(e) => setConsentCloud(e.target.checked)}
              />
              <span>{t('consentCloud')}</span>
            </label>
          </Card>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={() => setStep('intro')}>
              {t('back')}
            </Button>
            <Button full onClick={() => setStep('name')} disabled={!(consentMonitoring && consentCloud)}>
              {t('continue')}
            </Button>
          </div>
        </div>
      )}

      {step === 'name' && (
        <div className="grid gap-4">
          <Card>
            <label htmlFor="acc-name" className="block font-semibold">
              {t('accountName')}
            </label>
            <p className="text-sm text-[var(--color-muted)]">{t('accountNameHint')}</p>
            <input
              id="acc-name"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t('accountNamePlaceholder')}
              className="mt-2 w-full rounded-[var(--radius)] border border-[var(--color-border)] px-4 py-3"
            />
          </Card>
          <Button full onClick={() => void beginConnect()} disabled={busy}>
            {t('generateQr')}
          </Button>
        </div>
      )}

      {step === 'qr' && (
        <div className="grid gap-4">
          <Card className="text-center">
            <p className="mt-0">{t('qrInstruction')}</p>
            {qr && !qrExpired ? (
              <img src={qr} alt={t('qrInstruction')} className="mx-auto w-64 rounded-xl border border-[var(--color-border)]" />
            ) : qrExpired ? (
              <p className="font-semibold text-[var(--color-risk-medium)]">{t('qrExpired')}</p>
            ) : (
              <Spinner label={t('qrPreparing')} />
            )}
            {status === 'connecting' ? <p className="text-[var(--color-muted)]">{t('connecting')}</p> : null}
          </Card>
          <div className="flex flex-wrap gap-3">
            {qrExpired ? (
              <Button onClick={() => void regenerate()} disabled={busy}>
                {t('refreshQr')}
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => void simulateScan().catch(() => undefined)}>
              {t('simulateScan')}
            </Button>
            <Button variant="ghost" onClick={() => setStep('intro')}>
              {t('cancel')}
            </Button>
          </div>
          {error ? (
            <p role="alert" className="font-semibold text-[var(--color-risk-high)]">
              {error}
            </p>
          ) : null}
        </div>
      )}

      {step === 'done' && (
        <div className="grid gap-4">
          <Card className="text-center">
            <p className="m-0 text-xl font-bold text-[var(--color-risk-low)]">✓ {t('connected')}</p>
          </Card>
          <Button full onClick={() => navigate('/guard')}>
            {t('goToGuard')}
          </Button>
        </div>
      )}

      {step === 'failed' && (
        <div className="grid gap-4">
          <Card>
            <p className="font-semibold text-[var(--color-risk-high)]">{t('errorGeneric')}</p>
            {error ? <p className="text-[var(--color-muted)]">{error}</p> : null}
          </Card>
          <Button full onClick={() => setStep('qr')}>
            {t('retry')}
          </Button>
          <Link to="/guard">
            <Button variant="ghost">{t('back')}</Button>
          </Link>
        </div>
      )}
    </Page>
  )
}
