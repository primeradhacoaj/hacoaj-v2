-- Divisiones (planteles): Primera D, 4ta AFA, 5ta AFA y 6ta AFA.
--
-- Reglas acordadas:
--  · Una persona es UNA sola (perfiles) y pertenece a una o más divisiones a la vez (division_integrantes).
--    Cada pertenencia es un período: `desde` y `hasta`. `hasta` vacío = está hoy. Sacarlo = completar `hasta`
--    (no se borra la fila: Primera necesita saber quién estuvo alguna vez para la línea de tendencia).
--    El período incluye `desde` y NO incluye `hasta` (el día en que se va ya no cuenta).
--  · En la tabla están jugadores, staff y técnicos. El técnico superior y el administrador NO: ven todo.
--  · Activo / inactivo de jugadores, staff y técnicos lo calcula la base: activo = tiene alguna división
--    abierta. Técnico superior y administrador siguen con su estado manual.
--  · Las mediciones (fuerza, pliegues, pesos) y las encuestas son de la PERSONA, no de la división.
--  · Técnico: ve a quienes están o estuvieron en sus divisiones abiertas; carga, edita y borra datos solo de
--    quienes están HOY en ellas. Técnico superior y administrador: todo. Solo ellos mueven integrantes.
--
-- Las comparaciones de rol se hacen como texto (rol::text) para no usar el valor nuevo del enum como literal.

-- ── Fecha de hoy en Argentina (el servidor está en UTC) ──────────────────────
create function private.hoy()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires')::date;
$$;

-- ── Tablas ──────────────────────────────────────────────────────────────────
create table public.divisiones (
  id        uuid primary key default gen_random_uuid(),
  slug      text not null unique,
  nombre    text not null unique,
  orden     smallint not null,
  creado_en timestamptz not null default now()
);

insert into public.divisiones (slug, nombre, orden) values
  ('primera-d', 'Primera D', 1),
  ('4ta-afa', '4ta AFA', 2),
  ('5ta-afa', '5ta AFA', 3),
  ('6ta-afa', '6ta AFA', 4);

create table public.division_integrantes (
  id          uuid primary key default gen_random_uuid(),
  perfil_id   uuid not null references public.perfiles (id) on delete cascade,
  division_id uuid not null references public.divisiones (id) on delete restrict,
  desde       date not null,
  hasta       date,
  creado_en   timestamptz not null default now(),
  constraint division_integrantes_periodo check (hasta is null or hasta >= desde)
);

-- Una sola fila ABIERTA por persona y división (puede tener varias cerradas: se fue y volvió).
create unique index division_integrantes_abierta_idx
  on public.division_integrantes (perfil_id, division_id) where hasta is null;
create index division_integrantes_perfil_idx on public.division_integrantes (perfil_id);
create index division_integrantes_division_idx on public.division_integrantes (division_id);

alter table public.divisiones enable row level security;
alter table public.division_integrantes enable row level security;

-- ── Quién es quién ──────────────────────────────────────────────────────────
-- SECURITY DEFINER: leen perfiles/division_integrantes sin pasar por sus políticas (evita la recursión).

-- Técnico, técnico superior o administrador.
create function private.es_cuerpo_tecnico()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.rol_actual()::text in ('tecnico', 'tecnico_superior', 'administrador'), false);
$$;

-- Técnico superior o administrador: ven todas las divisiones y mueven integrantes.
create function private.ve_todas_las_divisiones()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.rol_actual()::text in ('tecnico_superior', 'administrador'), false);
$$;

-- Divisiones que puede mirar quien está conectado: todas (superior/admin) o las que el técnico tiene abiertas.
create function private.divisiones_visibles()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.id from public.divisiones d where private.ve_todas_las_divisiones()
  union
  select di.division_id
  from public.division_integrantes di
  where private.rol_actual()::text = 'tecnico'
    and di.perfil_id = private.perfil_id_actual()
    and di.hasta is null;
