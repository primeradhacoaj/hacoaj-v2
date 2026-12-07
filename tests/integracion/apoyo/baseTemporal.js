import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const CARPETA_MIGRACIONES = path.resolve("supabase/migrations");

// Lo mínimo que Supabase ya trae armado y las migraciones dan por hecho.
const ENTORNO_SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema extensions;
  create extension pgcrypto with schema extensions;
  grant usage on schema extensions to anon, authenticated, service_role;

  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;

  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid
  $$;

  create table auth.users (
    instance_id uuid,
    id uuid primary key,
    aud text,
    role text,
    email text unique,
    encrypted_password text,
    email_confirmed_at timestamptz,
    raw_app_meta_data jsonb,
    raw_user_meta_data jsonb,
    created_at timestamptz,
    updated_at timestamptz,
    confirmation_token text,
    recovery_token text,
    email_change_token_new text,
    email_change text,
    email_change_token_current text,
    phone_change text,
    phone_change_token text,
    reauthentication_token text,
    is_sso_user boolean default false,
    is_anonymous boolean default false,
    banned_until timestamptz
  );

  create table auth.identities (
    id uuid primary key,
    user_id uuid references auth.users (id) on delete cascade,
    provider_id text,
    provider text,
    identity_data jsonb,
    last_sign_in_at timestamptz,
    created_at timestamptz,
    updated_at timestamptz
  );

  create table auth.sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users (id) on delete cascade
  );

  create schema storage;
  grant usage on schema storage to anon, authenticated, service_role;

  create table storage.buckets (
    id text primary key,
    name text,
    public boolean,
    file_size_limit bigint,
    allowed_mime_types text[]
  );

  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text
  );
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to authenticated;
`;

// Base vacía en memoria con las migraciones reales: no se conecta a ningún servidor y desaparece al terminar.
export async function crearBaseTemporal() {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(ENTORNO_SUPABASE);
  for (const archivo of readdirSync(CARPETA_MIGRACIONES).filter((a) => a.endsWith(".sql")).sort()) {
    try {
      await db.exec(readFileSync(path.join(CARPETA_MIGRACIONES, archivo), "utf8"));
    } catch (error) {
      throw new Error(`Falló la migración ${archivo}: ${error.message}`, { cause: error });
    }
  }
  return db;
}

// Corre `accion` con los permisos de esa persona y deshace todo al terminar, para que una prueba no afecte a otra.
// authUserId null = visitante sin sesión (rol anon).
export async function comoUsuario(db, authUserId, accion) {
  let resultado;
  await db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(authUserId ? { sub: authUserId, role: "authenticated" } : { role: "anon" }),
    ]);
    await tx.exec(`set local role ${authUserId ? "authenticated" : "anon"}`);
    resultado = await accion(tx);
    await tx.rollback();
  });
  return resultado;
}
