-- A buyer can ask for a phone call instead of, or as well as, a report.
alter table support_requests drop constraint support_requests_kind_check;
alter table support_requests add constraint support_requests_kind_check check (kind in ('support','correction','deletion','callback'));
alter table support_requests add column phone text;
alter table support_requests alter column email drop not null;
alter table support_requests add constraint support_requests_contact check (email is not null or phone is not null);
