-- ============================================================================
-- ULEAM Capacitaciones - Esquema SQL para Supabase (Plan Gratis)
-- Ejecutar en: Supabase Dashboard > SQL Editor > New query
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. TABLA DE PERFILES (vinculada a auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  name text not null,
  role text not null default 'estudiante' check (role in ('estudiante', 'instructor', 'admin')),
  phone text not null default '',
  dni text not null default '',
  country text not null default 'Ecuador',
  nationality text not null default 'Ecuatoriana',
  address text not null default '',
  dob text not null default '',
  gender text not null default 'Masculino',
  status text not null default 'ACTIVO' check (status in ('ACTIVO', 'INACTIVO')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_profiles_unique_name
  on public.profiles (lower(btrim(name)));

create unique index if not exists idx_profiles_unique_dni
  on public.profiles (dni) where dni <> '';

create unique index if not exists idx_profiles_unique_phone
  on public.profiles (phone) where phone <> '';

-- 2. TABLA DE CURSOS
create table if not exists public.courses (
  id text primary key,
  title text not null,
  category text not null,
  instructor_id uuid references public.profiles(id) on delete set null,
  instructor_name text not null default '',
  description text not null default '',
  cover text not null default 'default',
  status text not null default 'BORRADOR' check (status in ('BORRADOR', 'PENDIENTE', 'PUBLICADO', 'DESHABILITADO', 'EN_EDICION')),
  pending_action text check (pending_action in ('PUBLICACION', 'APROBACION_EDICION', 'DESHABILITACION', 'ELIMINACION') or pending_action is null),
  modules jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Asegura que bases existentes actualicen la restricción si se re-ejecuta el script
alter table public.courses
  drop constraint if exists courses_pending_action_check;

alter table public.courses
  add constraint courses_pending_action_check
  check (pending_action in ('PUBLICACION', 'APROBACION_EDICION', 'DESHABILITACION', 'ELIMINACION') or pending_action is null);

create unique index if not exists idx_courses_unique_title
  on public.courses (lower(btrim(title)));

-- 3. TABLA DE INSCRIPCIONES Y AVANCE
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  progress integer not null default 0,
  completed boolean not null default false,
  completed_lessons jsonb not null default '[]'::jsonb,
  scores jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id)
);

-- 4. TABLA DE NOTIFICACIONES
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null,
  date_label text not null default 'Ahora',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- FUNCIONES AUXILIARES Y TRIGGERS
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_courses_updated_at on public.courses;
create trigger trg_courses_updated_at
  before update on public.courses
  for each row execute function public.set_updated_at();

drop trigger if exists trg_enrollments_updated_at on public.enrollments;
create trigger trg_enrollments_updated_at
  before update on public.enrollments
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'ACTIVO'
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'instructor') and status = 'ACTIVO'
  );
$$;

-- Comprueba si un id es un administrador activo sin depender de las políticas RLS de profiles.
create or replace function public.is_active_admin(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = target and role = 'admin' and status = 'ACTIVO'
  );
$$;

create or replace function public.get_admin_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.profiles
  where role = 'admin' and status = 'ACTIVO';
$$;

-- Inserta una notificación para cada administrador activo.
-- security definer evita que el INSERT del instructor falle por RLS de notifications.
create or replace function public.notify_admins(message text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer;
begin
  if auth.uid() is null then
    raise exception 'No autenticado.';
  end if;

  if not public.is_staff() then
    raise exception 'No tienes permiso para notificar a los administradores.';
  end if;

  if message is null or btrim(message) = '' then
    raise exception 'El mensaje de la notificación es obligatorio.';
  end if;

  insert into public.notifications (user_id, text, date_label)
  select p.id, message, 'Ahora'
  from public.profiles p
  where p.role = 'admin' and p.status = 'ACTIVO';

  get diagnostics inserted_count = row_count;

  if inserted_count = 0 then
    raise exception 'No hay administradores activos para notificar.';
  end if;

  return inserted_count;
end;
$$;

-- Crea automáticamente la fila en public.profiles cuando se crea un usuario en auth.users.
-- Por seguridad siempre inicia con rol 'estudiante'; luego el administrador asigna el rol deseado.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id, email, name, role, phone, dni, country, nationality, address, dob, gender, status
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'name', split_part(coalesce(new.email, 'usuario'), '@', 1)),
    'estudiante',
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'dni', ''),
    coalesce(new.raw_user_meta_data->>'country', 'Ecuador'),
    coalesce(new.raw_user_meta_data->>'nationality', 'Ecuatoriana'),
    coalesce(new.raw_user_meta_data->>'address', ''),
    coalesce(new.raw_user_meta_data->>'dob', ''),
    coalesce(new.raw_user_meta_data->>'gender', 'Masculino'),
    'ACTIVO'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Evita que un usuario no administrador modifique rol/correo/cédula/estado,
