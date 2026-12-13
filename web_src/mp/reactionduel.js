(() => {
  'use strict';
  let stop = null;
  window.arcade_mp_games.reactionduel = {
    mount(root,ctx) {
      root.innerHTML=`<div style="width:min(92vw,520px);text-align:center">
        <div id="rd_players" style="font-weight:800;margin:4px 0 14px"></div>
        <button id="rd_tap" style="width:min(78vw,360px,48dvh);height:min(78vw,360px,48dvh);border-radius:50%;border:5px solid #475569;background:#1e293b;color:#e2e8f0;font-size:28px;font-weight:900;touch-action:manipulation">WAIT</button>
        <div id="rd_hint" style="min-height:44px;color:#fbbf24;font-weight:700;margin:14px"></div>
        <button id="rd_again" class="primary hidden" style="padding:10px 22px;margin-bottom:8px">Try Again</button>
        <div style="font-size:12px;color:#93a3c7">Do not tap before DRAW. Fastest valid tap wins.</div>
      </div>`;
      const btn=root.querySelector('#rd_tap'),againBtn=root.querySelector('#rd_again'),players=(ctx.players||[{player_id:1,user:ctx.p1_user}]).slice().sort((a,b)=>a.player_id-b.player_id),hint=root.querySelector('#rd_hint'),score=root.querySelector('#rd_players');
      const name=id=>players.find(p=>p.player_id===id)?.user||players.find(p=>p.player_id===id)?.name||`P${id}`;
      let drawn=false,tapped=false,done=false,start=0,revealTimer=0,drawTimer=0;
      const results={};
      score.textContent=players.map(p=>`P${p.player_id} · ${name(p.player_id)}`).join('   ·   ');
      function signal(){
        if(drawn||done)return;
        drawn=true;start=performance.now();btn.textContent='DRAW!';btn.style.background='#16a34a';btn.style.borderColor='#4ade80';btn.style.color='#fff';hint.textContent='TAP NOW!';
        revealTimer=setTimeout(reveal,3500);
      }
      function reveal(){
        if(done)return;done=true;
        const valid=Object.entries(results).filter(([,ms])=>Number.isFinite(ms)).sort((a,b)=>a[1]-b[1]);
        const winner=valid[0];
        if(winner){hint.textContent=ctx.mode==='solo'?`Reaction time: ${Math.round(winner[1])} ms!`:`${name(+winner[0])} wins in ${Math.round(winner[1])} ms!`;ctx.set_status(`${Math.round(winner[1])} ms`);}
        else{hint.textContent='False start — no valid reaction.';ctx.set_status('Reaction Duel ended');}
        btn.disabled=true;
        if(ctx.mode!=='ws'||ctx.player_id===1)againBtn.classList.remove('hidden');
      }
      function checkAllDone(){
        if(!done&&players.length>0&&players.every(p=>Object.prototype.hasOwnProperty.call(results,p.player_id)))reveal();
      }
      function drawSignal(){signal();if(ctx.player_id===1)ctx.send({t:'draw'});}
      const seed=(ctx.seed||1)>>>0,delay=2400+(Math.imul(seed,1103515245)>>>0)%3600;
      hint.textContent='Get ready... the signal can come at any moment.';
      drawTimer=setTimeout(drawSignal,delay);
      btn.onclick=()=>{
        if(tapped||done)return;tapped=true;
        if(!drawn){results[ctx.player_id]=Infinity;btn.textContent='TOO SOON';btn.style.background='#991b1b';hint.textContent='False start!';ctx.send({t:'early',id:ctx.player_id});checkAllDone();return;}
        const ms=Math.max(1,Math.round(performance.now()-start));results[ctx.player_id]=ms;btn.disabled=true;btn.textContent=`${ms} ms`;
        if(ctx.submit_score)ctx.submit_score(ms,`${ms} ms`);
        hint.textContent=`Your time: ${ms} ms`;ctx.send({t:'tap',id:ctx.player_id,ms});
        checkAllDone();
      };
      againBtn.onclick=()=>ctx.request_new_seed();
      ctx.on_seed(s=>{clearTimeout(drawTimer);clearTimeout(revealTimer);drawn=false;tapped=false;done=false;Object.keys(results).forEach(k=>delete results[k]);btn.disabled=false;btn.textContent='WAIT';btn.style.background='#1e293b';btn.style.borderColor='#475569';btn.style.color='#e2e8f0';againBtn.classList.add('hidden');hint.textContent='Get ready... the signal can come at any moment.';const d=2400+(Math.imul((s||1)>>>0,1103515245)>>>0)%3600;drawTimer=setTimeout(drawSignal,d);});
      ctx.on_msg(p=>{
        if(p.t==='draw')signal();
        else if(p.t==='tap'){results[p.id]=p.ms;checkAllDone();}
        else if(p.t==='early'){results[p.id]=Infinity;checkAllDone();}
      });
      stop=()=>{clearTimeout(drawTimer);clearTimeout(revealTimer);};
    },
    unmount(){if(stop){stop();stop=null;}}
  };
})();
