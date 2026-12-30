import { supabase } from './lib/supabase'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'

export const genres = ['Drama', 'Thriller', 'Comedy', 'Romance', 'Action', 'Horror', 'Documentary', 'Other']
export const industries = ['Hindi cinema', 'Tamil cinema', 'Telugu cinema', 'Malayalam cinema', 'Kannada cinema', 'Bengali cinema', 'Marathi cinema', 'Punjabi cinema', 'Other']
export const stages = ['Development', 'Pre-production', 'Production', 'Post-production', 'Completed']
export const storyStates = ['Draft', 'Published', 'Under Review', 'Archived']
export const projectStates = ['Draft', 'Active', 'On Hold', 'Completed', 'Archived']
const formatTypes = ['Feature Film', 'Short Film', 'Web Series', 'Documentary']
const teamRoles = ['Actors', 'Director', 'Writer', 'Cinematographer', 'Editor', 'Music Director', 'Technicians', 'Other']
const permissionOptions = ['Owner only', 'Registered professionals', 'Public']
const storyDocuments = ['Screenplay', 'Story document', 'Supporting reference']
const projectDocuments = ['Project proposal', 'Screenplay or script', 'Reference image', 'Budget document', 'Production document']
export type StudioKind = 'story' | 'project'
export type StudioFile = { id: string; file?: File; path?: string; name: string; size: number; category: string; permission: string }
export type TeamNeed = { role: string; count: number; experience: string; skills: string }
export type StudioData = {
  title: string; tagline: string; industry: string; language: string; format: string; genres: string[];
  synopsis: string; description: string; characters: string; theme: string; audience: string; duration: string;
  rights: boolean; copyright: string; visibility: string; downloads: boolean; accessRequests: boolean;
  budget: string; location: string; start: string; end: string; stage: string; team: TeamNeed[];
  members: { name: string; role: string }[]; deadline: string; collaboration: boolean;
  cover?: StudioFile; files: StudioFile[]; source?: { id: string; title: string; writer: string };
}
export function studioDefaults(): StudioData {
  return { title: '', tagline: '', industry: '', language: '', format: 'Feature Film', genres: [], synopsis: '', description: '', characters: '', theme: '', audience: '', duration: '', rights: false, copyright: 'Not registered', visibility: 'Public', downloads: false, accessRequests: true, budget: '', location: '', start: '', end: '', stage: 'Development', team: [], members: [], deadline: '', collaboration: true, files: [] }
}
const card = 'rounded-xl border border-line bg-white'
const control = 'mt-1.5 min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm font-normal text-ink'
const quiet = 'text-sm leading-relaxed text-muted'
const grid = 'grid min-w-0 gap-4 sm:grid-cols-2'
export function StudioButton({ children, action, primary = false, submit = false, disabled = false }: { children: ReactNode; action?: () => void; primary?: boolean; submit?: boolean; disabled?: boolean }) {
  return <button type={submit ? 'submit' : 'button'} onClick={action} disabled={disabled} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${primary ? 'border-ink bg-ink text-white hover:bg-[#353028]' : 'border-line bg-white hover:border-gold hover:bg-[#faf8f2]'}`}>{children}</button>
}
function Glyph({ type }: { type: 'upload' | 'file' | 'check' }) {
  return <svg className="shrink-0" aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={type === 'upload' ? 'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5' : type === 'file' ? 'M5 3h9l5 5v13H5zM14 3v5h5M8 12h8m-8 4h8' : 'm4 12 5 5L20 6'}/></svg>
}
function useFileUrl(entry?: StudioFile) {
  const [link, setLink] = useState<{ key: File | string; url: string }>()
  const key = entry?.file ?? entry?.path
  useEffect(() => {
    if (!key) return
    if (typeof key !== 'string') { const url = URL.createObjectURL(key); setLink({ key, url }); return () => URL.revokeObjectURL(url) }
    let current = true
    supabase.storage.from('media').createSignedUrl(key, 3600).then(({ data }) => { if (current && data) setLink({ key, url: data.signedUrl }) })
    return () => { current = false }
  }, [key])
  return link && link.key === key ? link.url : undefined
}
export function StudioCover({ cover, fallback, label, className = '' }: { cover?: StudioFile; fallback?: string; label: string; className?: string }) {
  const url = useFileUrl(cover) ?? (fallback ? `/filmconnect/${fallback}.webp` : '')
  const [failed, setFailed] = useState('')
  return url && failed !== url ? <img className={`w-full object-cover ${className}`} src={url} alt={label} onError={() => setFailed(url)}/> : <div role="img" aria-label={`${label} placeholder`} className={`grid w-full place-items-center bg-[#302820] text-[#edd8aa] ${className}`}><Glyph type="file"/></div>
}
const sizeText = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
function FileTile({ entry, replace, remove, permission, canDownload = false, previewOnly = false }: { entry: StudioFile; replace?: (file: File) => void; remove?: () => void; permission?: (value: string) => void; canDownload?: boolean; previewOnly?: boolean }) {
  const url = useFileUrl(entry)
  const [preview, setPreview] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const image = /\.(jpg|jpeg|png|webp)$/i.test(entry.name)
  const pdf = /\.pdf$/i.test(entry.name)
  return <div className={`${card} min-w-0 p-3`}>
    <div className="flex items-start gap-3"><div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f5eee0] text-brass">{image && url ? <img src={url} alt="" className="size-full object-cover"/> : <Glyph type="file"/>}</div><div className="min-w-0"><p className="text-sm font-semibold wrap-break-word">{entry.name}</p><p className={quiet}>{entry.category} · {sizeText(entry.size)}{permission || previewOnly ? ` · ${entry.permission}` : ''}</p></div></div>
    <div className="mt-2 flex flex-wrap gap-2"><StudioButton action={() => setPreview(!preview)}>{preview ? 'Close preview' : 'Preview'}</StudioButton>{canDownload && url && <a className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold" href={entry.path ? `${url}&download=${encodeURIComponent(entry.name)}` : url} download={entry.name}>Download</a>}{replace && <><StudioButton action={() => input.current?.click()}>Replace</StudioButton><input ref={input} type="file" className="hidden" onChange={e => { const file = e.target.files?.[0]; if (file) replace(file); e.target.value = '' }}/></>}{remove && <StudioButton action={remove}>Remove</StudioButton>}</div>
    {permission && <label className="mt-2 block text-sm font-semibold">Document permission<select value={entry.permission} onChange={e => permission(e.target.value)} className={control}>{permissionOptions.map(p => <option key={p}>{p}</option>)}</select></label>}
    {preview && <div className="mt-3 rounded-lg border border-line p-2">{image && url ? <img src={url} className="mx-auto max-h-64 max-w-full rounded-md object-contain" alt={`Preview of ${entry.name}`}/> : pdf && url ? <iframe sandbox="" className="h-64 w-full rounded-md" src={`${url}#toolbar=0`} title={`Preview of ${entry.name}`}/> : <p className={`${quiet} p-2`}>This format has no inline preview. {canDownload ? 'Download the file to open it in your document editor.' : 'The file details above are available for review.'}</p>}</div>}
  </div>
}
type Loading = { id: string; name: string; percent: number }
export function UploadPanel({ kind, data, change, cover = false, busyChange }: { kind: StudioKind; data: StudioData; change: (data: StudioData) => void; cover?: boolean; busyChange?: (busy: boolean) => void }) {
  const categories = kind === 'story' ? storyDocuments : projectDocuments
  const [category, setCategory] = useState(categories[0])
  const [drag, setDrag] = useState(false)
  const [loading, setLoading] = useState<Loading[]>([])
  const [feedback, setFeedback] = useState({ errors: [] as string[], success: '' })
  const picker = useRef<HTMLInputElement>(null)
  const mounted = useRef(true)
  const latest = useRef(data)
  useEffect(() => { latest.current = data }, [data])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const imageFormats = '.jpg,.jpeg,.png,.webp'
  const accept = cover ? imageFormats : category === 'Reference image' ? imageFormats : ['Screenplay', 'Story document', 'Screenplay or script', 'Production document'].includes(category) ? '.pdf,.doc,.docx' : `.pdf,.doc,.docx,${imageFormats}`
  function select(files: File[], existing?: StudioFile) {
    if (loading.length || !files.length) return
    const errors: string[] = []
    if (cover && files.length > 1) errors.push('Choose one image for the cover.')
    const group = cover || existing ? files.slice(0, 1) : files
    const useCategory = existing?.category ?? category
    const formats = cover || useCategory === 'Reference image' ? /\.(jpe?g|png|webp)$/i : ['Screenplay', 'Story document', 'Screenplay or script', 'Production document'].includes(useCategory) ? /\.(pdf|docx?)$/i : /\.(pdf|docx?|jpe?g|png|webp)$/i
    const valid = group.filter(file => {
      const reason = !formats.test(file.name) ? 'unsupported file format' : !file.size ? 'file is empty' : file.size > (cover ? 10 : 25) * 1024 * 1024 ? 'exceeds the size limit' : ''
      if (reason) errors.push(`${file.name}: ${reason}.`)
      return !reason
    }).map(file => ({ id: crypto.randomUUID(), file, name: file.name, size: file.size, permission: existing?.permission ?? 'Owner only', category: cover ? 'Cover image' : useCategory }))
    setFeedback({ errors, success: '' })
    if (!valid.length) return
    busyChange?.(true)
    setLoading(valid.map(v => ({ id: v.id, name: v.name, percent: 0 })))
    Promise.all(valid.map(entry => new Promise<StudioFile | undefined>(resolve => {
      const reader = new FileReader()
      reader.onprogress = event => { if (mounted.current && event.lengthComputable) setLoading(prev => prev.map(v => v.id === entry.id ? { ...v, percent: Math.round(event.loaded / event.total * 100) } : v)) }
      reader.onerror = () => { errors.push(`${entry.name}: could not read this file.`); resolve(undefined) }
      reader.onload = () => { if (mounted.current) setLoading(prev => prev.map(v => v.id === entry.id ? { ...v, percent: 100 } : v)); resolve(entry) }
      reader.readAsArrayBuffer(entry.file!)
    }))).then(result => {
      if (!mounted.current) return
      const ready = result.filter((v): v is StudioFile => !!v)
      const current = latest.current
      if (ready.length) change(cover ? { ...current, cover: ready[0] } : { ...current, files: existing ? current.files.map(v => v.id === existing.id ? ready[0] : v) : [...current.files, ...ready] })
      setLoading([]); busyChange?.(false)
      setFeedback({ errors, success: ready.length ? `${ready.length} ${ready.length === 1 ? 'file' : 'files'} ready. Save to upload.` : '' })
    })
  }
  const entries = cover ? data.cover ? [data.cover] : [] : data.files
  return <div className="space-y-3">
    {!cover && <label className="block text-sm font-semibold">File category<select className={control} disabled={!!loading.length} value={category} onChange={e => setCategory(e.target.value)}>{categories.map(v => <option key={v}>{v}</option>)}</select></label>}
    <div onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); select(Array.from(e.dataTransfer.files)) }} className={`rounded-xl border border-dashed p-5 text-center sm:p-7 ${drag ? 'border-brass bg-[#f2e6c9]' : 'border-[#c9b995] bg-[#fbf8f0]'}`}>
      <span className="mx-auto mb-2 grid size-10 place-items-center rounded-lg bg-[#efe6d4] text-brass"><Glyph type="upload"/></span>
      <p className="text-sm font-bold">Drag and drop {cover ? 'your cover image' : 'files here'}</p><p className={`mt-1 ${quiet}`}>{accept.replaceAll('.', '').toUpperCase().split(',').join(' · ')} · Up to {cover ? '10' : '25'} MB per file</p>
      <div className="mt-3"><StudioButton disabled={!!loading.length} action={() => picker.current?.click()}>Browse Files</StudioButton></div><input ref={picker} type="file" accept={accept} multiple={!cover} hidden onChange={e => { select(Array.from(e.target.files ?? [])); e.target.value = '' }}/>
    </div>
    {loading.map(item => <label key={item.id} className="block text-sm font-semibold wrap-break-word">Reading {item.name} · {item.percent}%<progress className="mt-1 block h-2 w-full accent-brass" value={item.percent} max={100}/></label>)}
    {feedback.errors.length > 0 && <ul role="alert" className="space-y-1 rounded-lg bg-[#fbecea] p-3 text-sm text-[#973333]">{feedback.errors.map((v, i) => <li key={i}>{v}</li>)}</ul>}
    {feedback.success && <p role="status" className="rounded-lg bg-[#eaf4ee] p-3 text-sm text-[#216147]">{feedback.success}</p>}
    {entries.map(v => <FileTile key={v.id} entry={v} canDownload replace={loading.length ? undefined : file => select([file], v)} remove={loading.length ? undefined : () => change(cover ? { ...data, cover: undefined } : { ...data, files: data.files.filter(f => f.id !== v.id) })} permission={!cover && kind === 'project' && !loading.length ? permission => change({ ...data, files: data.files.map(f => f.id === v.id ? { ...f, permission } : f) }) : undefined}/>)}
    {!cover && <p className={quiet}>Files upload to private storage when you save. {kind === 'project' ? 'New documents are owner-only unless you change their permission.' : 'Set screenplay visibility and access on the next step.'}</p>}
  </div>
}

