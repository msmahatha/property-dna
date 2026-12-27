-- PropertyDNA core schema. Runs unchanged on Supabase PostgreSQL, plain PostgreSQL 15+ and embedded PGlite.

create table profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text,
  phone text,
  city text,
  marketing_consent boolean not null default false,
  terms_accepted_at timestamptz,
  deletion_requested_at timestamptz,
  erased_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  role text not null check (role in ('customer','analyst','administrator')),
  granted_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, role)
);

create table login_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on login_codes (email, created_at desc);

create table auth_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table rate_limits (
  bucket text primary key,
  hits int not null default 0,
  window_ends_at timestamptz not null
);

create table app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Externally researched entities. Kept apart from what a customer types.
create table developers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_entity text,
  cin text,
  website text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table property_projects (
  id uuid primary key default gen_random_uuid(),
  developer_id uuid references developers(id),
  name text not null,
  phase text,
  state text, city text, locality text,
  rera_number text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on property_projects (developer_id);

create table analysis_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  guest_token_hash text,
  stage text not null default 'intake' check (stage in ('intake','confirming','submitted')),
  demo_key text,
  is_demo boolean not null default false,
  last_active_at timestamptz not null default now(),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_id is not null or guest_token_hash is not null)
);
create index on analysis_sessions (user_id);
create index on analysis_sessions (guest_token_hash);

create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references analysis_sessions(id) on delete cascade,
  seq bigint generated always as identity,   -- timestamps can tie, conversation order can't
  channel text not null default 'intake' check (channel in ('intake','report')),
  sender text not null check (sender in ('assistant','user')),
  body text not null,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on chat_messages (session_id, channel, seq);

-- Customer-provided information, one row per answered question.
create table property_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references analysis_sessions(id) on delete cascade,
  question_key text not null,
  value jsonb not null,
  display text not null,
  origin text not null default 'typed' check (origin in ('typed','document','sample')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, question_key)
);

