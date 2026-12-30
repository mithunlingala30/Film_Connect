import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, configured } from './lib/supabase'
import * as api from './lib/api'
import type { Person, Listing, Request, Application } from './lib/api'
import { StudioCover, StudioPreview, StudioWizard, TeamEditor, UploadPanel, genres, industries, projectStates, stages, storyStates, studioDefaults, type StudioData, type StudioKind } from './ProductionStudio'

const paths: Record<string, ReactNode> = {
  mark: <><rect x="2.5" y="3.5" width="19" height="17" rx="3"/><path d="M7 3.5v17m10-17v17M2.5 9H7m-4.5 6H7m10-6h4.5M17 15h4.5"/><path d="m10.5 9 4 3-4 3z" fill="currentColor" stroke="none"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  up: <path d="M6 18 18 6M7 6h11v11"/>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-3-12a4 4 0 0 1 0 8"/><circle cx="9" cy="7" r="4"/></>,
  book: <><path d="M4 19a2 2 0 0 1 2-2h14M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 4h7m-7 4h7"/></>,
  cast: <><path d="m3 8 17-5 1 5-17 5m0 0h17v8H4zm3-6 3 4m3-6 3 4"/></>,
  case: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3m-13 6h18m-11 0v2h4v-2"/></>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  chat: <path d="M20 11a8 8 0 0 1-8 8H4l1.5-4A8 8 0 1 1 20 11Z"/>,
  upload: <path d="M12 16V3M7 8l5-5 5 5M4 16v5h16v-5"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  shield: <><path d="M12 22s7-4 7-10V5l-7-3-7 3v7c0 6 7 10 7 10Z"/><path d="m9 12 2 2 4-4"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  bookmark: <path d="M6 3h12v18l-6-4-6 4Z"/>,
}
function Icon({ name, size = 19 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{paths[name] ?? paths.grid}</svg>
}
const roles = ['Producer', 'Writer', 'Actor', 'Director', 'Cinematographer', 'Editor', 'Music Director', 'Technician', 'Other Film Professional']
const publicNav = ['Discover', 'Stories', 'Casting', 'Projects', 'About']
const workNav = ['Overview', 'My Profile', 'My Stories', 'My Projects', 'Discover', 'Stories', 'Projects', 'Casting', 'Applications', 'Requests', 'Messages', 'Notifications', 'Settings']
const adminNav = ['Overview', 'User Management', 'Professional Verification', 'Story Management', 'Project Management', 'Casting Management', 'Reports and Moderation', 'Subscriptions', 'Payments', 'Analytics', 'Industry Settings', 'Role Permissions', 'Platform Settings']
const assets = '/filmconnect/'
function listingStudio(item: Listing): StudioData {
  return item.studio ?? { ...studioDefaults(), title: item.title, synopsis: item.text, genres: [item.category], language: item.language, industry: `${item.language} cinema`, location: item.city ?? '', stage: stages.includes(item.status ?? '') ? item.status! : 'Development' }
}
const storyPublic = (item: Listing, registered: boolean) => (!item.studio || item.status === 'Published') && (!item.studio || item.studio.visibility === 'Public' || registered && item.studio.visibility === 'Registered Professionals')
const projectPublic = (item: Listing) => !item.studio || ['Active', 'On Hold', 'Completed'].includes(item.status ?? '')
const formatDate = (stamp: number) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(stamp))
const makeId = () => globalThis.crypto.randomUUID()
const dateIn = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(d) }
const wrap = 'mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-12'
const box = 'rounded-xl border border-line bg-white'
const field = 'min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink placeholder:text-muted'
const smallHeading = 'text-base font-extrabold tracking-[-0.02em]'
const sub = 'text-sm leading-relaxed text-muted'
const statusStyles: Record<string, string> = { Verified: 'bg-[#eaf4ee] text-[#216147]', Accepted: 'bg-[#eaf4ee] text-[#216147]', Selected: 'bg-[#eaf4ee] text-[#216147]', Published: 'bg-[#eaf4ee] text-[#216147]', Active: 'bg-[#eaf4ee] text-[#216147]', Rejected: 'bg-[#fbecea] text-[#973333]', Pending: 'bg-[#f7efdc] text-[#684e22]', 'Under Review': 'bg-[#f7efdc] text-[#684e22]', 'On Hold': 'bg-[#f7efdc] text-[#684e22]', Shortlisted: 'bg-[#f7efdc] text-[#684e22]', 'In Discussion': 'bg-[#eaf0f8] text-[#334e75]' }
function Badge({ children }: { children: string }) { return <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[children] ?? 'bg-[#f1f0ed] text-[#524b40]'}`}>{children}</span> }
function Verify() { return <span title="Verified professional" aria-label="Verified professional" className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-gold text-ink"><Icon name="check" size={11}/></span> }
function Button({ children, onClick, variant = 'outline', type = 'button', className = '', disabled = false }: { children: ReactNode; onClick?: () => void; variant?: 'outline' | 'gold' | 'dark' | 'light' | 'plain'; type?: 'button' | 'submit'; className?: string; disabled?: boolean }) {
  const style = { outline: 'border-line bg-white hover:border-gold hover:bg-[#faf8f3]', gold: 'border-gold bg-[#c3a66b] text-[#221c12] hover:bg-[#d3b87c]', dark: 'border-ink bg-ink text-white hover:bg-[#34312b]', light: 'border-[#77716a] bg-transparent text-white hover:bg-white/10', plain: 'border-transparent hover:bg-[#f1eee7]' }
  return <button type={type} disabled={disabled} onClick={onClick} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold motion-safe:transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${style[variant]} ${className}`}>{children}</button>
}
function Img({ file, label, className = '' }: { file: string; label: string; className?: string }) {
  const [failed, setFailed] = useState('')
  const [loaded, setLoaded] = useState('')
  if (failed === file || !file) return <div role="img" aria-label={label} className={`flex items-center justify-center bg-[#302820] text-[#ecdbb5] ${className}`}><Icon name="mark" size={32}/></div>
  return <div className={`relative overflow-hidden ${className}`}>
    {loaded !== file && <div aria-hidden="true" className="fc-shimmer absolute inset-0"/>}
    <img src={`${assets}${file}.webp`} alt={label} onLoad={() => setLoaded(file)} onError={() => setFailed(file)} className={`size-full object-cover motion-safe:transition-opacity motion-safe:duration-300 ${loaded === file ? 'opacity-100' : 'opacity-0'}`}/>
  </div>
}
function Spinner({ size = 16 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0 animate-spin"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg>
}
function LoadingScreen() {
  return <div role="status" aria-live="polite" className="grid min-h-dvh place-items-center bg-paper px-6">
    <div className="flex flex-col items-center text-center">
      <div className="relative grid size-20 place-items-center">
        <span aria-hidden="true" className="fc-halo absolute inset-0 rounded-2xl bg-[#d2b475]/25 blur-md"/>
        <span aria-hidden="true" className="absolute inset-0 rounded-2xl border-2 border-[#e5decb] border-t-gold animate-spin [animation-duration:1.4s]"/>
        <span className="relative grid size-14 place-items-center rounded-xl bg-[#211d17] text-[#d2b475] shadow-sm">
          <Icon name="mark" size={28}/>
        </span>
      </div>
      <p className="mt-5 font-display text-2xl font-extrabold tracking-[-0.06em] text-ink">Film<span className="text-brass">Connect</span></p>
      <div aria-hidden="true" className="mt-4 h-1 w-44 overflow-hidden rounded-full bg-[#e9e3d5]">
        <div className="fc-bar h-full w-2/5 rounded-full bg-linear-to-r from-brass via-gold to-[#dfC284]"/>
      </div>
      <p className="mt-3 text-xs font-medium tracking-[0.14em] text-muted uppercase">Loading studio…</p>
    </div>
  </div>
}
function Logo({ onClick }: { onClick: () => void }) {
  return <button onClick={onClick} aria-label="FilmConnect home" className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-md text-left"><span className="grid size-9 place-items-center rounded-lg bg-[#211d17] text-[#d2b475]"><Icon name="mark" size={21}/></span><span className="font-display text-[21px] font-extrabold tracking-[-0.06em]">Film<span className="text-brass">Connect</span></span></button>
}
function PersonCard({ person, open, connect, compact = false }: { person: Person; open: () => void; connect: () => void; compact?: boolean }) {
  return <article className={`${box} group overflow-hidden`}>
    <button onClick={open} aria-label={`View ${person.name}'s profile`} className="relative block w-full overflow-hidden bg-[#382f29] text-left focus-visible:outline-offset-[-3px]"><Img file={person.photo} label={person.name} className="aspect-[1.38] w-full object-[center_39%] motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-[1.035]"/><span className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-[#171717d9] text-white"><Icon name="up" size={15}/></span></button>
    <div className="p-4"><h3 className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.035em]">{person.name}{person.verified && <Verify/>}</h3><p className="mt-0.5 text-sm font-medium text-brass">{person.role}</p><div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted"><span className="flex items-center gap-1"><Icon name="pin" size={15}/>{person.city}</span><span aria-hidden="true">·</span><span>{person.years} years</span></div>{!compact && <div className="mt-4 flex flex-wrap gap-2"><Button onClick={open}>View Profile</Button><Button onClick={connect} variant="dark">Connect</Button></div>}</div>
  </article>
}
function ListingCard({ item, kind, open }: { item: Listing; kind: string; open: () => void }) {
  return <article className={`${box} flex h-full flex-col overflow-hidden`}>
    {(item.photo || item.studio?.cover) && <StudioCover cover={item.studio?.cover} fallback={item.photo} label={`${item.title} concept still`} className="aspect-[2.3] w-full object-[center_45%]"/>}
    <div className="flex flex-1 flex-col p-5">
      <div className="flex flex-wrap gap-2"><Badge>{item.category}</Badge><Badge>{item.language}</Badge>{item.status && kind === 'Projects' && <Badge>{item.status}</Badge>}</div>
      <h3 className="mt-4 text-xl font-extrabold tracking-[-0.04em]">{item.title}</h3>
      <p className="mt-1 text-sm font-medium text-brass">{kind === 'Casting' ? item.by : `By ${item.by}`}</p>
      <p className={`mt-3 flex-1 ${sub}`}>{item.text}</p>
      {item.city && <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted"><Icon name="pin" size={15}/>{item.city}{item.days !== undefined && <><span>·</span> Apply by {dateIn(item.days)}</>}</p>}
      <Button onClick={open} className="mt-5 self-start">{kind === 'Casting' ? 'Apply Now' : kind === 'Stories' ? 'Read Synopsis' : 'View Project'} <Icon name="arrow" size={15}/></Button>
    </div>
  </article>
}
function SectionHeading({ eyebrow, title, subtitle, action, onClick }: { eyebrow: string; title: string; subtitle: string; action?: string; onClick?: () => void }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-7"><div><p className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-[0.19em] text-brass uppercase"><span className="h-px w-5 bg-gold"/>{eyebrow}</p><h2 className="font-display text-[30px] leading-[1.12] font-extrabold tracking-[-0.052em] sm:text-[38px]">{title}</h2><p className={`mt-2.5 ${sub}`}>{subtitle}</p></div>{action && <Button onClick={onClick}>{action} <Icon name="arrow" size={16}/></Button>}</div>
}
function Empty({ title = 'No results found', text = 'Try a different search or reset your filters.' }: { title?: string; text?: string }) { return <div className={`${box} p-9 text-center`}><span className="mx-auto mb-3 grid size-11 place-items-center rounded-lg bg-[#f5efe3] text-brass"><Icon name="search"/></span><h3 className={smallHeading}>{title}</h3><p className={`mt-1 ${sub}`}>{text}</p></div> }
function Select({ label, options, value, change }: { label: string; options: string[]; value: string; change: (value: string) => void }) { return <label className="block text-sm font-medium">{label}<select className={`${field} mt-1.5`} value={value} onChange={e => change(e.target.value)}><option value="">All {label.toLowerCase()}</option>{options.map(v => <option key={v}>{v}</option>)}</select></label> }
function Input({ label, name, type = 'text', placeholder, initial, required = true }: { label: string; name: string; type?: string; placeholder?: string; initial?: string; required?: boolean }) { return <label className="block text-sm font-semibold">{label}<input className={`${field} mt-1.5 font-normal`} name={name} type={type} placeholder={placeholder} defaultValue={initial} required={required} minLength={type === 'password' ? 8 : undefined}/></label> }
function Textarea({ label, name, placeholder, initial }: { label: string; name: string; placeholder?: string; initial?: string }) { return <label className="block text-sm font-semibold">{label}<textarea className={`${field} mt-1.5 min-h-28 font-normal`} name={name} placeholder={placeholder} defaultValue={initial} required/></label> }
function Choice({ label, name, values, initial }: { label: string; name: string; values: string[]; initial?: string }) { return <label className="block text-sm font-semibold">{label}<select name={name} className={`${field} mt-1.5 font-normal`} defaultValue={initial ?? values[0]}>{values.map(v => <option key={v}>{v}</option>)}</select></label> }
function FilePick({ label, name = 'attachment' }: { label: string; name?: string }) { return <label className="block rounded-lg border border-dashed border-[#c9b995] bg-[#fbf8f0] p-4 text-sm font-semibold"><span className="mb-2 flex items-center gap-2"><Icon name="upload" size={17}/>{label}</span><input name={name} type="file" className="block w-full max-w-full text-sm file:mr-2 file:min-h-11 file:rounded-lg file:border-0 file:bg-white file:px-3 file:font-medium"/></label> }
type ModalData = { kind: string; item?: Listing; person?: Person; request?: Request; application?: Application; subject?: string; studioKind?: StudioKind; source?: Request['approvedStory']; newId?: string }
type Profile = { name: string; city: string; bio: string; email: string; languages: string; industry: string; years: string; skills: string; reel: string }
const blankProfile: Profile = { name: '', city: '', bio: '', email: '', languages: '', industry: '', years: '', skills: '', reel: '' }

function ManageStudioFiles({ kind, initial, save }: { kind: StudioKind; initial: StudioData; save: (data: StudioData) => void }) {
  const [data, setData] = useState(initial)
  const [busy, setBusy] = useState(false)
  return <div className="space-y-4"><UploadPanel kind={kind} data={data} change={setData} busyChange={setBusy}/><Button variant="dark" disabled={busy} onClick={() => save(data)}>Save files</Button></div>
}
function ManageStudioTeam({ initial, save }: { initial: StudioData; save: (data: StudioData) => void }) {
  const [data, setData] = useState(initial)
  return <form className="space-y-4" onSubmit={e => { e.preventDefault(); save(data) }}><TeamEditor data={data} change={setData} members/><Button variant="dark" type="submit">Save team</Button></form>
}

export default function App() {
  const [page, setPage] = useState('Home')
  const [area, setArea] = useState<'public' | 'work' | 'admin'>('public')
  const [menu, setMenu] = useState(false)
  const [modal, setModal] = useState<ModalData | null>(null)
  const [toast, setToast] = useState('')
  const [auth, setAuth] = useState('Login')
  const [step, setStep] = useState(0)
  const [draftRoles, setDraftRoles] = useState<string[]>([])
  const [activeRole, setActiveRole] = useState('')
  const [session, setSession] = useState<Session | null>()
  const [data, setData] = useState(api.emptyData)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [threadId, setThreadId] = useState('')
  const signup = useRef({ name: '', email: '', password: '' })
  const uid = session?.user.id
  const { people, stories, projects, casting, requests, applications, saved, notifications, reports, verifications, isAdmin } = data
  const me = people.find(p => p.id === uid)
  const profile: Profile = me ? { name: me.name, city: me.city, bio: me.bio, email: session!.user.email ?? '', languages: me.language, industry: me.industry, years: String(me.years || ''), skills: me.skills, reel: me.reel } : { ...blankProfile, email: session?.user.email ?? '' }
  const myRoles = me?.roles ?? []
  const role = myRoles.includes(activeRole) ? activeRole : myRoles[0] ?? ''
  const directoryPeople = people.filter(p => p.roles.length)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [adminSort, setAdminSort] = useState(false)
  const [adminPage, setAdminPage] = useState(1)
  const [tab, setTab] = useState('')
  const [detail, setDetail] = useState<{ kind: StudioKind; id: string; back: string }>()
  const [success, setSuccess] = useState<{ kind: StudioKind; title: string }>()
  const dialog = useRef<HTMLDialogElement>(null)
  const modalTitle = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 4000); return () => window.clearTimeout(timer) }, [toast])
  useEffect(() => {
    const node = dialog.current
    if (modal && node && !node.open) node.showModal()
    if (modal) modalTitle.current?.focus()
    if (!modal && node?.open) node.close()
  }, [modal])
  function go(next: string, nextArea = area) {
    if (nextArea !== 'public' && !session) { startAuth('Login'); return }
    setPage(next); setArea(nextArea); setMenu(false); setQuery(''); setFilters({}); setTab(''); setAdminPage(1); setModal(null); window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function notify(message: string) { setToast(message) }
  function startAuth(mode: string) { setAuth(mode); setStep(0); setDraftRoles([]); setPage('Auth'); setArea('public'); setMenu(false); setModal(null); window.scrollTo({ top: 0, behavior: 'instant' }) }
  function open(kind: string, extra?: Omit<ModalData, 'kind'>) {
    if (!session && ['Connect', 'Collaboration', 'Express Interest', 'Request Screenplay Access', 'Submit Audition', 'Report'].includes(kind)) { startAuth('Login'); return }
    setModal({ kind, newId: makeId(), ...extra })
  }
  async function refresh() {
    try { setData(await api.loadData(uid)); setLoadError('') }
    catch (error) { setLoadError((error as Error).message) }
    finally { setLoading(false) }
  }
  /** Runs a write, reloads from the database, and reports success or the real error. */
  async function run(work: () => Promise<unknown>, message = '') {
    setBusy(true)
    try { await work(); await refresh(); if (message) notify(message); return true }
    catch (error) { const text = (error as Error).message; notify(text.includes('duplicate key') ? 'You have already sent this.' : text); return false }
    finally { setBusy(false) }
  }
  useEffect(() => {
    const recovering = new URLSearchParams(window.location.search).has('recovery')
    const recover = () => { setAuth('Reset password'); setPage('Auth'); setArea('public') }
    supabase.auth.getSession().then(({ data: { session } }) => { setSession(session); if (recovering && session) recover() })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') recover()
      if (event === 'SIGNED_OUT') { setData(api.emptyData); setModal(null); setPage('Home'); setArea('public') }
    })
    return () => subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (session === undefined) return
    let current = true
    setLoading(true)
    api.loadData(uid).then(next => { if (current) { setData(next); setLoadError('') } }).catch(error => { if (current) setLoadError(error.message) }).finally(() => { if (current) setLoading(false) })
    if (!uid) return () => { current = false }
    const reload = () => { api.loadData(uid).then(next => { if (current) setData(next) }).catch(() => {}) }
    const channel = supabase.channel(`user-${uid}`)
    for (const table of ['messages', 'notifications', 'requests']) channel.on('postgres_changes', { event: '*', schema: 'public', table }, reload)
    channel.subscribe()
    return () => { current = false; supabase.removeChannel(channel) }
  }, [uid, session === undefined])
  function filter(label: string, value: string) { setFilters(prev => ({ ...prev, [label]: value })); setAdminPage(1) }
  async function sendRequest(recipientId: string, title: string, type: string, note: string, item?: Listing) {
    const ok = await run(() => api.must(supabase.from('requests').insert({ recipient_id: recipientId, listing_id: item?.id ?? null, title, type, note })), `${type} sent.`)
    if (ok) { setModal(null); if (item) go('Requests', 'work') }
  }
  async function updateRequest(id: string, status: string) {
    const ok = await run(() => api.must(supabase.rpc('respond_request', { p_id: id, p_status: status })), `Request ${status.toLowerCase()}.`)
    if (ok) setModal(null)
    return ok
  }
  function markRead(otherId: string) {
    if (data.messages.some(m => m.otherId === otherId && m.unread)) void run(() => api.must(supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('sender_id', otherId).eq('recipient_id', uid!).is('read_at', null)))
  }
  function conversation(otherId: string) { setThreadId(otherId); go('Messages', 'work'); markRead(otherId) }
  function getForm(event: FormEvent<HTMLFormElement>) { event.preventDefault(); return new FormData(event.currentTarget) }
  const str = (data: FormData, key: string) => String(data.get(key) ?? '').trim()
  const attachment = (data: FormData) => { const file = data.get('attachment') as File | null; return file?.size ? file : undefined }
  const nameOf = (id: string) => people.find(p => p.id === id)?.name ?? 'Member'
  const partners = [...new Set([...data.messages.map(m => m.otherId), ...requests.filter(r => ['Accepted', 'In Discussion'].includes(r.status)).map(r => r.otherId)])]
  const threads = partners.map(id => ({ id, name: nameOf(id), project: requests.find(r => r.otherId === id)?.title ?? '', unread: data.messages.some(m => m.otherId === id && m.unread), entries: data.messages.filter(m => m.otherId === id) }))
  const activeThread = threads.find(t => t.id === threadId) ?? threads[0]
  const unreadMessages = threads.filter(t => t.unread).length
  const isOwner = (v: Listing) => !!uid && v.ownerId === uid
  const owned = (list: Listing[]) => list.filter(isOwner)
  const pending = requests.filter(r => r.status === 'Pending').length
  const myApplications = applications.filter(a => !a.incoming)
  const searchMatch = (...values: string[]) => values.join(' ').toLowerCase().includes(query.trim().toLowerCase())
  const managePage = (kind: StudioKind) => kind === 'story' ? 'My Stories' : 'My Projects'
  function showDetail(kind: StudioKind, item: Listing) { setDetail({ kind, id: item.id, back: page }); go(kind === 'story' ? 'Story Detail' : 'Project Detail') }
  const saveRecord = (kind: StudioKind, item: Listing, next: Partial<Listing> & { studio?: StudioData }, message: string) => {
    const record = { ...item, ...next }
    return run(() => api.saveStudio(uid!, kind, { id: record.id, status: record.status ?? 'Draft', photo: record.photo, published: record.published }, record.studio ?? listingStudio(record)), message)
  }
  async function storeDraft(kind: StudioKind, studio: StudioData, mode: 'draft' | 'publish' | 'update', item?: Listing, fallback?: string, newId?: string) {
    if (busy) return
    const status = mode === 'draft' ? 'Draft' : mode === 'update' && item ? item.status! : kind === 'story' ? 'Published' : studio.stage === 'Completed' ? 'Completed' : 'Active'
    const record = { id: item?.id ?? newId!, status, photo: item?.photo ?? fallback, published: mode === 'publish' ? item?.published ?? Date.now() : item?.published }
    notify('Saving…')
    if (!await run(() => api.saveStudio(uid!, kind, record, studio), mode === 'draft' ? 'Draft saved.' : 'Changes saved.')) return
    if (mode === 'publish') { setSuccess({ kind, title: studio.title }); go('Publication Success', 'work') }
    else go(managePage(kind), 'work')
  }

  function studioManagement(kind: StudioKind) {
    const story = kind === 'story'
    const all = owned(story ? stories : projects)
    const states = story ? storyStates : projectStates
    const activeTab = tab || (page === 'Draft Stories' ? 'Draft' : page === 'Published Stories' ? 'Published' : 'All')
    const options: [string, string[]][] = [['Industry', industries], ['Language', [...new Set(all.map(v => v.language).filter(Boolean))]], ['Genre', genres], story ? ['Status', states] : ['Production stage', stages]]
    const visible = all.filter(item => {
      const data = listingStudio(item)
      return searchMatch(item.title, data.tagline, item.text) && (activeTab === 'All' || activeTab === item.status) && (!filters.Industry || filters.Industry === data.industry) && (!filters.Language || filters.Language === item.language) && (!filters.Genre || data.genres.includes(filters.Genre)) && (!filters.Status || item.status === filters.Status) && (!filters['Production stage'] || filters['Production stage'] === data.stage)
    })
    const create = () => open(story ? 'Create New Story' : 'Create New Project', { studioKind: kind })
    return <>
      <SectionHeading eyebrow={story ? 'WRITER WORKSPACE' : 'PRODUCER WORKSPACE'} title={managePage(kind)} subtitle={story ? 'Develop, review, and share your stories with the film community.' : 'Build and manage productions, documents, and the people behind them.'}/>
      <div className={`${box} mb-5 space-y-4 p-4`}>
        <div className="flex flex-wrap items-end gap-3"><label className="min-w-0 flex-1 basis-56 text-sm font-semibold">Search {story ? 'stories' : 'projects'}<input className={`${field} mt-1.5`} value={query} onChange={e => setQuery(e.target.value)} placeholder={story ? 'Search by story title' : 'Search by project title'}/></label><Button variant="dark" onClick={create}><Icon name="plus" size={16}/>{story ? 'Create New Story' : 'Create New Project'}</Button></div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{options.map(([label, values]) => <Select key={label} label={label} options={values} value={filters[label] ?? ''} change={value => filter(label, value)}/>)}</div>
        <div aria-label="Filter by status" className="flex flex-wrap gap-1.5 border-t border-line pt-3">{['All', ...states].map(status => <button type="button" key={status} aria-pressed={activeTab === status} onClick={() => { setTab(status); filter('Status', '') }} className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${activeTab === status ? 'border-gold bg-[#f6edd9] text-[#5d481e]' : 'border-transparent hover:bg-paper'}`}>{status === 'Draft' ? 'Drafts' : status} <span className="ml-1 text-xs text-muted">{status === 'All' ? all.length : all.filter(item => item.status === status).length}</span></button>)}</div>
      </div>
      <div className="mb-3 flex items-center justify-between gap-2"><p className={sub} aria-live="polite">{visible.length} {visible.length === 1 ? story ? 'story' : 'project' : story ? 'stories' : 'projects'}</p>{(query || Object.values(filters).some(Boolean) || activeTab !== 'All') && <Button variant="plain" onClick={() => { setQuery(''); setTab('All'); setFilters({}) }}>Clear filters</Button>}</div>
      {visible.length ? <div className="grid gap-4 sm:grid-cols-2">{visible.map(item => {
        const data = listingStudio(item)
        return <article key={item.id} className={`${box} flex min-w-0 flex-col overflow-hidden`}>
          <div className="relative"><StudioCover cover={data.cover} fallback={item.photo} label={`${item.title} cover`} className="aspect-[2.6]"/><div className="absolute top-3 right-3"><Badge>{item.status ?? 'Draft'}</Badge></div></div>
          <div className="flex flex-1 flex-col space-y-3 p-4"><div><p className="text-sm font-semibold text-brass">{[data.format, data.language].filter(Boolean).join(' · ')}</p><h3 className="mt-1 text-xl font-extrabold tracking-[-0.04em] wrap-break-word">{item.title}</h3><p className={`mt-1 ${sub}`}>{[data.genres.join(', '), data.industry].filter(Boolean).join(' · ')}</p></div><p className={sub}>{story ? `Updated ${formatDate(item.updated ?? Date.now())}` : `${data.stage} · Team: ${data.members.length + 1} incl. producer`}</p>
            <div className="mt-auto flex flex-wrap gap-2 pt-2">
              <Button onClick={() => showDetail(kind, item)}>{story ? 'View' : 'View Details'}</Button>
              <Button onClick={() => open('Edit Studio', { item, studioKind: kind })}>Edit</Button>
              {story ? <Button onClick={() => open('Preview Story', { item, studioKind: kind })}>Preview</Button> : <Button onClick={() => open('Manage Team', { item, studioKind: kind })}>Manage Team</Button>}
              <Button onClick={() => open(story ? 'Upload Files' : 'Upload Documents', { item, studioKind: kind })}>{story ? 'Upload Files' : 'Upload Documents'}</Button>
              {story && <><Button onClick={() => open(item.status === 'Published' ? 'Unpublish' : 'Publish', { item, studioKind: kind })}>{item.status === 'Published' ? 'Unpublish' : 'Publish'}</Button><Button onClick={() => open('Delete Story', { item, studioKind: kind })}>Delete</Button></>}
              {!story && <><Button onClick={() => open('Update Status', { item, studioKind: kind })}>Update Status</Button>{item.status !== 'Archived' && <Button onClick={() => open('Archive', { item, studioKind: kind })}>Archive</Button>}</>}
              {story && item.status !== 'Archived' && <Button onClick={() => open('Archive', { item, studioKind: kind })}>Archive</Button>}
            </div>
          </div>
        </article>
      })}</div> : <Empty title={`No ${story ? 'stories' : 'projects'} in this view`} text="Create a new entry or change your filters to find existing work."/>}
    </>
  }
  function studioDetail() {
    if (!detail) return null
    const { kind, id, back } = detail
    const story = kind === 'story'
    const item = (story ? stories : projects).find(v => v.id === id)
    if (!item) return <Empty title="This record is unavailable" text="It may have been removed or made private."/>
    const owner = area === 'work' && isOwner(item)
    if (!owner && area !== 'admin' && !(story ? storyPublic(item, area === 'work') : projectPublic(item))) return <Empty title="This record isn’t visible in this view" text="Return to discovery to browse published records."/>
    const data = listingStudio(item)
    const author = people.find(p => p.id === item.ownerId)
    const approvedAccess = area === 'work' && requests.some(r => !r.incoming && r.storyId === item.id && r.type === 'Screenplay access request' && r.status === 'Accepted')
    return <div className="space-y-4"><Button onClick={() => go(back)}>← Back to {back === 'Home' ? 'home' : back}</Button><StudioPreview kind={kind} data={data} fallback={item.photo} author={item.by} owner={owner || area === 'admin'} registered={area === 'work'} access={approvedAccess} meta={story && (item.published || !item.studio) ? `Published ${formatDate(item.published ?? Date.now())}` : item.status}
      actions={<>{author ? <Button onClick={() => open('profile', { person: author })}>{story ? 'Writer Profile' : 'Producer Profile'}</Button> : <Button onClick={() => open('Creator Profile', { item, studioKind: kind })}>{story ? 'Writer Profile' : 'Producer Profile'}</Button>}
      {story ? <><Button variant="dark" onClick={() => open('Express Interest', { item })}>Express Interest</Button>{data.accessRequests && !data.downloads && !approvedAccess && <Button onClick={() => open('Request Screenplay Access', { item })}>Request Screenplay Access</Button>}</> : data.collaboration && <Button variant="dark" onClick={() => open('Collaboration', { item })}>Send Collaboration Request</Button>}
      {owner && <Button onClick={() => open('Edit Studio', { item, studioKind: kind })}>Edit {story ? 'story' : 'project'}</Button>}<Button onClick={() => open('Report', { item, studioKind: kind })}>Report {story ? 'Story' : 'Project'}</Button></>}/></div>
  }
  function publicationSuccess() {
    if (!success) return null
    return <div className={`${box} mx-auto max-w-xl p-8 text-center sm:p-12`}><span className="mx-auto mb-4 grid size-12 place-items-center rounded-lg bg-[#eaf4ee] text-[#216147]"><Icon name="check" size={24}/></span><h1 className="text-3xl font-extrabold tracking-[-0.045em]">{success.kind === 'story' ? 'Story' : 'Project'} published</h1><p className={`mt-3 ${sub}`}>“{success.title}” is published. You can edit it or manage its visibility from your workspace.</p><Button className="mt-5" variant="dark" onClick={() => go(managePage(success.kind), 'work')}>Back to {managePage(success.kind)} <Icon name="arrow" size={16}/></Button></div>
  }

  function landing() {
    return <>
      <section className="relative isolate overflow-hidden bg-[#181613] text-white">
        <div className="absolute inset-y-0 right-0 w-full sm:w-[66%]"><Img file="on-set" label="A cinema camera and crew on an Indian film set" className="h-full w-full object-[54%_47%]"/><div className="absolute inset-0 bg-[linear-gradient(90deg,#181613_0%,#181613e8_18%,#18161346_55%,#18161314_100%)] max-sm:bg-[#181613b8]"/></div>
        <div className={`${wrap} relative flex min-h-[500px] items-center py-16 sm:min-h-[510px] lg:min-h-[524px]`}>
          <div className="max-w-[680px]">
            <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-[#b89a5a60] bg-[#201c17] px-3.5 py-2 text-xs font-bold tracking-[0.16em] text-[#e1c489] uppercase"><span className="size-1.5 rounded-full bg-[#d1ae6b]"/> The Indian film industry network</div>
            <h1 className="text-[clamp(3rem,6vw,5.15rem)] leading-[1.01] font-extrabold tracking-[-0.07em]">Where Stories<br/><span className="text-[#d8b976]">Meet Talent.</span></h1>
            <p className="mt-6 max-w-[450px] text-base leading-[1.7] text-[#e0dcd4] sm:text-[17px]">The professional network for Indian cinema. Discover talent, find your next opportunity, and bring extraordinary stories to life.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Button variant="gold" className="min-h-12 px-5" onClick={() => go('Casting', 'public')}>Explore Opportunities <Icon name="arrow" size={17}/></Button><Button variant="light" className="min-h-12 px-5" onClick={() => startAuth('Register')}>Join FilmConnect</Button></div>
          </div>
          <span className="absolute right-12 bottom-7 hidden items-center gap-2 text-xs font-semibold tracking-[0.19em] text-[#eadbba] uppercase md:flex"><span className="h-px w-6 bg-[#d3b474]"/> Behind the frame</span>
        </div>
      </section>
      <section aria-label="Platform statistics" className="border-b border-[#ebe6dc] bg-[#f7f5f0]">
        <div className={`${wrap} grid grid-cols-2 py-5 sm:grid-cols-4 sm:py-7`}>
          {[['users', String(directoryPeople.length), 'Film professionals'], ['book', String(stories.filter(s => storyPublic(s, false)).length), 'Original stories'], ['cast', String(casting.length), 'Casting opportunities'], ['case', String(projects.filter(projectPublic).length), 'Active productions']].map(([icon, value, label], i) => <div key={label} className={`flex items-center gap-2.5 px-1 py-3 sm:gap-3 lg:gap-4 ${i % 2 ? 'border-l border-[#e3dcd0] pl-4' : ''} ${i > 0 ? 'sm:border-l sm:border-[#e3dcd0] sm:pl-6 lg:pl-9' : ''}`}><span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#e6ddca] bg-[#eee8db] text-brass sm:size-11"><Icon name={icon} size={20}/></span><div><p className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.045em] sm:text-[26px]">{value}</p><p className="mt-0.5 text-sm leading-tight text-muted">{label}</p></div></div>)}
        </div>
      </section>
      <section className={`${wrap} py-12 sm:py-15`}><SectionHeading eyebrow="THE PEOPLE BEHIND THE FRAME" title="Featured Professionals" subtitle="Meet some of the verified talent shaping Indian cinema." action="Explore Professionals" onClick={() => go('Discover', 'public')}/><div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">{directoryPeople.filter(p => p.verified).slice(0, 4).map(person => <PersonCard key={person.id} person={person} open={() => open('profile', { person })} connect={() => open('Connect', { person })} compact/>)}</div></section>
      <section className="border-y border-line bg-white"><div className={`${wrap} py-12 sm:py-15`}><SectionHeading eyebrow="FROM THE PAGE" title="Trending Stories" subtitle="Discover original voices and find the script for your next production." action="Browse Stories" onClick={() => go('Stories', 'public')}/><div className="grid gap-5 md:grid-cols-2">{stories.filter(s => storyPublic(s, false)).slice(0, 2).map(item => <ListingCard key={item.id} item={item} kind="Stories" open={() => showDetail('story', item)}/>)}</div></div></section>
      <section className={`${wrap} py-12 sm:py-15`}><SectionHeading eyebrow="IN FRONT OF THE CAMERA" title="Latest Casting Calls" subtitle="Find open roles in independent films and productions across India." action="View Casting Calls" onClick={() => go('Casting', 'public')}/><div className="grid gap-5 md:grid-cols-3">{casting.slice(0, 3).map(item => <ListingCard key={item.id} item={item} kind="Casting" open={() => open('Casting', { item })}/>)}</div></section>
      <section className="border-y border-line bg-white"><div className={`${wrap} py-12 sm:py-15`}><SectionHeading eyebrow="IN THE MAKING" title="Featured Productions" subtitle="Meet the teams bringing the next wave of Indian cinema to the screen." action="View Projects" onClick={() => go('Projects', 'public')}/><div className="grid gap-5 md:grid-cols-2">{projects.filter(projectPublic).slice(0, 2).map(item => <ListingCard key={item.id} item={item} kind="Projects" open={() => showDetail('project', item)}/>)}</div></div></section>
      <section className="bg-[#211d17] text-white"><div className={`${wrap} flex flex-wrap items-center justify-between gap-6 py-12 sm:py-16`}><div><p className="text-xs font-bold tracking-[0.18em] text-[#dfc58b] uppercase">Your next collaboration starts here</p><h2 className="mt-3 text-3xl font-extrabold tracking-[-0.045em] sm:text-4xl">Make something worth watching.</h2><p className="mt-3 text-sm text-[#dfd8cc]">Build your professional profile and connect with the people who make Indian cinema.</p></div><Button variant="gold" onClick={() => startAuth('Register')}>Create Account <Icon name="arrow" size={17}/></Button></div></section>
    </>
  }

  function directory(kind: string) {
    const list = kind === 'Stories' ? stories.filter(s => storyPublic(s, area === 'work')) : kind === 'Casting' ? casting : projects.filter(projectPublic)
    const personOptions: [string, string[]][] = [['Category', [...new Set(directoryPeople.map(p => p.role))]], ['Industry', [...new Set(directoryPeople.map(p => p.industry).filter(Boolean))]], ['Language', [...new Set(directoryPeople.map(p => p.language).filter(Boolean))]], ['Location', [...new Set(directoryPeople.map(p => p.city).filter(Boolean))]], ['Experience', ['Under 10 years', '10+ years']]]
    const listingOptions: [string, string[]][] = [[kind === 'Casting' ? 'Role type' : 'Genre', [...new Set(list.flatMap(l => l.studio?.genres ?? [l.category]))]], ['Language', [...new Set(list.map(l => l.language))]], ...(kind === 'Casting' ? [['Location', [...new Set(list.map(l => l.city ?? '').filter(Boolean))]] as [string, string[]]] : [])]
    const personResults = directoryPeople.filter(p => searchMatch(p.name, p.role, p.city, p.bio) && (!filters.Category || p.role === filters.Category) && (!filters.Industry || p.industry === filters.Industry) && (!filters.Language || p.language === filters.Language) && (!filters.Location || p.city === filters.Location) && (!filters.Experience || (p.years >= 10) === (filters.Experience === '10+ years')))
    const listingResults = list.filter(l => searchMatch(l.title, l.by, l.text, l.city ?? '') && (!(filters.Genre || filters['Role type']) || (l.studio?.genres ?? [l.category]).includes(filters.Genre || filters['Role type'])) && (!filters.Language || filters.Language === l.language) && (!filters.Location || filters.Location === l.city))
    const discover = kind === 'Discover'
    const count = discover ? personResults.length : listingResults.length
    return <><SectionHeading eyebrow={discover ? 'THE FILMCONNECT DIRECTORY' : 'OPPORTUNITIES'} title={discover ? 'Discover Professionals' : kind === 'Casting' ? 'Casting Opportunities' : kind === 'Projects' ? 'Production Projects' : 'Discover Stories'} subtitle={discover ? 'Find the right people for your next film, across industries and disciplines.' : kind === 'Casting' ? 'Find your next character and submit an audition.' : kind === 'Projects' ? 'Explore films in development and find where your skills fit.' : 'Find original screenplays and the writers behind them.'}/><div className={`${box} mb-5 space-y-4 p-4`}><label className="relative block"><span className="sr-only">Search {kind.toLowerCase()}</span><span className="absolute top-3 left-3 text-muted"><Icon name="search"/></span><input className={`${field} pl-10`} placeholder={discover ? 'Search by name, role, or city' : `Search ${kind.toLowerCase()}…`} value={query} onChange={e => setQuery(e.target.value)}/></label><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">{(discover ? personOptions : listingOptions).map(([label, options]) => <Select key={label} label={label} options={options} value={filters[label] ?? ''} change={value => filter(label, value)}/>)}</div></div><div className="mb-4 flex items-center justify-between gap-3"><p className={sub} aria-live="polite">{count} {count === 1 ? 'result' : 'results'}</p>{(query || Object.values(filters).some(Boolean)) && <Button onClick={() => { setQuery(''); setFilters({}) }}>Clear filters</Button>}</div>{count ? <div className={`grid gap-4 sm:grid-cols-2 ${discover ? 'xl:grid-cols-4' : kind === 'Casting' ? 'xl:grid-cols-3' : ''}`}>{discover ? personResults.map(person => <PersonCard key={person.id} person={person} open={() => open('profile', { person })} connect={() => open('Connect', { person })}/>) : listingResults.map(item => <ListingCard key={item.id} item={item} kind={kind} open={() => kind === 'Casting' ? open(kind, { item }) : showDetail(kind === 'Stories' ? 'story' : 'project', item)}/>)}</div> : <Empty/>}</>
  }

  function authView() {
    const registering = auth === 'Register'
    const checking = registering && step === 3
    const headings = ['Create your account', 'Choose your roles', 'Build your profile', 'Check your email']
    async function submit(event: FormEvent<HTMLFormElement>) {
      const form = getForm(event)
      if (busy) return
      if (registering) {
        if (step === 0) signup.current = { name: str(form, 'name'), email: str(form, 'email'), password: String(form.get('password')) }
        if (step < 2) { setStep(step + 1); return }
        const { name, email, password } = signup.current
        setBusy(true)
        const { data: result, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { name, roles: draftRoles, city: str(form, 'city'), bio: str(form, 'bio'), languages: str(form, 'languages') } } })
        setBusy(false)
        if (error) { notify(error.message); return }
        signup.current.password = ''
        if (result.session) { setPage('My Profile'); setArea('work') } else setStep(3)
        return
      }
      setBusy(true)
      const email = str(form, 'email'), password = String(form.get('password') ?? '')
      const { error } = auth === 'Forgot password' ? await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/?recovery=1` })
        : auth === 'Reset password' ? await supabase.auth.updateUser({ password })
        : await supabase.auth.signInWithPassword({ email, password })
      setBusy(false)
      if (error) { notify(error.message); return }
      if (auth === 'Forgot password') notify('If that account exists, a reset link is on its way.')
      else {
        if (auth === 'Reset password') { window.history.replaceState(null, '', window.location.pathname); notify('Password updated.') }
        // The session state updates after this call, so navigate without the signed-in check.
        setPage('Overview'); setArea('work')
      }
    }
    async function resend() {
      const { error } = await supabase.auth.resend({ type: 'signup', email: signup.current.email, options: { emailRedirectTo: window.location.origin } })
      notify(error ? error.message : 'Verification email sent again.')
    }
    return <section className="mx-auto max-w-[520px] px-5 py-10 sm:py-16"><div className={`${box} p-5 sm:p-8`}>
      <p className="mb-2 text-xs font-bold tracking-[0.15em] text-brass uppercase">FilmConnect</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.055em]">{registering ? headings[step] : auth === 'Login' ? 'Welcome back' : auth}</h1>
      <p className={`mt-2 ${sub}`}>{registering ? ['Start building your professional network.', 'Select all the ways you work in film.', 'Give collaborators a sense of who you are.', `We sent a verification link to ${signup.current.email}. Open it on this device to finish.`][step] : auth === 'Login' ? 'Sign in to your workspace.' : auth === 'Forgot password' ? 'We will email you a reset link.' : 'Choose a new password.'}</p>
      {registering && <div className="my-5"><p className="mb-2 text-sm font-semibold">Step {step + 1} of 4</p><progress className="block h-2 w-full overflow-hidden rounded-full accent-brass" value={step + 1} max={4}/></div>}
      {checking ? <Button className="mt-5 w-full" variant="dark" onClick={resend}>Resend email</Button> : <form key={`${auth}-${step}`} onSubmit={submit} className="mt-5 space-y-4">
        {registering ? step === 0 ? <><Input label="Full name" name="name" placeholder="Your professional name" initial={signup.current.name}/><Input label="Email address" name="email" type="email" placeholder="you@example.com" initial={signup.current.email}/><Input label="Password" name="password" type="password" placeholder="At least 8 characters"/></> : step === 1 ? <fieldset className="grid grid-cols-2 gap-2"><legend className="sr-only">Professional roles</legend>{roles.map(role => <label key={role} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-sm ${draftRoles.includes(role) ? 'border-gold bg-[#f7efe0]' : 'border-line'}`}><input type="checkbox" checked={draftRoles.includes(role)} className="accent-brass" onChange={() => setDraftRoles(prev => prev.includes(role) ? prev.filter(v => v !== role) : [...prev, role])}/>{role}</label>)}</fieldset> : <><Input label="Location" name="city" placeholder="e.g. Mumbai"/><Input label="Languages" name="languages" placeholder="e.g. Hindi, English"/><Textarea label="Biography" name="bio" placeholder="Tell us about your work in film."/></> : <>{auth !== 'Reset password' && <Input label="Email address" name="email" type="email"/>}{auth !== 'Forgot password' && <Input label={auth === 'Reset password' ? 'New password' : 'Password'} name="password" type="password"/>}</>}
        <Button type="submit" variant="dark" className="w-full" disabled={busy || registering && step === 1 && !draftRoles.length}>{busy && <Spinner/>}{busy ? 'Please wait…' : registering ? step === 2 ? 'Create account' : 'Continue' : auth === 'Login' ? 'Log in' : auth === 'Forgot password' ? 'Send reset link' : 'Update password'} {!busy && <Icon name="arrow" size={16}/>}</Button>
        {registering && step > 0 && <Button className="w-full" onClick={() => setStep(step - 1)}>Back</Button>}
      </form>}<div className="mt-4 flex flex-wrap justify-between gap-2">{auth === 'Login' ? <><Button variant="plain" onClick={() => startAuth('Forgot password')}>Forgot password?</Button><Button variant="plain" onClick={() => startAuth('Register')}>Create account</Button></> : <Button variant="plain" onClick={() => startAuth('Login')}>Back to login</Button>}</div>
    </div></section>
  }

  function profileView(person?: Person) {
    const name = person?.name ?? profile.name
    const job = person?.role ?? myRoles.join(' · ')
    const verified = (person ?? me)?.verified
    const review = verifications.find(v => v.userId === uid)
    return <div className="space-y-4"><div className={`${box} overflow-hidden`}><div className="h-20 bg-[#282119]"/><div className="px-5 pb-5"><Img file={person?.photo ?? ''} label={name} className="relative -mt-10 size-22 rounded-xl border-4 border-white"/><div className="mt-3 flex flex-wrap items-start justify-between gap-3"><div><h2 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold">{name}{verified && <Verify/>}</h2><p className="mt-1 text-sm font-semibold text-brass">{job}</p></div></div><div className="mt-4 flex flex-wrap gap-2">{[person?.city ?? profile.city, person?.industry ?? profile.industry, person?.language ?? profile.languages, `${person?.years ?? (profile.years || '0')} years experience`].filter(Boolean).map(v => <Badge key={v}>{v}</Badge>)}</div><p className={`mt-4 ${sub}`}>{person?.bio ?? profile.bio}</p><div className="mt-5 flex flex-wrap gap-2">{person ? <><Button variant="dark" onClick={() => open('Connect', { person })}>Connect</Button><Button onClick={() => open('Collaboration', { person })}>Send Collaboration Request</Button></> : <Button variant="dark" onClick={() => open('Edit profile')}>Edit profile</Button>}</div></div></div>
      <div className={`${box} space-y-3 p-5`}><h3 className={smallHeading}>Skills & professional work</h3><p className={sub}>{person ? person.skills || person.roles.join(' · ') : profile.skills || 'Add your skills to your profile.'}</p>{(person ? person.roles : myRoles).map(role => <div key={role} className="border-t border-line pt-3"><p className="text-sm font-semibold">{({ Actor: 'Acting credits & showreel', Writer: 'Screenwriting credits', Producer: 'Production credits', Director: 'Directing portfolio' } as Record<string, string>)[role] ?? `${role} credits`}</p><p className={`mt-1 ${sub}`}>{person ? 'No credits added yet.' : role === 'Writer' ? `${owned(stories).filter(s => s.status !== 'Draft').length} stories published on FilmConnect` : role === 'Producer' ? `${owned(projects).length} productions on FilmConnect` : 'No credits added yet.'}</p></div>)}</div>
      {!person && (!review || review.status === 'Rejected') && <form className={`${box} space-y-3 p-5`} onSubmit={e => { const file = attachment(getForm(e)); if (!file) { notify('Choose a document.'); return }; void run(async () => api.must(supabase.rpc('submit_verification', { p_path: await api.upload(uid!, file, 'verification'), p_name: file.name })), 'Submitted for verification.') }}><h3 className={smallHeading}>Get verified</h3><FilePick label="Proof of professional credits"/><Button type="submit" variant="dark" disabled={busy}>Submit for review</Button></form>}
      {(person ? person.reel : profile.reel) && <div className={`${box} p-5`}><h3 className={smallHeading}>Introduction video</h3><a className="mt-2 block text-sm font-semibold text-brass underline wrap-break-word" href={person ? person.reel : profile.reel} target="_blank" rel="noreferrer">{person ? person.reel : profile.reel}</a></div>}</div>
  }

  function applicationsView(received = false) {
    const list = applications.filter(a => a.incoming === received && (!tab || a.status === tab))
    return <><div className="mb-4 flex flex-wrap gap-2">{['All', 'Submitted', 'Shortlisted', 'Audition', 'Selected', 'Rejected'].map(v => <button key={v} type="button" aria-pressed={(tab || 'All') === v} onClick={() => setTab(v === 'All' ? '' : v)} className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${(tab || 'All') === v ? 'border-gold bg-[#f6edd9]' : 'border-line bg-white'}`}>{v}</button>)}</div>{list.length ? <div className="grid gap-3">{list.map(a => <div key={a.id} className={`${box} flex flex-wrap items-center justify-between gap-3 p-4`}><div><h3 className={smallHeading}>{a.title}</h3><p className={sub}>{received ? a.name : a.file || 'Application submitted'}</p></div><div className="flex items-center gap-2"><Badge>{a.status}</Badge><Button onClick={() => open('Application review', { application: a })}>{received ? 'Review' : 'Details'}</Button></div></div>)}</div> : <Empty title="No applications in this view" text={received ? 'New auditions will appear here.' : 'Applications you submit will appear here.'}/>}</>
  }
  function requestsView() {
    const list = requests.filter(r => (!filters.Status || r.status === filters.Status) && (!tab || r.incoming === (tab === 'Incoming')))
    return <><div className="mb-4 flex flex-wrap items-end gap-3">{['All', 'Incoming', 'Sent'].map(v => <button type="button" key={v} aria-pressed={(tab || 'All') === v} onClick={() => setTab(v === 'All' ? '' : v)} className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${(tab || 'All') === v ? 'border-gold bg-[#f6edd9]' : 'border-line bg-white'}`}>{v}</button>)}<Select label="Status" options={['Pending', 'Accepted', 'Rejected', 'In Discussion', 'Cancelled']} value={filters.Status ?? ''} change={v => filter('Status', v)}/></div>{list.length ? <div className="grid gap-3">{list.map(r => <div className={`${box} flex flex-wrap items-center justify-between gap-4 p-4`} key={r.id}><div><h3 className={smallHeading}>{r.type}</h3><p className={sub}>{r.incoming ? 'From' : 'To'} {r.sender} · {r.title}</p></div><div className="flex flex-wrap items-center gap-2"><Badge>{r.status}</Badge><Button onClick={() => open('Request', { request: r })}>View request</Button></div></div>)}</div> : <Empty title="No matching requests" text="New collaboration requests will appear here."/>}</>
  }
  function messagesView() {
    return <div className={`${box} grid overflow-hidden md:grid-cols-[245px_1fr]`}>
      <div className="border-b border-line p-3 md:border-r md:border-b-0"><label className="block"><span className="sr-only">Search conversations</span><input placeholder="Search conversations" value={query} onChange={e => setQuery(e.target.value)} className={field}/></label><div className="mt-2 grid gap-1">{threads.filter(t => searchMatch(t.name, t.project)).map(t => <button key={t.id} aria-pressed={activeThread?.id === t.id} onClick={() => { setThreadId(t.id); markRead(t.id) }} className={`flex min-h-14 items-center justify-between rounded-lg px-3 py-2 text-left ${activeThread?.id === t.id ? 'bg-[#f3ebda]' : 'hover:bg-paper'}`}><span><span className="block text-sm font-bold">{t.name}</span><span className={sub}>{t.project}</span></span>{t.unread && <span className="size-2 rounded-full bg-brass" aria-label="Unread"/>}</button>)}{!threads.some(t => searchMatch(t.name, t.project)) && <p className={`p-3 ${sub}`}>No conversations found.</p>}</div></div>
      {activeThread ? <div className="min-w-0"><div className="border-b border-line p-4"><h3 className={smallHeading}>{activeThread.name}</h3><p className={sub}>Project: {activeThread.project}</p></div><div className="grid min-h-52 content-start gap-4 p-4" aria-live="polite">{activeThread.entries.length ? activeThread.entries.map(entry => <div key={entry.id} className={`max-w-[90%] ${entry.mine ? 'justify-self-end' : 'justify-self-start'}`}><p className="mb-1 text-sm text-muted">{entry.mine ? 'You' : activeThread.name} · {new Date(entry.time).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p><div className={`rounded-lg p-3 text-sm wrap-break-word ${entry.mine ? 'bg-[#f2e7cf]' : 'bg-[#f2f2f2]'}`}>{entry.text}{entry.path && <button type="button" className="mt-1 block font-semibold underline" onClick={() => api.openFile(entry.path!).catch(e => notify(e.message))}>{entry.file}</button>}</div></div>) : <p className={sub}>Start the conversation with {activeThread.name}.</p>}</div><form key={activeThread.id} className="space-y-3 border-t border-line p-4" onSubmit={e => { const form = e.currentTarget; const values = getForm(e); const text = str(values, 'message'); const file = attachment(values); if (busy || !text && !file) return; void run(async () => api.must(supabase.from('messages').insert({ recipient_id: activeThread.id, body: text, file_name: file?.name ?? null, file_path: file ? await api.upload(uid!, file, 'messages') : null }))).then(ok => { if (ok) form.reset() }) }}><Input label="Message" name="message" placeholder="Write a message…" required={false}/><FilePick label="Attach a file"/><Button variant="dark" type="submit" disabled={busy}>Send message <Icon name="arrow" size={16}/></Button></form></div> : <div className="p-5"><Empty title="No conversations yet" text="Accept a request or start a discussion to message someone."/></div>}
    </div>
  }
  const shortcuts: Record<string, string[]> = {
    Writer: ['My Stories', 'Create New Story', 'Published Stories', 'Draft Stories', 'Producer Interest', 'Story Access Requests', 'Collaboration Proposals'],
    Actor: ['My Portfolio', 'My Auditions', 'Casting Opportunities', 'My Applications', 'Casting Invitations', 'Saved Opportunities', 'Profile Performance'],
    Producer: ['My Projects', 'Create New Project', 'Discover Stories', 'Discover Talent', 'Create Casting Call', 'Applications Received', 'Recruitment Management', 'Project Team', 'Production Progress'],
  }
  const crewShortcuts = ['My Portfolio', 'Available Projects', 'Collaboration Requests', 'Casting and Crew Opportunities', 'My Applications', 'Project Participation']
  const shortcutPages: Record<string, string> = { 'My Portfolio': 'My Profile', 'Casting Opportunities': 'Casting', 'My Applications': 'Applications', 'My Auditions': 'Applications', 'Casting Invitations': 'Requests', 'Producer Interest': 'Requests', 'Story Access Requests': 'Requests', 'Collaboration Proposals': 'Requests', 'Discover Stories': 'Stories', 'Discover Talent': 'Discover', 'Recruitment Management': 'Applications Received', 'Available Projects': 'Projects', 'Collaboration Requests': 'Requests', 'Casting and Crew Opportunities': 'Casting', 'Project Participation': 'My Productions' }
  function shortcut(v: string) { if (['Create New Story', 'Create New Project', 'Create Casting Call'].includes(v)) open(v); else go(shortcutPages[v] ?? v, 'work') }
  function overview() {
    const filled = [profile.name, profile.city, profile.bio, profile.skills, profile.languages, profile.industry, profile.reel].filter(Boolean).length
    const completion = Math.round(filled / 7 * 100)
    const verification = verifications.find(v => v.userId === uid)?.status ?? 'Not submitted'
    return <div className="space-y-6"><div className="rounded-xl bg-[#221e18] p-5 text-white sm:p-7"><p className="text-xs font-bold tracking-[0.18em] text-[#dac18a] uppercase">Your professional workspace</p><div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-extrabold tracking-[-0.05em] sm:text-4xl">Welcome, {profile.name.split(' ')[0]}.</h1><p className="mt-2 text-sm text-[#e4ddd0]">Pick up where you left off and find your next collaboration.</p></div><label className="text-sm font-semibold">Viewing as<select className={`${field} mt-1 block min-w-32 text-ink`} value={role} onChange={e => setActiveRole(e.target.value)}>{myRoles.map(v => <option key={v}>{v}</option>)}</select></label></div></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[['Profile completion', `${completion}%`, 'My Profile'], ['Verification', verification, 'My Profile'], ['Pending requests', String(pending), 'Requests'], ['Active projects', String(owned(projects).length), 'My Productions']].map(([label, count, target]) => <button key={label} className={`${box} p-4 text-left hover:border-gold`} onClick={() => go(target, 'work')}><p className={sub}>{label}</p><p className="mt-2 font-display text-2xl font-extrabold">{count}</p>{label === 'Profile completion' && <progress className="mt-3 h-2 w-full rounded-full accent-brass" max={100} value={completion}/>}</button>)}</div>
      <div className={`${box} p-5`}><h2 className="text-xl font-extrabold">{role} workspace</h2><div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{(shortcuts[role] ?? crewShortcuts).map(v => <Button key={v} className="justify-between text-left" onClick={() => shortcut(v)}>{v}<Icon name={v.startsWith('Create') ? 'plus' : 'arrow'} size={16}/></Button>)}</div></div>
      <div className="grid gap-4 lg:grid-cols-2">{[['Recent activity', notifications.slice(0, 3).map(n => n.body), 'Notifications'], ['Recent messages', threads.slice(0, 3).map(t => `${t.name} · ${t.project}`), 'Messages'], ['Recommended opportunities', casting.slice(0, 3).map(c => c.title), 'Casting'], ['Pending requests', requests.filter(r => r.status === 'Pending').slice(0, 3).map(r => `${r.type} · ${r.sender}`), 'Requests']].map(([title, values, target]) => <div key={String(title)} className={`${box} p-5`}><h3 className={smallHeading}>{title}</h3><ul className="my-3 space-y-2">{(values as string[]).map((v, i) => <li className={sub} key={`${i}-${v}`}>{v}</li>)}{(values as string[]).length === 0 && <li className={sub}>Nothing to show yet.</li>}</ul><Button onClick={() => go(String(target), 'work')}>View all <Icon name="arrow" size={15}/></Button></div>)}</div></div>
  }
  function workspace() {
    if (page === 'Overview') return overview()
    if (page === 'Story Detail' || page === 'Project Detail') return studioDetail()
    if (page === 'Publication Success') return publicationSuccess()
    if (['My Stories', 'Published Stories', 'Draft Stories'].includes(page)) return studioManagement('story')
    if (['My Projects', 'My Productions'].includes(page)) return studioManagement('project')
    if (publicNav.includes(page)) return directory(page)
    let body: ReactNode
    if (page === 'My Profile') body = profileView()
    else if (page === 'Applications' || page === 'Applications Received') body = applicationsView(page === 'Applications Received')
    else if (page === 'Requests') body = requestsView()
    else if (page === 'Messages') body = messagesView()
    else if (page === 'Notifications') body = notifications.length ? <div className={`${box} divide-y divide-line`}>{notifications.map(n => <div key={n.id} className="p-4 text-sm">{n.body}</div>)}<div className="p-4"><Button disabled={busy} onClick={() => run(() => api.must(supabase.from('notifications').delete().eq('user_id', uid!)), 'Notifications cleared.')}>Clear notifications</Button></div></div> : <Empty title="You’re all caught up" text="New activity will appear here."/>
    else if (page === 'Profile Performance') body = <div className="grid gap-3 sm:grid-cols-3">{[['Applications', myApplications.length], ['Saved opportunities', saved.length], ['Collaboration requests', requests.filter(r => !r.incoming).length]].map(([label, value]) => <div className={`${box} p-5`} key={label}><p className={sub}>{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></div>)}</div>
    else if (page === 'Settings') body = <div className={`${box} flex flex-wrap gap-3 p-5`}><Button onClick={() => open('Edit profile')}>Edit professional profile</Button><Button onClick={() => startAuth('Reset password')}>Change password</Button>{isAdmin && <Button onClick={() => go('Overview', 'admin')}>Open administration</Button>}<Button onClick={() => supabase.auth.signOut()}>Log out</Button></div>
    else if (page === 'Saved Opportunities') {
      const items = casting.filter(v => saved.includes(v.id))
      body = items.length ? <div className="grid gap-4 sm:grid-cols-2">{items.map(item => <ListingCard key={item.id} item={item} kind="Casting" open={() => open('Casting', { item })}/>)}</div> : <Empty title="No saved opportunities" text="Save casting calls to find them again later."/>
    } else {
      const items = owned(projects)
      body = items.length ? <div className="grid gap-4 sm:grid-cols-2">{items.map(item => <div className={`${box} p-5`} key={item.id}><h3 className={smallHeading}>{item.title}</h3><p className={`mt-2 ${sub}`}>{page === 'Project Team' ? `${listingStudio(item).members.length + 1} team members including the producer` : `${listingStudio(item).stage} · ${item.status}`}</p><Button className="mt-3" onClick={() => open(page === 'Project Team' ? 'Manage Team' : 'Update Status', { item, studioKind: 'project' })}>{page === 'Project Team' ? 'Manage Team' : 'Update Status'}</Button></div>)}</div> : <Empty title="No projects here yet" text="Create a project in My Projects to manage its team and progress."/>
    }
    return <><SectionHeading eyebrow="PROFESSIONAL WORKSPACE" title={page} subtitle="Manage your work and collaborations on FilmConnect." />{body}</>
  }

  function adminView() {
    const metrics = [['Total users', people.length], ['Verified professionals', people.filter(p => p.verified).length], ['Pending verifications', verifications.filter(x => x.status === 'Pending').length], ['Total stories', stories.length], ['Active projects', projects.filter(v => !v.studio || v.status === 'Active').length], ['Casting opportunities', casting.length], ['Pending reports', reports.length]] as const
    if (page === 'Reports and Moderation' && reports.length) return <><SectionHeading eyebrow="FILMCONNECT ADMINISTRATION" title={page} subtitle="Review story and project reports."/><div className="grid gap-3">{reports.map(r => <div className={`${box} p-4`} key={r.id}><h3 className={smallHeading}>{r.title}</h3><p className={`mt-1 ${sub}`}>{r.kind === 'story' ? 'Story' : 'Project'} · {r.reason}</p><Button className="mt-3" disabled={busy} onClick={() => run(() => api.must(supabase.from('reports').update({ resolved: true }).eq('id', r.id)), 'Report resolved.')}>Mark resolved</Button></div>)}</div></>
    if (page === 'Story Detail' || page === 'Project Detail') return studioDetail()
    if (page === 'Overview' || page === 'Analytics') return <><SectionHeading eyebrow="FILMCONNECT ADMINISTRATION" title={page === 'Overview' ? 'Admin Overview' : 'Registration Analytics'} subtitle="Monitor platform activity and review professional verifications."/><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(([label, value]) => <div className={`${box} p-4`} key={label}><p className={sub}>{label}</p><p className="mt-1 font-display text-3xl font-extrabold">{value}</p></div>)}</div><div className={`${box} mt-5 p-5`}><h3 className={smallHeading}>Registration overview</h3><p className={`mt-1 ${sub}`}>Submissions by verification status</p><div className="mt-4 grid gap-3">{['Verified', 'Pending', 'Rejected'].map(v => { const count = verifications.filter(x => x.status === v).length; return <label className="grid grid-cols-[90px_1fr_24px] items-center gap-2 text-sm font-semibold" key={v}>{v}<progress max={Math.max(1, verifications.length)} value={count} className="h-2 w-full accent-brass"/>{count}</label> })}</div><Button className="mt-5" onClick={() => go('Professional Verification', 'admin')}>Review Verification <Icon name="arrow" size={16}/></Button></div></>
    const users = ['User Management', 'Professional Verification'].includes(page)
    const managed = page === 'Story Management' ? stories : page === 'Project Management' ? projects : page === 'Casting Management' ? casting : []
    const rows = users ? people.filter(p => page === 'User Management' || verifications.some(v => v.userId === p.id)).map(p => ({ id: p.id, name: p.name, category: p.role || '—', status: verifications.find(v => v.userId === p.id)?.status ?? 'Not submitted' })) : managed.map(l => ({ id: l.id, name: l.title, category: l.category, status: l.status ?? 'Open' }))
    const results = rows.filter(r => searchMatch(r.name, r.category) && (!filters.Status || r.status === filters.Status)).sort((a, b) => adminSort ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name))
    const size = 10
    const totalPages = Math.max(1, Math.ceil(results.length / size))
    const current = Math.min(adminPage, totalPages)
    return <><SectionHeading eyebrow="FILMCONNECT ADMINISTRATION" title={page} subtitle={users ? 'Find applicants and review submitted professional credits.' : 'Manage platform records.'}/>{users || managed.length ? <><div className={`${box} mb-4 grid gap-3 p-4 sm:grid-cols-2`}><label className="text-sm font-medium">Search records<input className={`${field} mt-1.5`} value={query} onChange={e => { setQuery(e.target.value); setAdminPage(1) }}/></label><Select label="Status" options={[...new Set(rows.map(v => v.status))]} value={filters.Status ?? ''} change={v => filter('Status', v)}/></div>{results.length ? <div className={box}><div className="overflow-x-auto"><table className="w-full min-w-[450px] text-left text-sm"><thead className="bg-[#f5f3ee]"><tr><th aria-sort={adminSort ? 'descending' : 'ascending'} className="px-3"><button onClick={() => setAdminSort(!adminSort)} className="min-h-11 font-semibold">Name {adminSort ? '↓' : '↑'}</button></th><th className="p-3">Category</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead><tbody>{results.slice((current - 1) * size, current * size).map(r => <tr key={r.id} className="border-t border-line"><td className="p-3 font-semibold">{r.name}</td><td className="p-3">{r.category}</td><td className="p-3"><Badge>{r.status}</Badge></td><td className="p-3"><Button disabled={users && r.status === 'Not submitted'} onClick={() => users ? open('Verification', { subject: r.id }) : open(page === 'Story Management' ? 'Stories' : page === 'Project Management' ? 'Projects' : 'Casting', { item: managed.find(item => item.id === r.id) })}>{users ? 'Review' : 'Inspect'}</Button></td></tr>)}</tbody></table></div><div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3"><p className={sub}>Page {current} of {totalPages} · {results.length} records</p><div className="flex gap-2"><Button disabled={current === 1} onClick={() => setAdminPage(current - 1)}>Previous</Button><Button disabled={current === totalPages} onClick={() => setAdminPage(current + 1)}>Next</Button></div></div></div> : <Empty/>}</> : <Empty title={`No ${page.toLowerCase()} records`} text="This section is not built yet."/>}</>
  }

  function modalBody() {
    if (!modal) return null
    const { kind, item, person, request, application, subject, studioKind, source } = modal
    const recordKind: StudioKind = studioKind ?? (kind === 'Create New Story' ? 'story' : 'project')
    if (['Create New Story', 'Create New Project', 'Edit Studio', 'Publish', 'Update Project'].includes(kind)) {
      const details = item ? listingStudio(item) : source ? { ...studioDefaults(), title: source.title, tagline: source.details.tagline, synopsis: source.details.synopsis, description: source.details.description, theme: source.details.theme, audience: source.details.audience, duration: source.details.duration, industry: source.details.industry, language: source.details.language, format: source.details.format, genres: source.details.genres, cover: source.details.cover, source: { id: source.id, title: source.title, writer: source.writer } } : { ...studioDefaults(), industry: industries.includes(profile.industry) ? profile.industry : '' }
      const editing = !!item && kind !== 'Publish'
      return <StudioWizard key={`${kind}-${item?.id ?? source?.id ?? ''}`} kind={recordKind} initial={details} coverFallback={item?.photo ?? source?.coverFallback} author={profile.name} editing={editing} save={(studio, mode) => storeDraft(recordKind, studio, mode, item, source?.coverFallback, modal.newId)} cancel={() => setModal(null)}/>
    }
    if (item && ['Upload Files', 'Upload Documents', 'Manage Team', 'Preview Story', 'Update Status', 'Archive', 'Unpublish', 'Delete Story', 'Report', 'Creator Profile'].includes(kind)) {
      const data = listingStudio(item)
      const save = (next: StudioData) => { if (!busy) void saveRecord(recordKind, item, { studio: next }, kind === 'Manage Team' ? 'Project team saved.' : 'Files saved.').then(ok => { if (ok) setModal(null) }) }
      if (kind === 'Upload Files' || kind === 'Upload Documents') return <ManageStudioFiles key={item.id} kind={recordKind} initial={data} save={save}/>
      if (kind === 'Manage Team') return <ManageStudioTeam key={item.id} initial={data} save={save}/>
      if (kind === 'Preview Story') return <div className="space-y-3"><StudioPreview kind="story" data={data} author={item.by} fallback={item.photo}/><Button onClick={() => open('Edit Studio', { item, studioKind: 'story' })}>Edit story</Button>{item.status !== 'Published' && <Button variant="dark" onClick={() => open('Publish', { item, studioKind: 'story' })}>Continue to publish</Button>}</div>
      if (kind === 'Creator Profile') return <div className={`${box} p-4`}><h3 className={smallHeading}>{item.by}</h3><p className={`mt-1 ${sub}`}>{recordKind === 'story' ? 'Writer' : 'Producer'} · {data.industry}</p><p className={`mt-3 ${sub}`}>{people.find(p => p.id === item.ownerId)?.bio}</p></div>
      if (kind === 'Report') return <form className="space-y-4" onSubmit={e => { const form = getForm(e); void run(() => api.must(supabase.from('reports').insert({ listing_id: item.id, reason: str(form, 'reason') })), 'Report submitted for moderation.').then(ok => { if (ok) setModal(null) }) }}><p className={sub}>Report “{item.title}” to the moderation team.</p><Textarea name="reason" label="Reason for reporting"/><Button variant="dark" type="submit">Submit report</Button></form>
      if (kind === 'Update Status') return <form className="space-y-4" onSubmit={e => { const form = getForm(e); const status = str(form, 'status'); const stage = status === 'Completed' ? 'Completed' : str(form, 'stage'); if (status === 'Active' && (!data.title.trim() || !data.industry || !data.language || !data.genres.length || !data.synopsis.trim())) { open('Edit Studio', { item, studioKind: 'project' }); notify('Complete the required project details before making it active.'); return }; void saveRecord('project', item, { status, studio: { ...data, stage }, published: status === 'Active' ? item.published ?? Date.now() : item.published }, 'Production status updated.').then(ok => { if (ok) setModal(null) }) }}><Choice label="Project status" name="status" values={projectStates} initial={item.status}/><Choice label="Production stage" name="stage" values={stages} initial={data.stage}/><Button type="submit" variant="dark">Save status</Button></form>
      return <div className="space-y-4"><p className={sub}>{kind === 'Delete Story' ? `Delete “${item.title}” and its attachments permanently? This cannot be undone.` : `${kind} “${item.title}”? It won’t appear in discovery. You can still edit it in your workspace.`}</p><div className="flex flex-wrap gap-2"><Button onClick={() => setModal(null)}>Cancel</Button><Button variant="dark" onClick={() => {
        void (kind === 'Delete Story' ? run(() => api.deleteListing(item.id), 'Story deleted.') : saveRecord(recordKind, item, { status: kind === 'Archive' ? 'Archived' : 'Draft' }, kind === 'Archive' ? 'Record archived.' : 'Story moved to Drafts.')).then(ok => { if (ok) setModal(null) })
      }}>{kind === 'Delete Story' ? 'Delete story' : kind}</Button></div></div>
    }
    if (kind === 'profile') return profileView(person)
    if (item && (kind === 'Stories' || kind === 'Projects')) return <StudioPreview kind={kind === 'Stories' ? 'story' : 'project'} data={listingStudio(item)} author={item.by} fallback={item.photo} owner={area === 'admin' || area === 'work' && isOwner(item)}/>
    if (item && kind === 'Casting') {
      const toggled = saved.includes(item.id)
      return <div className="space-y-4">
        {item.photo && <Img file={item.photo} label={`${item.title} concept still`} className="aspect-[2.5] w-full rounded-lg"/>}
        <div className="flex flex-wrap gap-2"><Badge>{item.category}</Badge><Badge>{item.language}</Badge>{item.status && <Badge>{item.status}</Badge>}{item.city && <Badge>{item.city}</Badge>}</div>
        <p className="text-sm font-semibold">Project: {item.by}</p><p className={sub}>{item.text}</p>
        <div className={`${box} space-y-1 p-3 ${sub}`}><p>Experience: {item.experience}</p><p>Deadline: {dateIn(item.days ?? 0)}</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="dark" onClick={() => open('Submit Audition', { item })}>Apply Now</Button><Button disabled={busy} onClick={() => { if (!session) { startAuth('Login'); return }; void run(() => api.must(toggled ? supabase.from('saved').delete().eq('user_id', uid!).eq('listing_id', item.id) : supabase.from('saved').insert({ listing_id: item.id })), toggled ? 'Opportunity removed from saved.' : 'Opportunity saved.') }}><Icon name="bookmark" size={16}/>{toggled ? 'Remove from saved' : 'Save opportunity'}</Button>
        </div>
      </div>
    }
    if (request) {
      const actionable = request.status === 'Pending' || request.status === 'In Discussion'
      const sender = people.find(v => v.id === request.otherId)
      return <div className="space-y-4"><Badge>{request.status}</Badge><p className="text-sm"><b>{request.incoming ? 'From' : 'To'}:</b> {request.sender}</p>{sender && <Button onClick={() => open('profile', { person: sender })}>View professional profile</Button>}<p className="text-sm"><b>{request.storyId ? 'Related story' : 'Related project'}:</b> {request.title}</p><p className={`${box} p-4 ${sub}`}>{request.note}</p><div className="flex flex-wrap gap-2">{actionable && request.incoming && <><Button variant="dark" disabled={busy} onClick={() => updateRequest(request.id, 'Accepted').then(ok => { if (ok) conversation(request.otherId) })}>Accept and message</Button>{request.status === 'Pending' && <Button disabled={busy} onClick={() => updateRequest(request.id, 'In Discussion').then(ok => { if (ok) conversation(request.otherId) })}>Start Discussion</Button>}<Button disabled={busy} onClick={() => updateRequest(request.id, 'Rejected')}>Reject</Button></>}{actionable && !request.incoming && <Button disabled={busy} onClick={() => updateRequest(request.id, 'Cancelled')}>Cancel request</Button>}{request.status === 'Accepted' && <><Button onClick={() => conversation(request.otherId)}>Open conversation</Button>{!request.incoming && request.approvedStory && <Button variant="dark" onClick={() => open('Create New Project', { studioKind: 'project', source: request.approvedStory })}>Create linked production project</Button>}</>}</div></div>
    }
    if (application) return <div className="space-y-4"><Badge>{application.status}</Badge><p className="text-sm font-semibold">{application.name}</p><p className={sub}>{application.note}</p><p className={sub}>Audition attachment: {application.path ? <button type="button" className="font-semibold underline" onClick={() => api.openFile(application.path!).catch(e => notify(e.message))}>{application.file}</button> : 'None'}</p>{application.incoming && <form className="space-y-4" onSubmit={e => { const data = getForm(e); const status = str(data, 'status'); void run(() => api.must(supabase.from('applications').update({ status }).eq('id', application.id)), `Application marked ${status.toLowerCase()}.`).then(ok => { if (ok) setModal(null) }) }}><Choice name="status" label="Application status" initial={application.status} values={['Submitted', 'Shortlisted', 'Audition', 'Selected', 'Rejected']}/><Button type="submit" variant="dark">Update status</Button></form>}</div>
    if (kind === 'Verification') {
      const entry = verifications.find(v => v.userId === subject)
      const applicant = people.find(p => p.id === subject)
      if (!entry || !applicant) return null
      return <form className="space-y-4" onSubmit={e => { const values = getForm(e); const status = str(values, 'decision'); const reason = str(values, 'reason'); if (status === 'Rejected' && !reason) { notify('Add a rejection reason.'); return }; void run(() => api.must(supabase.rpc('admin_set_verification', { p_user: subject, p_status: status, p_reason: reason })), 'Decision saved.').then(ok => { if (ok) setModal(null) }) }}><div className="space-y-2"><Badge>{entry.status}</Badge><p className="text-sm"><b>Applicant:</b> {applicant.name} · {applicant.role}</p><p className="text-sm"><b>Submitted document:</b> {entry.path ? <button type="button" className="underline" onClick={() => api.openFile(entry.path!).catch(err => notify(err.message))}>{entry.doc}</button> : entry.doc}</p><p className={sub}><b>Review history:</b> {entry.history}</p></div><label className="block text-sm font-semibold">Decision<select name="decision" className={`${field} mt-1.5`}><option value="Verified">Approve verification</option><option value="Rejected">Reject verification</option></select></label><Input name="reason" label="Rejection reason" required={false} placeholder="Required if rejecting"/><Button type="submit" variant="dark" disabled={busy}>Save decision</Button></form>
    }
    if (kind === 'Edit profile') return <form className="space-y-4" onSubmit={e => { const values = getForm(e); const changes = { name: str(values, 'name'), city: str(values, 'city'), bio: str(values, 'bio'), languages: str(values, 'languages'), industry: str(values, 'industry'), years: Number(str(values, 'years')) || 0, skills: str(values, 'skills'), reel: str(values, 'reel') }; void run(() => api.must(supabase.from('profiles').update(changes).eq('id', uid!)), 'Professional profile updated.').then(ok => { if (ok) setModal(null) }) }}><div className="grid gap-3 sm:grid-cols-2"><Input label="Name" name="name" initial={profile.name}/><Input label="Location" name="city" initial={profile.city}/><Input label="Industry" name="industry" initial={profile.industry}/><Input label="Languages" name="languages" initial={profile.languages}/><Input label="Years of experience" name="years" type="number" initial={profile.years}/><Input label="Skills" name="skills" initial={profile.skills}/></div><Textarea label="Biography" name="bio" initial={profile.bio}/><Input label="Introduction video link" name="reel" type="url" initial={profile.reel} required={false}/><Button variant="dark" type="submit">Save profile</Button></form>
    if (kind === 'Create Casting Call') return <form className="space-y-4" onSubmit={e => { const values = getForm(e); if (busy) return; void run(() => api.must(supabase.from('listings').insert({ kind: 'casting', status: 'Open', title: str(values, 'title'), category: str(values, 'category'), project_title: str(values, 'project'), language: str(values, 'language'), city: str(values, 'city'), experience: str(values, 'experience'), synopsis: str(values, 'description'), deadline: str(values, 'deadline'), published_at: new Date().toISOString() })), 'Casting call created.').then(ok => { if (ok) go('Casting', 'work') }) }}><Input label="Role title" name="title"/><Choice label="Role type" name="category" values={['Lead role', 'Supporting role', 'Crew role']}/><Input label="Production title" name="project"/><div className="grid grid-cols-2 gap-3"><Input label="Language" name="language"/><Input label="Location" name="city"/><Input label="Experience" name="experience"/><Input label="Deadline" name="deadline" type="date"/></div><Textarea label="Character or role description" name="description"/><Button variant="dark" type="submit">Publish casting call</Button></form>
    if (kind === 'Submit Audition' && item) return <form className="space-y-4" onSubmit={e => { const values = getForm(e); const file = attachment(values); if (busy) return; if (myApplications.some(a => a.castingId === item.id)) { notify('You already applied to this role.'); return }; void run(async () => api.must(supabase.from('applications').insert({ casting_id: item.id, name: str(values, 'name'), note: str(values, 'note'), file_name: file?.name ?? null, file_path: file ? await api.upload(uid!, file, 'auditions') : null })), 'Audition submitted.').then(ok => { if (ok) go('Applications', 'work') }) }}><p className={sub}>{item.title} · {item.by}</p><Input name="name" label="Professional name" initial={profile.name}/><Textarea name="note" label="Audition note"/><FilePick label="Attach audition or showreel (up to 25 MB)"/><Button variant="dark" type="submit">Submit application</Button></form>
    if (['Connect', 'Collaboration', 'Express Interest', 'Request Screenplay Access'].includes(kind)) {
      const recipientId = person?.id ?? item?.ownerId ?? ''
      const recipient = person?.name ?? nameOf(recipientId)
      if (recipientId === uid) return <p className={sub}>This is your own record.</p>
      return <form key={kind} className="space-y-4" onSubmit={e => { const data = getForm(e); void sendRequest(recipientId, item?.title || str(data, 'project') || 'FilmConnect', str(data, 'type') || (kind === 'Express Interest' ? 'Story acquisition proposal' : kind === 'Request Screenplay Access' ? 'Screenplay access request' : 'Connection request'), str(data, 'note'), item) }}><p className={sub}>To {recipient}{item && ` · ${item.title}`}</p>{!item && <Input label="Related project" name="project" placeholder="Project or introduction" required={false}/>}{kind === 'Collaboration' && <Choice label="Request type" name="type" values={['Project collaboration', 'Director collaboration', 'Technician recruitment', 'Production proposal', 'Casting invitation', 'Acting application']}/>}<Textarea label={kind === 'Express Interest' ? 'Collaboration proposal' : 'Message'} name="note" placeholder="Introduce yourself and share what you have in mind."/><Button variant="dark" type="submit">{kind === 'Express Interest' ? 'Send proposal' : 'Send request'} <Icon name="arrow" size={16}/></Button></form>
    }
    return null
  }

  const modalHeading = modal?.item && ['Stories', 'Casting', 'Projects'].includes(modal.kind) ? modal.item.title : modal?.kind === 'profile' ? 'Professional Profile' : modal?.request?.type ?? modal?.application?.title ?? (modal?.kind === 'Verification' ? 'Review Verification' : modal?.kind)
  const links = area === 'work' ? workNav : adminNav
  if (!configured) return <div className="p-8"><h1 className="text-xl font-bold">Supabase is not configured</h1><p className={sub}>Copy .env.example to .env.local, add your project URL and publishable key, then restart the dev server.</p></div>
  if (session === undefined || loading) return <LoadingScreen/>
  if (loadError) return <div className="space-y-3 p-8"><p role="alert">Could not load data: {loadError}</p><Button onClick={() => { setLoading(true); void refresh() }}>Try again</Button></div>
  return <>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">Skip to content</a>
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur-md">
      <div className={`${wrap} flex h-[64px] items-center justify-between gap-3 sm:h-[70px]`}>
        <Logo onClick={() => go('Home', 'public')}/>
        {area === 'public' ? <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex xl:gap-3">{publicNav.map(v => <button key={v} aria-current={page === v ? 'page' : undefined} onClick={() => go(v, 'public')} className={`min-h-11 rounded-lg px-3 text-sm font-medium hover:bg-[#f6f3ed] ${page === v ? 'text-brass' : 'text-[#373530]'}`}>{v}</button>)}</nav> : <p className="hidden text-sm font-semibold text-muted sm:block">{area === 'admin' ? 'Administration' : 'Professional workspace'}</p>}
        <div className="flex items-center gap-2">
          {area === 'public' && !session ? <div className="hidden items-center gap-2 sm:flex"><Button variant="plain" onClick={() => startAuth('Login')}>Log in</Button><Button variant="dark" onClick={() => startAuth('Register')}>Create Account <Icon name="up" size={15}/></Button></div> : <div className="hidden gap-2 sm:flex"><Button onClick={() => area === 'public' ? go('Overview', 'work') : go('Home', 'public')}>{area === 'public' ? 'Workspace' : 'Public site'} <Icon name="up" size={15}/></Button><Button variant="plain" onClick={() => supabase.auth.signOut()}>Log out</Button></div>}
          <button type="button" className="grid size-11 place-items-center rounded-lg border border-line bg-white lg:hidden" onClick={() => setMenu(!menu)} aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="mobile-navigation"><Icon name={menu ? 'close' : 'menu'}/></button>
        </div>
      </div>
      {menu && <nav id="mobile-navigation" aria-label="Mobile navigation" className={`${wrap} max-h-[75dvh] space-y-3 overflow-y-auto border-t border-line bg-white py-4 lg:hidden`}>
        <p className="px-1 text-[11px] font-bold tracking-[0.16em] text-brass uppercase">{area === 'public' ? 'Explore' : area === 'admin' ? 'Administration' : 'Workspace'}</p>
        <div className="grid grid-cols-2 gap-1.5">{(area === 'public' ? publicNav : links).map((v, i) => <button key={v} type="button" aria-current={page === v ? 'page' : undefined} onClick={() => go(v)} className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium ${page === v ? 'border-gold bg-[#f6edd9] font-semibold text-[#5d481e]' : 'border-line bg-paper text-ink hover:bg-[#f4efe4]'}`}><Icon name={({ Discover: 'users', Stories: 'book', Casting: 'cast', Projects: 'case', Messages: 'chat', Requests: 'clock', 'Professional Verification': 'shield', About: 'mark' } as Record<string, string>)[v] ?? (i === 0 ? 'grid' : 'mark')} size={16}/><span className="truncate">{v}</span></button>)}</div>
        <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">{!session ? <><Button onClick={() => startAuth('Login')}>Log in</Button><Button variant="dark" onClick={() => startAuth('Register')}>Create Account</Button></> : <><Button variant="dark" onClick={() => area === 'public' ? go('Overview', 'work') : go('Home', 'public')}>{area === 'public' ? 'Workspace' : 'Public site'}</Button><Button onClick={() => supabase.auth.signOut()}>Log out</Button></>}</div>
      </nav>}
    </header>
    <main id="main" className="pb-20 lg:pb-0">
      {area === 'public' ? page === 'Home' ? landing() : page === 'Auth' ? authView() : page === 'About' ? <div className={`${wrap} py-12`}><SectionHeading eyebrow="ABOUT FILMCONNECT" title="Built for Indian cinema." subtitle="An independent space for the professionals who write, make and bring films to audiences."/><div className="grid gap-5 md:grid-cols-2"><Img file="on-set" label="Cinema crew on set" className="aspect-video w-full rounded-xl"/><div className={`${box} p-6`}><h2 className="text-xl font-extrabold">Good films start with the right people.</h2><p className={`mt-3 ${sub}`}>FilmConnect brings talent, original stories and real production opportunities together across the languages and disciplines of Indian cinema.</p><Button className="mt-5" variant="dark" onClick={() => startAuth('Register')}>Join FilmConnect</Button></div></div></div> : <div className={`${wrap} py-10 sm:py-13`}>{page === 'Story Detail' || page === 'Project Detail' ? studioDetail() : directory(page)}</div> :
        <div className={`${wrap} grid min-h-[68vh] gap-6 py-6 sm:py-8 lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-8`}><aside className={`${box} hidden self-start p-2 lg:block`}><p className="px-3 py-3 text-xs font-bold tracking-[0.15em] text-brass uppercase">{area === 'work' ? 'Workspace' : 'Administration'}</p><nav aria-label={area === 'work' ? 'Workspace navigation' : 'Admin navigation'} className="grid gap-0.5">{links.map((v, i) => <button key={v} aria-current={v === page ? 'page' : undefined} className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-medium ${page === v ? 'bg-[#f1e7d2] font-semibold text-[#5d481e]' : 'text-[#4c4942] hover:bg-paper'}`} onClick={() => go(v)}><Icon name={({ Discover: 'users', Stories: 'book', Casting: 'cast', Projects: 'case', Messages: 'chat', Requests: 'clock', 'Professional Verification': 'shield' } as Record<string, string>)[v] ?? (i === 0 ? 'grid' : 'mark')} size={16}/>{v}</button>)}</nav></aside><div className="min-w-0">{area === 'admin' ? isAdmin ? adminView() : <Empty title="Admins only" text="Your account does not have administrator access."/> : workspace()}</div></div>}
    </main>
    <footer className="border-t border-line bg-white pb-20 lg:pb-0"><div className={`${wrap} flex flex-wrap items-center justify-between gap-x-5 gap-y-3 py-5`}><Logo onClick={() => go('Home', 'public')}/><p className={sub}>© {new Date().getFullYear()} FilmConnect. Built for Indian cinema.</p><nav aria-label="Footer" className="flex flex-wrap gap-1"><Button variant="plain" onClick={() => go('About', 'public')}>About</Button><Button variant="plain" onClick={() => go('Overview', 'work')}>Workspace</Button>{isAdmin && <Button variant="plain" onClick={() => go('Overview', 'admin')}>Admin</Button>}</nav></div></footer>
    <nav aria-label="Quick mobile navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5">
        {(area === 'public'
          ? [['Home', 'grid', 'Home', 0], ['Discover', 'users', 'Discover', 0], ['Stories', 'book', 'Stories', 0], ['Casting', 'cast', 'Casting', 0], ['Projects', 'case', 'Projects', 0]] as const
          : [['Overview', 'grid', 'Home', 0], ['Discover', 'users', 'Discover', 0], ['Messages', 'chat', 'Messages', unreadMessages], ['Requests', 'clock', 'Requests', pending], [area === 'admin' ? 'User Management' : 'My Profile', area === 'admin' ? 'shield' : 'mark', area === 'admin' ? 'Users' : 'Profile', 0]] as const
        ).map(([target, icon, label, badge]) => {
          const active = page === target
          return <button key={target} type="button" aria-current={active ? 'page' : undefined} onClick={() => go(target)} className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-semibold motion-safe:transition-colors ${active ? 'text-brass' : 'text-muted hover:text-ink'}`}>
            {active && <span aria-hidden="true" className="absolute top-0 h-0.5 w-8 rounded-full bg-gold"/>}
            <span className="relative">
              <Icon name={icon} size={19}/>
              {badge > 0 && <span aria-label={`${badge} unread`} className="absolute -top-1 -right-2 grid min-w-4 place-items-center rounded-full bg-brass px-1 text-[10px] leading-4 font-bold text-white">{badge > 9 ? '9+' : badge}</span>}
            </span>
            <span className="truncate">{label}</span>
          </button>
        })}
      </div>
    </nav>
    <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={() => setModal(null)} onClose={() => setModal(null)} className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-line bg-white p-0 text-ink ${['Create New Story', 'Create New Project', 'Edit Studio', 'Publish', 'Preview Story'].includes(modal?.kind ?? '') ? 'max-w-[900px]' : 'max-w-[620px]'}`}>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-5 py-3"><h2 id="dialog-title" ref={modalTitle} tabIndex={-1} className="text-xl font-extrabold tracking-[-0.035em]">{modalHeading}</h2><button aria-label="Close dialog" onClick={() => setModal(null)} className="grid size-11 shrink-0 place-items-center rounded-lg border border-line hover:bg-paper"><Icon name="close"/></button></div><div className="p-5">{modalBody()}</div>
    </dialog>
    <div role="status" className="pointer-events-none fixed right-4 bottom-20 z-50 max-w-[calc(100%-2rem)] lg:bottom-4">{toast && <div className="flex items-center gap-2 rounded-lg border border-[#625137] bg-[#221e18] p-3 text-sm font-medium text-white"><Icon name="check" size={17}/>{toast}</div>}</div>
  </>
}
