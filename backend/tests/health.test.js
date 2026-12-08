import request from 'supertest';
import { app } from '../app.js';

describe('API health endpoints', () => {
  test('reports API liveness at /health', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  test('returns a useful API root response', async () => {
    const response = await request(app).get('/');
    expect(response.status).toBe(200);
    expect(response.body.service).toBe('mauka-career-copilot-api');
  });
});
