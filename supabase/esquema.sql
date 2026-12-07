-- =====================================================================
-- Arena de luchadores · esquema de Supabase
-- Pégalo entero en  Supabase → SQL Editor → New query → Run.
-- Se puede volver a ejecutar: borra y recrea las funciones y las semillas.
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- perfiles (uno por cuenta) ----------
create table if not exists public.perfiles (
  id               uuid primary key references auth.users on delete cascade,
  usuario          text unique not null check (usuario ~ '^[a-z0-9_-]{3,20}$'),
  color            text not null default '#c8283c' check (color ~ '^#[0-9a-f]{6}$'),
  fuerza           int  not null default 0,
  vida             int  not null default 0,
  velocidad        int  not null default 0,
  defensa          int  not null default 0,
  puntos           int  not null default 0,
  gastados         int  not null default 0,
  flags            text[] not null default '{}',
  victorias        int  not null default 0,
  derrotas         int  not null default 0,
  victorias_online int  not null default 0,
  torneos          int  not null default 0,
  creado           timestamptz not null default now()
);
alter table public.perfiles enable row level security;
drop policy if exists "perfiles visibles" on public.perfiles;
create policy "perfiles visibles" on public.perfiles for select to authenticated using (true);
-- Nadie escribe directamente: todo pasa por las funciones de abajo.
revoke insert, update, delete on public.perfiles from anon, authenticated;

-- crear el perfil al registrarse (el usuario viene en los metadatos)
create or replace function public.nuevo_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, usuario) values (new.id, lower(new.raw_user_meta_data->>'usuario'));
  return new;
end $$;
drop trigger if exists al_registrarse on auth.users;
create trigger al_registrarse after insert on auth.users for each row execute function public.nuevo_perfil();

-- ---------- retos: solo el servidor ve los hashes ----------
create table if not exists public.retos (
  id     text primary key,
  hashes text[] not null,
  puntos int not null default 100
);
alter table public.retos enable row level security;   -- sin políticas: invisible desde la web
insert into public.retos (id, hashes) values
  ('t4c-01', array['4ffd127c5734f63f12f7021c59f27ee79485d3966180ddb3443734de5fd66208']),
  ('t4c-02', array['fc96df76fad298a7c6d5725f34366ecde4c61c26311fc82d9accd9d5cbf7e506']),
  ('t4c-04', array['28a717c9bbf61851ab094652f02a82f513804ac37d89a994a2dcf1fbfb920e2c']),
  ('t4c-07', array['d0db43e4b7efa8fcef7e780a9a24e29918972dec6b467dd940e600b1f58c3dcb']),
  ('t4c-08', array['1a0057a51e66601c9afc444a2bffd8b515cb92412c7824ca3acd7e5cc64a2b6c','29580b727806451cc123a2f99bcd75937c95ee4c6fc1959c6242e5fec8d0f356']),
  ('t4c-10', array['80a2dc20a0fa723eefbb750c134e48b6b7b4b53917a5128dcf3b1615a28818fc','d75fe844690f5fcb20ba6e2ca9b1107003132c23892c69b3d764bd120fc109e4']),
  ('t4c-13', array['3e1716db0a36a580fd52e3a75eab839b564ee4eac731df5dc8dcb1f5f174f0ce']),
  ('t4c-16', array['976ad5eba3eda3954b20e1caf373fce4e45595d6c580827f2d65b63dc494de2b']),
  ('t4c-17', array['c15981fcfafae34ae02c1a80a15ea73da10a62d7eec60017e36fdd395febecd7']),
  ('t4c-18', array['a4f06710bdf3327f5865ade28c7cfb2184733a8edd118d32f6e197b79038d112']),
  ('rap-01', array['5b93cd4190a928cdd5fbaf47ec0774ca0dd0af9800ca44a966717be764200c02']),
  ('rap-02', array['d29985513a5901cf2503af20fdab3af3503a357f69b771cf60604f9e809cd037']),
  ('rap-03', array['854e6c59d28e5a5e00336e309018e6de635e1d78a77bad69ed916714d7f1b2b4']),
  ('rap-04', array['17e2a81899a72ffb21c9fb231f95aa15461d5a8c782e39352d7e6768e3b75490'])
on conflict (id) do update set hashes = excluded.hashes;

