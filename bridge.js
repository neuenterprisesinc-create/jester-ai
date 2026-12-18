#!/usr/bin/env node
// Jester PDF Editor: MCP bridge. MIT licence (see LICENSE next to this file).
//
// What this program does, all of it:
//   1. It talks MCP (JSON-RPC, one message per line) with the AI app that started it, on stdin and stdout.
//   2. It answers "initialize" and "tools/list" itself, from Jester's tool list (tools.json next to this file, or the
//      newer list Jester writes to its settings folder).
//   3. For "tools/call" it connects to Jester on this PC through a private pipe that only this Windows user can use,
//      proves it may (a random token Jester keeps in the user's own settings folder), and passes the call on. If
//      Jester isn't running, it starts it in the background.
// It reads no files besides those two JSON files, sends nothing over the internet, and runs no other program than
// Jester itself. Jester does the PDF work, asks the person before an app may use it, and never saves over a PDF until
// the person presses Save.
'use strict';
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const VERSION = '0.17.0';

/** Jester's settings folder (where it writes mcp.json): %APPDATA%\Jester on Windows. */
function settingsDir(env = process.env) {
  if (env.JESTER_MCP_DIR) return env.JESTER_MCP_DIR;
  if (process.platform === 'win32') return path.join(env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Jester');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'Jester');
  return path.join(env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Jester');
}
function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return null; } }

/** Where Jester is usually installed, if mcp.json doesn't say (a fresh install that never turned AI apps on). */
function defaultExe(env = process.env) {
  if (process.platform !== 'win32') return null;
  const p = path.join(env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'jester', 'Jester.exe');
  return fs.existsSync(p) ? p : null;
}

/**
 * The bridge. opts: { input, output (streams), dir (settings folder), tools, instructions (fallback list),
 * startJester(info) → child or null, connectTimeout ms, log(text) }.
 */
