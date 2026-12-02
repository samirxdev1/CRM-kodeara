import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { startTestDatabase, stopTestDatabase, buildApp } from './setup';

const app = buildApp();
const api = request(app);

const FOUNDER = {
  email: 'founder@kodeara.com',
  password: 'SuperSecret123!',
  name: 'Kodeara Founder',
};

let founderToken = '';
let memberToken = '';
let clientId = '';
let quotationId = '';
let invoiceId = '';

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

describe('health and first-run setup', () => {
  it('answers /health instantly without touching the database', async () => {
    const res = await api.get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });

  it('reports that setup is needed while no users exist', async () => {
    const res = await api.get('/api/v1/auth/setup-status');
    expect(res.status).toBe(200);
    expect(res.body.data.needsSetup).toBe(true);
  });

  it('creates the founder and returns tokens', async () => {
    const res = await api.post('/api/v1/auth/setup').send(FOUNDER);
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('founder');
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    founderToken = res.body.data.accessToken;
  });

  it('rejects a second setup with CONFLICT', async () => {
    const res = await api.post('/api/v1/auth/setup').send({
      email: 'another@kodeara.com',
      password: 'AnotherPass123!',
      name: 'Another Founder',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('rejects setup-status change now that a user exists', async () => {
    const res = await api.get('/api/v1/auth/setup-status');
    expect(res.body.data.needsSetup).toBe(false);
  });
});

describe('authentication', () => {
  it('logs in and returns the current user', async () => {
    const login = await api
      .post('/api/v1/auth/login')
      .send({ email: FOUNDER.email, password: FOUNDER.password });
    expect(login.status).toBe(200);
    expect(login.body.data.accessToken).toBeTruthy();

    const me = await api.get('/api/v1/auth/me').set(bearer(login.body.data.accessToken));
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(FOUNDER.email);
  });

  it('rejects an unauthenticated request with UNAUTHORIZED', async () => {
    const res = await api.get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('uses a generic message for bad credentials', async () => {
    const res = await api
      .post('/api/v1/auth/login')
      .send({ email: FOUNDER.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('rotates refresh tokens and detects reuse', async () => {
    const login = await api
      .post('/api/v1/auth/login')
      .send({ email: FOUNDER.email, password: FOUNDER.password });
    const original = login.body.data.refreshToken;

    const first = await api.post('/api/v1/auth/refresh').send({ refreshToken: original });
    expect(first.status).toBe(200);
    expect(first.body.data.refreshToken).not.toBe(original);

    const second = await api
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.body.data.refreshToken });
    expect(second.status).toBe(200);

    const reuse = await api.post('/api/v1/auth/refresh').send({ refreshToken: original });
    expect(reuse.status).toBe(401);
  });
});

describe('clients (list query validation)', () => {
  it('creates a client', async () => {
    const res = await api.post('/api/v1/clients').set(bearer(founderToken)).send({
      name: 'Acme Corporation',
      contactPerson: 'Jane Doe',
      email: 'jane@acme.com',
      phone: '9999999999',
      city: 'Mumbai',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeTruthy();
    clientId = res.body.data.id;
  });

  it('lists clients using validated query params (page, limit, q)', async () => {
    const res = await api
      .get('/api/v1/clients')
      .query({ page: 1, limit: 10, q: 'Acme' })
      .set(bearer(founderToken));
    expect(res.status).toBe(200);
    expect(res.body.meta.page).toBe(1);
    expect(res.body.meta.limit).toBe(10);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('rejects an invalid query param value', async () => {
    const res = await api.get('/api/v1/clients').query({ page: 0 }).set(bearer(founderToken));
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('quotation workflow', () => {
  it('returns two seeded quotation templates', async () => {
    const res = await api.get('/api/v1/quotation-templates').set(bearer(founderToken));
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
  });

  it('creates a quotation from a template with server-side totals', async () => {
    const templates = await api.get('/api/v1/quotation-templates').set(bearer(founderToken));
    // Templates are returned newest-first, so pick the Hostinger template
    // explicitly (its service lines total 9,000,000 paise) rather than relying
    // on array order.
    const template = templates.body.data.find((item: { title: string }) =>
      item.title.includes('Hostinger'),
    );
    expect(template).toBeTruthy();
    const serviceLines = template.serviceLines.map(
      (line: { title: string; description: string; amount: number }) => ({
        title: line.title,
        description: line.description,
        amount: line.amount,
      }),
    );
    const paymentSchedule = template.paymentSchedule.map(
      (item: { label: string; percent: number; amount: number; when: string }) => ({
        label: item.label,
        percent: item.percent,
        amount: item.amount,
        when: item.when,
      }),
    );

    const res = await api.post('/api/v1/quotations').set(bearer(founderToken)).send({
      clientId,
      templateId: template.id,
      title: 'Acme Website Build',
      projectTitle: 'Acme Website Build',
      serviceLines,
      gstEnabled: false,
      paymentSchedule,
    });

    expect(res.status).toBe(201);
    expect(res.body.data.number).toMatch(/^KDR-\d{4} \/ \d+$/);
    expect(res.body.data.status).toBe('draft');
    expect(res.body.data.grandTotal).toBe(9000000);
    quotationId = res.body.data.id;
  });

  it('filters the quotation list by status and clientId', async () => {
    const res = await api
      .get('/api/v1/quotations')
      .query({ status: 'draft', clientId })
      .set(bearer(founderToken));
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('accepts the quotation', async () => {
    const res = await api
      .post(`/api/v1/quotations/${quotationId}/status`)
      .set(bearer(founderToken))
      .send({ status: 'accepted' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('accepted');
    expect(res.body.data.acceptedAt).toBeTruthy();
  });

  it('converts the quotation into a project and advance invoice atomically', async () => {
    const res = await api
      .post(`/api/v1/quotations/${quotationId}/convert`)
      .set(bearer(founderToken));
    expect(res.status).toBe(201);
    expect(res.body.data.project.milestones.length).toBe(2);
    expect(res.body.data.invoice.number).toMatch(/^KDR-INV-\d{4} \/ \d+$/);
    expect(res.body.data.invoice.total).toBe(4500000);
    expect(res.body.data.invoice.status).toBe('sent');
    invoiceId = res.body.data.invoice.id;
  });

  it('is idempotent on a repeat convert call', async () => {
    const first = await api
      .post(`/api/v1/quotations/${quotationId}/convert`)
      .set(bearer(founderToken));
    const second = await api
      .post(`/api/v1/quotations/${quotationId}/convert`)
      .set(bearer(founderToken));
    expect(first.body.data.project.id).toBe(second.body.data.project.id);
    expect(first.body.data.invoice.id).toBe(second.body.data.invoice.id);
  });
});

describe('quotation status transitions', () => {
  async function createQuotation(): Promise<string> {
    const res = await api
      .post('/api/v1/quotations')
      .set(bearer(founderToken))
      .send({
        clientId,
        title: 'Transition Test',
        serviceLines: [{ title: 'Work', amount: 100000, description: '' }],
      });
    return res.body.data.id;
  }

  it('blocks accepting a rejected quotation', async () => {
    const id = await createQuotation();
    const rejected = await api
      .post(`/api/v1/quotations/${id}/status`)
      .set(bearer(founderToken))
      .send({ status: 'rejected', reason: 'Too expensive' });
    expect(rejected.status).toBe(200);

    const accept = await api
      .post(`/api/v1/quotations/${id}/status`)
      .set(bearer(founderToken))
      .send({ status: 'accepted' });
    expect(accept.status).toBe(400);
  });

  it('blocks transitioning an accepted quotation to any other status', async () => {
    const id = await createQuotation();
    await api
      .post(`/api/v1/quotations/${id}/status`)
      .set(bearer(founderToken))
      .send({ status: 'accepted' });

    const rejected = await api
      .post(`/api/v1/quotations/${id}/status`)
      .set(bearer(founderToken))
      .send({ status: 'rejected' });
    expect(rejected.status).toBe(400);
  });
});

describe('invoices and payments', () => {
  it('records a partial payment and generates a receipt number', async () => {
    const res = await api
      .post(`/api/v1/invoices/${invoiceId}/payments`)
      .set(bearer(founderToken))
      .send({ amount: 2000000, mode: 'upi', reference: 'UPI-REF-1' });
    expect(res.status).toBe(201);
    expect(res.body.data.payment.receiptNumber).toMatch(/^KDR-RCT-\d{4} \/ \d+$/);
    expect(res.body.data.invoice.status).toBe('partially_paid');
    expect(res.body.data.invoice.paidAmount).toBe(2000000);
    expect(res.body.data.invoice.balance).toBe(2500000);
  });

  it('marks the invoice paid once the balance reaches zero', async () => {
    const res = await api
      .post(`/api/v1/invoices/${invoiceId}/payments`)
      .set(bearer(founderToken))
      .send({ amount: 2500000, mode: 'bank' });
    expect(res.status).toBe(201);
    expect(res.body.data.invoice.status).toBe('paid');
    expect(res.body.data.invoice.balance).toBe(0);
  });

  it('rejects an overpayment', async () => {
    const invoice = await api
      .post('/api/v1/invoices')
      .set(bearer(founderToken))
      .send({
        clientId,
        dueDate: '2026-12-31',
        items: [{ title: 'Consulting', qty: 1, rate: 1000000 }],
      });
    expect(invoice.status).toBe(201);
    expect(invoice.body.data.total).toBe(1000000);

    const res = await api
      .post(`/api/v1/invoices/${invoice.body.data.id}/payments`)
      .set(bearer(founderToken))
      .send({ amount: 2000000, mode: 'cash' });
    expect(res.status).toBe(400);
  });

  it('exposes the payments ledger', async () => {
    const res = await api.get('/api/v1/payments').set(bearer(founderToken));
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
    expect(res.body.meta.total).toBeGreaterThanOrEqual(2);
  });
});

describe('concurrent numbering', () => {
  it('assigns unique sequential numbers under concurrent requests', async () => {
    const requests = Array.from({ length: 10 }, (_unused, index) =>
      api
        .post('/api/v1/quotations')
        .set(bearer(founderToken))
        .send({
          clientId,
          title: `Concurrent Quotation ${index}`,
          serviceLines: [{ title: 'Work', amount: 100000, description: '' }],
        }),
    );

    const responses = await Promise.all(requests);
    const numbers = responses.map((res) => res.body.data.number);

    expect(responses.every((res) => res.status === 201)).toBe(true);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(numbers.every((number) => /^KDR-\d{4} \/ \d+$/.test(number))).toBe(true);
  });
});

describe('permission enforcement', () => {
  it('creates a member user', async () => {
    const res = await api.post('/api/v1/users').set(bearer(founderToken)).send({
      email: 'member@kodeara.com',
      name: 'Team Member',
      role: 'member',
      password: 'MemberPass123!',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('member');
  });

  it('logs the member in', async () => {
    const res = await api
      .post('/api/v1/auth/login')
      .send({ email: 'member@kodeara.com', password: 'MemberPass123!' });
    expect(res.status).toBe(200);
    memberToken = res.body.data.accessToken;
  });

  it('blocks the member from finance, report and backup routes', async () => {
    const blocked = [
      '/api/v1/invoices',
      '/api/v1/payments',
      '/api/v1/expenses',
      '/api/v1/reports/revenue',
      '/api/v1/backup',
      '/api/v1/settings',
    ];

    for (const path of blocked) {
      const res = await api.get(path).set(bearer(memberToken));
      expect(res.status, `expected 403 for ${path}`).toBe(403);
      expect(res.body.error.code, `expected FORBIDDEN for ${path}`).toBe('FORBIDDEN');
    }
  });

  it('still allows the member to read clients', async () => {
    const res = await api.get('/api/v1/clients').set(bearer(memberToken));
    expect(res.status).toBe(200);
  });

  it('prevents the member from creating quotations', async () => {
    const res = await api
      .post('/api/v1/quotations')
      .set(bearer(memberToken))
      .send({
        clientId,
        title: 'Should Fail',
        serviceLines: [{ title: 'Work', amount: 100000, description: '' }],
      });
    expect(res.status).toBe(403);
  });
});
