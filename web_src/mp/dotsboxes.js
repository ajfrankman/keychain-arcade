(() => {
  'use strict';
  let stop = null;
  window.arcade_mp_games.dotsboxes = {
    mount(root, ctx) {
      root.innerHTML=`<div style="width:min(94vw,600px,calc(100dvh - 210px));text-align:center">
        <div id="db_score" style="font-weight:800;margin:4px 0 8px"></div>
        <canvas id="db_board" width="440" height="440" style="width:100%;aspect-ratio:1;background:#101827;border:2px solid #334155;border-radius:14px;touch-action:none"></canvas>
        <div id="db_hint" style="min-height:26px;color:#fbbf24;font-weight:600;margin:8px"></div>
        <div style="font-size:12px;color:#93a3c7">Tap a line between dots. Complete a box to score and keep your turn.</div>
      </div>`;
      const cv=root.querySelector('#db_board'),g=cv.getContext('2d'),hint=root.querySelector('#db_hint'), scoreEl=root.querySelector('#db_score');
      const players=(ctx.players||[]).slice().sort((a,b)=>a.player_id-b.player_id);
      let h,v,boxes,score,current=1,done=false;
      const color=id=>['','#38bdf8','#fb7185','#a3e635','#c084fc','#fbbf24','#2dd4bf'][id]||'#e2e8f0';
      const pname=id=>(players.find(p=>p.player_id===id)?.user||players.find(p=>p.player_id===id)?.name||`P${id}`);
      function reset(){h=Array.from({length:5},()=>Array(4).fill(0));v=Array.from({length:4},()=>Array(5).fill(0));boxes=Array.from({length:4},()=>Array(4).fill(0));score={};players.forEach(p=>score[p.player_id]=0);current=1;done=false;draw();}
      function draw(){
        g.clearRect(0,0,440,440);g.fillStyle='#101827';g.fillRect(0,0,440,440);
        const pad=40,step=90;
        for(let y=0;y<4;y++)for(let x=0;x<4;x++)if(boxes[y][x]){g.fillStyle=color(boxes[y][x])+'55';g.fillRect(pad+x*step+7,pad+y*step+7,step-14,step-14);g.fillStyle=color(boxes[y][x]);g.font='800 16px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(pname(boxes[y][x]).slice(0,7),pad+(x+.5)*step,pad+(y+.5)*step);}
        g.lineWidth=2;g.strokeStyle='rgba(148,163,184,0.22)';
        for(let y=0;y<5;y++)for(let x=0;x<4;x++)if(!h[y][x]){g.beginPath();g.moveTo(pad+x*step,pad+y*step);g.lineTo(pad+(x+1)*step,pad+y*step);g.stroke();}
        for(let y=0;y<4;y++)for(let x=0;x<5;x++)if(!v[y][x]){g.beginPath();g.moveTo(pad+x*step,pad+y*step);g.lineTo(pad+x*step,pad+(y+1)*step);g.stroke();}
        g.lineWidth=8;g.lineCap='round';
        for(let y=0;y<5;y++)for(let x=0;x<4;x++)if(h[y][x]){g.strokeStyle=color(h[y][x]);g.beginPath();g.moveTo(pad+x*step,pad+y*step);g.lineTo(pad+(x+1)*step,pad+y*step);g.stroke();}
        for(let y=0;y<4;y++)for(let x=0;x<5;x++)if(v[y][x]){g.strokeStyle=color(v[y][x]);g.beginPath();g.moveTo(pad+x*step,pad+y*step);g.lineTo(pad+x*step,pad+(y+1)*step);g.stroke();}
        g.fillStyle='#e2e8f0';for(let y=0;y<5;y++)for(let x=0;x<5;x++){g.beginPath();g.arc(pad+x*step,pad+y*step,8,0,Math.PI*2);g.fill();}
        scoreEl.innerHTML=players.map(p=>`<span style="color:${color(p.player_id)}">${p.user||p.name}: ${score[p.player_id]||0}</span>`).join(' &nbsp;·&nbsp; ');
        hint.textContent=done?'Game over — most boxes wins.':`${pname(current)}'s turn${current===ctx.player_id?' — tap a line':' — waiting...'}`;
      }
      function applyMove(axis,y,x,id,broadcast){
        if(done||id!==current)return;
        if((axis==='h'?h[y][x]:v[y][x]))return;
        (axis==='h'?h:v)[y][x]=id;
        let claimed=0;
        const check=(by,bx)=>{if(!boxes[by][bx]&&h[by][bx]&&h[by+1][bx]&&v[by][bx]&&v[by][bx+1]){boxes[by][bx]=id;score[id]=(score[id]||0)+1;claimed++;}};
        if(axis==='h'){if(y>0)check(y-1,x);if(y<4)check(y,x);}else{if(x>0)check(y,x-1);if(x<4)check(y,x);}
        if(!claimed)current=players.find(p=>p.player_id>current)?.player_id||players[0]?.player_id||1;
        done=boxes.flat().every(Boolean);
        if(broadcast)ctx.send({t:'edge',axis,y,x,id});
        ctx.save_state({h,v,boxes,score,current,done});
        if(done){const high=Math.max(...Object.values(score));const winners=Object.keys(score).filter(k=>score[k]===high);ctx.set_status(winners.length>1?'Dots & Boxes draw':`${pname(+winners[0])} wins Dots & Boxes`);if(score[ctx.player_id]>0&&ctx.submit_score)ctx.submit_score(score[ctx.player_id],`${score[ctx.player_id]} boxes`);}
        draw();
      }
      function segDist(px,py,x1,y1,x2,y2){
        const dx=x2-x1,dy=y2-y1,t=Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/(dx*dx+dy*dy)));
        return Math.hypot(px-(x1+t*dx),py-(y1+t*dy));
      }
      function tap(e){
        if(done||(ctx.mode==='ws'&&ctx.player_id!==current))return;
        const r=cv.getBoundingClientRect(),px=(e.clientX-r.left)*440/r.width,py=(e.clientY-r.top)*440/r.height,pad=40,step=90;
        let best=null,bestD=32;
        for(let y=0;y<5;y++)for(let x=0;x<4;x++){
          if(h[y][x])continue;
          const d=segDist(px,py,pad+x*step,pad+y*step,pad+(x+1)*step,pad+y*step);
          if(d<bestD){bestD=d;best={axis:'h',y,x};}
        }
        for(let y=0;y<4;y++)for(let x=0;x<5;x++){
          if(v[y][x])continue;
          const d=segDist(px,py,pad+x*step,pad+y*step,pad+x*step,pad+(y+1)*step);
          if(d<bestD){bestD=d;best={axis:'v',y,x};}
        }
        if(best)applyMove(best.axis,best.y,best.x,ctx.player_id,true);
      }
      cv.addEventListener('pointerdown',tap);
      ctx.on_msg(p=>{if(p.t==='edge')applyMove(p.axis,p.y,p.x,p.id,false);});
      if(ctx.saved_state?.h){({h,v,boxes,score,current,done}=ctx.saved_state);draw();}else reset();
      stop=()=>cv.removeEventListener('pointerdown',tap);
    },
    unmount(){if(stop){stop();stop=null;}}
  };
})();
