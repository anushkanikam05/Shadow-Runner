'use strict';

// ─── AUDIO ENGINE ────────────────────────────────────────────────────────────
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
let musicGain = null, sfxGain = null;
let musicNode = null;
let muted = false;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new AudioCtx();
    musicGain = audioCtx.createGain(); musicGain.gain.value = 0.3;
    sfxGain   = audioCtx.createGain(); sfxGain.gain.value = 0.5;
    musicGain.connect(audioCtx.destination);
    sfxGain.connect(audioCtx.destination);
  }
  return audioCtx;
}

function playMusic() {
  const ctx = getAudioCtx();
  if (musicNode) { try { musicNode.stop(); } catch(e){} musicNode = null; }

  // Procedural chiptune-style loop using oscillators
  const bpm = 130;
  const beat = 60 / bpm;
  const totalBeats = 16;
  const totalTime = beat * totalBeats;

  // Bass line notes (freq, beat-offset)
  const bassLine = [
    [55, 0], [55, 1], [73, 2], [55, 3],
    [62, 4], [62, 5], [82, 6], [62, 7],
    [49, 8], [49, 9], [65, 10],[49, 11],
    [58, 12],[58, 13],[77, 14],[58, 15],
  ];
  // Lead melody (freq, beat, duration-beats)
  const lead = [
    [220, 0, 0.5],[261, 0.5, 0.5],[293, 1, 1],[293, 2, 0.5],[261, 2.5, 0.5],
    [220, 3, 1],[196, 4, 0.5],[220, 4.5, 0.5],[261, 5, 1],[293, 6, 0.5],
    [329, 6.5, 0.5],[349, 7, 1],[329, 8, 0.5],[293, 8.5, 0.5],[261, 9, 1],
    [220, 10, 0.5],[196, 10.5, 0.5],[174, 11, 1],[196, 12, 0.5],[220, 12.5, 0.5],
    [261, 13, 1],[293, 14, 0.5],[261, 14.5, 0.5],[220, 15, 1],
  ];

  const masterGain = ctx.createGain();
  masterGain.connect(musicGain);

  function scheduleMusic(startTime) {
    bassLine.forEach(([freq, beatOff]) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = freq;
      g.gain.setValueAtTime(0, startTime + beatOff * beat);
      g.gain.linearRampToValueAtTime(0.18, startTime + beatOff * beat + 0.01);
      g.gain.linearRampToValueAtTime(0, startTime + beatOff * beat + beat * 0.9);
      osc.connect(g); g.connect(masterGain);
      osc.start(startTime + beatOff * beat);
      osc.stop(startTime + beatOff * beat + beat);
    });
    lead.forEach(([freq, beatOff, dur]) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square'; osc.frequency.value = freq;
      g.gain.setValueAtTime(0, startTime + beatOff * beat);
      g.gain.linearRampToValueAtTime(0.08, startTime + beatOff * beat + 0.02);
      g.gain.linearRampToValueAtTime(0, startTime + beatOff * beat + dur * beat * 0.85);
      osc.connect(g); g.connect(masterGain);
      osc.start(startTime + beatOff * beat);
      osc.stop(startTime + beatOff * beat + dur * beat);
    });
  }

  let loop = true;
  let startTime = ctx.currentTime + 0.05;
  scheduleMusic(startTime);

  const interval = setInterval(() => {
    if (!loop || muted) { clearInterval(interval); masterGain.disconnect(); return; }
    startTime += totalTime;
    scheduleMusic(startTime);
  }, totalTime * 1000 - 100);

  musicNode = { stop: () => { loop = false; clearInterval(interval); try { masterGain.disconnect(); } catch(e){} } };
}

