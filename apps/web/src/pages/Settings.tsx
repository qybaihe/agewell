import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useI18n } from '../i18n.js'
import { useSession } from '../session.js'
import {
  addTrustedContact,
  deleteTrustedContact,
  eraseSession,
  listTrustedContacts,
  purgeAlerts,
  unlinkAccount
} from '../api/client.js'
import { Page, Header, Card, Button, StatusPill, ConfirmDialog } from '../components/ui.js'
import { speak, speechSupported } from '../lib/speech.js'

export default function Settings() {
  const { t, language, setLanguage } = useI18n()
  const { session, speechEnabled, setSpeechEnabled, consentGiven, account, refresh } = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const accountId = account?.id ?? null
  const [contactLabel, setContactLabel] = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [contactError, setContactError] = useState<string | null>(null)

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [confirmErase, setConfirmErase] = useState(false)

  const contactsQuery = useQuery({
    queryKey: ['trusted-contacts', accountId],
    queryFn: () => listTrustedContacts(accountId as string),
    enabled: !!accountId,
    retry: false
  })
  const contacts = contactsQuery.data ?? []

  const addContactMut = useMutation({
    mutationFn: () => addTrustedContact(accountId as string, contactNumber, contactLabel || 'Family'),
    onSuccess: () => {
      setContactLabel('')
      setContactNumber('')
      setContactError(null)
      void queryClient.invalidateQueries({ queryKey: ['trusted-contacts', accountId] })
    },
    onError: (e) => setContactError(t('invalidNumber'))
  })

  const deleteContactMut = useMutation({
    mutationFn: (contactId: string) => deleteTrustedContact(accountId as string, contactId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['trusted-contacts', accountId] })
  })

  const status = account?.state.status ?? 'idle'

  return (
    <Page>
      <Header title={t('settings')} backTo="/" />
      <div className="grid gap-4">
        <Card>
          <h2 className="m-0 text-lg font-bold">{t('language')}</h2>
          <div className="mt-3 flex gap-3">
            <Button variant={language === 'en' ? 'primary' : 'secondary'} onClick={() => setLanguage('en')}>
              {t('english')}
            </Button>
            <Button variant={language === 'zh-CN' ? 'primary' : 'secondary'} onClick={() => setLanguage('zh-CN')}>
              {t('chinese')}
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className="m-0 text-lg font-bold">{t('speechSetting')}</h2>
          <label className="mt-3 flex items-center gap-3">
            <input
              type="checkbox"
              className="h-6 w-6"
              checked={speechEnabled}
              onChange={(e) => setSpeechEnabled(e.target.checked)}
            />
            <span>{t('speechSetting')}</span>
          </label>
          {speechSupported() ? (
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() => speak(t('tagline'), language)}
            >
              🔊 {t('readAloud')}
            </Button>
          ) : null}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3">
            <h2 className="m-0 text-lg font-bold">{t('whatsappConnection')}</h2>
            {account ? <StatusPill text={status} tone={status === 'ready' ? 'ok' : 'warn'} /> : null}
          </div>
          {account ? (
            <p className="text-[var(--color-muted)]">
              {account.label} · {account.maskedNumber ?? ''}
            </p>
          ) : (
            <p className="text-[var(--color-muted)]">{t('whatsappGuard')}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-3">
            <Link to="/guard">
              <Button variant="secondary">{t('goToGuard')}</Button>
            </Link>
            {account ? (
              <Button variant="ghost" onClick={() => setConfirmDisconnect(true)}>
                {t('disconnectWhatsapp')}
              </Button>
            ) : null}
          </div>
          <p className="mt-3 text-sm text-[var(--color-muted)]">
            {t('consentStatus')}: {consentGiven ? t('consented') : t('notConsented')}
          </p>
        </Card>

        {accountId ? (
          <Card>
            <h2 className="m-0 text-lg font-bold">{t('trustedContacts')}</h2>
            <p className="text-sm text-[var(--color-muted)]">{t('trustedDesc')}</p>
            <div className="mt-3 grid gap-2">
              {contacts.length === 0 ? (
                <p className="text-[var(--color-muted)]">{t('noTrusted')}</p>
              ) : (
                contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius)] border border-[var(--color-border)] p-3"
                  >
                    <div>
                      <p className="m-0 font-semibold">{c.label}</p>
                      <p className="m-0 text-sm text-[var(--color-muted)]">+{c.normalisedDigits}</p>
                    </div>
                    <Button variant="ghost" onClick={() => setConfirmDeleteId(c.id)}>
                      {t('delete')}
                    </Button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 grid gap-2">
              <label className="grid gap-1">
                <span className="text-sm font-semibold">{t('contactName')}</span>
                <input
                  value={contactLabel}
                  onChange={(e) => setContactLabel(e.target.value)}
                  className="rounded-[var(--radius)] border border-[var(--color-border)] px-3 py-2"
                />
              </label>
              <label className="grid gap-1">
                <span className="text-sm font-semibold">{t('contactNumber')}</span>
                <input
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  placeholder={t('contactNumberHint')}
                  className="rounded-[var(--radius)] border border-[var(--color-border)] px-3 py-2"
                />
              </label>
              {contactError ? (
                <p role="alert" className="text-sm font-semibold text-[var(--color-risk-high)]">
                  {contactError}
                </p>
              ) : null}
              <Button
                onClick={() => {
                  const digits = contactNumber.replace(/\D/g, '')
                  if (digits.length < 8) {
                    setContactError(t('invalidNumber'))
                    return
                  }
                  addContactMut.mutate()
                }}
                disabled={addContactMut.isPending}
              >
                {t('addContact')}
              </Button>
            </div>
          </Card>
        ) : null}

        <Card>
          <h2 className="m-0 text-lg font-bold text-[var(--color-risk-high)]">{t('eraseData')}</h2>
          <div className="mt-3 grid gap-3">
            <Button variant="secondary" onClick={() => setConfirmClear(true)}>
              {t('clearAlerts')}
            </Button>
            <Button variant="danger" onClick={() => setConfirmErase(true)}>
              {t('eraseData')}
            </Button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title={t('delete')}
        body={t('deleteContactConfirm')}
        confirmLabel={t('delete')}
        danger
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) deleteContactMut.mutate(confirmDeleteId)
          setConfirmDeleteId(null)
        }}
      />
      <ConfirmDialog
        open={confirmClear}
        title={t('clearAlerts')}
        body={t('clearAlertsConfirm')}
        confirmLabel={t('confirm')}
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false)
          void purgeAlerts().then(() => void refresh())
        }}
      />
      <ConfirmDialog
        open={confirmDisconnect}
        title={t('disconnectWhatsapp')}
        body={t('disconnectConfirm')}
        confirmLabel={t('disconnectWhatsapp')}
        danger
        onCancel={() => setConfirmDisconnect(false)}
        onConfirm={() => {
          setConfirmDisconnect(false)
          if (accountId) void unlinkAccount(accountId).then(() => void refresh())
        }}
      />
      <ConfirmDialog
        open={confirmErase}
        title={t('eraseData')}
        body={t('eraseConfirm')}
        confirmLabel={t('eraseData')}
        danger
        onCancel={() => setConfirmErase(false)}
        onConfirm={() => {
          setConfirmErase(false)
          void eraseSession().then(() => {
            void refresh()
            navigate('/')
          })
        }}
      />
    </Page>
  )
}
