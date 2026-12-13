(() => {
  'use strict';
  let stop = null;
  window.arcade_mp_games.slingshotgolf = {
    mount(root,ctx) {
      root.innerHTML=`<div style="width:min(94vw,540px);text-align:center">
        <div id="sg_score" style="font-weight:800;margin:4px 0 8px"></div>
        <canvas id="sg_cv" width="360" height="500" style="width:min(92vw,500px,calc((100dvh - 180px) * 360 / 500));max-width:100%;aspect-ratio:360/500;background:#14261e;border:2px solid #2b385c;border-radius:14px;touch-action:none"></canvas>
        <div id="sg_hint" style="min-height:26px;color:#fbbf24;font-weight:600;margin:8px"></div>
        <button id="sg_new" class="primary hidden" style="padding:9px 20px;margin-bottom:6px">New Course</button>
        <div style="font-size:12px;color:#93a3c7">Drag back from the active ball and release. Fewest strokes wins.</div>
      </div>`;
      const cv=root.querySelector('#sg_cv'),g=cv.getContext('2d'),scoreEl=root.querySelector('#sg_score'),hint=root.querySelector('#sg_hint'),newBtn=root.querySelector('#sg_new');
      const players=(ctx.players||[{player_id:1,user:ctx.p1_user}]).slice().sort((a,b)=>a.player_id-b.player_id);
      let rng=(ctx.seed||1)>>>0, obstacles=[];
      function rand(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;}
      for(let i=0;i<5;i++){const y=120+i*58;obstacles.push({x:60+rand()*200,y,w:70+rand()*45,h:12});}
      const start={x:180,y:455},hole={x:180,y:50};
      let balls={},strokes={},current=players[0]?.player_id||1,phase='aim',drag=null,raf=0,prev=0,accum=0,advTimer=0;
      players.forEach(p=>{balls[p.player_id]={x:start.x,y:start.y,vx:0,vy:0,done:false};strokes[p.player_id]=0;});
      const name=id=>players.find(p=>p.player_id===id)?.user||players.find(p=>p.player_id===id)?.name||`P${id}`;
      function scores(){scoreEl.innerHTML=players.map(p=>`<span style="color:${p.player_id===current?'#fbbf24':'#e2e8f0'}">${name(p.player_id)}: ${strokes[p.player_id]}${balls[p.player_id].done?' ✓':''}</span>`).join(' &nbsp;·&nbsp; ');}
      function save(){ctx.save_state({strokes,balls,current});}
      function draw(){
        g.fillStyle='#153326';g.fillRect(0,0,360,500);
        g.fillStyle='#1f5137';g.fillRect(20,18,320,464);
        g.fillStyle='#a3e635';g.beginPath();g.arc(hole.x,hole.y,17,0,Math.PI*2);g.fill();g.fillStyle='#0b0f1a';g.beginPath();g.arc(hole.x,hole.y,9,0,Math.PI*2);g.fill();
        g.fillStyle='#c08457';obstacles.forEach(o=>{g.fillRect(o.x,o.y,o.w,o.h);});
        players.forEach((p,i)=>{const b=balls[p.player_id];g.beginPath();g.arc(b.x,b.y,10,0,Math.PI*2);g.fillStyle=['#38bdf8','#fb7185','#facc15','#a78bfa','#34d399','#f97316'][i%6];g.fill();g.lineWidth=2;g.strokeStyle='#fff';g.stroke();});
        if(drag&&phase==='aim'){const b=balls[current];g.beginPath();g.moveTo(b.x,b.y);g.lineTo(drag.x,drag.y);g.strokeStyle='#fff';g.lineWidth=3;g.stroke();}
        scores();
        hint.textContent=phase==='done'?'Course complete — lowest stroke count wins.':phase==='sim'?`${name(current)}'s shot...`:current===ctx.player_id?`${name(current)}: drag back and release`:`${name(current)} is taking a shot`;
      }
      function advance(){
        clearTimeout(advTimer);
        const unfinished=players.filter(p=>!balls[p.player_id].done);
        if(!unfinished.length){
          phase='done';
          const low=Math.min(...players.map(p=>strokes[p.player_id]));
          const winner=players.filter(p=>strokes[p.player_id]===low).map(p=>name(p.player_id)).join(' & ');
          ctx.set_status(`${winner}: ${low} ${low===1?'stroke':'strokes'}`);
          newBtn.classList.remove('hidden');
          save();
          draw();
          return;
        }
        const idx=unfinished.findIndex(p=>p.player_id>current);
        current=(unfinished[idx>=0?idx:0]).player_id;
        phase='aim';
        save();
        draw();
      }
      function shoot(id,vx,vy,broadcast){
        if(phase!=='aim'||id!==current)return;
        const b=balls[id];b.vx=vx;b.vy=vy;strokes[id]++;phase='sim';drag=null;
        if(broadcast)ctx.send({t:'shot',id,vx,vy});
        draw();
      }
      function stepPhysics(){
        if(phase!=='sim')return;
        const b=balls[current],steps=2;
        for(let i=0;i<steps;i++){
          b.x+=b.vx/steps;b.y+=b.vy/steps;
          if(b.x<30||b.x>330){b.vx*=-.75;b.x=Math.max(30,Math.min(330,b.x));}
          if(b.y<28||b.y>472){b.vy*=-.75;b.y=Math.max(28,Math.min(472,b.y));}
          for(const o of obstacles)if(b.x>o.x-10&&b.x<o.x+o.w+10&&b.y>o.y-10&&b.y<o.y+o.h+10){b.vy*=-.8;b.y+=b.vy>0?5:-5;}
          b.vx*=.992;b.vy*=.992;
        }
        const sunk=Math.hypot(b.x-hole.x,b.y-hole.y)<17&&Math.hypot(b.vx,b.vy)<3;
        const stopped=Math.hypot(b.vx,b.vy)<.12;
        if(sunk||stopped){
          if(ctx.mode==='ws'&&current!==ctx.player_id){b.vx=b.vy=0;return;}
          if(sunk){b.x=hole.x;b.y=hole.y;b.vx=b.vy=0;b.done=true;if(current===ctx.player_id&&ctx.submit_score)ctx.submit_score(strokes[current],`${strokes[current]} ${strokes[current]===1?'stroke':'strokes'}`);}
          else{b.vx=b.vy=0;}
          phase='pause';save();
          if(ctx.mode==='ws')ctx.send({t:'settled',id:current,x:b.x,y:b.y,done:b.done,strokes:strokes[current]});
          advTimer=setTimeout(advance,sunk?500:400);
        }
      }
      cv.onpointerdown=e=>{if(phase!=='aim'||ctx.player_id!==current)return;cv.setPointerCapture(e.pointerId);const r=cv.getBoundingClientRect();drag={x:(e.clientX-r.left)*360/r.width,y:(e.clientY-r.top)*500/r.height};};
      cv.onpointermove=e=>{if(!drag)return;const r=cv.getBoundingClientRect();drag={x:(e.clientX-r.left)*360/r.width,y:(e.clientY-r.top)*500/r.height};draw();};
      cv.onpointerup=e=>{if(!drag)return;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*360/r.width,y=(e.clientY-r.top)*500/r.height,b=balls[current];const dx=b.x-x,dy=b.y-y,mag=Math.min(12,Math.hypot(dx,dy)*.055);if(mag>.25)shoot(current,dx/Math.hypot(dx,dy)*mag,dy/Math.hypot(dx,dy)*mag,true);else{drag=null;draw();}};
      newBtn.onclick=()=>{ctx.clear_state();ctx.request_new_seed();};
      ctx.on_seed(s=>{clearTimeout(advTimer);rng=(s||1)>>>0;obstacles=[];for(let i=0;i<5;i++){const y=120+i*58;obstacles.push({x:60+rand()*200,y,w:70+rand()*45,h:12});}players.forEach(p=>{balls[p.player_id]={x:start.x,y:start.y,vx:0,vy:0,done:false};strokes[p.player_id]=0;});current=players[0]?.player_id||1;phase='aim';newBtn.classList.add('hidden');draw();});
      ctx.on_msg(p=>{
        if(p.t==='shot')shoot(p.id,p.vx,p.vy,false);
        else if(p.t==='settled'&&p.id===current){
          const b=balls[p.id];if(b){b.x=p.x;b.y=p.y;b.vx=0;b.vy=0;b.done=!!p.done;}
          if(typeof p.strokes==='number')strokes[p.id]=p.strokes;
          phase='pause';advTimer=setTimeout(advance,p.done?500:400);
        }
      });
      function loop(ts){const dt=Math.min(60,prev?ts-prev:16.67);prev=ts;accum+=dt;while(accum>=1000/60){stepPhysics();accum-=1000/60;}draw();raf=requestAnimationFrame(loop);}
      if(ctx.saved_state?.strokes){Object.assign(strokes,ctx.saved_state.strokes);if(ctx.saved_state.balls)balls=ctx.saved_state.balls;if(ctx.saved_state.current)current=ctx.saved_state.current;}
      raf=requestAnimationFrame(loop);
      stop=()=>{clearTimeout(advTimer);cancelAnimationFrame(raf);};
    },
    unmount(){if(stop){stop();stop=null;}}
  };
})();
