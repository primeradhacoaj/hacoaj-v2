-- División "Prueba": la cuenta de prueba del club ("Primera Hacoaj", usuario `hacoaj`) sirve para que alguien nuevo
-- vea cómo es la app desde la vista de un jugador. Sus datos son inventados.
--
-- Con una división propia, las reglas de divisiones la dejan afuera sola: no está en Primera D (no entra en
-- promedios ni historiales) y ningún técnico la ve. Además:
--  · Solo el ADMINISTRADOR ve la división Prueba y a quienes están solo ahí (el técnico superior, no).
--  · Solo el administrador puede sumar o sacar gente de Prueba.
--  · Nadie de Prueba aparece en los cumpleaños ni en los avisos a "todos".

insert into public.divisiones (slug, nombre, orden) values ('prueba', 'Prueba', 99);

-- ¿Esta persona está únicamente en Prueba? (tiene filas ahí y en ninguna otra división)
create function private.es_de_prueba(p_perfil uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.division_integrantes di join public.divisiones d on d.id = di.division_id
           where di.perfil_id = p_perfil and d.slug = 'prueba')
     and not exists (
           select 1 from public.division_integrantes di join public.divisiones d on d.id = di.division_id
           where di.perfil_id = p_perfil and d.slug <> 'prueba');
$$;

revoke execute on function private.es_de_prueba(uuid) from public, anon;
grant execute on function private.es_de_prueba(uuid) to authenticated;

-- Divisiones visibles: el administrador, todas; el técnico superior, todas menos Prueba; el técnico, las suyas.
create or replace function private.divisiones_visibles()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.id
  from public.divisiones d
  where private.rol_actual()::text = 'administrador'
     or (private.rol_actual()::text = 'tecnico_superior' and d.slug <> 'prueba')
  union
  select di.division_id
  from public.division_integrantes di
  where private.rol_actual()::text = 'tecnico'
    and di.perfil_id = private.perfil_id_actual()
    and di.hasta is null;
$$;

-- Personas visibles y editables: igual que antes, pero el técnico superior no ve a quienes están solo en Prueba.
create or replace function private.perfiles_visibles()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.perfiles p where private.rol_actual()::text = 'administrador'
  union
  select p.id from public.perfiles p
  where private.rol_actual()::text = 'tecnico_superior' and not private.es_de_prueba(p.id)
  union
  select private.perfil_id_actual() where private.perfil_id_actual() is not null
  union
  select di.perfil_id
  from public.division_integrantes di
  where di.division_id in (select private.divisiones_visibles());
$$;

create or replace function private.perfiles_editables()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.perfiles p where private.rol_actual()::text = 'administrador'
  union
  select p.id from public.perfiles p
  where private.rol_actual()::text = 'tecnico_superior' and not private.es_de_prueba(p.id)
  union
  select di.perfil_id
  from public.division_integrantes di
  where di.hasta is null
    and di.division_id in (select private.divisiones_visibles());
$$;

-- Mover integrantes: en Prueba, solo el administrador.
create or replace function public.division_agregar(p_perfil uuid, p_division uuid, p_desde date default null)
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
  if (select slug from public.divisiones where id = p_division) = 'prueba' then
    perform private.exigir_administrador();
  end if;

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

create or replace function public.division_sacar(p_perfil uuid, p_division uuid, p_hasta date default null)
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
  if (select slug from public.divisiones where id = p_division) = 'prueba' then
    perform private.exigir_administrador();
  end if;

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

-- Avisos: quienes están solo en Prueba no entran en "todos" ni en la lista para elegir.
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
            when p_perfil_ids is null then p.rol = 'jugador' and p.estado = 'activo' and not private.es_de_prueba(p.id)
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
      and not private.es_de_prueba(p.id)
    group by p.id, p.nombre, p.usuario
    order by p.nombre;
end;
$$;

-- Cumpleaños: Prueba no cuenta (ni para cumplir años ni para compartir división).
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
                         join public.divisiones d on d.id = dq.division_id
                         where dq.perfil_id = q.id and dq.hasta is null
                           and dc.perfil_id = c.id and dc.hasta is null
                           and d.slug <> 'prueba'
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
        and exists (
          select 1 from public.division_integrantes dc join public.divisiones d on d.id = dc.division_id
          where dc.perfil_id = c.id and dc.hasta is null and d.slug <> 'prueba')
    ), '[]'::jsonb)
  );
end;
$$;

-- La cuenta de prueba deja Primera D y pasa a Prueba (desde el 2000, para que sus datos inventados con fechas
-- viejas queden dentro de su período). Al tener una división abierta, queda activa.
delete from public.division_integrantes
where perfil_id in (select id from public.perfiles where usuario = 'hacoaj');

insert into public.division_integrantes (perfil_id, division_id, desde)
select p.id, d.id, date '2000-01-01'
from public.perfiles p
cross join public.divisiones d
where p.usuario = 'hacoaj' and d.slug = 'prueba';
