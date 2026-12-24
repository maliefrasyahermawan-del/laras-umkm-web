create table if not exists users (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  pass text not null,
  fails int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user on sessions(user_id);
-- Satu buku usaha per akun. rev naik setiap simpan, supaya dua perangkat tidak saling menimpa.
create table if not exists books (
  user_id bigint primary key references users(id) on delete cascade,
  data jsonb not null,
  rev int not null default 1,
  updated_at timestamptz not null default now()
);
-- Pemakaian AI dan bot bawaan per hari. kunci berisi hash alamat pengunjung, bukan alamatnya.
create table if not exists kuota (
  kunci text not null,
  hari date not null default current_date,
  n int not null default 1,
  primary key (kunci, hari)
);
