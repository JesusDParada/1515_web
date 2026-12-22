-- Private authorization helpers (non-exposed schema, locked search_path)
create or replace function private.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
  limit 1;
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.current_user_role()) = 'admin'::public.app_role, false);
$$;

create or replace function private.owns_project(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = target_project_id
      and p.client_id = (select auth.uid())
  );
$$;

create or replace function private.is_assigned_to_project(
  target_project_id uuid,
  allowed_roles public.assignment_role[] default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_assignments pa
    where pa.project_id = target_project_id
      and pa.user_id = (select auth.uid())
      and (allowed_roles is null or pa.assignment_role = any (allowed_roles))
  );
$$;

revoke all on schema private from public, anon;
revoke all on all functions in schema private from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.current_user_role() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.owns_project(uuid) to authenticated;
grant execute on function private.is_assigned_to_project(uuid, public.assignment_role[]) to authenticated;

-- Enable Row Level Security on every table in public
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_assignments enable row level security;
alter table public.drive_documents enable row level security;
alter table public.site_reports enable row level security;
alter table public.site_report_attachments enable row level security;
alter table public.contractor_submissions enable row level security;
alter table public.submission_feedback enable row level security;
alter table public.client_receivables enable row level security;
alter table public.client_payments enable row level security;
alter table public.legal_documents enable row level security;
alter table public.design_meetings enable row level security;
alter table public.schedule_tasks enable row level security;

-- profiles
create policy profiles_select_policy on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or (select private.is_admin())
    or (
      (select private.current_user_role()) in ('accountant'::public.app_role, 'lawyer'::public.app_role)
      and role = 'client'::public.app_role
    )
    or (
      (select private.current_user_role()) = 'accountant'::public.app_role
      and role = 'contractor'::public.app_role
    )
  );

create policy profiles_admin_insert_policy on public.profiles
  for insert
  to authenticated
  with check ((select private.is_admin()));

create policy profiles_admin_update_policy on public.profiles
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy profiles_admin_delete_policy on public.profiles
  for delete
  to authenticated
  using ((select private.is_admin()));

-- projects
create policy projects_select_policy on public.projects
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) in ('accountant'::public.app_role, 'lawyer'::public.app_role)
    or client_id = (select auth.uid())
    or (select private.is_assigned_to_project(id))
  );

create policy projects_admin_insert_policy on public.projects
  for insert
  to authenticated
  with check ((select private.is_admin()));

create policy projects_admin_update_policy on public.projects
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy projects_admin_delete_policy on public.projects
  for delete
  to authenticated
  using ((select private.is_admin()));

-- project_assignments
create policy project_assignments_select_policy on public.project_assignments
  for select
  to authenticated
  using (
    (select private.is_admin())
    or user_id = (select auth.uid())
    or (select private.current_user_role()) = 'accountant'::public.app_role
  );

create policy project_assignments_admin_insert_policy on public.project_assignments
  for insert
  to authenticated
  with check ((select private.is_admin()));

create policy project_assignments_admin_update_policy on public.project_assignments
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy project_assignments_admin_delete_policy on public.project_assignments
  for delete
  to authenticated
  using ((select private.is_admin()));

