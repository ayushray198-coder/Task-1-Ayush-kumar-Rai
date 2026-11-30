const API_KEY = 'test_api_key_for_jest_only_abcdefghijklmnopqrstuvwxyz';
process.env.API_KEY = API_KEY;

jest.mock('../../src/modules/leads/leads.repository', () => ({
  create: jest.fn(),
  list: jest.fn(),
  findById: jest.fn(),
  patchById: jest.fn(),
}));

const request = require('supertest');
const app = require('../../src/app');
const repository = require('../../src/modules/leads/leads.repository');

const leadId = '550e8400-e29b-41d4-a716-446655440000';
const validLeadInput = {
  name: 'Avery Chen',
  phone: '(416) 234-5678',
  source: 'website',
  email: 'AVERY@example.com',
  budget: '750000.00',
  looking_for: 'Detached home',
};
const savedLead = {
  id: leadId,
  ...validLeadInput,
  phone: '+14162345678',
  email: 'avery@example.com',
  budget: 750000,
  status: 'new',
  notes: [],
};

const withApiKey = (testRequest) => testRequest.set('x-api-key', API_KEY);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('API key and health', () => {
  test('returns health with a valid API key', async () => {
    const response = await withApiKey(request(app).get('/health'));
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ok');
  });

  test('rejects a missing API key', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(401);
  });

  test('rejects an invalid API key', async () => {
    const response = await request(app).get('/health').set('x-api-key', 'wrong-key');
    expect(response.status).toBe(401);
  });
});

describe('POST /api/leads', () => {
  test('creates a lead and normalizes its phone and email', async () => {
    repository.create.mockResolvedValue(savedLead);

    const response = await withApiKey(request(app).post('/api/leads')).send(validLeadInput);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({
      phone: '+14162345678',
      email: 'avery@example.com',
      source: 'website',
    }));
  });

  test('rejects missing required fields', async () => {
    const response = await withApiKey(request(app).post('/api/leads')).send({});
    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
    expect(repository.create).not.toHaveBeenCalled();
  });

  test('rejects an invalid Canadian phone number', async () => {
    const response = await withApiKey(request(app).post('/api/leads'))
      .send({ ...validLeadInput, phone: 'not a phone' });
    expect(response.status).toBe(400);
  });

  test('rejects a non-Canadian phone number', async () => {
    const response = await withApiKey(request(app).post('/api/leads'))
      .send({ ...validLeadInput, phone: '+1 212 234 5678' });
    expect(response.status).toBe(400);
  });

  test('rejects an invalid email', async () => {
    const response = await withApiKey(request(app).post('/api/leads'))
      .send({ ...validLeadInput, email: 'not-an-email' });
    expect(response.status).toBe(400);
  });

  test('rejects an unsupported source', async () => {
    const response = await withApiKey(request(app).post('/api/leads'))
      .send({ ...validLeadInput, source: 'walk-in' });
    expect(response.status).toBe(400);
  });

  test('rejects mass assignment fields', async () => {
    const response = await withApiKey(request(app).post('/api/leads'))
      .send({ ...validLeadInput, status: 'qualified', id: leadId });
    expect(response.status).toBe(400);
  });

  test('returns 409 when the normalized phone already exists', async () => {
    repository.create.mockRejectedValue({ code: '23505' });
    const response = await withApiKey(request(app).post('/api/leads')).send(validLeadInput);
    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/phone number already exists/i);
  });
});

describe('GET /api/leads', () => {
  test('applies status/source filters and returns pagination metadata', async () => {
    repository.list.mockResolvedValue({ leads: [savedLead], total: 23 });

    const response = await withApiKey(request(app).get(
      '/api/leads?status=new&source=instagram&page=2&limit=5',
    ));

    expect(response.status).toBe(200);
    expect(repository.list).toHaveBeenCalledWith({
      status: 'new', source: 'instagram', page: 2, limit: 5,
    });
    expect(response.body.meta).toMatchObject({
      page: 2, limit: 5, total: 23, totalPages: 5, hasNextPage: true, hasPreviousPage: true,
    });
  });

  test('uses safe defaults and rejects a page size over 100', async () => {
    repository.list.mockResolvedValue({ leads: [], total: 0 });
    const defaultResponse = await withApiKey(request(app).get('/api/leads'));
    expect(defaultResponse.status).toBe(200);
    expect(repository.list).toHaveBeenCalledWith({ page: 1, limit: 10 });

    const invalidResponse = await withApiKey(request(app).get('/api/leads?limit=1000'));
    expect(invalidResponse.status).toBe(400);
  });
});

