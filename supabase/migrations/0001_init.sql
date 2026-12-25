-- =====================================================================
-- Side Projects 網站：資料表、權限、即時同步
-- 使用方式：Supabase 後台 > SQL Editor，整份貼上執行一次。
--
-- 權限原則（寫在資料庫，不靠前端隱藏按鈕）：
--   1. 訪客只能「讀」標示為公開的資料
--   2. 只有登記在 site_owner 的那一個帳號能新增、修改、刪除
--   3. 工作日誌、KPI、成果報告預設不公開；Skill 永遠只有擁有者看得到
-- =====================================================================

create schema if not exists private;          -- 放內部函式，API 碰不到這個 schema

-- ---------------------------------------------------------------------
-- 1. 誰是擁有者
-- ---------------------------------------------------------------------
create table public.site_owner (
  user_id uuid primary key references auth.users (id) on delete cascade
);
create unique index site_owner_single_row on public.site_owner ((true));   -- 最多一位擁有者

create function public.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.site_owner where user_id = (select auth.uid()));
$$;

-- 在 SQL Editor 執行：select private.set_owner('你的email');
create function private.set_owner(owner_email text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(trim(owner_email));
  if uid is null then
    raise exception '找不到帳號 %，請先到 Authentication > Users 建立', owner_email;
  end if;
  delete from public.site_owner where true;
  insert into public.site_owner (user_id) values (uid);
  return '擁有者已設定為 ' || owner_email;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. 資料表
-- ---------------------------------------------------------------------
create table public.site_settings (
  id         int primary key default 1 check (id = 1),
  title      text not null default '我的 Side Projects' check (char_length(title) between 1 and 60),
  intro      text not null default '' check (char_length(intro) <= 300),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,48}$'),
  name        text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 300),
  icon        text not null default 'lucide:Box' check (char_length(icon) <= 60000),
  color       text not null default '#4b3fd1' check (color ~ '^#[0-9a-fA-F]{6}$'),
  -- links = 連結收藏頁、journal = 工作日誌、page = 自己寫的 Markdown 頁、external = 連到其他網站
  kind        text not null check (kind in ('links', 'journal', 'page', 'external')),
  url         text check (url is null or url ~* '^https?://'),
  content     text not null default '' check (char_length(content) <= 100000),
  position    double precision not null default 0,
  is_public   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (kind <> 'external' or url is not null)
);
create unique index projects_single_journal on public.projects (kind) where kind = 'journal';

create table public.link_groups (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 60),
  position   double precision not null default 0,
  is_public  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index link_groups_project on public.link_groups (project_id);

