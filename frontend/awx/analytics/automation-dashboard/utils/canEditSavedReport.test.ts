import { describe, expect, test } from 'vitest';
import type { IAutomationDashboardCollectionStatus } from '../types';
import { canEditSavedReport, canManageSavedReport } from './canEditSavedReport';

const orgScope: IAutomationDashboardCollectionStatus = {
  enabled: true,
  show_dashboard: true,
  show_leaderboard: true,
  scope: 'organization',
  organizations: [
    { id: 1, name: 'A', can_edit: true },
    { id: 2, name: 'B', can_edit: true },
    { id: 3, name: 'C', can_edit: false },
  ],
};

describe('canEditSavedReport', () => {
  test.each([
    { scope: undefined, isSuperuser: true, expected: true },
    { scope: undefined, isSuperuser: false, expected: false },
    { scope: 'global', isSuperuser: true, expected: true },
    { scope: 'global', isSuperuser: false, expected: false },
    { scope: 'none', isSuperuser: true, expected: false },
  ] as const)('scope=$scope, superuser=$isSuperuser', ({ scope, isSuperuser, expected }) => {
    expect(canEditSavedReport({ ...orgScope, scope }, isSuperuser, {})).toBe(expected);
  });

  test.each([
    { name: 'editable organizations', filters: { organization: ['1', '2'] }, expected: true },
    { name: 'a read-only organization', filters: { organization: ['1', '3'] }, expected: false },
    { name: 'no organization filter', filters: {}, expected: false },
    {
      name: 'every organization minus the read-only one',
      filters: { select_all_organization: ['true'], excluded_organization: ['3'] },
      expected: true,
    },
    {
      name: 'an organization outside the scope',
      filters: { organization: ['9'] },
      expected: false,
    },
    { name: 'an organization search', filters: { search_organization: ['A'] }, expected: false },
    {
      name: 'select all and an organization outside the scope',
      filters: { select_all_organization: ['true'], organization: ['9'] },
      expected: false,
    },
    {
      name: 'select all turned off, which keeps the explicit organizations',
      filters: { select_all_organization: ['false'], organization: ['1'] },
      expected: true,
    },
    {
      name: 'explicit organizations minus the read-only one',
      filters: { organization: ['1', '3'], excluded_organization: ['3'] },
      expected: true,
    },
    {
      name: 'a blank organization search',
      filters: { organization: ['1'], search_organization: ['  '] },
      expected: true,
    },
    {
      name: 'explicit and OR organizations that do not overlap',
      filters: { organization: ['1'], or__organization: ['2'] },
      expected: false,
    },
    {
      name: 'exclusions that leave no organization',
      filters: { organization: ['1'], excluded_organization: ['1'] },
      expected: false,
    },
    ...['1', 'yes', ' True '].map((value) => ({
      name: `select all given as "${value}"`,
      filters: { select_all_organization: [value], excluded_organization: ['3'] },
      expected: true,
    })),
    {
      name: 'an OR organization outside the scope',
      filters: { or__organization: ['9'] },
      expected: false,
    },
    { name: 'an editable OR organization', filters: { or__organization: ['1'] }, expected: true },
    { name: 'a read-only OR organization', filters: { or__organization: ['3'] }, expected: false },
    {
      name: 'an OR organization widened by another OR clause',
      filters: { or__organization: ['1'], or__template: ['5'] },
      expected: false,
    },
    {
      name: 'an OR clause widened to every organization minus the read-only one',
      filters: { or__organization: ['1'], or__template: ['5'], excluded_organization: ['3'] },
      expected: true,
    },
    { name: 'an unknown key', filters: { organization: ['1'], foo: ['x'] }, expected: false },
    {
      name: 'the legacy select-all key, which the backend rejects',
      filters: { organization: ['1'], organization__all: ['true'] },
      expected: false,
    },
  ])('organization scope with $name', ({ filters, expected }) => {
    expect(canEditSavedReport(orgScope, false, filters)).toBe(expected);
  });

  // metrics-service reads organization IDs with Python int(), so "001" is organization 1.
  test.each([
    {
      name: 'an explicit ID with leading zeros',
      filters: { organization: ['001'] },
      expected: true,
    },
    {
      name: 'an exclusion with leading zeros that leaves no organization',
      filters: { organization: ['1'], excluded_organization: ['01'] },
      expected: false,
    },
    {
      name: 'an OR ID with whitespace and a sign',
      filters: { or__organization: [' +1 '] },
      expected: true,
    },
    {
      name: 'an explicit value that is not an ID',
      filters: { organization: ['A'] },
      expected: false,
    },
    {
      name: 'an excluded value that is not an ID, which the backend ignores',
      filters: { organization: ['1'], excluded_organization: ['A'] },
      expected: true,
    },
    {
      name: 'an excluded ID in non-ASCII digits, which the backend may read',
      filters: { select_all_organization: ['true'], excluded_organization: ['\uFF13'] },
      expected: false,
    },
  ])('organization IDs as integers: $name', ({ filters, expected }) => {
    expect(canEditSavedReport(orgScope, false, filters)).toBe(expected);
  });

  test('denies an organization scope whose organizations could not be loaded', () => {
    expect(
      canEditSavedReport({ ...orgScope, organizations: [] }, false, { organization: ['1'] })
    ).toBe(false);
  });

  test('reads filters saved as JSON and rejects malformed JSON', () => {
    expect(canEditSavedReport(orgScope, false, JSON.stringify({ organization: ['1'] }))).toBe(true);
    expect(canEditSavedReport(orgScope, false, '{')).toBe(false);
  });

  test('manages only saved reports whose filters are a JSON string', () => {
    const filters = { organization: ['1'] };
    expect(canManageSavedReport(orgScope, false, JSON.stringify(filters))).toBe(true);
    expect(canManageSavedReport(orgScope, false, filters)).toBe(false);
    expect(canManageSavedReport({ ...orgScope, scope: 'global' }, true, filters)).toBe(true);
  });
});
