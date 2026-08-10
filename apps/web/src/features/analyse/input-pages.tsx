import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import { ChoiceButton } from '../../components/ui/choice-card'
import {
  BackLink,
  Button,
  ButtonLink,
  Container,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { Chip } from '../../components/ui/status'
import type { CopyKey } from '../../i18n/copy'
import { useOwnerSession } from '../../hooks/use-owner-session'
import { useI18n } from '../../i18n/i18n-provider'
import { api, ApiClientError } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'
import { useAnalyse } from './analyse-context'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/heic',
  'image/heif',
  'image/webp'
])

function fileError(file: File, t: ReturnType<typeof useI18n>['t']): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) return t('analyse.uploadFormat')
  if (file.size > MAX_IMAGE_BYTES) return t('analyse.uploadSize')
  if (file.size === 0) return t('analyse.uploadRead')
  return null
}

function useImagePicker() {
  const { t } = useI18n()
  const analyse = useAnalyse()
  const navigate = useNavigate()
  const destination = useAnalysisDestination()
  const [error, setError] = useState<string | null>(null)

  const acceptFile = (file: File | undefined) => {
    if (!file) return
    const issue = fileError(file, t)
    if (issue) {
      setError(issue)
      return
    }
    setError(null)
    analyse.setImage({
      file,
      imageDataUrl: null,
      previewUrl: URL.createObjectURL(file),
      fileName: file.name,
      size: file.size,
      caption: '',
      demoLabel: null
    })
    navigate(destination)
  }
  return { error, acceptFile }
}

function useAnalysisDestination(): '/analyse/confirm' | '/analyse/progress' {
  const session = useOwnerSession()
  return session.data?.consentGiven ? '/analyse/progress' : '/analyse/confirm'
}

export function CameraPage() {
  const { t } = useI18n()
  const inputRef = useRef<HTMLInputElement>(null)
  const picker = useImagePicker()
  const [showCameraHelp, setShowCameraHelp] = useState(false)
  return (
    <AppShell showNav={false}>
      <PageSection id="camera-main">
        <Container reading>
          <BackLink to="/analyse">← {t('analyse.chooseTitle')}</BackLink>
          <h1 className="mt-2">{t('analyse.cameraTitle')}</h1>
          <input
            ref={inputRef}
            className="camera-input"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(event) => picker.acceptFile(event.target.files?.[0])}
          />
          {picker.error ? (
            <Notice variant="accent" role="alert" className="mt-3">
              {picker.error}
            </Notice>
          ) : null}
          <div className="btn-row mt-3">
            <Button block onClick={() => inputRef.current?.click()}>
              {t('analyse.cameraPick')}
            </Button>
            <ButtonLink block variant="secondary" to="/analyse/upload">
              {t('analyse.cameraFallback')}
            </ButtonLink>
          </div>
          <div className="center mt-2">
            <Button variant="quiet" onClick={() => setShowCameraHelp(true)}>
              {t('analyse.cameraTrouble')}
            </Button>
          </div>
        </Container>
      </PageSection>
      {showCameraHelp ? (
        <PageSection id="camera-denied">
          <Container reading>
            <Notice variant="accent" title={t('analyse.cameraUnavailable')}>
              {t('analyse.cameraUnavailableBody')}
            </Notice>
            <div className="btn-row mt-3">
              <ButtonLink variant="accent" to="/analyse/upload">
                {t('analyse.cameraFallback')}
              </ButtonLink>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowCameraHelp(false)
                  inputRef.current?.click()
                }}
              >
                {t('analyse.cameraRetry')}
              </Button>
            </div>
          </Container>
        </PageSection>
      ) : null}
    </AppShell>
  )
}

export function UploadPage() {
  const { t } = useI18n()
  const inputRef = useRef<HTMLInputElement>(null)
  const picker = useImagePicker()
  const [dragging, setDragging] = useState(false)
  const onChange = (event: ChangeEvent<HTMLInputElement>) =>
    picker.acceptFile(event.target.files?.[0])
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    picker.acceptFile(event.dataTransfer.files[0])
  }
  return (
    <AppShell showNav={false}>
      <PageSection id="upload-main">
        <Container reading>
          <BackLink to="/analyse">← {t('analyse.chooseTitle')}</BackLink>
          <h1 className="mt-2">{t('analyse.uploadTitle')}</h1>
          <div
            className={`dropzone mt-3${dragging ? ' is-dragging' : ''}`}
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <p style={{ fontWeight: 700, marginBottom: 8 }}>{t('analyse.uploadChoose')}</p>
            <p className="muted" style={{ fontSize: 'var(--fs-ui)' }}>
              {t('analyse.uploadHint')}
            </p>
            <input
              ref={inputRef}
              className="file-input"
              type="file"
              accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
              onChange={onChange}
            />
            <div className="btn-row mt-3" style={{ justifyContent: 'center' }}>
              <Button onClick={() => inputRef.current?.click()}>{t('analyse.uploadChoose')}</Button>
            </div>
          </div>
          {picker.error ? (
            <Notice variant="accent" role="alert" className="mt-3">
              {picker.error}
            </Notice>
          ) : null}
        </Container>
      </PageSection>
    </AppShell>
  )
}

