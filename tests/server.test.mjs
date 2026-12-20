import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify, createHmac } from 'node:crypto';
import { appJwt, verifySignature } from '../server/app.mjs';
import { server, handleWebhook } from '../server/main.mjs';

test('app JWT is RS256 and verifies with the public key', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwt = appJwt(42, privateKey.export({ type: 'pkcs1', format: 'pem' }), 1000);
  const [h, p, sig] = jwt.split('.');
  assert.deepEqual(JSON.parse(Buffer.from(p, 'base64url')), { iat: 940, exp: 1540, iss: '42' });
  assert.ok(createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, Buffer.from(sig, 'base64url')));
});

test('webhook signature check', () => {
  const body = Buffer.from('{"a":1}');
  const good = `sha256=${createHmac('sha256', 's3cret').update(body).digest('hex')}`;
  assert.equal(verifySignature('s3cret', body, good), true);
  assert.equal(verifySignature('s3cret', body, good.replace(/.$/, '0')), false);
  assert.equal(verifySignature('', body, good), false);
  assert.equal(verifySignature('s3cret', body, undefined), false);
});

test('server rejects unsigned webhooks and ignores repos outside the registry', async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
  assert.equal((await fetch(`${base}/webhook`, { method: 'POST', body: '{}' })).status, 401);
  assert.deepEqual((await (await fetch(`${base}/v1/repos`)).json()).repos, []);
  server.close();
  assert.equal(await handleWebhook('issues', { action: 'opened', repository: { full_name: 'someone/else' } }), 'not listed');
});