describe('GET /api/leads/:id', () => {
  test('returns a lead by ID', async () => {
    repository.findById.mockResolvedValue(savedLead);
    const response = await withApiKey(request(app).get(`/api/leads/${leadId}`));
    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(leadId);
  });

  test('rejects an invalid UUID', async () => {
    const response = await withApiKey(request(app).get('/api/leads/not-a-uuid'));
    expect(response.status).toBe(400);
  });

  test('returns 404 when the lead does not exist', async () => {
    repository.findById.mockResolvedValue(null);
    const response = await withApiKey(request(app).get(`/api/leads/${leadId}`));
    expect(response.status).toBe(404);
  });
});

describe('PATCH /api/leads/:id', () => {
  test('allows a valid status transition', async () => {
    repository.findById.mockResolvedValue({ ...savedLead, status: 'new' });
    repository.patchById.mockResolvedValue({ ...savedLead, status: 'contacted' });

    const response = await withApiKey(request(app).patch(`/api/leads/${leadId}`))
      .send({ status: 'contacted' });

    expect(response.status).toBe(200);
    expect(repository.patchById).toHaveBeenCalledWith(leadId, 'new', 'contacted', undefined);
    expect(response.body.data.status).toBe('contacted');
  });

  test('rejects an unknown status', async () => {
    const response = await withApiKey(request(app).patch(`/api/leads/${leadId}`))
      .send({ status: 'pending' });
    expect(response.status).toBe(400);
  });

  test('rejects an invalid status transition', async () => {
    repository.findById.mockResolvedValue({ ...savedLead, status: 'closed_won' });
    const response = await withApiKey(request(app).patch(`/api/leads/${leadId}`))
      .send({ status: 'closed_lost' });
    expect(response.status).toBe(400);
    expect(repository.patchById).not.toHaveBeenCalled();
  });

  test('adds a note without replacing previous notes', async () => {
    const current = { ...savedLead, notes: [{ text: 'Earlier note' }], status: 'new' };
    const updated = { ...current, notes: [...current.notes, { text: 'Called buyer' }] };
    repository.findById.mockResolvedValue(current);
    repository.patchById.mockResolvedValue(updated);

    const response = await withApiKey(request(app).patch(`/api/leads/${leadId}`))
      .send({ note: 'Called buyer' });

    expect(response.status).toBe(200);
    expect(repository.patchById).toHaveBeenCalledWith(leadId, 'new', undefined, 'Called buyer');
    expect(response.body.data.notes).toHaveLength(2);
  });

  test('returns 409 if the lead changes between reading and updating', async () => {
    repository.findById
      .mockResolvedValueOnce({ ...savedLead, status: 'new' })
      .mockResolvedValueOnce({ ...savedLead, status: 'contacted' });
    repository.patchById.mockResolvedValue(null);

    const response = await withApiKey(request(app).patch(`/api/leads/${leadId}`))
      .send({ status: 'contacted' });
    expect(response.status).toBe(409);
  });
});

test('returns a safe response for unexpected errors', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  repository.list.mockRejectedValue(new Error('internal database detail'));
  const response = await withApiKey(request(app).get('/api/leads'));
  expect(response.status).toBe(500);
  expect(response.body.message).toBe('Internal server error');
  expect(JSON.stringify(response.body)).not.toContain('internal database detail');
  expect(JSON.stringify(log.mock.calls)).not.toContain('internal database detail');
  log.mockRestore();
});

test('returns a JSON 404 for an unknown route', async () => {
  const response = await withApiKey(request(app).get('/does-not-exist'));
  expect(response.status).toBe(404);
  expect(response.body).toMatchObject({ success: false, message: 'Route not found' });
});