$$;

-- Personas que puede VER: él mismo, y quienes están o estuvieron en sus divisiones visibles
-- (los que ya no están siguen sumando a la línea de tendencia; la app decide qué mostrar).
create function private.perfiles_visibles()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.perfiles p where private.ve_todas_las_divisiones()
  union
  select private.perfil_id_actual() where private.perfil_id_actual() is not null
  union
  select di.perfil_id
  from public.division_integrantes di
  where di.division_id in (select private.divisiones_visibles());
$$;

-- Personas a las que puede CARGAR, EDITAR o BORRAR datos: solo quienes están HOY en sus divisiones.
create function private.perfiles_editables()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.perfiles p where private.ve_todas_las_divisiones()
  union
  select di.perfil_id
  from public.division_integrantes di
  where di.hasta is null
    and di.division_id in (select private.divisiones_visibles());
$$;

revoke execute on function private.hoy() from public, anon;
revoke execute on function private.es_cuerpo_tecnico() from public, anon;
revoke execute on function private.ve_todas_las_divisiones() from public, anon;
revoke execute on function private.divisiones_visibles() from public, anon;
revoke execute on function private.perfiles_visibles() from public, anon;
revoke execute on function private.perfiles_editables() from public, anon;
grant execute on function private.hoy() to authenticated;
grant execute on function private.es_cuerpo_tecnico() to authenticated;
grant execute on function private.ve_todas_las_divisiones() to authenticated;
grant execute on function private.divisiones_visibles() to authenticated;
grant execute on function private.perfiles_visibles() to authenticated;
grant execute on function private.perfiles_editables() to authenticated;

create or replace function private.exigir_cuerpo_tecnico()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.es_cuerpo_tecnico() then
    raise exception 'Solo el cuerpo técnico puede hacer esto' using errcode = '42501';
  end if;
end;
$$;

create function private.exigir_superior()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.ve_todas_las_divisiones() then
    raise exception 'Solo el técnico superior o el administrador pueden hacer esto' using errcode = '42501';
  end if;
end;
$$;

