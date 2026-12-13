import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthService } from '../src/services/authService.js';

function createMockUserRepo() {
  const users = [];
  return {
    async findByEmail(email) {
      return users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
    },
    async findById(id) {
      const u = users.find((row) => row.id === id);
      if (!u) return null;
      const { password_hash: _pw, ...safe } = u;
      return safe;
    },
    async createUser({ name, phone, email, passwordHash, role }) {
      const user = {
        id: users.length + 1,
        name,
        phone,
        email,
        password_hash: passwordHash,
        role,
        created_at: new Date().toISOString(),
      };
      users.push(user);
      const { password_hash: _pw, ...safe } = user;
      return safe;
    },
  };
}

test('registers a new customer with bcrypt hash and issues a JWT', async () => {
  const authService = createAuthService({ userRepository: createMockUserRepo() });
  const result = await authService.register({
    name: 'Aarav',
    phone: '9876543210',
    email: 'aarav@example.com',
    password: 'password123',
  });

  assert.ok(result.token);
  assert.equal(result.user.email, 'aarav@example.com');
  assert.equal(result.user.role, 'customer');
  assert.equal('password_hash' in result.user, false);

  // Duplicate email throws 409
  await assert.rejects(
    () =>
      authService.register({
        name: 'Aarav 2',
        phone: '9876543211',
        email: 'aarav@example.com',
        password: 'password123',
      }),
    (err) => err.statusCode === 409 && err.code === 'EMAIL_IN_USE'
  );
});

test('authenticates valid credentials and rejects wrong password with 401', async () => {
  const authService = createAuthService({ userRepository: createMockUserRepo() });
  await authService.register({
    name: 'Maya',
    phone: '9988776655',
    email: 'maya@example.com',
    password: 'secret123',
  });

  const loginRes = await authService.login({
    email: 'maya@example.com',
    password: 'secret123',
  });
  assert.ok(loginRes.token);
  assert.equal(loginRes.user.name, 'Maya');

  await assert.rejects(
    () => authService.login({ email: 'maya@example.com', password: 'wrongpassword' }),
    (err) => err.statusCode === 401 && err.code === 'INVALID_CREDENTIALS'
  );
});