function playSfx(type) {
  if (muted) return;
  const ctx = getAudioCtx();
  const g = ctx.createGain();
  g.connect(sfxGain);

  if (type === 'jump') {
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.setValueAtTime(320, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(640, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.3, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.18);
    osc.connect(g); osc.start(); osc.stop(ctx.currentTime + 0.18);
  } else if (type === 'hit') {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 800;
    src.connect(filter); filter.connect(g);
    g.gain.setValueAtTime(0.6, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
    src.start(); src.stop(ctx.currentTime + 0.3);
  } else if (type === 'boost') {
    [523, 659, 784, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'square'; osc.frequency.value = freq;
      og.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.06);
      og.gain.linearRampToValueAtTime(0, ctx.currentTime + i * 0.06 + 0.1);
      osc.connect(og); og.connect(sfxGain);
      osc.start(ctx.currentTime + i * 0.06);
      osc.stop(ctx.currentTime + i * 0.06 + 0.1);
    });
  }
}

function setMuted(val) {
  muted = val;
  if (muted) { if (musicNode) { musicNode.stop(); musicNode = null; } }
  else playMusic();
  document.querySelectorAll('.btn-mute').forEach(b => b.textContent = muted ? '🔇' : '🔊');
}

// ─── DOM REFS ─────────────────────────────────────────────────────────────────
const screens = { start: document.getElementById('start-screen'), game: document.getElementById('game-screen'), over: document.getElementById('gameover-screen') };
const canvas = document.getElementById('game-canvas');
const ctx2d = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score-display');
const speedDisplay = document.getElementById('speed-display');
const zoneIndicator = document.getElementById('zone-indicator');
const syncBar = document.getElementById('sync-bar');
const finalScore = document.getElementById('final-score');
const bestScoreEl = document.getElementById('best-score');
const goReason = document.getElementById('go-reason');

// Sync flash overlay
const syncFlash = document.createElement('div');
syncFlash.id = 'sync-flash';
document.body.appendChild(syncFlash);

function showScreen(name) {
  Object.entries(screens).forEach(([k, el]) => el.classList.toggle('active', k === name));
}

// ─── GAME CONSTANTS ───────────────────────────────────────────────────────────
const LANES = 3;
const SHADOW_DELAY_FRAMES = 90; // ~1.5s at 60fps
const BASE_SPEED = 4.5;
const OBSTACLE_HEIGHT = 40;
const PLAYER_HEIGHT = 44;
const PLAYER_WIDTH = 26;
const JUMP_FORCE = -14;
const GRAVITY = 0.6;
const TRAIL_LENGTH = 18;
const PARTICLE_COUNT = 6;

// ─── GAME STATE ───────────────────────────────────────────────────────────────
let state = {};
let bestScore = 0;
let animId = null;
let lastTime = 0;

function laneX(lane, w) {
  const laneW = w / LANES;
  return laneW * lane + laneW / 2;
}

function initState() {
  const w = canvas.width, h = canvas.height;
  const groundY = h * 0.72;
  state = {
    running: false,
    score: 0,
    speed: BASE_SPEED,
    frame: 0,
    groundY,
    player: {
      lane: 1, targetLane: 1,
      x: laneX(1, w), y: groundY,
      vy: 0, jumping: false,
      trail: [], opacity: 1,
    },
    shadow: {
      lane: 1,
      x: laneX(1, w), y: groundY,
      vy: 0, jumping: false,
      trail: [], opacity: 0.55,
      frozen: false, instant: false,
    },
    history: [],   // { lane, x, y, vy, jumping }
    obstacles: [],
    particles: [],
    bgLayers: [
      { x: 0, speed: 0.3, color: '#0a1a2e' },
      { x: 0, speed: 0.7, color: '#0d2040' },
      { x: 0, speed: 1.2, color: '#0f2548' },
    ],
    zone: null,      // 'slow' | 'sync' | 'freeze' | null
    zoneTimer: 0,
    nextZone: 300,
    syncBoost: 0,
    syncActive: false,
    obstacleCooldown: 0,
    nextObstacle: 80,
    delayFrames: SHADOW_DELAY_FRAMES,
    flashTimer: 0,
    laneTransitionT: 1,
    shadowLaneTransitionT: 1,
    shadowFlicker: 0,
  };
}

// ─── OBSTACLES ────────────────────────────────────────────────────────────────
const OBSTACLE_TYPES = ['block', 'low', 'tall', 'gap'];