-- ---------- amistades ----------
create table if not exists public.amistades (
  id       bigint generated always as identity primary key,
  de       uuid not null references public.perfiles on delete cascade,
  para     uuid not null references public.perfiles on delete cascade,
  aceptada boolean not null default false,
  creado   timestamptz not null default now(),
  unique (de, para),
  check (de <> para)
);
alter table public.amistades enable row level security;
drop policy if exists "ver mis amistades" on public.amistades;
create policy "ver mis amistades" on public.amistades for select to authenticated using (auth.uid() in (de, para));
drop policy if exists "borrar mis amistades" on public.amistades;
create policy "borrar mis amistades" on public.amistades for delete to authenticated using (auth.uid() in (de, para));
revoke insert, update on public.amistades from anon, authenticated;

-- ---------- funciones (la web solo puede hacer esto) ----------
-- comprueba la flag en el servidor y da los puntos una sola vez
create or replace function public.reclamar_flag(p_reto text, p_flag text) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare r public.retos; f text := btrim(p_flag); h text; hu text;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  select * into r from public.retos where id = p_reto;
  if not found then raise exception 'Reto desconocido'; end if;
  h  := encode(digest(convert_to(f, 'UTF8'), 'sha256'), 'hex');
  hu := encode(digest(convert_to(upper(f), 'UTF8'), 'sha256'), 'hex');
  if not (h = any(r.hashes) or hu = any(r.hashes)) then raise exception 'Flag incorrecta'; end if;
  update public.perfiles set flags = array_append(flags, p_reto), puntos = puntos + r.puntos
   where id = auth.uid() and not (p_reto = any(flags));
  if found then return r.puntos; end if;
  return 0;
end $$;

create or replace function public.mejorar(p_stat text) returns void
language plpgsql security definer set search_path = public as $$
declare p public.perfiles; nivel int; coste int;
begin
  select * into p from public.perfiles where id = auth.uid() for update;
  if not found then raise exception 'Inicia sesión'; end if;
  nivel := case p_stat when 'fuerza' then p.fuerza when 'vida' then p.vida when 'velocidad' then p.velocidad when 'defensa' then p.defensa else null end;
  if nivel is null then raise exception 'Atributo desconocido'; end if;
  if nivel >= 10 then raise exception 'Ya está al máximo'; end if;
  coste := 50 + nivel * 25;
  if p.puntos - p.gastados < coste then raise exception 'No tienes puntos suficientes'; end if;
  update public.perfiles set gastados = gastados + coste,
    fuerza = fuerza + (p_stat = 'fuerza')::int, vida = vida + (p_stat = 'vida')::int,
    velocidad = velocidad + (p_stat = 'velocidad')::int, defensa = defensa + (p_stat = 'defensa')::int
   where id = auth.uid();
end $$;

create or replace function public.poner_color(p_color text) returns void
language sql security definer set search_path = public as $$
  update public.perfiles set color = lower(p_color) where id = auth.uid() and lower(p_color) ~ '^#[0-9a-f]{6}$';
$$;

create or replace function public.registrar_combate(p_gana boolean, p_online boolean) returns void
language sql security definer set search_path = public as $$
  update public.perfiles set
    victorias = victorias + p_gana::int, derrotas = derrotas + (not p_gana)::int,
    victorias_online = victorias_online + (p_gana and p_online)::int
   where id = auth.uid();
$$;

create or replace function public.ganar_torneo() returns void
language sql security definer set search_path = public as $$
  update public.perfiles set torneos = torneos + 1 where id = auth.uid();
$$;

-- amistades: pedir por nombre de usuario, aceptar o rechazar
create or replace function public.pedir_amistad(p_usuario text) returns void
language plpgsql security definer set search_path = public as $$
declare otro uuid;
begin
  select id into otro from public.perfiles where usuario = lower(btrim(p_usuario));
  if otro is null then raise exception 'No existe ese usuario'; end if;
  if otro = auth.uid() then raise exception 'No puedes añadirte a ti mismo'; end if;
  -- si él ya me lo había pedido, queda aceptada
  update public.amistades set aceptada = true where de = otro and para = auth.uid();
  if found then return; end if;
  insert into public.amistades (de, para) values (auth.uid(), otro) on conflict do nothing;
end $$;

create or replace function public.aceptar_amistad(p_id bigint) returns void
language sql security definer set search_path = public as $$
  update public.amistades set aceptada = true where id = p_id and para = auth.uid();
$$;

revoke execute on function public.reclamar_flag(text, text), public.mejorar(text), public.poner_color(text),
  public.registrar_combate(boolean, boolean), public.ganar_torneo(), public.pedir_amistad(text),
  public.aceptar_amistad(bigint) from public, anon;
grant execute on function public.reclamar_flag(text, text), public.mejorar(text), public.poner_color(text),
  public.registrar_combate(boolean, boolean), public.ganar_torneo(), public.pedir_amistad(text),
  public.aceptar_amistad(bigint) to authenticated;