function runBridge(opts = {}) {
  const input = opts.input || process.stdin, output = opts.output || process.stdout;
  const dir = opts.dir || settingsDir();
  const log = opts.log || ((s) => process.stderr.write('[jester-mcp] ' + s + '\n'));
  const fallback = opts.tools || readJson(path.join(__dirname, 'tools.json')) || { tools: [], instructions: '' };
  const info = () => readJson(path.join(dir, 'mcp.json')) || {};
  const catalog = () => { const i = info(); return Array.isArray(i.tools) && i.tools.length ? i : fallback; };
  let clientInfo = { name: 'an AI app', version: '' };
  let jester = null; // { sock, pending: Map(id → resolve), ready: Promise }
  const send = (msg) => output.write(JSON.stringify(msg) + '\n');
  const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
  const fail = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });
  const toolError = (id, text) => reply(id, { content: [{ type: 'text', text }], isError: true });

  function connectOnce(i) {
    return new Promise((resolve, reject) => {
      if (!i.pipe || !i.token) return reject(new Error('no pipe'));
      const sock = net.connect(i.pipe);
      let buf = '';
      const pending = new Map();
      let welcomed = false;
      const t = setTimeout(() => { sock.destroy(); reject(new Error('no answer')); }, 5000);
      sock.on('error', (e) => { clearTimeout(t); if (!welcomed) reject(e); else drop(); });
      sock.on('close', () => { clearTimeout(t); if (!welcomed) reject(new Error('closed')); drop(); });
      const drop = () => {
        if (jester && jester.sock === sock) jester = null;
        for (const [id, r] of pending) { pending.delete(id); r({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'Jester closed before it answered. Nothing more was done; the person can check Jester.' }], isError: true } }); }
      };
      sock.on('data', (d) => {
        buf += d.toString('utf8');
        let n;
        while ((n = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, n); buf = buf.slice(n + 1);
          if (!line.trim()) continue;
          let m; try { m = JSON.parse(line); } catch (_) { continue; }
          if (!welcomed) {
            clearTimeout(t);
            if (m.jester === 'welcome') { welcomed = true; resolve({ sock, pending }); } else { sock.destroy(); reject(Object.assign(new Error(m.error || 'refused'), { refused: true, text: m.error })); }
            continue;
          }
          const r = pending.get(m.id);
          if (r) { pending.delete(m.id); r(m); }
        }
      });
      sock.on('connect', () => sock.write(JSON.stringify({ jester: 'hello', token: i.token, client: clientInfo, bridge: VERSION }) + '\n'));
    });
  }

  /** Connect to Jester, starting it in the background if it isn't running (up to about 40 s). */
  async function connect() {
    if (jester) return jester;
    let i = info();
    if (i.enabled === false) throw Object.assign(new Error('off'), { text: OFF });
    try { jester = await connectOnce(i); return jester; } catch (e) { if (e.refused) throw e; }
    const exe = i.exe || defaultExe();
    if (!exe && !opts.startJester) throw Object.assign(new Error('no jester'), { text: 'Jester isn’t running and couldn’t be found on this PC. Install Jester for Windows (free), open it, and turn on Settings → AI apps.' });
    const started = opts.startJester ? opts.startJester(i) : spawn(exe, [...(i.args || []), '--background'], { detached: true, stdio: 'ignore', windowsHide: false });
    if (started && started.unref) started.unref();
    const until = Date.now() + (opts.connectTimeout || 40000);
    while (Date.now() < until) {
      await new Promise((r) => setTimeout(r, 400));
      i = info();
      // the Jester just started says AI apps are off (its new mcp.json has no token): say so now, not after 40 s
      if (i.enabled === false && !i.token) throw Object.assign(new Error('off'), { text: OFF });
      try { jester = await connectOnce(i); return jester; } catch (e) { if (e.refused) throw e; }
    }
    throw Object.assign(new Error('timeout'), { text: 'Jester didn’t start in time. Ask the person to open Jester, then try again.' });
  }

  const OFF = 'AI apps are turned off in Jester. Ask the person to open Jester → Settings → AI apps and turn on “Let AI apps use Jester”.';
  let seq = 1;
  async function callTool(id, params) {
    let j;
    try { j = await connect(); } catch (e) { return toolError(id, e.text || ('Jester can’t be reached: ' + e.message)); }
    const fwd = seq++;
    const answer = await new Promise((resolve) => {
      j.pending.set(fwd, resolve);
      j.sock.write(JSON.stringify({ jsonrpc: '2.0', id: fwd, method: 'tools/call', params }) + '\n');
      inflight.set(id, fwd);
    });
    inflight.delete(id);
    if (answer.error) return fail(id, answer.error.code || -32603, answer.error.message || 'Jester had a problem.');
    reply(id, answer.result);
  }
  const inflight = new Map(); // the app's request id → the id sent to Jester (for cancelling)

  function handle(m) {
    if (!m || m.jsonrpc !== '2.0') return;
    const { id, method, params } = m;
    if (method === 'initialize') {
      const asked = params && params.protocolVersion;
      clientInfo = (params && params.clientInfo && typeof params.clientInfo.name === 'string') ? { name: String(params.clientInfo.name).slice(0, 80), version: String(params.clientInfo.version || '').slice(0, 40) } : clientInfo;
      return reply(id, { protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'jester', title: 'Jester PDF', version: VERSION }, instructions: catalog().instructions || '' });
    }
    if (method === 'notifications/initialized' || method === 'initialized') return;
    if (method === 'notifications/cancelled') {
      const fwd = params && inflight.get(params.requestId);
      if (fwd && jester) jester.sock.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: fwd } }) + '\n');
      return;
    }
    if (id === undefined) return; // other notifications
    if (method === 'ping') return reply(id, {});
    if (method === 'tools/list') return reply(id, { tools: catalog().tools });
    if (method === 'resources/list') return reply(id, { resources: [] });
    if (method === 'prompts/list') return reply(id, { prompts: [] });
    if (method === 'tools/call') {
      if (!params || typeof params.name !== 'string') return fail(id, -32602, 'tools/call needs a tool name.');
      if (!catalog().tools.some((t) => t.name === params.name)) return fail(id, -32602, `Unknown tool: ${params.name}`);
      callTool(id, { name: params.name, arguments: params.arguments || {} });
      return;
    }
    fail(id, -32601, `Method not found: ${method}`);
  }

  let buf = '';
  input.setEncoding && input.setEncoding('utf8');
  input.on('data', (d) => {
    buf += d;
    let n;
    while ((n = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, n).trim(); buf = buf.slice(n + 1);
      if (!line) continue;
      let m; try { m = JSON.parse(line); } catch (_) { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); continue; }
      if (Array.isArray(m)) m.forEach(handle); else handle(m);
    }
  });
  input.on('end', () => { if (jester) jester.sock.end(); if (opts.onEnd) opts.onEnd(); });
  log(`ready (settings in ${dir})`);
  return { handle };
}

module.exports = { runBridge, settingsDir, defaultExe, PROTOCOLS, VERSION };
if (require.main === module) runBridge({ onEnd: () => process.exit(0) });
