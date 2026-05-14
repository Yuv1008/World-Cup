import { TEAM_COLORS } from './teams.js';

const W = 1050, H = 680;
const PAD = 40;

export class StadiumRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D not available');

    this.homeColor = '#3b82f6';
    this.awayColor = '#ef4444';

    this.ball = { x: W/2, y: H/2, tx: W/2, ty: H/2, r: 7, trail: [] };
    this.particles = [];
    this.players   = this._initPlayers();
    this.animId    = null;
    this.clock     = 0;

    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._animate();
  }


  animateBallTo(simX, simY) {
    this.ball.tx = PAD + ((simX + 52.5) / 105) * (W - PAD*2);
    this.ball.ty = PAD + ((simY + 34)   / 68)  * (H - PAD*2);
  }

  spawnGoalParticles(simX, simY, teamCode) {
    const cx = PAD + ((simX + 52.5) / 105) * (W - PAD*2);
    const cy = PAD + ((simY + 34)   / 68)  * (H - PAD*2);
    const color = TEAM_COLORS[teamCode] ?? '#ffd700';
    for (let i = 0; i < 60; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 4;
      this.particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2 + Math.random() * 5,
        life: 1, decay: 0.012 + Math.random() * 0.015,
        color,
      });
    }
    for (let i = 0; i < 3; i++) {
      this.particles.push({
        x: cx, y: cy, ring: true,
        r: 0, maxR: 60 + i * 40,
        life: 1, decay: 0.02,
        color,
      });
    }
    this._flashGoal(cx, cy, color);
  }

  updateTeamColors(homeCode, awayCode) {
    this.homeColor = TEAM_COLORS[homeCode] ?? '#3b82f6';
    this.awayColor = TEAM_COLORS[awayCode] ?? '#ef4444';
    this._shufflePlayers();
  }

  cameraMatchView()         {  }
  cameraCelebration()       {  }

  dispose() {
    cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this._resize);
  }


  _resize() {
    const parent = this.canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    const pw  = parent?.offsetWidth  || 800;
    const ph  = parent?.offsetHeight || 520;

    this.canvas.width  = pw * dpr;
    this.canvas.height = ph * dpr;
    this.canvas.style.width  = pw + 'px';
    this.canvas.style.height = ph + 'px';
    this.ctx.setTransform(1,0,0,1,0,0);
    this.scaleX = (pw * dpr) / W;
    this.scaleY = (ph * dpr) / H;
    this.scale  = Math.min(this.scaleX, this.scaleY);
    this.offsetX = ((pw * dpr) - W * this.scale) / 2;
    this.offsetY = ((ph * dpr) - H * this.scale) / 2;
  }

  _animate() {
    this.animId = requestAnimationFrame(() => this._animate());
    this.clock += 0.016;
    const c = this.ctx;

    c.setTransform(1,0,0,1,0,0);
    c.fillStyle = '#0a0e1a';
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);

    c.setTransform(this.scale, 0, 0, this.scale, this.offsetX, this.offsetY);

    this._drawStadiumBg();
    this._drawPitch();
    this._updateAndDrawPlayers();
    this._updateAndDrawParticles();
    this._drawBall();
    this._drawGoalLabels();
  }

  _drawStadiumBg() {
    const c = this.ctx;
    const grad = c.createRadialGradient(W/2, H/2, H*0.4, W/2, H/2, H*0.85);
    grad.addColorStop(0,   'rgba(0,0,0,0)');
    grad.addColorStop(0.7, 'rgba(10,20,40,0.6)');
    grad.addColorStop(1,   'rgba(5,10,25,0.95)');
    c.fillStyle = grad;
    c.fillRect(0, 0, W, H);

    c.save();
    for (let i = 0; i < 200; i++) {
      const angle = (i / 200) * Math.PI * 2;
      const rx = W/2 + Math.cos(angle) * (W*0.54 + (i%7)*6);
      const ry = H/2 + Math.sin(angle) * (H*0.58 + (i%5)*5);
      c.beginPath();
      c.arc(rx, ry, 2.5, 0, Math.PI * 2);
      const hue = (i * 47) % 360;
      c.fillStyle = `hsla(${hue},60%,70%,0.5)`;
      c.fill();
    }
    c.restore();
  }

  _drawPitch() {
    const c = this.ctx;
    const px = PAD, py = PAD, pw = W - PAD*2, ph = H - PAD*2;

    const stripeW = pw / 8;
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 === 0 ? '#1a5c1a' : '#176017';
      c.fillRect(px + i * stripeW, py, stripeW, ph);
    }

    c.save();
    c.shadowColor = 'rgba(255,255,255,0.15)';
    c.shadowBlur  = 8;
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth   = 2.5;
    c.strokeRect(px, py, pw, ph);
    c.restore();

    const lw = 2;
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth   = lw;

    this._line(W/2, py, W/2, py + ph);

    this._circle(W/2, H/2, 91.5 * (pw/1050));

    c.beginPath();
    c.arc(W/2, H/2, 4, 0, Math.PI*2);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.fill();

    const paW = 165 * (pw/1050), paH = 403 * (ph/680);
    c.strokeRect(px, py + (ph - paH)/2, paW, paH);
    c.strokeRect(px + pw - paW, py + (ph - paH)/2, paW, paH);

    const saW = 55 * (pw/1050), saH = 183 * (ph/680);
    c.strokeRect(px, py + (ph - saH)/2, saW, saH);
    c.strokeRect(px + pw - saW, py + (ph - saH)/2, saW, saH);

    const pSpotX = 110 * (pw/1050);
    c.beginPath(); c.arc(px + pSpotX, H/2, 4, 0, Math.PI*2); c.fill();
    c.beginPath(); c.arc(px + pw - pSpotX, H/2, 4, 0, Math.PI*2); c.fill();

    const cr = 10;
    [
      [px,      py,      0,       Math.PI/2],
      [px+pw,   py,      Math.PI/2, Math.PI],
      [px,      py+ph,   Math.PI*1.5, Math.PI*2],
      [px+pw,   py+ph,   Math.PI,   Math.PI*1.5],
    ].forEach(([cx,cy,a1,a2]) => {
      c.beginPath(); c.arc(cx, cy, cr, a1, a2); c.stroke();
    });

    const goalW = 73 * (ph/680), goalD = 20;
    c.fillStyle   = 'rgba(255,255,255,0.08)';
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth   = 2.5;

    c.fillRect(px - goalD, H/2 - goalW/2, goalD, goalW);
    c.strokeRect(px - goalD, H/2 - goalW/2, goalD, goalW);
    c.fillRect(px + pw, H/2 - goalW/2, goalD, goalW);
    c.strokeRect(px + pw, H/2 - goalW/2, goalD, goalW);

    c.font = 'bold 22px system-ui';
    c.textAlign = 'center';
    c.fillStyle = this.homeColor + 'aa';
    c.fillText('HOME', W/4, py - 14);
    c.fillStyle = this.awayColor + 'aa';
    c.fillText('AWAY', 3*W/4, py - 14);
  }

  _initPlayers() {
    const players = [];
    const homeFormation = this._formationPositions(true);
    const awayFormation = this._formationPositions(false);
    for (const p of homeFormation) players.push({ ...p, team:'home', vx:0, vy:0 });
    for (const p of awayFormation) players.push({ ...p, team:'away', vx:0, vy:0 });
    return players;
  }

  _formationPositions(isHome) {
    const pw = W - PAD*2, ph = H - PAD*2;
    const x0 = PAD, cx = W/2, side = isHome ? 1 : -1;
    const base = isHome ? x0 : x0 + pw;
    const dir  = isHome ? 1 : -1;

    const pos = [
      { x: base + dir*25, y: H/2 },
      { x: base + dir*120, y: H/2 - ph*0.30 },
      { x: base + dir*110, y: H/2 - ph*0.10 },
      { x: base + dir*110, y: H/2 + ph*0.10 },
      { x: base + dir*120, y: H/2 + ph*0.30 },
      { x: base + dir*240, y: H/2 - ph*0.20 },
      { x: base + dir*250, y: H/2 },
      { x: base + dir*240, y: H/2 + ph*0.20 },
      { x: base + dir*370, y: H/2 - ph*0.22 },
      { x: base + dir*390, y: H/2 },
      { x: base + dir*370, y: H/2 + ph*0.22 },
    ];
    return pos.map(p => ({ ...p, bx: p.x, by: p.y }));
  }

  _shufflePlayers() {
    this.players.forEach(p => {
      p.bx = p.x + (Math.random() - 0.5) * 20;
      p.by = p.y + (Math.random() - 0.5) * 15;
    });
  }

  _updateAndDrawPlayers() {
    const c = this.ctx;
    const t = this.clock;

    this.players.forEach((p, i) => {
      const sway = Math.sin(t * 1.2 + i * 0.8) * 3;
      const targetX = p.bx + Math.cos(t * 0.7 + i) * 5;
      const targetY = p.by + Math.sin(t * 0.9 + i * 1.3) * 3 + sway;

      p.x += (targetX - p.x) * 0.04;
      p.y += (targetY - p.y) * 0.04;

      const color = p.team === 'home' ? this.homeColor : this.awayColor;

      c.beginPath();
      c.ellipse(p.x, p.y + 9, 7, 3, 0, 0, Math.PI*2);
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.fill();

      c.beginPath();
      c.arc(p.x, p.y, 8, 0, Math.PI*2);
      c.fillStyle = color;
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.6)';
      c.lineWidth = 1.5;
      c.stroke();

      c.fillStyle = '#fff';
      c.font = 'bold 8px system-ui';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText((i % 11) + 1, p.x, p.y);
    });
    c.textBaseline = 'alphabetic';
  }

  _drawBall() {
    const c = this.ctx;
    const b = this.ball;

    b.x += (b.tx - b.x) * 0.10;
    b.y += (b.ty - b.y) * 0.10;

    b.trail.push({ x: b.x, y: b.y, a: 0.5 });
    if (b.trail.length > 12) b.trail.shift();
    b.trail.forEach((pt, i) => {
      const a = (i / b.trail.length) * pt.a * 0.4;
      c.beginPath();
      c.arc(pt.x, pt.y, b.r * (i / b.trail.length) * 0.7, 0, Math.PI*2);
      c.fillStyle = `rgba(255,255,255,${a})`;
      c.fill();
    });

    c.beginPath();
    c.ellipse(b.x + 3, b.y + 5, b.r + 2, (b.r + 2) * 0.4, 0, 0, Math.PI*2);
    c.fillStyle = 'rgba(0,0,0,0.4)';
    c.fill();

    const glow = c.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, b.r + 4);
    glow.addColorStop(0,   'rgba(255,255,255,0.15)');
    glow.addColorStop(1,   'rgba(255,255,255,0)');
    c.beginPath();
    c.arc(b.x, b.y, b.r + 4, 0, Math.PI*2);
    c.fillStyle = glow;
    c.fill();

    const ballGrad = c.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, b.r);
    ballGrad.addColorStop(0,   '#ffffff');
    ballGrad.addColorStop(0.6, '#e0e0e0');
    ballGrad.addColorStop(1,   '#888888');
    c.beginPath();
    c.arc(b.x, b.y, b.r, 0, Math.PI*2);
    c.fillStyle = ballGrad;
    c.fill();

    c.fillStyle = '#222';
    c.font = '9px serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('⚽', b.x, b.y + 0.5);
    c.textBaseline = 'alphabetic';
  }

  _updateAndDrawParticles() {
    const c = this.ctx;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= p.decay;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }

      if (p.ring) {
        p.r = p.maxR * (1 - p.life);
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI*2);
        c.strokeStyle = p.color + Math.floor(p.life * 200).toString(16).padStart(2,'0');
        c.lineWidth = 3 * p.life;
        c.stroke();
      } else {
        p.x  += p.vx;
        p.y  += p.vy;
        p.vy += 0.08;
        p.vx *= 0.98;
        c.beginPath();
        c.arc(p.x, p.y, p.r * p.life, 0, Math.PI*2);
        c.fillStyle = p.color + Math.floor(p.life * 220).toString(16).padStart(2,'0');
        c.fill();
      }
    }
  }

  _goalLabels = [];
  _flashGoal(cx, cy, color) {
    this._goalLabels.push({ x: cx, y: cy, life: 1, color, scale: 0 });
  }
  _drawGoalLabels() {
    const c = this.ctx;
    for (let i = this._goalLabels.length - 1; i >= 0; i--) {
      const g = this._goalLabels[i];
      g.scale = Math.min(1, g.scale + 0.08);
      g.life  -= 0.012;
      if (g.life <= 0) { this._goalLabels.splice(i, 1); continue; }
      const a = Math.min(1, g.life * 3);
      c.save();
      c.translate(g.x, g.y - 30 * (1 - g.life));
      c.scale(g.scale, g.scale);
      c.font = 'bold 36px system-ui';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = g.color + Math.floor(a * 255).toString(16).padStart(2,'0');
      c.shadowColor = g.color;
      c.shadowBlur  = 20;
      c.fillText('GOAL!', 0, 0);
      c.restore();
    }
  }

  _line(x1, y1, x2, y2) {
    const c = this.ctx;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  }
  _circle(cx, cy, r) {
    const c = this.ctx;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI*2); c.stroke();
  }
}
