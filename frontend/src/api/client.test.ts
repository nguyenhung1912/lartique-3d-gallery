import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveApiBaseUrl } from './client.js';

test('resolveApiBaseUrl normalizes empty, trailing slashes, and bare Render host URLs', () => {
  assert.equal(resolveApiBaseUrl(undefined), '/api');
  assert.equal(resolveApiBaseUrl('   '), '/api');
  assert.equal(resolveApiBaseUrl('/api/'), '/api');
  assert.equal(
    resolveApiBaseUrl('https://zestwell-backend.onrender.com/api/'),
    'https://zestwell-backend.onrender.com/api',
  );
  assert.equal(
    resolveApiBaseUrl('https://zestwell-backend.onrender.com'),
    'https://zestwell-backend.onrender.com/api',
  );
  assert.equal(
    resolveApiBaseUrl('https://zestwell-backend.onrender.com/'),
    'https://zestwell-backend.onrender.com/api',
  );
});
