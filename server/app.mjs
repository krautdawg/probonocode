// GitHub App auth with node:crypto only: app JWT, installation tokens, webhook signatures.
import { createSign, createHmac, timingSafeEqual } from 'node:crypto';

const b64url = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

export function appJwt(appId, pem, now = Math.floor(Date.now() / 1000)) {
  const unsigned = `${b64url({ alg: 'RS256', typ: 'JWT' })}.${b64url({ iat: now - 60, exp: now + 540, iss: String(appId) })}`;
  return `${unsigned}.${createSign('RSA-SHA256').update(unsigned).sign(pem).toString('base64url')}`;
}

export function verifySignature(secret, raw, header) {
  if (!secret || !header?.startsWith('sha256=')) return false;
  const want = Buffer.from(`sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`);
  const got = Buffer.from(header);
  return want.length === got.length && timingSafeEqual(want, got);
}

export function createApp({ appId, pem }) {
  const byOwner = new Map(); // owner (lower case) -> installation id or null
  const tokens = new Map(); // installation id -> { token, until }

  async function asApp(path, method = 'GET') {
    const res = await fetch(`https://api.github.com${path}`, { method, headers: { authorization: `Bearer ${appJwt(appId, pem)}`, accept: 'application/vnd.github+json', 'user-agent': 'pro-bono-code-server' } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GitHub App ${method} ${path}: ${res.status}`);
    return res.json();
  }

  let slug = null;
  async function refreshInstallations() {
    slug ||= (await asApp('/app')).slug;
    byOwner.clear();
    for (const i of (await asApp('/app/installations?per_page=100')) || []) byOwner.set(i.account.login.toLowerCase(), i.id);
    return [...byOwner.entries()];
  }

  async function installationToken(id) {
    const hit = tokens.get(id);
    if (hit && hit.until > Date.now()) return hit.token;
    const t = await asApp(`/app/installations/${id}/access_tokens`, 'POST');
    tokens.set(id, { token: t.token, until: Date.parse(t.expires_at) - 5 * 60e3 });
    return t.token;
  }

  // Owner's installation for its repos; any installation for public reads elsewhere (5000 requests an hour instead of 60).
  async function tokenFor(path) {
    const owner = /^\/repos\/([^/]+)\//.exec(path)?.[1]?.toLowerCase();
    const id = (owner && byOwner.get(owner)) || byOwner.values().next().value;
    return id ? installationToken(id) : null;
  }

  const installedOn = (owner) => byOwner.has(String(owner).toLowerCase());
  return { refreshInstallations, tokenFor, installedOn, botLogin: () => `${slug}[bot]` };
}
