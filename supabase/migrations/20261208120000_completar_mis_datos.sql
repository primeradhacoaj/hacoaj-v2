-- Formulario "Completá tus datos" del jugador (decidido por el usuario el 2026-12-08).
--
-- A cualquier jugador al que le falte la fecha de nacimiento, la posición o la pierna hábil, la app le muestra un
-- formulario antes de dejarlo seguir. El jugador no puede editar `perfiles` (solo el administrador), así que lo
-- guarda esta función, que:
--   · solo toca el perfil de quien llama (private.perfil_id_actual());
--   · solo completa lo que FALTA: lo que ya cargó el administrador o el DT no se pisa;
--   · valida: posición ∈ {Arquero, Central, Lateral, Volante, Delantero}, pierna ∈ {Derecha, Izquierda},
--     fecha de nacimiento entre 1950-01-01 y hace 8 años. El año 1900 es "desconocido" y cuenta como faltante.

create function public.completar_mis_datos(p_fecha_nacimiento date, p_posicion text, p_pierna_habil text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v           public.perfiles%rowtype;
  v_falta_fn  boolean;
  v_falta_pos boolean;
  v_falta_pie boolean;
begin
  select * into v from public.perfiles where id = private.perfil_id_actual() for update;
  if not found then
    raise exception 'Tenés que iniciar sesión' using errcode = '42501';
  end if;
  if v.rol::text <> 'jugador' then
    raise exception 'Este formulario es solo para jugadores' using errcode = '42501';
  end if;

  v_falta_fn  := v.fecha_nacimiento is null or v.fecha_nacimiento < date '1901-01-01';
  v_falta_pos := v.posicion is null;
  v_falta_pie := v.pierna_habil is null;

  if v_falta_fn then
    if p_fecha_nacimiento is null then
      raise exception 'Falta la fecha de nacimiento' using errcode = '22023';
    end if;
    if p_fecha_nacimiento < date '1950-01-01' or p_fecha_nacimiento > (private.hoy() - interval '8 years')::date then
      raise exception 'La fecha de nacimiento no es válida' using errcode = '22023';
    end if;
  end if;
  if v_falta_pos and (p_posicion is null or p_posicion not in ('Arquero', 'Central', 'Lateral', 'Volante', 'Delantero')) then
    raise exception 'Elegí una posición' using errcode = '22023';
  end if;
  if v_falta_pie and (p_pierna_habil is null or p_pierna_habil not in ('Derecha', 'Izquierda')) then
    raise exception 'Elegí tu pierna hábil' using errcode = '22023';
  end if;

  update public.perfiles set
    fecha_nacimiento = case when v_falta_fn then p_fecha_nacimiento else fecha_nacimiento end,
    posicion         = case when v_falta_pos then p_posicion else posicion end,
    pierna_habil     = case when v_falta_pie then p_pierna_habil else pierna_habil end
  where id = v.id;
end;
$$;

revoke execute on function public.completar_mis_datos(date, text, text) from public, anon;
grant execute on function public.completar_mis_datos(date, text, text) to authenticated;
