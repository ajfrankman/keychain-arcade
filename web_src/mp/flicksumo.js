(() => {
  'use strict';
  let cleanup_fn=null;
  window.arcade_mp_games.flicksumo={
    mount(root,ctx){
      const size=360,cx=180,cy=180,ring=164,radius=18,win_pts=3;
      const players=(ctx.players||[{player_id:1,user:ctx.p1_user},{player_id:2,user:ctx.p2_user}]).slice(0,6).sort((a,b)=>a.player_id-b.player_id);
      const colors=['#0ea5e9','#f43f5e','#a3e635','#c084fc','#fbbf24','#2dd4bf'];
      root.innerHTML=`<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;max-width:min(95vw,660px)">
        <div id="fs_score" style="font-weight:800;font-size:14px;text-align:center"></div>
        <canvas id="fs_cv" width="${size}" height="${size}" style="width:min(92vw,600px,calc(100dvh - 210px));max-width:100%;aspect-ratio:1;background:#0a0f1d;border:2px solid #2b385c;border-radius:14px;touch-action:none"></canvas>
        <div id="fs_hint" style="font-size:13px;color:#fbbf24;font-weight:600;text-align:center;min-height:20px"></div>
        <button id="fs_lock" class="ok hidden" style="padding:12px 26px;font-size:15px;font-weight:700">Lock Shot</button>
        <button id="fs_next" class="primary hidden" style="padding:12px 26px;font-size:15px;font-weight:700">Next Round</button>
        <div style="font-size:12px;color:#93a3c7">Drag back from your puck to aim. Lock shots simultaneously; stay inside the ring!</div>
      </div>`;
      const cv=root.querySelector('#fs_cv'),g=cv.getContext('2d'),scoreEl=root.querySelector('#fs_score'),hint=root.querySelector('#fs_hint'),lockBtn=root.querySelector('#fs_lock'),nextBtn=root.querySelector('#fs_next');
      const scores=Object.fromEntries(players.map(p=>[p.player_id,0]));
      let pucks=[],vectors={},phase='aim',local_turn=0,aim=null,dragging=false,raf=0,last=0,accum=0,round_timer=0,next_timer=0;
      const name=id=>players.find(p=>p.player_id===id)?.user||players.find(p=>p.player_id===id)?.name||`P${id}`;
      function newRound(){
        clearTimeout(round_timer);clearTimeout(next_timer);vectors={};aim=null;phase='aim';local_turn=0;dragging=false;
        pucks=players.map((p,i)=>{const a=-Math.PI/2+i*Math.PI*2/players.length;return{id:p.player_id,x:cx+Math.cos(a)*72,y:cy+Math.sin(a)*72,vx:0,vy:0,active:true};});
        lockBtn.classList.add('hidden');nextBtn.textContent='Next Round';nextBtn.classList.add('hidden');draw();
      }
      function scoreText(){scoreEl.innerHTML=players.map((p,i)=>`<span style="color:${colors[i]}">${name(p.player_id)}: ${scores[p.player_id]||0}</span>`).join(' &nbsp;·&nbsp; ')+` &nbsp; (First to ${win_pts})`;}
      function draw(){
        g.fillStyle='#0a0f1d';g.fillRect(0,0,size,size);
        g.beginPath();g.arc(cx,cy,ring,0,Math.PI*2);g.fillStyle='#16223b';g.fill();g.lineWidth=5;g.strokeStyle='#fbbf24';g.stroke();
        g.beginPath();g.arc(cx,cy,42,0,Math.PI*2);g.lineWidth=2;g.strokeStyle='rgba(251,191,36,.25)';g.stroke();
        if(phase==='aim'&&aim){const p=pucks.find(x=>x.id===aim.id);if(p){g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x+aim.v[0]*12,p.y+aim.v[1]*12);g.lineWidth=4;g.strokeStyle='#34d399';g.stroke();}}
        pucks.forEach((p,i)=>{if(!p.active)return;g.beginPath();g.arc(p.x,p.y,radius,0,Math.PI*2);g.fillStyle=colors[i];g.fill();g.lineWidth=3;g.strokeStyle='#fff';g.stroke();g.fillStyle='#fff';g.font='bold 11px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(`P${p.id}`,p.x,p.y);});
        scoreText();
        if(phase==='sim')hint.textContent='CLASH! Stay in the ring!';
        else if(phase==='done')hint.textContent='Match over — tap Leave to return.';
        else if(phase==='round_end')hint.textContent='Round complete.';
        else if(ctx.mode==='local')hint.textContent=`${name(players[local_turn]?.player_id)}: drag back and lock your shot`;
        else{const me=pucks.find(x=>x.id===ctx.player_id);hint.textContent=!me?.active?'Eliminated this round — watching remaining pucks...':vectors[ctx.player_id]?'Shot locked — waiting for everyone...':'Drag back from your puck to aim, then Lock Shot';}
      }
      function beginSim(){
        if(phase!=='aim'||pucks.some(p=>p.active&&!vectors[p.id]))return;
        phase='sim';pucks.forEach(p=>{if(p.active&&vectors[p.id]){p.vx=vectors[p.id][0];p.vy=vectors[p.id][1];}});
        lockBtn.classList.add('hidden');last=0;accum=0;
        if(ctx.mode==='ws')ctx.send({t:'start',vectors});
        draw();
      }
      function lockShot(){
        if(!aim||phase!=='aim')return;
        const id=aim.id,v=aim.v;vectors[id]=v;aim=null;lockBtn.classList.add('hidden');
        if(ctx.mode==='local'){
          do{local_turn++;}while(local_turn<players.length&&!pucks.find(p=>p.id===players[local_turn].player_id)?.active);
          if(local_turn>=players.length)beginSim();else draw();
        }else{
          if(ctx.player_id===1)beginSim();
          ctx.send({t:'lock',id,v});
          draw();
        }
      }
      function setAim(e){
        const p=pucks.find(x=>x.id===aim?.id);if(!p)return;
        const r=cv.getBoundingClientRect(),mx=(e.clientX-r.left)*size/r.width,my=(e.clientY-r.top)*size/r.height;
        let dx=p.x-mx,dy=p.y-my,mag=Math.hypot(dx,dy),max=110;
        if(mag>max){dx*=max/mag;dy*=max/mag;}
        aim.v=[Math.round(dx*.048*100)/100,Math.round(dy*.048*100)/100];lockBtn.classList.remove('hidden');draw();
      }
      cv.onpointerdown=e=>{
        if(phase!=='aim')return;
        const id=ctx.mode==='local'?players[local_turn]?.player_id:ctx.player_id;
        if(!id||vectors[id])return;
        const p=pucks.find(x=>x.id===id);if(!p||!p.active)return;
        cv.setPointerCapture(e.pointerId);aim={id,v:[0,0]};dragging=true;setAim(e);
      };
      cv.onpointermove=e=>{if(dragging)setAim(e);};
      cv.onpointerup=()=>{dragging=false;};
      lockBtn.onclick=lockShot;
      nextBtn.onclick=()=>{
        if(phase==='done'){
          if(ctx.mode==='ws'&&ctx.player_id!==1)return;
          Object.keys(scores).forEach(id=>scores[id]=0);
          if(ctx.mode==='ws')ctx.send({t:'rematch'});
          newRound();
        }else if(ctx.mode==='local')newRound();
      };
      function finishRound(winner,applyScore=true){
        if(phase==='done'||phase==='round_end')return;
        phase='round_end';if(applyScore&&winner)scores[winner]=(scores[winner]||0)+1;
        ctx.save_state({scores});
        const winnerName=winner?name(winner):'No one';
        const done=winner&&scores[winner]>=win_pts;
        ctx.set_status(done?`${winnerName} wins Flick Sumo!`:winner?`${winnerName} wins the round`:'Round draw');
        hint.textContent=done?`${winnerName} WINS THE MATCH!`:winner?`${winnerName} wins this round!`:'Draw round!';
        if(done){phase='done';ctx.clear_state();if(ctx.record_win)ctx.record_win(winnerName);nextBtn.textContent='New Match';if(ctx.mode==='local'||ctx.player_id===1)nextBtn.classList.remove('hidden');}
        else if(ctx.mode==='local'){nextBtn.classList.remove('hidden');}
        else if(ctx.player_id===1){round_timer=setTimeout(()=>{ctx.send({t:'next'});newRound();},1100);}
        draw();
      }
      function step(){
        if(phase!=='sim')return;
        for(let sub=0;sub<4;sub++){
          pucks.forEach(p=>{if(p.active){p.x+=p.vx/4;p.y+=p.vy/4;}});
          for(let i=0;i<pucks.length;i++)for(let j=i+1;j<pucks.length;j++){
            const a=pucks[i],b=pucks[j];if(!a.active||!b.active)continue;
            const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(!d||d>=radius*2)continue;
            const nx=dx/d,ny=dy/d,overlap=(radius*2-d)/2;
            a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;
            const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rv<0){const impulse=-1.1*rv;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;}
          }
        }
        pucks.forEach(p=>{p.vx*=.962;p.vy*=.962;if(Math.hypot(p.x-cx,p.y-cy)>ring)p.active=false;});
        const moving=pucks.some(p=>p.active&&Math.hypot(p.vx,p.vy)>.12),alive=pucks.filter(p=>p.active);
        if(alive.length<=1){
          pucks.forEach(p=>p.vx=p.vy=0);
          const winner=alive.length===1?alive[0].id:0;
          if(ctx.mode==='ws'&&ctx.player_id===1){finishRound(winner);ctx.send({t:'result',winner,scores});}
          else if(ctx.mode==='local')finishRound(winner);
        }else if(!moving){
          pucks.forEach(p=>p.vx=p.vy=0);
          if(ctx.mode==='local'){
            vectors={};aim=null;phase='aim';
            local_turn=players.findIndex(pl=>pucks.find(p=>p.id===pl.player_id)?.active);
            if(local_turn<0)local_turn=0;
            draw();
          }else if(ctx.mode==='ws'&&ctx.player_id===1){
            vectors={};aim=null;phase='aim';
            ctx.send({t:'turn',pucks});
            draw();
          }
        }
      }
      function loop(ts){
        if(!last)last=ts;let dt=Math.min(ts-last,100);last=ts;accum+=dt;
        while(accum>=1000/60){step();accum-=1000/60;}
        if(ctx.mode==='ws'&&ctx.player_id===1&&phase==='sim'&&ts%50<20)ctx.send({t:'state',pucks});
        draw();raf=requestAnimationFrame(loop);
      }
      ctx.on_msg(p=>{
        if(p.t==='lock'){vectors[p.id]=p.v;if(ctx.player_id===1)beginSim();draw();}
        else if(p.t==='start'&&ctx.player_id!==1){vectors=p.vectors||{};phase='sim';pucks.forEach(b=>{const v=vectors[b.id]||[0,0];b.vx=v[0];b.vy=v[1];});draw();}
        else if(p.t==='state'&&ctx.player_id!==1){pucks=p.pucks;draw();}
        else if(p.t==='turn'&&ctx.player_id!==1){pucks=p.pucks;vectors={};aim=null;phase='aim';draw();}
        else if(p.t==='result'&&ctx.player_id!==1){Object.assign(scores,p.scores||{});finishRound(p.winner||0,false);}
        else if(p.t==='next'&&ctx.player_id!==1)newRound();
        else if(p.t==='reset'&&ctx.player_id!==1)newRound();
        else if(p.t==='rematch'&&ctx.player_id!==1){Object.keys(scores).forEach(id=>scores[id]=0);newRound();}
      });
      if(ctx.saved_state?.scores)Object.assign(scores,ctx.saved_state.scores);
      newRound();raf=requestAnimationFrame(loop);
      cleanup_fn=()=>{clearTimeout(round_timer);clearTimeout(next_timer);cancelAnimationFrame(raf);};
    },
    unmount(){if(cleanup_fn){cleanup_fn();cleanup_fn=null;}}
  };
})();
