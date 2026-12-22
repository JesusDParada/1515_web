import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, '..', 'supabase', 'migrations');
const SCHEMA_FILE = path.join(MIGRATIONS_DIR, '0001_initial_schema.sql');
const RLS_FILE = path.join(MIGRATIONS_DIR, '0002_rls_policies.sql');

const REQUIRED_TABLES = [
  'profiles',
  'projects',
  'project_assignments',
  'drive_documents',
  'site_reports',
  'site_report_attachments',
  'contractor_submissions',
  'submission_feedback',
  'client_receivables',
  'client_payments',
  'legal_documents',
  'design_meetings',
  'schedule_tasks',
] as const;

const REQUIRED_INDEXES = [
  'projects_client_id_idx',
  'project_assignments_user_project_idx',
  'site_reports_project_published_idx',
  'drive_documents_project_category_idx',
  'contractor_submissions_project_status_idx',
] as const;

function readMigration(filePath: string): string {
  return fs.readFileSync(filePath, 'utf8').toLowerCase();
}

function extractPolicies(sql: string): string[] {
  const matches = sql.match(/create policy\b[\s\S]*?;/g);
  return matches ?? [];
}

function extractFunctionHeaders(sql: string): string[] {
  const matches = sql.match(/create\s+(?:or\s+replace\s+)?function\b[\s\S]*?\$\$/g);
  return matches ?? [];
}

describe('Supabase SQL migrations security guard', () => {
  it('defines schema and RLS migration files containing all 13 domain tables', () => {
    expect(fs.existsSync(SCHEMA_FILE)).toBe(true);
    expect(fs.existsSync(RLS_FILE)).toBe(true);

    const schemaSql = readMigration(SCHEMA_FILE);
    for (const table of REQUIRED_TABLES) {
      expect(schemaSql).toMatch(new RegExp(`create table\\s+public\\.${table}\\b`));
    }
  });

  it('enables row level security on every table in public schema', () => {
    const rlsSql = readMigration(RLS_FILE);
    for (const table of REQUIRED_TABLES) {
      expect(rlsSql).toMatch(
        new RegExp(`alter table\\s+public\\.${table}\\s+enable row level security;`)
      );
    }
  });

  it('creates explicit indexes for foreign keys and RLS lookup columns', () => {
    const schemaSql = readMigration(SCHEMA_FILE);
    for (const indexName of REQUIRED_INDEXES) {
      expect(schemaSql).toContain(indexName);
    }
  });

  it('avoids deprecated auth.role() and unsafe user_metadata claims', () => {
    const combinedSql = `${readMigration(SCHEMA_FILE)}\n${readMigration(RLS_FILE)}`;
    expect(combinedSql).not.toContain('auth.role(');
    expect(combinedSql).not.toContain('user_metadata');
  });

  it('declares reporting views with security_invoker = true', () => {
    const schemaSql = readMigration(SCHEMA_FILE);
    expect(schemaSql).toMatch(
      /create\s+(?:or\s+replace\s+)?view\s+public\.v_client_balances\s+with\s*\(\s*security_invoker\s*=\s*true\s*\)/
    );
    expect(schemaSql).toMatch(
      /create\s+(?:or\s+replace\s+)?view\s+public\.v_financial_balances\s+with\s*\(\s*security_invoker\s*=\s*true\s*\)/
    );
  });

  it('isolates security definer functions in private schema with locked search_path and revoked public access', () => {
    const combinedSql = `${readMigration(SCHEMA_FILE)}\n${readMigration(RLS_FILE)}`;
    const definerFunctions = extractFunctionHeaders(combinedSql).filter((header) =>
      header.includes('security definer')
    );

    expect(definerFunctions.length).toBeGreaterThan(0);
    for (const fnHeader of definerFunctions) {
      expect(fnHeader).toMatch(/function\s+private\./);
      expect(fnHeader).toMatch(/set\s+search_path\s*=\s*''/);
    }

    const rlsSql = readMigration(RLS_FILE);
    expect(rlsSql).toMatch(/revoke\s+all\s+on\s+all\s+functions\s+in\s+schema\s+private\s+from\s+public,\s*anon/);
  });

  it('scopes all policies to authenticated role and requires with check on update policies', () => {
    const rlsSql = readMigration(RLS_FILE);
    const policies = extractPolicies(rlsSql);

    expect(policies.length).toBeGreaterThan(0);
    for (const policy of policies) {
      expect(policy).toMatch(/\bto\s+authenticated\b/);
      if (policy.includes('for update')) {
        expect(policy).toMatch(/\busing\s*\(/);
        expect(policy).toMatch(/\bwith\s+check\s*\(/);
      }
    }
  });
});
