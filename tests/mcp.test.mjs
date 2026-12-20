import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

test('stdio MCP server answers initialize and lists tools', async () => {
  const p = spawn(process.execPath, ['plugins/pro-bono-code/server/index.mjs'], { env: { ...process.env, PROBONO_HOME: '/tmp/pbc-test-none' } });
  const lines = [];
  p.stdout.on('data', (d) => lines.push(...d.toString().trim().split('\n')));
  p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }) + '\n');
  p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
  p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'checkpoint', arguments: { repo: 'o/r', issue: 1, done: 'x' } } }) + '\n');
  await new Promise((r) => setTimeout(r, 1500));
  p.kill();
  const msgs = lines.map((l) => JSON.parse(l));
  assert.equal(msgs.find((m) => m.id === 1).result.serverInfo.name, 'pro-bono-code');
  const names = msgs.find((m) => m.id === 2).result.tools.map((t) => t.name);
  for (const n of ['offers', 'claim', 'heartbeat', 'checkpoint', 'release', 'submit', 'review', 'status']) assert.ok(names.includes(n), n);
  const bad = msgs.find((m) => m.id === 3).result;
  assert.equal(bad.isError, true);
});
