#!/usr/bin/env node
// Pro Bono Code MCP server: JSON-RPC 2.0 over stdio, one message per line, no dependencies.
import { createInterface } from 'node:readline';
import { tools } from './tools.mjs';

const VERSION = '0.1.2';
const send = (msg) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');

async function handle(req) {
  const { id, method, params = {} } = req;
  if (id === undefined) return; // notification
  try {
    if (method === 'initialize') {
      return send({ id, result: { protocolVersion: params.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'pro-bono-code', version: VERSION },
        instructions: 'Pro Bono Code routes leftover weekly AI quota to agent-ready issues of verified non-profits. Every write posts from the donor\'s own GitHub account; confirm each project with the donor before claim.' } });
    }
    if (method === 'ping') return send({ id, result: {} });
    if (method === 'tools/list') {
      return send({ id, result: { tools: Object.entries(tools).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema, ...(t.annotations ? { annotations: t.annotations } : {}) })) } });
    }
    if (method === 'tools/call') {
      const t = tools[params.name];
      if (!t) return send({ id, error: { code: -32602, message: `Unknown tool ${params.name}` } });
      try {
        const out = await t.run(params.arguments || {});
        return send({ id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } });
      } catch (e) {
        return send({ id, result: { content: [{ type: 'text', text: e.message }], isError: true } });
      }
    }
    send({ id, error: { code: -32601, message: `Method not found: ${method}` } });
  } catch (e) {
    send({ id, error: { code: -32603, message: e.message } });
  }
}

createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try { req = JSON.parse(line); } catch { return send({ id: null, error: { code: -32700, message: 'Parse error' } }); }
  handle(req);
});
