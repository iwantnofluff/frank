-- Phase 202 — only a view's maker saves over it.
--
-- Decided directly (7 Dec 2026): someone changing another person's view
-- saves it as a new view of their own; nobody but its maker, Owners
-- included (decided directly), saves its columns, widths or filters over
-- it. Its name stays phase201's: its maker or an Owner.

create or replace function calendar_views_layout_guard()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  if auth.uid() is not null
    and old.created_by <> auth.uid()
    and (
      new.column_order is distinct from old.column_order
      or new.hidden_columns is distinct from old.hidden_columns
      or new.column_widths is distinct from old.column_widths
      or new.filters is distinct from old.filters
      or new.project_id is distinct from old.project_id
    ) then
    raise exception 'Only the view''s maker can save over it. Save it as a new view instead.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger calendar_views_layout_guard
  before update on calendar_views
  for each row execute function calendar_views_layout_guard();
