-- Enable pgvector for embeddings
create extension if not exists vector;

-- Brands table
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  persona_config jsonb default '{}',
  created_at timestamptz not null default now()
);

-- Conversations table
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  user_id text not null,
  last_interactions jsonb default '[]', -- last 3-5 messages
  sentiment_trend jsonb default '[]',
  created_at timestamptz not null default now(),
  unique (brand_id, user_id)
);

-- Messages table
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_type text check (sender_type in ('user','ai','human')) not null,
  content text not null,
  language text,
  sentiment text check (sentiment in ('positive','neutral','negative')),
  emotion text check (emotion in ('joy','sadness','anger','frustration','fear','neutral')),
  processed_by text check (processed_by in ('ai','human')),
  feedback text check (feedback in ('thumbs_up','thumbs_down')),
  created_at timestamptz not null default now()
);

-- Knowledge base docs (RAG)
-- Note: ada-002 embeddings are 1536-dim; adjust if you use a different model
create table if not exists public.kb_docs (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  content text not null,
  embedding vector(1536),
  metadata jsonb default '{}',
  created_at timestamptz not null default now()
);

-- Vector index for fast similarity search (cosine)
create index if not exists kb_docs_embedding_cosine_idx
  on public.kb_docs using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- Review queue
create table if not exists public.review_queue (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  priority int default 0,
  created_at timestamptz not null default now()
);

-- Helper view: latest message per conversation
create or replace view public.conversation_latest as
select m.*
from public.messages m
join (
  select conversation_id, max(created_at) as latest
  from public.messages
  group by conversation_id
) t on t.conversation_id = m.conversation_id and t.latest = m.created_at;

-- GDPR/CCPA: delete conversation + embeddings by conversation id
create or replace function public.delete_conversation_and_related(p_conversation_id uuid)
returns void language plpgsql as $$
begin
  delete from public.messages where conversation_id = p_conversation_id;
  delete from public.review_queue where message_id in (
    select id from public.messages where conversation_id = p_conversation_id
  );
  delete from public.conversations where id = p_conversation_id;
end;
$$;

-- ===============================================
-- RLS (enable; service role bypasses automatically)
-- ===============================================
alter table public.brands enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.kb_docs enable row level security;
alter table public.review_queue enable row level security;

-- Optional read policies can be added later for authenticated users

-- ===============================================
-- RPC: Semantic KB search using pgvector
-- Accepts float4[] and casts to vector for easier client calls
-- ===============================================
create or replace function public.match_kb(
  p_brand_id uuid,
  p_query_embedding float4[],
  p_match_count int default 5
)
returns table (
  id uuid,
  content text,
  distance float4
) language sql stable as $$
  select k.id, k.content, (k.embedding <=> (p_query_embedding::vector))::float4 as distance
  from public.kb_docs k
  where k.brand_id = p_brand_id and k.embedding is not null
  order by k.embedding <=> (p_query_embedding::vector)
  limit greatest(p_match_count, 1);
$$;

-- Helpful index hint: run ANALYZE after large inserts to optimize ivfflat