// Panel Duel browser entry: canvas, input, saving and the frame loop.
(function () {
  'use strict';
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const back = document.getElementById('back'), bctx = back.getContext('2d');
  const KEY = 'panelDuel.v1', H = 1080;
  let W = 1920;

  // Fall back to memory when localStorage is blocked.
  let ls = null; try { ls = window.localStorage; ls.getItem(KEY); } catch (e) { ls = null; }
  let memory = null;
  const store = {
    load() { if (!ls) return memory; try { return JSON.parse(ls.getItem(KEY)); } catch (e) { return null; } },
    save(d) {
      memory = d; if (!ls) return;
      for (let tries = 0; tries < 4; tries++) {
        try { ls.setItem(KEY, JSON.stringify(d)); return; } catch (e) { d.matches = d.matches.slice(Math.ceil(d.matches.length / 2)); }
      }
    }
  };
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const dateLabel = () => { const d = new Date(); return ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][d.getDay()] + ' ' + d.getDate() + ' ' + ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()] + ' ' + d.getFullYear(); };

  let game = null, scale = 1, ox = 0, oy = 0, last = 0;
  function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.floor(window.innerWidth * dpr), ch = Math.floor(window.innerHeight * dpr);
    canvas.width = cw; canvas.height = ch;
    // Fill wide windows: the game widens its own layout up to about 2.4:1, then letterboxes.
    W = Math.round(Math.min(2600, Math.max(1920, H * cw / ch))); if (game) game.setWidth(W);
    scale = Math.min(cw / W, ch / H); ox = (cw - W * scale) / 2; oy = (ch - H * scale) / 2;
    back.width = cw; back.height = ch; bctx.fillStyle = '#0d0b10'; bctx.fillRect(0, 0, cw, ch);
    if (game) { bctx.setTransform(scale, 0, 0, scale, ox, oy); bctx.drawImage(game.backdrop(), 0, 0); }
    if (ch > cw * 1.1) {
      bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.fillStyle = '#f4ecd8'; bctx.textAlign = 'center';
      bctx.font = Math.round(cw / 16) + 'px Bangers, Impact, sans-serif';
      bctx.fillText('TURN YOUR PHONE SIDEWAYS FOR A BIGGER VIEW', cw / 2, oy + H * scale + cw / 8);
    }
  }

  // Face buttons left/bottom/right = strike/guard/dash.
  const padPrev = [[], []];
  function pollPads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let side = 0;
    for (const p of pads) {
      if (!p || side > 1) continue;
      const map = [[2, 'strike'], [0, 'guard'], [1, 'dash'], [3, 'guard']];
      for (const [b, mv] of map) {
        const down = !!(p.buttons[b] && p.buttons[b].pressed);
        if (down && !padPrev[side][b]) { window.DuelAudio.unlock(); game.input(0, mv); }
        padPrev[side][b] = down;
      }
      side++;
    }
  }

  function frame(now) {
    const dt = last ? (now - last) / 1000 : 0; last = now;
    pollPads();
    game.update(dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); game.draw(ctx); ctx.restore();
    requestAnimationFrame(frame);
  }

  function start() {
    game = new window.PanelDuel.Game({
      seed: (Date.now() % 100000) + 1, makeCanvas, store, staticBackdrop: true, dayKey, dateLabel, wallOnly: /wall/i.test(location.hash),
      sound: (name, opt) => window.DuelAudio.play(name, opt)
    });
    resize(); window.addEventListener('resize', resize);
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      window.DuelAudio.unlock();
      if (e.code === 'KeyF' && !game.wantsText()) { if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); return; }
      if (game.key(e.code, e.key)) e.preventDefault();
    });
    canvas.addEventListener('pointerdown', (e) => {
      window.DuelAudio.unlock(); canvas.focus();
      const r = canvas.getBoundingClientRect(), dpr = canvas.width / r.width;
      const x = ((e.clientX - r.left) * dpr - ox) / scale, y = ((e.clientY - r.top) * dpr - oy) / scale;
      game.tap(x, y); e.preventDefault();
    });
    const toGame = (e) => { const r = canvas.getBoundingClientRect(), dpr = canvas.width / r.width; return [((e.clientX - r.left) * dpr - ox) / scale, ((e.clientY - r.top) * dpr - oy) / scale]; };
    canvas.addEventListener('pointermove', (e) => { const [x, y] = toGame(e); canvas.style.cursor = game.hover(x, y) ? 'pointer' : 'default'; });
    window.addEventListener('storage', (e) => { if (e.key === KEY) game.reload(); });
    canvas.focus();
    requestAnimationFrame(frame);
  }

  // Wait for the font before drawing cached art.
  const ready = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('40px Bangers'), new Promise((r) => setTimeout(r, 2000))]) : Promise.resolve();
  ready.then(start, start);
})();
