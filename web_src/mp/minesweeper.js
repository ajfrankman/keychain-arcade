(() => {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const num_colors = ['', '#60a5fa', '#34d399', '#f87171', '#a78bfa', '#fbbf24', '#22d3ee', '#f472b6', '#e2e8f0'];

  window.arcade_mp_games.minesweeper = {
    mount(root, ctx) {
      const size = 10, total_mines = 15, total_safe = size * size - total_mines;
      const stun_ms = 10000;
      const players = (ctx.players || [
        { player_id: 1, user: ctx.p1_user },
        { player_id: 2, user: ctx.p2_user }
      ]).slice().sort((a, b) => a.player_id - b.player_id);
      let mines, rev, flags, cleared, progress, flag_mode, over, stunned_until, start_ms = 0, stun_interval = 0;

      function init_board(seed) {
        clearInterval(stun_interval);
        const rng = mulberry32(seed);
        mines = Array.from({ length: size }, () => Array(size).fill(false));
        rev = Array.from({ length: size }, () => Array(size).fill(false));
        flags = Array.from({ length: size }, () => Array(size).fill(false));
        let placed = 0;
        while (placed < total_mines) {
          const r = (rng() * size) | 0;
          const c = (rng() * size) | 0;
          if (!mines[r][c]) { mines[r][c] = true; placed++; }
        }
        cleared = 0;
        progress = {};
        players.forEach((p) => { progress[p.player_id] = 0; });
        flag_mode = false;
        over = false;
        stunned_until = 0;
        start_ms = 0;
        ctx.set_status(ctx.mode === 'solo' ? 'Clear all safe tiles!' : 'Race! Clear all safe tiles first');
        render();
      }

      function count_adj(r, c) {
        let n = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < size && nc >= 0 && nc < size && mines[nr][nc]) n++;
          }
        }
        return n;
      }

      function reveal_cell(r, c) {
        if (over || Date.now() < stunned_until) return;
        if (rev[r][c] || flags[r][c]) return;
        if (!start_ms) start_ms = Date.now();
        if (mines[r][c]) {
          flags[r][c] = true;
          // Re-hide up to 6 already-cleared safe tiles as a progress penalty
          const cleared_cells = [];
          for (let rr = 0; rr < size; rr++) {
            for (let cc = 0; cc < size; cc++) {
              if (rev[rr][cc] && !mines[rr][cc]) cleared_cells.push([rr, cc]);
            }
          }
          const to_hide = Math.min(6, cleared_cells.length);
          for (let k = 0; k < to_hide; k++) {
            const pick = (Math.random() * cleared_cells.length) | 0;
            const [hr, hc] = cleared_cells.splice(pick, 1)[0];
            rev[hr][hc] = false;
            cleared--;
          }
          const pct = Math.round((cleared / total_safe) * 100);
          progress[ctx.player_id] = pct;
          ctx.send({ t: 'prog', pct, done: false });

          stunned_until = Date.now() + stun_ms;
          ctx.set_status(`BOOM! -${to_hide} tiles & stunned 10s`);
          render();
          clearInterval(stun_interval);
          stun_interval = setInterval(() => {
            if (over) { clearInterval(stun_interval); return; }
            const rem = Math.ceil((stunned_until - Date.now()) / 1000);
            if (rem <= 0) {
              clearInterval(stun_interval);
              ctx.set_status('Back in action!');
              render();
            } else {
              ctx.set_status(`BOOM! Stunned ${rem}s...`);
            }
          }, 500);
          return;
        }
        const stack = [[r, c]];
        while (stack.length) {
          const [cr, cc] = stack.pop();
          if (rev[cr][cc] || mines[cr][cc]) continue;
          rev[cr][cc] = true;
          flags[cr][cc] = false;
          cleared++;
          if (count_adj(cr, cc) === 0) {
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                const nr = cr + dr, nc = cc + dc;
                if (nr >= 0 && nr < size && nc >= 0 && nc < size && !rev[nr][nc]) {
                  stack.push([nr, nc]);
                }
              }
            }
          }
        }
        const pct = Math.round((cleared / total_safe) * 100);
        progress[ctx.player_id] = pct;
        ctx.send({ t: 'prog', pct, done: cleared >= total_safe });
        if (cleared >= total_safe) {
          over = true;
          const sec = Math.max(0.1, Math.round(((Date.now() - (start_ms || Date.now())) / 1000) * 10) / 10);
          ctx.set_status(`CLEARED IN ${sec.toFixed(1)}s!`);
          if (ctx.submit_score) ctx.submit_score(sec, `${sec.toFixed(1)}s`);
        }
        render();
      }

      function toggle_flag(r, c) {
        if (over || rev[r][c]) return;
        flags[r][c] = !flags[r][c];
        render();
      }

      function render() {
        const my_pct = Math.round((cleared / total_safe) * 100);
        const is_stunned = Date.now() < stunned_until;

        let html = `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;max-width:min(95vw,540px)">`;
        html += `<div style="width:100%;display:flex;flex-direction:column;gap:5px;font-size:12px">`;
        players.forEach((p, index) => {
          const pct = p.player_id === ctx.player_id ? my_pct : (progress[p.player_id] || 0);
          const name = p.user || p.name || `P${p.player_id}`;
          const color = ['#38bdf8', '#f43f5e', '#a3e635', '#c084fc', '#fbbf24', '#2dd4bf'][index % 6];
          html += `<div>${name}${p.player_id === ctx.player_id ? ' (You)' : ''}: <strong>${pct}%</strong>` +
            `<div style="height:8px;background:#1e293b;border-radius:999px;overflow:hidden;margin-top:2px"><div style="width:${pct}%;height:100%;background:${color}"></div></div></div>`;
        });
        html += `</div>`;

        html +=
          `<div style="display:flex;gap:8px">` +
            `<button id="ms_flag" class="${flag_mode ? 'active' : ''}">Flag Mode: ${flag_mode ? 'ON' : 'OFF'}</button>` +
            (over ? `<button id="ms_rematch" class="primary">New Race</button>` : '') +
          `</div>`;

        html += `<div style="display:grid;grid-template-columns:repeat(${size},30px);gap:3px;opacity:${is_stunned ? 0.45 : 1}">`;
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            let bg = '#243152', txt = '', col = '#fff';
            if (rev[r][c]) {
              bg = '#0f172a';
              const n = count_adj(r, c);
              if (n > 0) { txt = String(n); col = num_colors[n]; }
            } else if (flags[r][c]) {
              bg = '#7c2d12'; txt = 'F'; col = '#fbbf24';
            }
            html += `<button data-c="${r},${c}" style="width:30px;height:30px;padding:0;border-radius:4px;background:${bg};color:${col};font-weight:800;font-size:13px">${txt}</button>`;
          }
        }
        html += `</div></div>`;
        root.innerHTML = html;

        root.querySelector('#ms_flag').onclick = () => { flag_mode = !flag_mode; render(); };
        const rem = root.querySelector('#ms_rematch');
        if (rem) rem.onclick = () => ctx.request_new_seed();

        root.querySelectorAll('[data-c]').forEach((b) => {
          const [r, c] = b.dataset.c.split(',').map(Number);
          b.onclick = () => { if (flag_mode) toggle_flag(r, c); else reveal_cell(r, c); };
          b.oncontextmenu = (e) => { e.preventDefault(); toggle_flag(r, c); };
        });
      }

      ctx.on_msg((p, from) => {
        if (p.t === 'prog') {
          progress[from] = p.pct;
          if (p.done && from !== ctx.player_id && !over) {
            over = true;
            const winner = players.find((player) => player.player_id === from);
            ctx.set_status(`${winner?.user || winner?.name || 'A player'} finished first! You lose.`);
          }
          render();
        }
      });

      ctx.on_seed((new_seed) => init_board(new_seed));
      init_board(ctx.seed);
    },
    unmount() {}
  };
})();
