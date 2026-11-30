import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieFrom, startTestServer } from '../test-support/server.js';

const PASSWORD = 'secreto123';
const INVITE = 'invitacion';

async function register(request, username) {
  const response = await request('/api/register', {
    method: 'POST',
    body: { inviteCode: INVITE, username, password: PASSWORD },
  });

  return { response, cookie: cookieFrom(response) };
}

test('limita los intentos de login y de registro', async (t) => {
  const { request } = await startTestServer(t, {
    RATE_LIMIT_MAX_ATTEMPTS: '2',
    RATE_LIMIT_WINDOW_MINUTES: '15',
  });

  await register(request, 'Ana');

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await request('/api/login', {
      method: 'POST',
      body: { username: 'Ana', password: 'incorrecta' },
    });
    assert.equal(response.status, 401);
  }

  const blockedLogin = await request('/api/login', {
    method: 'POST',
    body: { username: 'Ana', password: 'incorrecta' },
  });
  assert.equal(blockedLogin.status, 429);
  assert.match(blockedLogin.data.error, /Demasiados intentos/);
  assert.ok(blockedLogin.headers.get('retry-after'));

  await register(request, 'Bea');
  const blockedRegister = await register(request, 'Carla');
  assert.equal(blockedRegister.response.status, 429);
  assert.match(blockedRegister.response.data.error, /Demasiados intentos/);
});
