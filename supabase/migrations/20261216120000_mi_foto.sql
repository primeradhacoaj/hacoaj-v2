-- Cada persona con login puede cambiar o sacar SU foto de perfil (antes solo el administrador).
--
-- Las fotos propias van a una carpeta por persona dentro del bucket `avatares`: `propias/<id del perfil>/<aleatorio>.jpg`.
-- El nombre sigue siendo aleatorio (la URL no se adivina, como las que sube el administrador).
--
-- Quién puede qué en Storage (además de las políticas del administrador, que siguen igual):
--   · subir, ver y borrar archivos solo dentro de su propia carpeta.
-- La foto que se muestra (`perfiles.foto_path`) la cambia la función `cambiar_mi_foto`, que solo acepta un archivo de
-- su carpeta que ya exista (o null para sacarla) y devuelve la foto anterior para que la app la borre si es de su
-- carpeta. Una foto anterior subida por el administrador (fuera de la carpeta) queda guardada sin usar: son archivos
-- chicos (≤ 400 px) y el administrador la puede borrar.

create policy "Cada uno sube fotos a su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatares'
    and name like 'propias/' || (select private.perfil_id_actual())::text || '/%'
  );

create policy "Cada uno ve los archivos de su carpeta de fotos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatares'
    and name like 'propias/' || (select private.perfil_id_actual())::text || '/%'
  );

create policy "Cada uno borra fotos de su carpeta"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatares'
    and name like 'propias/' || (select private.perfil_id_actual())::text || '/%'
  );

-- Deja `p_path` como foto de quien llama (null = sin foto). Devuelve la ruta de la foto anterior (o null).
create function public.cambiar_mi_foto(p_path text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id       uuid := private.perfil_id_actual();
  v_anterior text;
begin
  if v_id is null then
    raise exception 'Tenés que iniciar sesión' using errcode = '42501';
  end if;

  if p_path is not null then
    if p_path not like 'propias/' || v_id::text || '/%' or p_path like '%..%' then
      raise exception 'Esa foto no es tuya' using errcode = '42501';
    end if;
    if not exists (select 1 from storage.objects where bucket_id = 'avatares' and name = p_path) then
      raise exception 'No se encontró la foto subida' using errcode = '22023';
    end if;
  end if;

  select foto_path into v_anterior from public.perfiles where id = v_id for update;
  update public.perfiles set foto_path = p_path where id = v_id;
  return v_anterior;
end;
$$;

revoke execute on function public.cambiar_mi_foto(text) from public, anon;
grant execute on function public.cambiar_mi_foto(text) to authenticated;
