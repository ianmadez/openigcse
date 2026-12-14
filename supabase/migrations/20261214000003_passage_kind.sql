-- Textbook exercises are worth keeping: a passage is either teaching text for the Read step or exercises and
-- end-of-chapter questions for the Try step. The same pages can appear once as each kind.
alter table objective_passages add column if not exists kind text not null default 'read'
  check (kind in ('read', 'practice'));

do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.objective_passages'::regclass and contype = 'u'
              and conname <> 'objective_passages_unique_page'
  loop
    execute format('alter table objective_passages drop constraint %I', c.conname);
  end loop;
end $$;
alter table objective_passages drop constraint if exists objective_passages_unique_page;
alter table objective_passages add constraint objective_passages_unique_page
  unique (household_id, objective_id, kind, book_sha256, page_start);

drop index if exists objective_passages_lookup;
create index if not exists objective_passages_lookup
  on objective_passages (household_id, objective_id, kind, status, rank);
