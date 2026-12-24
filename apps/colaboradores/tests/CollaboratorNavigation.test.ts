import { describe, expect, it } from 'vitest';
import {
  getAllowedModulesForRole,
  isCollaboratorRole,
} from '../src/server/CollaboratorNavigation';

describe('CollaboratorNavigation', () => {
  it('identifies internal collaborator roles accurately', () => {
    expect(isCollaboratorRole('admin')).toBe(true);
    expect(isCollaboratorRole('resident_architect')).toBe(true);
    expect(isCollaboratorRole('design_architect')).toBe(true);
    expect(isCollaboratorRole('accountant')).toBe(true);
    expect(isCollaboratorRole('lawyer')).toBe(true);
    expect(isCollaboratorRole('client')).toBe(false);
    expect(isCollaboratorRole('contractor')).toBe(false);
  });

  it('returns the exact module set permitted for each role', () => {
    expect(getAllowedModulesForRole('admin').map((item) => item.key)).toEqual([
      'admin',
      'reportes',
      'radicaciones',
      'diseno',
      'cronograma',
      'finanzas',
      'cartera',
    ]);
    expect(getAllowedModulesForRole('resident_architect').map((item) => item.key)).toEqual([
      'reportes',
      'radicaciones',
      'diseno',
      'cronograma',
    ]);
    expect(getAllowedModulesForRole('design_architect').map((item) => item.key)).toEqual([
      'diseno',
      'cronograma',
    ]);
    expect(getAllowedModulesForRole('accountant').map((item) => item.key)).toEqual([
      'radicaciones',
      'finanzas',
      'cartera',
    ]);
    expect(getAllowedModulesForRole('lawyer').map((item) => item.key)).toEqual(['cartera']);
    expect(getAllowedModulesForRole('client')).toEqual([]);
    expect(getAllowedModulesForRole('contractor')).toEqual([]);
  });
});
