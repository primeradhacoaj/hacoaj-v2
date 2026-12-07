-- "Agregar jugador" elige la división (decidido por el usuario el 2026-12-07).
--
-- Antes, una persona nueva Activa (jugador, staff o técnico) entraba siempre a Primera D y después había que
-- moverla desde la pestaña Divisiones. Ahora `agregar_jugador` acepta `p ->> 'division'` (id de la división):
-- si viene y la persona queda Activa, entra ahí desde hoy. Sin división, se mantiene el comportamiento anterior
-- (Primera D, vía private.ajustar_divisiones_por_estado). Igual que antes, solo el administrador.

create or replace function public.agregar_jugador(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre   text := regexp_replace(trim(coalesce(p ->> 'nombre', '')), '\s+', ' ', 'g');
  v_rol      public.rol_usuario := coalesce(nullif(p ->> 'rol', ''), 'jugador')::public.rol_usuario;
  v_estado   public.estado_perfil := coalesce(nullif(p ->> 'estado', ''), 'activo')::public.estado_perfil;
  v_usuario  text := trim(coalesce(p ->> 'usuario', ''));
  v_clave    text := coalesce(p ->> 'contrasena', '');
  v_division uuid := nullif(p ->> 'division', '')::uuid;
  v_auth     uuid;
  v_id       uuid;
begin
  perform private.exigir_administrador();

  if v_nombre = '' then
    raise exception 'El nombre es obligatorio' using errcode = '22023';
  end if;
  if exists (select 1 from public.perfiles where private.nombre_normalizado(nombre) = private.nombre_normalizado(v_nombre)) then
    raise exception 'Ya existe una persona llamada «%». Buscala en la lista y usá Editar para darle acceso', v_nombre
      using errcode = '23505';
  end if;
  if v_division is not null and not exists (select 1 from public.divisiones where id = v_division) then
    raise exception 'La división elegida no existe' using errcode = '22023';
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

  -- Con división elegida, entra ahí; ajustar_divisiones_por_estado ve la fila abierta y no la suma a Primera D.
  if v_division is not null and v_estado = 'activo' and v_rol::text in ('jugador', 'staff', 'tecnico') then
    insert into public.division_integrantes (perfil_id, division_id, desde)
    values (v_id, v_division, private.hoy());
  end if;

  perform private.ajustar_divisiones_por_estado(v_id, v_estado);
  return v_id;
end;
$$;
