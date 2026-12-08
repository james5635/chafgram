import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { createFileRoute } from '@tanstack/react-router'
import { Shield, X } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { uploadMedia } from '../lib/media-upload-client'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { useI18n } from '../i18n'
import {
  AdminAuditLogDocument,
  AdminMembersDocument,
  AdminReportsDocument,
  DeactivateMemberDocument,
  ReactivateMemberDocument,
  ResolveReportDocument,
  AddLoginImageDocument,
  RemoveLoginImageDocument,
  SelectLoginImageDocument,
  SetMemberRoleDocument,
  SuspendMemberDocument,
  UpdateWorkspaceDocument,
  WorkspaceDocument,
} from '../generated/graphql'
import type { AdminAuditLogQuery } from '../generated/graphql'

export const Route = createFileRoute('/admin')({
  component: Admin,
})

const navItem = 'h-auto flex-none justify-start gap-2 rounded-xl px-3 py-2 text-sm font-medium'

/** Admin-only console: member management, the report queue and the audit log. */
export function Admin() {
  const { t } = useI18n()
  const { me, loading } = useSessionGuard()

  if (loading && !me) {
    return (
      <AppShell>
        <div className="page-wrap px-4 pt-6"><Skeleton className="h-64 rounded-xl" /></div>
      </AppShell>
    )
  }

  if (me?.role !== 'admin') {
    return (
      <AppShell>
        <div className="page-wrap px-4 pt-6">
          <Empty>
            <EmptyHeader><EmptyTitle>{t('admin.adminsOnly')}</EmptyTitle></EmptyHeader>
            <EmptyDescription>{t('admin.adminsOnlyHint')}</EmptyDescription>
          </Empty>
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <div className="page-wrap px-4 pb-8 pt-6">
        <h1 className="m-0 mb-5 flex items-center gap-2 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl">
          <Shield className="size-6" aria-hidden="true" />
          {t('admin.title')}
        </h1>

        <Tabs defaultValue="dashboard" orientation="vertical" className="flex flex-col gap-5 sm:flex-row">
          <TabsList className="h-fit w-full justify-start gap-1 bg-transparent p-0 sm:w-48 sm:shrink-0">
            <TabsTrigger value="dashboard" className={navItem}>{t('admin.tabs.dashboard')}</TabsTrigger>
            <TabsTrigger value="members" className={navItem}>{t('admin.tabs.members')}</TabsTrigger>
            <TabsTrigger value="reports" className={navItem}>{t('admin.tabs.reports')}</TabsTrigger>
            <TabsTrigger value="audit" className={navItem}>{t('admin.tabs.audit')}</TabsTrigger>
            <TabsTrigger value="workspace" className={navItem}>{t('admin.tabs.workspace')}</TabsTrigger>
            <TabsTrigger value="login-images" className={navItem}>{t('admin.tabs.loginImages')}</TabsTrigger>
          </TabsList>

          <div className="min-w-0 flex-1">
            <TabsContent value="dashboard"><DashboardPanel /></TabsContent>
            <TabsContent value="members"><MembersPanel /></TabsContent>
            <TabsContent value="reports"><ReportsPanel /></TabsContent>
            <TabsContent value="audit"><AuditPanel /></TabsContent>
            <TabsContent value="workspace"><WorkspacePanel /></TabsContent>
            <TabsContent value="login-images"><LoginImagesPanel /></TabsContent>
          </div>
        </Tabs>
      </div>
    </AppShell>
  )
}

type AuditRow = AdminAuditLogQuery['auditLog'][number]

function countBy<T>(rows: T[], key: (row: T) => string): { label: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const value = key(row)
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
}

/** First tab: headline numbers plus distribution bars from the admin queries. */
function DashboardPanel() {
  const { t } = useI18n()
  const members = useQuery(AdminMembersDocument, { variables: { first: 50, query: '' } })
  const reports = useQuery(AdminReportsDocument, { variables: { first: 100 } })
  const audit = useQuery(AdminAuditLogDocument, { variables: { first: 100 } })

  const memberRows = members.data?.members ?? []
  const reportRows = reports.data?.reportQueue ?? []
  const auditRows = audit.data?.auditLog ?? []
  const loading = members.loading || reports.loading || audit.loading

  if (loading && memberRows.length === 0 && reportRows.length === 0 && auditRows.length === 0) {
    return <Skeleton className="h-64 rounded-xl" />
  }

  const stats = [
    { label: t('admin.dashboard.members'), value: memberRows.length },
    { label: t('admin.dashboard.admins'), value: memberRows.filter((member) => member.role === 'admin').length },
    { label: t('admin.dashboard.openReports'), value: reportRows.filter((report) => report.status === 'open').length },
    { label: t('admin.dashboard.auditEvents'), value: auditRows.length },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="rounded-xl p-4">
            <p className="m-0 text-2xl font-bold text-[var(--sea-ink)]">{stat.value}</p>
            <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{stat.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Distribution title={t('admin.dashboard.memberStatus')} testId="member-status" rows={countBy(memberRows, (member) => member.status)} />
        <Distribution title={t('admin.dashboard.reportStatus')} testId="report-status" rows={countBy(reportRows, (report) => report.status)} />
        <Distribution title={t('admin.dashboard.topActions')} testId="audit-action" rows={countBy(auditRows, (entry) => entry.action).slice(0, 5)} />
      </div>
    </div>
  )
}

function Distribution({ title, rows, testId }: { title: string; testId: string; rows: { label: string; count: number }[] }) {
  const { t } = useI18n()
  const max = Math.max(...rows.map((row) => row.count), 1)

  return (
    <Card className="rounded-xl p-4">
      <p className="island-kicker m-0 mb-3">{title}</p>
      {rows.length === 0 ? (
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('admin.dashboard.noData')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((row) => (
            <li key={row.label} data-testid={`${testId}-${row.label}`} className="flex flex-col gap-1">
              <span className="flex justify-between text-xs text-[var(--sea-ink-soft)]">
                <span>{row.label}</span>
                <span className="font-semibold text-[var(--sea-ink)]">{row.count}</span>
              </span>
              <Progress value={(row.count / max) * 100} aria-label={`${title} ${row.label}`} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function MembersPanel() {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const { data, loading, error } = useQuery(AdminMembersDocument, {
    variables: { first: 50, query: term },
  })
  const [setRole] = useMutation(SetMemberRoleDocument)
  const [suspend] = useMutation(SuspendMemberDocument)
  const [deactivate] = useMutation(DeactivateMemberDocument)
  const [reactivate] = useMutation(ReactivateMemberDocument)

  useEffect(() => {
    const id = window.setTimeout(() => setTerm(search.trim()), 250)
    return () => window.clearTimeout(id)
  }, [search])

  const members = data?.members ?? []

  return (
    <div className="flex flex-col gap-4">
      <Input
        aria-label={t('admin.searchMembers')}
        placeholder={t('admin.searchMembers')}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {error && <Alert variant="destructive"><AlertDescription>{t('admin.loadFailed')}</AlertDescription></Alert>}
      {loading && members.length === 0 && <Skeleton className="h-40 rounded-xl" />}
      {!loading && !error && members.length === 0 && (
        <Empty><EmptyHeader><EmptyTitle>{t('admin.noMembers')}</EmptyTitle></EmptyHeader></Empty>
      )}

      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2">
        {members.map((member) => (
          <li key={member.id}>
            <Card className="flex h-full flex-col gap-3 rounded-xl p-4">
              <div className="flex min-w-0 items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="m-0 truncate text-sm font-semibold text-[var(--sea-ink)]">{member.displayName}</p>
                  <p className="m-0 truncate text-xs text-[var(--sea-ink-soft)]">@{member.username} · {member.email}</p>
                </div>
                <Badge variant={member.status === 'active' ? 'secondary' : 'outline'}>
                  {member.status}
                </Badge>
              </div>

              <ToggleGroup
                value={[member.role.toUpperCase()]}
                onValueChange={(value) => {
                  const next = Array.isArray(value) ? value[0] : value
                  if (next === 'MEMBER' || next === 'ADMIN') {
                    void setRole({ variables: { id: member.id, role: next } })
                  }
                }}
                aria-label={t('admin.roleFor', { name: member.displayName })}
                className="flex gap-2"
              >
                <ToggleGroupItem value="MEMBER">{t('admin.role.member')}</ToggleGroupItem>
                <ToggleGroupItem value="ADMIN">{t('admin.role.admin')}</ToggleGroupItem>
              </ToggleGroup>

              <div className="flex flex-wrap gap-2">
                {member.status === 'active' ? (
                  <>
                    <Button type="button" size="sm" variant="outline"
                      onClick={() => void suspend({ variables: { id: member.id } })}>
                      {t('admin.suspend')}
                    </Button>
                    <Button type="button" size="sm" variant="outline"
                      onClick={() => void deactivate({ variables: { id: member.id } })}>
                      {t('admin.deactivate')}
                    </Button>
                  </>
                ) : (
                  <Button type="button" size="sm" variant="outline"
                    onClick={() => void reactivate({ variables: { id: member.id } })}>
                    {t('admin.reactivate')}
                  </Button>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReportsPanel() {
  const { t } = useI18n()
  const { data, loading, error } = useQuery(AdminReportsDocument, { variables: { first: 100 } })
  const [resolveReport] = useMutation(ResolveReportDocument)
  const reports = data?.reportQueue ?? []

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert variant="destructive"><AlertDescription>{t('admin.loadFailed')}</AlertDescription></Alert>}
      {loading && reports.length === 0 && <Skeleton className="h-32 rounded-xl" />}
      {!loading && !error && reports.length === 0 && (
        <Empty><EmptyHeader><EmptyTitle>{t('admin.noReports')}</EmptyTitle></EmptyHeader></Empty>
      )}

      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {reports.map((report) => (
          <li key={report.id}>
            <Card className="flex flex-col gap-3 rounded-xl p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{report.status}</Badge>
                <span className="text-sm font-semibold text-[var(--sea-ink)]">
                  {t('admin.reportTarget', { type: report.targetType, id: report.targetId })}
                </span>
                <span className="text-xs text-[var(--sea-ink-soft)]">{report.reason}</span>
              </div>
              {report.status === 'open' && (
                <div className="flex gap-2">
                  <Button type="button" size="sm"
                    onClick={() => void resolveReport({ variables: { id: report.id, resolution: 'actioned', note: null } })}>
                    {t('admin.action')}
                  </Button>
                  <Button type="button" size="sm" variant="outline"
                    onClick={() => void resolveReport({ variables: { id: report.id, resolution: 'dismissed', note: null } })}>
                    {t('admin.dismiss')}
                  </Button>
                </div>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}

function WorkspacePanel() {
  const { t } = useI18n()
  const { data, loading } = useQuery(WorkspaceDocument)
  const [updateWorkspace, { loading: saving }] = useMutation(UpdateWorkspaceDocument)
  const [ttlOverride, setTtlOverride] = useState<string | null>(null)
  const [autoAdvanceOverride, setAutoAdvanceOverride] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [failed, setFailed] = useState(false)
  const ttl = ttlOverride ?? String(data?.workspace.storyTtlHours ?? '')
  const autoAdvance = autoAdvanceOverride ?? String(data?.workspace.storyAutoAdvanceSeconds ?? '')

  async function save() {
    setSaved(false)
    setFailed(false)
    try {
      await updateWorkspace({
        variables: { storyTtlHours: Number(ttl), storyAutoAdvanceSeconds: Number(autoAdvance) },
      })
      setSaved(true)
    } catch {
      setFailed(true)
    }
  }

  if (loading && !data) return <Skeleton className="h-40 rounded-xl" />

  return (
    <div className="flex flex-col gap-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="admin-story-ttl">{t('workspace.storyExpiry')}</FieldLabel>
          <Input
            id="admin-story-ttl"
            type="number"
            min={1}
            max={168}
            value={ttl}
            onChange={(event) => setTtlOverride(event.target.value)}
          />
          <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{t('workspace.storyExpiryHint')}</p>
        </Field>
        <Field>
          <FieldLabel htmlFor="admin-story-auto-advance">{t('workspace.autoAdvance')}</FieldLabel>
          <Input
            id="admin-story-auto-advance"
            type="number"
            min={2}
            max={15}
            value={autoAdvance}
            onChange={(event) => setAutoAdvanceOverride(event.target.value)}
          />
          <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{t('workspace.autoAdvanceHint')}</p>
        </Field>
      </FieldGroup>

      <Button type="button" onClick={() => void save()} disabled={saving} className="self-start">
        {t('workspace.save')}
      </Button>

      {saved && <Alert><AlertDescription>{t('workspace.saved')}</AlertDescription></Alert>}
      {failed && <Alert variant="destructive"><AlertDescription>{t('workspace.failed')}</AlertDescription></Alert>}
    </div>
  )
}

function LoginImagesPanel() {
  const { t } = useI18n()
  const fileInput = useRef<HTMLInputElement>(null)
  const { data, loading, error } = useQuery(WorkspaceDocument)
  const [addLoginImage] = useMutation(AddLoginImageDocument, { refetchQueries: [WorkspaceDocument] })
  const [removeLoginImage] = useMutation(RemoveLoginImageDocument, { refetchQueries: [WorkspaceDocument] })
  const [selectLoginImage] = useMutation(SelectLoginImageDocument, { refetchQueries: [WorkspaceDocument] })
  const [uploading, setUploading] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const images = data?.workspace.loginImages ?? []
  const selectedId = data?.workspace.loginImage?.id ?? null
  const full = images.length >= 10

  async function upload(files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    setUploading(true)
    setFailed(null)
    let asset
    try {
      asset = await uploadMedia(file, { onProgress: () => {} })
    } catch {
      setFailed(t('loginImages.uploadFailed'))
      setUploading(false)
      return
    }
    try {
      await addLoginImage({ variables: { mediaId: String(asset.id) } })
    } catch {
      setFailed(t('loginImages.addFailed'))
    } finally {
      setUploading(false)
    }
  }

  async function remove(id: string) {
    setFailed(null)
    try {
      await removeLoginImage({ variables: { id } })
    } catch {
      setFailed(t('loginImages.removeFailed'))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="m-0 text-base font-bold text-[var(--sea-ink)]">{t('loginImages.title')}</h2>
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('loginImages.description')}</p>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label={t('loginImages.upload')}
        onChange={(event) => {
          void upload(event.target.files)
          event.target.value = ''
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={uploading || full} onClick={() => fileInput.current?.click()}>
          {t('loginImages.upload')}
        </Button>
        <Button type="button" variant="ghost" onClick={() => void selectLoginImage({ variables: { id: null } })}>
          {t('loginImages.useDefault')}
        </Button>
        <span className="text-xs text-[var(--sea-ink-soft)]">{t('loginImages.limit', { max: 10 })}</span>
      </div>

      {error && <Alert variant="destructive"><AlertDescription>{t('loginImages.loadFailed')}</AlertDescription></Alert>}
      {failed && <Alert variant="destructive"><AlertDescription>{failed}</AlertDescription></Alert>}
      {loading && images.length === 0 && <Skeleton className="h-40 rounded-xl" />}
      {!loading && images.length === 0 && (
        <Empty><EmptyHeader><EmptyTitle>{t('loginImages.empty')}</EmptyTitle></EmptyHeader></Empty>
      )}

      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3">
        {images.map((image) => (
          <li key={image.id} className="relative overflow-hidden rounded-xl border border-[var(--line)]">
            <img src={`/api/login-images/${image.mediaId}`} alt="" className="aspect-video w-full object-cover" />
            {selectedId === image.id && (
              <Badge className="absolute left-1 top-1">{t('loginImages.inUse')}</Badge>
            )}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              aria-label={`${t('loginImages.use')} ${image.mediaId}`}
              disabled={selectedId === image.id}
              onClick={() => void selectLoginImage({ variables: { id: image.id } })}
              className="absolute bottom-1 left-1"
            >
              {t('loginImages.use')}
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="outline"
              aria-label={`${t('loginImages.remove')} ${image.mediaId}`}
              onClick={() => void remove(image.id)}
              className="absolute right-1 top-1 rounded-full"
            >
              <X aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function AuditPanel() {
  const { t } = useI18n()
  const { data, loading, error } = useQuery(AdminAuditLogDocument, { variables: { first: 100 } })
  const entries = data?.auditLog ?? []

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert variant="destructive"><AlertDescription>{t('admin.loadFailed')}</AlertDescription></Alert>}
      {loading && entries.length === 0 && <Skeleton className="h-32 rounded-xl" />}
      {!loading && !error && entries.length === 0 && (
        <Empty><EmptyHeader><EmptyTitle>{t('admin.noAudit')}</EmptyTitle></EmptyHeader></Empty>
      )}

      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {entries.map((entry: AuditRow) => (
          <li key={entry.id} className="island-shell flex flex-wrap items-center gap-2 rounded-xl px-4 py-3 text-sm">
            <span className="font-semibold text-[var(--sea-ink)]">{entry.action}</span>
            {entry.targetType && (
              <span className="text-xs text-[var(--sea-ink-soft)]">
                {entry.targetType} #{entry.targetId}
              </span>
            )}
            <span className="ml-auto text-xs text-[var(--sea-ink-soft)]">{entry.createdAt}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