-- The confirmed, normalised property. `input` is customer-provided; project_id is set only after identity is verified.
create table properties (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references analysis_sessions(id) on delete cascade,
  project_id uuid references property_projects(id),
  input jsonb not null,
  project_name text not null,
  state text, city text, locality text,
  property_type text not null,
  identity_confirmed_by_customer boolean not null default false,
  identity_status text not null default 'user_provided'
    check (identity_status in ('user_provided','verified','conflicting')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on properties (state, city);
create index on properties (property_type);

create table reports (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references analysis_sessions(id) on delete cascade,
  property_id uuid references properties(id) on delete set null,
  status text not null default 'draft' check (status in (
    'draft','submitted','research_in_progress','preliminary_ready','awaiting_payment','payment_confirmed',
    'detailed_research','analyst_review','completed','delivered','correction_requested','refunded')),
  assigned_to uuid references profiles(id),
  assumptions jsonb not null default '{}',
  preliminary jsonb,
  can_purchase boolean not null default false,
  summary_draft text,
  summary_source text check (summary_source in ('template','ai','analyst')),
  current_version int not null default 0,
  submitted_at timestamptz,
  preliminary_at timestamptz,
  paid_at timestamptz,
  delivered_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on reports (status);
create index on reports (assigned_to);

create table uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references analysis_sessions(id) on delete cascade,
  uploaded_by uuid references profiles(id),
  purpose text not null check (purpose in ('customer','evidence')),
  file_name text not null,
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  storage_key text not null unique,
  sha256 text not null,
  extraction jsonb,
  extraction_status text not null default 'pending'
    check (extraction_status in ('pending','extracted','nothing_found','unavailable','confirmed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on uploaded_documents (session_id);

create table research_jobs (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references reports(id) on delete cascade,
  step text not null,
  position int not null,
  label text not null,
  status text not null default 'queued'
    check (status in ('queued','running','completed','needs_analyst','failed')),
  detail text,
  outcome jsonb not null default '{}',
  attempts int not null default 0,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (report_id, step)
);
create index on research_jobs (status);

create table research_sources (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null unique,
  name text not null,
  category text not null,
  portal_url text,
  access_method text not null check (access_method in ('api','manual','licensed','upload','internal')),
  notes text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table research_findings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  category text not null,
  check_key text not null,
  title text not null,
  description text not null,
  polarity text not null check (polarity in ('positive','neutral','concern')),
  claim_type text not null default 'record' check (claim_type in ('record','allegation','confirmed_order','calculation','statement')),
  source_name text not null,
  source_url text,
  document_id uuid references uploaded_documents(id) on delete set null,
  retrieved_at timestamptz not null default now(),
  evidence text not null,
  confidence text not null check (confidence in ('high','medium','low')),
  verification_status text not null check (verification_status in
    ('verified','partially_verified','user_provided','unverified','conflicting','unavailable','not_applicable')),
  severity text not null default 'informational'
    check (severity in ('critical','high','medium','low','informational')),
  recommended_action text not null default '',
  metrics jsonb not null default '{}',
  provider_key text not null,
  created_by uuid references profiles(id),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A finding presented as verified must point at something a reader can check.
  check (verification_status not in ('verified','partially_verified') or source_url is not null or document_id is not null)
);
create index on research_findings (property_id, category);

create table comparable_properties (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  kind text not null check (kind in ('asking','registered')),
  label text not null,
  area_basis text not null check (area_basis in ('carpet','built_up','super_built_up','plot')),
  area_sqft double precision not null check (area_sqft > 0),
  rate_per_sqft double precision not null check (rate_per_sqft > 0),
  observed_on date not null,
  source_name text not null,
  source_url text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on comparable_properties (property_id);

create table score_categories (
  id uuid primary key default gen_random_uuid(),
  scheme text not null,              -- 'default', 'type:residential_plot', 'objective:rental', 'type:x|objective:y'
  category text not null check (category in ('developer','legal','price','location','construction','investment','liquidity')),
  weight int not null check (weight between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (scheme, category)
);

create table report_versions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references reports(id) on delete cascade,
  version int not null,
  content jsonb not null,
  change_note text,
  expert_reviewed boolean not null default false,
  reviewed_by uuid references profiles(id),
  published_at timestamptz not null default now(),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (report_id, version),
  check (not expert_reviewed or reviewed_by is not null)
);

create table report_sections (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references report_versions(id) on delete cascade,
  section_key text not null,
  title text not null,
  body text not null,
  position int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (version_id, section_key)
);

create table property_scores (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references report_versions(id) on delete cascade,
  category text not null,
  weight int not null,
  score int check (score between 0 and 100),
  confidence text not null,
  explanation text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (version_id, category)
);

create table risk_assessments (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references report_versions(id) on delete cascade,
  finding_id uuid references research_findings(id) on delete set null,
  title text not null,
  severity text not null,
  financial_impact text,
  recommended_action text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on risk_assessments (version_id);

create table analyst_reviews (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references reports(id) on delete cascade,
  analyst_id uuid not null references profiles(id),
  decision text not null check (decision in ('approved','changes_needed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on analyst_reviews (report_id);

create table pricing_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  amount_inr int not null check (amount_inr >= 0),
  features jsonb not null default '[]',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  report_id uuid references reports(id) on delete set null,
  plan_id uuid references pricing_plans(id),
  provider text not null check (provider in ('razorpay','simulated')),
  provider_order_id text not null unique,
  amount_inr int not null check (amount_inr > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'created' check (status in ('created','failed','paid','refund_requested','refunded')),
  receipt_no text unique,
  paid_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A simulated payment can only ever exist on a demo record.
  check (provider <> 'simulated' or is_demo)
);
create index on payment_orders (user_id);
create index on payment_orders (report_id);

create table payment_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references payment_orders(id),
  provider_payment_id text not null unique,
  status text not null check (status in ('captured','failed')),
  method text,
  amount_inr int not null,
  confirmed_via text not null check (confirmed_via in ('checkout','webhook','reconciliation','simulated')),
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on payment_transactions (order_id);

create table payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  event_type text not null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table report_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  report_id uuid not null references reports(id) on delete cascade,
  order_id uuid not null references payment_orders(id),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, report_id)
);

create table refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references payment_orders(id),
  requested_by uuid references profiles(id),
  reason text not null,
  status text not null default 'requested' check (status in ('requested','processing','completed','declined')),
  provider_refund_id text,
  decided_by uuid references profiles(id),
  decision_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table testimonials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete set null,
  report_id uuid references reports(id) on delete set null,
  display_name text not null,
  city text not null,
  property_category text not null,
  body text not null,
  financial_benefit text,
  benefit_evidence text,
  purchase_verified boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  consent_to_publish boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'approved' or (purchase_verified and consent_to_publish))
);

create table support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete set null,
  report_id uuid references reports(id) on delete set null,
  kind text not null check (kind in ('support','correction','deletion')),
  email text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open','resolved')),
  resolution text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on support_requests (status);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on audit_logs (created_at desc);

create table analytics_events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  visitor_hash text,
  session_id uuid,
  props jsonb not null default '{}',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index on analytics_events (name, created_at);
