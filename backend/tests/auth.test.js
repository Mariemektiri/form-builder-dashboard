import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';
const { authenticateToken, requireRole, protectWrites, restrictWrites } = await import('../middleware/auth.js');

function mockRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function run(middleware, req) {
  const res = mockRes();
  let nextCalled = false;
  middleware(req, res, () => { nextCalled = true; });
  return { res, nextCalled };
}

const tokenFor = (role, secret = 'test-secret') => jwt.sign({ id: 1, role }, secret, { expiresIn: '1h' });
const withToken = (token, method = 'GET') => ({ method, headers: { authorization: `Bearer ${token}` } });

test('sans token : 401', () => {
  const { res, nextCalled } = run(authenticateToken, { method: 'GET', headers: {} });
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test('token signé avec un autre secret : 401', () => {
  const { res, nextCalled } = run(authenticateToken, withToken(tokenFor('superadmin', 'autre-secret')));
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test('token expiré : 401', () => {
  const expired = jwt.sign({ id: 1, role: 'superadmin', exp: Math.floor(Date.now() / 1000) - 10 }, 'test-secret');
  const { res } = run(authenticateToken, withToken(expired));
  assert.equal(res.statusCode, 401);
});

test('token valide : next() et req.user renseigné', () => {
  const req = withToken(tokenFor('commercial'));
  const { nextCalled } = run(authenticateToken, req);
  assert.equal(nextCalled, true);
  assert.equal(req.user.role, 'commercial');
});

test('requireRole : rôle autorisé passe, autre rôle 403', () => {
  const mw = requireRole('superadmin');
  assert.equal(run(mw, { user: { role: 'superadmin' } }).nextCalled, true);
  const denied = run(mw, { user: { role: 'commercial' } });
  assert.equal(denied.nextCalled, false);
  assert.equal(denied.res.statusCode, 403);
});

test('protectWrites : GET public, POST sans token 401, POST mauvais rôle 403', () => {
  const mw = protectWrites('superadmin');
  assert.equal(run(mw, { method: 'GET', headers: {} }).nextCalled, true);
  assert.equal(run(mw, { method: 'POST', headers: {} }).res.statusCode, 401);
  assert.equal(run(mw, withToken(tokenFor('commercial'), 'POST')).res.statusCode, 403);
  assert.equal(run(mw, withToken(tokenFor('superadmin'), 'POST')).nextCalled, true);
});

test('restrictWrites : GET pour tous, PUT/DELETE réservés', () => {
  const mw = restrictWrites('superadmin');
  assert.equal(run(mw, { method: 'GET', user: { role: 'commercial' } }).nextCalled, true);
  assert.equal(run(mw, { method: 'DELETE', user: { role: 'commercial' } }).res.statusCode, 403);
  assert.equal(run(mw, { method: 'PUT', user: { role: 'superadmin' } }).nextCalled, true);
});
