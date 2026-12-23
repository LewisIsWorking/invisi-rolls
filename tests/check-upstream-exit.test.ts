import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../scripts/check-upstream.ts', import.meta.url));
const tempDirs: string[] = [];
const servers: Array<ReturnType<typeof createServer>> = [];

function makeTempBaseline() {
  const cwd = mkdtempSync(join(tmpdir(), 'invisi-upstream-'));
  tempDirs.push(cwd);
  mkdirSync(join(cwd, 'docs'), { recursive: true });
  writeFileSync(join(cwd, 'docs', 'upstream.json'), JSON.stringify({ foundry: '14.370', pf2e: '8.7.1', sf2e: '1.7.1', checked: '2026-11-28', note: 'test' }));
  return cwd;
}

function runCheck(cwd: string, env: Record<string, string> = {}) {
  return new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve) => {
    const child = spawn(process.execPath, [script], {
      cwd,
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += String(d); });
    child.stderr.on('data', (d) => { stderr += String(d); });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

function startServer(handler: (url: string) => { status?: number; body: string; headers?: Record<string, string> } | Promise<{ status?: number; body: string; headers?: Record<string, string> }>) {
  return new Promise<string>((resolve) => {
    const server = createServer(async (req, res) => {
      const out = await handler(req.url ?? '/');
      res.writeHead(out.status ?? 200, out.headers ?? { 'content-type': 'text/plain' });
      res.end(out.body);
    });
    servers.push(server);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('no addr');
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

afterEach(async () => {
  for (const server of servers.splice(0)) await new Promise<void>((r) => server.close(() => r()));
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('check-upstream exit codes', () => {
  it('exits 2, not 1, when foundryvtt.com cannot be reached', async () => {
    const cwd = makeTempBaseline();
    const result = await runCheck(cwd, { UPSTREAM_FOUNDRY_URL: 'http://127.0.0.1:9/' });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('Could not reach 127.0.0.1');
  });

  it('exits 2 when the releases API hangs past the timeout', async () => {
    const cwd = makeTempBaseline();
    const base = await startServer((url) => {
      if (url.startsWith('/releases')) {
        return { body: '<html><a title="Release 14.370 Update Notes"></a><span class="release-tag stable">Stable</span></html>', headers: { 'content-type': 'text/html' } };
      }
      return new Promise(() => {}); // hang forever
    });
    const start = Date.now();
    const result = await runCheck(cwd, {
      UPSTREAM_FOUNDRY_URL: `${base}/releases/`,
      UPSTREAM_RELEASES_URL: `${base}/github-releases`,
      UPSTREAM_TIMEOUT_MS: '300',
    });
    expect(Date.now() - start).toBeLessThan(5000);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('Could not reach');
  }, 10000);

  it('exits 1 with the drift when upstream is newer', async () => {
    const cwd = makeTempBaseline();
    const base = await startServer((url) => {
      if (url.startsWith('/releases')) {
        return { body: '<html><a title="Release 14.372 Update Notes"></a><span class="release-tag stable">Stable</span></html>', headers: { 'content-type': 'text/html' } };
      }
      return { body: JSON.stringify([{ tag_name: 'pf2e-8.7.2' }, { tag_name: 'sf2e-1.7.2' }]), headers: { 'content-type': 'application/json' } };
    });
    const result = await runCheck(cwd, {
      UPSTREAM_FOUNDRY_URL: `${base}/releases/`,
      UPSTREAM_RELEASES_URL: `${base}/github-releases`,
    });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('foundry: 14.370 -> 14.372');
  });

  it('exits 0 when upstream matches the baseline', async () => {
    const cwd = makeTempBaseline();
    const base = await startServer((url) => {
      if (url.startsWith('/releases')) {
        return { body: '<html><a title="Release 14.370 Update Notes"></a><span class="release-tag stable">Stable</span></html>', headers: { 'content-type': 'text/html' } };
      }
      return { body: JSON.stringify([{ tag_name: 'pf2e-8.7.1' }, { tag_name: 'sf2e-1.7.1' }]), headers: { 'content-type': 'application/json' } };
    });
    const result = await runCheck(cwd, {
      UPSTREAM_FOUNDRY_URL: `${base}/releases/`,
      UPSTREAM_RELEASES_URL: `${base}/github-releases`,
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Up to date');
  });
});

