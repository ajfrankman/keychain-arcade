(() => {
  'use strict';
  let cleanup_fn = null;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  window.arcade_mp_games.tankduel = {
    mount(root, ctx) {
      const w = 480, h = 280, max_fuel = 48;

      root.innerHTML =
        `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;max-width:min(96vw,1000px)">` +
          `<div id="td_hud" style="display:flex;justify-content:space-between;width:100%;font-size:13px;font-weight:700"></div>` +
          `<canvas id="td_cv" width="${w}" height="${h}" style="width:min(94vw,960px,calc((100dvh - 250px) * 480 / 280));max-width:100%;aspect-ratio:480/280;background:#0a1326;border:2px solid #2b385c;border-radius:10px"></canvas>` +
          `<div style="display:flex;flex-direction:column;gap:10px;width:100%;max-width:520px">` +
            `<div style="display:flex;align-items:center;gap:6px">` +
              `<span style="font-size:13px;width:46px;font-weight:700">Angle</span>` +
              `<button id="td_ang_dec" style="width:40px;height:40px;font-size:20px;font-weight:800;padding:0">-</button>` +
              `<input id="td_ang" type="range" min="10" max="170" value="45" style="flex:1;height:28px">` +
              `<button id="td_ang_inc" style="width:40px;height:40px;font-size:20px;font-weight:800;padding:0">+</button>` +
              `<input id="td_ang_num" type="number" min="10" max="170" value="45" style="width:58px;height:40px;padding:4px 6px;border-radius:8px;border:1px solid #2b385c;background:#0b0f1a;text-align:center;font-size:16px">` +
            `</div>` +
            `<div style="display:flex;align-items:center;gap:6px">` +
              `<span style="font-size:13px;width:46px;font-weight:700">Power</span>` +
              `<button id="td_pwr_dec" style="width:40px;height:40px;font-size:20px;font-weight:800;padding:0">-</button>` +
              `<input id="td_pwr" type="range" min="20" max="100" value="65" style="flex:1;height:28px">` +
              `<button id="td_pwr_inc" style="width:40px;height:40px;font-size:20px;font-weight:800;padding:0">+</button>` +
              `<input id="td_pwr_num" type="number" min="20" max="100" value="65" style="width:58px;height:40px;padding:4px 6px;border-radius:8px;border:1px solid #2b385c;background:#0b0f1a;text-align:center;font-size:16px">` +
            `</div>` +
            `<div style="display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap">` +
              `<button id="td_move_l" style="padding:11px 16px;font-size:14px;font-weight:700">&larr; Move</button>` +
              `<span id="td_fuel" style="font-size:13px;color:#93a3c7;min-width:68px;text-align:center">Fuel: ${max_fuel}</span>` +
              `<button id="td_move_r" style="padding:11px 16px;font-size:14px;font-weight:700">Move &rarr;</button>` +
              `<button id="td_fire" class="primary" style="padding:12px 26px;font-size:15px;font-weight:800">FIRE!</button>` +
              `<button id="td_rematch" class="ok hidden" style="padding:12px 22px;font-size:15px;font-weight:700">New Terrain</button>` +
            `</div>` +
          `</div>` +
        `</div>`;

      const cv = root.querySelector('#td_cv');
      const g = cv.getContext('2d');
      const hud = root.querySelector('#td_hud');
      const ang_in = root.querySelector('#td_ang');
      const pwr_in = root.querySelector('#td_pwr');
      const ang_num = root.querySelector('#td_ang_num');
      const pwr_num = root.querySelector('#td_pwr_num');
      const fuel_el = root.querySelector('#td_fuel');
      const move_l = root.querySelector('#td_move_l');
      const move_r = root.querySelector('#td_move_r');
      const fire_btn = root.querySelector('#td_fire');
      const rem_btn = root.querySelector('#td_rematch');

      let rng, terrain, tanks, turn, wind, shot, over, fuel, raf = 0;
      let last_ts = 0, accum = 0;

      function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

      function init_game(seed) {
        rng = mulberry32(seed);
        terrain = new Float32Array(w);
        const f1 = 0.012 + rng() * 0.01;
        const f2 = 0.025 + rng() * 0.015;
        const ph1 = rng() * Math.PI * 2;
        const ph2 = rng() * Math.PI * 2;
        for (let x = 0; x < w; x++) {
          const hill = Math.sin(x * f1 + ph1) * 38 + Math.sin(x * f2 + ph2) * 18;
          terrain[x] = Math.max(95, Math.min(h - 32, 180 + hill));
        }
        tanks = [
          { x: 64, y: terrain[64], hp: 3, ang: 45, pwr: 65, col: '#38bdf8' },
          { x: w - 64, y: terrain[w - 64], hp: 3, ang: 135, pwr: 65, col: '#f43f5e' }
        ];
        turn = 1;
        fuel = max_fuel;
        shot = null;
        over = false;
        next_wind();
        rem_btn.classList.add('hidden');
        sync_controls();
      }

      function next_wind() {
        wind = Math.round((rng() * 2 - 1) * 10) / 10;
      }

      function can_act() {
        if (over || shot) return false;
        return ctx.mode === 'local' || ctx.player_id === turn;
      }

      function set_ang(v) {
        const c = clamp(Math.round(Number(v) || 45), 10, 170);
        ang_in.value = c;
        ang_num.value = c;
        if (tanks) tanks[turn - 1].ang = c;
      }

      function set_pwr(v) {
        const c = clamp(Math.round(Number(v) || 65), 20, 100);
        pwr_in.value = c;
        pwr_num.value = c;
        if (tanks) tanks[turn - 1].pwr = c;
      }

      function sync_controls() {
        const t = tanks[turn - 1];
        ang_in.value = t.ang; ang_num.value = t.ang;
        pwr_in.value = t.pwr; pwr_num.value = t.pwr;
        const active = can_act();
        fire_btn.disabled = !active;
        move_l.disabled = !active || fuel <= 0;
        move_r.disabled = !active || fuel <= 0;
        fuel_el.textContent = `Fuel: ${fuel}`;
        const wdir = wind > 0 ? `&rarr; ${wind}` : wind < 0 ? `&larr; ${Math.abs(wind)}` : 'Calm';
        hud.innerHTML =
          `<span style="color:#38bdf8">${ctx.p1_user} HP: ${'&hearts;'.repeat(tanks[0].hp)}</span>` +
          `<span style="color:#fbbf24">Wind: ${wdir}</span>` +
          `<span style="color:#f43f5e">${ctx.p2_user} HP: ${'&hearts;'.repeat(tanks[1].hp)}</span>`;
        if (!over) {
          const turn_name = turn === 1 ? ctx.p1_user : ctx.p2_user;
          ctx.set_status(`${turn_name}'s turn`);
        }
      }

      function move_tank(dir) {
        if (!can_act() || fuel <= 0) return;
        const idx = turn - 1;
        const tk = tanks[idx];
        const step = 8;
        const nx = clamp(tk.x + dir * step, 20, w - 20);
        if (Math.abs(terrain[nx | 0] - tk.y) > 16) return; // too steep
        const moved = Math.abs(nx - tk.x);
        if (moved === 0) return;
        tk.x = nx;
        tk.y = terrain[nx | 0];
        fuel = Math.max(0, fuel - moved);
        if (ctx.mode === 'ws') ctx.send({ t: 'move', p: idx, x: tk.x });
        sync_controls();
      }

      function launch_shot(player_idx, ang, pwr) {
        const t = tanks[player_idx];
        t.ang = ang; t.pwr = pwr;
        const rad = (ang * Math.PI) / 180;
        // Slower, classic artillery arc at 60 Hz
        const speed = pwr * 0.068;
        shot = {
          x: t.x + Math.cos(rad) * 16,
          y: t.y - 8 - Math.sin(rad) * 16,
          vx: Math.cos(rad) * speed,
          vy: -Math.sin(rad) * speed,
          trail: []
        };
        fire_btn.disabled = true;
        move_l.disabled = true;
        move_r.disabled = true;
      }

      function explode(ex, ey) {
        const r = 24;
        for (let x = Math.max(0, (ex - r) | 0); x < Math.min(w, (ex + r) | 0); x++) {
          const dx = x - ex;
          const dy = Math.sqrt(r * r - dx * dx);
          const crater_y = ey + dy;
          if (crater_y > terrain[x]) terrain[x] = Math.min(h - 6, crater_y);
        }
        tanks.forEach((tk) => {
          if (Math.hypot(tk.x - ex, (tk.y - 6) - ey) < r + 10) {
            tk.hp = Math.max(0, tk.hp - 1);
          }
          tk.y = terrain[tk.x | 0];
        });
        shot = null;
        if (tanks[0].hp <= 0 || tanks[1].hp <= 0) {
          over = true;
          const winner = tanks[0].hp > 0 ? ctx.p1_user : ctx.p2_user;
          ctx.set_status(`${winner} WINS TANK DUEL!`);
          if (ctx.record_win) ctx.record_win(winner);
          rem_btn.classList.remove('hidden');
        } else {
          turn = turn === 1 ? 2 : 1;
          fuel = max_fuel;
          next_wind();
        }
        sync_controls();
      }

      function step() {
        if (!shot) return;
        shot.trail.push([shot.x, shot.y]);
        if (shot.trail.length > 36) shot.trail.shift();
        shot.vx += wind * 0.006;
        shot.vy += 0.055;
        shot.x += shot.vx;
        shot.y += shot.vy;

        if (shot.x < 0 || shot.x >= w || shot.y >= h) {
          shot = null;
          turn = turn === 1 ? 2 : 1;
          fuel = max_fuel;
          next_wind();
          sync_controls();
          return;
        }
        for (const tk of tanks) {
          if (Math.hypot(shot.x - tk.x, shot.y - (tk.y - 7)) < 13) {
            explode(shot.x, shot.y);
            return;
          }
        }
        const tx = Math.max(0, Math.min(w - 1, shot.x | 0));
        if (shot.y >= terrain[tx]) {
          explode(shot.x, shot.y);
        }
      }

      function draw() {
        g.fillStyle = '#0a1326';
        g.fillRect(0, 0, w, h);

        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x < w; x++) g.lineTo(x, terrain[x]);
        g.lineTo(w, h);
        g.closePath();
        g.fillStyle = '#1e3a2f';
        g.fill();
        g.strokeStyle = '#34d399';
        g.lineWidth = 2;
        g.stroke();

        tanks.forEach((tk, idx) => {
          g.fillStyle = tk.col;
          g.fillRect(tk.x - 11, tk.y - 10, 22, 10);
          g.beginPath(); g.arc(tk.x, tk.y - 10, 7, Math.PI, 0); g.fill();
          const ang = (idx === turn - 1 && can_act()) ? Number(ang_in.value) : tk.ang;
          const rad = (ang * Math.PI) / 180;
          g.strokeStyle = '#fff'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(tk.x, tk.y - 11);
          g.lineTo(tk.x + Math.cos(rad) * 16, tk.y - 11 - Math.sin(rad) * 16);
          g.stroke();
        });

        if (shot) {
          g.strokeStyle = 'rgba(251,191,36,0.5)';
          g.lineWidth = 2;
          g.beginPath();
          shot.trail.forEach(([tx, ty], i) => { if (i === 0) g.moveTo(tx, ty); else g.lineTo(tx, ty); });
          g.stroke();
          g.fillStyle = '#fbbf24';
          g.beginPath(); g.arc(shot.x, shot.y, 4, 0, Math.PI * 2); g.fill();
        }
      }

      ang_in.oninput = () => set_ang(ang_in.value);
      ang_num.onchange = () => set_ang(ang_num.value);
      root.querySelector('#td_ang_dec').onclick = () => set_ang(Number(ang_in.value) - 1);
      root.querySelector('#td_ang_inc').onclick = () => set_ang(Number(ang_in.value) + 1);

      pwr_in.oninput = () => set_pwr(pwr_in.value);
      pwr_num.onchange = () => set_pwr(pwr_num.value);
      root.querySelector('#td_pwr_dec').onclick = () => set_pwr(Number(pwr_in.value) - 1);
      root.querySelector('#td_pwr_inc').onclick = () => set_pwr(Number(pwr_in.value) + 1);

      move_l.onclick = () => move_tank(-1);
      move_r.onclick = () => move_tank(1);

      fire_btn.onclick = () => {
        if (!can_act()) return;
        const ang = Number(ang_in.value), pwr = Number(pwr_in.value);
        if (ctx.mode === 'ws') ctx.send({ t: 'fire', p: turn - 1, ang, pwr });
        launch_shot(turn - 1, ang, pwr);
      };

      rem_btn.onclick = () => ctx.request_new_seed();

      ctx.on_msg((p) => {
        if (p.t === 'fire') launch_shot(p.p, p.ang, p.pwr);
        else if (p.t === 'move') {
          const tk = tanks[p.p];
          if (tk) { tk.x = p.x; tk.y = terrain[tk.x | 0]; }
        }
      });
      ctx.on_seed((new_seed) => init_game(new_seed));

      function loop(ts) {
        if (!last_ts) last_ts = ts;
        let dt = ts - last_ts;
        last_ts = ts;
        if (dt > 100) dt = 100;
        accum += dt;
        const step_ms = 1000 / 60;
        while (accum >= step_ms) {
          step();
          accum -= step_ms;
        }
        draw();
        raf = requestAnimationFrame(loop);
      }

      init_game(ctx.seed);
      raf = requestAnimationFrame(loop);
      cleanup_fn = () => cancelAnimationFrame(raf);
    },
    unmount() { if (cleanup_fn) { cleanup_fn(); cleanup_fn = null; } }
  };
})();
