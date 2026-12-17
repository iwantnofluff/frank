-- Phase 225 — whoever creates a project sets up its columns (decided
-- directly, 17 Dec 2026).
--
-- Reported directly: Oshin (a User) made a Paid Campaign planner and got
-- "new row violates row-level security policy for table custom_columns".
-- Anyone on the team can create a project, but only admins and owners can
-- add a project's own columns (custom_columns_insert: is_agency_admin), so
-- the New Project window's Columns step was refused after the project was
-- made, leaving it without its own columns (Product, Principles, TG,
-- Objective, Funnel) or its column order. Three Paid Campaign planners on
-- live were left so (15 and 17 Dec).
--
-- 1. set_up_new_project_columns: the Columns step's save, for anyone on
--    the team who can see the project, once, while it's new (never set
--    up, none of its own columns yet). Changing columns afterwards stays
--    with admins and owners, as before.
-- 2. The planners left without their columns get them, as the window
--    would have saved them from their type.
--
-- phase101's guard on a project's details (only admins change them) also
-- refused the column order for a User; it lets this one save through.

-- phase101's guard on a project's details, letting through the one save
-- set_up_new_project_columns makes, for that project, in its own
-- transaction (marked below; nobody can set the mark through the API).
create or replace function projects_details_admin_only()
returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null or is_agency_admin(new.agency_id) then
    return new;
  end if;
  if current_setting('frank.new_project_setup', true) = new.id::text
     and (new.client_id, new.archived_at, new.name, new.type, new.description, new.delivery, new.due_on, new.icon, new.default_team_user_ids)
         is not distinct from (old.client_id, old.archived_at, old.name, old.type, old.description, old.delivery, old.due_on, old.icon, old.default_team_user_ids) then
    return new;
  end if;
  if new.client_id is distinct from old.client_id then
    raise exception 'Only Owners and Admins can move a project to another client'
      using errcode = '42501';
  end if;
  if new.archived_at is distinct from old.archived_at then
    raise exception 'Only Owners and Admins can archive or restore a project'
      using errcode = '42501';
  end if;
  if (new.name, new.type, new.description, new.delivery, new.due_on, new.icon,
      new.default_hidden_columns, new.default_column_order, new.column_labels, new.default_team_user_ids)
     is distinct from (old.name, old.type, old.description, old.delivery, old.due_on, old.icon,
      old.default_hidden_columns, old.default_column_order, old.column_labels, old.default_team_user_ids) then
    raise exception 'Only Owners and Admins can change a project''s details'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

