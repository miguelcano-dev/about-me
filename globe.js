// Small dotted globe: continents as dots, routes from Bogotá to US cities.
// mountGlobe(canvas, { lon, lat, ink, signal }) — draws only while the canvas is on screen.
function mountGlobe(cv, opt = {}) {
  const ctx = cv.getContext("2d"), D = Math.PI / 180;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ink = opt.ink || "234,230,220", signal = opt.signal || "255,106,61";
  const home = [4.71, -74.07];
  const cities = [["New York", 40.71, -74.0], ["Tampa", 27.95, -82.46], ["Chicago", 41.88, -87.63], ["Denver", 39.74, -104.99], ["San Francisco", 37.77, -122.42]];
  let lon = opt.lon ?? -90, lat = opt.lat ?? 24, W = 0, H = 0, land = [], visible = false, raf = 0;

  const vec = (la, lo) => { const a = la * D, o = lo * D; return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)]; };
  const slerp = (a, b, t) => { const d = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), s = Math.sin(d) || 1, k1 = Math.sin((1 - t) * d) / s, k2 = Math.sin(t * d) / s; return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2]; };
  function project(v, R, cx, cy, spin) {
    const lo = -(lon + spin) * D, la = lat * D, [x, y, z] = v;
    const x1 = x * Math.cos(lo) + z * Math.sin(lo), z1 = -x * Math.sin(lo) + z * Math.cos(lo);
    return [cx + x1 * R, cy - (y * Math.cos(la) - z1 * Math.sin(la)) * R, y * Math.sin(la) + z1 * Math.cos(la)];
  }
  function resize() { const dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }

  fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/land-110m.json").then(r => r.json()).then(topo => {
    const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
    const arcs = topo.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
    const ring = ids => ids.reduce((out, i) => { const pts = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; return out.concat(out.length ? pts.slice(1) : pts); }, []);
    const polys = [];
    topo.objects.land.geometries.forEach(g => (g.type === "Polygon" ? [g.arcs] : g.arcs).forEach(p => polys.push(ring(p[0]))));
    const boxes = polys.map(r => { let a = 180, b = -180, c = 90, d = -90; r.forEach(([x, y]) => { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }); return [a, b, c, d]; });
    const inside = (x, y) => polys.some((r, k) => {
      const B = boxes[k]; if (x < B[0] || x > B[1] || y < B[2] || y > B[3]) return false;
      let hit = false;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit; }
      return hit;
    });
    for (let la = -84; la <= 84; la += 2.2) { const step = 2.2 / Math.max(0.2, Math.cos(la * D)); for (let lo = -180; lo < 180; lo += step) if (inside(lo, la)) land.push(vec(la, lo)); }
    if (reduce) draw(0);
  }).catch(() => {});

  function draw(t) {
    const spin = reduce ? 0 : Math.sin(t / 6000) * 9, R = Math.min(W, H) * 0.46, cx = W / 2, cy = H / 2;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = `rgba(${ink},.22)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    const ds = Math.max(1.2, R / 150);
    for (const v of land) { const [x, y, z] = project(v, R, cx, cy, spin); if (z > 0) { ctx.fillStyle = `rgba(${ink},${0.12 + z * 0.5})`; ctx.fillRect(x, y, ds, ds); } }
    const a = vec(home[0], home[1]);
    cities.forEach(([name, la, lo], i) => {
      const b = vec(la, lo), N = 40; ctx.beginPath();
      for (let s = 0; s <= N; s++) { const tt = s / N, p = slerp(a, b, tt), lift = 1 + Math.sin(tt * Math.PI) * 0.15, [x, y] = project(p.map(n => n * lift), R, cx, cy, spin); s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.strokeStyle = `rgba(${signal},.9)`; ctx.lineWidth = 1.3; ctx.stroke();
      const [x, y, z] = project(b, R, cx, cy, spin);
      if (z > 0) { ctx.fillStyle = `rgb(${ink})`; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); if (R > 130) { ctx.font = "500 10.5px JetBrains Mono, monospace"; ctx.fillStyle = `rgba(${ink},.8)`; ctx.fillText(name, x + 7, y - 5); } }
      if (!reduce) { const tt = (t / 2000 + i * 0.21) % 1, p = slerp(a, b, tt), lift = 1 + Math.sin(tt * Math.PI) * 0.15, [px, py] = project(p.map(n => n * lift), R, cx, cy, spin); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(px, py, 2, 0, 7); ctx.fill(); }
    });
    const [hx, hy] = project(a, R, cx, cy, spin), pulse = reduce ? 0 : (t / 1400) % 1;
    ctx.strokeStyle = `rgba(${signal},${1 - pulse})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(hx, hy, 4 + pulse * 14, 0, 7); ctx.stroke();
    ctx.fillStyle = `rgb(${signal})`; ctx.beginPath(); ctx.arc(hx, hy, 4, 0, 7); ctx.fill();
    ctx.font = "500 11px JetBrains Mono, monospace"; ctx.fillText("Bogotá · GMT-5", hx + 10, hy + 15);
    if (visible && !reduce) raf = requestAnimationFrame(draw);
  }
  resize(); addEventListener("resize", () => { resize(); if (reduce) draw(0); });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; cancelAnimationFrame(raf); if (visible) { resize(); raf = requestAnimationFrame(draw); } }).observe(cv);
}