-- ── Activo / inactivo automático ────────────────────────────────────────────
create function private.sincronizar_estado(p_perfil uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.perfiles p
     set estado = case
                    when exists (select 1 from public.division_integrantes di where di.perfil_id = p.id and di.hasta is null)
                      then 'activo'::public.estado_perfil
                    else 'inactivo'::public.estado_perfil
                  end
   where p.id = p_perfil
     and p.rol::text in ('jugador', 'staff', 'tecnico');
end;
$$;

create function private.al_cambiar_integrantes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform private.sincronizar_estado(old.perfil_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform private.sincronizar_estado(new.perfil_id);
  end if;
  return null;
end;
$$;

create trigger division_integrantes_estado
  after insert or update or delete on public.division_integrantes
  for each row execute function private.al_cambiar_integrantes();

revoke execute on function private.sincronizar_estado(uuid) from public, anon, authenticated;
revoke execute on function private.exigir_superior() from public, anon;
grant execute on function private.exigir_superior() to authenticated;

-- Mientras la pantalla de Jugadores no tenga el manejo de divisiones, el campo "Estado" del administrador
-- sigue funcionando: Inactivo cierra todas sus divisiones; Activo, si no tiene ninguna, lo suma a Primera D.
-- Un técnico superior o administrador no puede quedar en ninguna división.
create function private.ajustar_divisiones_por_estado(p_perfil uuid, p_estado public.estado_perfil)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol text;
begin
  select rol::text into v_rol from public.perfiles where id = p_perfil;

  if v_rol not in ('jugador', 'staff', 'tecnico') or p_estado = 'inactivo' then
    update public.division_integrantes
       set hasta = greatest(private.hoy(), desde)
     where perfil_id = p_perfil and hasta is null;
  elsif not exists (select 1 from public.division_integrantes where perfil_id = p_perfil and hasta is null) then
    insert into public.division_integrantes (perfil_id, division_id, desde)
    select p_perfil, d.id, private.hoy() from public.divisiones d where d.slug = 'primera-d';
  end if;
end;
$$;

revoke execute on function private.ajustar_divisiones_por_estado(uuid, public.estado_perfil) from public, anon, authenticated;

-- ── Mover integrantes (solo técnico superior y administrador) ───────────────
create function public.division_agregar(p_perfil uuid, p_division uuid, p_desde date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol   text;
  v_desde date := coalesce(p_desde, private.hoy());
begin
  perform private.exigir_superior();

  select rol::text into v_rol from public.perfiles where id = p_perfil;
  if not found then
    raise exception 'No se encontró a la persona' using errcode = '22023';
  end if;
  if v_rol not in ('jugador', 'staff', 'tecnico') then
    raise exception 'El técnico superior y el administrador no pertenecen a ninguna división' using errcode = '22023';
  end if;
  if not exists (select 1 from public.divisiones where id = p_division) then
    raise exception 'No existe esa división' using errcode = '22023';
  end if;
  if exists (select 1 from public.division_integrantes where perfil_id = p_perfil and division_id = p_division and hasta is null) then
    raise exception 'Ya está en esa división' using errcode = '23505';
  end if;
  if exists (select 1 from public.division_integrantes where perfil_id = p_perfil and division_id = p_division and hasta > v_desde) then
    raise exception 'La fecha de ingreso no puede ser anterior a su última salida de esa división' using errcode = '22023';
  end if;

  insert into public.division_integrantes (perfil_id, division_id, desde) values (p_perfil, p_division, v_desde);
end;
$$;

create function public.division_sacar(p_perfil uuid, p_division uuid, p_hasta date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hasta date := coalesce(p_hasta, private.hoy());
  v_desde date;
begin
  perform private.exigir_superior();

  select desde into v_desde
  from public.division_integrantes
  where perfil_id = p_perfil and division_id = p_division and hasta is null
  for update;
  if not found then
    raise exception 'No está en esa división' using errcode = '22023';
  end if;
  if v_hasta < v_desde then
    raise exception 'La fecha de salida no puede ser anterior a la de ingreso' using errcode = '22023';
  end if;

  update public.division_integrantes
     set hasta = v_hasta
   where perfil_id = p_perfil and division_id = p_division and hasta is null;
end;
$$;

revoke execute on function public.division_agregar(uuid, uuid, date) from public, anon;
revoke execute on function public.division_sacar(uuid, uuid, date) from public, anon;
grant execute on function public.division_agregar(uuid, uuid, date) to authenticated;
grant execute on function public.division_sacar(uuid, uuid, date) to authenticated;

-- ── Políticas de las tablas nuevas ──────────────────────────────────────────
create policy "Todo el club ve las divisiones"
  on public.divisiones for select to authenticated
  using (true);

create policy "Ver las pertenencias propias y las de las divisiones visibles"
  on public.division_integrantes for select to authenticated
  using (
    perfil_id = (select private.perfil_id_actual())
    or division_id in (select private.divisiones_visibles())
  );

-- Sin políticas de escritura: se escribe solo con division_agregar / division_sacar.
revoke all on public.divisiones, public.division_integrantes from anon, authenticated;
grant select on public.divisiones, public.division_integrantes to authenticated;

-- ── Perfiles ────────────────────────────────────────────────────────────────
drop policy "Ver perfil propio o, si es cuerpo técnico, todos" on public.perfiles;
create policy "Ver el perfil propio y los de las divisiones visibles"
  on public.perfiles for select to authenticated
  using (
    auth_user_id = (select auth.uid())
    or id in (select private.perfiles_visibles())
  );

-- El técnico ya no inserta perfiles directo: usa crear_jugador_en_division (más abajo), que además lo suma a
-- su división (si no, el técnico no vería al jugador que acaba de crear).
drop policy "El cuerpo técnico crea jugadores inactivos sin login" on public.perfiles;

-- ── Mediciones: ver las de personas visibles, escribir las de personas editables ─
drop policy "Ver tests de fuerza propios o, si es cuerpo técnico, todos" on public.fuerza_tests;
drop policy "El cuerpo técnico carga tests de fuerza" on public.fuerza_tests;
drop policy "El cuerpo técnico edita tests de fuerza" on public.fuerza_tests;
drop policy "El cuerpo técnico borra tests de fuerza" on public.fuerza_tests;
drop policy "Ver pliegues propios o, si es cuerpo técnico, todos" on public.pliegues;
drop policy "El cuerpo técnico carga pliegues" on public.pliegues;
drop policy "El cuerpo técnico edita pliegues" on public.pliegues;
drop policy "El cuerpo técnico borra pliegues" on public.pliegues;
drop policy "Ver pesos propios o, si es cuerpo técnico, todos" on public.pesos;
drop policy "El cuerpo técnico carga pesos" on public.pesos;
drop policy "El cuerpo técnico edita pesos" on public.pesos;
drop policy "El cuerpo técnico borra pesos" on public.pesos;

do $$
declare
  t text;
begin
  foreach t in array array['fuerza_tests', 'pliegues', 'pesos'] loop
    execute format(
      'create policy "Ver mediciones propias o de las divisiones visibles" on public.%I for select to authenticated
         using (perfil_id in (select private.perfiles_visibles()))', t);
    execute format(
      'create policy "El cuerpo técnico carga mediciones de su división" on public.%I for insert to authenticated
         with check ((select private.es_cuerpo_tecnico()) and perfil_id in (select private.perfiles_editables()))', t);
    execute format(
      'create policy "El cuerpo técnico edita mediciones de su división" on public.%I for update to authenticated
         using ((select private.es_cuerpo_tecnico()) and perfil_id in (select private.perfiles_editables()))
         with check ((select private.es_cuerpo_tecnico()) and perfil_id in (select private.perfiles_editables()))', t);
    execute format(
      'create policy "El cuerpo técnico borra mediciones de su división" on public.%I for delete to authenticated
         using ((select private.es_cuerpo_tecnico()) and perfil_id in (select private.perfiles_editables()))', t);
  end loop;
end;
$$;

-- ── Encuestas: el técnico lee las de las personas de sus divisiones ─────────
drop policy "Ver wellness propio o, si es cuerpo técnico, todos" on public.wellness;
create policy "Ver wellness propio o de las divisiones visibles"
  on public.wellness for select to authenticated
  using (perfil_id in (select private.perfiles_visibles()));

drop policy "Ver post partido propio o, si es cuerpo técnico, todos" on public.post_partido;
create policy "Ver post partido propio o de las divisiones visibles"
  on public.post_partido for select to authenticated
  using (perfil_id in (select private.perfiles_visibles()));

drop policy "Ver golpes de encuestas propias o, si es cuerpo técnico, todos" on public.post_partido_golpes;
create policy "Ver golpes de encuestas propias o de las divisiones visibles"
  on public.post_partido_golpes for select to authenticated
  using (
    exists (
      select 1 from public.post_partido pp
      where pp.id = post_partido_id
        and pp.perfil_id in (select private.perfiles_visibles())
    )
  );

-- ── Calendario: el técnico superior también es cuerpo técnico ───────────────
drop policy "El cuerpo técnico ve los eventos del calendario" on public.eventos_calendario;
drop policy "El cuerpo técnico crea eventos" on public.eventos_calendario;
drop policy "El cuerpo técnico edita eventos" on public.eventos_calendario;
drop policy "El cuerpo técnico borra eventos" on public.eventos_calendario;
create policy "El cuerpo técnico ve los eventos del calendario"
  on public.eventos_calendario for select to authenticated
  using ((select private.es_cuerpo_tecnico()));
create policy "El cuerpo técnico crea eventos"
  on public.eventos_calendario for insert to authenticated
  with check ((select private.es_cuerpo_tecnico()));
create policy "El cuerpo técnico edita eventos"
  on public.eventos_calendario for update to authenticated
  using ((select private.es_cuerpo_tecnico()))
  with check ((select private.es_cuerpo_tecnico()));
create policy "El cuerpo técnico borra eventos"
  on public.eventos_calendario for delete to authenticated
  using ((select private.es_cuerpo_tecnico()));

-- ── El técnico crea un jugador (pantalla Cargar datos) ──────────────────────
-- Queda como jugador sin login y entra a la división indicada (por defecto, Primera D), así que queda activo.
-- El técnico solo puede crearlo en una de sus divisiones.
create function public.crear_jugador_en_division(p jsonb, p_division uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre   text := regexp_replace(trim(coalesce(p ->> 'nombre', '')), '\s+', ' ', 'g');
  v_division uuid := coalesce(p_division, (select id from public.divisiones where slug = 'primera-d'));
  v_id       uuid;
begin
  perform private.exigir_cuerpo_tecnico();

  if v_division is null or v_division not in (select private.divisiones_visibles()) then
    raise exception 'No podés agregar jugadores a esa división' using errcode = '42501';
  end if;
  if v_nombre = '' then
    raise exception 'El nombre es obligatorio' using errcode = '22023';
  end if;
  if exists (select 1 from public.perfiles where private.nombre_normalizado(nombre) = private.nombre_normalizado(v_nombre)) then
    raise exception 'Ya existe un jugador con ese nombre' using errcode = '23505';
  end if;

  insert into public.perfiles (nombre, rol, estado, posicion, pierna_habil, fecha_nacimiento)
  values (
    v_nombre, 'jugador', 'inactivo',
    nullif(trim(coalesce(p ->> 'posicion', '')), ''),
    nullif(trim(coalesce(p ->> 'pierna_habil', '')), ''),
    nullif(p ->> 'fecha_nacimiento', '')::date
  )
  returning id into v_id;

  insert into public.division_integrantes (perfil_id, division_id, desde) values (v_id, v_division, private.hoy());
  return v_id;
end;
$$;

revoke execute on function public.crear_jugador_en_division(jsonb, uuid) from public, anon;
grant execute on function public.crear_jugador_en_division(jsonb, uuid) to authenticated;

-- ── Cargar partido: el perfil creado para un jugador del torneo ─────────────
-- Igual que antes, pero además le deja una fila de Primera D cerrada el mismo día (período vacío): no cuenta en
-- ningún dashboard y queda inactivo, pero el cuerpo técnico de Primera lo sigue viendo, como hasta ahora.
create or replace function private.perfil_de_jugador_torneo(p_jugador_id integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jugador public.torneo_jugadores%rowtype;
  v_nombre  text;
  v_perfil  uuid;
begin
  if private.rol_actual() is distinct from 'administrador' then
    raise exception 'Solo el administrador puede hacer esto' using errcode = '42501';
  end if;

  select * into v_jugador from public.torneo_jugadores where id = p_jugador_id;
  if not found then
    raise exception 'No existe el jugador % del torneo', p_jugador_id using errcode = '23503';
  end if;
  if v_jugador.perfil_id is not null then
    return v_jugador.perfil_id;
  end if;

  -- "APELLIDO, NOMBRE" -> "Nombre Apellido"
  v_nombre := initcap(lower(trim(split_part(v_jugador.nombre_completo, ',', 2))))
              || ' ' || initcap(lower(trim(split_part(v_jugador.nombre_completo, ',', 1))));

  select p.id
    into v_perfil
  from public.perfiles p
  where private.nombre_normalizado(p.nombre) = private.nombre_normalizado(v_nombre)
    and p.rol = 'jugador'
    and not exists (select 1 from public.torneo_jugadores t where t.perfil_id = p.id)
  limit 1;

  if v_perfil is null then
    insert into public.perfiles (nombre, rol, estado, fecha_nacimiento)
    values (v_nombre, 'jugador', 'inactivo', v_jugador.fecha_nacimiento)
    returning id into v_perfil;

    insert into public.division_integrantes (perfil_id, division_id, desde, hasta)
    select v_perfil, d.id, private.hoy(), private.hoy() from public.divisiones d where d.slug = 'primera-d';
  end if;

  update public.torneo_jugadores set perfil_id = v_perfil where id = p_jugador_id;
  return v_perfil;
end;
$$;

-- ── Agregar y editar personas (administrador): rol nuevo y divisiones ───────
create or replace function public.agregar_jugador(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre  text := regexp_replace(trim(coalesce(p ->> 'nombre', '')), '\s+', ' ', 'g');
  v_rol     public.rol_usuario := coalesce(nullif(p ->> 'rol', ''), 'jugador')::public.rol_usuario;
  v_estado  public.estado_perfil := coalesce(nullif(p ->> 'estado', ''), 'activo')::public.estado_perfil;
  v_usuario text := trim(coalesce(p ->> 'usuario', ''));
  v_clave   text := coalesce(p ->> 'contrasena', '');
  v_auth    uuid;
  v_id      uuid;
begin
  perform private.exigir_administrador();

  if v_nombre = '' then
    raise exception 'El nombre es obligatorio' using errcode = '22023';
  end if;
  if exists (select 1 from public.perfiles where private.nombre_normalizado(nombre) = private.nombre_normalizado(v_nombre)) then
    raise exception 'Ya existe una persona llamada «%». Buscala en la lista y usá Editar para darle acceso', v_nombre
      using errcode = '23505';
  end if;

  if v_rol::text = 'staff' then
    v_usuario := '';
    v_clave := '';
  elsif v_rol::text in ('tecnico', 'tecnico_superior', 'administrador') and (v_usuario = '' or v_clave = '') then
    raise exception 'Un técnico o administrador necesita usuario y contraseña' using errcode = '22023';
  elsif (v_usuario = '') <> (v_clave = '') then
    raise exception 'Para dar acceso hacen falta usuario y contraseña' using errcode = '22023';
  end if;

  if v_usuario <> '' then
    v_auth := private.crear_cuenta(v_usuario, v_clave);
    v_usuario := private.validar_usuario(v_usuario);
  else
    v_usuario := null;
  end if;

  insert into public.perfiles (auth_user_id, usuario, nombre, rol, estado, posicion, pierna_habil, fecha_nacimiento, altura)
  values (
    v_auth, v_usuario, v_nombre, v_rol, v_estado,
    nullif(trim(coalesce(p ->> 'posicion', '')), ''),
    nullif(trim(coalesce(p ->> 'pierna_habil', '')), ''),
    nullif(p ->> 'fecha_nacimiento', '')::date,
    nullif(p ->> 'altura', '')::numeric
  )
  returning id into v_id;

  perform private.ajustar_divisiones_por_estado(v_id, v_estado);
  return v_id;
end;
$$;

create or replace function public.editar_jugador(p_perfil uuid, p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v         public.perfiles%rowtype;
  v_nombre  text;
  v_rol     public.rol_usuario;
  v_estado  public.estado_perfil;
  v_usuario text := trim(coalesce(p ->> 'usuario', ''));
  v_clave   text := coalesce(p ->> 'contrasena', '');
  v_auth    uuid;
  v_nuevo_usuario text;
begin
  perform private.exigir_administrador();

  select * into v from public.perfiles where id = p_perfil for update;
  if not found then
    raise exception 'No se encontró al jugador' using errcode = '22023';
  end if;

  v_nombre := case when p ? 'nombre' then regexp_replace(trim(coalesce(p ->> 'nombre', '')), '\s+', ' ', 'g') else v.nombre end;
  v_rol    := case when p ? 'rol' then (p ->> 'rol')::public.rol_usuario else v.rol end;
  v_estado := case when p ? 'estado' then (p ->> 'estado')::public.estado_perfil else v.estado end;

  if v_nombre = '' then
    raise exception 'El nombre es obligatorio' using errcode = '22023';
  end if;
  if v_nombre is distinct from v.nombre and exists (
       select 1 from public.perfiles
       where id <> p_perfil and private.nombre_normalizado(nombre) = private.nombre_normalizado(v_nombre)) then
    raise exception 'Ya existe una persona llamada «%»', v_nombre using errcode = '23505';
  end if;

  if v.auth_user_id is not null and v.auth_user_id = (select auth.uid())
     and (v_rol is distinct from v.rol or v_estado is distinct from v.estado) then
    raise exception 'No podés cambiar tu propio rol ni tu estado' using errcode = '22023';
  end if;

  v_auth := v.auth_user_id;
  v_nuevo_usuario := v.usuario;

  if v_rol::text = 'staff' and (v_auth is not null or v_usuario <> '' or v_clave <> '') then
    raise exception 'El staff no tiene acceso a la app' using errcode = '22023';
  end if;

  if v_auth is not null then
    -- Renombrar el usuario
    if v_usuario <> '' and v_usuario is distinct from v.usuario then
      v_nuevo_usuario := private.validar_usuario(v_usuario);
      if private.usuario_en_uso(v_nuevo_usuario, p_perfil) then
        raise exception 'El usuario «%» ya está en uso', v_nuevo_usuario using errcode = '23505';
      end if;
      update auth.users set email = v_nuevo_usuario || '@hacoaj.test', updated_at = now() where id = v_auth;
      update auth.identities
         set identity_data = identity_data || jsonb_build_object('email', v_nuevo_usuario || '@hacoaj.test'),
             updated_at = now()
       where user_id = v_auth;
    end if;
    -- Restablecer la contraseña
    if v_clave <> '' then
      perform private.validar_contrasena(v_clave);
      update auth.users
         set encrypted_password = extensions.crypt(v_clave, extensions.gen_salt('bf', 10)), updated_at = now()
       where id = v_auth;
      delete from auth.sessions where user_id = v_auth;
    end if;
  elsif v_usuario <> '' or v_clave <> '' then
    -- Dar acceso a quien todavía no tiene login
    if v_usuario = '' or v_clave = '' then
      raise exception 'Para dar acceso hacen falta usuario y contraseña' using errcode = '22023';
    end if;
    v_auth := private.crear_cuenta(v_usuario, v_clave);
    v_nuevo_usuario := private.validar_usuario(v_usuario);
  end if;

  update public.perfiles set
    nombre = v_nombre,
    rol = v_rol,
    estado = v_estado,
    auth_user_id = v_auth,
    usuario = v_nuevo_usuario,
    posicion = case when p ? 'posicion' then nullif(trim(coalesce(p ->> 'posicion', '')), '') else posicion end,
    pierna_habil = case when p ? 'pierna_habil' then nullif(trim(coalesce(p ->> 'pierna_habil', '')), '') else pierna_habil end,
    fecha_nacimiento = case when p ? 'fecha_nacimiento' then nullif(p ->> 'fecha_nacimiento', '')::date else fecha_nacimiento end,
    altura = case when p ? 'altura' then nullif(p ->> 'altura', '')::numeric else altura end
  where id = p_perfil;

  if p ? 'estado' or p ? 'rol' then
    perform private.ajustar_divisiones_por_estado(p_perfil, v_estado);
  end if;
end;
$$;

-- ── Avisos push: el técnico solo le escribe a sus divisiones ────────────────
-- Con `p_perfil_ids` nulo: los jugadores ACTIVOS que puede ver. Con una lista: solo los de la lista que puede ver.
create or replace function public.push_destinatarios(p_perfil_ids uuid[] default null)
returns table (perfil_id uuid, endpoint text, p256dh text, auth text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.exigir_cuerpo_tecnico();
  return query
    select s.perfil_id, s.endpoint, s.p256dh, s.auth
    from public.push_suscripciones s
    join public.perfiles p on p.id = s.perfil_id
    where p.id in (select private.perfiles_visibles())
      and case
            when p_perfil_ids is null then p.rol = 'jugador' and p.estado = 'activo'
            else s.perfil_id = any (p_perfil_ids)
          end;
end;
$$;

create or replace function public.push_resumen_jugadores()
returns table (perfil_id uuid, nombre text, usuario text, dispositivos integer, desde timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.exigir_cuerpo_tecnico();
  return query
    select p.id, p.nombre, p.usuario, count(s.id)::integer, min(s.creada_en)
    from public.perfiles p
    left join public.push_suscripciones s on s.perfil_id = p.id
    where p.rol = 'jugador' and p.estado = 'activo' and p.auth_user_id is not null
      and p.id in (select private.perfiles_visibles())
    group by p.id, p.nombre, p.usuario
    order by p.nombre;
end;
$$;

-- ── Cumpleaños del día ──────────────────────────────────────────────────────
-- Cumplen años solo quienes están hoy en alguna división (el técnico superior y el administrador nunca: su
-- cumpleaños no le aparece a nadie). A cada cumpleañero lo avisan los dispositivos de quienes comparten alguna
-- división abierta con él, más los del técnico superior y el administrador (ven todo).
create or replace function public.tareas_cumples_pendientes(p_secreto text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoy date := private.hoy();
begin
  perform private.exigir_secreto_tareas(p_secreto);
  return jsonb_build_object(
    'fecha', v_hoy,
    'ya_hecho', exists (select 1 from private.tareas_diarias where tarea = 'cumples' and fecha = v_hoy),
    'cumpleaneros', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'nombre', c.nombre,
                 'destinos', coalesce((
                   select jsonb_agg(jsonb_build_object('perfil_id', s.perfil_id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
                   from public.push_suscripciones s
                   join public.perfiles q on q.id = s.perfil_id
                   where q.estado = 'activo'
                     and (
                       q.rol::text in ('tecnico_superior', 'administrador')
                       or exists (
                         select 1
                         from public.division_integrantes dq
                         join public.division_integrantes dc on dc.division_id = dq.division_id
                         where dq.perfil_id = q.id and dq.hasta is null
                           and dc.perfil_id = c.id and dc.hasta is null
                       )
                     )
                 ), '[]'::jsonb)
               )
               order by c.nombre
             )
      from public.perfiles c
      where c.fecha_nacimiento is not null
        and extract(month from c.fecha_nacimiento) = extract(month from v_hoy)
        and extract(day from c.fecha_nacimiento) = extract(day from v_hoy)
        and exists (select 1 from public.division_integrantes dc where dc.perfil_id = c.id and dc.hasta is null)
    ), '[]'::jsonb)
  );
end;
$$;

-- ── Carga inicial: todo lo que existe hoy es de Primera D ───────────────────
-- No se sabe desde cuándo está cada uno: todos arrancan el 2024-01-01 (antes no hay datos). Los activos quedan
-- con la fila abierta; los inactivos, cerrada hoy (así siguen sumando a la línea de tendencia, como hasta ahora).
-- Los técnicos actuales quedan como técnicos de Primera D: ven lo mismo que antes. 4ta, 5ta y 6ta, vacías.
insert into public.division_integrantes (perfil_id, division_id, desde, hasta)
select p.id, d.id, date '2024-01-01', case when p.estado = 'activo' then null else private.hoy() end
from public.perfiles p
cross join public.divisiones d
where d.slug = 'primera-d'
  and p.rol::text in ('jugador', 'staff', 'tecnico');
