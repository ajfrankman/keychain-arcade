(() => {
  'use strict';
  let cleanup_fn = null;

  window.arcade_mp_games.sudoku = {
    mount(root, ctx) {
      root.innerHTML =
        `<div style="width:min(94vw,560px,calc(100dvh - 210px));text-align:center">` +
          `<div style="display:flex;justify-content:space-between;align-items:center;margin:0 2px 8px;font-weight:800">` +
            `<span>Sudoku</span><span id="sdk_time">00:00</span>` +
          `</div>` +
          `<div id="sdk_grid" role="grid" aria-label="Sudoku puzzle" style="display:grid;grid-template-columns:repeat(9,minmax(0,1fr));border:2px solid #93a3c7;border-radius:8px;overflow:hidden;touch-action:manipulation"></div>` +
          `<div id="sdk_hint" style="min-height:28px;color:#93a3c7;font-weight:600;margin:8px 0"></div>` +
          `<div id="sdk_numbers" style="display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:5px;margin-bottom:8px"></div>` +
          `<select id="sdk_diff" aria-label="Difficulty" style="padding:10px;margin-right:8px;font-size:14px"><option value="46">Easy</option><option value="40" selected>Medium</option><option value="32">Hard</option></select>` +
          `<button id="sdk_new" class="primary" style="padding:10px 24px">New Puzzle</button>` +
          `<div style="font-size:12px;color:#93a3c7;margin-top:8px">Select a cell, then enter a number. Arrow keys move; Backspace clears.</div>` +
        `</div>`;

      const grid_el = root.querySelector('#sdk_grid');
      const hint_el = root.querySelector('#sdk_hint');
      const time_el = root.querySelector('#sdk_time');
      const numbers_el = root.querySelector('#sdk_numbers');
      let solution = [];
      let puzzle = [];
      let board = [];
      let selected = 0;
      let started_at = performance.now();
      let completed_at = 0;
      let finished = false;
      let notes = new Array(81).fill(0);
      let pencil = false;

      function make_rng(seed) {
        let value = seed >>> 0 || 1;
        return () => {
          value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
          return value / 4294967296;
        };
      }

      function shuffled(values, random) {
        const out = values.slice();
        for (let i = out.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
      }

      function create_solution(random) {
        const groups = [0, 1, 2];
        const row_order = shuffled(groups, random).flatMap((group) =>
          shuffled([0, 1, 2], random).map((offset) => group * 3 + offset)
        );
        const col_order = shuffled(groups, random).flatMap((group) =>
          shuffled([0, 1, 2], random).map((offset) => group * 3 + offset)
        );
        const digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
        const out = [];
        for (let r = 0; r < 9; r++) {
          for (let c = 0; c < 9; c++) {
            const pattern = (row_order[r] * 3 + Math.floor(row_order[r] / 3) + col_order[c]) % 9;
            out.push(digits[pattern]);
          }
        }
        return out;
      }

      function candidate_mask(values, index) {
        const row = Math.floor(index / 9);
        const col = index % 9;
        let used = 0;
        for (let i = 0; i < 9; i++) {
          const row_value = values[row * 9 + i];
          const col_value = values[i * 9 + col];
          if (row_value) used |= 1 << (row_value - 1);
          if (col_value) used |= 1 << (col_value - 1);
        }
        const box_row = Math.floor(row / 3) * 3;
        const box_col = Math.floor(col / 3) * 3;
        for (let r = box_row; r < box_row + 3; r++) {
          for (let c = box_col; c < box_col + 3; c++) {
            const value = values[r * 9 + c];
            if (value) used |= 1 << (value - 1);
          }
        }
        return 0x1ff & ~used;
      }

      function count_solutions(values, limit = 2) {
        let best_index = -1;
        let best_mask = 0;
        let fewest = 10;
        for (let i = 0; i < 81; i++) {
          if (values[i]) continue;
          const mask = candidate_mask(values, i);
          let count = 0;
          for (let bits = mask; bits; bits &= bits - 1) count++;
          if (count === 0) return 0;
          if (count < fewest) {
            best_index = i;
            best_mask = mask;
            fewest = count;
            if (count === 1) break;
          }
        }
        if (best_index < 0) return 1;

        let solutions = 0;
        for (let digit = 1; digit <= 9; digit++) {
          const bit = 1 << (digit - 1);
          if (!(best_mask & bit)) continue;
          values[best_index] = digit;
          solutions += count_solutions(values, limit - solutions);
          values[best_index] = 0;
          if (solutions >= limit) return solutions;
        }
        return solutions;
      }

      function create_puzzle(seed) {
        const random = make_rng(seed);
        solution = create_solution(random);
        puzzle = solution.slice();
        let clues = 81;
        const target_clues = Number(root.querySelector('#sdk_diff').value) || 40;
        for (const index of shuffled(Array.from({ length: 81 }, (_, i) => i), random)) {
          if (clues <= target_clues) break;
          const old_value = puzzle[index];
          puzzle[index] = 0;
          if (count_solutions(puzzle.slice()) === 1) clues--;
          else puzzle[index] = old_value;
        }
        board = puzzle.slice();
        notes = new Array(81).fill(0);
        selected = puzzle.findIndex((value) => value === 0);
        started_at = performance.now();
        completed_at = 0;
        finished = false;
        hint_el.textContent = 'Fill every square so each row, column, and 3×3 box has 1–9.';
        render();
      }

      function conflicts() {
        const found = new Set();
        for (let i = 0; i < 81; i++) {
          if (!board[i]) continue;
          const row = Math.floor(i / 9);
          const col = i % 9;
          for (let j = 0; j < 81; j++) {
            if (i === j || board[i] !== board[j]) continue;
            if (Math.floor(j / 9) === row || j % 9 === col ||
                (Math.floor(Math.floor(j / 9) / 3) === Math.floor(row / 3) &&
                 Math.floor((j % 9) / 3) === Math.floor(col / 3))) {
              found.add(i);
              found.add(j);
            }
          }
        }
        return found;
      }

      function elapsed_seconds() {
        return Math.floor(((completed_at || performance.now()) - started_at) / 1000);
      }

      function format_time(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }

      function render() {
        const invalid = conflicts();
        const selected_value = board[selected];
        grid_el.innerHTML = board.map((value, index) => {
          const row = Math.floor(index / 9);
          const col = index % 9;
          const peer = row === Math.floor(selected / 9) || col === selected % 9 ||
            (Math.floor(row / 3) === Math.floor(Math.floor(selected / 9) / 3) &&
             Math.floor(col / 3) === Math.floor((selected % 9) / 3));
          let bg = peer ? '#1e293b' : '#0f172a';
          if (selected_value && value === selected_value) bg = '#334155';
          if (invalid.has(index)) bg = '#7f1d1d';
          if (index === selected) bg = '#1d4ed8';
          const given = puzzle[index] !== 0;
          const right_border = col === 2 || col === 5 ? '2px solid #64748b' : '1px solid #334155';
          const bottom_border = row === 2 || row === 5 ? '2px solid #64748b' : '1px solid #334155';
          const note_mask = !value ? notes[index] : 0;
          const inner = note_mask
            ? `<span style="display:grid;grid-template-columns:repeat(3,1fr);width:100%;height:100%;font-size:clamp(7px,2.2vw,11px);line-height:1;font-weight:600;color:#94a3b8;align-items:center;justify-items:center;padding:1px;box-sizing:border-box">${[1,2,3,4,5,6,7,8,9].map((d) => `<span>${note_mask & (1 << (d - 1)) ? d : ''}</span>`).join('')}</span>`
            : (value || '');
          return `<button type="button" role="gridcell" data-cell="${index}" aria-label="Row ${row + 1}, column ${col + 1}${value ? `, ${value}` : ', empty'}${given ? ', given' : ''}" style="min-width:0;aspect-ratio:1;border:0;border-right:${right_border};border-bottom:${bottom_border};border-radius:0;padding:0;background:${bg};color:${given ? '#f8fafc' : '#7dd3fc'};font-size:clamp(14px,4.2vw,24px);font-weight:${given ? 800 : 600}">${inner}</button>`;
        }).join('');
        time_el.textContent = format_time(elapsed_seconds());
        if (!finished && invalid.size) hint_el.textContent = 'Those numbers conflict in a row, column, or box.';
        grid_el.querySelectorAll('[data-cell]').forEach((cell) => {
          cell.onclick = () => {
            selected = Number(cell.dataset.cell);
            render();
          };
        });
      }

      function enter_number(value) {
        if (finished || puzzle[selected]) return;
        if (pencil && value) {
          if (board[selected]) return;
          notes[selected] ^= 1 << (value - 1);
          render();
          return;
        }
        board[selected] = value;
        notes[selected] = 0;
        if (value) {
          const r = Math.floor(selected / 9), c = selected % 9;
          for (let i = 0; i < 81; i++) {
            const ir = Math.floor(i / 9), ic = i % 9;
            if (ir === r || ic === c || (Math.floor(ir / 3) === Math.floor(r / 3) && Math.floor(ic / 3) === Math.floor(c / 3))) {
              notes[i] &= ~(1 << (value - 1));
            }
          }
        }
        if (board.every((entry) => entry !== 0)) {
          if (board.every((entry, index) => entry === solution[index])) {
            finished = true;
            completed_at = performance.now();
            const seconds = elapsed_seconds();
            hint_el.textContent = `Solved in ${format_time(seconds)}!`;
            ctx.set_status(`Sudoku solved in ${format_time(seconds)}`);
            ctx.submit_score(Math.max(1, seconds), format_time(seconds));
          } else {
            hint_el.textContent = 'Not solved yet — check the red conflicts and try again.';
          }
        } else {
          hint_el.textContent = 'Fill every square so each row, column, and 3×3 box has 1–9.';
        }
        render();
      }

      function on_keydown(event) {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'p' || event.key === 'P') { pencil_btn.click(); return; }
        if (/^[1-9]$/.test(event.key)) {
          event.preventDefault();
          enter_number(Number(event.key));
          return;
        }
        if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
          event.preventDefault();
          enter_number(0);
          return;
        }
        const move = {
          ArrowUp: -9,
          ArrowDown: 9,
          ArrowLeft: -1,
          ArrowRight: 1
        }[event.key];
        if (move !== undefined) {
          event.preventDefault();
          selected = Math.max(0, Math.min(80, selected + move));
          render();
        }
      }

      numbers_el.innerHTML = Array.from({ length: 9 }, (_, i) =>
        `<button type="button" data-number="${i + 1}" style="padding:10px 0;font-size:18px;font-weight:800;color:#7dd3fc">${i + 1}</button>`
      ).join('') +
        `<button type="button" id="sdk_pencil" style="grid-column:span 4;padding:8px;font-size:13px">✏️ Pencil: Off</button>` +
        `<button type="button" data-number="0" style="grid-column:span 5;padding:8px;font-size:13px">Erase</button>`;
      const pencil_btn = numbers_el.querySelector('#sdk_pencil');
      pencil_btn.onclick = () => {
        pencil = !pencil;
        pencil_btn.textContent = `✏️ Pencil: ${pencil ? 'On' : 'Off'}`;
        pencil_btn.style.background = pencil ? '#1d4ed8' : '';
        pencil_btn.style.color = pencil ? '#fff' : '';
      };
      numbers_el.querySelectorAll('[data-number]').forEach((button) => {
        button.onclick = () => enter_number(Number(button.dataset.number));
      });
      root.querySelector('#sdk_new').onclick = () => create_puzzle((Math.random() * 0x7fffffff) | 0);
      window.addEventListener('keydown', on_keydown);
      const timer = setInterval(() => {
        if (!finished) time_el.textContent = format_time(elapsed_seconds());
      }, 1000);
      create_puzzle(ctx.seed || ((Math.random() * 0x7fffffff) | 0));
      cleanup_fn = () => {
        window.removeEventListener('keydown', on_keydown);
        clearInterval(timer);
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