-- drive_documents
create policy drive_documents_select_policy on public.drive_documents
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (
      folder_category = 'site_report_media'::public.drive_folder_category
      and exists (
        select 1
        from public.site_report_attachments sra
        join public.site_reports sr on sr.id = sra.report_id
        where sra.document_id = drive_documents.id
          and sr.published = true
          and (select private.owns_project(sr.project_id))
      )
    )
    or (
      (select private.current_user_role()) = 'resident_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
      and folder_category in (
        'site_report_media'::public.drive_folder_category,
        'contractor_quote'::public.drive_folder_category,
        'contractor_invoice'::public.drive_folder_category,
        'design_deliverable'::public.drive_folder_category,
        'meeting_minutes'::public.drive_folder_category
      )
    )
    or (
      (select private.current_user_role()) = 'design_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role]))
      and folder_category in (
        'design_deliverable'::public.drive_folder_category,
        'meeting_minutes'::public.drive_folder_category
      )
    )
    or (
      (select private.current_user_role()) = 'contractor'::public.app_role
      and uploaded_by = (select auth.uid())
      and (select private.is_assigned_to_project(project_id, array['contractor'::public.assignment_role]))
    )
    or (
      (select private.current_user_role()) = 'contractor'::public.app_role
      and folder_category = 'contractor_payment_receipt'::public.drive_folder_category
      and exists (
        select 1
        from public.contractor_submissions cs
        where cs.payment_receipt_document_id = drive_documents.id
          and cs.contractor_id = (select auth.uid())
      )
    )
    or (
      (select private.current_user_role()) = 'accountant'::public.app_role
      and folder_category in (
        'contractor_quote'::public.drive_folder_category,
        'contractor_invoice'::public.drive_folder_category,
        'contractor_payment_receipt'::public.drive_folder_category,
        'client_payment_receipt'::public.drive_folder_category
      )
    )
    or (
      (select private.current_user_role()) = 'lawyer'::public.app_role
      and folder_category in (
        'legal_document'::public.drive_folder_category,
        'client_payment_receipt'::public.drive_folder_category
      )
    )
  );

create policy drive_documents_insert_policy on public.drive_documents
  for insert
  to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and (
      (select private.is_admin())
      or (
        (select private.current_user_role()) = 'resident_architect'::public.app_role
        and folder_category = 'site_report_media'::public.drive_folder_category
        and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
      )
      or (
        (select private.current_user_role()) = 'design_architect'::public.app_role
        and folder_category in (
          'design_deliverable'::public.drive_folder_category,
          'meeting_minutes'::public.drive_folder_category
        )
        and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role]))
      )
      or (
        (select private.current_user_role()) = 'contractor'::public.app_role
        and folder_category in (
          'contractor_quote'::public.drive_folder_category,
          'contractor_invoice'::public.drive_folder_category
        )
        and (select private.is_assigned_to_project(project_id, array['contractor'::public.assignment_role]))
      )
      or (
        (select private.current_user_role()) = 'accountant'::public.app_role
        and folder_category = 'client_payment_receipt'::public.drive_folder_category
      )
      or (
        (select private.current_user_role()) = 'lawyer'::public.app_role
        and folder_category in (
          'legal_document'::public.drive_folder_category,
          'client_payment_receipt'::public.drive_folder_category
        )
      )
    )
  );

create policy drive_documents_admin_update_policy on public.drive_documents
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy drive_documents_admin_delete_policy on public.drive_documents
  for delete
  to authenticated
  using ((select private.is_admin()));

-- site_reports
create policy site_reports_select_policy on public.site_reports
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (
      published = true
      and (select private.owns_project(project_id))
    )
    or (
      (select private.current_user_role()) = 'resident_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
    )
  );

create policy site_reports_insert_policy on public.site_reports
  for insert
  to authenticated
  with check (
    (select private.is_admin())
    or (
      created_by = (select auth.uid())
      and (select private.current_user_role()) = 'resident_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
    )
  );

create policy site_reports_update_policy on public.site_reports
  for update
  to authenticated
  using (
    (select private.is_admin())
    or (
      (select private.current_user_role()) = 'resident_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
    )
  )
  with check (
    (select private.is_admin())
    or (
      (select private.current_user_role()) = 'resident_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
    )
  );

create policy site_reports_delete_policy on public.site_reports
  for delete
  to authenticated
  using (
    (select private.is_admin())
    or (
      published = false
      and (select private.current_user_role()) = 'resident_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
    )
  );

-- site_report_attachments
create policy site_report_attachments_select_policy on public.site_report_attachments
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.site_reports sr
      where sr.id = site_report_attachments.report_id
        and (
          (select private.is_admin())
          or (sr.published = true and (select private.owns_project(sr.project_id)))
          or (
            (select private.current_user_role()) = 'resident_architect'::public.app_role
            and (select private.is_assigned_to_project(sr.project_id, array['resident_architect'::public.assignment_role]))
          )
        )
    )
  );

create policy site_report_attachments_insert_policy on public.site_report_attachments
  for insert
  to authenticated
  with check (
    (select private.is_admin())
    or exists (
      select 1
      from public.site_reports sr
      where sr.id = site_report_attachments.report_id
        and (select private.current_user_role()) = 'resident_architect'::public.app_role
        and (select private.is_assigned_to_project(sr.project_id, array['resident_architect'::public.assignment_role]))
    )
  );