function spawnObstacle() {
  const w = canvas.width, h = canvas.height;
  const lane = Math.floor(Math.random() * LANES);
  const type = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
  let ow = 28, oh = OBSTACLE_HEIGHT, mustJump = false;
  if (type === 'low')  { oh = 22; mustJump = false; }
  if (type === 'tall') { oh = 70; mustJump = true; }
  if (type === 'block'){ oh = OBSTACLE_HEIGHT; }
  state.obstacles.push({
    lane, x: w + 40, y: state.groundY - oh,
    w: ow, h: oh, type, mustJump,
    color: type === 'tall' ? '#ff3366' : '#b347ff',
  });
}

// ─── PARTICLES ────────────────────────────────────────────────────────────────
function spawnParticles(x, y, color, count = PARTICLE_COUNT) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 3;
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2,
      life: 1, decay: 0.03 + Math.random() * 0.04, r: 2 + Math.random() * 3,
      color,
    });
  }
}

// ─── INPUT ────────────────────────────────────────────────────────────────────
let touchStartX = 0, touchStartY = 0;

document.addEventListener('keydown', e => {
  if (!state.running) return;
  if (e.code === 'ArrowLeft')  moveLane(-1);
  if (e.code === 'ArrowRight') moveLane(1);
  if (e.code === 'Space') { e.preventDefault(); doJump(); }
});

canvas.addEventListener('touchstart', e => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });

canvas.addEventListener('touchend', e => {
  if (!state.running) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 30) {
    moveLane(dx > 0 ? 1 : -1);
  } else if (Math.abs(dy) < 40) {
    doJump();
  }
}, { passive: true });

function moveLane(dir) {
  const p = state.player;
  const newLane = Math.max(0, Math.min(LANES - 1, p.targetLane + dir));
  if (newLane !== p.targetLane) {
    p.targetLane = newLane;
    p.laneTransitionT = 0;
    spawnParticles(p.x, p.y + PLAYER_HEIGHT / 2, '#00f5ff', 4);
  }
}

function doJump() {
  if (!state.player.jumping) {
    state.player.jumping = true;
    state.player.vy = JUMP_FORCE;
    playSfx('jump');
  }
}

