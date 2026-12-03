-- Two roles: "masar" owns the schema and runs migrations; "masar_app" serves requests
-- and is subject to row-level security. Development passwords only.
do $$ begin
  if not exists (select from pg_roles where rolname = 'masar') then
    create role masar login password 'masar' createdb;
  end if;
  if not exists (select from pg_roles where rolname = 'masar_app') then
    create role masar_app login password 'masar_app';
  end if;
end $$;
select 'create database masar owner masar'
  where not exists (select from pg_database where datname = 'masar') \gexec
