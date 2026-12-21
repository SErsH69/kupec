-- Цели (проекты прокачки) синхронизируются в аккаунт, как журнал.
-- Цель — сложный вложенный объект (items/fees/house), поэтому храним как jsonb.
create table if not exists goals (
  user_id uuid not null references users(id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists idx_goals_user on goals (user_id, updated_at);