function Text({ label, value, change, required, type = 'text', placeholder, long = false }: { label: string; value: string; change: (v: string) => void; required?: boolean; type?: string; placeholder?: string; long?: boolean }) {
  return <label className="block min-w-0 text-sm font-semibold">{label}{required ? ' *' : ''}{long ? <textarea className={`${control} min-h-28`} required={required} value={value} placeholder={placeholder} onChange={e => change(e.target.value)}/> : <input className={control} required={required} type={type} value={value} placeholder={placeholder} onChange={e => change(e.target.value)}/>}</label>
}
function Drop({ label, value, change, choices, required }: { label: string; value: string; change: (v: string) => void; choices: string[]; required?: boolean }) { return <label className="block text-sm font-semibold">{label}{required ? ' *' : ''}<select className={control} value={value} required={required} onChange={e => change(e.target.value)}>{!value && <option value="">Select {label.toLowerCase()}</option>}{choices.map(v => <option key={v}>{v}</option>)}</select></label> }
function Toggle({ label, value, change }: { label: string; value: boolean; change: (v: boolean) => void }) { return <label className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold"><input className="size-4 shrink-0 accent-brass" type="checkbox" checked={value} onChange={e => change(e.target.checked)}/>{label}</label> }
export function TeamEditor({ data, change, members = false }: { data: StudioData; change: (data: StudioData) => void; members?: boolean }) {
  const roleId = useId()
  function updateNeed(role: string, update: Partial<TeamNeed>) { change({ ...data, team: data.team.map(v => v.role === role ? { ...v, ...update } : v) }) }
  return <div className="space-y-4">
    <fieldset><legend className="mb-2 text-sm font-semibold">Required roles</legend><div className={grid}>{teamRoles.map(role => <Toggle key={role} label={role} value={data.team.some(v => v.role === role)} change={checked => change({ ...data, team: checked ? [...data.team, { role, count: 1, experience: '', skills: '' }] : data.team.filter(v => v.role !== role) })}/>)}</div></fieldset>
    {data.team.map(v => <div key={v.role} className={`${card} space-y-3 p-3`}><h4 className="text-sm font-bold">{v.role}</h4><div className={grid}><label className="text-sm font-semibold">People required<input type="number" min={1} max={999} value={v.count || ''} required className={control} onChange={e => updateNeed(v.role, { count: Number(e.target.value) })}/></label><Text label="Experience requirements" value={v.experience} change={experience => updateNeed(v.role, { experience })}/></div><Text label="Skills and qualifications" value={v.skills} change={skills => updateNeed(v.role, { skills })}/></div>)}
    <Text label="Application deadline" type="date" value={data.deadline} change={deadline => change({ ...data, deadline })}/>
    <Toggle label="Allow professionals to send collaboration requests" value={data.collaboration} change={collaboration => change({ ...data, collaboration })}/>
    {members && <div className={`${card} space-y-3 p-4`}><h4 className="font-bold">Assigned team members</h4>{data.members.length === 0 && <p className={quiet}>No team members assigned yet.</p>}{data.members.map((v, i) => <div key={i} className="grid gap-2 border-t border-line pt-3 sm:grid-cols-2"><Text label="Name" value={v.name} required change={name => change({ ...data, members: data.members.map((m, j) => j === i ? { ...m, name } : m) })}/><label htmlFor={`${roleId}-${i}`} className="text-sm font-semibold">Team role<select id={`${roleId}-${i}`} className={control} value={v.role} onChange={e => change({ ...data, members: data.members.map((m, j) => j === i ? { ...m, role: e.target.value } : m) })}>{teamRoles.map(r => <option key={r}>{r}</option>)}</select></label><StudioButton action={() => change({ ...data, members: data.members.filter((_, j) => j !== i) })}>Remove team member</StudioButton></div>)}<StudioButton action={() => change({ ...data, members: [...data.members, { name: '', role: teamRoles[0] }] })}>Add team member</StudioButton></div>}
  </div>
}

export function StudioPreview({ kind, data, fallback, author, owner = true, registered = false, access = false, meta, actions }: { kind: StudioKind; data: StudioData; fallback?: string; author: string; owner?: boolean; registered?: boolean; access?: boolean; meta?: string; actions?: ReactNode }) {
  const story = kind === 'story'
  const files = data.files.filter(v => owner || (story ? data.downloads || access : v.permission === 'Public' || registered && v.permission === 'Registered professionals'))
  const facts = story ? [['Main characters', data.characters], ['Theme', data.theme], ['Target audience', data.audience], ['Duration', data.duration], ['Copyright', data.copyright], ['Visibility', data.visibility], ['Screenplay downloads', data.downloads ? 'Allowed' : 'Restricted'], ['Access requests', data.accessRequests ? 'Open' : 'Closed']] : [['Vision and objectives', data.theme], ['Target audience', data.audience], ['Duration', data.duration], ['Production location', data.location], ['Expected start', data.start], ['Expected completion', data.end], ['Application deadline', data.deadline], ['Collaboration requests', data.collaboration ? 'Open' : 'Closed'], ...(owner ? [['Estimated budget', data.budget]] : []), ...(data.source ? [['Adapted from', `${data.source.title} · ${data.source.writer}`]] : [])]
  return <article className={`${card} overflow-hidden`}>
    <StudioCover cover={data.cover} fallback={fallback} label={`${data.title || 'Untitled'} ${story ? 'cover' : 'poster'}`} className="aspect-[2.65] max-h-76"/>
    <div className="space-y-5 p-4 sm:p-6">
      <div><div className="mb-3 flex flex-wrap gap-2">{[data.format, data.industry, data.language, ...data.genres, ...(!story ? [data.stage] : [])].filter(Boolean).map((v, i) => <span key={`${i}-${v}`} className="rounded-full bg-[#f3eee2] px-2.5 py-1 text-xs font-semibold text-[#5d481e]">{v}</span>)}</div><h2 className="text-2xl font-extrabold tracking-[-0.045em] wrap-break-word sm:text-3xl">{data.title || 'Untitled'}</h2>{data.tagline && <p className="mt-1 text-base font-medium text-brass">{data.tagline}</p>}<p className={`mt-2 ${quiet}`}>{story ? 'Written by' : 'Produced by'} {author}{meta ? ` · ${meta}` : ''}</p></div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      <section className="border-t border-line pt-4"><h3 className="font-bold">Synopsis</h3><p className={`mt-1 whitespace-pre-wrap ${quiet}`}>{data.synopsis || 'No synopsis provided.'}</p>{data.description && <><h3 className="mt-4 font-bold">{story ? 'Full story description' : 'Detailed project description'}</h3><p className={`mt-1 whitespace-pre-wrap ${quiet}`}>{data.description}</p></>}</section>
      <dl className={`${grid} border-t border-line pt-4`}>{facts.filter(([, v]) => v).map(([label, v]) => <div key={label}><dt className="text-sm font-semibold">{label}</dt><dd className={`mt-1 whitespace-pre-wrap wrap-break-word ${quiet}`}>{v}</dd></div>)}</dl>
      {!story && <section className="space-y-3 border-t border-line pt-4"><h3 className="font-bold">Team requirements</h3>{data.team.length ? <ul className="grid gap-2 sm:grid-cols-2">{data.team.map(v => <li key={v.role} className={`${card} p-3`}><p className="text-sm font-semibold">{v.role} · {v.count} {v.count === 1 ? 'opening' : 'openings'}</p><p className={`whitespace-pre-wrap ${quiet}`}>{[v.experience, v.skills].filter(Boolean).join(' · ') || 'Requirements not specified.'}</p></li>)}</ul> : <p className={quiet}>No roles listed yet.</p>}<h3 className="font-bold">Project team</h3><p className={quiet}>{author} · Producer</p>{data.members.map((v, i) => <p key={i} className={quiet}>{v.name} · {v.role}</p>)}</section>}
      <section className="space-y-2 border-t border-line pt-4"><h3 className="font-bold">{story ? 'Screenplay and reference files' : 'Project documents'}</h3>{files.map(v => <FileTile key={v.id} entry={v} canDownload={owner || !story || data.downloads} previewOnly={!story}/>)}{!files.length && <p className={quiet}>{data.files.length ? 'Documents are restricted.' : 'No files available in this view.'}</p>}{story && !owner && !data.downloads && <p className={quiet}>Screenplay downloads are restricted by the writer.</p>}</section>
    </div>
  </article>
}

export function StudioWizard({ kind, initial, coverFallback, author, editing, save, cancel }: { kind: StudioKind; initial: StudioData; coverFallback?: string; author: string; editing: boolean; save: (data: StudioData, mode: 'draft' | 'publish' | 'update') => void; cancel: () => void }) {
  const story = kind === 'story'
  const steps = story ? ['Basic Information', 'Story Details', 'Document Upload', 'Rights and Visibility', 'Preview and Publish'] : ['Project Information', 'Project Description', 'Production Details', 'Team Requirements', 'Project Documents', 'Review and Publish']
  const [data, setData] = useState(initial)
  const [at, setAt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState(false)
  const [errors, setErrors] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const last = at === steps.length - 1
  useEffect(() => { heading.current?.focus() }, [at, preview])
  const update = <K extends keyof StudioData>(key: K, value: StudioData[K]) => setData(prev => ({ ...prev, [key]: value }))
  const text = (key: keyof StudioData, label: string, required = false, long = false, type = 'text') => <Text label={label} value={String(data[key] ?? '')} change={v => setData(prev => ({ ...prev, [key]: v }))} required={required} long={long} type={type}/>
  function move(step: number) { setErrors(''); setAt(step) }
  function validateStep(e: FormEvent) {
    e.preventDefault()
    if (busy || last) return
    if (at === 0 && (!data.title.trim() || !data.language.trim() || !data.genres.length)) { setErrors('Enter a title and language, and select at least one genre.'); return }
    if (!story && at === 2 && data.start && data.end && data.end < data.start) { setErrors('Completion date must be on or after the start date.'); return }
    if (story && at === 3 && !data.rights) { setErrors('Confirm that you own or control the rights before publishing. You can still save a draft.'); return }
    move(at + 1)
  }
  function finish(mode: 'draft' | 'publish' | 'update') {
    if (busy) return
    if (!data.title.trim()) { setAt(0); setErrors('Enter a title before saving.'); return }
    if (mode !== 'draft' && (!data.industry || !data.language.trim() || !data.genres.length || !data.synopsis.trim() || story && !data.rights)) { setErrors('Add the required details and confirm story rights before publishing.'); return }
    save({ ...data, title: data.title.trim(), language: data.language.trim() }, mode)
  }
  const info = <><div className={grid}>{text('title', story ? 'Story title' : 'Project title', true)}{text('tagline', 'Short tagline')}<Drop label={story ? 'Film industry' : 'Industry'} value={data.industry} choices={industries} required change={v => update('industry', v)}/>{text('language', story ? 'Preferred language' : 'Language', true)}<Drop label={story ? 'Story type' : 'Project type'} value={data.format} choices={[...formatTypes, ...(!story ? ['Music Video'] : []), 'Other']} change={v => update('format', v)}/></div><fieldset><legend className="mb-2 text-sm font-semibold">Genre *</legend><div className="flex flex-wrap gap-2">{genres.map(v => <Toggle key={v} label={v} value={data.genres.includes(v)} change={checked => update('genres', checked ? [...data.genres, v] : data.genres.filter(g => g !== v))}/>)}</div></fieldset>{data.source && <p className="rounded-lg bg-[#f5eee0] p-3 text-sm">Linked to approved story: <b>{data.source.title}</b> by {data.source.writer}.</p>}<div><p className="mb-2 text-sm font-semibold">{story ? 'Cover image' : 'Project poster or cover'}</p>{!data.cover && coverFallback && <StudioCover fallback={coverFallback} label="Current cover" className="mb-2 aspect-[3] max-h-40 rounded-lg"/>}<UploadPanel cover kind={kind} data={data} change={setData} busyChange={setBusy}/></div></>
  const details = <>{text('synopsis', story ? 'Short synopsis' : 'Project synopsis', true, true)}{text('description', story ? 'Full story description' : 'Detailed description', false, true)}{story && text('characters', 'Main characters', false, true)}{text('theme', story ? 'Story theme' : 'Vision and objectives', false, true)}<div className={grid}>{text('audience', 'Target audience')}{text('duration', 'Estimated duration')}</div></>
  if (preview) return <div className="space-y-4"><h3 ref={heading} tabIndex={-1} className="text-xl font-extrabold">Publication preview</h3><StudioPreview kind={kind} data={data} fallback={coverFallback} author={author}/><StudioButton action={() => setPreview(false)}>Back to review</StudioButton></div>
  return <div className="grid gap-5 md:grid-cols-[190px_minmax(0,1fr)]">
    <ol className="grid content-start gap-1 rounded-xl bg-[#f7f4ee] p-2 md:self-start" aria-label="Creation progress">{steps.map((name, i) => <li key={name} aria-current={i === at ? 'step' : undefined} className={`flex min-h-10 items-center gap-2 rounded-lg px-2 py-1 text-sm ${i === at ? 'bg-[#ebdec1] font-bold text-[#4e3a18]' : 'text-muted'}`}><span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${i === at ? 'bg-[#4e3a18] text-white' : 'bg-white'}`}>{i < at ? '✓' : i + 1}</span>{name}</li>)}</ol>
    <form onSubmit={validateStep} className="min-w-0 space-y-4">
      <div><p className="mb-1 text-sm font-semibold text-brass">Step {at + 1} of {steps.length}</p><h3 ref={heading} tabIndex={-1} className="text-xl font-extrabold tracking-[-0.035em]">{steps[at]}</h3></div>
      {at === 0 ? info : at === 1 ? details : last ? <StudioPreview kind={kind} data={data} fallback={coverFallback} author={author}/> : story ? at === 2 ? <UploadPanel key="story-documents" kind={kind} data={data} change={setData} busyChange={setBusy}/> : <><Toggle label="I own or control the rights to share this story" value={data.rights} change={v => update('rights', v)}/><Drop label="Copyright status" value={data.copyright} choices={['Not registered', 'Registration pending', 'Registered']} change={v => update('copyright', v)}/><Drop label="Visibility" value={data.visibility} choices={['Public', 'Registered Professionals', 'Private / Invite Only']} change={v => update('visibility', v)}/><Toggle label="Allow screenplay downloads" value={data.downloads} change={v => update('downloads', v)}/><Toggle label="Allow producers to request restricted file access" value={data.accessRequests} change={v => update('accessRequests', v)}/><p className={`rounded-lg bg-[#f7f2e7] p-3 ${quiet}`}>Only upload materials you are authorized to share. Publishing does not transfer ownership.</p></> : at === 2 ? <div className={grid}>{text('budget', 'Estimated budget range')}{text('location', 'Production location')}{text('start', 'Expected start date', false, false, 'date')}{text('end', 'Expected completion date', false, false, 'date')}<Drop label="Current production stage" value={data.stage} choices={stages} change={v => update('stage', v)}/></div> : at === 3 ? <TeamEditor data={data} change={setData}/> : <UploadPanel key="project-documents" kind={kind} data={data} change={setData} busyChange={setBusy}/>}
      {errors && <p role="alert" className="rounded-lg bg-[#fbecea] p-3 text-sm text-[#973333]">{errors}</p>}
      <div className="flex flex-wrap gap-2 border-t border-line pt-4"><StudioButton disabled={busy} action={at ? () => move(at - 1) : cancel}>{at ? 'Back' : 'Cancel'}</StudioButton>{(!editing || last) && <StudioButton disabled={busy || !data.title.trim()} action={() => finish('draft')}>Save as Draft</StudioButton>}{last ? <><StudioButton action={() => setPreview(true)}>Preview</StudioButton>{editing && <StudioButton action={() => finish('update')}>Save Changes</StudioButton>}<StudioButton primary action={() => finish('publish')}>{story ? 'Publish Story' : 'Publish Project'}</StudioButton></> : <StudioButton primary submit disabled={busy}>Continue</StudioButton>}</div>
    </form>
  </div>
}