create table public.links (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.link_groups (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 120),
  url        text not null check (url ~* '^https?://' and char_length(url) <= 2000),
  note       text not null default '' check (char_length(note) <= 300),
  position   double precision not null default 0,
  is_public  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index links_group on public.links (group_id);

create table public.journal_entries (
  id         uuid primary key default gen_random_uuid(),
  entry_date date not null unique,                       -- 一天一篇
  content    text not null check (char_length(content) between 1 and 20000),
  is_public  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.kpis (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 80),
  unit       text not null default '' check (char_length(unit) <= 20),
  target     numeric not null default 100 check (target > 0),
  current    numeric not null default 0 check (current >= 0),
  due_date   date,
  note       text not null default '' check (char_length(note) <= 300),
  position   double precision not null default 0,
  is_public  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.skills (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 60),
  description  text not null default '' check (char_length(description) <= 200),
  instructions text not null check (char_length(instructions) between 1 and 8000),
  position     double precision not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 1 and 120),
  content      text not null default '' check (char_length(content) <= 100000),
  prev_content text,                                     -- 上一版，讓「復原」可以用
  skill_id     uuid references public.skills (id) on delete set null,
  period_start date,
  period_end   date,
  is_public    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 即時同步用：只記錄「哪一類資料什麼時候變動過」，不含任何內容。
-- 訪客的瀏覽器收到通知後會重新讀取，讀得到什麼仍由下面的權限規則決定。
create table public.site_pulse (
  topic      text primary key,
  changed_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. 觸發器：自動更新 updated_at、發出變動通知
-- ---------------------------------------------------------------------
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end; $$;

create function private.pulse() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.site_pulse set changed_at = clock_timestamp() where topic = tg_table_name;
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['site_settings','projects','link_groups','links','journal_entries','kpis','skills','reports']
  loop
    insert into public.site_pulse (topic) values (t);
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
    execute format('create trigger pulse after insert or update or delete on public.%I for each statement execute function private.pulse()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4. 權限（Row Level Security）
-- ---------------------------------------------------------------------
create function private.project_is_public(pid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.projects where id = pid and is_public); $$;

create function private.group_is_public(gid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.link_groups g join public.projects p on p.id = g.project_id
    where g.id = gid and g.is_public and p.is_public
  );
$$;

create function private.journal_is_public() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.projects where kind = 'journal' and is_public); $$;

-- 先全部收回，再逐項開放
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function private.project_is_public(uuid), private.group_is_public(uuid), private.journal_is_public() to anon, authenticated;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to anon, authenticated;

alter table public.site_owner enable row level security;     -- 沒有任何 policy = API 完全讀不到

do $$
declare
  t text;
  visible text;
begin
  foreach t in array array['site_settings','projects','link_groups','links','journal_entries','kpis','skills','reports','site_pulse']
  loop
    visible := case t
      when 'site_settings'   then 'true'
      when 'projects'        then 'is_public'
      when 'link_groups'     then 'is_public and private.project_is_public(project_id)'
      when 'links'           then 'is_public and private.group_is_public(group_id)'
      when 'journal_entries' then 'is_public and private.journal_is_public()'
      when 'kpis'            then 'is_public and private.journal_is_public()'
      when 'reports'         then 'is_public and private.journal_is_public()'
      when 'site_pulse'      then 'topic not in (''skills'', ''journal_entries'')'
      else 'false'                                           -- skills：只有擁有者
    end;
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('create policy "read" on public.%I for select to anon, authenticated using ((%s) or (select public.is_owner()))', t, visible);

    if t <> 'site_pulse' then
      execute format('grant insert, update, delete on public.%I to authenticated', t);
      execute format('create policy "owner insert" on public.%I for insert to authenticated with check ((select public.is_owner()))', t);
      execute format('create policy "owner update" on public.%I for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()))', t);
      execute format('create policy "owner delete" on public.%I for delete to authenticated using ((select public.is_owner()))', t);
    end if;
  end loop;
end $$;

-- 開啟即時同步（只推送 site_pulse）
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.site_pulse;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 5. 初始資料
-- ---------------------------------------------------------------------
insert into public.site_settings (title, intro) values
  ('我的 Side Projects', '把工作上重複的事做成工具。點一格進去看，空的格子留給下一個作品。');

insert into public.projects (slug, name, description, icon, color, kind, position) values
  ('links', '連結收藏', '常用網站集中在一頁，搜尋後按 Enter 就能開啟。', 'lucide:Link', '#4b3fd1', 'links', 1),
  ('journal', '工作日誌與 KPI', '每天記錄工作內容，定期整理成可以給主管看的成果。', 'lucide:NotebookPen', '#b3261e', 'journal', 2);

insert into public.skills (name, description, instructions, position) values
  ('主管一頁重點', '給主管快速看完的一頁摘要',
$s$讀者是直屬主管，閱讀時間約一分鐘。請依序輸出：
1. 「本期重點」：最多三點，每點先寫結果，再用一句話寫影響。
2. 「KPI 進度」：表格，欄位為 項目、目標、目前、達成率、說明。沒有 KPI 資料就省略整段。
3. 「進行中」：表格，欄位為 項目、目前狀態、下一步。
4. 「需要主管協助或決定」：條列。日誌沒有提到就寫「目前沒有」。$s$, 1),
  ('週報', '依專案分類的每週進度',
$s$依專案或主題分類，不要按日期流水帳排列。每個專案包含：
- 本週完成
- 遇到的問題與處理方式
- 下週計畫（只寫日誌中提到的）
最後加一段「本週小結」，不超過三句。$s$, 2),
  ('KPI 對照表', '把日誌內容對應到每個 KPI',
$s$以 KPI 為主軸。每個 KPI 一個小節，包含：
- 目標、目前數值、達成率
- 本期有貢獻的工作（附日期）
最後列出「沒有對應到 KPI 的工作」，方便我判斷要不要調整 KPI。$s$, 3),
  ('STAR 成果案例', '考核或面談用的成果故事',
$s$從日誌中挑出最多三件最有代表性的工作，每件用 STAR 架構撰寫：
情境（Situation）、任務（Task）、行動（Action）、結果（Result）。
結果盡量引用日誌裡的具體數字；日誌沒有數字時，標註「待補數據」。$s$, 4);
