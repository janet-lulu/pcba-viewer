-- 在 Supabase Dashboard > SQL Editor 貼上執行
create table if not exists public.shape_sets (
  model_id   text primary key,
  shapes     jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 只允許伺服器端 service key 存取（service key 會繞過 RLS）；前端不直接連資料庫
alter table public.shape_sets enable row level security;
