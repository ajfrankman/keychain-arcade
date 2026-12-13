(() => {
  'use strict';
  let cleanup_fn = null;
  window.arcade_mp_games.tron = {
    mount(root, ctx) {
      const cols=48,rows=36,cell=10,start_tick_ms=135,min_tick_ms=46;
      const dirs={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0]},opposite={U:'D',D:'U',L:'R',R:'L'};
      const colors=['#0ea5e9','#f43f5e','#a3e635','#c084fc','#fbbf24','#2dd4bf'];
      const players=(ctx.players||[{player_id:1,user:ctx.p1_user},{player_id:2,user:ctx.p2_user}]).slice(0,6).sort((a,b)=>a.player_id-b.player_id);
      root.innerHTML=`<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;max-width:min(96vw,960px)">
        <div id="tr_score" style="font-weight:700;font-size:14px"></div>
        <canvas id="tr_cv" width="${cols*cell}" height="${rows*cell}" style="width:min(94vw,900px,calc((100dvh - 240px) * 4 / 3));max-width:100%;aspect-ratio:4/3;background:#050814;border:2px solid #2b385c;border-radius:8px;touch-action:none"></canvas>
        <div id="tr_msg" style="font-weight:700;color:#fbbf24;min-height:20px"></div>
        <div style="display:grid;grid-template-columns:repeat(3,62px);grid-template-rows:repeat(2,56px);gap:8px;align-items:center;justify-items:center;margin-top:4px">
          <div></div><button data-d="U" style="width:62px;height:56px;font-size:24px;font-weight:800">&uarr;</button><div></div>
          <button data-d="L" style="width:62px;height:56px;font-size:24px;font-weight:800">&larr;</button><button data-d="D" style="width:62px;height:56px;font-size:24px;font-weight:800">&darr;</button><button data-d="R" style="width:62px;height:56px;font-size:24px;font-weight:800">&rarr;</button>
        </div>
        <button id="tr_rematch" class="primary hidden" style="padding:12px 26px;font-size:15px;font-weight:700">Next Round</button>
        <div style="font-size:12px;color:#93a3c7">${ctx.mode==='local'?'P1: WASD | P2: Arrows':'Swipe canvas, use D-pad, or Arrows/WASD'}</div>
      </div>`;
      const cv=root.querySelector('#tr_cv'),g=cv.getContext('2d'),scoreEl=root.querySelector('#tr_score'),msgEl=root.querySelector('#tr_msg'),rem=root.querySelector('#tr_rematch');
      const scores=Object.fromEntries(players.map(p=>[p.player_id,0]));
      let grid=[],bikes=[],running=false,tick_ms=start_tick_ms,timer=0;
      const name=id=>players.find(p=>p.player_id===id)?.user||players.find(p=>p.player_id===id)?.name||`P${id}`;
      const bike_colors=id=>colors[(id-1)%colors.length];
      function update_score(){
        const score=players.map(p=>`<span style="color:${bike_colors(p.player_id)}">${name(p.player_id)}: ${scores[p.player_id]||0}</span>`).join(' &nbsp;·&nbsp; ');
        scoreEl.innerHTML=`${score} &nbsp;·&nbsp; <span style="color:#93a3c7">${(start_tick_ms/tick_ms).toFixed(1)}x</span>`;
      }
      function draw(){
        g.fillStyle='#050814';g.fillRect(0,0,cv.width,cv.height);g.strokeStyle='rgba(59,130,246,0.08)';
        for(let x=0;x<=cols;x+=4){g.beginPath();g.moveTo(x*cell,0);g.lineTo(x*cell,cv.height);g.stroke();}
        for(let y=0;y<=rows;y+=4){g.beginPath();g.moveTo(0,y*cell);g.lineTo(cv.width,y*cell);g.stroke();}
        for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const id=grid[y][x];if(id){g.fillStyle=bike_colors(id);g.fillRect(x*cell+1,y*cell+1,cell-2,cell-2);}}
        bikes.forEach(b=>{if(!b.alive)return;g.fillStyle='#fff';g.fillRect(b.x*cell,b.y*cell,cell,cell);});
      }
      function schedule(){clearTimeout(timer);if(running&&(ctx.mode==='local'||ctx.player_id===1))timer=setTimeout(step_host,tick_ms);}
      function init_round(){
        clearTimeout(timer);grid=Array.from({length:rows},()=>new Uint8Array(cols));
        const starts=[
          {x:8,y:18,d:'R'},{x:cols-9,y:18,d:'L'},
          {x:24,y:5,d:'D'},{x:24,y:rows-6,d:'U'},
          {x:8,y:5,d:'R'},{x:cols-9,y:rows-6,d:'L'}
        ];
        bikes=players.map((p,i)=>({...starts[i],id:p.player_id,next_d:starts[i].d,alive:true}));
        bikes.forEach(b=>{grid[b.y][b.x]=b.id;});
        tick_ms=start_tick_ms;running=true;msgEl.textContent='';rem.classList.add('hidden');update_score();draw();schedule();
      }
      function set_dir(id,d){const b=bikes.find(p=>p.id===id);if(b&&b.alive&&d!==opposite[b.d])b.next_d=d;}
      function finish_round(winner){
        running=false;clearTimeout(timer);update_score();
        msgEl.textContent=winner?`${name(winner)} wins the round!`:'All cycles crashed — draw!';
        ctx.set_status(winner?`${name(winner)} wins Tron`:'Tron round drawn');
        if(winner&&ctx.record_win)ctx.record_win(name(winner));
        rem.classList.remove('hidden');draw();
      }
      function step_host(){
        if(!running)return;
        const moves=[];
        bikes.forEach(b=>{
          if(!b.alive)return;b.d=b.next_d;
          const [dx,dy]=dirs[b.d];moves.push({b,x:b.x+dx,y:b.y+dy,dead:b.x+dx<0||b.x+dx>=cols||b.y+dy<0||b.y+dy>=rows});
        });
        for(let i=0;i<moves.length;i++)for(let j=i+1;j<moves.length;j++)if(moves[i].x===moves[j].x&&moves[i].y===moves[j].y){moves[i].dead=true;moves[j].dead=true;}
        moves.forEach(m=>{if(!m.dead&&grid[m.y][m.x])m.dead=true;});
        moves.forEach(m=>{if(m.dead)m.b.alive=false;else{m.b.x=m.x;m.b.y=m.y;grid[m.y][m.x]=m.b.id;}});
        const alive=bikes.filter(b=>b.alive);let winner=null;
        if(alive.length<=1){winner=alive[0]?.id||0;if(winner)scores[winner]=(scores[winner]||0)+1;running=false;}
        else tick_ms=Math.max(min_tick_ms,tick_ms-1.1);
        if(ctx.mode==='ws')ctx.send({t:'tick',bikes:bikes.map(b=>[b.id,b.x,b.y,b.d,b.alive]),scores,winner,tm:Math.round(tick_ms)});
        if(winner!==null)finish_round(winner);else{update_score();draw();schedule();}
      }
      function send_dir(d){
        if(ctx.mode==='local'){set_dir(ctx.player_id,d);return;}
        if(ctx.player_id===1)set_dir(1,d);
        else ctx.send({t:'dir',id:ctx.player_id,d});
      }
      root.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>send_dir(b.dataset.d));
      let touch=null;
      cv.onpointerdown=e=>{touch=[e.clientX,e.clientY];};
      cv.onpointerup=e=>{if(!touch)return;const dx=e.clientX-touch[0],dy=e.clientY-touch[1];touch=null;if(Math.hypot(dx,dy)<16)return;send_dir(Math.abs(dx)>Math.abs(dy)?(dx>0?'R':'L'):(dy>0?'D':'U'));};
      function on_keydown(e){
        const wasd={KeyW:'U',KeyS:'D',KeyA:'L',KeyD:'R'}[e.code],arrows={ArrowUp:'U',ArrowDown:'D',ArrowLeft:'L',ArrowRight:'R'}[e.code];
        if(ctx.mode==='local'){if(wasd){e.preventDefault();set_dir(1,wasd);}if(arrows){e.preventDefault();set_dir(2,arrows);}}
        else{const d=wasd||arrows;if(d){e.preventDefault();send_dir(d);}}
      }
      window.addEventListener('keydown',on_keydown);
      rem.onclick=()=>{if(ctx.mode==='ws')ctx.send({t:'reset'});init_round();};
      ctx.on_msg(p=>{
        if(p.t==='dir'&&ctx.player_id===1)set_dir(p.id||2,p.d);
        else if(p.t==='tick'&&ctx.player_id!==1){
          p.bikes.forEach(item=>{const b=bikes.find(q=>q.id===item[0]);if(!b)return;[b.id,b.x,b.y,b.d,b.alive]=item;if(b.alive&&grid[b.y])grid[b.y][b.x]=b.id;});
          Object.assign(scores,p.scores||{});if(p.tm)tick_ms=p.tm;
          if(p.winner!==null&&p.winner!==undefined)finish_round(p.winner);else{update_score();draw();}
        }else if(p.t==='reset')init_round();
      });
      init_round();
      cleanup_fn=()=>{clearTimeout(timer);window.removeEventListener('keydown',on_keydown);};
    },
    unmount(){if(cleanup_fn){cleanup_fn();cleanup_fn=null;}}
  };
})();
