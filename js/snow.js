// Decorative snowfall and string lights, shared by both pages.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const lights = document.createElement('div');
lights.className = 'lights';
lights.setAttribute('aria-hidden', 'true');
for (let i = 0; i < 24; i++) lights.append(document.createElement('i'));
document.body.prepend(lights);

if (!reduced) {
  const canvas = document.createElement('canvas');
  canvas.className = 'snow';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const flakes = Array.from({ length: 90 }, () => ({
    x: Math.random(), y: Math.random(),
    r: 1 + Math.random() * 2.5, drift: Math.random() * Math.PI * 2,
  }));
  const resize = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  addEventListener('resize', resize);
  resize();
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(now - last, 100) / 1000;
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(255,255,255,.65)';
    for (const f of flakes) {
      f.y += (f.r * 14 * dt) / canvas.height * 1.5;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      const x = f.x * canvas.width + Math.sin(now / 1800 + f.drift) * 14;
      ctx.beginPath();
      ctx.arc(x, f.y * canvas.height, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
