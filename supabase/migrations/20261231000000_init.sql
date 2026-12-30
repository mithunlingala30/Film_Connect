-- FilmConnect: schema, row level security, storage
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'New member' check (char_length(name) between 1 and 120),
  roles text[] not null default '{}',
  city text not null default '', bio text not null default '', languages text not null default '',
  industry text not null default '', years int not null default 0 check (years between 0 and 80),
  skills text not null default '', reel text not null default '' check (reel = '' or reel ~* '^https?://'),
  photo text not null default '', verified boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.admins (user_id uuid primary key references public.profiles on delete cascade);
create table public.verifications (
  user_id uuid primary key references public.profiles on delete cascade,
  status text not null default 'Pending' check (status in ('Pending','Verified','Rejected')),
  doc_path text, doc_name text not null, history text not null default ''
);
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('story','project','casting')),
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  category text not null default '', language text not null default '', synopsis text not null default '',
  city text not null default '', status text not null default 'Draft', photo text,
  project_title text, experience text, deadline date, studio jsonb,
  published_at timestamptz, updated_at timestamptz not null default now()
);
create table public.listing_private (
  listing_id uuid primary key references public.listings on delete cascade, budget text not null default ''
);
create table public.listing_files (
  id uuid primary key, listing_id uuid not null references public.listings on delete cascade,
  path text not null unique, name text not null, size bigint not null default 0, category text not null,
  permission text not null default 'Owner only' check (permission in ('Owner only','Registered professionals','Public')),
  is_cover boolean not null default false
);
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references public.profiles on delete cascade,
  recipient_id uuid not null references public.profiles on delete cascade,
  listing_id uuid references public.listings on delete set null,
  title text not null, type text not null, note text not null check (char_length(note) <= 4000),
  status text not null default 'Pending' check (status in ('Pending','Accepted','Rejected','In Discussion','Cancelled')),
  approved_story jsonb, created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
