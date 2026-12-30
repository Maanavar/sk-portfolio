/* The hero: the rings in the portrait's backdrop carry on across the page.
   One small fragment shader, no library. It sleeps when off screen. */
'use strict';

(function () {
  const { $, reduced } = window.SK;
  const hero = $('#home');
  const canvas = $('#rings');
  const portrait = $('#portrait');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });

  if (!gl) { hero.classList.add('no-gl'); return; }

  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
  const FRAG = `
    precision highp float;
    uniform vec2 uRes, uCenter, uPointer;
    uniform float uRadius, uTime, uPush, uDark, uPhone, uDpr;
    uniform vec3 uDrops[4]; /* x, y, age in seconds; age < 0 means unused */

    const float TAU = 6.2831853;
    float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
    float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

    void main() {
      vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
      vec2 q = px;

      /* The pointer pushes the rings aside like cloth */
      vec2 away = px - uPointer;
      float reach = uRadius * 0.85;
      float bump = exp(-dot(away, away) / (reach * reach));
      q -= away * bump * 0.34 * uPush;

      /* Clicks send a wave through them */
      for (int i = 0; i < 4; i++) {
        float age = uDrops[i].z;
        if (age < 0.0) continue;
        vec2 from = px - uDrops[i].xy;
        float dist = length(from) + 0.001;
        float front = age * uRadius * 2.6;
        float band = exp(-pow((dist - front) / (uRadius * 0.28), 2.0));
        q += (from / dist) * band * uRadius * 0.17 * exp(-age * 1.1);
      }

      vec2 d = q - uCenter;
      float r = length(d);
      float gap = uRadius * 0.165;
      float first = uRadius * 1.13;
      float k = floor((r - first) / gap + 0.5);

      vec4 color = vec4(0.0);
      if (k >= 0.0 && k < 34.0) {
        float seed = hash(k + 3.0);
        float ring = first + k * gap;
        float dir = mod(k, 2.0) < 1.0 ? 1.0 : -1.0;
        float turn = seed * TAU + dir * uTime * (0.10 + 0.10 * hash(k + 9.0));
        float halfSpan = mix(1.15, 2.75, hash(k + 21.0));

        float angle = atan(d.y, d.x) - turn;
        angle = mod(angle + TAU * 0.5, TAU) - TAU * 0.5;

        float w = gap * 0.24;
        float body = abs(r - ring) - w;
        float shape = abs(angle) < halfSpan ? body : 1e5;

        /* round ends, slightly larger than the line, as in the portrait */
        vec2 e1 = uCenter + ring * vec2(cos(turn + halfSpan), sin(turn + halfSpan));
        vec2 e2 = uCenter + ring * vec2(cos(turn - halfSpan), sin(turn - halfSpan));
        float caps = min(length(q - e1), length(q - e2)) - w * 1.5;
        float dist = min(shape, caps);
        float ink = 1.0 - smoothstep(-0.8 * uDpr, 0.8 * uDpr, dist);

        vec3 red = vec3(0.941, 0.161, 0.255);
        vec3 pink = vec3(1.0, 0.498, 0.682);
        vec3 mustard = vec3(0.992, 0.733, 0.071);
        vec3 navy = mix(vec3(0.059, 0.129, 0.278), vec3(0.20, 0.36, 0.72), uDark);
        vec3 hue = mix(red, pink, clamp(0.5 + d.x / (uRadius * 4.0), 0.0, 1.0));
        float pick = mod(k, 5.0);
        if (pick > 1.5 && pick < 2.5) hue = mustard;
        if (pick > 3.5) hue = navy;

        /* Quiet where the words are, full around the portrait */
        float near = 1.0 - smoothstep(1.5, 6.0, r / uRadius);
        float drift = abs(px.y / uRes.y - 0.36);
        float start = 0.32 + smoothstep(0.18, 0.42, drift) * 0.20;
        float side = mix(smoothstep(start, start + 0.32, px.x / uRes.x), 1.0, uPhone);
        float below = mix(1.0, 1.0 - smoothstep(uCenter.y + uRadius * 0.75, uCenter.y + uRadius * 1.7, px.y), uPhone);
        float a = ink * mix(0.35, 1.0, near) * side * below;
        hue += (grain(gl_FragCoord.xy) - 0.5) * 0.05;
        color = vec4(clamp(hue, 0.0, 1.0) * a, a);
      }
      gl_FragColor = color;
    }`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (error) {
    console.warn('Rings are off:', error.message);
    hero.classList.add('no-gl');
    return;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);

  const loc = {};
  ['uRes', 'uCenter', 'uPointer', 'uRadius', 'uTime', 'uPush', 'uDark', 'uPhone', 'uDpr', 'uDrops']
    .forEach(name => { loc[name] = gl.getUniformLocation(program, name); });

  let dpr = 1, center = [0, 0], radius = 100;
  const pointer = { x: -999, y: -999, tx: -999, ty: -999, push: 0, pushTarget: 0, vel: 0 };
  const drops = [];
  let time = 20, last = 0, frame = 0, onScreen = true;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const box = hero.getBoundingClientRect();
    const disc = portrait.getBoundingClientRect();
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    center = [(disc.left - box.left + disc.width / 2) * dpr, (disc.top - box.top + disc.height / 2) * dpr];
    radius = (disc.width / 2) * dpr;
    draw();
  }

  function draw() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark' ? 1 : 0;
    gl.uniform2f(loc.uRes, canvas.width, canvas.height);
    gl.uniform2f(loc.uCenter, center[0], center[1]);
    gl.uniform2f(loc.uPointer, pointer.x * dpr, pointer.y * dpr);
    gl.uniform1f(loc.uRadius, radius);
    gl.uniform1f(loc.uTime, time);
    gl.uniform1f(loc.uPush, pointer.push);
    gl.uniform1f(loc.uDark, dark);
    gl.uniform1f(loc.uPhone, window.innerWidth <= 860 ? 1 : 0);
    gl.uniform1f(loc.uDpr, dpr);
    const flat = new Float32Array(12).fill(-1);
    drops.forEach((drop, i) => { flat[i * 3] = drop.x * dpr; flat[i * 3 + 1] = drop.y * dpr; flat[i * 3 + 2] = drop.age; });
    gl.uniform3fv(loc.uDrops, flat);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    pointer.x += (pointer.tx - pointer.x) * 0.16;
    pointer.y += (pointer.ty - pointer.y) * 0.16;
    pointer.vel = (pointer.vel + (pointer.pushTarget - pointer.push) * 0.06) * 0.84;
    pointer.push += pointer.vel;
    for (let i = drops.length - 1; i >= 0; i--) {
      drops[i].age += dt;
      if (drops[i].age > 4) drops.splice(i, 1);
    }
    draw();
    frame = requestAnimationFrame(loop);
  }
  function run() {
    const should = onScreen && !document.hidden && !reduced.matches;
    if (should && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
    if (!should && frame) { cancelAnimationFrame(frame); frame = 0; }
  }

  function local(event) {
    const box = hero.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }
  hero.addEventListener('pointermove', event => {
    const at = local(event);
    if (pointer.pushTarget === 0) { pointer.x = at.x; pointer.y = at.y; }
    pointer.tx = at.x;
    pointer.ty = at.y;
    pointer.pushTarget = 1;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.pushTarget = 0; });

  function drop(x, y) {
    if (drops.length === 4) drops.shift();
    drops.push({ x, y, age: 0 });
  }
  hero.addEventListener('pointerdown', event => { const at = local(event); drop(at.x, at.y); });

  /* Used by the "vanakkam" greeting */
  window.SK.greet = function () {
    window.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
    window.SK.toast('வணக்கம்! Thanks for saying hello.');
    [0, 260, 520].forEach(delay => setTimeout(() => drop(center[0] / dpr, center[1] / dpr), 500 + delay));
  };

  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); hero.classList.add('no-gl'); onScreen = false; run(); });
  new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting; run(); }).observe(hero);
  document.addEventListener('visibilitychange', run);
  document.addEventListener('sk:theme', draw);
  reduced.addEventListener('change', () => { run(); draw(); });
  new ResizeObserver(resize).observe(hero);
  resize();
  run();
})();