-- The window's keys for its own columns: the first name slugged, then a
-- suffix (hooks/use-create-custom-column.ts; project-type-columns.ts reads
-- the slug back to tell a type's column).
create or replace function custom_column_key(p_label text)
returns text
language sql volatile set search_path = public, extensions as $$
  select coalesce(nullif(btrim(regexp_replace(lower(p_label), '[^a-z0-9]+', '_', 'g'), '_'), ''), 'column')
    || '_' || substr(md5(random()::text || clock_timestamp()::text), 1, 8);
$$;

-- Saves a new project's columns: p_columns its own, by the window's key
-- ("new:…" → {label, type, options}); p_order and p_hidden in those keys
-- and Frank's; p_labels Frank's columns renamed. The own columns' keys in
-- the order become cx:<id>.
create or replace function set_up_new_project_columns(
  p_project_id uuid,
  p_columns jsonb,
  p_order text[],
  p_hidden text[],
  p_labels jsonb
)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  p projects;
  v_key text;
  v_spec jsonb;
  v_id uuid;
  v_pos int := 0;
  v_map jsonb := '{}'::jsonb;
begin
  if auth.uid() is null then
    raise exception 'Sign in to set up a project';
  end if;
  select * into p from projects where id = p_project_id for update;
  if not found or not (
    is_agency_staff(p.agency_id)
    and p.id in (select staff_visible_project_ids(p.agency_id))
  ) then
    raise exception 'You can''t set up this project';
  end if;
  -- Once, while it's new: afterwards its columns are the admins'.
  if p.default_column_order is not null or exists (select 1 from custom_columns where project_id = p.id) then
    raise exception 'This project''s columns are already set up';
  end if;
  if jsonb_typeof(coalesce(p_columns, '{}'::jsonb)) <> 'object' or (select count(*) from jsonb_object_keys(coalesce(p_columns, '{}'::jsonb))) > 50 then
    raise exception 'Too many columns';
  end if;

  -- Its own columns, in the order shown.
  foreach v_key in array coalesce(p_order, '{}') loop
    v_spec := p_columns -> v_key;
    continue when v_spec is null;
    if coalesce(btrim(v_spec ->> 'label'), '') = '' then
      raise exception 'A column needs a name';
    end if;
    insert into custom_columns (project_id, key, label, type, options, position)
    values (
      p.id,
      custom_column_key(v_spec ->> 'label'),
      btrim(v_spec ->> 'label'),
      (v_spec ->> 'type')::custom_column_type,
      case when jsonb_typeof(v_spec -> 'options') = 'array' then v_spec -> 'options' else null end,
      v_pos
    )
    returning id into v_id;
    v_pos := v_pos + 1;
    v_map := v_map || jsonb_build_object(v_key, 'cx:' || v_id);
  end loop;

  -- Through phase101's guard, for this project only, this transaction only.
  perform set_config('frank.new_project_setup', p.id::text, true);
  update projects
  set default_column_order = (select coalesce(array_agg(coalesce(v_map ->> k, k) order by n), '{}') from unnest(coalesce(p_order, '{}')) with ordinality as o(k, n)),
      default_hidden_columns = (select coalesce(array_agg(coalesce(v_map ->> k, k) order by n), '{}') from unnest(coalesce(p_hidden, '{}')) with ordinality as h(k, n)),
      column_labels = coalesce(p_labels, '{}'::jsonb)
  where id = p.id;

  perform set_config('frank.new_project_setup', '', true);
  return jsonb_build_object('columns', v_map);
end;
$$;

revoke all on function set_up_new_project_columns(uuid, jsonb, text[], text[], jsonb) from public, anon;
grant execute on function set_up_new_project_columns(uuid, jsonb, text[], text[], jsonb) to authenticated;
revoke all on function custom_column_key(text) from public, anon;

-- 2. The planners left without their columns: their type's own columns,
--    its order with any of Frank's it took out at the end, hidden, and
--    its renames of Frank's, as the window starts and saves them
--    (projectStart, projectColumns).
do $$
declare
  p record;
  t jsonb;
  v_key text;
  v_spec jsonb;
  v_id uuid;
  v_pos int;
  v_map jsonb;
  v_order text[];
  v_extra text[];
begin
  for p in
    select pr.id, pr.agency_id, pr.type, pr.delivery
    from projects pr
    where pr.default_column_order is null
      and pr.created_at >= '2026-12-14'
      and pr.type is not null
      and not exists (select 1 from custom_columns cc where cc.project_id = pr.id)
  loop
    select columns into t from project_types
    where agency_id = p.agency_id and name = p.type and delivery = p.delivery
    limit 1;
    continue when t is null or jsonb_typeof(t -> 'order') <> 'array';
    v_pos := 0;
    v_map := '{}'::jsonb;
    v_order := array(select jsonb_array_elements_text(t -> 'order'));
    foreach v_key in array v_order loop
      v_spec := t -> 'added' -> v_key;
      continue when v_spec is null;
      insert into custom_columns (project_id, key, label, type, options, position)
      values (p.id, custom_column_key(v_spec ->> 'label'), v_spec ->> 'label', (v_spec ->> 'type')::custom_column_type,
              case when jsonb_typeof(v_spec -> 'options') = 'array' then v_spec -> 'options' else null end, v_pos)
      returning id into v_id;
      v_pos := v_pos + 1;
      v_map := v_map || jsonb_build_object(v_key, 'cx:' || v_id);
    end loop;
    v_extra := array(
      select k from jsonb_array_elements_text(coalesce(t -> 'removed', '[]'::jsonb)) k where not (k = any (v_order))
    );
    update projects
    set default_column_order = array(select coalesce(v_map ->> k, k) from unnest(v_order || v_extra) with ordinality as o(k, n) order by n),
        default_hidden_columns = v_extra,
        column_labels = coalesce(t -> 'labels', '{}'::jsonb)
    where id = p.id;
  end loop;
end $$;
