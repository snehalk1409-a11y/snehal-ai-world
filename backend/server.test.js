const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');

test('API health, capabilities and safe paid-provider fallback', async () => {
  const port = 31000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    env: { ...process.env, PORT: String(port), ENABLE_PAID_VIDEO: 'false', MAX_DAILY_VIDEO_JOBS: '0' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    let ready = false;
    for (let i = 0; i < 60; i++) {
      if (child.exitCode !== null) throw Error('API exited before becoming ready');
      try { const r = await fetch('http://127.0.0.1:' + port + '/api/health'); if (r.ok) { ready = true; break; } } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(ready, true, 'API should start');
    const base = 'http://127.0.0.1:' + port;
    const health = await fetch(base + '/api/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, 'ok');
    const capabilities = await fetch(base + '/api/capabilities');
    assert.equal(capabilities.status, 200);
    const features = await capabilities.json();
    assert.equal(features.video_generation, false, 'Paid jobs must be disabled without spending controls');
    const voice = await fetch(base + '/api/voice', { method: 'POST' });
    assert.equal(voice.status, 503);
    assert.equal((await voice.json()).error, 'VOICE_ENGINE_NOT_CONFIGURED');
    const invalid = await fetch(base + '/api/videos', {
      method: 'POST', headers: { Origin: 'https://snehalk1409-a11y.github.io', 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'x' })
    });
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).error, 'INVALID_PROMPT');
    const disabled = await fetch(base + '/api/videos', {
      method: 'POST', headers: { Origin: 'https://snehalk1409-a11y.github.io', 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'A cinematic Marathi family scene' })
    });
    assert.equal(disabled.status, 503);
    assert.equal((await disabled.json()).error, 'VIDEO_ENGINE_NOT_CONFIGURED');
  } finally {
    child.kill();
    if (child.exitCode === null) await Promise.race([once(child, 'exit'), new Promise(resolve => setTimeout(resolve, 1000))]);
  }
});
