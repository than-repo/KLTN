// Run via stdin in the disposable node-service container only.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { ConfigService } = require('@nestjs/config');
const { EmbeddingService } = require('./dist/src/features/skill/services/embedding.service');

async function run() {
  const db = new URL(process.env.DATABASE_URL);
  assert.equal(db.hostname, 'mysql');
  assert.equal(db.pathname, '/elearning_test');
  const nest = 'http://127.0.0.1:3000/api';
  const spring = 'http://spring-service:8080/api';
  const python = 'http://py-service:8000';
  for (const base of [nest, spring]) {
    const health = await fetch(base + '/health');
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });
  }
  const frontend = process.env.FRONTEND_URL;
  for (const origin of [frontend, 'https://other.invalid']) {
    const reply = await fetch(nest + '/health', { headers: { origin } });
    const allowed = reply.headers.get('access-control-allow-origin');
    assert.equal(allowed === origin, origin === frontend);
    assert.notEqual(allowed, '*');
  }
  assert.equal((await fetch(nest + '-json')).status, 404);
  console.log('PASS health endpoints, CORS and disabled Swagger');

  const registration = await fetch(nest + '/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: randomUUID() + '@example.com',
      fullName: 'Local Test',
      password: 'Temp1!' + randomUUID().replaceAll('-', ''),
    }),
  });
  assert.equal(registration.status, 201);
  const { data } = await registration.json();
  assert.ok(data.accessToken);
  assert.equal(data.refreshToken, undefined);
  assert.match(registration.headers.get('set-cookie'), /HttpOnly.*Secure/i);
  const wishlist = (token) => fetch(spring + '/wishlist', {
    headers: { Authorization: 'Bearer ' + token },
  });
  assert.equal((await wishlist('invalid')).status, 401);
  assert.equal((await wishlist(data.accessToken)).status, 200);
  console.log('PASS Nest registration, refresh cookie, Spring JWT and wishlist');

  assert.equal((await fetch(python + '/health')).status, 401);
  const embeddings = new EmbeddingService(new ConfigService());
  const first = await embeddings.generateEmbedding('Introduction to databases');
  assert.equal(first.length, 384);
  const batch = await embeddings.generateEmbeddings(
    Array.from({length: 32}, (_, i) => ({id: String(i), text: 'Lesson ' + i})),
  );
  assert.equal(batch.length, 32);
  assert.ok(batch.every(row => row.embedding.length === first.length));
  console.log('PASS AI authentication, single and 32-item batch embeddings');
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
