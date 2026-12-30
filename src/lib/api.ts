import { supabase } from './supabase'
import { studioDefaults, type StudioData, type StudioFile, type StudioKind } from '../ProductionStudio'

export type Person = { id: string; name: string; role: string; roles: string[]; city: string; industry: string; language: string; years: number; photo: string; bio: string; skills: string; reel: string; verified: boolean }
export type Listing = { id: string; title: string; category: string; language: string; by: string; ownerId: string; text: string; photo?: string; status?: string; city?: string; days?: number; experience?: string; studio?: StudioData; updated?: number; published?: number }
export type Request = { id: string; sender: string; otherId: string; title: string; type: string; status: string; incoming: boolean; note: string; storyId?: string; approvedStory?: StudioData['source'] & { details: StudioData; coverFallback?: string } }
export type Application = { id: string; castingId: string; name: string; title: string; status: string; note: string; file: string; path?: string; incoming: boolean }
export type Message = { id: string; otherId: string; mine: boolean; text: string; file?: string; path?: string; time: number; unread: boolean }
export type Verification = { userId: string; status: string; doc: string; path?: string; history: string }
export type Report = { id: string; title: string; kind: string; reason: string }
export type Data = { people: Person[]; stories: Listing[]; projects: Listing[]; casting: Listing[]; requests: Request[]; applications: Application[]; saved: string[]; messages: Message[]; notifications: { id: string; body: string }[]; verifications: Verification[]; reports: Report[]; isAdmin: boolean }
export const emptyData: Data = { people: [], stories: [], projects: [], casting: [], requests: [], applications: [], saved: [], messages: [], notifications: [], verifications: [], reports: [], isAdmin: false }

/** Supabase returns errors instead of throwing. This makes every failure visible. */
export async function must<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}
type Row = Record<string, any>
const rows = async (query: PromiseLike<{ data: unknown; error: { message: string } | null }>) => ((await must(query)) ?? []) as Row[]
const time = (value?: string) => value ? new Date(value).getTime() : undefined

