import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after } from 'node:test';
import { disconnectDatabase, prisma } from '../config/prisma.js';
import { verifyAccessToken } from '../middleware/authMiddleware.js';
import { authService, hashPassword, verifyPassword } from './authService.js';

after(async () => {
  await disconnectDatabase();
});

test('password hashing uses salted scrypt and verifies accurately', () => {
  const hash1 = hashPassword('secret123');
  const hash2 = hashPassword('secret123');
  assert.notEqual(hash1, hash2);
  assert.equal(verifyPassword('secret123', hash1), true);
  assert.equal(verifyPassword('wrongpass', hash1), false);
});

test('authService registers, logs in, updates profile, and syncs saved prints on Neon', async () => {
  if (!prisma) return;

  const uniqueEmail = `test-${crypto.randomBytes(4).toString('hex')}@zestwell.vn`;

  try {
    const reg = await authService.register({
      fullName: 'Nhà Sưu Tầm Test',
      email: uniqueEmail,
      password: 'password123',
      phone: '0909888777',
    });

    assert.equal(reg.user.email, uniqueEmail);
    assert.ok(reg.token.length > 20);

    const claims = verifyAccessToken(reg.token);
    assert.equal(claims.userId, reg.user.id);
    assert.equal(claims.email, uniqueEmail);

    // Duplicate email rejected
    await assert.rejects(
      () =>
        authService.register({
          fullName: 'Duplicate',
          email: uniqueEmail,
          password: 'password123',
        }),
      /đã được đăng ký/i,
    );

    // Login works & wrong password fails
    const login = await authService.login({
      email: uniqueEmail,
      password: 'password123',
    });
    assert.equal(login.user.id, reg.user.id);

    await assert.rejects(
      () =>
        authService.login({
          email: uniqueEmail,
          password: 'wrong-password',
        }),
      /không chính xác/i,
    );

    // Profile update
    const updated = await authService.updateProfile(reg.user.id, {
      address: '88 Đồng Khởi, Quận 1, TP.HCM',
    });
    assert.equal(updated.address, '88 Đồng Khởi, Quận 1, TP.HCM');

    // Sync & toggle saved prints
    const synced = await authService.syncSavedPrints(reg.user.id, [0, 2]);
    assert.ok(synced.includes(0) && synced.includes(2));

    const toggledOff = await authService.toggleSavedPrint(reg.user.id, 0);
    assert.equal(toggledOff.saved, false);
    assert.equal(toggledOff.savedPrintIds.includes(0), false);
  } finally {
    await prisma.user.deleteMany({ where: { email: uniqueEmail } });
  }
});
