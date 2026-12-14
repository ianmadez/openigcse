-- Past-paper collections (for example classified IGCSE maths questions) are practice passages too.
alter table objective_passages drop constraint if exists objective_passages_book_category_check;
alter table objective_passages add constraint objective_passages_book_category_check
  check (book_category in ('textbooks', 'workbooks', 'notes', 'guides', 'papers', 'other'));
