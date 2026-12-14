-- Feature 4 (teaching plan): a parent adds a book from the app. The browser extracts each page's text (and OCRs
-- scanned pages), sends the text here, and match_library_book() attaches the best pages to the subject's lessons as
-- suggested passages. Nothing already there changes: pinned or hidden passages are left alone, and removing a book
-- removes only its own rows. Household-scoped; only household staff (parents) write.

create table if not exists library_books (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  sha256 text not null,
  title text not null,
  subject_code text not null,
  category text not null default 'textbooks' check (category in ('textbooks', 'workbooks', 'notes', 'guides', 'papers', 'other')),
  page_count int not null default 0,
  status text not null default 'uploading' check (status in ('uploading', 'matching', 'ready', 'failed')),
  passages int not null default 0,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (household_id, sha256)
);

create table if not exists library_pages (
  id bigint generated always as identity primary key,
  household_id uuid not null references households (id) on delete cascade,
  book_id uuid not null references library_books (id) on delete cascade,
  page int not null,
  heading text,
  body text not null,
  tsv tsvector generated always as (
    setweight(to_tsvector('english', coalesce(heading, '')), 'A') || setweight(to_tsvector('english', body), 'B')
  ) stored,
  unique (book_id, page)
);

create index if not exists library_pages_tsv on library_pages using gin (tsv);
create index if not exists library_pages_book on library_pages (book_id, page);

alter table library_books enable row level security;
alter table library_pages enable row level security;

drop policy if exists library_books_select on library_books;
create policy library_books_select on library_books for select to authenticated
  using (household_id = public.current_household_id());
drop policy if exists library_books_write on library_books;
create policy library_books_write on library_books for all to authenticated
  using (household_id = public.current_household_id() and public.is_household_staff())
  with check (household_id = public.current_household_id() and public.is_household_staff());

drop policy if exists library_pages_access on library_pages;
create policy library_pages_access on library_pages for all to authenticated
  using (household_id = public.current_household_id() and public.is_household_staff())
  with check (household_id = public.current_household_id() and public.is_household_staff());

-- Parents may upload page images for their household into the private library bucket.
drop policy if exists library_insert on storage.objects;
create policy library_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'library'
    and (storage.foldername(name))[1] = public.current_household_id()::text
    and public.is_household_staff()
  );

-- Removing a book removes only its own passages and pages.
create or replace function public.remove_library_book(p_book uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_sha text;
begin
  if not public.is_household_staff() then
    raise exception 'Only a parent can remove a book.' using errcode = '42501';
  end if;
  select sha256 into v_sha from library_books where id = p_book and household_id = public.current_household_id();
  if v_sha is null then raise exception 'That book is not in your library.' using errcode = 'P0002'; end if;
  delete from objective_passages where household_id = public.current_household_id() and book_sha256 = v_sha;
  delete from library_books where id = p_book;
end;
$$;

-- Rank the book's pages for every objective of its subject and attach the best as suggested passages. Same idea as
-- scripts/library-match.py: weighted full-text rank, neighbouring pages merged (max 4), exercise pages kept as
-- practice. Runs as definer because learners never insert passages; the caller must be a parent of the household.
create or replace function public.match_library_book(p_book uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_book library_books%rowtype;
  v_obj record;
  v_query tsquery;
  v_hit record;
  v_count int := 0;
  v_rank int;
begin
  if not public.is_household_staff() then
    raise exception 'Only a parent can add a book.' using errcode = '42501';
  end if;
  select * into v_book from library_books where id = p_book and household_id = public.current_household_id();
  if not found then raise exception 'That book is not in your library.' using errcode = 'P0002'; end if;
  update library_books set status = 'matching' where id = p_book;

  for v_obj in
    select lo.id, lo.official_description, coalesce(lo.supplement_text, '') as extra, t.name as topic
      from learning_objectives lo
      join topics t on t.id = lo.topic_id
      join syllabus_versions sv on sv.id = t.syllabus_version_id
      join subjects s on s.id = sv.subject_id
     where s.subject_code = v_book.subject_code and lo.retired_at is null
  loop
    select to_tsquery('english', string_agg(lexeme, ' | '))
      into v_query
      from unnest(to_tsvector('english', v_obj.official_description || ' ' || v_obj.extra || ' ' || v_obj.topic));
    continue when v_query is null;

    v_rank := (select count(*) from objective_passages where objective_id = v_obj.id and household_id = v_book.household_id);
    for v_hit in
      with ranked as (
        select lp.page, lp.heading, lp.body,
               ts_rank_cd(lp.tsv, v_query) as score,
               case when coalesce(lp.heading, '') ~* '(exercise|question|review|practice|test yourself|activity)'
                    then 'practice' else 'read' end as kind
          from library_pages lp
         where lp.book_id = p_book and lp.tsv @@ v_query
         order by score desc
         limit 6
      ),
      grouped as (
        select *, page - row_number() over (partition by kind order by page) as grp from ranked
      ),
      passages as (
        select kind, min(page) as page_start, least(max(page), min(page) + 3) as page_end,
               (array_agg(heading order by score desc))[1] as heading,
               string_agg('[p' || page || E']\n' || body, E'\n\n' order by page) as excerpt,
               sum(score) as score
          from grouped group by kind, grp
      )
      select * from passages where score > 0.05 order by score desc limit 3
    loop
      insert into objective_passages (household_id, objective_id, book_sha256, book_title, book_category, kind,
                                      page_start, page_end, heading, excerpt, rank, score, status)
      values (v_book.household_id, v_obj.id, v_book.sha256, v_book.title, v_book.category, v_hit.kind,
              v_hit.page_start, v_hit.page_end, v_hit.heading, left(v_hit.excerpt, 12000), v_rank, v_hit.score, 'suggested')
      on conflict (household_id, objective_id, kind, book_sha256, page_start) do nothing;
      v_rank := v_rank + 1;
      v_count := v_count + 1;
    end loop;
  end loop;

  update library_books set status = 'ready', passages = v_count where id = p_book;
  return v_count;
end;
$$;

revoke all on function public.match_library_book(uuid) from public, anon;
revoke all on function public.remove_library_book(uuid) from public, anon;
grant execute on function public.match_library_book(uuid) to authenticated;
grant execute on function public.remove_library_book(uuid) to authenticated;

-- One row per book the household's lessons draw on (bulk library and uploads), for /parent/library.
create or replace function public.library_overview()
returns table (book_sha256 text, book_title text, book_category text, subject_code text, passages bigint, lessons bigint, has_images boolean)
language sql
stable
security invoker
set search_path = public
as $$
  select op.book_sha256,
         min(op.book_title),
         min(op.book_category),
         split_part(min(lo.objective_code), '-', 2),
         count(*),
         count(distinct op.objective_id),
         bool_or(op.has_page_images)
    from objective_passages op
    join learning_objectives lo on lo.id = op.objective_id
   where op.household_id = public.current_household_id()
   group by op.book_sha256
   order by 4, 6 desc;
$$;

grant execute on function public.library_overview() to authenticated;
