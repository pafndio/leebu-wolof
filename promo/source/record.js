/* Enregistre pub.html en MP4 1080×1920, 30 images/s.
   Usage : node record.js <sortie.mp4> [secondes-à-prévisualiser...]
   Nécessite playwright (npm) et ffmpeg. */
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const FPS = 30;
(async () => {
  const out = process.argv[2];
  const stills = process.argv.slice(3).map(Number);
  const b = await chromium.launch({ args: ['--headless=new'], executablePath: process.env.CHROME || undefined });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.error('pageerror', e.message));
  await p.goto('file://' + path.join(__dirname, 'pub.html') + '?record');
  await p.evaluate(() => window.ready);
  await p.waitForTimeout(500);
  if (stills.length) {
    for (const t of stills) { await p.evaluate(t => window.render(t), t); await p.screenshot({ path: out.replace(/\.png$/, '') + '-' + t + '.png' }); }
    await b.close(); return;
  }
  const total = Math.round((await p.evaluate(() => window.DURATION)) * FPS);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < total; i++) {
    await p.evaluate(t => window.render(t), i / FPS);
    const buf = await p.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 90 === 0) console.log('image', i, '/', total);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await b.close();
  console.log('ok', out);
})();
