-- role = 'admin' yalnızca grubun Admin'idir. Diğerleri 'member' kalır; vasıf (title) ve izin (perms) alır.
alter table public.profiles add column title text check (char_length(title) between 2 and 40);
alter table public.profiles add column perms text[] not null default '{}'
  check (perms <@ array['uyeler','program','duyurular','etkinlikler','hedefler']);

create function public.can(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = auth.uid() and status = 'active' and (role = 'admin' or p = any(perms)))
$$;

-- Vasıf ve izinleri yalnızca Admin verir.
create function public.admin_set_role(p_id uuid, p_title text, p_perms text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Vasıf ve izinleri yalnızca Admin verebilir'; end if;
  update public.profiles set title = nullif(trim(p_title), ''), perms = coalesce(p_perms, '{}')
    where id = p_id and role = 'member' and status = 'active';
  if not found then raise exception 'Yalnızca aktif üyelere vasıf verilebilir'; end if;
end $$;

-- Üye yetkilisi, Admin'e ve izin sahibi diğer kişilere dokunamaz.
create function public.can_manage(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin() or (public.can('uyeler')
    and exists (select 1 from public.profiles where id = p_id and role = 'member' and perms = '{}'))
$$;

drop function public.admin_update_member(uuid, text, text, text, text);
create function public.admin_update_member(p_id uuid, p_name text, p_status text, p_group text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage(p_id) then raise exception 'Bu kişiyi düzenleme yetkin yok'; end if;
  if p_status <> 'active' and exists (select 1 from public.profiles where id = p_id and role = 'admin')
    then raise exception 'Admin hesabı dondurulamaz'; end if;
  update public.profiles set full_name = trim(p_name), status = p_status,
    group_name = nullif(trim(p_group), '') where id = p_id;
end $$;

create or replace function public.delete_member(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (p_id = auth.uid() or public.can_manage(p_id)) then raise exception 'Yetkin yok'; end if;
  if exists (select 1 from public.profiles where id = p_id and role = 'admin') then raise exception 'Admin hesabı silinemez'; end if;
  delete from auth.users where id = p_id;
end $$;

create function public.list_groups() returns setof text
language sql stable security definer set search_path = '' as $$
  select distinct group_name from public.profiles where group_name is not null and public.can('program') order by 1
$$;

create function public.is_participant(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.event_participants where user_id = p_id)
$$;

-- Eski "yalnızca admin" kurallarının yerine izin bazlı kurallar
drop policy p_read on public.profiles;
create policy p_read on public.profiles for select to authenticated using (
  id = auth.uid() or public.can('uyeler') or public.can('hedefler') or (public.can('etkinlikler') and public.is_participant(id)));

drop policy s_read on public.sessions; drop policy s_admin on public.sessions;
create policy s_read on public.sessions for select to authenticated
  using (public.can('program') or (public.is_active() and (group_name is null or group_name = public.my_group())));
create policy s_edit on public.sessions for all to authenticated using (public.can('program')) with check (public.can('program'));

drop policy a_admin on public.announcements;
create policy a_edit on public.announcements for all to authenticated using (public.can('duyurular')) with check (public.can('duyurular'));

drop policy e_admin on public.events;
create policy e_edit on public.events for all to authenticated using (public.can('etkinlikler')) with check (public.can('etkinlikler'));

drop policy ep_admin on public.event_participants; drop policy ep_leave on public.event_participants;
create policy ep_staff on public.event_participants for select to authenticated using (public.can('etkinlikler'));
create policy ep_leave on public.event_participants for delete to authenticated
  using (public.can('etkinlikler') or (user_id = auth.uid() and public.is_active()));

drop policy r_all on public.runs;
create policy r_all on public.runs for all to authenticated
  using (public.can('hedefler') or (user_id = auth.uid() and public.is_active()))
  with check (public.can('hedefler') or (user_id = auth.uid() and public.is_active()));

create policy r_read on public.runs for select to authenticated using (public.can('uyeler'));

drop policy g_read on public.goals; drop policy g_admin on public.goals;
create policy g_read on public.goals for select to authenticated using (public.can('uyeler') or (user_id = auth.uid() and public.is_active()));
create policy g_edit on public.goals for all to authenticated using (public.can('hedefler')) with check (public.can('hedefler'));

drop policy b_all on public.bests;
create policy b_read on public.bests for select to authenticated using (public.can('uyeler'));
create policy b_all on public.bests for all to authenticated
  using (public.can('hedefler') or (user_id = auth.uid() and public.is_active()))
  with check (public.can('hedefler') or (user_id = auth.uid() and public.is_active()));

revoke execute on function public.can(text), public.can_manage(uuid), public.is_participant(uuid), public.list_groups(),
  public.admin_set_role(uuid, text, text[]), public.admin_update_member(uuid, text, text, text) from public, anon;
grant execute on function public.can(text), public.is_participant(uuid), public.can_manage(uuid), public.list_groups(),
  public.admin_set_role(uuid, text, text[]), public.admin_update_member(uuid, text, text, text) to authenticated;
