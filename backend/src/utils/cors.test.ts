import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_LOCAL_ORIGINS,
  isOriginAllowed,
  normalizeOrigin,
  parseAllowedOrigins,
} from './cors.js';

test('parseAllowedOrigins trims spaces, strips trailing slashes, and falls back to local defaults', () => {
  assert.deepEqual(parseAllowedOrigins(undefined), [...DEFAULT_LOCAL_ORIGINS]);
  assert.deepEqual(parseAllowedOrigins('   '), [...DEFAULT_LOCAL_ORIGINS]);
  assert.deepEqual(
    parseAllowedOrigins(
      ' http://localhost:3000/ , https://zestwell.vercel.app///, https://*.vercel.app ',
    ),
    [
      'http://localhost:3000',
      'https://zestwell.vercel.app',
      'https://*.vercel.app',
    ],
  );
});

test('isOriginAllowed handles exact matches, wildcard subdomains, wildcard *, and missing origin', () => {
  const allowed = [
    'http://localhost:3000',
    'https://zestwell.vercel.app',
    'https://*.vercel.app',
  ];

  // Healthchecks / non-browser requests without Origin
  assert.equal(isOriginAllowed(undefined, allowed), true);

  // Exact match with/without trailing slash
  assert.equal(isOriginAllowed('http://localhost:3000', allowed), true);
  assert.equal(isOriginAllowed('https://zestwell.vercel.app/', allowed), true);

  // Vercel preview wildcard match
  assert.equal(
    isOriginAllowed('https://zestwell-git-main-team7.vercel.app', allowed),
    true,
  );

  // Reject spoofing and disallowed origins
  assert.equal(isOriginAllowed('https://evilvercel.app', allowed), false);
  assert.equal(isOriginAllowed('https://attacker.com', allowed), false);

  // Wildcard * allows any origin
  assert.equal(isOriginAllowed('https://anything.example.com', ['*']), true);
  assert.equal(normalizeOrigin('https://example.com///'), 'https://example.com');
});