create policy site_report_attachments_delete_policy on public.site_report_attachments
  for delete
  to authenticated
  using (
    (select private.is_admin())
    or exists (
      select 1
      from public.site_reports sr
      where sr.id = site_report_attachments.report_id
        and (select private.current_user_role()) = 'resident_architect'::public.app_role
        and (select private.is_assigned_to_project(sr.project_id, array['resident_architect'::public.assignment_role]))
    )
  );

-- contractor_submissions
create policy contractor_submissions_select_policy on public.contractor_submissions
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) = 'accountant'::public.app_role
    or (
      contractor_id = (select auth.uid())
      and (select private.current_user_role()) = 'contractor'::public.app_role
    )
    or (
      (select private.current_user_role()) = 'resident_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
    )
  );

create policy contractor_submissions_insert_policy on public.contractor_submissions
  for insert
  to authenticated
  with check (
    (select private.is_admin())
    or (
      contractor_id = (select auth.uid())
      and status = 'submitted'::public.submission_status
      and (select private.current_user_role()) = 'contractor'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['contractor'::public.assignment_role]))
    )
  );

create policy contractor_submissions_update_policy on public.contractor_submissions
  for update
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) = 'accountant'::public.app_role
    or (
      (select private.current_user_role()) = 'resident_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
    )
    or (
      contractor_id = (select auth.uid())
      and status = 'changes_requested'::public.submission_status
      and (select private.current_user_role()) = 'contractor'::public.app_role
    )
  )
  with check (
    (select private.is_admin())
    or (
      (select private.current_user_role()) = 'accountant'::public.app_role
      and status <> 'paid'::public.submission_status
    )
    or (
      (select private.current_user_role()) = 'resident_architect'::public.app_role
      and status <> 'paid'::public.submission_status
      and (select private.is_assigned_to_project(project_id, array['resident_architect'::public.assignment_role]))
    )
    or (
      contractor_id = (select auth.uid())
      and status = 'submitted'::public.submission_status
      and (select private.current_user_role()) = 'contractor'::public.app_role
    )
  );

create policy contractor_submissions_admin_delete_policy on public.contractor_submissions
  for delete
  to authenticated
  using ((select private.is_admin()));

-- submission_feedback
create policy submission_feedback_select_policy on public.submission_feedback
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.contractor_submissions cs
      where cs.id = submission_feedback.submission_id
        and (
          (select private.is_admin())
          or (select private.current_user_role()) = 'accountant'::public.app_role
          or cs.contractor_id = (select auth.uid())
          or (
            (select private.current_user_role()) = 'resident_architect'::public.app_role
            and (select private.is_assigned_to_project(cs.project_id, array['resident_architect'::public.assignment_role]))
          )
        )
    )
  );

create policy submission_feedback_insert_policy on public.submission_feedback
  for insert
  to authenticated
  with check (
    actor_id = (select auth.uid())
    and exists (
      select 1
      from public.contractor_submissions cs
      where cs.id = submission_feedback.submission_id
        and (
          (select private.is_admin())
          or (select private.current_user_role()) = 'accountant'::public.app_role
          or cs.contractor_id = (select auth.uid())
          or (
            (select private.current_user_role()) = 'resident_architect'::public.app_role
            and (select private.is_assigned_to_project(cs.project_id, array['resident_architect'::public.assignment_role]))
          )
        )
    )
  );

-- client_receivables
create policy client_receivables_select_policy on public.client_receivables
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) in ('accountant'::public.app_role, 'lawyer'::public.app_role)
  );

create policy client_receivables_insert_policy on public.client_receivables
  for insert
  to authenticated
  with check (
    (select private.is_admin())
    or (select private.current_user_role()) = 'accountant'::public.app_role
  );

create policy client_receivables_update_policy on public.client_receivables
  for update
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) = 'accountant'::public.app_role
  )
  with check (
    (select private.is_admin())
    or (select private.current_user_role()) = 'accountant'::public.app_role
  );

