(() => {
  'use strict';
  let stop = null;
  window.arcade_mp_games['2048race'] = {
    mount(root, ctx) {
      root.innerHTML = `<div style="width:min(94vw,560px,calc(100dvh - 210px));text-align:center">
        <div id="r2048_score" style="font-weight:800;margin:4px 0 8px"></div>
        <canvas id="r2048_board" width="400" height="400" style="display:block;width:100%;aspect-ratio:1;background:#172033;border:2px solid #334155;border-radius:14px;touch-action:none"></canvas>
        <div id="r2048_hint" style="min-height:24px;color:#fbbf24;font-weight:600;margin:8px"></div>
        <button id="r2048_reset" class="primary" style="padding:10px 24px">New Board</button>
        <div style="font-size:12px;color:#93a3c7;margin-top:8px">Swipe anywhere on the board (or use arrow keys). First to 2048 wins.</div>
      </div>`;
      const cv = root.querySelector('#r2048_board'), g = cv.getContext('2d');
      const scoreEl = root.querySelector('#r2048_score'), hint = root.querySelector('#r2048_hint');
      const others = (ctx.players || []).filter(p => p.player_id !== ctx.player_id);
      let board = [], score = 0, bestSent = 0, theirScore = {}, seed = ctx.seed || 1, rng;
      let down = null, over = false, moves = 0;
      function flushScore() {
        if (score > bestSent && ctx.submit_score) {
          bestSent = score;
          ctx.submit_score(score, `${score} pts (${Math.max(...board)})`);
        }
      }
      function rand() { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296; }
      function spawn() {
        const empty = [];
        board.forEach((v, i) => { if (!v) empty.push(i); });
        if (empty.length) board[empty[Math.floor(rand() * empty.length)]] = rand() < .9 ? 2 : 4;
      }
      function reset(nextSeed = seed) {
        seed = nextSeed >>> 0; rng = seed || 1; board = Array(16).fill(0); score = 0; moves = 0; over = false;
        spawn(); spawn(); hint.textContent = 'Your board is ready — move to begin.';
        draw();
      }
      function draw() {
        const colors = { 0:'#26334b', 2:'#e2e8f0', 4:'#bae6fd', 8:'#7dd3fc', 16:'#38bdf8', 32:'#0ea5e9', 64:'#0284c7', 128:'#a3e635', 256:'#84cc16', 512:'#facc15', 1024:'#f59e0b', 2048:'#fb7185' };
        g.clearRect(0,0,400,400);
        for (let i=0;i<16;i++) {
          const x=(i%4)*100+5,y=Math.floor(i/4)*100+5,v=board[i];
          g.fillStyle=colors[v]||'#c084fc'; g.fillRect(x,y,90,90);
          if (v) { g.fillStyle=v<=4?'#172033':'#fff'; g.font=`800 ${v>=1024?24: v>=128?28:34}px sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(v,x+45,y+47); }
        }
        scoreEl.textContent=`You: ${score} (${Math.max(...board)})${others.map(p=>`  ·  ${p.user||p.name}: ${theirScore[p.player_id]||0}`).join('')}`;
      }
      function lineMove(dir) {
        if (over) return;
        const before = board.join(',');
        for (let n=0;n<4;n++) {
          const ids = Array.from({length:4},(_,k)=>dir==='left'?n*4+k:dir==='right'?n*4+3-k:dir==='up'?k*4+n:(3-k)*4+n);
          const a=ids.map(i=>board[i]).filter(Boolean), out=[];
          for(let i=0;i<a.length;i++) {
            if(a[i]===a[i+1]) { out.push(a[i]*2); score+=a[i]*2; i++; } else out.push(a[i]);
          }
          while(out.length<4) out.push(0);
          ids.forEach((id,k)=>board[id]=out[k]);
        }
        if(board.join(',')===before) return;
        moves++; spawn();
        if(Math.max(...board)>=2048) {
          over=true; hint.textContent='2048! You won!'; flushScore(); ctx.send({t:'winner',id:ctx.player_id,score});
          ctx.set_status(`${ctx.p1_user||'Player'} reached 2048!`);
        } else if(!board.some(v=>!v) && !['left','right','up','down'].some(d=>hasMove(d))) {
          over=true; flushScore(); hint.textContent='No moves left — final score saved.';
        }
        ctx.send({t:'progress',id:ctx.player_id,score,tile:Math.max(...board)});
        ctx.save_state({board,score,moves,seed});
        draw();
      }
      function hasMove(dir) {
        const saved=board.slice(); let changed=false;
        for(let n=0;n<4;n++){
          const ids=Array.from({length:4},(_,k)=>dir==='left'?n*4+k:dir==='right'?n*4+3-k:dir==='up'?k*4+n:(3-k)*4+n);
          const a=ids.map(i=>board[i]).filter(Boolean),out=[];
          for(let i=0;i<a.length;i++){if(a[i]===a[i+1]){out.push(a[i]*2);i++;}else out.push(a[i]);}
          while(out.length<4)out.push(0);ids.forEach((id,k)=>board[id]=out[k]);
        }
        changed=board.some((v,i)=>v!==saved[i]);board=saved;return changed;
      }
      function key(e) { const d={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'up',w:'up',ArrowDown:'down',s:'down'}[e.key]; if(d){e.preventDefault();lineMove(d);} }
      cv.onpointerdown=e=>{down=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId);};
      cv.onpointerup=e=>{if(!down)return;const dx=e.clientX-down[0],dy=e.clientY-down[1];down=null;if(Math.max(Math.abs(dx),Math.abs(dy))<18)return;lineMove(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));};
      root.querySelector('#r2048_reset').onclick=()=>{flushScore();ctx.clear_state();reset((Date.now()^(ctx.player_id*2654435761))>>>0);ctx.send({t:'progress',id:ctx.player_id,score:0,tile:Math.max(...board)});};
      ctx.on_seed(s=>reset(s));
      ctx.on_msg(p=>{if(p.t==='progress'){theirScore[p.id]=p.score;draw();} else if(p.t==='winner'){over=true;hint.textContent=`${(ctx.players||[]).find(q=>q.player_id===p.id)?.user||'A player'} reached 2048!`;ctx.set_status('2048 race complete');}});
      window.addEventListener('keydown',key);
      if(ctx.saved_state?.board?.length===16){board=ctx.saved_state.board;score=ctx.saved_state.score||0;moves=ctx.saved_state.moves||0;seed=ctx.saved_state.seed||seed;rng=(seed+ctx.player_id)>>>0;draw();}
      else reset(seed);
      stop=()=>{flushScore();window.removeEventListener('keydown',key);};
    },
    unmount(){if(stop){stop();stop=null;}}
  };
})();
