-- Bloquear el acceso a la app de una persona sin borrarla (decidido por el usuario el 2026-12-07).
--
-- "Activo / Inactivo" dice si la persona está en algún plantel (lo calcula la base con sus divisiones).
-- Poder entrar a la app es otra cosa: un chico que se va a otro club queda Inactivo Y sin acceso, pero
-- su perfil y sus datos se conservan (Primera D los usa para la línea de tendencia) y se puede volver a
-- habilitar con el mismo usuario y contraseña.
--
-- Qué hace el bloqueo:
--   1. Supabase Auth rechaza el login y el refresco de la sesión (`auth.users.banned_until`).
--   2. Se cierran sus sesiones abiertas y se borran sus dispositivos de avisos push.
--   3. `private.rol_actual()` y `private.perfil_id_actual()` dejan de reconocerlo, así que la RLS no le
--      entrega nada aunque todavía tenga un token válido (dura hasta 1 hora).

alter table public.perfiles add column acceso_bloqueado boolean not null default false;

comment on column public.perfiles.acceso_bloqueado is
  'true = no puede entrar a la app (cuenta bloqueada en Auth). Independiente de estado/divisiones. Se cambia con cambiar_acceso().';

-- ── Ayudantes de la RLS: una cuenta bloqueada no tiene rol ni perfil ─────────
create or replace function private.rol_actual()
returns public.rol_usuario
language sql
stable
security definer
set search_path = ''
as $$
  select p.rol
  from public.perfiles p
  where p.auth_user_id = (select auth.uid())
    and not p.acceso_bloqueado
  limit 1;
$$;

create or replace function private.perfil_id_actual()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.perfiles p
  where p.auth_user_id = (select auth.uid())
    and not p.acceso_bloqueado
  limit 1;
$$;

-- ── Sincronizar con Supabase Auth ───────────────────────────────────────────
-- Corre ante cualquier cambio de acceso_bloqueado (por cambiar_acceso o un UPDATE directo del
-- administrador) y cuando una persona bloqueada recibe una cuenta nueva.
create function private.sincronizar_acceso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.acceso_bloqueado and new.auth_user_id is not null and new.auth_user_id = (select auth.uid()) then
    raise exception 'No podés quitarte el acceso a vos mismo' using errcode = '22023';
  end if;

  if new.auth_user_id is not null then
    update auth.users
       set banned_until = case when new.acceso_bloqueado then now() + interval '100 years' else null end,
           updated_at = now()
     where id = new.auth_user_id;
    if new.acceso_bloqueado then
      delete from auth.sessions where user_id = new.auth_user_id;
    end if;
  end if;

  if new.acceso_bloqueado then
    delete from public.push_suscripciones where perfil_id = new.id;
  end if;

  return new;
end;
$$;

revoke execute on function private.sincronizar_acceso() from public, anon, authenticated;

create trigger perfiles_acceso
  after update of acceso_bloqueado, auth_user_id on public.perfiles
  for each row
  when (new.acceso_bloqueado is distinct from old.acceso_bloqueado
        or (new.acceso_bloqueado and new.auth_user_id is distinct from old.auth_user_id))
  execute function private.sincronizar_acceso();

-- ── Función para la pantalla (solo administrador) ───────────────────────────
create function public.cambiar_acceso(p_perfil uuid, p_habilitado boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.perfiles%rowtype;
begin
  perform private.exigir_administrador();

  if p_habilitado is null then
    raise exception 'Falta indicar si puede entrar' using errcode = '22023';
  end if;

  select * into v from public.perfiles where id = p_perfil for update;
  if not found then
    raise exception 'No se encontró a la persona' using errcode = '22023';
  end if;
  if v.auth_user_id is null then
    raise exception 'Esta persona no tiene usuario para entrar a la app' using errcode = '22023';
  end if;
  if v.auth_user_id = (select auth.uid()) then
    raise exception 'No podés quitarte el acceso a vos mismo' using errcode = '22023';
  end if;

  update public.perfiles set acceso_bloqueado = not p_habilitado where id = p_perfil;
end;
$$;

revoke execute on function public.cambiar_acceso(uuid, boolean) from public, anon;
grant execute on function public.cambiar_acceso(uuid, boolean) to authenticated;
