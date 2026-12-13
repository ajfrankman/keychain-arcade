(() => {
  'use strict';
  let cleanup_fn = null;

  // 28x16 stages. Legend:
  // . = empty, # = diggable brick, @ = solid bedrock, H = ladder, - = rope/bar,
  // * = bar with gold, $ = gold chest, E = hidden escape ladder,
  // P = P1 start, Q = P2 start, G = guard start
  // Note: Every bar (-/*) sits on row (r - 1), flush with the walking surface of row-r ledges.
  const stages = [
    // Stage 1. Classic Intro
    [
      '.............E..............',
      '.............E..............',
      '....$........E........$.....',
      '..######H#########H######...',
      '........H.........H.........',
      '........H.........H.........',
      '....$...H---***---H...$.....',
      '..###H###.........###H###...',
      '.....H...............H......',
      '.....H...G.$...$.G...H......',
      '..#######H#######H#######...',
      '.........H.......H..........',
      '.........H.......H..........',
      '..P..$...H...$...H...$..Q...',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 2. Rope Bridges
    [
      '.............E..............',
      '.............E..............',
      '...$........GE..........$...',
      '####H##################H####',
      '....H..................H....',
      '....H.----*------*----.H....',
      '##H###................###H##',
      '..H......................H..',
      '..H.--*---...$G...---*--.H..',
      '####......##H##H##......####',
      '............H..H............',
      '........$...H..H...$........',
      '......#H############H#......',
      '..P....H...$....$...H...GQ..',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 3. Switchbacks
    [
      '.............E..............',
      '.............E..............',
      '........$....E......$.......',
      '###H##########H#############',
      '...H..........H.............',
      '...H........$.H.$.....G.....',
      '##############H#########H###',
      '..............H.........H...',
      '......$.......H......$..H...',
      '###H##########H#############',
      '...H..........H.............',
      '...H.G....$...H...$.........',
      '##############H#########H###',
      '.P......$.....$.........H.Q.',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 4. Twin Towers
    [
      '.............E..............',
      '.............E..............',
      '..$..........E..........$...',
      '######H......E......H#######',
      '......H......E......H.......',
      '..$...H----**E**----H...$...',
      '####H#...............#H#####',
      '....H.................H.....',
      '..$.H.................H..$..',
      '##H###...............###H###',
      '..H.....................H...',
      '..H.....................H...',
      '#H#####H###########H#####H#.',
      'P..$G..H....$G$....H..G$...Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 5. Staircase
    [
      '........................E...',
      '........................E...',
      '..$.....................E$..',
      '#####H..................H###',
      '.....H..$G..............H...',
      '.....######H............H...',
      '...........H..$.........H...',
      '...........######H......H...',
      '.................H..$...H...',
      '.................#######H###',
      '....$...---H*--.........H...',
      '..#####H...H............H...',
      '.......H...H....G.......H...',
      '..P....H..#H######H.$...H.Q.',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 6. The Vault
    [
      '.............E..............',
      '.............E..............',
      '..$..........E..........$...',
      '#####H################H#####',
      '.....H................H.....',
      '.....H....########....H.....',
      '..$..H....@......@....H..$..',
      '###H##....#......#....##H###',
      '...H......#.G$$G.#......H...',
      '...H......###H####......H...',
      '...H.........H..........H...',
      '..#####H.....H.....H#####...',
      '.......H.....H.....H........',
      '..P.$..H..$..H..$..H..$.Q...',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 7. Quarry
    [
      '......E.....................',
      '......E.....................',
      '..$...E......$..........$...',
      '#####H#####@@###@@#########.',
      '.....H.....#.....#..........',
      '.....H.....#..$..#..........',
      '###H##.....###H###.....##H##',
      '...H..........H..........H..',
      '...H..$G......H......G$..H..',
      '...######H#########H######..',
      '.........H.........H........',
      '.........H.........H........',
      '..####H###....H....###H####.',
      '..P.$.H...$...H...$...H.$Q..',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 8. Catacombs
    [
      '.............E..............',
      '.............E..............',
      '..$..........E..........$...',
      '#####H#####@@@@@#####H######',
      '.....H...@.......@...H......',
      '..$..H...@..$.$..@...H...$..',
      '###H##....@@###@@....##H###.',
      '...H......@@...@@......H....',
      '...H..G.............G..H....',
      '..#####H###########H#####...',
      '.......H...........H........',
      '.......H...........H........',
      '..###H###....H....###H###...',
      '..P.$H....$..H..$....H.$.Q..',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 9. Guard Bridge
    [
      '....................E.......',
      '....................E.......',
      '..$.................E...$...',
      '#####H#########H############',
      '.....H.........H............',
      '.....H..--*--..H....G.......',
      '###H##.........####H########',
      '...H...............H........',
      '...H..G......$.....H....$...',
      '...#####H#########H#####H###',
      '........H.........H.....H...',
      '........H.........H.....H...',
      '..####H##....H....##H####...',
      '..P.$.H...$..H..$...H..$.Q..',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 10. Pillars
    [
      '.............E..............',
      '.............E..............',
      '..$..........E..........$...',
      '####H###.....E.....###H#####',
      '....H..---*--E--*--...H.....',
      '....H.................H.....',
      '##H##..$....$G.....$..##H###',
      '..H..#####H#####H#####..H...',
      '..H.......H.....H.......H...',
      '..H.......H.....H.......H...',
      '###H###...H.....H...###H####',
      '...H......H.....H......H....',
      '...H......H.....H......H....',
      'P.$H......H.$G$.H......H.$.Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 11. The Cistern
    [
      '.............E..............',
      '.............E..............',
      '...$.........E.........$....',
      '######H######E######H#######',
      '......H.............H.......',
      '..$...H---*-----*---H...$...',
      '###H##...............##H####',
      '...H....@@@#####@@@....H....',
      '...H....@.........@....H....',
      '...H.G..#....$....#..G.H....',
      '..####H##...###...##H####...',
      '......H.............H.......',
      '......H.............H.......',
      'P..$..H...$.....$...H...$..Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 12. Deep Mine
    [
      '.............E..............',
      '.............E..............',
      '..$..........E..........$...',
      '#####H################H#####',
      '.....H................H.....',
      '.....H....########....H.....',
      '..$..H....########....H..$..',
      '###H##....###..###....##H###',
      '...H....................H...',
      '...H..G.....$..$.....G..H...',
      '..#####H##########H######...',
      '.......H..........H.........',
      '.......H..........H.........',
      'P..$...H....$.....H....$...Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 13. Ziggurat
    [
      '.............E..............',
      '.............E..............',
      '.............E..............',
      '........H###########........',
      '........H###########........',
      '......##H#############......',
      '....$...H##.$$.########$....',
      '..##H###H##############H##..',
      '....H..................H....',
      '..$.H..G......$.....G..H.$..',
      '###H#####H########H#####H###',
      '...H.....H........H.....H...',
      '...H.....H........H.....H...',
      'P.$H.....H...$....H.....H$.Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 14. Honeycomb
    [
      '........................E...',
      '........................E...',
      '..$.........$...........E$..',
      '#####H##################H###',
      '.....H..................H...',
      '.....H..#####....#####..H...',
      '..$..H..##.##....##.##..H$..',
      '###H##..#####....#####..##H#',
      '...H......................H.',
      '...H..G...$........$...G..H.',
      '..#####H############H#####..',
      '.......H............H.......',
      '.......H............H.......',
      'P..$...H.....$......H...$..Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 15. The Crucible
    [
      '.............E..............',
      '.............E..............',
      '..$..........E..........$...',
      '#####H################H#####',
      '.....H................H.....',
      '.....H...@@######@@...H.....',
      '..$..H...@########@...H..$..',
      '###H##...#...$....#...##H###',
      '...H.....#..###...#.....H...',
      '...H..G..#........#..G..H...',
      '..####H###........###H####..',
      '......H..............H......',
      '......H..............H......',
      'P.$...H......$.......H...$.Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 16. Sunken Treasury
    [
      '.............E..............',
      '.............E..............',
      '..$..........E..........$...',
      '#####H################H#####',
      '.....H................H.....',
      '..$..H--*----------*--H..$..',
      '###H##................##H###',
      '...H....@@@######@@@....H...',
      '...H....@##########@....H...',
      '...H.G..@##.$..$.##@..G.H...',
      '..####H##@#########@##H####.',
      '......H...............H.....',
      '......H...............H.....',
      'P.$...H.......$.......H..$.Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 17. Rope Maze
    [
      '.............E..............',
      '.............E..............',
      '..$...$......E......$....$..',
      '####H###--*--E--*--###H#####',
      '....H.................H.....',
      '..$.H---*-------*-----H..$..',
      '###H#.................#H####',
      '...H...#############...H....',
      '...H...####.....####...H....',
      '...H.G.......$.......G.H....',
      '..#####H###########H#####...',
      '.......H...........H........',
      '.......H...........H........',
      'P..$...H.....$.....H...$...Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 18. The Gauntlet
    [
      '........................E...',
      '........................E...',
      '..$............@........E$..',
      '#####H##########@####H######',
      '.....H..#......#.....H......',
      '..$..H..#..$$..#.....H...$..',
      '###H##..@######@.....##H###.',
      '...H....@......@.......H....',
      '...H.G.....##....$G....H....',
      '..####H##########H######....',
      '......H..........H..........',
      '......H..........H..........',
      '..###H#..........#H###......',
      'P.$..H.....$......H....$...Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 19. Labyrinth
    [
      '......E.....................',
      '......E.....................',
      '..$...E......$..........$...',
      '#####H#####H####H#########..',
      '.....H.....H....H...........',
      '.G$..H--*--H----H--*--..$.G.',
      '###H##.....######.....##H###',
      '...H.......##..##.......H...',
      '...H.......#$..$#.......H...',
      '..#####H############H#####..',
      '.......H............H.......',
      '.......H............H.......',
      '..###H###....H.....###H###..',
      'P.$..H...G...H...G....H..$.Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ],
    // Stage 20. Final Exam
    [
      '.............E..............',
      '.............E..............',
      '..$...$......E......$....$..',
      '####H####@@#####@@####H#####',
      '....H....@#######@....H.....',
      '..$.H----@#.$..$#@----H..$..',
      '###H#....@#######@....#H####',
      '...H.....#.......#.....H....',
      '...H..G..#...$...#..G..H....',
      '..#####H###########H#####...',
      '.......H...........H........',
      '.......H...........H........',
      '..###H##.....H.....##H###...',
      'P.$..H...G...H...G...H...$.Q',
      '############################',
      '@@@@@@@@@@@@@@@@@@@@@@@@@@@@'
    ]
  ];

  window.arcade_mp_games.lode_runner = {
    mount(root, ctx) {
      if (cleanup_fn) {
        cleanup_fn();
        cleanup_fn = null;
      }

      const cols = 28;
      const rows = 16;
      const tile = 16;
      const cv_w = cols * tile;
      const cv_h = rows * tile;
      const is_solo = ctx.mode === 'solo';
      const is_local = ctx.mode === 'local';
      const is_ws = ctx.mode === 'ws';
      const is_p1 = !is_ws || ctx.player_id === 1;
      const p1_label = ctx.p1_user || 'P1';
      const p2_label = ctx.p2_user || 'P2';
      const show_lr_touch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window && window.innerWidth < 900);

      root.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;max-width:min(96vw,1120px);user-select:none">
        <div id="lr_hud" style="font-weight:700;font-size:13px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap"></div>
        <canvas id="lr_cv" width="${cv_w}" height="${cv_h}" style="width:min(96vw,1080px,calc((100dvh - ${show_lr_touch ? 280 : 165}px) * ${cols} / ${rows}));max-width:100%;aspect-ratio:${cols}/${rows};background:#070a14;border:2px solid #2b385c;border-radius:8px;image-rendering:pixelated;touch-action:none"></canvas>
        <div style="display:flex;align-items:center;gap:10px;min-height:24px">
          <div id="lr_msg" style="font-weight:700;color:#fbbf24;font-size:13px;text-align:center"></div>
          <button id="lr_restart" class="primary hidden" style="padding:5px 14px;font-size:12px;font-weight:700">New Run</button>
        </div>
        <div style="display:${show_lr_touch ? 'flex' : 'none'};align-items:center;justify-content:space-between;width:100%;max-width:460px;gap:12px;margin-top:2px;padding:0 6px">
          <div id="lr_dpad" style="position:relative;width:124px;height:124px;border-radius:50%;background:#111827;border:2px solid #334155;touch-action:none;flex-shrink:0">
            <div style="position:absolute;top:8px;left:50%;transform:translateX(-50%);color:#64748b;font-size:14px;font-weight:800;pointer-events:none">&uarr;</div>
            <div style="position:absolute;bottom:8px;left:50%;transform:translateX(-50%);color:#64748b;font-size:14px;font-weight:800;pointer-events:none">&darr;</div>
            <div style="position:absolute;left:10px;top:50%;transform:translateY(-50%);color:#64748b;font-size:14px;font-weight:800;pointer-events:none">&larr;</div>
            <div style="position:absolute;right:10px;top:50%;transform:translateY(-50%);color:#64748b;font-size:14px;font-weight:800;pointer-events:none">&rarr;</div>
            <div id="lr_nub" style="position:absolute;left:50%;top:50%;width:42px;height:42px;border-radius:50%;background:#38bdf8;opacity:0.85;transform:translate(-50%,-50%);pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,0.5)"></div>
          </div>
          <div style="display:flex;gap:10px">
            <button id="lr_dig_l" style="width:74px;height:62px;font-size:13px;font-weight:800;background:#1e293b;border:2px solid #475569;border-radius:10px;color:#f8fafc;touch-action:none">DIG &larr;</button>
            <button id="lr_dig_r" style="width:74px;height:62px;font-size:13px;font-weight:800;background:#1e293b;border:2px solid #475569;border-radius:10px;color:#f8fafc;touch-action:none">DIG &rarr;</button>
          </div>
        </div>
        <div style="font-size:11px;color:#93a3c7;text-align:center">${is_local
          ? 'P1: WASD + J/K (Dig L/R) &nbsp;|&nbsp; P2: Arrows + ,/. (Dig L/R)'
          : 'WASD or Arrows: Move · J/Z: Dig Left · K/X: Dig Right · Space: Dig Facing'}</div>
      </div>`;

      const cv = root.querySelector('#lr_cv');
      const g = cv.getContext('2d');
      const hud_el = root.querySelector('#lr_hud');
      const msg_el = root.querySelector('#lr_msg');
      const restart_btn = root.querySelector('#lr_restart');
      const dpad_el = root.querySelector('#lr_dpad');
      const nub_el = root.querySelector('#lr_nub');

      let stage_idx = 0;
      let clears_count = 0;
      let score = 0;
      let best_submitted = 0;
      let lives = 5;
      let game_over = false;
      let grid = [];
      let gold_list = [];
      let gold_mask = 0;
      let escape_open = false;
      let active_digs = [];
      let dug_pits = [];
      let guards = [];
      let p1_spawn = { x: 2, y: 13 };
      let p2_spawn = { x: 25, y: 13 };

      const make_runner = (spawn, id) => ({
        id,
        x: spawn.x,
        y: spawn.y,
        dir: id === 1 ? 1 : -1,
        dead_timer: 0,
        invuln_timer: 2.0,
        active_dig: null,
        anim: 0
      });

      const ws_players = (ctx.players && ctx.players.length)
        ? ctx.players
        : [{ player_id: 1, user: p1_label }, { player_id: 2, user: p2_label }];
      const p_colors = ['#22c55e', '#c084fc', '#38bdf8', '#f59e0b', '#ec4899', '#2dd4bf'];
      let runner_1 = make_runner(p1_spawn, 1);
      let runner_2 = make_runner(p2_spawn, 2);
      const partners = {};
      if (is_ws) {
        for (const p of ws_players) {
          if (p.player_id !== ctx.player_id) {
            const sp = (p.player_id % 2 === 1) ? p1_spawn : p2_spawn;
            partners[p.player_id] = {
              id: p.player_id,
              name: p.user || p.name || `P${p.player_id}`,
              x: sp.x,
              y: sp.y,
              dir: (p.player_id % 2 === 1) ? 1 : -1,
              active: false,
              dead: false
            };
          }
        }
      }

      const keys_1 = { u: false, d: false, l: false, r: false };
      const keys_2 = { u: false, d: false, l: false, r: false };
      const touch_keys = { u: false, d: false, l: false, r: false };

      let raf_id = 0;
      let last_ts = 0;
      let pos_accum = 0;
      let sync_accum = 0;
      let stage_cleared = false;
      let stage_timer = 135;
      let last_hud_sec = -1;
      let team_reset_timer = 0;

      function flush_high_score() {
        if (score > best_submitted && ctx.submit_score) {
          best_submitted = score;
          const reached = clears_count + 1;
          ctx.submit_score(score, `${score} pts · Stg ${reached}`);
        }
      }

      function add_points(pts) {
        score = Math.max(0, score + pts);
        update_hud();
      }

      function load_stage(idx, authoritative_mask) {
        stage_idx = ((idx % stages.length) + stages.length) % stages.length;
        const raw = stages[stage_idx];
        grid = [];
        gold_list = [];
        active_digs = [];
        dug_pits = [];
        guards = [];
        escape_open = false;
        stage_cleared = false;

        for (let y = 0; y < rows; y++) {
          const row = [];
          const line = raw[y] || '';
          for (let x = 0; x < cols; x++) {
            const ch = line[x] || '.';
            if (ch === '#') row.push(1);
            else if (ch === '@') row.push(2);
            else if (ch === 'H') row.push(3);
            else if (ch === '-') row.push(4);
            else if (ch === '*') {
              row.push(4);
              gold_list.push({ x, y, orig_x: x, orig_y: y });
            } else if (ch === '$') {
              row.push(0);
              gold_list.push({ x, y, orig_x: x, orig_y: y });
            } else if (ch === 'E') {
              row.push(6);
            } else if (ch === 'P') {
              row.push(0);
              p1_spawn = { x, y };
            } else if (ch === 'Q') {
              row.push(0);
              p2_spawn = { x, y };
            } else if (ch === 'G') {
              row.push(0);
              guards.push({
                x,
                y,
                spawn_x: x,
                spawn_y: y,
                dir: (x < cols / 2) ? 1 : -1,
                trap_timer: 0,
                in_pit: false,
                freeze_timer: 0.9,
                respawn_timer: 0,
                carried_gold: -1,
                carry_timer: 0,
                gold_cooldown: 0
              });
            } else {
              row.push(0);
            }
          }
          grid.push(row);
        }

        const full_mask = (1 << gold_list.length) - 1;
        gold_mask = (typeof authoritative_mask === 'number') ? (authoritative_mask & full_mask) : full_mask;
        escape_open = gold_mask === 0;
        stage_timer = 120 + Math.min(30, gold_list.length * 2);
        last_hud_sec = Math.ceil(stage_timer);

        const my_id = is_ws ? ctx.player_id : 1;
        const my_spawn = (is_ws && my_id % 2 === 0) ? p2_spawn : p1_spawn;
        runner_1 = make_runner(my_spawn, my_id);
        runner_2 = make_runner(p2_spawn, 2);
        team_reset_timer = 0;
        for (const pid of Object.keys(partners)) {
          const pt = partners[pid];
          const sp = (pt.id % 2 === 1) ? p1_spawn : p2_spawn;
          pt.x = sp.x;
          pt.y = sp.y;
          pt.dir = (pt.id % 2 === 1) ? 1 : -1;
          pt.dead = false;
        }

        restart_btn.classList.toggle('hidden', !game_over);
        msg_el.textContent = escape_open
          ? 'All gold collected! Climb the green escape ladder!'
          : `Stage ${stage_idx + 1} of ${stages.length} — Collect all gold!`;
        update_hud();
      }

      function count_remaining_gold() {
        let rem = 0;
        for (let i = 0; i < gold_list.length; i++) {
          if (gold_mask & (1 << i)) rem++;
        }
        return rem;
      }

      function update_hud() {
        const rem = count_remaining_gold();
        const sec_left = Math.max(0, Math.ceil(stage_timer));
        const mins = Math.floor(sec_left / 60);
        const secs = String(sec_left % 60).padStart(2, '0');
        const t_col = sec_left <= 15 ? '#f87171' : (sec_left <= 30 ? '#fbbf24' : '#e2e8f0');
        const extra = is_solo
          ? `<span>Lives: <b style="color:#f87171">${lives}</b></span>`
          : is_local
            ? `<span style="color:#38bdf8">${p1_label} + ${p2_label}</span>`
            : `<span style="color:#4ade80">${ctx.player_id === 1 ? p1_label : p2_label}</span>`;
        hud_el.innerHTML =
          `<span>Stage <b>${stage_idx + 1}/${stages.length}</b></span>` +
          `<span>Score: <b style="color:#38bdf8">${score}</b></span>` +
          `<span>Gold: <b style="color:#fbbf24">${rem}</b></span>` +
          `<span>Time: <b style="color:${t_col}">${mins}:${secs}</b></span>` +
          (escape_open ? `<span><b style="color:#4ade80">ESCAPE OPEN!</b></span>` : extra);
      }

      function tile_at(tx, ty) {
        if (tx < 0 || tx >= cols || ty < 0 || ty >= rows) return 2;
        return grid[ty][tx];
      }

      function is_solid(tx, ty) {
        const t = tile_at(tx, ty);
        return t === 1 || t === 2;
      }

      function is_ladder(tx, ty) {
        if (tx < 0 || tx >= cols || ty < 0 || ty >= rows) return false;
        const t = grid[ty][tx];
        return t === 3 || (escape_open && t === 6);
      }

      function is_rope(tx, ty) {
        if (tx < 0 || tx >= cols || ty < 0 || ty >= rows) return false;
        return grid[ty][tx] === 4;
      }

      // Returns any guard whose head is directly underneath (ex, ey), allowing walking on enemy heads
      function guard_under_entity(ex, ey, exclude_guard) {
        for (const grd of guards) {
          if (grd === exclude_guard) continue;
          if (Math.abs(ex - grd.x) < 0.72 && grd.y >= ey + 0.65 && grd.y <= ey + 1.25) {
            return grd;
          }
        }
        return null;
      }

      function is_tile_supported_below(tx, ty) {
        return is_solid(tx, ty + 1) || is_ladder(tx, ty + 1);
      }

      function is_gold_held_by_guard(gold_idx) {
        for (const grd of guards) {
          if (grd.carried_gold === gold_idx) return true;
        }
        return false;
      }

      function has_uncollected_floor_gold_at(tx, ty, ignore_idx) {
        for (let i = 0; i < gold_list.length; i++) {
          if (i === ignore_idx) continue;
          if ((gold_mask & (1 << i)) && !is_gold_held_by_guard(i) &&
              gold_list[i].x === tx && gold_list[i].y === ty) {
            return true;
          }
        }
        return false;
      }

      function drop_guard_gold(grd, pref_x, pref_y) {
        const idx = grd.carried_gold;
        if (idx < 0) return;
        grd.carried_gold = -1;
        grd.carry_timer = 0;
        grd.gold_cooldown = 2.8;
        if (!(gold_mask & (1 << idx))) return;

        const is_dug_pit = (x, y) => dug_pits.some((p) => p.x === x && p.y === y);
        const start_y = is_dug_pit(pref_x, pref_y) ? Math.max(0, pref_y - 1) : pref_y;
        const candidates = [
          { x: pref_x, y: start_y },
          { x: pref_x - 1, y: start_y },
          { x: pref_x + 1, y: start_y },
          { x: gold_list[idx].orig_x, y: gold_list[idx].orig_y }
        ];
        for (const c of candidates) {
          const over_pit = is_dug_pit(c.x, c.y + 1);
          const valid_spot = over_pit || is_tile_supported_below(c.x, c.y) || is_rope(c.x, c.y) || is_ladder(c.x, c.y);
          if (c.x >= 0 && c.x < cols && c.y >= 0 && c.y < rows - 1 &&
              valid_spot && !is_solid(c.x, c.y) && !is_dug_pit(c.x, c.y) &&
              !has_uncollected_floor_gold_at(c.x, c.y, idx)) {
            gold_list[idx].x = c.x;
            gold_list[idx].y = c.y;
            return;
          }
        }
        gold_list[idx].x = gold_list[idx].orig_x;
        gold_list[idx].y = gold_list[idx].orig_y;
      }

      function release_collected_guard_gold() {
        for (const grd of guards) {
          if (grd.carried_gold >= 0 && !(gold_mask & (1 << grd.carried_gold))) {
            grd.carried_gold = -1;
            grd.carry_timer = 0;
          }
        }
      }

      function perform_dig(runner, side) {
        if (game_over || runner.dead_timer > 0 || stage_cleared || runner.active_dig) return;
        const rx = Math.round(runner.x);
        const ry = Math.round(runner.y);
        runner.dir = side;
        const on_head = !!guard_under_entity(runner.x, runner.y, null);
        const supported = is_ladder(rx, ry) || is_rope(rx, ry) || is_tile_supported_below(rx, ry) || on_head;
        if (!supported) return;

        const tx = rx + side;
        const ty = ry + 1;
        if (tx < 0 || tx >= cols || ty < 0 || ty >= rows) return;
        if (active_digs.some((d) => d.x === tx && d.y === ty)) return;
        const above = tile_at(tx, ry);
        const above_clear = above === 0 || above === 4 || (!escape_open && above === 6);
        const guard_blocking = guards.some((grd) => Math.abs(grd.x - tx) < 0.68 && Math.abs(grd.y - ry) < 0.68);
        if (grid[ty][tx] === 1 && above_clear && !guard_blocking) {
          runner.x = rx;
          const dig_job = {
            x: tx,
            y: ty,
            top_y: ry,
            side,
            runner,
            elapsed: 0,
            duration: 0.36
          };
          runner.active_dig = dig_job;
          active_digs.push(dig_job);
        }
      }

      function update_active_digs(dt) {
        for (let i = active_digs.length - 1; i >= 0; i--) {
          const d = active_digs[i];
          // Abort if runner died or if an enemy steps onto the tile above the brick before digging finishes
          const guard_stepped_in = guards.some(
            (grd) => Math.abs(grd.x - d.x) < 0.68 && Math.abs(grd.y - d.top_y) < 0.68
          );
          if (d.runner.dead_timer > 0 || guard_stepped_in) {
            d.runner.active_dig = null;
            active_digs.splice(i, 1);
            continue;
          }
          d.elapsed += dt;
          if (d.elapsed >= d.duration) {
            d.runner.active_dig = null;
            active_digs.splice(i, 1);
            if (grid[d.y][d.x] === 1) {
              grid[d.y][d.x] = 0;
              dug_pits.push({ x: d.x, y: d.y, timer: 6.2 });
            }
          }
        }
      }

      function kill_runner(runner) {
        if (game_over || runner.dead_timer > 0 || runner.invuln_timer > 0) return;
        if (runner.active_dig) {
          runner.active_dig = null;
        }
        if (is_solo) {
          lives = Math.max(0, lives - 1);
          update_hud();
          if (lives <= 0) {
            game_over = true;
            runner.dead_timer = 999;
            msg_el.textContent = `GAME OVER! Final Score: ${score}`;
            restart_btn.classList.remove('hidden');
            flush_high_score();
            return;
          }
          runner.dead_timer = 0.95;
          msg_el.textContent = `Caught! ${lives} ${lives === 1 ? 'life' : 'lives'} left...`;
        } else {
          add_points(-100);
          runner.dead_timer = 999999;
          if (is_ws) {
            ctx.send({ type: 'dead', id: ctx.player_id, dead: true, stage: stage_idx });
            msg_el.textContent = 'You are down! Waiting for teammates...';
          } else {
            const p_lbl = runner.id === 1 ? 'P1' : 'P2';
            msg_el.textContent = (runner_1.dead_timer > 0 && runner_2.dead_timer > 0)
              ? 'Both players down! Resetting stage...'
              : `${p_lbl} is down! Other player keep going!`;
          }
        }
      }

      function clear_spawn_campers(spawn) {
        for (const grd of guards) {
          if (Math.hypot(grd.x - spawn.x, grd.y - spawn.y) < 6.5) {
            if (grd.carried_gold >= 0) {
              drop_guard_gold(grd, Math.round(grd.x), Math.round(grd.y));
            }
            grd.x = grd.spawn_x;
            grd.y = grd.spawn_y;
            grd.in_pit = false;
            grd.trap_timer = 0;
            grd.freeze_timer = 0.9;
          }
        }
      }

      function find_free_guard_respawn(pref_x) {
        const safe_from_runners = (cx) => {
          if (runner_1.dead_timer <= 0 && Math.hypot(cx - runner_1.x, 1 - runner_1.y) < 3.0) return false;
          if (is_local && runner_2.dead_timer <= 0 && Math.hypot(cx - runner_2.x, 1 - runner_2.y) < 3.0) return false;
          return true;
        };
        for (let pass = 0; pass < 2; pass++) {
          for (let offset = 0; offset < cols; offset++) {
            const cx = (pref_x + offset) % cols;
            if (!is_solid(cx, 1) &&
                !guards.some((other) => Math.abs(other.x - cx) < 0.9 && other.y < 2.5) &&
                (pass === 1 || safe_from_runners(cx))) {
              return cx;
            }
          }
        }
        return pref_x;
      }

      function update_pits(dt) {
        for (let i = dug_pits.length - 1; i >= 0; i--) {
          const pit = dug_pits[i];
          pit.timer -= dt;
          if (pit.timer <= 0) {
            grid[pit.y][pit.x] = 1;
            dug_pits.splice(i, 1);

            for (let gi = 0; gi < gold_list.length; gi++) {
              if ((gold_mask & (1 << gi)) && !is_gold_held_by_guard(gi) &&
                  gold_list[gi].x === pit.x && gold_list[gi].y === pit.y) {
                const up_y = Math.max(0, pit.y - 1);
                if (!is_solid(pit.x, up_y) && !has_uncollected_floor_gold_at(pit.x, up_y, gi)) {
                  gold_list[gi].y = up_y;
                } else {
                  gold_list[gi].x = gold_list[gi].orig_x;
                  gold_list[gi].y = gold_list[gi].orig_y;
                }
              }
            }

            if (runner_1.dead_timer <= 0 && Math.round(runner_1.x) === pit.x && Math.round(runner_1.y) === pit.y) {
              runner_1.invuln_timer = 0;
              kill_runner(runner_1);
            }
            if (is_local && runner_2.dead_timer <= 0 && Math.round(runner_2.x) === pit.x && Math.round(runner_2.y) === pit.y) {
              runner_2.invuln_timer = 0;
              kill_runner(runner_2);
            }
            for (const grd of guards) {
              if (Math.round(grd.x) === pit.x && Math.round(grd.y) === pit.y) {
                if (grd.carried_gold >= 0) {
                  drop_guard_gold(grd, pit.x, Math.max(0, pit.y - 1));
                }
                add_points(150);
                grd.x = find_free_guard_respawn(grd.spawn_x);
                grd.y = 1;
                grd.in_pit = false;
                grd.trap_timer = 0;
                grd.freeze_timer = 0;
                grd.respawn_timer = 2.2;
              }
            }
          }
        }
      }

      function check_gold_and_exit(runner) {
        const cx = Math.round(runner.x);
        const cy = Math.round(runner.y);
        for (let i = 0; i < gold_list.length; i++) {
          if ((gold_mask & (1 << i)) && !is_gold_held_by_guard(i) &&
              gold_list[i].x === cx && gold_list[i].y === cy) {
            gold_mask &= ~(1 << i);
            release_collected_guard_gold();
            add_points(250);
            if (is_ws) {
              ctx.send({ type: 'gold', idx: i, stage: stage_idx });
              if (is_p1) {
                ctx.send({ type: 'gold_sync', stage: stage_idx, mask: gold_mask });
              }
            }
            if (gold_mask === 0 && !escape_open) {
              escape_open = true;
              msg_el.textContent = 'ESCAPE OPEN! Climb the green ladder to the top!';
            }
            update_hud();
          }
        }

        if (escape_open && runner.y <= 0.15 && is_ladder(cx, 0) && !stage_cleared) {
          stage_cleared = true;
          add_points(1000);
          if (is_solo) lives = Math.min(9, lives + 1);
          flush_high_score();
          if (!is_ws) {
            advance_stage();
          } else {
            ctx.send({ type: 'stage_clear', stage: stage_idx });
            if (is_p1) {
              advance_stage();
            } else {
              msg_el.textContent = 'Stage Clear! Syncing next stage...';
            }
          }
        }
      }

      function advance_stage() {
        clears_count++;
        flush_high_score();
        const next_idx = (stage_idx + 1) % stages.length;
        load_stage(next_idx);
        if (clears_count % stages.length === 0) {
          msg_el.textContent = `All ${stages.length} stages cleared! Bonus Loop!`;
        }
        if (is_ws && is_p1) {
          ctx.send({ type: 'stage_sync', stage: stage_idx, mask: gold_mask });
        }
      }

      function step_runner(runner, input, spawn, dt) {
        if (runner.dead_timer > 0) {
          runner.dead_timer -= dt;
          if (runner.dead_timer <= 0) {
            if (is_solo) {
              load_stage(stage_idx);
              return;
            }
            clear_spawn_campers(spawn);
            runner.x = spawn.x;
            runner.y = spawn.y;
            runner.dead_timer = 0;
            runner.invuln_timer = 2.5;
            msg_el.textContent = escape_open
              ? 'Climb the green escape ladder!'
              : `Stage ${stage_idx + 1} of ${stages.length}`;
          }
          return;
        }

        if (runner.invuln_timer > 0) {
          runner.invuln_timer = Math.max(0, runner.invuln_timer - dt);
        }

        // Hold digging stance while actively carving out a brick
        if (runner.active_dig) {
          check_gold_and_exit(runner);
          return;
        }

        const walk_speed = 4.3;
        const climb_speed = 3.7;
        const fall_speed = 4.16;

        const gx = Math.round(runner.x);
        const gy = Math.round(runner.y);
        const on_lad_here = is_ladder(gx, gy);
        const on_lad_ceil = is_ladder(gx, Math.ceil(runner.y));
        const on_rope_here = is_rope(gx, gy) && Math.abs(runner.y - gy) <= 0.35;
        const head_guard = guard_under_entity(runner.x, runner.y, null);
        const floor_below = is_tile_supported_below(gx, Math.floor(runner.y + 0.05)) || !!head_guard;

        if (!on_lad_here && !on_lad_ceil && !on_rope_here && !floor_below) {
          // Freefall
          runner.x += (gx - runner.x) * Math.min(1, dt * 12);
          const ny = runner.y + fall_speed * dt;
          const next_row = Math.floor(ny) + 1;
          const land_guard = guard_under_entity(runner.x, ny, null);
          if (is_solid(gx, next_row)) {
            runner.y = next_row - 1;
          } else if (land_guard && !is_solid(gx, Math.round(land_guard.y - 1))) {
            runner.y = land_guard.y - 1;
          } else {
            runner.y = Math.min(rows - 2, ny);
          }
          check_gold_and_exit(runner);
          return;
        }

        let moved = false;
        let climbing = false;

        if (input.u && (on_lad_here || on_lad_ceil)) {
          const ny = runner.y - climb_speed * dt;
          const top_row = Math.floor(ny);
          if (ny >= 0 && !is_solid(gx, top_row)) {
            if (!is_ladder(gx, Math.ceil(ny)) && is_ladder(gx, Math.ceil(runner.y))) {
              runner.y = Math.floor(runner.y);
            } else {
              runner.y = Math.max(0, ny);
            }
            runner.x += (gx - runner.x) * Math.min(1, dt * 14);
            moved = true;
            climbing = true;
          }
        } else if (input.d) {
          const lad_below = is_ladder(gx, Math.floor(runner.y + 0.05) + 1);
          if (on_lad_here || lad_below) {
            const ny = runner.y + climb_speed * dt;
            const bot_row = Math.ceil(ny);
            if (!is_solid(gx, bot_row)) {
              runner.y = Math.min(rows - 2, ny);
              runner.x += (gx - runner.x) * Math.min(1, dt * 14);
              moved = true;
              climbing = true;
            } else {
              runner.y = bot_row - 1;
            }
          } else if (on_rope_here && !is_solid(gx, gy + 1) && !head_guard) {
            // Drop cleanly from bar
            runner.x = gx;
            runner.y = gy + 0.42;
            moved = true;
            climbing = true;
          }
        }

        if (!climbing) {
          let dx = 0;
          if (input.l) { dx = -1; runner.dir = -1; }
          else if (input.r) { dx = 1; runner.dir = 1; }

          const target_y = (head_guard && !is_tile_supported_below(gx, gy) && !on_rope_here && !on_lad_here)
            ? (head_guard.y - 1)
            : gy;

          if (dx !== 0) {
            const snap_y = Math.round(target_y);
            const nx = runner.x + dx * walk_speed * dt;
            const probe_x = dx > 0 ? Math.floor(nx + 0.85) : Math.ceil(nx - 0.85);
            if (nx >= 0 && nx <= cols - 1 && !is_solid(probe_x, snap_y)) {
              runner.x = nx;
              runner.y += (target_y - runner.y) * Math.min(1, dt * 14);
              moved = true;
            } else {
              runner.x = Math.round(runner.x);
            }
          } else if (floor_below || on_rope_here) {
            if (Math.abs(target_y - runner.y) < 0.02) runner.y = target_y;
            else runner.y += (target_y - runner.y) * Math.min(1, dt * 14);
          }
        }

        if (moved) runner.anim += dt * 8;
        check_gold_and_exit(runner);
      }

      function guard_blocked_horiz(grd, dir) {
        for (const other of guards) {
          if (other === grd) continue;
          if (Math.abs(other.y - grd.y) < 0.72) {
            const delta = (other.x - grd.x) * dir;
            if (delta > 0 && delta < 0.96) return true;
          }
        }
        return false;
      }

      function guard_blocked_vert(grd, dy) {
        for (const other of guards) {
          if (other === grd) continue;
          if (Math.abs(other.x - grd.x) < 0.72) {
            const delta = (other.y - grd.y) * dy;
            if (delta > 0 && delta < 0.96) return true;
          }
        }
        return false;
      }

      function separate_overlapping_guards(dt) {
        for (let i = 0; i < guards.length; i++) {
          for (let j = i + 1; j < guards.length; j++) {
            const a = guards[i];
            const b = guards[j];
            if (Math.abs(a.y - b.y) < 0.65 && Math.abs(a.x - b.x) < 0.82) {
              const push_dir = a.x <= b.x ? -1 : 1;
              const step = 1.8 * dt;
              const ax = a.x + push_dir * step;
              const bx = b.x - push_dir * step;
              if (!a.in_pit && ax >= 0 && ax <= cols - 1 && !is_solid(Math.round(ax), Math.round(a.y))) {
                a.x = ax;
              } else if (!b.in_pit && bx >= 0 && bx <= cols - 1 && !is_solid(Math.round(bx), Math.round(b.y))) {
                b.x = bx;
              }
            }
          }
        }
      }

      function find_guard_next_step(sx, sy, tx, ty) {
        if (sx === tx && sy === ty) return { dx: 0, dy: 0 };
        const total = cols * rows;
        const visited = new Uint8Array(total);
        const qx = [];
        const qy = [];
        const qdx = [];
        const qdy = [];
        visited[sy * cols + sx] = 1;

        let best_score = Math.abs(sx - tx) + Math.abs(sy - ty) * 2;
        let best_move = null;

        const try_push = (nx, ny, fdx, fdy) => {
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) return false;
          const idx = ny * cols + nx;
          if (visited[idx] || is_solid(nx, ny)) return false;
          visited[idx] = 1;
          if (nx === tx && ny === ty) return true;
          const sc = Math.abs(nx - tx) + Math.abs(ny - ty) * 2;
          if (sc < best_score) {
            best_score = sc;
            best_move = { dx: fdx, dy: fdy };
          }
          qx.push(nx);
          qy.push(ny);
          qdx.push(fdx);
          qdy.push(fdy);
          return false;
        };

        const expand = (cx, cy, fdx, fdy, is_root) => {
          const sup = is_solid(cx, cy + 1) || is_ladder(cx, cy + 1) || is_ladder(cx, cy) || is_rope(cx, cy);
          if (sup) {
            if (try_push(cx - 1, cy, is_root ? -1 : fdx, is_root ? 0 : fdy)) return { dx: is_root ? -1 : fdx, dy: is_root ? 0 : fdy };
            if (try_push(cx + 1, cy, is_root ? 1 : fdx, is_root ? 0 : fdy)) return { dx: is_root ? 1 : fdx, dy: is_root ? 0 : fdy };
          }
          if (is_ladder(cx, cy) && cy > 0) {
            if (try_push(cx, cy - 1, is_root ? 0 : fdx, is_root ? -1 : fdy)) return { dx: is_root ? 0 : fdx, dy: is_root ? -1 : fdy };
          }
          if (cy + 1 < rows) {
            if (try_push(cx, cy + 1, is_root ? 0 : fdx, is_root ? 1 : fdy)) return { dx: is_root ? 0 : fdx, dy: is_root ? 1 : fdy };
          }
          return null;
        };

        const direct = expand(sx, sy, 0, 0, true);
        if (direct) return direct;

        let head = 0;
        while (head < qx.length) {
          const cx = qx[head], cy = qy[head], fdx = qdx[head], fdy = qdy[head];
          head++;
          const hit = expand(cx, cy, fdx, fdy, false);
          if (hit) return hit;
        }
        return best_move;
      }

      function update_guards(dt) {
        const g_walk = 2.15;
        const g_climb = 2.45;
        const g_fall = 3.04;

        for (const grd of guards) {
          if (grd.gold_cooldown > 0) {
            grd.gold_cooldown = Math.max(0, grd.gold_cooldown - dt);
          }
          if (grd.respawn_timer > 0) {
            grd.respawn_timer = Math.max(0, grd.respawn_timer - dt);
            continue;
          }
          if (grd.freeze_timer > 0) {
            grd.freeze_timer = Math.max(0, grd.freeze_timer - dt);
            continue;
          }

          const gx = Math.round(grd.x);
          const gy = Math.round(grd.y);
          // Only one guard can occupy a dug pit tile; any second guard walks across their head
          const other_in_same_pit = guards.some(
            (other) => other !== grd && other.in_pit && Math.round(other.x) === gx && Math.round(other.y) === gy
          );
          const pit_here = !other_in_same_pit && dug_pits.some((p) => p.x === gx && p.y === gy);

          if (pit_here) {
            if (!grd.in_pit) {
              add_points(75);
              if (grd.carried_gold >= 0) {
                drop_guard_gold(grd, gx, Math.max(0, gy - 1));
              }
            }
            grd.in_pit = true;
            grd.x = gx;
            grd.y = gy;
            grd.trap_timer += dt;
            if (grd.trap_timer >= 3.8) {
              const blocked_above = is_solid(gx, gy - 1) || guard_blocked_vert(grd, -1);
              if (!blocked_above) {
                const exit_dir = (!is_solid(gx + grd.dir, gy - 1)) ? grd.dir : -grd.dir;
                grd.y = gy - 1;
                if (!is_solid(gx + exit_dir, gy - 1)) {
                  grd.x = gx + exit_dir * 0.45;
                }
                grd.in_pit = false;
                grd.trap_timer = 0;
              }
            }
            continue;
          }
          grd.in_pit = false;
          grd.trap_timer = 0;

          // Pick target runner; if target is spawn-protected, patrol away from them instead of puppy-guarding
          let target = runner_1;
          if (is_local && runner_2.dead_timer <= 0) {
            const d1 = (runner_1.dead_timer > 0 || runner_1.invuln_timer > 0)
              ? 999
              : Math.hypot(runner_1.x - grd.x, runner_1.y - grd.y);
            const d2 = (runner_2.invuln_timer > 0)
              ? 999
              : Math.hypot(runner_2.x - grd.x, runner_2.y - grd.y);
            if (d2 < d1) target = runner_2;
          }
          const flee_mode = target.dead_timer > 0 || target.invuln_timer > 0;

          const on_lad = is_ladder(gx, gy) || is_ladder(gx, Math.ceil(grd.y));
          const on_rp = is_rope(gx, gy) && Math.abs(grd.y - gy) <= 0.32;
          const guard_below = guard_under_entity(grd.x, grd.y, grd);
          const supported = is_tile_supported_below(gx, Math.floor(grd.y + 0.05)) || !!guard_below;

          if (!on_lad && !on_rp && !supported) {
            grd.x += (gx - grd.x) * Math.min(1, dt * 12);
            const ny = grd.y + g_fall * dt;
            const next_r = Math.floor(ny) + 1;
            const land_grd = guard_under_entity(grd.x, ny, grd);
            if (is_solid(gx, next_r)) {
              grd.y = next_r - 1;
            } else if (land_grd) {
              grd.y = land_grd.y - 1;
            } else {
              grd.y = Math.min(rows - 2, ny);
            }
          } else {
            const ty = flee_mode ? grd.spawn_y : Math.round(target.y);
            const tx = flee_mode ? grd.spawn_x : Math.round(target.x);
            const step_ai = find_guard_next_step(gx, gy, tx, ty);
            let climbed = false;

            const want_up = step_ai ? (step_ai.dy < 0) : (ty < gy);
            const want_down = step_ai ? (step_ai.dy > 0) : (ty > gy);

            if (want_up && (is_ladder(gx, gy) || is_ladder(gx, Math.ceil(grd.y))) && !is_solid(gx, gy - 1) && !guard_blocked_vert(grd, -1)) {
              grd.y -= g_climb * dt;
              grd.x += (gx - grd.x) * Math.min(1, dt * 12);
              climbed = true;
            } else if (want_down && (is_ladder(gx, gy) || is_ladder(gx, gy + 1)) && !is_solid(gx, gy + 1) && !guard_blocked_vert(grd, 1)) {
              grd.y += g_climb * dt;
              grd.x += (gx - grd.x) * Math.min(1, dt * 12);
              climbed = true;
            } else if (want_down && on_rp && !is_solid(gx, gy + 1) && !guard_below && (step_ai || Math.abs(tx - gx) <= 1)) {
              grd.y = gy + 0.42;
              climbed = true;
            }

            if (!climbed) {
              let want_dir = step_ai && step_ai.dx !== 0
                ? step_ai.dx
                : (tx > gx ? 1 : (tx < gx ? -1 : grd.dir));

              if (want_dir !== 0) {
                if (guard_blocked_horiz(grd, want_dir)) {
                  // Pause cleanly behind lead guard instead of stacking on top of them
                  grd.y += (gy - grd.y) * Math.min(1, dt * 12);
                } else {
                  const nx = grd.x + want_dir * g_walk * dt;
                  const probe = want_dir > 0 ? Math.floor(nx + 0.85) : Math.ceil(nx - 0.85);
                  if (nx >= 0 && nx <= cols - 1 && !is_solid(probe, gy)) {
                    grd.x = nx;
                    const snap_y = (guard_below && !is_tile_supported_below(gx, gy) && !on_rp && !on_lad)
                      ? (guard_below.y - 1)
                      : gy;
                    grd.y += (snap_y - grd.y) * Math.min(1, dt * 12);
                    grd.dir = want_dir;
                  } else {
                    grd.dir = -want_dir;
                  }
                }
              }
            }
          }

          // Guard gold pickup & timed drop (classic Lode Runner)
          const cgx = Math.round(grd.x);
          const cgy = Math.round(grd.y);
          if (grd.carried_gold < 0 && grd.gold_cooldown <= 0) {
            for (let i = 0; i < gold_list.length; i++) {
              if ((gold_mask & (1 << i)) && !is_gold_held_by_guard(i) &&
                  gold_list[i].x === cgx && gold_list[i].y === cgy) {
                grd.carried_gold = i;
                grd.carry_timer = 7.5 + (i % 4) * 1.5;
                break;
              }
            }
          } else if (grd.carried_gold >= 0) {
            grd.carry_timer -= dt;
            const in_dug_pit = dug_pits.some((p) => p.x === cgx && p.y === cgy);
            if (grd.carry_timer <= 0 && !in_dug_pit && tile_at(cgx, cgy) === 0 && is_solid(cgx, cgy + 1) &&
                !has_uncollected_floor_gold_at(cgx, cgy, grd.carried_gold)) {
              drop_guard_gold(grd, cgx, cgy);
            }
          }

          // Body-level guard collision only — standing/walking on a guard's head (runner.y <= grd.y - 0.55) is safe!
          if (runner_1.dead_timer <= 0 && runner_1.invuln_timer <= 0 &&
              Math.abs(grd.x - runner_1.x) < 0.52 && Math.abs(grd.y - runner_1.y) < 0.52) {
            kill_runner(runner_1);
          }
          if (is_local && runner_2.dead_timer <= 0 && runner_2.invuln_timer <= 0 &&
              Math.abs(grd.x - runner_2.x) < 0.52 && Math.abs(grd.y - runner_2.y) < 0.52) {
            kill_runner(runner_2);
          }
        }

        separate_overlapping_guards(dt);
      }

      function draw_runner_sprite(rx, ry, dir, body_color, alpha, tag, hanging, has_gold) {
        g.save();
        g.globalAlpha = alpha;
        const px = Math.round(rx * tile);
        const py = Math.round(ry * tile);
        // Raised hands gripping overhead bar when hanging
        if (hanging) {
          g.fillStyle = '#fde68a';
          g.fillRect(px + 3, py + 2, 2, 4);
          g.fillRect(px + 11, py + 2, 2, 4);
        }
        // Head
        g.fillStyle = '#fde68a';
        g.fillRect(px + 5, py + (hanging ? 4 : 1), 6, 4);
        // Helmet / hairband
        g.fillStyle = body_color;
        g.fillRect(px + 4, py + (hanging ? 4 : 1), 8, 2);
        // Torso
        g.fillRect(px + 4, py + (hanging ? 8 : 5), 8, 5);
        // Eyes
        g.fillStyle = '#0f172a';
        g.fillRect(px + (dir > 0 ? 9 : 5), py + (hanging ? 6 : 3), 2, 2);
        // Legs (flash bright gold when a guard is carrying stolen gold!)
        g.fillStyle = has_gold ? '#fde047' : '#e2e8f0';
        g.fillRect(px + 4, py + (hanging ? 13 : 11), 3, hanging ? 3 : 4);
        g.fillRect(px + 9, py + (hanging ? 13 : 11), 3, hanging ? 3 : 4);
        if (has_gold) {
          g.fillStyle = '#f59e0b';
          g.fillRect(px + 5, py + (hanging ? 10 : 8), 6, 3);
        }
        if (tag) {
          g.font = '700 8px sans-serif';
          g.textAlign = 'center';
          g.fillStyle = body_color;
          g.fillText(tag, px + 8, Math.max(8, py - 2));
        }
        g.restore();
      }

      function draw() {
        g.fillStyle = '#070a14';
        g.fillRect(0, 0, cv_w, cv_h);

        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            const t = grid[y][x];
            const px = x * tile;
            const py = y * tile;
            if (t === 1) {
              g.fillStyle = '#b45309';
              g.fillRect(px, py, tile, tile);
              g.fillStyle = '#d97706';
              g.fillRect(px + 1, py + 1, 6, 6);
              g.fillRect(px + 9, py + 1, 6, 6);
              g.fillRect(px + 1, py + 9, 10, 6);
              g.fillRect(px + 13, py + 9, 2, 6);
            } else if (t === 2) {
              g.fillStyle = '#334155';
              g.fillRect(px, py, tile, tile);
              g.fillStyle = '#475569';
              g.fillRect(px + 2, py + 2, tile - 4, tile - 4);
            } else if (t === 3 || (escape_open && t === 6)) {
              g.fillStyle = (escape_open && t === 6) ? '#4ade80' : '#38bdf8';
              g.fillRect(px + 2, py, 2, tile);
              g.fillRect(px + tile - 4, py, 2, tile);
              g.fillRect(px + 2, py + 3, tile - 4, 2);
              g.fillRect(px + 2, py + 8, tile - 4, 2);
              g.fillRect(px + 2, py + 13, tile - 4, 2);
            } else if (t === 4) {
              g.fillStyle = '#cbd5e1';
              g.fillRect(px, py + 2, tile, 2);
            }
          }
        }

        // Active progressive digging animation + laser beam
        for (const d of active_digs) {
          const prog = Math.min(1, d.elapsed / d.duration);
          const px = d.x * tile;
          const py = d.y * tile;
          const carved = Math.max(2, Math.round(tile * prog));
          g.fillStyle = '#070a14';
          g.fillRect(px, py, tile, carved);
          // Sparks & dig beam from runner to brick
          g.strokeStyle = '#38bdf8';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo((d.runner.x + 0.5 + d.side * 0.25) * tile, (d.runner.y + 0.55) * tile);
          g.lineTo(px + tile / 2, py + carved);
          g.stroke();
          g.fillStyle = '#fde047';
          g.fillRect(px + 3 + ((Math.floor(prog * 18) * 5) % 9), py + Math.max(0, carved - 2), 3, 3);
        }

        // Regenerating pit warning
        for (const pit of dug_pits) {
          if (pit.timer < 1.5) {
            const ratio = 1 - Math.max(0, pit.timer) / 1.5;
            const px = pit.x * tile;
            const py = pit.y * tile;
            g.fillStyle = 'rgba(217, 119, 6, 0.45)';
            const h_fill = Math.round(tile * ratio);
            g.fillRect(px + 1, py + tile - h_fill, tile - 2, h_fill);
          }
        }

        // Gold chests (hidden from floor while carried by a guard)
        for (let i = 0; i < gold_list.length; i++) {
          if ((gold_mask & (1 << i)) && !is_gold_held_by_guard(i)) {
            const gd = gold_list[i];
            const px = gd.x * tile;
            const py = gd.y * tile;
            g.fillStyle = '#f59e0b';
            g.fillRect(px + 3, py + 6, 10, 8);
            g.fillStyle = '#fde047';
            g.fillRect(px + 4, py + 5, 8, 3);
            g.fillStyle = '#fef08a';
            g.fillRect(px + 7, py + 8, 2, 2);
          }
        }

        // Guards
        for (const grd of guards) {
          if (grd.respawn_timer > 0) {
            const p = 1 - Math.min(1, grd.respawn_timer / 2.2);
            const blink = grd.respawn_timer < 0.7 && (Math.floor(grd.respawn_timer * 14) % 2 === 0);
            const cx = (grd.x + 0.5) * tile;
            const cy = (grd.y + 0.5) * tile;
            const ring_r = tile * (0.85 - 0.4 * p);
            g.save();
            g.strokeStyle = blink ? '#fde047' : '#f87171';
            g.lineWidth = 1.5;
            g.globalAlpha = 0.45 + 0.45 * p;
            g.beginPath();
            g.arc(cx, cy, ring_r, 0, Math.PI * 2);
            g.stroke();
            g.restore();
            draw_runner_sprite(grd.x, grd.y, grd.dir, '#ef4444', blink ? 0.65 : (0.2 + 0.55 * p), '', false, false);
            continue;
          }
          const shake = (grd.in_pit && grd.trap_timer > 2.9) ? ((Math.floor(grd.trap_timer * 20) % 2) * 2 - 1) : 0;
          const grd_hang = !grd.in_pit && is_rope(Math.round(grd.x), Math.round(grd.y)) && !is_tile_supported_below(Math.round(grd.x), Math.round(grd.y));
          const holding = grd.carried_gold >= 0 && !!(gold_mask & (1 << grd.carried_gold));
          draw_runner_sprite(grd.x + shake / tile, grd.y, grd.dir, '#ef4444', 1.0, '', grd_hang, holding);
        }

        // Ethereal ghost partners (~55% opacity) in /ws mode, or solid P2 in local 2P mode (none in solo mode)
        if (is_local) {
          if (runner_2.dead_timer <= 0) {
            const blink_2 = runner_2.invuln_timer > 0 && (Math.floor(runner_2.invuln_timer * 10) % 2 === 0);
            const hang_2 = is_rope(Math.round(runner_2.x), Math.round(runner_2.y)) && !is_tile_supported_below(Math.round(runner_2.x), Math.round(runner_2.y));
            draw_runner_sprite(runner_2.x, runner_2.y, runner_2.dir, '#c084fc', blink_2 ? 0.45 : 1.0, 'P2', hang_2);
          }
        } else if (is_ws) {
          for (const pid of Object.keys(partners)) {
            const pt = partners[pid];
            if (!pt.active || pt.dead) continue;
            const ghost_hang = is_rope(Math.round(pt.x), Math.round(pt.y)) && !is_tile_supported_below(Math.round(pt.x), Math.round(pt.y));
            const col = p_colors[(pt.id - 1) % p_colors.length];
            draw_runner_sprite(pt.x, pt.y, pt.dir, col, 0.55, pt.name, ghost_hang);
          }
        }

        // Local solid runner
        if (runner_1.dead_timer <= 0) {
          const my_tag = is_local ? 'P1' : '';
          const my_col = is_ws ? p_colors[(ctx.player_id - 1) % p_colors.length] : '#22c55e';
          const blink_1 = runner_1.invuln_timer > 0 && (Math.floor(runner_1.invuln_timer * 10) % 2 === 0);
          const hang_1 = is_rope(Math.round(runner_1.x), Math.round(runner_1.y)) && !is_tile_supported_below(Math.round(runner_1.x), Math.round(runner_1.y));
          draw_runner_sprite(runner_1.x, runner_1.y, runner_1.dir, my_col, blink_1 ? 0.45 : 1.0, my_tag, hang_1);
        }
      }

      function frame_loop(ts) {
        if (!last_ts) last_ts = ts;
        const dt = Math.min(0.05, (ts - last_ts) / 1000);
        last_ts = ts;

        update_active_digs(dt);
        update_pits(dt);

        const merged_p1 = {
          u: keys_1.u || touch_keys.u,
          d: keys_1.d || touch_keys.d,
          l: keys_1.l || touch_keys.l,
          r: keys_1.r || touch_keys.r
        };
        const my_spawn = (is_ws && ctx.player_id % 2 === 0) ? p2_spawn : p1_spawn;
        if (!game_over) {
          const all_dead_local = is_local && runner_1.dead_timer > 0 && runner_2.dead_timer > 0;
          const all_dead_ws = is_ws && is_p1 && runner_1.dead_timer > 0 &&
            Object.values(partners).every((pt) => pt.dead);
          if (all_dead_local || all_dead_ws) {
            if (team_reset_timer <= 0) {
              team_reset_timer = 1.1;
              msg_el.textContent = 'All players down! Resetting stage...';
            } else {
              team_reset_timer -= dt;
              if (team_reset_timer <= 0) {
                load_stage(stage_idx);
                if (is_ws && is_p1) {
                  ctx.send({ type: 'stage_sync', stage: stage_idx, mask: gold_mask, reset: true });
                }
              }
            }
          } else {
            team_reset_timer = 0;
          }
          if (!stage_cleared && runner_1.dead_timer <= 0) {
            stage_timer = Math.max(0, stage_timer - dt);
            const cur_sec = Math.ceil(stage_timer);
            if (cur_sec !== last_hud_sec) {
              last_hud_sec = cur_sec;
              update_hud();
            }
            if (stage_timer <= 0) {
              if (is_solo) {
                runner_1.invuln_timer = 0;
                kill_runner(runner_1);
                if (!game_over) {
                  msg_el.textContent = `Time's up! ${lives} ${lives === 1 ? 'life' : 'lives'} left...`;
                }
              } else {
                add_points(-100);
                stage_timer = 120 + Math.min(30, gold_list.length * 2);
                last_hud_sec = Math.ceil(stage_timer);
                update_hud();
                msg_el.textContent = "Time's up! -100 pts — Timer reset!";
              }
            }
          }
          step_runner(runner_1, merged_p1, my_spawn, dt);
          if (is_local) {
            step_runner(runner_2, keys_2, p2_spawn, dt);
          }
          update_guards(dt);
        }
        draw();

        if (is_ws) {
          pos_accum += dt;
          if (pos_accum >= 0.055) {
            pos_accum = 0;
            ctx.send({
              type: 'pos',
              id: ctx.player_id,
              x: Number(runner_1.x.toFixed(2)),
              y: Number(runner_1.y.toFixed(2)),
              dir: runner_1.dir,
              dead: runner_1.dead_timer > 0
            });
          }

          if (is_p1) {
            sync_accum += dt;
            if (sync_accum >= 1.0) {
              sync_accum = 0;
              ctx.send({ type: 'gold_sync', stage: stage_idx, mask: gold_mask });
            }
          }
        }

        raf_id = requestAnimationFrame(frame_loop);
      }

      function handle_key(e, is_down) {
        if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
        const code = e.code;
        if (is_local) {
          // Player 1: WASD + J (dig left) / K (dig right)
          if (code === 'KeyW') { keys_1.u = is_down; e.preventDefault(); }
          else if (code === 'KeyS') { keys_1.d = is_down; e.preventDefault(); }
          else if (code === 'KeyA') { keys_1.l = is_down; e.preventDefault(); }
          else if (code === 'KeyD') { keys_1.r = is_down; e.preventDefault(); }
          else if (is_down && (code === 'KeyJ' || code === 'KeyZ' || code === 'KeyQ')) { perform_dig(runner_1, -1); e.preventDefault(); }
          else if (is_down && (code === 'KeyK' || code === 'KeyX' || code === 'KeyE')) { perform_dig(runner_1, 1); e.preventDefault(); }
          else if (is_down && (code === 'KeyF' || code === 'Space')) { perform_dig(runner_1, runner_1.dir); e.preventDefault(); }
          // Player 2: Arrow Keys + , (dig left) / . (dig right) or / / Enter (dig facing)
          else if (code === 'ArrowUp') { keys_2.u = is_down; e.preventDefault(); }
          else if (code === 'ArrowDown') { keys_2.d = is_down; e.preventDefault(); }
          else if (code === 'ArrowLeft') { keys_2.l = is_down; e.preventDefault(); }
          else if (code === 'ArrowRight') { keys_2.r = is_down; e.preventDefault(); }
          else if (is_down && (code === 'Comma' || code === 'BracketLeft' || code === 'Numpad1')) { perform_dig(runner_2, -1); e.preventDefault(); }
          else if (is_down && (code === 'Period' || code === 'BracketRight' || code === 'Numpad2')) { perform_dig(runner_2, 1); e.preventDefault(); }
          else if (is_down && (code === 'Slash' || code === 'Enter')) { perform_dig(runner_2, runner_2.dir); e.preventDefault(); }
        } else {
          if (code === 'ArrowUp' || code === 'KeyW') { keys_1.u = is_down; e.preventDefault(); }
          else if (code === 'ArrowDown' || code === 'KeyS') { keys_1.d = is_down; e.preventDefault(); }
          else if (code === 'ArrowLeft' || code === 'KeyA') { keys_1.l = is_down; e.preventDefault(); }
          else if (code === 'ArrowRight' || code === 'KeyD') { keys_1.r = is_down; e.preventDefault(); }
          else if (is_down && (code === 'KeyJ' || code === 'KeyZ' || code === 'KeyQ')) { perform_dig(runner_1, -1); e.preventDefault(); }
          else if (is_down && (code === 'KeyK' || code === 'KeyX' || code === 'KeyE')) { perform_dig(runner_1, 1); e.preventDefault(); }
          else if (is_down && (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight')) { perform_dig(runner_1, runner_1.dir); e.preventDefault(); }
        }
      }

      const on_key_down = (e) => handle_key(e, true);
      const on_key_up = (e) => handle_key(e, false);
      window.addEventListener('keydown', on_key_down);
      window.addEventListener('keyup', on_key_up);

      // Sliding 8-way D-pad touch controller
      let dpad_ptr = null;
      let dpad_center = null;
      const deadzone = 14;

      function update_touch_dpad(client_x, client_y) {
        if (!dpad_center) return;
        const dx = client_x - dpad_center.x;
        const dy = client_y - dpad_center.y;
        touch_keys.l = dx < -deadzone;
        touch_keys.r = dx > deadzone;
        touch_keys.u = dy < -deadzone;
        touch_keys.d = dy > deadzone;

        const max_r = 36;
        const dist = Math.hypot(dx, dy);
        const scale = dist > max_r ? max_r / dist : 1;
        nub_el.style.transform = `translate(calc(-50% + ${dx * scale}px), calc(-50% + ${dy * scale}px))`;
      }

      function reset_touch_dpad() {
        dpad_ptr = null;
        dpad_center = null;
        touch_keys.u = touch_keys.d = touch_keys.l = touch_keys.r = false;
        nub_el.style.transform = 'translate(-50%, -50%)';
      }

      dpad_el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        dpad_el.setPointerCapture(e.pointerId);
        dpad_ptr = e.pointerId;
        const rect = dpad_el.getBoundingClientRect();
        dpad_center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        update_touch_dpad(e.clientX, e.clientY);
      });
      dpad_el.addEventListener('pointermove', (e) => {
        if (e.pointerId === dpad_ptr) update_touch_dpad(e.clientX, e.clientY);
      });
      dpad_el.addEventListener('pointerup', (e) => { if (e.pointerId === dpad_ptr) reset_touch_dpad(); });
      dpad_el.addEventListener('pointercancel', (e) => { if (e.pointerId === dpad_ptr) reset_touch_dpad(); });
      dpad_el.addEventListener('lostpointercapture', (e) => { if (e.pointerId === dpad_ptr) reset_touch_dpad(); });

      root.querySelector('#lr_dig_l').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        perform_dig(runner_1, -1);
      });
      root.querySelector('#lr_dig_r').addEventListener('pointerdown', (e) => {
        e.preventDefault();
        perform_dig(runner_1, 1);
      });

      ctx.on_msg((msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'pos') {
          const pid = Number(msg.id) || (ctx.player_id === 1 ? 2 : 1);
          if (pid !== ctx.player_id) {
            if (!partners[pid]) {
              partners[pid] = { id: pid, name: `P${pid}`, x: 0, y: 0, dir: 1, active: true, dead: false };
            }
            partners[pid].x = Number(msg.x) || 0;
            partners[pid].y = Number(msg.y) || 0;
            partners[pid].dir = msg.dir === -1 ? -1 : 1;
            partners[pid].active = true;
            if (typeof msg.dead === 'boolean') partners[pid].dead = msg.dead;
          }
        } else if (msg.type === 'dead') {
          const pid = Number(msg.id);
          if (pid && partners[pid] && (msg.stage === undefined || msg.stage === stage_idx)) {
            partners[pid].dead = !!msg.dead;
          }
        } else if (msg.type === 'hello') {
          if (is_p1) {
            ctx.send({ type: 'stage_sync', stage: stage_idx, mask: gold_mask });
          }
        } else if (msg.type === 'gold') {
          if (is_p1 && (msg.stage === undefined || msg.stage === stage_idx)) {
            gold_mask &= ~(1 << msg.idx);
            release_collected_guard_gold();
            ctx.send({ type: 'gold_sync', stage: stage_idx, mask: gold_mask });
            if (gold_mask === 0 && !escape_open) {
              escape_open = true;
              msg_el.textContent = 'ESCAPE OPEN! Climb the green ladder to the top!';
            }
            update_hud();
          }
        } else if (msg.type === 'gold_sync') {
          if (!is_p1) {
            if (typeof msg.stage === 'number' && msg.stage !== stage_idx) {
              load_stage(msg.stage, msg.mask);
            } else if (typeof msg.mask === 'number') {
              gold_mask = msg.mask;
              release_collected_guard_gold();
              if (gold_mask === 0 && !escape_open) {
                escape_open = true;
                msg_el.textContent = 'ESCAPE OPEN! Climb the green ladder to the top!';
              }
              update_hud();
            }
          }
        } else if (msg.type === 'stage_clear') {
          if (is_p1 && msg.stage === stage_idx) {
            advance_stage();
          }
        } else if (msg.type === 'stage_sync') {
          if (!is_p1 && typeof msg.stage === 'number') {
            load_stage(msg.stage, msg.mask);
          }
        }
      });

      restart_btn.onclick = () => {
        score = 0;
        best_submitted = 0;
        clears_count = 0;
        lives = 5;
        game_over = false;
        restart_btn.classList.add('hidden');
        load_stage(0);
      };

      load_stage(0);
      if (is_ws) {
        ctx.send({ type: 'hello' });
        if (is_p1) {
          ctx.send({ type: 'stage_sync', stage: stage_idx, mask: gold_mask });
        }
      }
      raf_id = requestAnimationFrame(frame_loop);

      cleanup_fn = () => {
        flush_high_score();
        cancelAnimationFrame(raf_id);
        window.removeEventListener('keydown', on_key_down);
        window.removeEventListener('keyup', on_key_up);
      };
    },
    unmount() {
      if (cleanup_fn) {
        cleanup_fn();
        cleanup_fn = null;
      }
    }
  };
})();