// ─── CORE UPDATE ─────────────────────────────────────────────────────────────
function update(dt) {
  if (!state.running) return;
  const { player: p, shadow: s } = state;
  const w = canvas.width, h = canvas.height;

  state.frame++;
  state.score += state.speed * 0.05;
  state.speed = BASE_SPEED + Math.log(1 + state.score / 300) * 1.8;

  // Zone logic
  state.zoneTimer--;
  if (state.zoneTimer <= 0) {
    state.zone = null;
    state.nextZone -= 1;
    state.nextZone = Math.max(state.nextZone, 0);
  }
  if (state.frame >= state.nextZone && state.zone === null) {
    const zones = ['slow', 'sync', 'freeze'];
    state.zone = zones[Math.floor(Math.random() * zones.length)];
    state.zoneTimer = 180;
    state.nextZone = state.frame + 400 + Math.random() * 300;
  }

  // Derive delay from zone
  let delay = state.delayFrames;
  if (state.zone === 'slow')   delay = Math.min(150, state.delayFrames + 30);
  if (state.zone === 'sync')   delay = 0;
  if (state.zone === 'freeze') { s.frozen = true; }
  else { s.frozen = false; }

  // Zone display
  const zoneNames = { slow: '⧖ SLOW ZONE', sync: '◈ SYNC ZONE', freeze: '❄ FREEZE ZONE' };
  zoneIndicator.textContent = state.zone ? zoneNames[state.zone] : '';

  // Increase delay slightly over time
  state.delayFrames = Math.min(SHADOW_DELAY_FRAMES + Math.floor(state.score / 1000) * 5, 160);

  // Player lane transition
  if (p.laneTransitionT < 1) {
    p.laneTransitionT = Math.min(1, p.laneTransitionT + 0.12);
  }
  const prevLaneX = p.x;
  const targetX = laneX(p.targetLane, w);
  p.x += (targetX - p.x) * 0.18;
  p.lane = p.targetLane;

  // Player jump physics
  if (p.jumping || p.y < state.groundY) {
    p.vy += GRAVITY;
    p.y += p.vy;
    if (p.y >= state.groundY) {
      p.y = state.groundY; p.vy = 0; p.jumping = false;
    }
  }

  // Record history for shadow
  state.history.push({ lane: p.targetLane, x: p.x, y: p.y, vy: p.vy, jumping: p.jumping });
  if (state.history.length > 240) state.history.shift();

  // Shadow follows history with delay
  if (!s.frozen) {
    const replayIdx = Math.max(0, state.history.length - 1 - delay);
    const past = state.history[replayIdx];
    if (past) {
      s.x += (past.x - s.x) * 0.22;
      s.y = past.y;
      s.lane = past.lane;
      s.jumping = past.jumping;
    }
  }

  // Shadow flicker
  state.shadowFlicker++;
  if (state.shadowFlicker > 60 + Math.random() * 180) {
    state.shadowFlicker = 0;
  }
  const flicker = state.shadowFlicker < 5 ? 0.3 + Math.random() * 0.3 : 0.55;
  s.opacity = flicker;

  // Trails
  p.trail.push({ x: p.x, y: p.y, t: 1 });
  if (p.trail.length > TRAIL_LENGTH) p.trail.shift();
  p.trail.forEach(t => t.t -= 1 / TRAIL_LENGTH);

  s.trail.push({ x: s.x, y: s.y, t: 1 });
  if (s.trail.length > TRAIL_LENGTH) s.trail.shift();
  s.trail.forEach(t => t.t -= 1 / TRAIL_LENGTH);

  // Obstacles
  state.obstacleCooldown--;
  if (state.obstacleCooldown <= 0 && state.frame > state.nextObstacle) {
    spawnObstacle();
    const base = 55 - Math.min(30, state.speed * 2);
    state.obstacleCooldown = base + Math.random() * 40;
  }

  state.obstacles.forEach(obs => {
    obs.x -= state.speed;
  });
  state.obstacles = state.obstacles.filter(obs => obs.x > -100);

  // Collision detection
  function hitCheck(entity) {
    for (const obs of state.obstacles) {
      const ex = entity.x, ey = entity.y;
      const exLeft  = ex - PLAYER_WIDTH / 2;
      const exRight = ex + PLAYER_WIDTH / 2;
      const exTop   = ey - PLAYER_HEIGHT;
      const exBot   = ey;
      const oxLeft  = obs.x;
      const oxRight = obs.x + obs.w;
      const oyTop   = obs.y;
      const oyBot   = obs.y + obs.h;
      if (exRight > oxLeft + 4 && exLeft < oxRight - 4 &&
          exBot > oyTop + 4 && exTop < oyBot - 4) return true;
    }
    return false;
  }

  if (hitCheck(p) || hitCheck(s)) {
    triggerGameOver(hitCheck(p) ? 'Player hit an obstacle' : 'Your shadow hit an obstacle');
    return;
  }

  // Sync boost mechanic
  const laneDiff = Math.abs(p.x - s.x);
  const yDiff = Math.abs(p.y - s.y);
  const synced = laneDiff < 20 && yDiff < 20;
  if (synced) {
    state.syncBoost = Math.min(100, state.syncBoost + 1.5);
  } else {
    state.syncBoost = Math.max(0, state.syncBoost - 0.8);
  }
  syncBar.style.width = state.syncBoost + '%';

  if (state.syncBoost >= 100 && !state.syncActive) {
    state.syncActive = true;
    playSfx('boost');
    syncFlash.classList.add('active');
    setTimeout(() => syncFlash.classList.remove('active'), 200);
    spawnParticles(p.x, p.y - PLAYER_HEIGHT / 2, '#ffd700', 16);
    state.score += 50;
  }
  if (state.syncBoost < 90) state.syncActive = false;

  const multiplier = state.syncActive ? 2 : 1;
  state.score += state.syncActive ? 0.05 : 0;

  // Particles
  state.particles.forEach(pt => {
    pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.15; pt.life -= pt.decay;
  });
  state.particles = state.particles.filter(pt => pt.life > 0);

  // BG parallax
  state.bgLayers.forEach(layer => {
    layer.x -= layer.speed * state.speed * 0.3;
    if (layer.x < -w) layer.x += w;
  });

  // HUD
  const displayScore = Math.floor(state.score);
  scoreDisplay.textContent = displayScore;
  speedDisplay.textContent = state.speed.toFixed(1);

  // Score pop animation
  if (state.frame % 30 === 0) {
    scoreDisplay.classList.add('pop');
    setTimeout(() => scoreDisplay.classList.remove('pop'), 100);
  }

  state.flashTimer = Math.max(0, state.flashTimer - 1);
}

