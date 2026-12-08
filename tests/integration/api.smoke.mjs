import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire('/Users/aishwarya/profileBuilder/career-copilot/backend/package.json');
const supertest = require('supertest');
const mongoose = require('mongoose');

import { app } from '../../backend/app.js';
import { connectDatabase } from '../../backend/config/db.js';
import { seedCompanies, seedJobs } from '../../backend/services/seedService.js';

async function run() {
  await connectDatabase();
  await seedCompanies();
  await seedJobs();

  const request = supertest(app);

  // 1. Health check
  const health = await request.get('/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.status, 'ok');

  // 2. Auth register
  const reg = await request.post('/api/v1/auth/register').send({
    firstName: 'Aish',
    lastName: 'Y',
    email: `smoke.${Date.now()}@atria.edu`,
    password: 'Password123!',
  });
  assert.equal(reg.status, 201);
  const token = reg.body.data.accessToken;

  // 3. Jobs & category filters
  const fintechJobs = await request
    .get('/api/v1/jobs?category=fintech')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(fintechJobs.status, 200);
  assert.ok(fintechJobs.body.data.length >= 1, 'Expected FinTech jobs');

  const fresherJobs = await request
    .get('/api/v1/jobs?category=fresher')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(fresherJobs.status, 200);
  assert.ok(fresherJobs.body.data.length >= 1, 'Expected Fresher jobs');

  // 4. Tailored ATS Resume generation + Quick Apply
  const targetJobId = fintechJobs.body.data[0]._id;
  const resumeRes = await request
    .post('/api/v1/resumes/generate')
    .set('Authorization', `Bearer ${token}`)
    .send({ jobId: targetJobId, autoApply: true });
  assert.equal(resumeRes.status, 201);
  assert.equal(resumeRes.body.data.resume.status, 'ready');

  const appsRes = await request
    .get('/api/v1/applications')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(appsRes.status, 200);
  assert.ok(appsRes.body.data.length >= 1, 'Expected auto-applied application');

  console.log('INTEGRATION_SMOKE_PASSED', {
    fintechJobs: fintechJobs.body.data.length,
    fresherJobs: fresherJobs.body.data.length,
    applications: appsRes.body.data.length,
  });

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error('INTEGRATION_SMOKE_FAILED', err);
  process.exit(1);
});