create unique index one_pending_request on public.requests
  (sender_id, recipient_id, type, coalesce(listing_id, '00000000-0000-0000-0000-000000000000')) where status = 'Pending';
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  casting_id uuid not null references public.listings on delete cascade,
  applicant_id uuid not null default auth.uid() references public.profiles on delete cascade,
  name text not null, note text not null check (char_length(note) <= 4000), file_path text, file_name text,
  status text not null default 'Submitted' check (status in ('Submitted','Shortlisted','Audition','Selected','Rejected')),
  created_at timestamptz not null default now(), unique (casting_id, applicant_id)
);
create table public.saved (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  listing_id uuid not null references public.listings on delete cascade, primary key (user_id, listing_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references public.profiles on delete cascade,
  recipient_id uuid not null references public.profiles on delete cascade,
  body text not null default '' check (char_length(body) <= 4000), file_path text, file_name text,
  read_at timestamptz, created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  body text not null, created_at timestamptz not null default now()
);
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
  listing_id uuid not null references public.listings on delete cascade,
  reason text not null check (char_length(reason) <= 2000), resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- helpers
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create function public.owns_listing(p uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.listings where id = p and owner_id = auth.uid()) $$;

create function public.own_path(p text) returns boolean language sql stable set search_path = '' as
$$ select p is null or split_part(p, '/', 1) = auth.uid()::text $$;

-- profile on signup. Only harmless fields are read from user metadata.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}');
begin
  insert into public.profiles (id, name, roles, city, bio, languages) values (
    new.id, left(coalesce(nullif(trim(m->>'name'), ''), 'New member'), 120),
    case when jsonb_typeof(m->'roles') = 'array' then array(select jsonb_array_elements_text(m->'roles') limit 9) else '{}' end,
    coalesce(m->>'city', ''), coalesce(m->>'bio', ''), coalesce(m->>'languages', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- notifications are written only by the database
create function public.notify() returns trigger language plpgsql security definer set search_path = '' as $$
declare who text; target uuid; msg text; l public.listings;
begin
  if tg_table_name = 'requests' then
    if tg_op = 'INSERT' then
      select name into who from public.profiles where id = new.sender_id;
      target := new.recipient_id; msg := format('New request from %s: %s for %s.', who, new.type, new.title);
    else
      target := case when auth.uid() = new.sender_id then new.recipient_id else new.sender_id end;
      msg := format('Request for %s is now %s.', new.title, new.status);
    end if;
  elsif tg_table_name = 'applications' then
    select * into l from public.listings where id = new.casting_id;
    if tg_op = 'INSERT' then target := l.owner_id; msg := format('%s applied for %s.', new.name, l.title);
    else target := new.applicant_id; msg := format('Your application for %s is now %s.', l.title, new.status); end if;
  else
    select name into who from public.profiles where id = new.sender_id;
    target := new.recipient_id; msg := format('%s sent you a message.', who);
  end if;
  insert into public.notifications (user_id, body) values (target, msg);
  return new;
end $$;
create trigger request_notify after insert or update of status on public.requests for each row execute function public.notify();
create trigger application_notify after insert or update of status on public.applications for each row execute function public.notify();
create trigger message_notify after insert on public.messages for each row execute function public.notify();

-- state changes that need server side rules
create function public.respond_request(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.requests; story jsonb;
begin
  select * into r from public.requests where id = p_id for update;
  if r.id is null or auth.uid() is null or r.status not in ('Pending','In Discussion') or not coalesce(
       (auth.uid() = r.recipient_id and p_status in ('Accepted','Rejected','In Discussion'))
       or (auth.uid() = r.sender_id and p_status = 'Cancelled'), false)
  then raise exception 'You cannot change this request'; end if;
  if p_status = 'Accepted' and r.type = 'Story acquisition proposal' then
    select jsonb_build_object('id', l.id, 'title', l.title, 'writer', p.name, 'coverFallback', l.photo,
             'details', coalesce(l.studio, '{}'::jsonb)) into story
    from public.listings l join public.profiles p on p.id = l.owner_id
    where l.id = r.listing_id and l.owner_id = auth.uid();
  end if;
  update public.requests set status = p_status, approved_story = story where id = p_id;
end $$;

create function public.submit_verification(p_path text, p_name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_path is null or not public.own_path(p_path) then raise exception 'Invalid document'; end if;
  insert into public.verifications (user_id, doc_path, doc_name, history)
  values (auth.uid(), p_path, p_name, 'Documents received.')
  on conflict (user_id) do update set doc_path = p_path, doc_name = p_name, status = 'Pending',
    history = public.verifications.history || ' Resubmitted.'
  where public.verifications.status = 'Rejected';
end $$;

create function public.admin_set_verification(p_user uuid, p_status text, p_reason text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  update public.verifications set status = p_status,
    history = history || format(' %s on %s%s.', p_status, current_date, case when p_reason <> '' then ': ' || p_reason else '' end)
  where user_id = p_user;
  update public.profiles set verified = (p_status = 'Verified') where id = p_user;
  insert into public.notifications (user_id, body) values (p_user, 'Your verification is now ' || p_status || '.');
end $$;

-- grants: start from nothing
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.listings, public.listing_files to anon, authenticated;
grant update (name, roles, city, bio, languages, industry, years, skills, reel) on public.profiles to authenticated;
grant select on public.admins, public.verifications to authenticated;
grant insert, update, delete on public.listings, public.listing_files to authenticated;
grant select, insert, update on public.listing_private to authenticated;
grant select, insert on public.requests, public.applications, public.messages, public.reports to authenticated;
grant update (status) on public.applications to authenticated;
grant update (read_at) on public.messages to authenticated;
grant update (resolved) on public.reports to authenticated;
grant select, insert, delete on public.saved to authenticated;
grant select, delete on public.notifications to authenticated;
grant all on all tables in schema public to service_role;
revoke execute on function public.respond_request, public.submit_verification, public.admin_set_verification from public, anon;
grant execute on function public.respond_request, public.submit_verification, public.admin_set_verification to authenticated;

do $$ declare t text; begin
  foreach t in array array['profiles','admins','verifications','listings','listing_private','listing_files','requests','applications','saved','messages','notifications','reports']
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;

create policy read on public.profiles for select using (true);
create policy edit_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy read_own on public.admins for select to authenticated using (user_id = auth.uid());
create policy read on public.verifications for select to authenticated using (user_id = auth.uid() or public.is_admin());

create policy read on public.listings for select using (
  owner_id = auth.uid() or public.is_admin()
  or (kind = 'casting' and status = 'Open')
  or (kind = 'project' and status in ('Active','On Hold','Completed'))
  or (kind = 'story' and status = 'Published' and (
       coalesce(studio->>'visibility', 'Public') = 'Public'
       or (studio->>'visibility' = 'Registered Professionals' and auth.uid() is not null))));
create policy add_own on public.listings for insert to authenticated with check (owner_id = auth.uid());
create policy edit_own on public.listings for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy remove_own on public.listings for delete to authenticated using (owner_id = auth.uid());

create policy owner_only on public.listing_private to authenticated
  using (public.owns_listing(listing_id) or public.is_admin()) with check (public.owns_listing(listing_id));

create policy read on public.listing_files for select using (
  public.owns_listing(listing_id) or public.is_admin()
  or exists (select 1 from public.listings l where l.id = listing_id and (
       is_cover
       or (l.kind = 'story' and (l.studio->>'downloads' = 'true' or (auth.uid() is not null and exists (
             select 1 from public.requests r where r.listing_id = l.id and r.sender_id = auth.uid()
             and r.type = 'Screenplay access request' and r.status = 'Accepted'))))
       or (l.kind = 'project' and (permission = 'Public' or (permission = 'Registered professionals' and auth.uid() is not null))))));
-- anon needs select on requests for the subquery above; RLS still returns no rows
grant select on public.requests to anon;
create policy add on public.listing_files for insert to authenticated with check (public.owns_listing(listing_id) and public.own_path(path));
create policy edit on public.listing_files for update to authenticated using (public.owns_listing(listing_id))
  with check (public.owns_listing(listing_id) and public.own_path(path));
create policy remove on public.listing_files for delete to authenticated using (public.owns_listing(listing_id));

create policy read on public.requests for select to authenticated using (auth.uid() in (sender_id, recipient_id));
create policy send on public.requests for insert to authenticated with check (
  sender_id = auth.uid() and status = 'Pending' and approved_story is null
  and (listing_id is null or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = recipient_id)));

create policy read on public.applications for select to authenticated using (applicant_id = auth.uid() or public.owns_listing(casting_id));
create policy apply on public.applications for insert to authenticated with check (
  applicant_id = auth.uid() and status = 'Submitted' and public.own_path(file_path) and not public.owns_listing(casting_id)
  and exists (select 1 from public.listings l where l.id = casting_id and l.kind = 'casting' and l.status = 'Open'
              and (l.deadline is null or l.deadline >= current_date)));
create policy review on public.applications for update to authenticated using (public.owns_listing(casting_id)) with check (public.owns_listing(casting_id));

create policy mine on public.saved to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy read on public.messages for select to authenticated using (auth.uid() in (sender_id, recipient_id));
create policy send on public.messages for insert to authenticated with check (
  sender_id = auth.uid() and public.own_path(file_path) and exists (
    select 1 from public.requests r where r.status in ('Accepted','In Discussion')
    and ((r.sender_id = auth.uid() and r.recipient_id = messages.recipient_id)
      or (r.recipient_id = auth.uid() and r.sender_id = messages.recipient_id))));
create policy mark_read on public.messages for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

create policy read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy clear on public.notifications for delete to authenticated using (user_id = auth.uid());

create policy read on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy file_report on public.reports for insert to authenticated with check (reporter_id = auth.uid() and not resolved);
create policy resolve on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- private file storage: each user writes only inside a folder named after their id
insert into storage.buckets (id, name, public, file_size_limit) values ('media', 'media', false, 26214400)
  on conflict (id) do nothing;
grant select on public.applications, public.messages to anon; -- used by the read policy below; RLS returns no rows
create policy media_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_read on storage.objects for select using (bucket_id = 'media' and (
  (storage.foldername(name))[1] = auth.uid()::text or public.is_admin()
  or exists (select 1 from public.listing_files f where f.path = objects.name)
  or exists (select 1 from public.applications a where a.file_path = objects.name)
  or exists (select 1 from public.messages m where m.file_path = objects.name)));
grant execute on function public.is_admin, public.owns_listing, public.own_path to anon, authenticated;

alter publication supabase_realtime add table public.messages, public.notifications, public.requests;
