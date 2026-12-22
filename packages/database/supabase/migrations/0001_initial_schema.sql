create schema if not exists private;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create type public.app_role as enum (
  'admin',
  'resident_architect',
  'design_architect',
  'accountant',
  'lawyer',
  'client',
  'contractor'
);

create type public.project_status as enum (
  'design',
  'construction',
  'paused',
  'completed',
  'cancelled'
);

create type public.assignment_role as enum (
  'resident_architect',
  'design_architect',
  'contractor'
);

create type public.drive_folder_category as enum (
  'design_deliverable',
  'meeting_minutes',
  'site_report_media',
  'contractor_quote',
  'contractor_invoice',
  'contractor_payment_receipt',
  'legal_document',
  'client_payment_receipt'
);

create type public.submission_type as enum (
  'quote',
  'invoice'
);

create type public.submission_status as enum (
  'submitted',
  'in_review',
  'changes_requested',
  'ready_for_payment',
  'paid',
  'rejected'
);

create type public.review_decision as enum (
  'pending',
  'approved',
  'changes_requested',
  'rejected'
);

create type public.receivable_concept_type as enum (
  'design',
  'construction',
  'extra'
);

create type public.legal_document_type as enum (
  'contract',
  'addendum',
  'minutes',
  'other'
);

create type public.schedule_phase as enum (
  'design',
  'construction'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  full_name text not null check (length(btrim(full_name)) > 0),
  email text not null unique check (length(btrim(email)) > 0),
  phone text,
  document_id text,
  company_name text,
  address text,
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (length(btrim(code)) > 0),
  name text not null check (length(btrim(name)) > 0),
  slug text not null unique check (length(btrim(slug)) > 0),
  client_id uuid not null references public.profiles (id) on delete restrict,
  has_design boolean not null default true,
  has_construction boolean not null default false,
  status public.project_status not null default 'design',
  design_budget numeric(14, 2) not null default 0 check (design_budget >= 0),
  construction_budget numeric(14, 2) not null default 0 check (construction_budget >= 0),
  drive_root_folder_id text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.project_assignments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  assignment_role public.assignment_role not null,
  scope_description text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (project_id, user_id, assignment_role)
);

create table public.drive_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  drive_file_id text not null unique check (length(btrim(drive_file_id)) > 0),
  folder_category public.drive_folder_category not null,
  title text not null check (length(btrim(title)) > 0),
  summary text,
  mime_type text not null check (length(btrim(mime_type)) > 0),
  size_bytes bigint not null check (size_bytes > 0),
  web_view_link text not null check (web_view_link ~ '^https://'),
  thumbnail_link text check (thumbnail_link is null or thumbnail_link ~ '^https://'),
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.site_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  report_number integer not null check (report_number >= 1),
  title text not null check (length(btrim(title)) > 0),
  summary text not null check (length(btrim(summary)) > 0),
  progress_percent integer not null check (progress_percent between 0 and 100),
  report_date date not null,
  published boolean not null default false,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, report_number)
);

create table public.site_report_attachments (
  report_id uuid not null references public.site_reports (id) on delete cascade,
  document_id uuid not null references public.drive_documents (id) on delete restrict,
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now(),
  primary key (report_id, document_id)
);

create table public.contractor_submissions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  contractor_id uuid not null references public.profiles (id) on delete restrict,
  type public.submission_type not null,
  title text not null check (length(btrim(title)) > 0),
  amount numeric(14, 2) not null check (amount > 0),
  document_id uuid not null references public.drive_documents (id) on delete restrict,
  status public.submission_status not null default 'submitted',
  resident_decision public.review_decision not null default 'pending',
  resident_reviewer_id uuid references public.profiles (id) on delete set null,
  resident_comment text,
  resident_reviewed_at timestamptz,
  accountant_decision public.review_decision not null default 'pending',
  accountant_reviewer_id uuid references public.profiles (id) on delete set null,
  accountant_comment text,
  accountant_reviewed_at timestamptz,
  paid_by uuid references public.profiles (id) on delete set null,
  paid_at timestamptz,
  payment_receipt_document_id uuid references public.drive_documents (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contractor_submissions_paid_requires_receipt check (
    status <> 'paid' or (payment_receipt_document_id is not null and paid_by is not null and paid_at is not null)
  )
);

