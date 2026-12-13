(() => {
  'use strict';
  let cleanup_fn = null;

  window.arcade_mp_games.airhockey = {
    mount(root, ctx) {
      const w = 360, h = 540, goal_w = 130, mallet_r = 24, puck_r = 14, win_score = 7;
      const flip = ctx.mode === 'ws' && ctx.player_id === 2;

      root.innerHTML =
        `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;max-width:min(94vw,560px)">` +
          `<div id="ah_score" style="font-weight:800;font-size:15px"></div>` +
          `<canvas id="ah_cv" width="${w}" height="${h}" style="width:min(92vw,520px,calc((100dvh - 170px) * 2 / 3));max-width:100%;aspect-ratio:2/3;background:#0a1628;border:2px solid #3b82f6;border-radius:14px;touch-action:none"></canvas>` +
          `<button id="ah_rematch" class="primary hidden" style="padding:12px 26px;font-size:15px;font-weight:700">Rematch</button>` +
          `<div style="font-size:12px;color:#93a3c7">${ctx.mode === 'local' ? 'Drag top/bottom halves or WASD (P1) / Arrows (P2)' : 'Drag your mallet at the bottom'}</div>` +
        `</div>`;

      const cv = root.querySelector('#ah_cv');
      const g = cv.getContext('2d');
      const score_el = root.querySelector('#ah_score');
      const rem_btn = root.querySelector('#ah_rematch');

      let m1 = { x: w / 2, y: h - 70, tx: w / 2, ty: h - 70, vx: 0, vy: 0 };
      let m2 = { x: w / 2, y: 70, tx: w / 2, ty: 70, vx: 0, vy: 0 };
      let puck = { x: w / 2, y: h / 2, vx: 0, vy: 0 };
      let s1 = 0, s2 = 0, over = false, raf = 0, last_send = 0;
      let last_ts = 0, accum = 0, pause_frames = 0;
      const keys = {};

      function reset_puck(scored_on_player) {
        puck.x = w / 2;
        puck.y = scored_on_player === 1 ? h / 2 + 56 : scored_on_player === 2 ? h / 2 - 56 : h / 2;
        puck.vx = 0;
        puck.vy = 0;
        pause_frames = 35;
      }

      function reset_match() {
        s1 = 0; s2 = 0; over = false;
        m1 = { x: w / 2, y: h - 70, tx: w / 2, ty: h - 70, vx: 0, vy: 0 };
        m2 = { x: w / 2, y: 70, tx: w / 2, ty: 70, vx: 0, vy: 0 };
        rem_btn.classList.add('hidden');
        reset_puck(0);
        update_score();
      }

      function update_score() {
        score_el.innerHTML = `<span style="color:#38bdf8">${ctx.p1_user}: ${s1}</span> &mdash; <span style="color:#fb7185">${ctx.p2_user}: ${s2}</span>`;
      }

      function clamp_xy(x, y, is_p1) {
        const cx = Math.max(mallet_r, Math.min(w - mallet_r, x));
        const cy = is_p1
          ? Math.max(h / 2 + mallet_r, Math.min(h - mallet_r, y))
          : Math.max(mallet_r, Math.min(h / 2 - mallet_r, y));
        return [cx, cy];
      }

      function advance_mallet(m, is_p1) {
        const [tx, ty] = clamp_xy(m.tx, m.ty, is_p1);
        m.tx = tx; m.ty = ty;
        let dx = tx - m.x;
        let dy = ty - m.y;
        const max_step = 18;
        const d = Math.hypot(dx, dy);
        if (d > max_step) {
          dx = (dx / d) * max_step;
          dy = (dy / d) * max_step;
        }
        m.vx = dx;
        m.vy = dy;
        m.x += dx;
        m.y += dy;
      }

      function collide_mallet(m) {
        const dx = puck.x - m.x, dy = puck.y - m.y;
        const dist = Math.hypot(dx, dy);
        const min_d = mallet_r + puck_r;
        if (dist > 0 && dist < min_d) {
          const nx = dx / dist, ny = dy / dist;
          puck.x = m.x + nx * min_d;
          puck.y = m.y + ny * min_d;

          // Compute relative velocity along impact normal
          const rvx = puck.vx - m.vx;
          const rvy = puck.vy - m.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const j = -1.92 * vn;
            puck.vx += j * nx;
            puck.vy += j * ny;
          }
          // Add direct mallet strike velocity (proportional to mallet speed) + gentle push
          const m_spd = Math.hypot(m.vx, m.vy);
          const push = Math.min(2.2, 0.7 + m_spd * 0.25);
          puck.vx += nx * push + m.vx * 0.35;
          puck.vy += ny * push + m.vy * 0.35;

          const spd = Math.hypot(puck.vx, puck.vy);
          const max_spd = 14.5;
          if (spd > max_spd) {
            puck.vx = (puck.vx / spd) * max_spd;
            puck.vy = (puck.vy / spd) * max_spd;
          }
        }
      }

      function step_sim() {
        if (over) return;
        if (ctx.mode === 'local') {
          const spd = 6.5;
          if (keys.KeyA) m1.tx -= spd; if (keys.KeyD) m1.tx += spd;
          if (keys.KeyW) m1.ty -= spd; if (keys.KeyS) m1.ty += spd;
          if (keys.ArrowLeft) m2.tx -= spd; if (keys.ArrowRight) m2.tx += spd;
          if (keys.ArrowUp) m2.ty -= spd; if (keys.ArrowDown) m2.ty += spd;
        }

        advance_mallet(m1, true);
        advance_mallet(m2, false);

        if (pause_frames > 0) {
          pause_frames--;
          puck.vx = 0; puck.vy = 0;
          return;
        }

        // Sub-step puck movement so fast hits never tunnel through mallets
        const sub = 2;
        for (let k = 0; k < sub; k++) {
          puck.x += puck.vx / sub;
          puck.y += puck.vy / sub;

          if (puck.x < puck_r) { puck.x = puck_r; puck.vx = Math.abs(puck.vx) * 0.94; }
          if (puck.x > w - puck_r) { puck.x = w - puck_r; puck.vx = -Math.abs(puck.vx) * 0.94; }

          const in_goal_x = Math.abs(puck.x - w / 2) < goal_w / 2;
          if (puck.y < puck_r) {
            if (in_goal_x) {
              s1++; update_score();
              if (s1 >= win_score) { over = true; rem_btn.classList.remove('hidden'); ctx.set_status(`${ctx.p1_user} WINS!`); if (ctx.record_win) ctx.record_win(ctx.p1_user); }
              else reset_puck(2);
              return;
            } else { puck.y = puck_r; puck.vy = Math.abs(puck.vy) * 0.94; }
          }
          if (puck.y > h - puck_r) {
            if (in_goal_x) {
              s2++; update_score();
              if (s2 >= win_score) { over = true; rem_btn.classList.remove('hidden'); ctx.set_status(`${ctx.p2_user} WINS!`); if (ctx.record_win) ctx.record_win(ctx.p2_user); }
              else reset_puck(1);
              return;
            } else { puck.y = h - puck_r; puck.vy = -Math.abs(puck.vy) * 0.94; }
          }

          collide_mallet(m1);
          collide_mallet(m2);
        }

        // Smooth air-table glide friction
        puck.vx *= 0.996;
        puck.vy *= 0.996;
        if (Math.hypot(puck.vx, puck.vy) < 0.03) { puck.vx = 0; puck.vy = 0; }
      }

      function draw() {
        g.save();
        g.fillStyle = '#0a1628';
        g.fillRect(0, 0, w, h);
        if (flip) { g.translate(w, h); g.rotate(Math.PI); }

        g.strokeStyle = 'rgba(96,165,250,0.3)';
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
        g.beginPath(); g.arc(w / 2, h / 2, 54, 0, Math.PI * 2); g.stroke();

        g.fillStyle = '#1e3a8a';
        g.fillRect((w - goal_w) / 2, 0, goal_w, 8);
        g.fillRect((w - goal_w) / 2, h - 8, goal_w, 8);

        const draw_m = (m, col) => {
          g.beginPath(); g.arc(m.x, m.y, mallet_r, 0, Math.PI * 2);
          g.fillStyle = col; g.fill();
          g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
        };
        draw_m(m1, '#0ea5e9');
        draw_m(m2, '#f43f5e');

        g.beginPath(); g.arc(puck.x, puck.y, puck_r, 0, Math.PI * 2);
        g.fillStyle = '#fbbf24'; g.fill();
        g.restore();
      }

      function to_world(ev) {
        const r = cv.getBoundingClientRect();
        let x = (ev.clientX - r.left) * (w / r.width);
        let y = (ev.clientY - r.top) * (h / r.height);
        if (flip) { x = w - x; y = h - y; }
        return [x, y];
      }

      const active_ptrs = new Map();
      cv.addEventListener('pointerdown', (e) => {
        cv.setPointerCapture(e.pointerId);
        const [x, y] = to_world(e);
        const side = ctx.mode === 'local' ? (y > h / 2 ? 1 : 2) : ctx.player_id;
        active_ptrs.set(e.pointerId, side);
        set_mallet_target(side, x, y);
      });
      cv.addEventListener('pointermove', (e) => {
        const side = active_ptrs.get(e.pointerId);
        if (!side) return;
        const [x, y] = to_world(e);
        set_mallet_target(side, x, y);
      });
      cv.addEventListener('pointerup', (e) => active_ptrs.delete(e.pointerId));
      cv.addEventListener('pointercancel', (e) => active_ptrs.delete(e.pointerId));

      function set_mallet_target(side, x, y) {
        const m = side === 1 ? m1 : m2;
        const [cx, cy] = clamp_xy(x, y, side === 1);
        m.tx = cx;
        m.ty = cy;
        if (ctx.mode === 'ws' && ctx.player_id === 2) {
          m.x = cx; m.y = cy;
        }
      }

      function on_kd(e) { keys[e.code] = true; }
      function on_ku(e) { keys[e.code] = false; }
      window.addEventListener('keydown', on_kd);
      window.addEventListener('keyup', on_ku);

      rem_btn.onclick = () => {
        if (ctx.mode === 'ws') ctx.send({ t: 'reset' });
        reset_match();
      };

      ctx.on_msg((p) => {
        if (p.t === 'm' && ctx.player_id === 1) {
          const [cx, cy] = clamp_xy(p.x, p.y, false);
          m2.tx = cx; m2.ty = cy;
        } else if (p.t === 's' && ctx.player_id === 2) {
          puck.x = p.px; puck.y = p.py;
          m1.x = p.m1x; m1.y = p.m1y;
          if (s1 !== p.s1 || s2 !== p.s2) { s1 = p.s1; s2 = p.s2; update_score(); }
          if (p.over && !over) {
            over = true;
            rem_btn.classList.remove('hidden');
            const w_user = s1 >= win_score ? ctx.p1_user : ctx.p2_user;
            ctx.set_status(w_user + ' WINS!');
            if (ctx.record_win) ctx.record_win(w_user);
          }
        } else if (p.t === 'reset') {
          reset_match();
        }
      });

      function loop(ts) {
        if (!last_ts) last_ts = ts;
        let dt = ts - last_ts;
        last_ts = ts;
        if (dt > 100) dt = 100;
        accum += dt;
        const step_ms = 1000 / 60;
        if (ctx.mode === 'local' || ctx.player_id === 1) {
          while (accum >= step_ms) {
            step_sim();
            accum -= step_ms;
          }
          if (ctx.mode === 'ws' && ts - last_send > 30) {
            last_send = ts;
            ctx.send({ t: 's', px: Math.round(puck.x), py: Math.round(puck.y), m1x: Math.round(m1.x), m1y: Math.round(m1.y), s1, s2, over });
          }
        } else {
          accum = 0;
          if (ts - last_send > 30) {
            last_send = ts;
            ctx.send({ t: 'm', x: Math.round(m2.x), y: Math.round(m2.y) });
          }
        }
        draw();
        raf = requestAnimationFrame(loop);
      }

      reset_match();
      raf = requestAnimationFrame(loop);
      cleanup_fn = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('keydown', on_kd);
        window.removeEventListener('keyup', on_ku);
      };
    },
    unmount() { if (cleanup_fn) { cleanup_fn(); cleanup_fn = null; } }
  };
})();
