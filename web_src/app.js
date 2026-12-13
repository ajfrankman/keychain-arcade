(() => {
  'use strict';

  const mp_catalog = [
    { id: 'lode_runner', title: 'Lode Runner JS', desc: 'Solo, 2P local, or 2-6P co-op! Trap guards, grab all gold, climb the escape ladder.', solo: true, local: true, players_lbl: '1-6P', icon: '🏃', bg: 'linear-gradient(155deg,#451a03,#78350f 55%,#0f172a)', score_mode: 'high', score_rule: 'Highest Score' },
    { id: '2048race', title: '2048 Race', desc: 'Slide & merge tiles on seeded boards; race to 2048 or top score.', solo: true, local: false, players_lbl: '1-6P', icon: '🔢', bg: 'linear-gradient(155deg,#1e3a8a,#0284c7 55%,#0f172a)', score_mode: 'high', score_rule: 'Highest Score' },
    { id: 'minesweeper', title: 'Minesweeper Race', desc: 'Clear every safe tile on a seeded 10x10 minefield as fast as possible.', solo: true, local: false, players_lbl: '1-6P', icon: '💣', bg: 'linear-gradient(155deg,#064e3b,#0f766e 55%,#0f172a)', score_mode: 'low', score_rule: 'Fastest Clear' },
    { id: 'slingshotgolf', title: 'Slingshot Golf', desc: 'Drag & release shots across a seeded obstacle course; fewest strokes wins.', solo: true, local: false, players_lbl: '1-6P', icon: '⛳', bg: 'linear-gradient(155deg,#14532d,#15803d 55%,#0f172a)', score_mode: 'low', score_rule: 'Fewest Strokes' },
    { id: 'reactionduel', title: 'Reaction Duel', desc: 'Hold steady until DRAW appears, then tap for fastest millisecond time.', solo: true, local: false, players_lbl: '1-6P', icon: '⚡', bg: 'linear-gradient(155deg,#7c2d12,#b45309 55%,#0f172a)', score_mode: 'low', score_rule: 'Fastest Reaction' },
    { id: 'tron', title: 'Tron Lightcycles', desc: 'Grid light-trail duel. Dodge walls and trails to outlast rivals.', solo: false, local: true, players_lbl: '2-6P', icon: '🏍️', bg: 'linear-gradient(155deg,#0c4a6e,#1d4ed8 55%,#0f172a)', score_mode: 'wins', score_rule: 'Most Wins' },
    { id: 'airhockey', title: 'Air Hockey', desc: 'Fast mallet-vs-puck arcade table hockey. First to 7 goals wins.', solo: false, local: true, players_lbl: '2P', icon: '🏒', bg: 'linear-gradient(155deg,#881337,#be123c 55%,#0f172a)', score_mode: 'wins', score_rule: 'Most Wins' },
    { id: 'flicksumo', title: 'Flick Sumo', desc: 'Simultaneous aim-and-flick bumper pucks on a circular ring.', solo: false, local: true, players_lbl: '2-6P', icon: '🥋', bg: 'linear-gradient(155deg,#4c1d95,#6d28d9 55%,#0f172a)', score_mode: 'wins', score_rule: 'Most Wins' },
    { id: 'tankduel', title: 'Tank Duel', desc: 'Destructible terrain artillery duel with shifting wind each turn.', solo: false, local: true, players_lbl: '2P', icon: '🎯', bg: 'linear-gradient(155deg,#1e3a2f,#047857 55%,#0f172a)', score_mode: 'wins', score_rule: 'Most Wins' },
    { id: 'wordle', title: 'Wordle Duel', desc: 'P1 locks a secret 5-letter word; P2 cracks it live in 6 tries.', solo: false, local: true, players_lbl: '2P', icon: '🔤', bg: 'linear-gradient(155deg,#365314,#4d7c0f 55%,#0f172a)', score_mode: 'low', score_rule: 'Fewest Tries' },
    { id: 'battleship', title: 'Battleship', desc: 'Private 8x8 fleet deployment followed by turn-based naval strikes.', solo: false, local: false, players_lbl: '2P', icon: '🚢', bg: 'linear-gradient(155deg,#1e293b,#1e40af 55%,#0f172a)', score_mode: 'wins', score_rule: 'Most Wins' },
    { id: 'dotsboxes', title: 'Dots & Boxes', desc: 'Claim grid edges in turns; completing a box earns a point & extra turn.', solo: false, local: false, players_lbl: '2-6P', icon: '🟦', bg: 'linear-gradient(155deg,#312e81,#4338ca 55%,#0f172a)', score_mode: 'high', score_rule: 'Most Boxes' },
    { id: 'mastermind', title: 'Mastermind', desc: 'Host sets a 4-color code; challengers crack it within 10 guesses.', solo: false, local: false, players_lbl: '2P', icon: '🔮', bg: 'linear-gradient(155deg,#581c87,#7e22ce 55%,#0f172a)', score_mode: 'low', score_rule: 'Fewest Guesses' },
    { id: 'sudoku', title: 'Sudoku', desc: 'A fresh, uniquely solvable number puzzle every round.', solo: true, wifi: false, local: false, players_lbl: '1P', icon: '🔢', bg: 'linear-gradient(155deg,#164e63,#0e7490 55%,#0f172a)', score_mode: 'low', score_rule: 'Fastest Solve' }
  ];

  window.arcade_mp_games = window.arcade_mp_games || {};

  const state = {
    user: localStorage.getItem('arcade_user') || '',
    is_guest: localStorage.getItem('arcade_guest') === '1',
    games: [],
    scores: {},
    lb_filter: 'ALL',
    filter_tag: 'ALL',
    show_illegal_roms: false,
    roms_available: false,
    dpad_mode: localStorage.getItem('arcade_dpad_mode') === 'classic' ? 'classic' : 'sliding',
    active_game: null,
    emu_type: null,
    emu_inst: null,
    emu_paused: false,
    emu_raf: 0,
    emu_last_ts: 0,
    emu_accum: 0,
    autofire: false,
    autofire_tick: 0,
    gb_speed: 1,
    muted: false,
    stretch: false,
    show_touch: false,
    buttons: { up: false, down: false, left: false, right: false, a: false, b: false, ba: false, start: false, select: false },
    audio_ctx: null,
    audio_node: null,
    audio_ring_l: new Float32Array(16384),
    audio_ring_r: new Float32Array(16384),
    audio_read: 0,
    audio_write: 0,
    audio_primed: false,
    audio_last_l: 0,
    audio_last_r: 0,
    save_timer: 0,
    last_sram_hash: 0,
    ws: null,
    ws_reconn_timer: 0,
    mp_active_id: null,
    mp_active_mode: null,
    mp_msg_handler: null,
    mp_seed_handler: null,
    mp_ctx: null
  };

  const el = (id) => document.getElementById(id);
  const esc_html = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const loaded_scripts = new Set();

  function show_toast(msg) {
    const t = el('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(show_toast._t);
    show_toast._t = setTimeout(() => t.classList.add('hidden'), 2400);
  }

  function sanitize_user(raw) {
    return (raw || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16);
  }

  function load_script(src) {
    if (loaded_scripts.has(src)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => { loaded_scripts.add(src); resolve(); };
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  // ---------- Profile Picker ----------
  async function open_profile_modal(required) {
    el('profile_modal').classList.remove('hidden');
    el('btn_cancel_profile').classList.toggle('hidden', !!required);
    el('input_username').value = state.user;
    const chip_wrap = el('existing_users');
    const cap_info = el('profile_cap_info');
    chip_wrap.innerHTML = '';
    cap_info.textContent = '';
    try {
      const [u_res, s_res] = await Promise.all([
        fetch('/api/users'),
        fetch('/api/storage').catch(() => null)
      ]);
      if (s_res && s_res.ok) {
        const st = await s_res.json();
        const free_kb = Math.round((st.free || 0) / 1024);
        const saved_cnt = (st.saved_users || []).length;
        const max_u = st.max_users || 3;
        cap_info.innerHTML = `Saved profiles: <strong>${saved_cnt}/${max_u}</strong> &middot; Free flash: <strong>${free_kb} KB</strong>` +
          (saved_cnt >= max_u ? ' <span style="color:var(--warn)">(Cap reached — delete one or Play as Guest)</span>' : '');
      }
      if (u_res.ok) {
        const users = await u_res.json();
        if (!users.length) {
          chip_wrap.innerHTML = '<span style="font-size:12px;color:var(--muted)">No saved profiles on Box yet.</span>';
        }
        users.forEach((u) => {
          const wrap = document.createElement('div');
          wrap.style.cssText = 'display:inline-flex;align-items:center;gap:2px;background:#192238;border:1px solid #2b385c;border-radius:999px;padding:2px 4px 2px 10px';
          const pick = document.createElement('button');
          pick.textContent = u;
          pick.style.cssText = 'border:none;background:transparent;padding:3px 4px;font-size:12px;font-weight:600';
          pick.onclick = () => { el('input_username').value = u; };
          const del = document.createElement('button');
          del.textContent = '×';
          del.title = 'Delete saves & states for ' + u;
          del.style.cssText = 'border:none;background:#7f1d1d;color:#fecaca;border-radius:50%;width:20px;height:20px;padding:0;font-size:13px;line-height:1';
          del.onclick = async (e) => {
            e.stopPropagation();
            if (!confirm(`Delete all saved games and save states for "${u}"?`)) return;
            try {
              const dr = await fetch(`/api/user?user=${encodeURIComponent(u)}`, { method: 'DELETE' });
              if (dr.ok) {
                if (state.user === u) {
                  state.user = '';
                  state.is_guest = false;
                  localStorage.removeItem('arcade_user');
                  localStorage.removeItem('arcade_guest');
                  update_user_label();
                }
                show_toast(`Deleted saves & states for ${u}`);
                open_profile_modal(required);
              } else {
                show_toast('Failed to delete user');
              }
            } catch (_) {
              show_toast('Delete error');
            }
          };
          wrap.appendChild(pick);
          wrap.appendChild(del);
          chip_wrap.appendChild(wrap);
        });
      }
    } catch (_) {}
    setTimeout(() => el('input_username').focus(), 50);
  }

  function update_user_label() {
    if (!state.user) {
      el('active_user_lbl').textContent = 'Set Name';
    } else {
      el('active_user_lbl').textContent = state.is_guest ? `${state.user} (Guest)` : state.user;
    }
  }

  async function set_user(name, as_guest) {
    const clean = sanitize_user(name) || (as_guest ? 'Guest' : '');
    if (!clean) { show_toast('Enter a valid name (A-Z, 0-9, _ or -)'); return false; }
    if (!as_guest) {
      try {
        const sr = await fetch('/api/storage');
        if (sr.ok) {
          const st = await sr.json();
          const saved = st.saved_users || [];
          if (!saved.includes(clean)) {
            const reg = await fetch(`/api/slots?user=${encodeURIComponent(clean)}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: new TextEncoder().encode('{}')
            });
            if (!reg.ok) {
              const j = await reg.json().catch(() => ({}));
              show_toast(j.error || `Cannot create profile (${reg.status})`);
              return false;
            }
          }
        }
      } catch (_) {}
    }
    state.user = clean;
    state.is_guest = !!as_guest;
    localStorage.setItem('arcade_user', clean);
    if (state.is_guest) localStorage.setItem('arcade_guest', '1');
    else localStorage.removeItem('arcade_guest');
    update_user_label();
    el('profile_modal').classList.add('hidden');
    return true;
  }

  // ---------- Leaderboard & Unified Catalog ----------
  function load_local_scores() {
    try {
      const raw = localStorage.getItem('arcade_scores_cache');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') state.scores = parsed;
      }
    } catch (_) {}
  }

  async function refresh_scores() {
    try {
      const res = await fetch('/api/scores');
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === 'object') {
          state.scores = data;
          localStorage.setItem('arcade_scores_cache', JSON.stringify(data));
          render_games();
        }
      }
    } catch (_) {}
  }

  function apply_local_score(game_id, user, op, score, asc, label) {
    const list = Array.isArray(state.scores[game_id]) ? state.scores[game_id].slice() : [];
    const idx = list.findIndex((r) => r.user === user);
    let updated = false;
    if (op === 'inc') {
      const delta = score > 0 ? score : 1;
      if (idx >= 0) {
        list[idx].score += delta;
        const w = Math.round(list[idx].score);
        list[idx].label = `${w} ${w === 1 ? 'win' : 'wins'}`;
      } else {
        const w = Math.round(delta);
        list.push({ user, score: delta, label: `${w} ${w === 1 ? 'win' : 'wins'}` });
      }
      updated = true;
    } else {
      if (idx >= 0) {
        if (asc ? score < list[idx].score : score > list[idx].score) {
          list[idx] = { user, score, label };
          updated = true;
        }
      } else {
        list.push({ user, score, label });
        updated = true;
      }
    }
    if (updated) {
      list.sort((a, b) => (asc ? a.score - b.score : b.score - a.score));
      state.scores[game_id] = list.slice(0, 10);
      localStorage.setItem('arcade_scores_cache', JSON.stringify(state.scores));
    }
    return updated;
  }

  async function submit_game_score(game_id, opts) {
    const meta = mp_catalog.find((g) => g.id === game_id);
    if (!meta || !meta.score_mode) return;
    const user = sanitize_user(opts.user || state.user);
    if (!user || user === 'Player2' || user === 'Player_2') return;
    const op = opts.op || (meta.score_mode === 'wins' ? 'inc' : 'best');
    const asc = meta.score_mode === 'low';
    const num = Number(opts.score);
    if (!Number.isFinite(num) || (op === 'best' && num <= 0)) return;
    const label = String(opts.label || num).slice(0, 28);

    const local_up = apply_local_score(game_id, user, op, num, asc, label);
    render_games();

    try {
      const res = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ game: game_id, user, op, score: num, asc, label })
      });
      if (res.ok) {
        const j = await res.json();
        if (j.updated || local_up) {
          show_toast(`🏆 Leaderboard updated: ${meta.title} (${label})`);
        }
        refresh_scores();
        return;
      }
    } catch (_) {}
    if (local_up) {
      show_toast(`🏆 New personal best: ${label}`);
    }
  }

  function open_leaderboard_modal(focus_game) {
    state.lb_filter = focus_game || 'ALL';
    el('leaderboard_modal').classList.remove('hidden');
    render_leaderboard_modal();
    refresh_scores().then(() => {
      if (!el('leaderboard_modal').classList.contains('hidden')) {
        render_leaderboard_modal();
      }
    });
  }

  function render_leaderboard_modal() {
    const filter_el = el('lb_filter_row');
    const content_el = el('lb_content');
    const supported = mp_catalog.filter((g) => !!g.score_mode);

    filter_el.innerHTML = '';
    const mk_chip = (id, label) => {
      const b = document.createElement('button');
      b.textContent = label;
      if (state.lb_filter === id) b.classList.add('active');
      b.onclick = () => { state.lb_filter = id; render_leaderboard_modal(); };
      filter_el.appendChild(b);
    };
    mk_chip('ALL', 'All Games');
    supported.forEach((g) => mk_chip(g.id, g.title));

    // Compute overall champions across all games (#1 = 3 pts, #2 = 2 pts, #3 = 1 pt)
    const tally = {};
    supported.forEach((g) => {
      const rows = state.scores[g.id] || [];
      rows.slice(0, 3).forEach((r, idx) => {
        if (!r.user) return;
        if (!tally[r.user]) tally[r.user] = { pts: 0, crowns: 0 };
        tally[r.user].pts += (3 - idx);
        if (idx === 0) tally[r.user].crowns += 1;
      });
    });
    const champs = Object.entries(tally)
      .sort((a, b) => (b[1].crowns - a[1].crowns) || (b[1].pts - a[1].pts))
      .slice(0, 5);

    let html = '';
    if (champs.length > 0) {
      html += `<div class="lb_champ"><strong>Overall Leaders:</strong><span>` +
        champs.map(([u, st], i) => {
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
          return `${medal} <b>${u}</b> (${st.crowns}👑)`;
        }).join(' &nbsp;·&nbsp; ') +
        `</span></div>`;
    } else {
      html += `<div class="lb_champ" style="color:var(--muted)">No scores recorded yet — play any JS arcade or multiplayer game to claim #1!</div>`;
    }

    const shown = state.lb_filter === 'ALL'
      ? supported
      : supported.filter((g) => g.id === state.lb_filter);

    shown.forEach((g) => {
      const rows = state.scores[g.id] || [];
      html += `<div class="lb_game_card">` +
        `<div class="lb_game_hdr">` +
          `<div style="font-weight:800;font-size:14px">${g.icon || ''} ${g.title}</div>` +
          `<span style="font-size:11px;color:var(--muted)">${g.score_rule}</span>` +
        `</div>`;
      if (!rows.length) {
        html += `<div style="font-size:12px;color:var(--muted);padding:4px 2px">No records yet</div>`;
      } else {
        rows.forEach((r, idx) => {
          const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
          const is_me = state.user && r.user === state.user;
          const disp = r.label || String(r.score);
          html += `<div class="lb_row${is_me ? ' lb_me' : ''}">` +
            `<span>${medal} <strong>${r.user}</strong>${is_me ? ' <span style="color:#93c5fd;font-size:11px">(You)</span>' : ''}</span>` +
            `<span style="font-weight:700;color:#fde68a">${disp}</span>` +
          `</div>`;
        });
      }
      html += `</div>`;
    });

    content_el.innerHTML = html;
  }

  function matches_filter(item, tag) {
    if (tag === 'ALL') return true;
    if (tag === 'NES') return item.kind === 'emu' && item.system === 'NES';
    if (tag === 'GB') return item.kind === 'emu' && item.system === 'GB';
    if (tag === 'JS') return item.kind === 'js';
    if (tag === 'MP') return item.kind === 'js';
    if (tag === '1P') return item.kind === 'emu' || (item.kind === 'js' && !!item.solo);
    return true;
  }

  function render_games() {
    const grid = el('game_grid');
    if (!grid) return;
    grid.innerHTML = '';

    const js_items = mp_catalog.map((g) => ({ ...g, kind: 'js', system: 'JS' }));
    const emu_items = state.games.map((g) => ({ ...g, kind: 'emu' }));
    const combined = (state.show_illegal_roms ? [...emu_items, ...js_items] : [...js_items, ...emu_items]).filter((item) =>
      (state.show_illegal_roms || item.kind !== 'emu') &&
      matches_filter(item, state.filter_tag)
    );

    combined.forEach((g) => {
      const card = document.createElement('div');
      card.className = 'game_card';

      if (g.kind === 'emu') {
        card.innerHTML =
          `<div class="cover_wrap">` +
            `<img src="${g.cover}" alt="${g.title}" loading="lazy" onerror="this.onerror=null;this.src='/covers/placeholder.svg'">` +
            `<span class="sys_badge sys_${g.system}">${g.system}</span>` +
            (g.has_save ? `<span class="save_badge">SAVE</span>` : `<span class="tag_badge">1P</span>`) +
          `</div>` +
          `<div class="card_body"><div class="card_title">${g.title}</div></div>`;
        card.onclick = () => launch_1p_game(g);
      } else {
        const top_row = (state.scores[g.id] && state.scores[g.id][0]) || null;
        const best_html = top_row
          ? `<div class="best_ribbon" data-lb="${g.id}" title="View leaderboard">🏆 ${top_row.user}: ${top_row.label || top_row.score}</div>`
          : '';
        card.innerHTML =
          `<div class="cover_wrap" style="background:${g.bg || '#192238'}">` +
            `<div class="js_poster">` +
              `<div class="js_icon">${g.icon || '🕹️'}</div>` +
              `<div style="font-weight:800;font-size:14px">${g.title}</div>` +
              `<div class="js_desc">${g.desc}</div>` +
            `</div>` +
            `<span class="sys_badge sys_JS">JS</span>` +
            `<span class="tag_badge">${g.players_lbl || '2P'}</span>` +
            best_html +
          `</div>` +
          `<div class="card_body">` +
            `<div class="card_title">${g.title}</div>` +
            `<div class="card_actions">` +
              (g.solo ? `<button class="primary" data-mode="solo">1P</button>` : '') +
              (g.wifi !== false ? `<button class="${g.solo ? '' : 'primary'}" data-mode="ws">Wi-Fi</button>` : '') +
              (g.local ? `<button data-mode="local">2P</button>` : '') +
            `</div>` +
          `</div>`;

        card.querySelector('.cover_wrap').onclick = (e) => {
          const lb_el = e.target.closest('[data-lb]');
          if (lb_el) {
            e.stopPropagation();
            open_leaderboard_modal(g.id);
            return;
          }
          launch_mp_game(g, g.solo ? 'solo' : 'ws');
        };
        card.querySelectorAll('.card_actions button').forEach((btn) => {
          btn.onclick = (e) => {
            e.stopPropagation();
            launch_mp_game(g, btn.dataset.mode);
          };
        });
      }

      grid.appendChild(card);
    });
  }

  // ---------- Audio Ring Buffer ----------
  const audio_mask = 16383;

  function audio_available() {
    return (state.audio_write - state.audio_read) & audio_mask;
  }

  function reset_audio_ring() {
    state.audio_read = 0;
    state.audio_write = 0;
    state.audio_primed = false;
    state.audio_last_l = 0;
    state.audio_last_r = 0;
  }

  function init_audio() {
    if (state.audio_ctx) {
      if (state.audio_ctx.state === 'suspended') state.audio_ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    state.audio_ctx = new AC();
    const proc = state.audio_ctx.createScriptProcessor(1024, 0, 2);
    proc.onaudioprocess = (e) => {
      const out_l = e.outputBuffer.getChannelData(0);
      const out_r = e.outputBuffer.getChannelData(1);
      const len = out_l.length;
      if (state.muted || !state.emu_inst || (state.emu_type === 'GB' && state.gb_speed > 1)) {
        out_l.fill(0); out_r.fill(0);
        state.audio_read = state.audio_write;
        state.audio_primed = false;
        return;
      }
      const avail = audio_available();
      if (!state.audio_primed) {
        if (avail < 2048) {
          out_l.fill(0); out_r.fill(0);
          return;
        }
        state.audio_primed = true;
      }
      // If buffer drifts too far ahead (>6144 samples), skip excess to keep latency tight
      if (avail > 6144) {
        state.audio_read = (state.audio_write - 3072) & audio_mask;
      }
      for (let i = 0; i < len; i++) {
        if (state.audio_read !== state.audio_write) {
          state.audio_last_l = state.audio_ring_l[state.audio_read];
          state.audio_last_r = state.audio_ring_r[state.audio_read];
          state.audio_read = (state.audio_read + 1) & audio_mask;
        } else {
          // Smooth decay on rare underrun to prevent harsh click/tick
          state.audio_last_l *= 0.96;
          state.audio_last_r *= 0.96;
        }
        out_l[i] = state.audio_last_l;
        out_r[i] = state.audio_last_r;
      }
    };
    proc.connect(state.audio_ctx.destination);
    state.audio_node = proc;
  }

  function push_audio_sample(l, r) {
    const next = (state.audio_write + 1) & audio_mask;
    if (next !== state.audio_read) {
      state.audio_ring_l[state.audio_write] = l;
      state.audio_ring_r[state.audio_write] = r;
      state.audio_write = next;
    }
  }

  // ---------- Save API ----------
  function hash_bytes(u8) {
    let h = 2166136261;
    for (let i = 0; i < u8.length; i++) {
      h ^= u8[i];
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  async function fetch_save_bytes(game_id) {
    if (state.is_guest || !state.user) return null;
    try {
      const res = await fetch(`/api/save?user=${encodeURIComponent(state.user)}&game=${encodeURIComponent(game_id)}`);
      if (!res.ok) return null;
      return new Uint8Array(await res.arrayBuffer());
    } catch (_) {
      return null;
    }
  }

  async function upload_save_bytes(game_id, u8, silent) {
    if (state.is_guest) {
      if (!silent) show_toast('Guest mode: use States -> Download .sav');
      return;
    }
    if (!u8 || !u8.length) return;
    try {
      const res = await fetch(`/api/save?user=${encodeURIComponent(state.user)}&game=${encodeURIComponent(game_id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: u8
      });
      if (res.ok) {
        state.last_sram_hash = hash_bytes(u8);
        if (!silent) show_toast('Saved to Box (' + u8.length + ' B)');
      } else {
        const j = await res.json().catch(() => ({}));
        if (!silent) show_toast('Save failed: ' + (j.error || res.status));
      }
    } catch (_) {
      if (!silent) show_toast('Save error (offline?)');
    }
  }

  async function gzip_bytes(u8) {
    if (typeof CompressionStream === 'undefined') return u8;
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    writer.write(u8);
    writer.close();
    return new Uint8Array(await new Response(cs.readable).arrayBuffer());
  }

  async function gunzip_bytes(u8) {
    if (u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('gzip');
      const writer = ds.writable.getWriter();
      writer.write(u8);
      writer.close();
      return new Uint8Array(await new Response(ds.readable).arrayBuffer());
    }
    return u8;
  }

  function download_bytes(filename, u8) {
    const blob = new Blob([u8], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function capture_emu_thumb() {
    try {
      const src = el('emu_canvas');
      const c = document.createElement('canvas');
      c.width = 80;
      c.height = 72;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(src, 0, 0, 80, 72);
      return c.toDataURL('image/jpeg', 0.65);
    } catch (_) {
      return '';
    }
  }

  // ---------- 1P Emulator Host ----------
  function show_emu_msg(html) {
    const m = el('emu_msg');
    m.innerHTML = html;
    m.classList.remove('hidden');
  }

  function hide_emu_msg() {
    el('emu_msg').classList.add('hidden');
  }

  function detect_default_touch() {
    const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    const has_touch = (navigator.maxTouchPoints || 0) > 0 || ('ontouchstart' in window);
    return has_touch && !fine;
  }

  function apply_touch_visibility() {
    el('touch_controls').classList.toggle('hidden', !state.show_touch);
    el('btn_toggle_touch').classList.toggle('active', state.show_touch);
  }

  function apply_dpad_mode() {
    const classic = state.dpad_mode === 'classic';
    el('touch_dpad').classList.toggle('classic', classic);
    const btn = el('btn_dpad_mode');
    btn.textContent = `D-pad: ${classic ? 'Classic' : 'Sliding'}`;
    btn.classList.toggle('active', !classic);
    btn.setAttribute('aria-pressed', String(!classic));
  }

  function update_gb_speed_control() {
    const btn = el('btn_gb_speed');
    btn.textContent = `GB Speed: ${state.gb_speed}x`;
    btn.classList.toggle('active', state.gb_speed > 1);
    btn.title = state.gb_speed > 1 ? 'Fast-forward is active; audio is muted' : 'Cycle Game Boy speed';
  }

  function sync_emu_buttons() {
    if (!state.emu_inst) return;
    const b = state.buttons;
    const fire_pulse = !state.autofire || ((state.autofire_tick >> 2) & 1) === 0;
    const btn_a = (b.a || b.ba) && fire_pulse;
    const btn_b = (b.b || b.ba) && (!state.autofire || fire_pulse);

    if (state.emu_type === 'NES') {
      const C = window.jsnes.Controller;
      const nes = state.emu_inst;
      const set_btn = (code, down) => down ? nes.buttonDown(1, code) : nes.buttonUp(1, code);
      set_btn(C.BUTTON_UP, b.up);
      set_btn(C.BUTTON_DOWN, b.down);
      set_btn(C.BUTTON_LEFT, b.left);
      set_btn(C.BUTTON_RIGHT, b.right);
      set_btn(C.BUTTON_A, btn_a);
      set_btn(C.BUTTON_B, btn_b);
      set_btn(C.BUTTON_START, b.start);
      set_btn(C.BUTTON_SELECT, b.select);
    } else if (state.emu_type === 'GB') {
      state.emu_inst.set_buttons({
        up: b.up, down: b.down, left: b.left, right: b.right,
        a: btn_a, b: btn_b, start: b.start, select: b.select
      });
    }
  }

  async function launch_1p_game(game) {
    if (!state.user) { open_profile_modal(true); return; }
    init_audio();
    state.active_game = game;
    state.emu_type = game.system;
    state.gb_speed = 1;
    el('btn_gb_speed').classList.toggle('hidden', game.system !== 'GB');
    update_gb_speed_control();
    state.show_touch = detect_default_touch();
    apply_touch_visibility();

    el('emu_title').textContent = game.title;
    el('btn_save_box').classList.toggle('hidden', !game.has_save || state.is_guest);
    state.emu_paused = false;
    el('emu_stage').classList.remove('hidden');
    show_emu_msg('Loading ' + game.title + '...');

    try {
      const rom_res = await fetch(game.rom);
      if (!rom_res.ok) {
        show_emu_msg(
          `<strong>ROM not found on device</strong>` +
          `<div style="color:var(--muted);max-width:340px">Place <code>${game.rom.replace('/roms/', '')}.gz</code> into <code>data/roms/</code> and upload LittleFS.</div>`
        );
        return;
      }
      const rom_buf = new Uint8Array(await rom_res.arrayBuffer());
      const save_data = game.has_save ? await fetch_save_bytes(game.id) : null;

      if (game.system === 'NES') {
        await start_nes_emu(rom_buf);
      } else {
        await start_gb_emu(rom_buf, save_data);
      }

      hide_emu_msg();
      state.emu_last_ts = performance.now();
      state.emu_accum = 0;
      state.emu_raf = requestAnimationFrame(emu_loop);

      if (game.has_save) {
        state.save_timer = setInterval(() => {
          if (state.emu_inst && state.emu_inst.get_sram) {
            const sram = state.emu_inst.get_sram();
            if (sram && hash_bytes(sram) !== state.last_sram_hash) {
              upload_save_bytes(game.id, sram, true);
            }
          }
        }, 20000);
      }
    } catch (err) {
      show_emu_msg(`<strong>Failed to start game</strong><div style="color:var(--muted)">${err.message}</div>`);
    }
  }

  async function start_nes_emu(rom_u8) {
    await load_script('/emu/jsnes.min.js');
    reset_audio_ring();
    const sample_rate = state.audio_ctx ? state.audio_ctx.sampleRate : 44100;
    const canvas = el('emu_canvas');
    canvas.width = 256;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    const img_data = ctx.createImageData(256, 240);
    const buf32 = new Uint32Array(img_data.data.buffer);

    const nes = new window.jsnes.NES({
      sampleRate: sample_rate,
      onFrame: (fb) => {
        for (let i = 0; i < 256 * 240; i++) {
          buf32[i] = 0xFF000000 | fb[i];
        }
        ctx.putImageData(img_data, 0, 0);
      },
      onAudioSample: (l, r) => push_audio_sample(l, r)
    });

    let rom_str = '';
    for (let i = 0; i < rom_u8.length; i++) rom_str += String.fromCharCode(rom_u8[i]);
    nes.loadROM(rom_str);
    nes.get_state = () => {
      const j = nes.toJSON();
      delete j.romData;
      if (j.ppu) {
        delete j.ppu.vramMirrorTable;
        delete j.ppu.buffer;
        delete j.ppu.bgbuffer;
        delete j.ppu.pixrendered;
        delete j.ppu.scantile;
      }
      return new TextEncoder().encode(JSON.stringify(j));
    };
    nes.set_state = (u8) => {
      const json = JSON.parse(new TextDecoder().decode(u8));
      if (!json.romData) json.romData = nes.romData;
      if (json.ppu && nes.ppu) {
        if (!json.ppu.buffer) json.ppu.buffer = nes.ppu.buffer;
        if (!json.ppu.bgbuffer) json.ppu.bgbuffer = nes.ppu.bgbuffer;
        if (!json.ppu.pixrendered) json.ppu.pixrendered = nes.ppu.pixrendered;
        if (!json.ppu.scantile) json.ppu.scantile = nes.ppu.scantile;
        if (!json.ppu.vramMirrorTable) json.ppu.vramMirrorTable = nes.ppu.vramMirrorTable;
      }
      nes.fromJSON(json);
      if (nes.ppu) nes.ppu.setMirroring(nes.ppu.currentMirroring);
    };
    state.emu_inst = nes;
  }

  async function start_gb_emu(rom_u8, save_u8) {
    await load_script('/emu/binjgb.js');
    reset_audio_ring();
    const sample_rate = state.audio_ctx ? state.audio_ctx.sampleRate : 44100;
    const audio_frames = 1024;
    const mod = await window.Binjgb({ locateFile: (p) => '/emu/' + p });
    const canvas = el('emu_canvas');
    canvas.width = 160;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    const img_data = ctx.createImageData(160, 144);

    const rom_ptr = mod._malloc(rom_u8.length);
    mod.HEAPU8.set(rom_u8, rom_ptr);
    const emu = mod._emulator_new_simple(rom_ptr, rom_u8.length, sample_rate, audio_frames, 0);
    if (!emu) throw new Error('Invalid Game Boy ROM');
    const joypad_ptr = mod._joypad_new();
    mod._emulator_set_default_joypad_callback(emu, joypad_ptr);

    if (save_u8 && save_u8.length > 0 && mod._emulator_read_ext_ram) {
      const fbuf = mod._ext_ram_file_data_new(emu);
      const data_ptr = mod._get_file_data_ptr(fbuf);
      const data_size = mod._get_file_data_size(fbuf);
      const copy_len = Math.min(save_u8.length, data_size);
      mod.HEAPU8.set(save_u8.subarray(0, copy_len), data_ptr);
      mod._emulator_read_ext_ram(emu, fbuf);
      mod._file_data_delete(fbuf);
      state.last_sram_hash = hash_bytes(save_u8);
    }

    const fb_ptr = mod._get_frame_buffer_ptr(emu);
    const fb_size = mod._get_frame_buffer_size(emu);
    const ab_ptr = mod._get_audio_buffer_ptr(emu);
    const cycles_per_frame = 70224;

    state.emu_inst = {
      step_frame: () => {
        const target = mod._emulator_get_ticks_f64(emu) + cycles_per_frame;
        while (true) {
          const ev = mod._emulator_run_until_f64(emu, target);
          if (ev & 2) {
            for (let i = 0; i < audio_frames; i++) {
              const l = mod.HEAPU8[ab_ptr + i * 2] / 255;
              const r = mod.HEAPU8[ab_ptr + i * 2 + 1] / 255;
              if (state.gb_speed === 1) push_audio_sample(l, r);
            }
          }
          if (ev & 1) {
            img_data.data.set(mod.HEAPU8.subarray(fb_ptr, fb_ptr + fb_size));
            ctx.putImageData(img_data, 0, 0);
          }
          if (ev & 4) break;
        }
      },
      set_buttons: (b) => {
        mod._set_joyp_up(emu, b.up ? 1 : 0);
        mod._set_joyp_down(emu, b.down ? 1 : 0);
        mod._set_joyp_left(emu, b.left ? 1 : 0);
        mod._set_joyp_right(emu, b.right ? 1 : 0);
        mod._set_joyp_A(emu, b.a ? 1 : 0);
        mod._set_joyp_B(emu, b.b ? 1 : 0);
        mod._set_joyp_start(emu, b.start ? 1 : 0);
        mod._set_joyp_select(emu, b.select ? 1 : 0);
      },
      get_sram: () => {
        if (!mod._ext_ram_file_data_new) return null;
        const fbuf = mod._ext_ram_file_data_new(emu);
        mod._emulator_write_ext_ram(emu, fbuf);
        const ptr = mod._get_file_data_ptr(fbuf);
        const size = mod._get_file_data_size(fbuf);
        const out = new Uint8Array(size);
        out.set(mod.HEAPU8.subarray(ptr, ptr + size));
        mod._file_data_delete(fbuf);
        return out;
      },
      set_sram: (u8) => {
        if (!u8 || !u8.length || !mod._emulator_read_ext_ram) return;
        const fbuf = mod._ext_ram_file_data_new(emu);
        const ptr = mod._get_file_data_ptr(fbuf);
        const size = mod._get_file_data_size(fbuf);
        mod.HEAPU8.set(u8.subarray(0, Math.min(u8.length, size)), ptr);
        mod._emulator_read_ext_ram(emu, fbuf);
        mod._file_data_delete(fbuf);
        state.last_sram_hash = hash_bytes(u8);
      },
      get_state: () => {
        if (!mod._state_file_data_new) return null;
        const fbuf = mod._state_file_data_new();
        mod._emulator_write_state(emu, fbuf);
        const ptr = mod._get_file_data_ptr(fbuf);
        const size = mod._get_file_data_size(fbuf);
        const out = new Uint8Array(size);
        out.set(mod.HEAPU8.subarray(ptr, ptr + size));
        mod._file_data_delete(fbuf);
        return out;
      },
      set_state: (u8) => {
        if (!u8 || !u8.length || !mod._state_file_data_new) return;
        const fbuf = mod._state_file_data_new();
        const ptr = mod._get_file_data_ptr(fbuf);
        const size = mod._get_file_data_size(fbuf);
        if (u8.length > size) {
          mod._file_data_delete(fbuf);
          throw new Error('Invalid state size');
        }
        mod.HEAPU8.set(u8, ptr);
        mod._emulator_read_state(emu, fbuf);
        mod._file_data_delete(fbuf);
      },
      destroy: () => {
        mod._emulator_delete(emu);
        mod._joypad_delete(joypad_ptr);
        mod._free(rom_ptr);
      }
    };
  }

  function emu_loop(ts) {
    if (!state.emu_inst) return;
    if (state.emu_paused) {
      state.emu_last_ts = ts;
      state.emu_raf = requestAnimationFrame(emu_loop);
      return;
    }
    const speed = state.emu_type === 'GB' ? state.gb_speed : 1;
    const step_ms = (state.emu_type === 'GB' ? (1000 / 59.7275) : (1000 / 60)) / speed;
    let dt = ts - state.emu_last_ts;
    state.emu_last_ts = ts;
    if (dt > 100) dt = 100;
    state.emu_accum += dt;

    while (state.emu_accum >= step_ms) {
      state.autofire_tick++;
      sync_emu_buttons();
      if (state.emu_type === 'NES') {
        state.emu_inst.frame();
      } else {
        state.emu_inst.step_frame();
      }
      state.emu_accum -= step_ms;
    }
    state.emu_raf = requestAnimationFrame(emu_loop);
  }

  async function stop_1p_game() {
    cancelAnimationFrame(state.emu_raf);
    clearInterval(state.save_timer);
    if (state.active_game && state.active_game.has_save && state.emu_inst && state.emu_inst.get_sram) {
      const sram = state.emu_inst.get_sram();
      if (sram && hash_bytes(sram) !== state.last_sram_hash) {
        await upload_save_bytes(state.active_game.id, sram, true);
      }
    }
    if (state.emu_inst && state.emu_inst.destroy) state.emu_inst.destroy();
    state.emu_inst = null;
    state.active_game = null;
    Object.keys(state.buttons).forEach((k) => { state.buttons[k] = false; });
    el('emu_stage').classList.add('hidden');
  }

  async function fetch_user_slots() {
    if (state.is_guest || !state.user) return {};
    try {
      const r = await fetch(`/api/slots?user=${encodeURIComponent(state.user)}`);
      if (!r.ok) return {};
      const data = await r.json();
      return (data && typeof data === 'object') ? data : {};
    } catch (_) {
      return {};
    }
  }

  async function save_user_slots(slots_obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(slots_obj));
    const r = await fetch(`/api/slots?user=${encodeURIComponent(state.user)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bytes
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw new Error(j.error || `HTTP ${r.status}`);
    }
  }

  function close_states_modal() {
    el('states_modal').classList.add('hidden');
    state.emu_paused = false;
    state.emu_last_ts = performance.now();
  }

  async function open_states_modal() {
    if (!state.emu_inst || !state.active_game) return;
    state.emu_paused = true;
    el('states_modal').classList.remove('hidden');
    const has_sav = !!(state.active_game.has_save && state.emu_inst.get_sram);
    el('btn_dl_cur_sav').classList.toggle('hidden', !has_sav);
    el('btn_ul_cur_sav').classList.toggle('hidden', !has_sav || !state.emu_inst.set_sram);
    await render_states_modal();
  }

  async function render_states_modal() {
    const info_el = el('states_storage_info');
    const grid_el = el('states_slots_grid');
    grid_el.innerHTML = '<div style="color:var(--muted);font-size:13px">Loading slots...</div>';

    let storage = null;
    try {
      const sr = await fetch('/api/storage');
      if (sr.ok) storage = await sr.json();
    } catch (_) {}

    if (state.is_guest) {
      info_el.innerHTML = '<span style="color:var(--warn)">Guest mode: Box slots disabled. Use Download / Load from Device above.</span>';
    } else if (storage) {
      const free_kb = Math.round((storage.free || 0) / 1024);
      const min_kb = Math.round((storage.min_free || 65536) / 1024);
      const low = free_kb <= min_kb + 40;
      info_el.innerHTML = `Profile: <strong>${esc_html(state.user)}</strong> &middot; Free flash: <strong style="color:${low ? 'var(--warn)' : 'var(--ok)'}">${free_kb} KB</strong>` +
        (low ? ' (Low space — overwrite or delete old slots)' : '');
    } else {
      info_el.textContent = `Profile: ${state.user}`;
    }

    const slots = await fetch_user_slots();
    grid_el.innerHTML = '';

    for (let s = 1; s <= 4; s++) {
      const meta = slots[String(s)];
      const card = document.createElement('div');
      card.style.cssText = 'background:var(--card);border:1px solid var(--border);border-radius:10px;padding:10px;display:flex;gap:10px;align-items:center';

      const thumb = meta && meta.thumb
        ? `<img src="${meta.thumb}" alt="Slot ${s}" style="width:64px;height:58px;object-fit:cover;border-radius:6px;border:1px solid var(--border);image-rendering:pixelated;flex-shrink:0">`
        : `<div style="width:64px;height:58px;border-radius:6px;border:1px dashed var(--border);display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:11px;flex-shrink:0">Empty</div>`;

      const date_str = meta && meta.ts ? new Date(meta.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      const same_game = meta && state.active_game && meta.game_id === state.active_game.id;
      const body_html =
        `<div style="flex:1;min-width:0">` +
          `<div style="font-weight:700;font-size:13px">Slot ${s}</div>` +
          `<div style="font-size:12px;color:${meta ? 'var(--text)' : 'var(--muted)'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${meta ? esc_html(meta.title || meta.game_id) : 'No state saved'}</div>` +
          `<div style="font-size:11px;color:var(--muted)">${meta ? `${esc_html(date_str)}${meta.bytes ? ` · ${Math.round(meta.bytes / 1024)} KB` : ''}` : ''}</div>` +
          `<div style="display:flex;gap:5px;margin-top:6px;flex-wrap:wrap">` +
            `<button data-act="save" data-slot="${s}" style="padding:4px 8px;font-size:11px" ${state.is_guest ? 'disabled' : ''}>Save</button>` +
            `<button data-act="load" data-slot="${s}" class="${same_game ? 'ok' : ''}" style="padding:4px 8px;font-size:11px" ${(!meta || state.is_guest) ? 'disabled' : ''}>${meta && !same_game ? 'Switch & Load' : 'Load'}</button>` +
            (meta && !state.is_guest ? `<button data-act="del" data-slot="${s}" style="padding:4px 8px;font-size:11px;color:#fca5a5">Del</button>` : '') +
          `</div>` +
        `</div>`;

      card.innerHTML = thumb + body_html;
      grid_el.appendChild(card);
    }

    grid_el.querySelectorAll('button[data-act]').forEach((btn) => {
      const slot = Number(btn.dataset.slot);
      const act = btn.dataset.act;
      btn.onclick = async () => {
        if (act === 'save') await save_state_to_slot(slot, slots);
        else if (act === 'load') await load_state_from_slot(slot, slots[String(slot)]);
        else if (act === 'del') await delete_state_slot(slot, slots);
      };
    });
  }

  async function save_state_to_slot(slot, slots) {
    if (state.is_guest || !state.emu_inst || !state.emu_inst.get_state || !state.active_game) return;
    try {
      const raw = state.emu_inst.get_state();
      const gz = await gzip_bytes(raw);
      const res = await fetch(`/api/state?user=${encodeURIComponent(state.user)}&slot=${slot}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: gz
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        show_toast(j.error || `Save failed (${res.status})`);
        return;
      }
      slots[String(slot)] = {
        game_id: state.active_game.id,
        title: state.active_game.title,
        ts: Date.now(),
        bytes: gz.length,
        thumb: capture_emu_thumb()
      };
      await save_user_slots(slots);
      show_toast(`Saved Slot ${slot} (${Math.round(gz.length / 1024)} KB)`);
      await render_states_modal();
    } catch (err) {
      show_toast('State save failed: ' + err.message);
    }
  }

  async function load_state_from_slot(slot, meta) {
    if (!meta || state.is_guest) return;
    try {
      const res = await fetch(`/api/state?user=${encodeURIComponent(state.user)}&slot=${slot}`);
      if (!res.ok) {
        show_toast('Could not load state from Box');
        return;
      }
      const gz = new Uint8Array(await res.arrayBuffer());
      const raw = await gunzip_bytes(gz);
      if (!state.active_game || meta.game_id !== state.active_game.id) {
        const target = state.games.find((g) => g.id === meta.game_id);
        if (!target) { show_toast('Game ROM not found on Box'); return; }
        close_states_modal();
        await stop_1p_game();
        await launch_1p_game(target);
      } else {
        close_states_modal();
      }
      if (state.emu_inst && state.emu_inst.set_state) {
        state.emu_inst.set_state(raw);
        show_toast(`Loaded Slot ${slot}`);
      }
    } catch (err) {
      show_toast('State load failed: ' + err.message);
    }
  }

  async function delete_state_slot(slot, slots) {
    if (state.is_guest) return;
    try {
      await fetch(`/api/state?user=${encodeURIComponent(state.user)}&slot=${slot}`, { method: 'DELETE' });
      delete slots[String(slot)];
      await save_user_slots(slots);
      show_toast(`Cleared Slot ${slot}`);
      await render_states_modal();
    } catch (_) {
      show_toast('Delete failed');
    }
  }

  // ---------- Touch & Keyboard Input (1P) ----------
  function setup_touch_pad() {
    const dpad = el('touch_dpad');
    const dpad_thumb = el('dpad_thumb');
    let dpad_pid = null;
    let dpad_origin = null;
    const DPAD_DEADZONE = 14;

    function update_dpad(cx, cy) {
      const r = dpad.getBoundingClientRect();
      let dx, dy;
      if (state.dpad_mode === 'classic') {
        dx = cx - (r.left + r.width / 2);
        dy = cy - (r.top + r.height / 2);
        state.buttons.left = state.buttons.right = state.buttons.up = state.buttons.down = false;
        if (Math.hypot(dx, dy) > DPAD_DEADZONE) {
          if (Math.abs(dx) > Math.abs(dy)) state.buttons[dx < 0 ? 'left' : 'right'] = true;
          else state.buttons[dy < 0 ? 'up' : 'down'] = true;
        }
      } else {
        if (!dpad_origin) return;
        dx = cx - dpad_origin.x;
        dy = cy - dpad_origin.y;
        state.buttons.left = dx < -DPAD_DEADZONE;
        state.buttons.right = dx > DPAD_DEADZONE;
        state.buttons.up = dy < -DPAD_DEADZONE;
        state.buttons.down = dy > DPAD_DEADZONE;

        const max_offset = r.width * 0.31;
        const distance = Math.hypot(dx, dy);
        const scale = distance > max_offset ? max_offset / distance : 1;
        dpad_thumb.style.transform =
          `translate(calc(-50% + ${dx * scale}px), calc(-50% + ${dy * scale}px))`;
      }

      const directions = [];
      if (state.buttons.up) directions.push('up');
      if (state.buttons.down) directions.push('down');
      if (state.buttons.left) directions.push('left');
      if (state.buttons.right) directions.push('right');
      dpad.dataset.dir = directions.join(' ');
      dpad.dataset.active =
        state.buttons.up || state.buttons.down || state.buttons.left || state.buttons.right
          ? 'true'
          : 'false';
    }

    function clear_dpad() {
      dpad_pid = null;
      dpad_origin = null;
      state.buttons.left = state.buttons.right = state.buttons.up = state.buttons.down = false;
      dpad_thumb.style.transform = 'translate(-50%, -50%)';
      dpad.dataset.dir = '';
      dpad.dataset.active = 'false';
    }

    dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dpad.setPointerCapture(e.pointerId);
      dpad_pid = e.pointerId;
      dpad_origin = { x: e.clientX, y: e.clientY };
      update_dpad(e.clientX, e.clientY);
    });
    dpad.addEventListener('pointermove', (e) => {
      if (e.pointerId === dpad_pid) update_dpad(e.clientX, e.clientY);
    });
    dpad.addEventListener('pointerup', (e) => { if (e.pointerId === dpad_pid) clear_dpad(); });
    dpad.addEventListener('pointercancel', (e) => { if (e.pointerId === dpad_pid) clear_dpad(); });
    dpad.addEventListener('lostpointercapture', (e) => { if (e.pointerId === dpad_pid) clear_dpad(); });
    apply_dpad_mode();

    // Continuous A/B touch surface: slide/rock thumb from B into center to hold B+A simultaneously
    const ab_pad = el('touch_ab_pad');
    const tbtn_b = el('tbtn_b');
    const tbtn_a = el('tbtn_a');
    const tbtn_ba = el('tbtn_ba');
    const ab_ptrs = new Map();

    function eval_ab_point(cx, cy) {
      const r = ab_pad.getBoundingClientRect();
      const nx = (cx - r.left) / r.width;   // 0..1 left-to-right
      const ny = (cy - r.top) / r.height;   // 0..1 top-to-bottom
      if (ny > 0.64) return { b: true, a: true, ba: true };
      if (nx < 0.38) return { b: true, a: false, ba: false };
      if (nx > 0.62) return { b: false, a: true, ba: false };
      return { b: true, a: true, ba: true }; // middle overlap zone hits B+A with one thumb
    }

    function apply_ab_ptrs() {
      let b = false, a = false, ba = false;
      ab_ptrs.forEach((v) => {
        if (v.b) b = true;
        if (v.a) a = true;
        if (v.ba) ba = true;
      });
      state.buttons.b = b;
      state.buttons.a = a;
      state.buttons.ba = ba;
      tbtn_b.classList.toggle('pressed', b || ba);
      tbtn_a.classList.toggle('pressed', a || ba);
      tbtn_ba.classList.toggle('pressed', ba);
    }

    ab_pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      ab_pad.setPointerCapture(e.pointerId);
      ab_ptrs.set(e.pointerId, eval_ab_point(e.clientX, e.clientY));
      apply_ab_ptrs();
    });
    ab_pad.addEventListener('pointermove', (e) => {
      if (!ab_ptrs.has(e.pointerId)) return;
      ab_ptrs.set(e.pointerId, eval_ab_point(e.clientX, e.clientY));
      apply_ab_ptrs();
    });
    const end_ab_ptr = (e) => {
      if (!ab_ptrs.has(e.pointerId)) return;
      ab_ptrs.delete(e.pointerId);
      apply_ab_ptrs();
    };
    ab_pad.addEventListener('pointerup', end_ab_ptr);
    ab_pad.addEventListener('pointercancel', end_ab_ptr);

    document.querySelectorAll('#touch_controls [data-btn]').forEach((btn) => {
      const name = btn.dataset.btn;
      const set_v = (v) => { state.buttons[name] = v; btn.classList.toggle('pressed', v); };
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); btn.setPointerCapture(e.pointerId); set_v(true); });
      btn.addEventListener('pointerup', () => set_v(false));
      btn.addEventListener('pointercancel', () => set_v(false));
    });
  }

  const key_map = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    KeyZ: 'b', KeyJ: 'b',
    KeyX: 'a', KeyK: 'a',
    Space: 'ba', ShiftLeft: 'ba', ShiftRight: 'ba',
    Enter: 'start', Backspace: 'select', Tab: 'select'
  };

  window.addEventListener('keydown', (e) => {
    if (!state.emu_inst) return;
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    const mapped = key_map[e.code];
    if (mapped) { e.preventDefault(); state.buttons[mapped] = true; }
  });
  window.addEventListener('keyup', (e) => {
    if (!state.emu_inst) return;
    const mapped = key_map[e.code];
    if (mapped) { e.preventDefault(); state.buttons[mapped] = false; }
  });

  // ---------- 2P WebSocket & Lounge Host ----------
  function ensure_ws() {
    return new Promise((resolve, reject) => {
      if (state.ws && state.ws.readyState === WebSocket.OPEN) { resolve(state.ws); return; }
      const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
      const ws = new WebSocket(proto + location.host + '/ws');
      state.ws = ws;
      ws.onopen = () => resolve(ws);
      ws.onerror = () => reject(new Error('WebSocket connection failed'));
      ws.onclose = () => {
        if (state.mp_active_id && state.mp_active_mode === 'ws') {
          el('mp_status').textContent = 'Connection lost — reconnecting...';
          clearTimeout(state.ws_reconn_timer);
          state.ws_reconn_timer = setTimeout(() => {
            if (!state.mp_active_id || state.mp_active_mode !== 'ws') return;
            ensure_ws()
              .then((new_ws) => {
                if (state.mp_active_id && state.mp_active_mode === 'ws') {
                  new_ws.send(JSON.stringify({ action: 'join_room', game: state.mp_active_id, user: state.user }));
                }
              })
              .catch(() => {});
          }, 2000);
        }
      };
      ws.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch (_) { return; }
        handle_ws_packet(msg);
      };
    });
  }

  function handle_ws_packet(msg) {
    if (!state.mp_active_id) return;
    if (msg.action === 'room_waiting') {
      state.mp_room_info = msg;
      render_mp_lobby(msg);
    } else if (msg.action === 'room_lobby') {
      state.mp_room_info = msg;
      render_mp_lobby(msg);
    } else if (msg.action === 'room_full') {
      el('mp_status').textContent = 'Room is full';
      el('mp_stage_body').innerHTML = `<div style="text-align:center;padding:24px"><h3>Room Full</h3><p style="color:var(--muted)">This game room has reached its player limit.</p></div>`;
    } else if (msg.action === 'room_ready') {
      state.mp_room_info = msg;
      let users = (msg.players || []).slice().sort((a, b) => a.player_id - b.player_id);
      if (!users.length && (msg.p1_user || msg.p2_user)) {
        users = [
          { player_id: 1, user: msg.p1_user || 'Player 1', name: msg.p1_user || 'Player 1', host: true },
          { player_id: 2, user: msg.p2_user || 'Player 2', name: msg.p2_user || 'Player 2', host: false }
        ];
      }
      const p_users = users.map((p) => p.user || p.name);
      el('mp_status').textContent = users.map((p) => `${p.user || p.name}${p.player_id === msg.player_id ? ' (you)' : ''}`).join(' · ');
      let parsed_state = null;
      if (msg.saved_state) {
        try { parsed_state = JSON.parse(msg.saved_state); } catch (_) {}
      }
      mount_mp_module(state.mp_active_id, {
        mode: 'ws',
        player_id: msg.player_id,
        p1_user: msg.p1_user || p_users[0] || 'Player 1',
        p2_user: msg.p2_user || p_users[1] || 'Player 2',
        p_users,
        players: users,
        max_players: msg.max_players || 2,
        host: msg.host !== undefined ? !!msg.host : msg.player_id === 1,
        seed: msg.seed,
        saved_state: parsed_state
      });
    } else if (msg.action === 'opponent_rejoined') {
      if (msg.p1_user && msg.p2_user) {
        el('mp_status').textContent = `P1: ${msg.p1_user} vs P2: ${msg.p2_user}`;
      }
      show_toast('Opponent rejoined!');
    } else if (msg.action === 'game_msg') {
      if (state.mp_msg_handler) state.mp_msg_handler(msg.payload, msg.from);
    } else if (msg.action === 'seed_update') {
      if (state.mp_seed_handler) state.mp_seed_handler(msg.seed);
    } else if (msg.action === 'opponent_left') {
      el('mp_status').textContent = `${msg.user || 'A player'} disconnected`;
      show_toast(`${msg.user || 'A player'} disconnected`);
    }
  }

  function render_mp_lobby(info) {
    const host = info.host === true || info.player_id === 1;
    const players = (info.players && info.players.length)
      ? info.players
      : (info.player_id ? [{
          player_id: info.player_id,
          user: state.user || `Player ${info.player_id}`,
          name: state.user || `Player ${info.player_id}`,
          host
        }] : []);
    const max_players = info.max_players || 2;
    const active_meta = mp_catalog.find((g) => g.id === state.mp_active_id);
    const can_solo = !!(active_meta && active_meta.solo);
    el('mp_status').textContent = `${players.length} / ${max_players} players${host ? ' · Host' : ''}`;
    el('mp_stage_body').innerHTML =
      `<div style="width:min(100%,440px);padding:20px;text-align:center">` +
        `<h2 style="margin:0 0 6px">Room Lobby</h2>` +
        `<p style="margin:0 0 14px;color:var(--muted)">Share the hotspot and choose this same game on each device.</p>` +
        `<div style="display:grid;gap:8px;margin:12px 0 18px;text-align:left">` +
          Array.from({ length: max_players }, (_, i) => {
            const p = players.find((entry) => entry.player_id === i + 1);
            return `<div style="padding:10px 12px;border:1px solid var(--border);border-radius:9px;background:var(--bg2)">${p ? `P${i + 1} · ${p.user || p.name}${p.host ? ' · Host' : ''}${p.player_id === info.player_id ? ' · You' : ''}` : `P${i + 1} · Waiting...`}</div>`;
          }).join('') +
        `</div>` +
        `<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">` +
          (host
            ? `<button id="mp_lobby_start" class="primary" style="min-width:155px;padding:12px 18px;font-weight:700" ${players.length < 2 ? 'disabled' : ''}>Start Wi-Fi Game</button>`
            : `<div style="color:var(--warn);font-weight:600">Waiting for the host to start...</div>`) +
          (can_solo
            ? `<button id="mp_lobby_solo" class="ok" style="min-width:145px;padding:12px 18px;font-weight:700">Play 1P Solo</button>`
            : '') +
        `</div>` +
        `<div style="font-size:12px;color:var(--muted);margin-top:12px">${players.length < 2 ? 'At least two devices are needed for Wi-Fi multiplayer.' : 'The host can start whenever everyone is ready.'}</div>` +
      `</div>`;
    const start = el('mp_lobby_start');
    if (start) start.onclick = () => {
      if (state.ws && state.ws.readyState === WebSocket.OPEN) {
        start.disabled = true;
        state.ws.send(JSON.stringify({ action: 'lobby_start' }));
      }
    };
    const solo_btn = el('mp_lobby_solo');
    if (solo_btn && active_meta) {
      solo_btn.onclick = () => {
        if (state.ws && state.ws.readyState === WebSocket.OPEN) {
          state.ws.send(JSON.stringify({ action: 'leave_room' }));
        }
        launch_mp_game(active_meta, 'solo');
      };
    }
  }

  async function launch_mp_game(game, mode) {
    if (!state.user) { open_profile_modal(true); return; }
    state.mp_active_id = game.id;
    state.mp_active_mode = mode;
    el('mp_title').textContent = game.title;
    el('mp_stage').classList.remove('hidden');
    el('mp_stage_body').innerHTML = '<div style="padding:24px">Loading game module...</div>';
    el('mp_status').textContent = mode === 'solo' ? `1P Solo · ${state.user}` : mode === 'local' ? 'Same-Device 2P' : 'Connecting...';

    try {
      await load_script('/mp/' + game.id + '.js');
    } catch (err) {
      el('mp_stage_body').innerHTML = `<div style="padding:24px">Failed to load module: ${err.message}</div>`;
      return;
    }

    if (mode === 'solo') {
      mount_mp_module(game.id, {
        mode: 'solo',
        player_id: 1,
        p1_user: state.user,
        p2_user: '',
        p_users: [state.user],
        players: [{ player_id: 1, user: state.user, name: state.user, host: true }],
        max_players: 1,
        host: true,
        seed: (Math.random() * 0x7FFFFFFF) | 0
      });
    } else if (mode === 'local') {
      mount_mp_module(game.id, {
        mode: 'local',
        player_id: 1,
        p1_user: state.user,
        p2_user: 'Player 2',
        seed: (Math.random() * 0x7FFFFFFF) | 0
      });
    } else {
      try {
        const ws = await ensure_ws();
        ws.send(JSON.stringify({ action: 'join_room', game: game.id, user: state.user }));
      } catch (err) {
        el('mp_status').textContent = 'Connection failed';
        el('mp_stage_body').innerHTML = `<div style="padding:24px">Could not connect to /ws.</div>`;
      }
    }
  }

  function mount_mp_module(game_id, info) {
    const mod = window.arcade_mp_games[game_id];
    const body = el('mp_stage_body');
    if (state.mp_ctx && state.mp_active_id && window.arcade_mp_games[state.mp_active_id]?.unmount) {
      window.arcade_mp_games[state.mp_active_id].unmount();
    }
    body.innerHTML = '';
    if (!mod) {
      body.innerHTML = '<div style="padding:24px">Game module not registered.</div>';
      return;
    }
    state.mp_msg_handler = null;
    state.mp_seed_handler = null;
    const ctx = {
      mode: info.mode,
      player_id: info.player_id,
      p1_user: info.p1_user,
      p2_user: info.p2_user,
      p_users: info.p_users || (info.mode === 'solo' ? [info.p1_user] : [info.p1_user, info.p2_user]),
      players: info.players?.length ? info.players : (info.mode === 'solo'
        ? [{ player_id: 1, user: info.p1_user, name: info.p1_user, host: true }]
        : info.mode === 'local'
          ? [{ player_id: 1, user: info.p1_user }, { player_id: 2, user: info.p2_user }]
          : []),
      max_players: info.max_players || (info.mode === 'solo' ? 1 : 2),
      host: !!info.host,
      seed: info.seed,
      saved_state: info.saved_state || null,
      send: (payload) => {
        if (info.mode === 'ws' && state.ws && state.ws.readyState === WebSocket.OPEN) {
          state.ws.send(JSON.stringify({ action: 'game_msg', payload }));
        }
      },
      save_state: (st) => {
        if (info.mode === 'ws' && state.ws && state.ws.readyState === WebSocket.OPEN) {
          state.ws.send(JSON.stringify({ action: 'save_state', state: st }));
        }
      },
      clear_state: () => {
        if (info.mode === 'ws' && state.ws && state.ws.readyState === WebSocket.OPEN) {
          state.ws.send(JSON.stringify({ action: 'clear_state' }));
        }
      },
      request_new_seed: () => {
        if (info.mode === 'ws' && state.ws && state.ws.readyState === WebSocket.OPEN) {
          state.ws.send(JSON.stringify({ action: 'new_seed' }));
        } else if (state.mp_seed_handler) {
          state.mp_seed_handler((Math.random() * 0x7FFFFFFF) | 0);
        }
      },
      submit_score: (score, label, user_override) => {
        submit_game_score(game_id, { op: 'best', score, label, user: user_override || state.user });
      },
      record_win: (winner_user) => {
        const target = winner_user || state.user;
        if (target === state.user) {
          submit_game_score(game_id, { op: 'inc', score: 1, user: target });
        }
      },
      on_msg: (fn) => { state.mp_msg_handler = fn; },
      on_seed: (fn) => { state.mp_seed_handler = fn; },
      set_status: (txt) => { el('mp_status').textContent = txt; },
      exit: () => leave_mp_game()
    };
    state.mp_ctx = ctx;
    mod.mount(body, ctx);
  }

  function leave_mp_game() {
    clearTimeout(state.ws_reconn_timer);
    if (state.mp_active_id && window.arcade_mp_games[state.mp_active_id]) {
      const mod = window.arcade_mp_games[state.mp_active_id];
      if (mod.unmount) mod.unmount();
    }
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(JSON.stringify({ action: 'leave_room' }));
    }
    state.mp_active_id = null;
    state.mp_active_mode = null;
    state.mp_msg_handler = null;
    state.mp_seed_handler = null;
    state.mp_ctx = null;
    el('mp_stage_body').innerHTML = '';
    el('mp_stage').classList.add('hidden');
  }

  // ---------- Wire UI Events ----------
  function init_ui() {
    if (localStorage.getItem('arcade_banner_dismissed') === '1') {
      el('portal_banner').classList.add('hidden');
    }
    el('btn_dismiss_banner').onclick = () => {
      localStorage.setItem('arcade_banner_dismissed', '1');
      el('portal_banner').classList.add('hidden');
    };
    el('btn_copy_url').onclick = () => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText('http://192.168.4.1').then(() => show_toast('Copied http://192.168.4.1'));
      } else {
        show_toast('Open http://192.168.4.1');
      }
    };

    document.querySelectorAll('#tag_filters [data-tag]').forEach((b) => {
      b.onclick = () => {
        document.querySelectorAll('#tag_filters [data-tag]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        state.filter_tag = b.dataset.tag;
        render_games();
      };
    });
    const illegal_filter = el('btn_illegal_filter');
    const update_illegal_filter = () => {
      illegal_filter.classList.toggle('hidden', !state.roms_available);
      illegal_filter.textContent = `Illegal: ${state.show_illegal_roms ? 'On' : 'Off'}`;
      illegal_filter.classList.toggle('active', state.show_illegal_roms);
      illegal_filter.setAttribute('aria-pressed', String(state.show_illegal_roms));
      document.querySelectorAll('#tag_filters [data-rom-tag]').forEach((b) => {
        b.classList.toggle('hidden', !state.roms_available || !state.show_illegal_roms);
      });
      if (!state.show_illegal_roms && (state.filter_tag === 'NES' || state.filter_tag === 'GB')) {
        state.filter_tag = 'ALL';
        document.querySelectorAll('#tag_filters [data-tag]').forEach((x) => x.classList.toggle('active', x.dataset.tag === 'ALL'));
      }
    };
    update_illegal_filter();
    illegal_filter.onclick = () => {
      state.show_illegal_roms = !state.show_illegal_roms;
      localStorage.setItem('arcade_illegal_roms', state.show_illegal_roms ? '1' : '0');
      update_illegal_filter();
      render_games();
    };

    el('btn_leaderboard').onclick = () => open_leaderboard_modal('ALL');
    el('btn_close_lb').onclick = () => el('leaderboard_modal').classList.add('hidden');
    el('leaderboard_modal').addEventListener('click', (e) => {
      if (e.target === el('leaderboard_modal')) el('leaderboard_modal').classList.add('hidden');
    });

    el('btn_profile').onclick = () => open_profile_modal(false);
    el('btn_temp').onclick = () => show_toast('ESP32 Die Temp: <65°C OK | 65–79°C Warm | ≥80°C Too Hot');

    async function poll_temp() {
      try {
        const res = await fetch('/api/status');
        if (!res.ok) return;
        const j = await res.json();
        const c = Number(j.temp_c);
        if (Number.isNaN(c)) return;
        const pill = el('btn_temp');
        const lbl = el('temp_lbl');
        pill.classList.remove('temp_ok', 'temp_warm', 'temp_hot');
        if (c >= 80) {
          pill.classList.add('temp_hot');
          lbl.textContent = `${c.toFixed(0)}°C HOT!`;
        } else if (c >= 65) {
          pill.classList.add('temp_warm');
          lbl.textContent = `${c.toFixed(0)}°C Warm`;
        } else {
          pill.classList.add('temp_ok');
          lbl.textContent = `${c.toFixed(0)}°C OK`;
        }
      } catch (_) {}
    }
    poll_temp();
    setInterval(poll_temp, 5000);

    // Connection indicator: ping the box periodically; mark offline after 2 consecutive failures
    let conn_fails = 0;
    async function check_conn() {
      const pills = document.querySelectorAll('.conn_pill');
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3000);
      const t0 = performance.now();
      let ok = false;
      try {
        const res = await fetch('/api/ping?_=' + Date.now(), { cache: 'no-store', signal: ctrl.signal });
        ok = res.ok;
      } catch (_) {}
      clearTimeout(t);
      conn_fails = ok ? 0 : conn_fails + 1;
      const ms = Math.round(performance.now() - t0);
      let cls = '';
      let lbl = '';
      if (ok && ms < 1000) { cls = 'conn_ok'; lbl = 'Online'; }
      else if (ok) { cls = 'conn_slow'; lbl = 'Weak'; }
      else if (conn_fails >= 2) { cls = 'conn_bad'; lbl = 'Offline'; }
      const title = ok ? `Connected to arcade (${ms} ms)` : 'No response from arcade — check Wi-Fi';
      pills.forEach((pill) => {
        if (cls) {
          pill.classList.remove('conn_ok', 'conn_slow', 'conn_bad');
          pill.classList.add(cls);
        }
        if (lbl) {
          const lbl_el = pill.querySelector('.conn_lbl');
          if (lbl_el) lbl_el.textContent = lbl;
        }
        pill.title = title;
      });
      if (ok && state.was_offline) show_toast('Reconnected to arcade');
      if (!ok && conn_fails === 2) show_toast('Lost connection to arcade');
      state.was_offline = conn_fails >= 2;
    }
    document.querySelectorAll('.conn_pill').forEach((pill) => {
      pill.onclick = () => { check_conn(); show_toast(pill.title); };
    });
    check_conn();
    setInterval(check_conn, 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check_conn(); });
    window.addEventListener('online', check_conn);
    el('btn_cancel_profile').onclick = () => el('profile_modal').classList.add('hidden');
    el('btn_save_profile').onclick = () => set_user(el('input_username').value, false);
    el('btn_guest_profile').onclick = () => set_user(el('input_username').value || 'Guest', true);
    el('input_username').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') set_user(el('input_username').value, false);
    });
    el('btn_states').onclick = () => open_states_modal();
    el('btn_close_states').onclick = () => close_states_modal();
    el('btn_dl_cur_state').onclick = async () => {
      if (!state.emu_inst || !state.emu_inst.get_state || !state.active_game) return;
      const gz = await gzip_bytes(state.emu_inst.get_state());
      download_bytes(`${state.active_game.id}.state`, gz);
    };
    el('btn_ul_cur_state').onclick = () => el('emu_import_state_input').click();
    el('emu_import_state_input').onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file || !state.emu_inst || !state.emu_inst.set_state) return;
      try {
        const raw = await gunzip_bytes(new Uint8Array(await file.arrayBuffer()));
        state.emu_inst.set_state(raw);
        close_states_modal();
        show_toast('Loaded state from device');
      } catch (err) {
        show_toast('Invalid state file: ' + err.message);
      }
    };
    el('btn_dl_cur_sav').onclick = () => {
      if (!state.emu_inst || !state.emu_inst.get_sram || !state.active_game) return;
      const sram = state.emu_inst.get_sram();
      if (sram) download_bytes(`${state.active_game.id}.sav`, sram);
    };
    el('btn_ul_cur_sav').onclick = () => el('emu_import_sav_input').click();
    el('emu_import_sav_input').onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file || !state.emu_inst || !state.emu_inst.set_sram) return;
      try {
        const u8 = new Uint8Array(await file.arrayBuffer());
        state.emu_inst.set_sram(u8);
        close_states_modal();
        show_toast('Loaded .sav from device');
      } catch (err) {
        show_toast('Invalid .sav file: ' + err.message);
      }
    };

    el('btn_emu_back').onclick = () => stop_1p_game();
    el('btn_mp_back').onclick = () => leave_mp_game();
    el('btn_autofire').onclick = () => {
      state.autofire = !state.autofire;
      el('btn_autofire').textContent = 'Auto-Fire: ' + (state.autofire ? 'On' : 'Off');
      el('btn_autofire').classList.toggle('active', state.autofire);
    };
    el('btn_mute').onclick = () => {
      state.muted = !state.muted;
      el('btn_mute').textContent = 'Audio: ' + (state.muted ? 'Off' : 'On');
      el('btn_mute').classList.toggle('active', state.muted);
    };
    el('btn_stretch').onclick = () => {
      state.stretch = !state.stretch;
      el('btn_stretch').textContent = 'Stretch: ' + (state.stretch ? 'On' : 'Off');
      el('btn_stretch').classList.toggle('active', state.stretch);
      el('emu_canvas').classList.toggle('stretch_fill', state.stretch);
    };
    el('btn_toggle_touch').onclick = () => {
      state.show_touch = !state.show_touch;
      apply_touch_visibility();
    };
    el('btn_dpad_mode').onclick = () => {
      state.dpad_mode = state.dpad_mode === 'sliding' ? 'classic' : 'sliding';
      localStorage.setItem('arcade_dpad_mode', state.dpad_mode);
      state.buttons.left = state.buttons.right = state.buttons.up = state.buttons.down = false;
      el('dpad_thumb').style.transform = 'translate(-50%, -50%)';
      el('touch_dpad').dataset.dir = '';
      el('touch_dpad').dataset.active = 'false';
      apply_dpad_mode();
    };
    el('btn_gb_speed').onclick = () => {
      state.gb_speed = state.gb_speed === 3 ? 1 : state.gb_speed + 1;
      reset_audio_ring();
      update_gb_speed_control();
    };
    el('btn_save_box').onclick = () => {
      if (state.active_game && state.emu_inst && state.emu_inst.get_sram) {
        upload_save_bytes(state.active_game.id, state.emu_inst.get_sram(), false);
      }
    };

    setup_touch_pad();
    load_local_scores();
    render_games();
    refresh_scores();

    if (state.user) {
      update_user_label();
      if (!state.is_guest) {
        fetch('/api/storage')
          .then((r) => (r.ok ? r.json() : null))
          .then((st) => {
            if (!st || !Array.isArray(st.saved_users)) return;
            if (!st.saved_users.includes(state.user)) {
              const prev = state.user;
              state.user = '';
              localStorage.removeItem('arcade_user');
              update_user_label();
              show_toast(`"${prev}" not on Box — pick or create a profile`);
              open_profile_modal(true).then(() => {
                el('input_username').value = prev;
              });
            }
          })
          .catch(() => {});
      }
    } else {
      el('active_user_lbl').textContent = 'Set Name';
      open_profile_modal(true);
    }

    fetch('/games.json')
      .then((r) => r.json())
      .then(async (list) => {
        // Only keep games whose ROM file is actually on the board (checked one at a time).
        const present = [];
        for (const g of list) {
          try {
            // GET + abort: only the headers are needed, not the whole ROM.
            const ctl = new AbortController();
            const res = await fetch(g.rom, { signal: ctl.signal, redirect: 'manual' });
            const ok = res.ok && !(res.headers.get('content-type') || '').includes('text/html');
            ctl.abort();
            if (ok) present.push(g);
          } catch (e) { /* unreachable: treat as missing */ }
        }
        state.games = present;
        state.roms_available = present.length > 0;
        state.show_illegal_roms = state.roms_available && localStorage.getItem('arcade_illegal_roms') === '1';
        update_illegal_filter();
        render_games();
      })
      .catch(() => show_toast('Failed to load games.json'));
  }

  init_ui();
})();