// ─── DRAW ─────────────────────────────────────────────────────────────────────
function draw() {
  const w = canvas.width, h = canvas.height;
  ctx2d.clearRect(0, 0, w, h);

  drawBackground(w, h);
  drawGround(w, h);
  drawLaneMarkers(w, h);
  drawObstacles(w, h);
  drawTrail(state.shadow, '#9933ff', 0.4);
  drawTrail(state.player, '#00f5ff', 0.5);
  drawShadow(w, h);
  drawPlayer(w, h);
  drawParticles();
  if (state.syncActive) drawSyncAura(w, h);
  drawZoneTint(w, h);
}

function drawBackground(w, h) {
  ctx2d.fillStyle = '#030a1a';
  ctx2d.fillRect(0, 0, w, h);

  // Stars
  ctx2d.fillStyle = '#ffffff';
  for (let i = 0; i < 60; i++) {
    const sx = ((i * 137.5 + state.frame * 0.2) % w);
    const sy = (i * 79.3) % (h * 0.7);
    const ss = i % 3 === 0 ? 1.5 : 0.8;
    ctx2d.globalAlpha = 0.3 + (Math.sin(state.frame * 0.05 + i) * 0.2);
    ctx2d.beginPath(); ctx2d.arc(sx, sy, ss, 0, Math.PI * 2); ctx2d.fill();
  }
  ctx2d.globalAlpha = 1;

  // BG grid lines (parallax)
  ctx2d.strokeStyle = '#0d2540';
  ctx2d.lineWidth = 1;
  const gridSpacing = 80;
  for (let i = 0; i < 10; i++) {
    const x = ((i * gridSpacing + state.bgLayers[1].x) % w + w) % w;
    ctx2d.beginPath(); ctx2d.moveTo(x, 0); ctx2d.lineTo(x, state.groundY);
    ctx2d.stroke();
  }
}

function drawGround(w, h) {
  // Ground plane
  const grad = ctx2d.createLinearGradient(0, state.groundY, 0, h);
  grad.addColorStop(0, '#0a2040');
  grad.addColorStop(1, '#030a1a');
  ctx2d.fillStyle = grad;
  ctx2d.fillRect(0, state.groundY, w, h - state.groundY);

  // Glowing ground line
  ctx2d.shadowColor = '#00f5ff';
  ctx2d.shadowBlur = 12;
  ctx2d.strokeStyle = '#00c4cc';
  ctx2d.lineWidth = 2;
  ctx2d.beginPath();
  ctx2d.moveTo(0, state.groundY);
  ctx2d.lineTo(w, state.groundY);
  ctx2d.stroke();
  ctx2d.shadowBlur = 0;

  // Receding lines
  ctx2d.strokeStyle = '#0d3060';
  ctx2d.lineWidth = 1;
  const laneW = w / LANES;
  const vanishY = h * 0.45;
  const vanishX = w / 2;
  for (let i = 0; i <= LANES; i++) {
    const bx = i * laneW;
    ctx2d.beginPath(); ctx2d.moveTo(vanishX, vanishY); ctx2d.lineTo(bx, state.groundY);
    ctx2d.stroke();
  }
}