-- y restringe a los administradores: no pueden modificar otros administradores ni asignar rol 'admin'.
-- También evita duplicados en nombre, cédula y teléfono.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    if not public.is_admin() then
      new.role := old.role;
      new.email := old.email;
      new.dni := old.dni;
      new.phone := old.phone;
      new.name := old.name;
      new.status := old.status;
    else
      if old.role = 'admin' and old.id <> auth.uid() then
        raise exception 'No está permitido modificar el perfil de otro usuario administrador.';
      end if;
      if new.role = 'admin' and old.role <> 'admin' then
        raise exception 'No está permitido asignar el rol de administrador.';
      end if;
      if old.id = auth.uid() then
        new.role := old.role;
        new.status := old.status;
      end if;
    end if;
  end if;
  
  -- Verificar duplicados en nombre, cédula y teléfono (solo si cambiaron)
  if new.name <> old.name then
    if exists (select 1 from public.profiles where lower(btrim(name)) = lower(btrim(new.name)) and id <> new.id) then
      raise exception 'Ya existe un usuario con este nombre completo.';
    end if;
  end if;
  
  if new.dni <> old.dni and new.dni <> '' then
    if exists (select 1 from public.profiles where dni = new.dni and id <> new.id) then
      raise exception 'Ya existe un usuario con esta cédula.';
    end if;
  end if;
  
  if new.phone <> old.phone and new.phone <> '' then
    if exists (select 1 from public.profiles where phone = new.phone and id <> new.id) then
      raise exception 'Ya existe un usuario con este número de teléfono.';
    end if;
  end if;
  
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_fields on public.profiles;
create trigger trg_protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Permite que un administrador elimine cuentas de estudiantes o instructores (nunca administradores ni a sí mismo)
create or replace function public.admin_delete_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  target_role text;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede eliminar usuarios.';
  end if;

  if target_user_id is null then
    raise exception 'ID de usuario inválido.';
  end if;

  if target_user_id = auth.uid() then
    raise exception 'No puedes eliminar tu propia cuenta.';
  end if;

  select role into target_role
  from public.profiles
  where id = target_user_id;

  if target_role is null then
    raise exception 'Usuario no encontrado.';
  end if;

  if target_role = 'admin' then
    raise exception 'No está permitido eliminar a otro usuario administrador.';
  end if;

  delete from auth.users
  where id = target_user_id;
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) Y PERMISOS DE TABLA
-- ============================================================================

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.courses to authenticated;
grant select, insert, update, delete on table public.enrollments to authenticated;
grant select, insert, update, delete on table public.notifications to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_active_admin(uuid) to authenticated;
grant execute on function public.get_admin_ids() to authenticated;
revoke execute on function public.notify_admins(text) from public, anon;
grant execute on function public.notify_admins(text) to authenticated;
revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;

-- Asegura que usuarios creados en auth.users antes de ejecutar este script tengan su fila en profiles
insert into public.profiles (id, email, name, role, status)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(u.raw_user_meta_data->>'name', split_part(coalesce(u.email, 'usuario'), '@', 1)),
  'estudiante',
  'ACTIVO'
from auth.users u
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.notifications enable row level security;

-- PROFILES
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or (public.is_admin() and role <> 'admin'))
  with check (id = auth.uid() or (public.is_admin() and role <> 'admin'));

-- COURSES
drop policy if exists "courses_select_visible" on public.courses;
create policy "courses_select_visible"
  on public.courses for select
  to authenticated
  using (status = 'PUBLICADO' or instructor_id = auth.uid() or public.is_admin());

