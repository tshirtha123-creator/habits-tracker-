-- Additive migration. Executed transactionally by scripts/migrate-growth.ts.
CREATE TABLE IF NOT EXISTS sixty.growth_owners (id uuid PRIMARY KEY);
INSERT INTO sixty.growth_owners(id) VALUES ('00000000-0000-4000-8000-000000000001') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS sixty.life_areas (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.programs (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.activities (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), legacy_id text, UNIQUE(owner_id,legacy_id)
);
CREATE TABLE IF NOT EXISTS sixty.program_phases (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), program_id uuid NOT NULL, FOREIGN KEY(owner_id,program_id) REFERENCES sixty.programs(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.activity_rule_versions (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), activity_id uuid NOT NULL, program_id uuid, valid_from date NOT NULL, FOREIGN KEY(owner_id,activity_id) REFERENCES sixty.activities(owner_id,id), FOREIGN KEY(owner_id,program_id) REFERENCES sixty.programs(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.program_activities (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), activity_id uuid NOT NULL, program_id uuid NOT NULL, FOREIGN KEY(owner_id,activity_id) REFERENCES sixty.activities(owner_id,id), FOREIGN KEY(owner_id,program_id) REFERENCES sixty.programs(owner_id,id), UNIQUE(owner_id,activity_id,program_id)
);
CREATE TABLE IF NOT EXISTS sixty.goals (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), activity_id uuid, program_id uuid, FOREIGN KEY(owner_id,activity_id) REFERENCES sixty.activities(owner_id,id), FOREIGN KEY(owner_id,program_id) REFERENCES sixty.programs(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.goal_progress_entries (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), goal_id uuid NOT NULL, date date NOT NULL, value numeric NOT NULL, FOREIGN KEY(owner_id,goal_id) REFERENCES sixty.goals(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.projects (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), program_id uuid, FOREIGN KEY(owner_id,program_id) REFERENCES sixty.programs(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.project_items (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), project_id uuid NOT NULL, FOREIGN KEY(owner_id,project_id) REFERENCES sixty.projects(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.project_work_sessions (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), project_id uuid NOT NULL, date date NOT NULL, minutes numeric NOT NULL CHECK(minutes>0 AND minutes<=1440), FOREIGN KEY(owner_id,project_id) REFERENCES sixty.projects(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.growth_reviews (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), start_date date NOT NULL, end_date date NOT NULL, program_id uuid, FOREIGN KEY(owner_id,program_id) REFERENCES sixty.programs(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.activity_templates (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.growth_preferences (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id)
);
CREATE TABLE IF NOT EXISTS sixty.activity_entries (
 id uuid NOT NULL, owner_id uuid NOT NULL REFERENCES sixty.growth_owners(id), activity_id uuid NOT NULL, date date NOT NULL, rule_id uuid, rule_snapshot jsonb, numeric_value numeric NOT NULL DEFAULT 0, duration_minutes numeric NOT NULL DEFAULT 0 CHECK(duration_minutes>=0 AND duration_minutes<=1440), time_value text NOT NULL DEFAULT '', checked_items jsonb NOT NULL DEFAULT '[]', notes text NOT NULL DEFAULT '', subtype text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id), FOREIGN KEY(owner_id,activity_id) REFERENCES sixty.activities(owner_id,id), FOREIGN KEY(owner_id,rule_id) REFERENCES sixty.activity_rule_versions(owner_id,id)
);
CREATE INDEX IF NOT EXISTS growth_entry_date ON sixty.activity_entries(owner_id,date,activity_id);
CREATE INDEX IF NOT EXISTS growth_entry_activity ON sixty.activity_entries(owner_id,activity_id,date);
CREATE INDEX IF NOT EXISTS growth_rule_lookup ON sixty.activity_rule_versions(owner_id,activity_id,valid_from);
CREATE INDEX IF NOT EXISTS growth_goal_date ON sixty.goal_progress_entries(owner_id,goal_id,date);
CREATE INDEX IF NOT EXISTS growth_work_date ON sixty.project_work_sessions(owner_id,date,project_id);
CREATE INDEX IF NOT EXISTS growth_review_date ON sixty.growth_reviews(owner_id,start_date,end_date);
ALTER TABLE sixty.growth_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.growth_owners FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='growth_owners' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.growth_owners USING (id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.life_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.life_areas FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='life_areas' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.life_areas USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.programs FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='programs' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.programs USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.activities FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='activities' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.activities USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.program_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.program_phases FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='program_phases' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.program_phases USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.activity_rule_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.activity_rule_versions FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='activity_rule_versions' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.activity_rule_versions USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.program_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.program_activities FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='program_activities' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.program_activities USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.goals FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='goals' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.goals USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.goal_progress_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.goal_progress_entries FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='goal_progress_entries' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.goal_progress_entries USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.projects FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='projects' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.projects USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.project_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.project_items FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='project_items' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.project_items USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.project_work_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.project_work_sessions FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='project_work_sessions' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.project_work_sessions USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.growth_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.growth_reviews FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='growth_reviews' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.growth_reviews USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.activity_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.activity_templates FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='activity_templates' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.activity_templates USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.growth_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.growth_preferences FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='growth_preferences' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.growth_preferences USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
ALTER TABLE sixty.activity_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE sixty.activity_entries FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='sixty' AND tablename='activity_entries' AND policyname='growth_owner') THEN CREATE POLICY growth_owner ON sixty.activity_entries USING (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid) WITH CHECK (owner_id=NULLIF(current_setting('app.owner_id',true),'')::uuid); END IF; END $$;
-- The connection owner may have BYPASSRLS. Runtime transactions assume this restricted role.
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='sixty_restored_runtime') THEN
  CREATE ROLE sixty_restored_runtime NOLOGIN NOBYPASSRLS;
 ELSIF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='sixty_restored_runtime' AND (rolbypassrls OR rolsuper OR rolcanlogin)) THEN
  RAISE EXCEPTION 'Growth runtime role must be NOLOGIN, NOSUPERUSER, NOBYPASSRLS';
 END IF;
 EXECUTE format('GRANT sixty_restored_runtime TO %I',current_user);
END $$;
GRANT USAGE ON SCHEMA sixty TO sixty_restored_runtime;
GRANT SELECT,INSERT,UPDATE ON sixty.growth_owners,sixty.life_areas,sixty.programs,sixty.activities,sixty.program_phases,sixty.program_activities,sixty.goals,sixty.goal_progress_entries,sixty.projects,sixty.project_items,sixty.project_work_sessions,sixty.growth_reviews,sixty.activity_templates,sixty.growth_preferences,sixty.activity_entries TO sixty_restored_runtime;
GRANT SELECT,INSERT ON sixty.activity_rule_versions TO sixty_restored_runtime;