create policy client_receivables_admin_delete_policy on public.client_receivables
  for delete
  to authenticated
  using ((select private.is_admin()));

-- client_payments
create policy client_payments_select_policy on public.client_payments
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) in ('accountant'::public.app_role, 'lawyer'::public.app_role)
  );

create policy client_payments_insert_policy on public.client_payments
  for insert
  to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (
      (select private.is_admin())
      or (select private.current_user_role()) in ('accountant'::public.app_role, 'lawyer'::public.app_role)
    )
  );

create policy client_payments_update_policy on public.client_payments
  for update
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) = 'accountant'::public.app_role
  )
  with check (
    (select private.is_admin())
    or (select private.current_user_role()) = 'accountant'::public.app_role
  );

create policy client_payments_admin_delete_policy on public.client_payments
  for delete
  to authenticated
  using ((select private.is_admin()));

-- legal_documents
create policy legal_documents_select_policy on public.legal_documents
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) = 'lawyer'::public.app_role
  );

create policy legal_documents_insert_policy on public.legal_documents
  for insert
  to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and (
      (select private.is_admin())
      or (select private.current_user_role()) = 'lawyer'::public.app_role
    )
  );

create policy legal_documents_update_policy on public.legal_documents
  for update
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) = 'lawyer'::public.app_role
  )
  with check (
    (select private.is_admin())
    or (select private.current_user_role()) = 'lawyer'::public.app_role
  );

create policy legal_documents_delete_policy on public.legal_documents
  for delete
  to authenticated
  using (
    (select private.is_admin())
    or (select private.current_user_role()) = 'lawyer'::public.app_role
  );

-- design_meetings
create policy design_meetings_select_policy on public.design_meetings
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (
      (select private.current_user_role()) in ('design_architect'::public.app_role, 'resident_architect'::public.app_role)
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role, 'resident_architect'::public.assignment_role]))
    )
  );

create policy design_meetings_insert_policy on public.design_meetings
  for insert
  to authenticated
  with check (
    (select private.is_admin())
    or (
      created_by = (select auth.uid())
      and (select private.current_user_role()) = 'design_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role]))
    )
  );

create policy design_meetings_update_policy on public.design_meetings
  for update
  to authenticated
  using (
    (select private.is_admin())
    or (
      (select private.current_user_role()) = 'design_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role]))
    )
  )
  with check (
    (select private.is_admin())
    or (
      (select private.current_user_role()) = 'design_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role]))
    )
  );

create policy design_meetings_delete_policy on public.design_meetings
  for delete
  to authenticated
  using (
    (select private.is_admin())
    or (
      (select private.current_user_role()) = 'design_architect'::public.app_role
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role]))
    )
  );

-- schedule_tasks
create policy schedule_tasks_select_policy on public.schedule_tasks
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (
      (select private.current_user_role()) in ('design_architect'::public.app_role, 'resident_architect'::public.app_role)
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role, 'resident_architect'::public.assignment_role]))
    )
  );

create policy schedule_tasks_insert_policy on public.schedule_tasks
  for insert
  to authenticated
  with check (
    (select private.is_admin())
    or (
      (select private.current_user_role()) in ('design_architect'::public.app_role, 'resident_architect'::public.app_role)
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role, 'resident_architect'::public.assignment_role]))
    )
  );

create policy schedule_tasks_update_policy on public.schedule_tasks
  for update
  to authenticated
  using (
    (select private.is_admin())
    or (
      (select private.current_user_role()) in ('design_architect'::public.app_role, 'resident_architect'::public.app_role)
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role, 'resident_architect'::public.assignment_role]))
    )
  )
  with check (
    (select private.is_admin())
    or (
      (select private.current_user_role()) in ('design_architect'::public.app_role, 'resident_architect'::public.app_role)
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role, 'resident_architect'::public.assignment_role]))
    )
  );

create policy schedule_tasks_delete_policy on public.schedule_tasks
  for delete
  to authenticated
  using (
    (select private.is_admin())
    or (
      (select private.current_user_role()) in ('design_architect'::public.app_role, 'resident_architect'::public.app_role)
      and (select private.is_assigned_to_project(project_id, array['design_architect'::public.assignment_role, 'resident_architect'::public.assignment_role]))
    )
  );
