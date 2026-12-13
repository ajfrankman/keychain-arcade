(() => {
  'use strict';
  let stop = null;
  window.arcade_mp_games.mastermind = {
    mount(root, ctx) {
      const colors=['#ef4444','#3b82f6','#22c55e','#facc15','#a855f7','#f97316'];
      const names=['Red','Blue','Green','Yellow','Purple','Orange'];
      root.innerHTML=`<div style="width:min(94vw,540px);text-align:center">
        <div id="mm_title" style="font-weight:800;margin:4px 0 8px"></div>
        <div id="mm_setup" class="hidden" style="padding:12px;background:#131a2b;border:1px solid #2b385c;border-radius:12px;margin-bottom:10px">
          <div style="font-weight:700;margin-bottom:8px">Choose a secret 4-color code</div><div id="mm_secret" style="display:flex;justify-content:center;gap:8px;margin:10px"></div>
          <button id="mm_start" class="primary" style="padding:9px 18px">Set Code</button>
        </div>
        <div id="mm_history" style="display:grid;gap:6px;margin:10px 0;max-height:42vh;overflow:auto"></div>
        <div id="mm_guess" class="hidden" style="padding:12px;background:#131a2b;border:1px solid #2b385c;border-radius:12px">
          <div id="mm_turn" style="margin-bottom:8px;color:#fbbf24;font-weight:600"></div>
          <div id="mm_pick" style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap"></div>
          <button id="mm_submit" class="ok" style="margin-top:12px;padding:9px 22px">Submit Guess</button>
        </div>
        <div id="mm_hint" style="min-height:24px;color:#93a3c7;margin-top:8px"></div>
        <div style="font-size:12px;color:#93a3c7">10 shared guesses. Red pegs are exact; white pegs are right color, wrong spot.</div>
      </div>`;
      const setup=root.querySelector('#mm_setup'), secretEl=root.querySelector('#mm_secret'), history=root.querySelector('#mm_history'), guessBox=root.querySelector('#mm_guess'), pick=root.querySelector('#mm_pick'), hint=root.querySelector('#mm_hint'), turnEl=root.querySelector('#mm_turn');
      const host=ctx.player_id===1;
      let secret=ctx.host&&ctx.saved_state?.secret?.length===4?ctx.saved_state.secret:Array.from({length:4},()=>Math.floor((ctx.seed||1)%colors.length));
      let draft=[0,1,2,3], started=!!ctx.saved_state?.started, pending=false, guesses=ctx.saved_state?.guesses||0, finished=false;
      function chip(ix,small=false){return `<span style="display:inline-block;width:${small?18:32}px;height:${small?18:32}px;border-radius:50%;background:${colors[ix]};border:2px solid #fff;box-shadow:0 2px 6px #0008"></span>`;}
      function setupUi(){
        setup.classList.toggle('hidden',!host||started);
        if(host&&!started){secretEl.innerHTML=secret.map((c,i)=>`<button data-secret="${i}" style="width:44px;height:44px;border-radius:50%;background:${colors[c]};border:2px solid #fff;padding:0"></button>`).join('');secretEl.querySelectorAll('button').forEach(b=>b.onclick=()=>{const i=+b.dataset.secret;secret[i]=(secret[i]+1)%colors.length;setupUi();});}
        guessBox.classList.toggle('hidden',!started||host||finished);
        root.querySelector('#mm_title').textContent=host?'Set the secret, then watch the room crack it':'Mastermind · shared room guesses';
        turnEl.textContent=`Guess ${Math.min(guesses+1,10)} of 10`;
        pick.innerHTML=draft.map((c,i)=>`<button data-draft="${i}" style="width:42px;height:42px;border-radius:50%;background:${colors[c]};border:2px solid #fff;padding:0"></button>`).join('');
        pick.querySelectorAll('button').forEach(b=>b.onclick=()=>{const i=+b.dataset.draft;draft[i]=(draft[i]+1)%colors.length;setupUi();});
        root.querySelector('#mm_submit').disabled=pending||finished;
        hint.textContent=!started?'Waiting for the host to set the code.':finished?'Code cracked or guesses used.':pending?'Guess sent — waiting for result.':'Tap each peg to choose a color.';
      }
      function addResult(colorsIn,exact,misplaced,from){
        guesses++;
        const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-radius:9px;background:#192238;border:1px solid #2b385c';
        row.innerHTML=`<span style="color:#93a3c7;font-size:12px;width:62px">${from===1?'Host':`P${from}`} · ${guesses}</span><span style="display:flex;gap:5px">${colorsIn.map(c=>chip(c,true)).join('')}</span><span style="font-size:12px;color:#e2e8f0;min-width:76px">${exact} exact · ${misplaced} close</span>`;
        history.appendChild(row);history.scrollTop=history.scrollHeight;
        pending=false;
        if(exact===4){finished=true;hint.textContent=`Code cracked in ${guesses} ${guesses===1?'guess':'guesses'}!`;ctx.set_status('Mastermind code cracked');if(!host&&ctx.submit_score)ctx.submit_score(guesses,`${guesses}/10 guesses`);}
        else if(guesses>=10){finished=true;hint.textContent='No guesses left — the code remains secret.';ctx.set_status('Mastermind guesses used');}
        ctx.save_state({started,guesses,...(host?{secret}: {})});
        setupUi();
      }
      root.querySelector('#mm_start').onclick=()=>{if(!host||started)return;started=true;ctx.save_state({secret,started,guesses});ctx.send({t:'ready'});setupUi();};
      root.querySelector('#mm_submit').onclick=()=>{
        if(!started||host||pending||finished)return;
        pending=true;ctx.send({t:'guess',colors:draft.slice(),from:ctx.player_id});setupUi();
      };
      ctx.on_msg(p=>{
        if(p.t==='ready'){started=true;ctx.save_state({started,guesses});setupUi();}
        else if(p.t==='guess'&&host&&started&&!finished){
          const a=p.colors||[];if(a.length!==4)return;
          let exact=0,counts=Array(colors.length).fill(0),submitted=Array(colors.length).fill(0);
          for(let i=0;i<4;i++){if(a[i]===secret[i])exact++;else{counts[secret[i]]++;submitted[a[i]]++;}}
          let misplaced=0;counts.forEach((n,i)=>misplaced+=Math.min(n,submitted[i]));
          addResult(a,exact,misplaced,p.from||2);
          ctx.send({t:'result',colors:a,exact,misplaced,from:p.from||2});
        }else if(p.t==='result'&&!host){addResult(p.colors||[],p.exact||0,p.misplaced||0,p.from||2);}
      });
      setupUi();stop=()=>{};
    },
    unmount(){if(stop){stop();stop=null;}}
  };
})();
