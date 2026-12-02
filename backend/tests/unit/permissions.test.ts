import { describe, it, expect } from 'vitest';
import { hasPermission, isFinanceModule, PERMISSIONS } from '../../src/utils/permissions';

describe('permissions: matrix integrity', () => {
  it('defines a row for every role', () => {
    expect(Object.keys(PERMISSIONS).sort()).toEqual(
      ['admin', 'cofounder', 'founder', 'manager', 'member', 'viewer'].sort(),
    );
  });
});

describe('permissions: founder', () => {
  it('has full access to every module including finance and backup', () => {
    expect(hasPermission('founder', 'invoices', 'finance')).toBe(true);
    expect(hasPermission('founder', 'payments', 'create')).toBe(true);
    expect(hasPermission('founder', 'backup', 'export')).toBe(true);
    expect(hasPermission('founder', 'settings', 'delete')).toBe(true);
  });
});

describe('permissions: cofounder', () => {
  it('cannot perform security-level settings deletions', () => {
    expect(hasPermission('cofounder', 'settings', 'delete')).toBe(false);
    expect(hasPermission('cofounder', 'settings', 'edit')).toBe(true);
  });

  it('cannot delete users', () => {
    expect(hasPermission('cofounder', 'users', 'delete')).toBe(false);
  });
});

describe('permissions: admin', () => {
  it('has no backup access', () => {
    expect(hasPermission('admin', 'backup', 'view')).toBe(false);
  });
});

describe('permissions: manager', () => {
  it('can view finance but not create it', () => {
    expect(hasPermission('manager', 'invoices', 'view')).toBe(true);
    expect(hasPermission('manager', 'invoices', 'create')).toBe(false);
    expect(hasPermission('manager', 'payments', 'create')).toBe(false);
  });
});

describe('permissions: member', () => {
  it('is blocked from all finance, report and backup modules', () => {
    expect(hasPermission('member', 'invoices', 'view')).toBe(false);
    expect(hasPermission('member', 'payments', 'view')).toBe(false);
    expect(hasPermission('member', 'expenses', 'view')).toBe(false);
    expect(hasPermission('member', 'reports', 'view')).toBe(false);
    expect(hasPermission('member', 'backup', 'view')).toBe(false);
    expect(hasPermission('member', 'activity', 'view')).toBe(false);
  });

  it('retains access to the modules it works with', () => {
    expect(hasPermission('member', 'clients', 'view')).toBe(true);
    expect(hasPermission('member', 'leads', 'create')).toBe(true);
    expect(hasPermission('member', 'tasks', 'edit')).toBe(true);
  });
});

describe('permissions: viewer', () => {
  it('is read-only and blocked from finance', () => {
    expect(hasPermission('viewer', 'clients', 'view')).toBe(true);
    expect(hasPermission('viewer', 'clients', 'create')).toBe(false);
    expect(hasPermission('viewer', 'invoices', 'view')).toBe(false);
  });
});

describe('permissions: isFinanceModule', () => {
  it('flags the finance-sensitive modules only', () => {
    expect(isFinanceModule('invoices')).toBe(true);
    expect(isFinanceModule('payments')).toBe(true);
    expect(isFinanceModule('expenses')).toBe(true);
    expect(isFinanceModule('reports')).toBe(true);
    expect(isFinanceModule('backup')).toBe(true);
    expect(isFinanceModule('tasks')).toBe(false);
    expect(isFinanceModule('clients')).toBe(false);
  });
});