export function TextPage() {
  const { t } = useI18n()
  const analyse = useAnalyse()
  const navigate = useNavigate()
  const destination = useAnalysisDestination()
  const initial = analyse.input?.kind === 'text' ? analyse.input.text : ''
  const [text, setText] = useState(initial)
  const [submitted, setSubmitted] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const count = text.trim().length
  const issue =
    count === 0
      ? t('analyse.textEmpty')
      : count < 20
        ? t('analyse.textShort')
        : count > 4000
          ? t('analyse.textLong')
          : null
  const analyseNow = () => {
    setSubmitted(true)
    if (issue) return
    analyse.setText(text.trim())
    navigate(destination)
  }
  return (
    <AppShell showNav={false}>
      <PageSection id="text-main">
        <Container reading>
          <BackLink to="/analyse">← {t('analyse.chooseTitle')}</BackLink>
          <h1 className="mt-2">{t('analyse.textTitle')}</h1>
          <div className="field mt-3">
            <label htmlFor="message-text">{t('analyse.textLabel')}</label>
            <textarea
              ref={textRef}
              className={`textarea${submitted && issue ? ' is-error' : ''}`}
              id="message-text"
              value={text}
              maxLength={4200}
              aria-invalid={submitted && Boolean(issue)}
              aria-describedby="message-hint message-count"
              placeholder={t('analyse.textPlaceholder')}
              onChange={(event) => setText(event.target.value)}
            />
            <p className="error" id="message-hint" role={submitted && issue ? 'alert' : undefined}>
              {submitted ? issue : count > 0 && count < 20 ? issue : ''}
            </p>
            <p className="char-count" id="message-count">
              {t('analyse.characters', { count })}
            </p>
          </div>
          <div className="btn-row">
            <Button block onClick={analyseNow}>
              {t('analyse.review')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setText('')
                setSubmitted(false)
                textRef.current?.focus()
              }}
            >
              {t('analyse.clear')}
            </Button>
          </div>
        </Container>
      </PageSection>
    </AppShell>
  )
}

export function DemoPage() {
  const { t } = useI18n()
  const analyse = useAnalyse()
  const navigate = useNavigate()
  const destination = useAnalysisDestination()
  const fixtures = useQuery({ queryKey: queryKeys.demos, queryFn: api.getDemoFixtures })
  const choose = (index: number) => {
    const fixture = fixtures.data?.[index]
    if (!fixture) return
    analyse.useDemo(fixture)
    navigate(destination)
  }
  return (
    <AppShell showNav={false}>
      <PageSection id="demo-intro">
        <Container reading className="stack-lg">
          <BackLink to="/analyse">← {t('analyse.chooseTitle')}</BackLink>
          <h1>{t('analyse.demoTitle')}</h1>
          {fixtures.isPending ? (
            <div className="spinner" role="status" aria-label={t('common.loading')} />
          ) : null}
          {fixtures.isError ? (
            <Notice variant="accent" role="alert" title={t('common.errorTitle')}>
              {fixtures.error instanceof ApiClientError
                ? fixtures.error.message
                : t('common.errorBody')}
            </Notice>
          ) : null}
          {fixtures.data?.map((fixture, index) => {
            const localCopy = DEMO_FIXTURE_COPY[fixture.id]
            return (
              <ChoiceButton
                key={fixture.id}
                title={localCopy ? t(localCopy.label) : fixture.label}
                description={localCopy ? t(localCopy.description) : fixture.description}
                aside={<Chip variant="muted">{t('common.demo')}</Chip>}
                onClick={() => choose(index)}
              />
            )
          })}
        </Container>
      </PageSection>
    </AppShell>
  )
}

const DEMO_FIXTURE_COPY: Record<string, { label: CopyKey; description: CopyKey }> = {
  'appointment-letter': {
    label: 'analyse.demo.appointmentLabel',
    description: 'analyse.demo.appointmentDescription'
  },
  'community-notice': {
    label: 'analyse.demo.noticeLabel',
    description: 'analyse.demo.noticeDescription'
  },
  'suspicious-message': {
    label: 'analyse.demo.suspiciousLabel',
    description: 'analyse.demo.suspiciousDescription'
  },
  'medication-label': {
    label: 'analyse.demo.medicationLabel',
    description: 'analyse.demo.medicationDescription'
  },
  'safe-family-text': {
    label: 'analyse.demo.familyLabel',
    description: 'analyse.demo.familyDescription'
  }
}
