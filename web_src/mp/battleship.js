(() => {
  'use strict';
  const grid_size = 8;
  const fleet_sizes = [4, 3, 3, 2, 2];

  window.arcade_mp_games.battleship = {
    mount(root, ctx) {
      let own_grid = [];
      let enemy_grid = []; // 0=unknown, 1=miss, 2=hit
      let ships = []; // { id, cells: [[r,c],...], hits: 0 }
      let placing_idx = 0;
      let horiz = true;
      let my_ready = false;
      let enemy_ready = false;
      let turn = 1;
      let phase = 'place'; // place | battle | done
      let msg_text = 'Place your ships (tap grid)';
      let enemy_sunk = 0;

      function encode_grid(gr) {
        let out = '';
        for (let r = 0; r < grid_size; r++) {
          for (let c = 0; c < grid_size; c++) {
            const v = gr[r][c];
            out += v === -1 ? 'm' : v === -2 ? 'h' : String(v);
          }
        }
        return out;
      }

      function decode_grid(str) {
        const gr = Array.from({ length: grid_size }, () => Array(grid_size).fill(0));
        for (let i = 0; i < grid_size * grid_size && i < str.length; i++) {
          const ch = str[i];
          gr[(i / grid_size) | 0][i % grid_size] = ch === 'm' ? -1 : ch === 'h' ? -2 : Number(ch);
        }
        return gr;
      }

      function persist_state() {
        if (ctx.save_state) {
          ctx.save_state({
            og: encode_grid(own_grid),
            eg: encode_grid(enemy_grid),
            sh: ships.map((s) => [s.id, s.cells.length, s.hits]),
            pi: placing_idx,
            mr: my_ready ? 1 : 0,
            er: enemy_ready ? 1 : 0,
            tu: turn,
            ph: phase,
            es: enemy_sunk,
            mt: msg_text
          });
        }
      }

      function restore_state(s) {
        own_grid = decode_grid(s.og);
        enemy_grid = decode_grid(s.eg);
        ships = (s.sh || []).map(([id, len, hits]) => ({ id, cells: Array(len).fill(0), hits }));
        placing_idx = s.pi;
        my_ready = !!s.mr;
        enemy_ready = !!s.er;
        turn = s.tu;
        phase = s.ph;
        enemy_sunk = s.es;
        msg_text = s.mt || 'Rejoined match!';
        render();
      }

      function reset_state() {
        own_grid = Array.from({ length: grid_size }, () => Array(grid_size).fill(0));
        enemy_grid = Array.from({ length: grid_size }, () => Array(grid_size).fill(0));
        ships = [];
        placing_idx = 0;
        horiz = true;
        my_ready = false;
        enemy_ready = false;
        turn = 1;
        phase = 'place';
        enemy_sunk = 0;
        msg_text = 'Place ship of length ' + fleet_sizes[0];
        render();
      }

      function can_place(r, c, len, is_h) {
        for (let i = 0; i < len; i++) {
          const nr = r + (is_h ? 0 : i);
          const nc = c + (is_h ? i : 0);
          if (nr < 0 || nr >= grid_size || nc < 0 || nc >= grid_size) return false;
          if (own_grid[nr][nc] !== 0) return false;
        }
        return true;
      }

      function place_ship(r, c, len, is_h) {
        const id = ships.length + 1;
        const cells = [];
        for (let i = 0; i < len; i++) {
          const nr = r + (is_h ? 0 : i);
          const nc = c + (is_h ? i : 0);
          own_grid[nr][nc] = id;
          cells.push([nr, nc]);
        }
        ships.push({ id, cells, hits: 0 });
        placing_idx++;
      }

      function randomize_fleet() {
        own_grid = Array.from({ length: grid_size }, () => Array(grid_size).fill(0));
        ships = [];
        placing_idx = 0;
        for (const len of fleet_sizes) {
          for (let tries = 0; tries < 200; tries++) {
            const is_h = Math.random() < 0.5;
            const r = (Math.random() * grid_size) | 0;
            const c = (Math.random() * grid_size) | 0;
            if (can_place(r, c, len, is_h)) { place_ship(r, c, len, is_h); break; }
          }
        }
        msg_text = 'Fleet placed! Tap Ready when set.';
        persist_state();
        render();
      }

      function render_board(is_enemy) {
        const cell_px = is_enemy ? 34 : 26;
        let h = `<div style="display:grid;grid-template-columns:repeat(${grid_size},${cell_px}px);gap:3px">`;
        for (let r = 0; r < grid_size; r++) {
          for (let c = 0; c < grid_size; c++) {
            let bg = '#13203d';
            let txt = '';
            if (is_enemy) {
              const v = enemy_grid[r][c];
              if (v === 1) { bg = '#334155'; txt = '&bull;'; }
              if (v === 2) { bg = '#dc2626'; txt = 'X'; }
            } else {
              const v = own_grid[r][c];
              if (v > 0) bg = '#3b82f6';
              if (v === -1) { bg = '#334155'; txt = '&bull;'; }
              if (v === -2) { bg = '#dc2626'; txt = 'X'; }
            }
            const attr = is_enemy ? `data-e="${r},${c}"` : `data-o="${r},${c}"`;
            h += `<button ${attr} style="width:${cell_px}px;height:${cell_px}px;padding:0;border-radius:4px;background:${bg};font-size:12px;font-weight:800">${txt}</button>`;
          }
        }
        h += `</div>`;
        return h;
      }

      function render() {
        const my_turn = phase === 'battle' && turn === ctx.player_id;
        ctx.set_status(phase === 'place' ? 'Fleet Placement' : phase === 'done' ? 'Game Over' : (my_turn ? 'YOUR TURN - Fire!' : 'Opponent aiming...'));

        let html = `<div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:min(95vw,680px)">`;
        html += `<div style="font-size:14px;font-weight:700;color:#fbbf24;text-align:center">${msg_text}</div>`;

        if (phase === 'place') {
          html += `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">` +
            `<button id="bs_rot">Rotate: ${horiz ? 'Horiz' : 'Vert'}</button>` +
            `<button id="bs_rand">Randomize</button>` +
            `<button id="bs_clear">Clear</button>` +
            (placing_idx >= fleet_sizes.length && !my_ready ? `<button id="bs_ready" class="ok">Ready!</button>` : '') +
            `</div>`;
          html += render_board(false);
        } else {
          html += `<div style="font-size:12px;color:#93a3c7">Enemy Waters (Sunk: ${enemy_sunk}/${fleet_sizes.length})</div>`;
          html += render_board(true);
          html += `<div style="font-size:12px;color:#93a3c7;margin-top:4px">Your Fleet</div>`;
          html += render_board(false);
          if (phase === 'done') {
            html += `<button id="bs_rematch" class="primary">Play Again</button>`;
          }
        }
        html += `</div>`;
        root.innerHTML = html;

        const rot_btn = root.querySelector('#bs_rot');
        if (rot_btn) rot_btn.onclick = () => { horiz = !horiz; render(); };
        const rand_btn = root.querySelector('#bs_rand');
        if (rand_btn) rand_btn.onclick = () => randomize_fleet();
        const clr_btn = root.querySelector('#bs_clear');
        if (clr_btn) clr_btn.onclick = () => reset_state();
        const rdy_btn = root.querySelector('#bs_ready');
        if (rdy_btn) {
          rdy_btn.onclick = () => {
            my_ready = true;
            ctx.send({ t: 'ready' });
            if (enemy_ready) {
              phase = 'battle';
              msg_text = turn === ctx.player_id ? 'Battle started! Pick a target.' : 'Battle started! Opponent fires first.';
            } else {
              msg_text = 'Waiting for opponent to finish placing ships...';
            }
            persist_state();
            render();
          };
        }
        const rem_btn = root.querySelector('#bs_rematch');
        if (rem_btn) rem_btn.onclick = () => { if (ctx.clear_state) ctx.clear_state(); ctx.send({ t: 'rematch' }); reset_state(); };

        if (phase === 'place' && !my_ready) {
          root.querySelectorAll('[data-o]').forEach((b) => {
            b.onclick = () => {
              if (placing_idx >= fleet_sizes.length) return;
              const [r, c] = b.dataset.o.split(',').map(Number);
              const len = fleet_sizes[placing_idx];
              if (!can_place(r, c, len, horiz)) { msg_text = 'Cannot place ship there'; render(); return; }
              place_ship(r, c, len, horiz);
              msg_text = placing_idx < fleet_sizes.length ? ('Place ship of length ' + fleet_sizes[placing_idx]) : 'Fleet placed! Tap Ready.';
              persist_state();
              render();
            };
          });
        }

        if (phase === 'battle' && my_turn) {
          root.querySelectorAll('[data-e]').forEach((b) => {
            b.onclick = () => {
              const [r, c] = b.dataset.e.split(',').map(Number);
              if (enemy_grid[r][c] !== 0) return;
              ctx.send({ t: 'fire', r, c });
              turn = turn === 1 ? 2 : 1;
              msg_text = 'Shot fired...';
              persist_state();
              render();
            };
          });
        }
      }

      ctx.on_msg((p) => {
        if (p.t === 'ready') {
          enemy_ready = true;
          if (my_ready) {
            phase = 'battle';
            msg_text = turn === ctx.player_id ? 'Battle started! Pick a target.' : 'Battle started! Opponent fires first.';
            persist_state();
            render();
          } else {
            persist_state();
          }
        } else if (p.t === 'fire') {
          const val = own_grid[p.r][p.c];
          let hit = false;
          let sunk = false;
          let all_sunk = false;
          if (val > 0) {
            hit = true;
            own_grid[p.r][p.c] = -2;
            const sh = ships.find((s) => s.id === val);
            if (sh) {
              sh.hits++;
              if (sh.hits >= sh.cells.length) sunk = true;
            }
            all_sunk = ships.every((s) => s.hits >= s.cells.length);
          } else if (val === 0) {
            own_grid[p.r][p.c] = -1;
          }
          ctx.send({ t: 'result', r: p.r, c: p.c, hit, sunk, all_sunk });
          if (all_sunk) {
            phase = 'done';
            msg_text = 'All your ships were sunk! You lose.';
          } else {
            turn = ctx.player_id;
            msg_text = hit ? (sunk ? 'Opponent SUNK one of your ships! Your turn.' : 'Opponent HIT your ship! Your turn.') : 'Opponent missed! Your turn.';
          }
          persist_state();
          render();
        } else if (p.t === 'result') {
          enemy_grid[p.r][p.c] = p.hit ? 2 : 1;
          if (p.sunk) enemy_sunk++;
          if (p.all_sunk) {
            phase = 'done';
            msg_text = 'Direct hit! You sank the entire enemy fleet! YOU WIN!';
            if (ctx.record_win) ctx.record_win(ctx.player_id === 1 ? ctx.p1_user : ctx.p2_user);
          } else {
            msg_text = p.hit ? (p.sunk ? 'BOOM! Enemy ship SUNK!' : 'Direct HIT!') : 'Splash! Miss.';
          }
          persist_state();
          render();
        } else if (p.t === 'rematch') {
          reset_state();
        }
      });

      if (ctx.saved_state && ctx.saved_state.og) {
        restore_state(ctx.saved_state);
      } else {
        reset_state();
      }
    },
    unmount() {}
  };
})();
