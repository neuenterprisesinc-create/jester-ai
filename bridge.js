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
// It reads its two JSON settings/catalog files and records bounded, local connection stages (no document data).
// It sends nothing over the internet and runs no other program than
// Jester itself. Jester does the PDF work, asks the person before an app may use it, and never saves over a PDF until
// the person presses Save.
'use strict';
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const crypto = require('crypto');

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
  if (process.platform === 'darwin') { const m = '/Applications/Jester PDF.app/Contents/MacOS/Jester PDF'; return fs.existsSync(m) ? m : null; } // 0.19 (J114)
  if (process.platform !== 'win32') return null;
  const p = path.join(env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', 'jester', 'Jester.exe');
  return fs.existsSync(p) ? p : null;
}

/** The installed Windows bridge runs Electron as Node. A background editor launch must run as Electron, not Node. */
function editorEnvironment(env = process.env) {
  const clean = { ...env };
  delete clean.ELECTRON_RUN_AS_NODE;
  delete clean.JESTER_MCP_SOURCE;
  delete clean.JESTER_MCP_CLIENT;
  return clean;
}

// Diagnostic labels are never used for authorization. Four fixed filenames; no raw client names, request data,
// paths, document names, tokens, or error messages are recorded. A failed diagnostic write never blocks MCP.
const HEALTH_STAGES = new Set(['started', 'discovery_fallback', 'initialized', 'catalog', 'pipe_authenticated', 'tool_completed', 'tool_error', 'pipe_access_denied', 'pipe_refused', 'editor_unavailable', 'editor_launch_failed', 'editor_timeout', 'editor_disconnected', 'disabled']);
const HEALTH_CLIENTS = new Set(['chatgpt', 'claude', 'other', 'unidentified']);
function healthClient(name, source) {
  if (/chatgpt|codex|openai/i.test(name || '')) return 'chatgpt';
  if (/claude/i.test(name || '')) return 'claude';
  return HEALTH_CLIENTS.has(source) ? source : name ? 'other' : 'unidentified';
}
function recordHealth(dir, client, stage, version) {
  if (!HEALTH_CLIENTS.has(client) || !HEALTH_STAGES.has(stage)) return;
  const target = path.join(dir, 'mcp-health-' + client + '.json');
  const tmp = target + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  try {
    // Only record for an existing profile; never create folders or follow an arbitrary client-supplied path.
    const data = { client, stage, at: new Date().toISOString(), version: typeof version === 'string' && /^\d+\.\d+\.\d+(?:[-+][a-z0-9.-]{1,40})?$/i.test(version) ? version : 'unknown' };
    fs.writeFileSync(tmp, JSON.stringify(data), { mode: 0o600, flag: 'wx' });
    fs.renameSync(tmp, target);
  } catch (_) { try { fs.unlinkSync(tmp); } catch (_) {} }
}
const pipeDenied = e => e && (e.code === 'EACCES' || e.code === 'EPERM');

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
  const source = process.env.JESTER_MCP_SOURCE;
  let healthIdentity = healthClient('', source);
  const health = stage => recordHealth(dir, healthIdentity, stage, catalog().version);
  health('started');
  let jester = null, connecting = null; // share a pending connection attempt; never replay a tool call
  // ChatGPT/Codex need only read-only licence status; keep the compatibility entitlement wait tool off their tool list.
  const openAIClient = () => process.env.JESTER_MCP_CLIENT === 'chatgpt' || /chatgpt|codex|openai/i.test(clientInfo.name);
  const availableTools = () => catalog().tools.filter(t => !openAIClient() || t.name !== 'wait_for_pro');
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
        if (jester && jester.sock === sock) { jester = null; if (pending.size) health('editor_disconnected'); }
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
            if (m.jester === 'welcome') { welcomed = true; health('pipe_authenticated'); resolve({ sock, pending }); } else { sock.destroy(); reject(Object.assign(new Error(m.error || 'refused'), { refused: true, text: m.error })); }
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
  function connect() {
    if (jester) return Promise.resolve(jester);
    if (!connecting) connecting = connectEditor().finally(() => { connecting = null; });
    return connecting;
  }
  async function connectEditor() {
    let i = info();
    if (i.enabled === false) throw connectionError('disabled', OFF);
    try { jester = await connectOnce(i); return jester; } catch (e) { checkConnectionError(e); }
    const exe = i.exe || defaultExe();
    if (!exe && !opts.startJester) throw connectionError('editor_unavailable', 'Jester isn’t running and couldn’t be found on this PC. Open Jester and check Settings → AI apps.');
    const started = opts.startJester ? opts.startJester(i) : spawn(exe, [...(i.args || []), '--background'], { detached: true, stdio: 'ignore', windowsHide: false, env: editorEnvironment() });
    let launchFailed = false;
    if (started && started.once) started.once('error', () => { launchFailed = true; });
    if (started && started.unref) started.unref();
    const until = Date.now() + (opts.connectTimeout || 40000);
    while (Date.now() < until) {
      await new Promise((r) => setTimeout(r, 400));
      i = info();
      // the Jester just started says AI apps are off (its new mcp.json has no token): say so now, not after 40 s
      if (launchFailed) throw connectionError('editor_launch_failed', 'Jester could not start. Open it manually and check Settings → AI apps.');
      if (i.enabled === false && !i.token) throw connectionError('disabled', OFF);
      try { jester = await connectOnce(i); return jester; } catch (e) { checkConnectionError(e); }
    }
    throw connectionError('editor_timeout', 'Jester didn’t start in time. Ask the person to open Jester, then try again.');
  }

  function connectionError(stage, text) { health(stage); return Object.assign(new Error(stage), { text }); }
  function checkConnectionError(e) {
    if (pipeDenied(e)) throw connectionError('pipe_access_denied', 'The AI app was denied access to Jester’s local connection. Check Settings → AI apps in Jester and restart the AI app. Do not change security settings.');
    if (e.refused) { health('pipe_refused'); throw e; }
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
    if (answer.error) { health('tool_error'); return fail(id, answer.error.code || -32603, answer.error.message || 'Jester had a problem.'); }
    health(answer.result?.isError ? 'tool_error' : 'tool_completed');
    reply(id, answer.result);
  }
  const inflight = new Map(); // the app's request id → the id sent to Jester (for cancelling)

  function handle(m) {
    if (!m || m.jsonrpc !== '2.0') return;
    const { id, method, params } = m;
    if (method === 'initialize') {
      const asked = params && params.protocolVersion;
      clientInfo = (params && params.clientInfo && typeof params.clientInfo.name === 'string') ? { name: String(params.clientInfo.name).slice(0, 80), version: String(params.clientInfo.version || '').slice(0, 40) } : clientInfo;
      if (process.env.JESTER_MCP_CLIENT === 'chatgpt') clientInfo = { name: 'ChatGPT', version: clientInfo.version };
      healthIdentity = healthClient(clientInfo.name, source);
      health('initialized');
      return reply(id, { protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'jester', title: 'Jester PDF', version: catalog().version || VERSION }, instructions: catalog().instructions || '' });
    }
    if (method === 'notifications/initialized' || method === 'initialized') return;
    if (method === 'notifications/cancelled') {
      const fwd = params && inflight.get(params.requestId);
      if (fwd && jester) jester.sock.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: fwd } }) + '\n');
      return;
    }
    if (id === undefined) return; // other notifications
    if (method === 'ping') return reply(id, {});
    if (method === 'tools/list') { health('catalog'); return reply(id, { tools: availableTools() }); }
    // Modern clients may try discovery first; keep the error correlated so they can fall back to initialize.
    if (method === 'server/discover') { health('discovery_fallback'); return fail(id, -32601, 'Method not found: server/discover'); }
    if (method === 'resources/list') return reply(id, { resources: [] });
    if (method === 'prompts/list') return reply(id, { prompts: [] });
    if (method === 'tools/call') {
      if (!params || typeof params.name !== 'string') return fail(id, -32602, 'tools/call needs a tool name.');
      if (!availableTools().some((t) => t.name === params.name)) return fail(id, -32602, `Unknown tool: ${params.name}`);
      callTool(id, { name: params.name, arguments: params.arguments == null ? {} : params.arguments });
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

module.exports = { runBridge, settingsDir, defaultExe, editorEnvironment, healthClient, recordHealth, HEALTH_STAGES, PROTOCOLS, VERSION };
if (require.main === module) runBridge({ onEnd: () => process.exit(0) });