drop policy if exists "courses_insert_staff" on public.courses;
create policy "courses_insert_staff"
  on public.courses for insert
  to authenticated
  with check (public.is_admin() or (public.is_staff() and instructor_id = auth.uid()));

drop policy if exists "courses_update_staff" on public.courses;
create policy "courses_update_staff"
  on public.courses for update
  to authenticated
  using (public.is_admin() or (public.is_staff() and instructor_id = auth.uid()))
  with check (public.is_admin() or (public.is_staff() and instructor_id = auth.uid()));

drop policy if exists "courses_delete_admin" on public.courses;
drop policy if exists "courses_delete_admin_or_own_draft" on public.courses;
create policy "courses_delete_admin_or_own_draft"
  on public.courses for delete
  to authenticated
  using (
    public.is_admin()
    or (public.is_staff() and instructor_id = auth.uid() and status = 'BORRADOR')
  );

-- ENROLLMENTS
drop policy if exists "enrollments_select_visible" on public.enrollments;
create policy "enrollments_select_visible"
  on public.enrollments for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.courses c
      where c.id = course_id and c.instructor_id = auth.uid()
    )
  );

drop policy if exists "enrollments_insert_own" on public.enrollments;
create policy "enrollments_insert_own"
  on public.enrollments for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "enrollments_update_own" on public.enrollments;
create policy "enrollments_update_own"
  on public.enrollments for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "enrollments_delete_own_or_admin" on public.enrollments;
create policy "enrollments_delete_own_or_admin"
  on public.enrollments for delete
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- NOTIFICATIONS
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "notifications_insert_authenticated" on public.notifications;
create policy "notifications_insert_authenticated"
  on public.notifications for insert
  to authenticated
  with check (
    user_id = auth.uid()
    or (public.is_staff() and public.is_active_admin(user_id))
  );

-- El administrador con la sesión abierta recibe la fila nueva sin recargar la página.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'notifications'
     ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own"
  on public.notifications for delete
  to authenticated
  using (user_id = auth.uid());

-- ============================================================================
-- STORAGE BUCKETS (VIDEOS DE LECCIONES Y ARCHIVOS DE RECURSOS)
-- ============================================================================
-- Nota: en el plan gratuito de Supabase el límite por archivo es de 50 MB.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-videos',
  'course-videos',
  true,
  52428800,
  array['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-resources',
  'course-resources',
  true,
  52428800,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/png'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "course_videos_public_read" on storage.objects;
create policy "course_videos_public_read"
  on storage.objects for select
  using (bucket_id = 'course-videos');

drop policy if exists "course_videos_staff_insert" on storage.objects;
create policy "course_videos_staff_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'course-videos' and public.is_staff());

drop policy if exists "course_videos_staff_update" on storage.objects;
create policy "course_videos_staff_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'course-videos' and public.is_staff());

drop policy if exists "course_videos_staff_delete" on storage.objects;
create policy "course_videos_staff_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'course-videos' and public.is_staff());

drop policy if exists "course_resources_public_read" on storage.objects;
create policy "course_resources_public_read"
  on storage.objects for select
  using (bucket_id = 'course-resources');

drop policy if exists "course_resources_staff_insert" on storage.objects;
create policy "course_resources_staff_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'course-resources' and public.is_staff());

drop policy if exists "course_resources_staff_update" on storage.objects;
create policy "course_resources_staff_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'course-resources' and public.is_staff());

drop policy if exists "course_resources_staff_delete" on storage.objects;
create policy "course_resources_staff_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'course-resources' and public.is_staff());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-covers',
  'course-covers',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "course_covers_public_read" on storage.objects;
create policy "course_covers_public_read"
  on storage.objects for select
  using (bucket_id = 'course-covers');

drop policy if exists "course_covers_staff_insert" on storage.objects;
create policy "course_covers_staff_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'course-covers' and public.is_staff());

drop policy if exists "course_covers_staff_update" on storage.objects;
create policy "course_covers_staff_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'course-covers' and public.is_staff());

drop policy if exists "course_covers_staff_delete" on storage.objects;
create policy "course_covers_staff_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'course-covers' and public.is_staff());

notify pgrst, 'reload schema';
