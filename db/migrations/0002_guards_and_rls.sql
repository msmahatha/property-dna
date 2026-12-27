-- Behaviour the application must not be able to get wrong.

create function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  for t in select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'updated_at' loop
    execute format('create trigger %I before update on %I for each row execute function touch_updated_at()', 'touch_' || t, t);
  end loop;
end $$;

-- Demo and production data can never share a database: the mode is stamped on first start,
-- and rows whose is_demo flag disagrees with it are rejected.
create function enforce_mode() returns trigger language plpgsql as $$
declare m text;
begin
  select value #>> '{}' into m from app_settings where key = 'mode';
  if m is null then raise exception 'APP_MODE has not been stamped on this database'; end if;
  if new.is_demo is distinct from (m = 'demo') then
    raise exception 'Demo/production mismatch on %: database is in % mode', tg_table_name, m;
  end if;
  return new;
end $$;

do $$ declare t text; begin
  for t in select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'is_demo' loop
    execute format('create trigger %I before insert or update on %I for each row execute function enforce_mode()', 'mode_' || t, t);
  end loop;
end $$;

create function lock_mode() returns trigger language plpgsql as $$
begin
  if old.key = 'mode' and (tg_op = 'DELETE' or new.value is distinct from old.value) then
    raise exception 'This database is permanently in % mode. Use a separate database.', old.value;
  end if;
  return coalesce(new, old);
end $$;
create trigger lock_mode before update or delete on app_settings for each row execute function lock_mode();

-- Published report versions are history. They are never edited, only superseded.
create function freeze_version() returns trigger language plpgsql as $$
begin raise exception 'Published report versions cannot be changed'; end $$;
create trigger freeze_version before update on report_versions for each row execute function freeze_version();
create function freeze_audit() returns trigger language plpgsql as $$
begin
  if new.actor_id is null and old.actor_id is not null and new.action = old.action and new.detail = old.detail then return new; end if;
  raise exception 'Audit entries cannot be changed';
end $$;
create trigger freeze_audit before update on audit_logs for each row execute function freeze_audit();

-- Identity for row level security. The server sets these per transaction (see src/lib/db.ts).
create schema if not exists pdna_private;
create function pdna_private.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;
create function pdna_private.guest() returns text language sql stable as
  $$ select nullif(current_setting('app.guest_hash', true), '') $$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'propertydna_customer') then
    create role propertydna_customer nologin;
  end if;
  execute format('grant propertydna_customer to %I', current_user);
end $$;
grant usage on schema public, pdna_private to propertydna_customer;
grant execute on all functions in schema pdna_private to propertydna_customer;

-- Every table is locked. Only the policies below open anything, and only for reading.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

grant select on profiles, analysis_sessions, chat_messages, property_answers, properties, reports, uploaded_documents,
  research_jobs, report_versions, report_sections, payment_orders, report_entitlements, refunds, support_requests
  to propertydna_customer;

create policy own_profile on profiles for select to propertydna_customer using (id = pdna_private.uid());
create policy own_sessions on analysis_sessions for select to propertydna_customer
  using (user_id = pdna_private.uid() or (user_id is null and guest_token_hash = pdna_private.guest()));

-- Child tables inherit visibility from the session they belong to.
create policy own_messages on chat_messages for select to propertydna_customer
  using (exists (select 1 from analysis_sessions s where s.id = session_id));
create policy own_answers on property_answers for select to propertydna_customer
  using (exists (select 1 from analysis_sessions s where s.id = session_id));
create policy own_properties on properties for select to propertydna_customer
  using (exists (select 1 from analysis_sessions s where s.id = session_id));
create policy own_reports on reports for select to propertydna_customer
  using (exists (select 1 from analysis_sessions s where s.id = session_id));
create policy own_documents on uploaded_documents for select to propertydna_customer
  using (purpose = 'customer' and exists (select 1 from analysis_sessions s where s.id = session_id));
create policy own_jobs on research_jobs for select to propertydna_customer
  using (exists (select 1 from reports r where r.id = report_id));

create policy own_entitlements on report_entitlements for select to propertydna_customer using (user_id = pdna_private.uid());
-- The paywall itself: report content is only readable with a live entitlement.
create policy paid_versions on report_versions for select to propertydna_customer
  using (exists (select 1 from report_entitlements e
    where e.report_id = report_versions.report_id and e.user_id = pdna_private.uid() and e.revoked_at is null));
create policy paid_sections on report_sections for select to propertydna_customer
  using (exists (select 1 from report_versions v where v.id = version_id));

create policy own_orders on payment_orders for select to propertydna_customer using (user_id = pdna_private.uid());
create policy own_refunds on refunds for select to propertydna_customer
  using (exists (select 1 from payment_orders o where o.id = order_id));
create policy own_support on support_requests for select to propertydna_customer using (user_id = pdna_private.uid());