create table public.submission_feedback (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.contractor_submissions (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete restrict,
  actor_role public.app_role not null,
  action text not null check (action in ('approved', 'changes_requested', 'rejected', 'resubmitted')),
  comment text not null default '',
  created_at timestamptz not null default now()
);

create table public.client_receivables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  concept_type public.receivable_concept_type not null,
  description text not null check (length(btrim(description)) > 0),
  total_amount numeric(14, 2) not null check (total_amount > 0),
  due_date date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.client_payments (
  id uuid primary key default gen_random_uuid(),
  receivable_id uuid not null references public.client_receivables (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  payment_date date not null,
  payment_method text,
  receipt_document_id uuid not null references public.drive_documents (id) on delete restrict,
  recorded_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.legal_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete restrict,
  doc_type public.legal_document_type not null,
  title text not null check (length(btrim(title)) > 0),
  summary text,
  document_id uuid not null references public.drive_documents (id) on delete restrict,
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.design_meetings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  meeting_date timestamptz not null,
  attendees text[] not null default '{}',
  notes text,
  minutes_document_id uuid references public.drive_documents (id) on delete set null,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.schedule_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  phase public.schedule_phase not null,
  parent_task_id uuid references public.schedule_tasks (id) on delete set null,
  depends_on_task_id uuid references public.schedule_tasks (id) on delete set null,
  title text not null check (length(btrim(title)) > 0),
  assignee_id uuid not null references public.profiles (id) on delete restrict,
  planned_start date not null,
  planned_end date not null,
  actual_start date,
  actual_end date,
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedule_tasks_planned_dates check (planned_end >= planned_start),
  constraint schedule_tasks_actual_dates check (
    actual_start is null or actual_end is null or actual_end >= actual_start
  ),
  constraint schedule_tasks_no_self_dependency check (
    depends_on_task_id is null or depends_on_task_id <> id
  )
);

-- Indexes for foreign keys and RLS lookup predicates
create index profiles_role_idx on public.profiles (role);
create index profiles_created_by_idx on public.profiles (created_by);

create index projects_client_id_idx on public.projects (client_id);
create index projects_created_by_idx on public.projects (created_by);
create index projects_status_idx on public.projects (status);

create index project_assignments_user_project_idx on public.project_assignments (user_id, project_id, assignment_role);
create index project_assignments_project_id_idx on public.project_assignments (project_id);
create index project_assignments_created_by_idx on public.project_assignments (created_by);

create index drive_documents_project_category_idx on public.drive_documents (project_id, folder_category);
create index drive_documents_uploaded_by_idx on public.drive_documents (uploaded_by);

create index site_reports_project_published_idx on public.site_reports (project_id, published, report_number desc);
create index site_reports_created_by_idx on public.site_reports (created_by);

create index site_report_attachments_document_id_idx on public.site_report_attachments (document_id);

create index contractor_submissions_project_status_idx on public.contractor_submissions (project_id, status);
create index contractor_submissions_contractor_id_idx on public.contractor_submissions (contractor_id);
create index contractor_submissions_document_id_idx on public.contractor_submissions (document_id);
create index contractor_submissions_resident_reviewer_idx on public.contractor_submissions (resident_reviewer_id);
create index contractor_submissions_accountant_reviewer_idx on public.contractor_submissions (accountant_reviewer_id);
create index contractor_submissions_paid_by_idx on public.contractor_submissions (paid_by);
create index contractor_submissions_receipt_doc_idx on public.contractor_submissions (payment_receipt_document_id);

create index submission_feedback_submission_id_idx on public.submission_feedback (submission_id);
create index submission_feedback_actor_id_idx on public.submission_feedback (actor_id);

create index client_receivables_project_concept_idx on public.client_receivables (project_id, concept_type);
create index client_receivables_created_by_idx on public.client_receivables (created_by);

create index client_payments_receivable_id_idx on public.client_payments (receivable_id);
create index client_payments_receipt_doc_idx on public.client_payments (receipt_document_id);
create index client_payments_recorded_by_idx on public.client_payments (recorded_by);

create index legal_documents_project_id_idx on public.legal_documents (project_id);
create index legal_documents_client_id_idx on public.legal_documents (client_id);
create index legal_documents_document_id_idx on public.legal_documents (document_id);
create index legal_documents_uploaded_by_idx on public.legal_documents (uploaded_by);

create index design_meetings_project_date_idx on public.design_meetings (project_id, meeting_date desc);
create index design_meetings_minutes_doc_idx on public.design_meetings (minutes_document_id);
create index design_meetings_created_by_idx on public.design_meetings (created_by);

create index schedule_tasks_project_phase_idx on public.schedule_tasks (project_id, phase);
create index schedule_tasks_assignee_id_idx on public.schedule_tasks (assignee_id);
create index schedule_tasks_parent_task_id_idx on public.schedule_tasks (parent_task_id);
create index schedule_tasks_depends_on_task_id_idx on public.schedule_tasks (depends_on_task_id);
create index schedule_tasks_created_by_idx on public.schedule_tasks (created_by);

-- updated_at triggers
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function private.set_updated_at();

create trigger site_reports_set_updated_at
  before update on public.site_reports
  for each row execute function private.set_updated_at();

create trigger contractor_submissions_set_updated_at
  before update on public.contractor_submissions
  for each row execute function private.set_updated_at();

create trigger client_receivables_set_updated_at
  before update on public.client_receivables
  for each row execute function private.set_updated_at();

create trigger legal_documents_set_updated_at
  before update on public.legal_documents
  for each row execute function private.set_updated_at();

create trigger design_meetings_set_updated_at
  before update on public.design_meetings
  for each row execute function private.set_updated_at();

create trigger schedule_tasks_set_updated_at
  before update on public.schedule_tasks
  for each row execute function private.set_updated_at();

-- Reporting views with security_invoker = true so RLS always applies to the caller
create or replace view public.v_client_balances
with (security_invoker = true) as
select
  p.id as project_id,
  p.code as project_code,
  p.name as project_name,
  p.client_id,
  r.concept_type,
  sum(r.total_amount) as total_billed,
  coalesce(sum(pay.paid_amount), 0) as total_paid,
  sum(r.total_amount) - coalesce(sum(pay.paid_amount), 0) as pending_balance
from public.client_receivables r
join public.projects p on p.id = r.project_id
left join (
  select receivable_id, sum(amount) as paid_amount
  from public.client_payments
  group by receivable_id
) pay on pay.receivable_id = r.id
group by p.id, p.code, p.name, p.client_id, r.concept_type;

create or replace view public.v_financial_balances
with (security_invoker = true) as
select
  p.id as project_id,
  p.code as project_code,
  p.name as project_name,
  coalesce(inc.total_client_paid, 0) as total_income,
  coalesce(exp.total_contractor_paid, 0) as total_expenses,
  coalesce(inc.total_client_paid, 0) - coalesce(exp.total_contractor_paid, 0) as net_balance
from public.projects p
left join (
  select r.project_id, sum(cp.amount) as total_client_paid
  from public.client_receivables r
  join public.client_payments cp on cp.receivable_id = r.id
  group by r.project_id
) inc on inc.project_id = p.id
left join (
  select cs.project_id, sum(cs.amount) as total_contractor_paid
  from public.contractor_submissions cs
  where cs.status = 'paid'
  group by cs.project_id
) exp on exp.project_id = p.id;