function drawLaneMarkers(w, h) {
  const laneW = w / LANES;
  // Moving dashes
  for (let l = 1; l < LANES; l++) {
    const lx = l * laneW;
    ctx2d.strokeStyle = '#1a3a5c';
    ctx2d.lineWidth = 1;
    ctx2d.setLineDash([20, 30]);
    ctx2d.lineDashOffset = -(state.frame * state.speed * 0.5) % 50;
    ctx2d.beginPath(); ctx2d.moveTo(lx, state.groundY); ctx2d.lineTo(lx, h);
    ctx2d.stroke();
    ctx2d.setLineDash([]);
  }
}

function drawTrail(entity, color, maxAlpha) {
  entity.trail.forEach((pt, i) => {
    const a = pt.t * maxAlpha * (i / entity.trail.length);
    ctx2d.globalAlpha = a;
    ctx2d.fillStyle = color;
    const size = PLAYER_WIDTH * 0.6 * (i / entity.trail.length);
    ctx2d.beginPath();
    ctx2d.roundRect(pt.x - size / 2, pt.y - size, size, size * 1.8, 3);
    ctx2d.fill();
  });
  ctx2d.globalAlpha = 1;
}

function drawPlayer(w, h) {
  const { player: p } = state;
  const x = p.x, y = p.y;

  // Shadow glow
  ctx2d.shadowColor = '#00f5ff';
  ctx2d.shadowBlur = state.syncActive ? 30 : 18;

  // Body
  ctx2d.fillStyle = state.syncActive ? '#ffffff' : '#00f5ff';
  const bw = PLAYER_WIDTH, bh = PLAYER_HEIGHT;
  ctx2d.beginPath();
  ctx2d.roundRect(x - bw / 2, y - bh, bw, bh, 5);
  ctx2d.fill();

  // Visor
  ctx2d.fillStyle = '#001a33';
  ctx2d.beginPath();
  ctx2d.roundRect(x - bw / 2 + 4, y - bh + 6, bw - 8, 10, 3);
  ctx2d.fill();

  // Legs animation
  const legPhase = Math.sin(state.frame * 0.3);
  ctx2d.fillStyle = '#00c4cc';
  if (!p.jumping) {
    ctx2d.beginPath(); ctx2d.roundRect(x - 9, y - 10, 7, 12 + legPhase * 5, 2); ctx2d.fill();
    ctx2d.beginPath(); ctx2d.roundRect(x + 2, y - 10, 7, 12 - legPhase * 5, 2); ctx2d.fill();
  }

  ctx2d.shadowBlur = 0;
}

function drawShadow(w, h) {
  const { shadow: s } = state;
  const x = s.x, y = s.y;

  ctx2d.globalAlpha = s.opacity;
  ctx2d.shadowColor = '#9933ff';
  ctx2d.shadowBlur = 14;

  ctx2d.filter = 'blur(1px)';
  ctx2d.fillStyle = '#7a2eb8';
  const bw = PLAYER_WIDTH, bh = PLAYER_HEIGHT;
  ctx2d.beginPath();
  ctx2d.roundRect(x - bw / 2, y - bh, bw, bh, 5);
  ctx2d.fill();
  ctx2d.filter = 'none';

  // Glow ring
  ctx2d.globalAlpha = s.opacity * 0.4;
  ctx2d.strokeStyle = '#b347ff';
  ctx2d.lineWidth = 2;
  ctx2d.beginPath();
  ctx2d.ellipse(x, y - bh / 2, bw * 0.8, bh * 0.6, 0, 0, Math.PI * 2);
  ctx2d.stroke();

  ctx2d.globalAlpha = 1;
  ctx2d.shadowBlur = 0;
}

function drawObstacles(w, h) {
  state.obstacles.forEach(obs => {
    // Neon obstacle
    ctx2d.shadowColor = obs.color;
    ctx2d.shadowBlur = 15;
    ctx2d.fillStyle = obs.color;
    ctx2d.beginPath();
    ctx2d.roundRect(obs.x, obs.y, obs.w, obs.h, 3);
    ctx2d.fill();

    // Inner bright stripe
    ctx2d.fillStyle = '#ffffff44';
    ctx2d.beginPath();
    ctx2d.roundRect(obs.x + 4, obs.y + 4, obs.w - 8, 4, 2);
    ctx2d.fill();

    ctx2d.shadowBlur = 0;
  });
}

