export type UserRole = 'founder' | 'cofounder' | 'admin' | 'manager' | 'member' | 'viewer';

export type ResourceModule =
  | 'clients'
  | 'leads'
  | 'quotations'
  | 'quotationTemplates'
  | 'projects'
  | 'invoices'
  | 'payments'
  | 'expenses'
  | 'renewals'
  | 'tasks'
  | 'notifications'
  | 'activity'
  | 'settings'
  | 'reports'
  | 'backup'
  | 'users';

export type Action = 'view' | 'create' | 'edit' | 'delete' | 'export' | 'finance';

// Permission Matrix definition
type PermissionMatrix = {
  [key in UserRole]: {
    [module in ResourceModule]?: Action[];
  };
};

const ALL_ACTIONS: Action[] = ['view', 'create', 'edit', 'delete', 'export', 'finance'];

export const PERMISSIONS: PermissionMatrix = {
  founder: {
    clients: ALL_ACTIONS,
    leads: ALL_ACTIONS,
    quotations: ALL_ACTIONS,
    quotationTemplates: ALL_ACTIONS,
    projects: ALL_ACTIONS,
    invoices: ALL_ACTIONS,
    payments: ALL_ACTIONS,
    expenses: ALL_ACTIONS,
    renewals: ALL_ACTIONS,
    tasks: ALL_ACTIONS,
    notifications: ALL_ACTIONS,
    activity: ALL_ACTIONS,
    settings: ALL_ACTIONS,
    reports: ALL_ACTIONS,
    backup: ALL_ACTIONS,
    users: ALL_ACTIONS,
  },
  cofounder: {
    clients: ALL_ACTIONS,
    leads: ALL_ACTIONS,
    quotations: ALL_ACTIONS,
    quotationTemplates: ALL_ACTIONS,
    projects: ALL_ACTIONS,
    invoices: ALL_ACTIONS,
    payments: ALL_ACTIONS,
    expenses: ALL_ACTIONS,
    renewals: ALL_ACTIONS,
    tasks: ALL_ACTIONS,
    notifications: ALL_ACTIONS,
    activity: ALL_ACTIONS,
    settings: ['view', 'create', 'edit'],
    reports: ALL_ACTIONS,
    backup: ['view', 'export'],
    users: ['view', 'create', 'edit'],
  },
  admin: {
    clients: ALL_ACTIONS,
    leads: ALL_ACTIONS,
    quotations: ALL_ACTIONS,
    quotationTemplates: ALL_ACTIONS,
    projects: ALL_ACTIONS,
    invoices: ALL_ACTIONS,
    payments: ALL_ACTIONS,
    expenses: ALL_ACTIONS,
    renewals: ALL_ACTIONS,
    tasks: ALL_ACTIONS,
    notifications: ALL_ACTIONS,
    activity: ['view'],
    settings: ['view', 'edit'],
    reports: ['view', 'export'],
    backup: [],
    users: ['view', 'create', 'edit'],
  },
  manager: {
    clients: ['view', 'create', 'edit', 'export'],
    leads: ['view', 'create', 'edit', 'export'],
    quotations: ['view', 'create', 'edit', 'export'],
    quotationTemplates: ['view'],
    projects: ['view', 'create', 'edit', 'export'],
    invoices: ['view'],
    payments: ['view'],
    expenses: ['view', 'create'],
    renewals: ['view', 'create', 'edit'],
    tasks: ALL_ACTIONS,
    notifications: ['view', 'edit'],
    activity: ['view'],
    settings: ['view'],
    reports: ['view'],
    backup: [],
    users: ['view'],
  },
  member: {
    clients: ['view'],
    leads: ['view', 'create', 'edit'],
    quotations: ['view'],
    quotationTemplates: ['view'],
    projects: ['view', 'edit'],
    invoices: [],
    payments: [],
    expenses: [],
    renewals: ['view'],
    tasks: ['view', 'create', 'edit'],
    notifications: ['view', 'edit'],
    activity: [],
    settings: [],
    reports: [],
    backup: [],
    users: ['view'],
  },
  viewer: {
    clients: ['view'],
    leads: ['view'],
    quotations: ['view'],
    quotationTemplates: ['view'],
    projects: ['view'],
    invoices: [],
    payments: [],
    expenses: [],
    renewals: ['view'],
    tasks: ['view'],
    notifications: ['view'],
    activity: [],
    settings: [],
    reports: [],
    backup: [],
    users: ['view'],
  },
};

export function hasPermission(role: UserRole, module: ResourceModule, action: Action): boolean {
  const rolePermissions = PERMISSIONS[role];
  if (!rolePermissions) return false;

  const moduleActions = rolePermissions[module];
  if (!moduleActions) return false;

  return moduleActions.includes(action);
}

export function isFinanceModule(module: ResourceModule): boolean {
  return ['invoices', 'payments', 'expenses', 'reports', 'backup'].includes(module);
}
