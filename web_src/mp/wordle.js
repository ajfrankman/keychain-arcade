(() => {
  'use strict';
  let cleanup_fn = null;

  function score_guess(secret, guess) {
    const res = [0, 0, 0, 0, 0];
    const counts = {};
    for (let i = 0; i < 5; i++) {
      if (guess[i] === secret[i]) { res[i] = 2; }
      else { counts[secret[i]] = (counts[secret[i]] || 0) + 1; }
    }
    for (let i = 0; i < 5; i++) {
      if (res[i] === 0 && counts[guess[i]] > 0) {
        res[i] = 1;
        counts[guess[i]]--;
      }
    }
    return res;
  }

  window.arcade_mp_games.wordle = {
    mount(root, ctx) {
      let setter_id = 1;
      let secret = '';
      let guesses = [];
      let current = '';
      let phase = 'set'; // set | guess | done
      let winner_msg = '';

      function persist_state() {
        if (ctx.save_state) {
          ctx.save_state({ si: setter_id, sc: secret, gs: guesses, ph: phase, wm: winner_msg });
        }
      }

      if (ctx.saved_state && ctx.saved_state.ph) {
        setter_id = ctx.saved_state.si || 1;
        secret = ctx.saved_state.sc || '';
        guesses = ctx.saved_state.gs || [];
        phase = ctx.saved_state.ph;
        winner_msg = ctx.saved_state.wm || '';
      }

      const is_setter = () => ctx.mode === 'local' ? phase === 'set' : ctx.player_id === setter_id;
      const is_guesser = () => ctx.mode === 'local' ? phase === 'guess' : ctx.player_id !== setter_id;

      function render() {
        const setter_name = setter_id === 1 ? ctx.p1_user : ctx.p2_user;
        const guesser_name = setter_id === 1 ? ctx.p2_user : ctx.p1_user;
        ctx.set_status(`Setter: ${setter_name} | Guesser: ${guesser_name}`);

        let html = `<div style="width:100%;max-width:min(94vw,480px);display:flex;flex-direction:column;align-items:center;gap:10px">`;

        if (phase === 'set') {
          if (is_setter()) {
            html +=
              `<div style="text-align:center"><strong>${setter_name}:</strong> Pick a secret 5-letter word</div>` +
              `<div style="display:flex;gap:8px;width:100%">` +
                `<input id="wd_secret" type="text" maxlength="5" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="5 letters" style="flex:1;font-size:16px;-webkit-text-security:disc;text-transform:uppercase;letter-spacing:4px;text-align:center;padding:10px;border-radius:8px;border:1px solid #2b385c;background:#0b0f1a">` +
                `<button id="wd_lock" class="primary">Lock Word</button>` +
              `</div>`;
          } else {
            html += `<div style="padding:28px;text-align:center;color:#93a3c7">Waiting for <strong>${setter_name}</strong> to pick a secret 5-letter word...</div>`;
          }
        } else {
          // 6x5 grid
          html += `<div style="display:grid;grid-template-rows:repeat(6,44px);gap:6px">`;
          const letter_state = {};
          for (let r = 0; r < 6; r++) {
            html += `<div style="display:grid;grid-template-columns:repeat(5,44px);gap:6px">`;
            const entry = guesses[r];
            for (let c = 0; c < 5; c++) {
              let ch = '';
              let bg = '#131a2b';
              let bd = '#2b385c';
              if (entry) {
                ch = entry.word[c];
                const sc = entry.scores[c];
                bg = sc === 2 ? '#16a34a' : sc === 1 ? '#ca8a04' : '#334155';
                bd = bg;
                letter_state[ch] = Math.max(letter_state[ch] || 0, sc + 1);
              } else if (r === guesses.length && phase === 'guess') {
                ch = current[c] || '';
                if (ch) bd = '#5b8cff';
              }
              html += `<div style="display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;border-radius:6px;background:${bg};border:2px solid ${bd}">${ch}</div>`;
            }
            html += `</div>`;
          }
          html += `</div>`;

          if (phase === 'done') {
            html += `<div style="font-weight:700;font-size:15px;color:#fbbf24;text-align:center">${winner_msg}</div>`;
            html += `<button id="wd_rematch" class="primary">Swap Roles &amp; Rematch</button>`;
          } else if (is_guesser()) {
            const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
            html += `<div style="display:flex;flex-direction:column;gap:5px;width:100%;margin-top:4px">`;
            rows.forEach((row, idx) => {
              html += `<div style="display:flex;justify-content:center;gap:4px">`;
              if (idx === 2) html += `<button data-k="ENTER" style="padding:12px 10px;font-size:12px;font-weight:700">GO</button>`;
              for (const k of row) {
                const st = letter_state[k] || 0;
                const bg = st === 3 ? '#16a34a' : st === 2 ? '#ca8a04' : st === 1 ? '#1e293b' : '#243152';
                html += `<button data-k="${k}" style="min-width:31px;padding:12px 4px;font-size:14px;font-weight:700;background:${bg}">${k}</button>`;
              }
              if (idx === 2) html += `<button data-k="BACK" style="padding:12px 10px;font-size:12px;font-weight:700">&larr;</button>`;
              html += `</div>`;
            });
            html += `</div>`;
          } else {
            html += `<div style="color:#93a3c7;font-size:13px">Secret: <strong>${secret}</strong> &mdash; watching ${guesser_name} guess...</div>`;
          }
        }
        html += `</div>`;
        root.innerHTML = html;

        const lock_btn = root.querySelector('#wd_lock');
        if (lock_btn) {
          const inp = root.querySelector('#wd_secret');
          const do_lock = () => {
            const w = (inp.value || '').trim().toUpperCase();
            if (!/^[A-Z]{5}$/.test(w)) { inp.focus(); return; }
            secret = w;
            phase = 'guess';
            guesses = [];
            current = '';
            ctx.send({ t: 'set', word: secret });
            persist_state();
            render();
          };
          lock_btn.onclick = do_lock;
          inp.onkeydown = (e) => { if (e.key === 'Enter') do_lock(); };
          setTimeout(() => inp.focus(), 30);
        }

        root.querySelectorAll('[data-k]').forEach((b) => {
          b.onclick = () => handle_key(b.dataset.k);
        });

        const rematch_btn = root.querySelector('#wd_rematch');
        if (rematch_btn) {
          rematch_btn.onclick = () => {
            setter_id = setter_id === 1 ? 2 : 1;
            secret = '';
            guesses = [];
            current = '';
            phase = 'set';
            winner_msg = '';
            if (ctx.clear_state) ctx.clear_state();
            ctx.send({ t: 'rematch', setter_id });
            render();
          };
        }
      }

      function apply_guess(word) {
        const scores = score_guess(secret, word);
        guesses.push({ word, scores });
        current = '';
        if (word === secret) {
          phase = 'done';
          const gname = setter_id === 1 ? ctx.p2_user : ctx.p1_user;
          winner_msg = `${gname} guessed "${secret}" in ${guesses.length}/6!`;
          const i_guessed = ctx.mode === 'local' ? setter_id === 2 : ctx.player_id !== setter_id;
          if (i_guessed && ctx.submit_score) {
            ctx.submit_score(guesses.length, `${guesses.length}/6 tries`);
          }
        } else if (guesses.length >= 6) {
          phase = 'done';
          const sname = setter_id === 1 ? ctx.p1_user : ctx.p2_user;
          winner_msg = `Out of tries! ${sname} wins. Word was "${secret}".`;
        }
        persist_state();
        render();
      }

      function handle_key(k) {
        if (phase !== 'guess' || !is_guesser()) return;
        if (k === 'BACK') {
          current = current.slice(0, -1);
          render();
        } else if (k === 'ENTER') {
          if (current.length !== 5) return;
          const w = current;
          ctx.send({ t: 'guess', word: w });
          apply_guess(w);
        } else if (/^[A-Z]$/.test(k) && current.length < 5) {
          current += k;
          render();
        }
      }

      function on_keydown(e) {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
        if (e.key === 'Backspace') handle_key('BACK');
        else if (e.key === 'Enter') handle_key('ENTER');
        else if (/^[a-zA-Z]$/.test(e.key)) handle_key(e.key.toUpperCase());
      }

      window.addEventListener('keydown', on_keydown);
      ctx.on_msg((p) => {
        if (p.t === 'set') {
          secret = p.word;
          guesses = [];
          current = '';
          phase = 'guess';
          persist_state();
          render();
        } else if (p.t === 'guess') {
          apply_guess(p.word);
        } else if (p.t === 'rematch') {
          setter_id = p.setter_id;
          secret = '';
          guesses = [];
          current = '';
          phase = 'set';
          winner_msg = '';
          render();
        }
      });

      cleanup_fn = () => window.removeEventListener('keydown', on_keydown);
      render();
    },
    unmount() { if (cleanup_fn) { cleanup_fn(); cleanup_fn = null; } }
  };
})();