function drawParticles() {
  state.particles.forEach(pt => {
    ctx2d.globalAlpha = pt.life;
    ctx2d.fillStyle = pt.color;
    ctx2d.beginPath();
    ctx2d.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx2d.fill();
  });
  ctx2d.globalAlpha = 1;
}

function drawSyncAura(w, h) {
  const { player: p, shadow: s } = state;
  const pulse = 0.5 + Math.sin(state.frame * 0.15) * 0.3;
  ctx2d.globalAlpha = pulse * 0.25;
  const grad = ctx2d.createRadialGradient(p.x, p.y - PLAYER_HEIGHT / 2, 10, p.x, p.y - PLAYER_HEIGHT / 2, 80);
  grad.addColorStop(0, '#ffd700');
  grad.addColorStop(1, 'transparent');
  ctx2d.fillStyle = grad;
  ctx2d.beginPath();
  ctx2d.arc(p.x, p.y - PLAYER_HEIGHT / 2, 80, 0, Math.PI * 2);
  ctx2d.fill();
  ctx2d.globalAlpha = 1;
}

function drawZoneTint(w, h) {
  if (!state.zone) return;
  const tints = { slow: '#ffa50011', sync: '#00ff8811', freeze: '#00aaff11' };
  ctx2d.fillStyle = tints[state.zone] || 'transparent';
  ctx2d.fillRect(0, 0, w, h);

  // Zone shimmer at top
  const colors = { slow: '#ffa500', sync: '#00ff88', freeze: '#00aaff' };
  const pulse = 0.5 + Math.sin(state.frame * 0.08) * 0.3;
  ctx2d.globalAlpha = pulse * 0.5;
  ctx2d.strokeStyle = colors[state.zone];
  ctx2d.lineWidth = 3;
  ctx2d.shadowColor = colors[state.zone];
  ctx2d.shadowBlur = 20;
  ctx2d.beginPath(); ctx2d.moveTo(0, 3); ctx2d.lineTo(w, 3); ctx2d.stroke();
  ctx2d.globalAlpha = 1;
  ctx2d.shadowBlur = 0;
}

// ─── GAME LOOP ────────────────────────────────────────────────────────────────
function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 16.67, 3);
  lastTime = timestamp;
  update(dt);
  draw();
  animId = requestAnimationFrame(gameLoop);
}

function startGame() {
  resizeCanvas();
  initState();
  state.running = true;
  if (animId) cancelAnimationFrame(animId);
  lastTime = performance.now();
  animId = requestAnimationFrame(gameLoop);
  showScreen('game');
  getAudioCtx();
  if (!muted) playMusic();
}

function triggerGameOver(reason) {
  state.running = false;
  playSfx('hit');
  document.body.classList.add('shake');
  setTimeout(() => document.body.classList.remove('shake'), 400);
  spawnParticles(state.player.x, state.player.y - PLAYER_HEIGHT / 2, '#ff3366', 20);

  const sc = Math.floor(state.score);
  if (sc > bestScore) bestScore = sc;

  finalScore.textContent = sc;
  bestScoreEl.textContent = bestScore;
  goReason.textContent = reason || 'Collision!';

  if (musicNode) { musicNode.stop(); musicNode = null; }

  setTimeout(() => showScreen('over'), 600);
}

// ─── RESIZE ───────────────────────────────────────────────────────────────────
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  if (state.groundY !== undefined) {
    state.groundY = canvas.height * 0.72;
  }
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ─── UI BINDINGS ──────────────────────────────────────────────────────────────
document.getElementById('btn-play').addEventListener('click', () => {
  getAudioCtx();
  startGame();
});
document.getElementById('btn-restart').addEventListener('click', () => {
  startGame();
});

document.querySelectorAll('.btn-mute').forEach(btn => {
  btn.addEventListener('click', () => setMuted(!muted));
});

// Start on load
showScreen('start');