export async function loadData(uid?: string): Promise<Data> {
  const from = (table: string, select = '*') => supabase.from(table).select(select)
  const own = (table: string) => uid ? rows(from(table).order('created_at', { ascending: false })) : Promise.resolve([] as Row[])
  const mine = (table: string) => uid ? rows(from(table)) : Promise.resolve([] as Row[])
  const [profiles, listings, files, budgets, requests, applications, saved, messages, notifications, verifications, reports, admins] = await Promise.all([
    rows(from('profiles').order('created_at')), rows(from('listings').order('updated_at', { ascending: false })), rows(from('listing_files')), mine('listing_private'),
    own('requests'), own('applications'), mine('saved'), own('messages'), own('notifications'), mine('verifications'), own('reports'), mine('admins'),
  ])
  const names = new Map<string, string>(profiles.map(p => [p.id, p.name]))
  const name = (id: string) => names.get(id) ?? 'Member'
  const budget = new Map<string, string>(budgets.map(b => [b.listing_id, b.budget]))
  const titles = new Map<string, Row>(listings.map(l => [l.id, l]))

  const toListing = (l: Row): Listing => {
    const own = files.filter(f => f.listing_id === l.id).map(f => ({ id: f.id, path: f.path, name: f.name, size: f.size, category: f.category, permission: f.permission, cover: f.is_cover }))
    const studio: StudioData | undefined = l.studio ? { ...studioDefaults(), ...l.studio, budget: budget.get(l.id) ?? '', files: own.filter(f => !f.cover), cover: own.find(f => f.cover) } : undefined
    return { id: l.id, ownerId: l.owner_id, by: l.kind === 'casting' ? l.project_title ?? '' : name(l.owner_id), title: l.title, category: l.category, language: l.language, text: l.synopsis, city: l.city, photo: l.photo ?? undefined, status: l.status, experience: l.experience ?? undefined,
      days: l.deadline ? Math.round((new Date(`${l.deadline}T00:00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000) : undefined,
      studio, updated: time(l.updated_at), published: time(l.published_at) }
  }
  const of = (kind: string) => listings.filter(l => l.kind === kind).map(toListing)

  return {
    people: profiles.map(p => ({ id: p.id, name: p.name, roles: p.roles, role: p.roles[0] ?? '', city: p.city, industry: p.industry, language: p.languages, years: p.years, photo: p.photo, bio: p.bio, skills: p.skills, reel: p.reel, verified: p.verified })),
    stories: of('story'), projects: of('project'), casting: of('casting'),
    requests: requests.map(r => { const incoming = r.recipient_id === uid; const otherId = incoming ? r.sender_id : r.recipient_id; return { id: r.id, incoming, otherId, sender: name(otherId), title: r.title, type: r.type, status: r.status, note: r.note, storyId: r.listing_id ?? undefined, approvedStory: r.approved_story ? { ...r.approved_story, details: { ...studioDefaults(), ...r.approved_story.details, files: [] } } : undefined } }),
    applications: applications.map(a => ({ id: a.id, castingId: a.casting_id, name: a.name, title: titles.get(a.casting_id)?.title ?? 'Casting call', status: a.status, note: a.note, file: a.file_name ?? '', path: a.file_path ?? undefined, incoming: a.applicant_id !== uid })),
    saved: saved.map(s => s.listing_id),
    messages: messages.reverse().map(m => { const mine = m.sender_id === uid; return { id: m.id, mine, otherId: mine ? m.recipient_id : m.sender_id, text: m.body, file: m.file_name ?? undefined, path: m.file_path ?? undefined, time: time(m.created_at)!, unread: !mine && !m.read_at } }),
    notifications: notifications.map(n => ({ id: n.id, body: n.body })),
    verifications: verifications.map(v => ({ userId: v.user_id, status: v.status, doc: v.doc_name, path: v.doc_path ?? undefined, history: v.history })),
    reports: reports.filter(r => !r.resolved).map(r => ({ id: r.id, reason: r.reason, title: titles.get(r.listing_id)?.title ?? 'Removed record', kind: titles.get(r.listing_id)?.kind ?? 'story' })),
    isAdmin: admins.length > 0,
  }
}

const bucket = () => supabase.storage.from('media')

export async function upload(uid: string, file: File, folder: string) {
  const path = `${uid}/${folder}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, '_')}`
  await must(bucket().upload(path, file))
  return path
}

export async function openFile(path: string) {
  // Open the tab synchronously so popup blockers allow it.
  const tab = window.open('', '_blank')
  try {
    const { signedUrl } = (await must(bucket().createSignedUrl(path, 300)))!
    if (tab) { tab.opener = null; tab.location.href = signedUrl } else window.location.assign(signedUrl)
  } catch (error) { tab?.close(); throw error }
}

export async function saveStudio(uid: string, kind: StudioKind, item: { id: string; status: string; photo?: string; published?: number }, data: StudioData) {
  const { files, cover, budget, ...studio } = data
  await must(supabase.from('listings').upsert({
    id: item.id, kind, owner_id: uid, title: data.title, category: data.genres[0] ?? '', language: data.language, synopsis: data.synopsis, city: data.location,
    status: item.status, photo: item.photo ?? null, studio, published_at: item.published ? new Date(item.published).toISOString() : null, updated_at: new Date().toISOString(),
  }))
  await must(supabase.from('listing_private').upsert({ listing_id: item.id, budget }))

  const wanted: (StudioFile & { isCover: boolean })[] = [...files.map(f => ({ ...f, isCover: false })), ...(cover ? [{ ...cover, isCover: true }] : [])]
  const before = await rows(supabase.from('listing_files').select('id, path').eq('listing_id', item.id))
  for (const entry of wanted) {
    const path = entry.path ?? await upload(uid, entry.file!, item.id)
    await must(supabase.from('listing_files').upsert({ id: entry.id, listing_id: item.id, path, name: entry.name, size: entry.size, category: entry.category, permission: entry.permission, is_cover: entry.isCover }))
  }
  const gone = before.filter(old => !wanted.some(f => f.id === old.id))
  if (gone.length) {
    await must(bucket().remove(gone.map(f => f.path)))
    await must(supabase.from('listing_files').delete().in('id', gone.map(f => f.id)))
  }
}

export async function deleteListing(id: string) {
  const files = await rows(supabase.from('listing_files').select('path').eq('listing_id', id))
  if (files.length) await must(bucket().remove(files.map(f => f.path)))
  await must(supabase.from('listings').delete().eq('id', id))
}
