import { useInfiniteQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/app-shell'
import {
  BackLink,
  Button,
  ButtonLink,
  Container,
  EmptyState,
  LoadingPage,
  Notice,
  PageSection
} from '../../components/ui/primitives'
import { useRealtime } from '../../hooks/use-realtime'
import { FilterChip } from '../../components/ui/status'
import { useI18n } from '../../i18n/i18n-provider'
import { api, type AlertQuery } from '../../lib/api-client'
import { queryKeys } from '../../lib/query-client'
import { AlertList } from './alert-view'

type AlertFilter = 'all' | 'medium' | 'high' | 'unhandled' | 'handled'
const validFilters = new Set<AlertFilter>(['all', 'medium', 'high', 'unhandled', 'handled'])

function queryFor(filter: AlertFilter, before?: string): AlertQuery {
  if (filter === 'medium' || filter === 'high') return { limit: 20, risk: filter, before }
  if (filter === 'unhandled') return { limit: 20, status: 'open', before }
  if (filter === 'handled') return { limit: 20, status: 'dismissed', before }
  return { limit: 20, status: 'all', before }
}

export function AlertsListPage() {
  const { t } = useI18n()
  const realtime = useRealtime()
  const [params, setParams] = useSearchParams()
  const requestedFilter = params.get('filter') as AlertFilter | null
  const filter = requestedFilter && validFilters.has(requestedFilter) ? requestedFilter : 'all'
  const alerts = useInfiniteQuery({
    queryKey: queryKeys.alerts({ filter }),
    queryFn: ({ pageParam }) => api.listAlerts(queryFor(filter, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined
  })
  const loaded = alerts.data?.pages.flatMap((page) => page.alerts) ?? []
  const uniqueAlerts = [...new Map(loaded.map((alert) => [alert.id, alert])).values()]
  const filters: Array<{ id: AlertFilter; label: string }> = [
    { id: 'all', label: t('alerts.all') },
    { id: 'medium', label: t('alerts.medium') },
    { id: 'high', label: t('alerts.high') },
    { id: 'unhandled', label: t('alerts.unhandled') },
    { id: 'handled', label: t('alerts.handled') }
  ]

  const chooseFilter = (next: AlertFilter) => {
    if (next === 'all') setParams({}, { replace: true })
    else setParams({ filter: next }, { replace: true })
  }

  const refreshForRealtime = async () => {
    await alerts.refetch()
    realtime.clearNewAlertCount()
  }

  if (alerts.isPending) return <LoadingPage label={t('common.loading')} />

  return (
    <AppShell>
      <PageSection id="alerts-head">
        <Container>
          <BackLink to="/guard">{t('alerts.backDashboard')}</BackLink>
          <div className="status-layout mt-2">
            <div>
              <h1 className="mb-0">{t('alerts.title')}</h1>
              <p className="muted mb-0">{t('alerts.newest', { count: uniqueAlerts.length })}</p>
            </div>
            <ButtonLink variant="ghost" small to="/settings/clear-alerts">
              {t('alerts.clear')}
            </ButtonLink>
          </div>
          <div className="chips mt-3" role="group" aria-label={t('alerts.filterLabel')}>
            {filters.map((item) => (
              <FilterChip
                key={item.id}
                pressed={filter === item.id}
                onClick={() => chooseFilter(item.id)}
              >
                {item.label}
              </FilterChip>
            ))}
          </div>
        </Container>
      </PageSection>

      <PageSection className="pt-0" id="alerts-list">
        <Container reading>
          {realtime.newAlertCount > 0 ? (
            <div className="new-alert-pill" role="status">
              <Button variant="accent" small onClick={() => void refreshForRealtime()}>
                {t('alerts.newArrived', { count: realtime.newAlertCount })}
              </Button>
            </div>
          ) : null}
          {alerts.isError ? (
            <Notice variant="accent" title={t('common.errorTitle')} role="alert">
              <p>{t('common.errorBody')}</p>
              <Button className="mt-2" small variant="secondary" onClick={() => alerts.refetch()}>
                {t('common.retry')}
              </Button>
            </Notice>
          ) : uniqueAlerts.length === 0 ? (
            <EmptyState title={t('alerts.noneTitle')} body={t('alerts.noneBody')} icon="○">
              <div className="btn-row mt-4 empty-actions">
                <ButtonLink variant="secondary" to="/guard">
                  {t('guard.openDashboard')}
                </ButtonLink>
                <ButtonLink variant="ghost" to="/analyse/demo">
                  {t('home.demoCta')}
                </ButtonLink>
              </div>
            </EmptyState>
          ) : (
            <>
              <div aria-live="polite" aria-busy={alerts.isFetching}>
                <AlertList alerts={uniqueAlerts} />
              </div>
              {alerts.hasNextPage ? (
                <div className="center mt-4">
                  <Button
                    variant="ghost"
                    loading={alerts.isFetchingNextPage}
                    onClick={() => alerts.fetchNextPage()}
                  >
                    {t('alerts.loadMore')}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </Container>
      </PageSection>
    </AppShell>
  )
}
