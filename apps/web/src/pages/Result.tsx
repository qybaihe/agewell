import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { AnalysisOutcome } from '@kakisteps/domain'
import { useI18n } from '../i18n.js'
import { useSession } from '../session.js'
import { Page, Header, Card, Button, RiskBadge } from '../components/ui.js'
import { speak, stopSpeaking, speechSupported } from '../lib/speech.js'
import { downloadIcs } from '../lib/ics.js'
import { shareWithFamily } from '../lib/share.js'

interface ResultState {
  outcome: AnalysisOutcome
  sourceText?: string
  sourceImage?: string | null
}

export default function Result() {
  const { t, language } = useI18n()
  const { speechEnabled } = useSession()
  const location = useLocation()
  const navigate = useNavigate()
  const state = location.state as ResultState | undefined

  const [reading, setReading] = useState(false)
  const [shareMsg, setShareMsg] = useState<string | null>(null)
  const stopRef = useRef<(() => void) | null>(null)

  const outcome = state?.outcome

  useEffect(() => {
    if (!outcome) navigate('/analyse', { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome])

  useEffect(() => () => stopSpeaking(), [])

  if (!outcome) return null

  const readAloud = (text: string) => {
    if (!speechSupported()) return
    if (reading) {
      stopRef.current?.()
      setReading(false)
      return
    }
    const stop = speak(text, language, () => setReading(false))
    stopRef.current = stop
    setReading(true)
  }

  if (outcome.status === 'not_analyzed') {
    return (
      <Page>
        <Header title={t('notAnalyzedTitle')} backTo="/analyse" />
        <Card>
          <p>{t('notAnalyzedBody')}</p>
          <div className="mt-4 flex gap-3">
            <Link to="/analyse">
              <Button>{t('retry')}</Button>
            </Link>
            <Link to="/">
              <Button variant="ghost">{t('backHome')}</Button>
            </Link>
          </div>
        </Card>
      </Page>
    )
  }

  const r = outcome.result
  const readText = `${r.title}. ${r.simpleSummary}. ${t('whatToDo')}: ${r.nextStep}`
  const shareText = `${r.simpleSummary}\n${t('whatToDo')}: ${r.nextStep}`

  const canReminder = r.actions.includes('create_reminder') && !!r.deadline
  const canShare = r.actions.includes('share_family')
  const canCall = r.actions.includes('call_1799')
  const canOfficial = r.actions.includes('open_official_link') && !!r.officialUrl

  return (
    <Page>
      <Header title={r.title} backTo="/analyse" />
      <div className="grid gap-4">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <RiskBadge risk={r.risk} />
            <span className="text-sm text-[var(--color-muted)]">
              {t('confidence')}: {Math.round(r.confidence * 100)}%
            </span>
          </div>
          {r.risk === 'high' ? (
            <p className="mt-3 rounded-xl bg-[var(--color-risk-high-bg)] p-3 font-bold text-[var(--color-risk-high)]">
              {t('highStop')}
            </p>
          ) : null}
        </Card>

        <Card>
          <h2 className="m-0 text-lg font-bold">{t('whatIsThis')}</h2>
          <p className="mt-1">{r.simpleSummary}</p>
          <h2 className="m-0 mt-4 text-lg font-bold">{t('whatToDo')}</h2>
          <p className="mt-1 font-semibold">{r.nextStep}</p>
          {(r.deadline || r.location) && (
            <div className="mt-3 space-y-1 text-[var(--color-muted)]">
              {r.deadline ? (
                <p>
                  <strong>{t('when')}:</strong> {formatWhen(r.deadline, language)}
                </p>
              ) : null}
              {r.location ? (
                <p>
                  <strong>{t('where')}:</strong> {r.location}
                </p>
              ) : null}
            </div>
          )}
          {r.evidence.length > 0 ? (
            <div className="mt-4">
              <h2 className="m-0 text-lg font-bold">{t('evidence')}</h2>
              <ul className="mt-1 list-disc pl-6">
                {r.evidence.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        <Card>
          <div className="grid gap-3">
            {speechSupported() ? (
              <Button variant="secondary" onClick={() => readAloud(readText)}>
                {reading ? `⏹ ${t('stopReading')}` : `🔊 ${t('readAloud')}`}
              </Button>
            ) : null}

            {canReminder ? (
              <Button
                variant="secondary"
                onClick={() =>
                  downloadIcs({ title: r.title, deadlineIso: r.deadline as string, location: r.location, description: r.nextStep })
                }
              >
                📅 {t('createReminder')}
              </Button>
            ) : null}

            {canShare ? (
              <Button
                variant="secondary"
                onClick={() =>
                  void shareWithFamily({ title: r.title, body: shareText }).then((m) =>
                    setShareMsg(m === 'copied' ? t('shareFamily') : m === 'shared' ? '✓' : null)
                  )
                }
              >
                👪 {t('shareFamily')}
              </Button>
            ) : null}

            {canCall ? (
              <a href="tel:1799">
                <Button variant="danger" full>
                  📞 {t('call1799')}
                </Button>
              </a>
            ) : null}

            {canOfficial ? (
              <a href={r.officialUrl as string} target="_blank" rel="noopener noreferrer">
                <Button variant="secondary" full>
                  🔗 {t('openOfficial')}
                </Button>
              </a>
            ) : null}

            {shareMsg ? <p className="text-[var(--color-muted)]">{shareMsg}</p> : null}
          </div>
        </Card>

        <Link to="/analyse">
          <Button variant="ghost">{t('analyseAgain')}</Button>
        </Link>
      </div>
    </Page>
  )
}

function formatWhen(iso: string, language: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(language === 'zh-CN' ? 'zh-CN' : 'en-SG', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
}
