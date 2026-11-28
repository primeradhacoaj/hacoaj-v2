-- Tests de resistencia (por ahora, el Yo-Yo de los juveniles).
--
-- El resultado del Yo-Yo NO es un número con decimales: "18.5" = nivel 18, pasada 5. Se guarda tal cual se anotó
-- (`resultado`) y, además, separado en nivel y pasada para poder ordenar y comparar. La pasada no se limita a 1-8:
-- se cargan los valores como vienen (hay "16.9" y "17.0" pendientes de confirmar con el técnico).
--
-- Igual que las otras mediciones: son de la PERSONA (no de la división). Permisos iguales a fuerza/pliegues/pesos:
-- se ven las de las personas visibles y se cargan/editan/borran las de las personas editables (las que están hoy
-- en las divisiones de quien carga).

create table public.resistencia_tests (
  id         uuid primary key default gen_random_uuid(),
  perfil_id  uuid not null references public.perfiles (id) on delete cascade,
  prueba     text not null default 'yoyo',
  fecha      date not null,
  resultado  text not null,          -- como se anotó, ej. "18.5"
  nivel      smallint,
  pasada     smallint,
  comentario text,
  creado_en  timestamptz not null default now(),
  unique (perfil_id, prueba, fecha),
  constraint resistencia_tests_prueba check (prueba in ('yoyo'))
);

create index resistencia_tests_perfil_id_idx on public.resistencia_tests (perfil_id);

alter table public.resistencia_tests enable row level security;

create policy "Ver mediciones propias o de las divisiones visibles"
  on public.resistencia_tests for select to authenticated
  using (perfil_id in (select private.perfiles_visibles()));
create policy "El cuerpo técnico carga mediciones de su división"
  on public.resistencia_tests for insert to authenticated
  with check ((select private.es_cuerpo_tecnico()) and perfil_id in (select private.perfiles_editables()));
create policy "El cuerpo técnico edita mediciones de su división"
  on public.resistencia_tests for update to authenticated
  using ((select private.es_cuerpo_tecnico()) and perfil_id in (select private.perfiles_editables()))
  with check ((select private.es_cuerpo_tecnico()) and perfil_id in (select private.perfiles_editables()));
create policy "El cuerpo técnico borra mediciones de su división"
  on public.resistencia_tests for delete to authenticated
  using ((select private.es_cuerpo_tecnico()) and perfil_id in (select private.perfiles_editables()));

revoke all on public.resistencia_tests from anon, authenticated;
grant select, insert, update, delete on public.resistencia_tests to authenticated;
