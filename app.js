/* 開店空間模擬器：介面與流程 */
(function(){
'use strict';
var E = SSS, APP = 'shop-space-simulator', PRE_ = 'shopspace.', COUNTER = 'https://visitor-badge.laobi.icu/badge?page_id=m255525.shopspacesimulator', C = E.CAT;
var $ = function(i){ return document.getElementById(i); };
function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function lsGet(k){ try{ return localStorage.getItem(PRE_+k); }catch(e){ return null; } }
function lsSet(k, v){ try{ localStorage.setItem(PRE_+k, v); }catch(e){} }
function lsDel(k){ try{ localStorage.removeItem(PRE_+k); }catch(e){} }
function lsJson(k, d){ try{ var v = JSON.parse(lsGet(k)); return v == null ? d : v; }catch(e){ return d; } }
var nf = function(n){ return Math.round(n).toLocaleString('en-US'); }, cp = function(o){ return JSON.parse(JSON.stringify(o)); };
var ios = /iPad|iPhone|iPod/.test(navigator.userAgent), standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;

/* v1 誤用了開店選址評估的前綴 sss.：只搬走確定是本工具的資料，其他鍵不碰 */
(function(){ try{ var t = localStorage.getItem('sss.state'), o = t && JSON.parse(t); if(!o || !Array.isArray(o.items) || !o.W || !o.D || !o.sim) return; if(!lsGet('state')){ lsSet('state', t); var p = localStorage.getItem('sss.plans'); if(p) lsSet('plans', p); } localStorage.removeItem('sss.state'); localStorage.removeItem('sss.plans'); }catch(e){} })();
/* 狀態 */
var S = E.clean(lsJson('state', null)) || E.preset('cafe'), A = null, Q = null, LOG = [], uid = Date.now();
var plans = (lsJson('plans', []) || []).map(E.clean).filter(Boolean).slice(0, 6), V = {tab:'shop', sel:null, flow:false, heat:false, ck:null, t:0, on:false, sp:1}, undo = [], redo = [];
function save(){ lsSet('state', JSON.stringify(S)); lsSet('plans', JSON.stringify(plans)); }
function item(id){ return S.items.filter(function(i){ return i.id === id; })[0]; }
function push(){ undo.push(JSON.stringify(S)); if(undo.length > 60) undo.shift(); redo = []; }
function jump(a, b){ if(!a.length) return; b.push(JSON.stringify(S)); S = JSON.parse(a.pop()); V.sel = item(V.sel) ? V.sel : null; reload(false); }
var G = null;
try{ var tc = document.createElement('canvas'); if(!(tc.getContext('webgl2'))) throw 0; G = SCN($('cv'), {start:function(){ push(); stopPlay(); }, move:move, end:function(id){ calc(); pick(id, true); }, pick:function(id){ pick(id); }, frame:frame}); }
catch(e){ var ng = document.createElement('div'); ng.className = 'nogl'; ng.innerHTML = '<p><b>這個瀏覽器沒有開啟 3D 功能（WebGL）</b><br>請改用新版 Chrome、Edge 或 Safari，或在瀏覽器設定開啟硬體加速。</p>'; document.querySelector('.stage').appendChild(ng); }

/* 計算 */
var tm = 0;
function simP(mins){ return {rate:S.sim.rate, stay:S.sim.stay, spend:S.sim.spend, wait:S.sim.wait, mins:mins}; }
function calc(soft){ clearTimeout(tm); tm = 0; A = E.analyze(S); Q = E.simStats(S, A, simP(120)); LOG = E.simulate(S, A, simP(120), 7919).log; if(G){ G.result(A); G.flow(V.flow); G.heat(V.heat ? E.heat(S, A, LOG) : null); } drawSum(); drawTabs(); if(!soft || V.tab === 'check' || V.tab === 'sim') drawPane(); save(); }
function later(){ if(!tm) tm = setTimeout(function(){ calc(true); }, 140); }
function reload(refit){ V.ck = null; if(G){ G.focus([], null); G.load(S, refit); G.select(V.sel); } calc(); drawStage(); }
function move(id, x, z){ var i = item(id); if(!i) return; i.x = Math.round(x*20)/20; i.z = Math.round(z*20)/20; E.clampIn(S, i); G.place(i); later(); }
function pick(id, quiet){ if(V.sel === id && quiet) { drawStage(); return; } V.sel = id; if(G) G.select(id); drawStage(); }

/* 加入與編輯 */
function add(t){
  if(S.items.length >= 150){ toast('最多 150 件'); return; } var c = C[t], i = {id:'n'+(uid++), t:t, x:S.W/2, z:S.D/2, r:0, w:Math.min(c.w, c.rs ? Math.max(c.rs[0], Math.min(c.w, S.W)) : c.w), d:c.d}, best = null, o = G ? G.center() : [S.W/2, S.D/2];
  if(t === 'shelf'){ o = [0, S.D/2]; }
  [0, 90].forEach(function(r){ i.r = r; var e = E.ext(i); for(var z = e[1]; z <= S.D-e[1]+.001; z += .2) for(var x = e[0]; x <= S.W-e[0]+.001; x += .2){ i.x = x; i.z = z; var gap = {t:t, x:x, z:z, w:i.w+.1, d:i.d+.1, r:r}; if(S.items.some(function(q){ return E.overlap(gap, q); })) continue; var near = Math.abs(x-S.door) < S.doorW/2+e[0] && z > S.D-1.3-e[1], d = Math.hypot(x-o[0], z-o[1])+(near ? 50 : 0)+(r ? .3 : 0); if(!best || d < best.d) best = {x:x, z:z, r:r, d:d}; } });
  push(); if(best){ i.x = best.x; i.z = best.z; i.r = best.r; } else { i.r = 0; i.x = S.W/2; i.z = S.D/2; toast('店裡放不下了，先疊在中間，請移開其他東西'); }
  E.clampIn(S, i); S.items.push(i); if(G && G.cur === 'walk') setMode('3d'); if(G) G.rebuild(i); calc(); pick(i.id); }
function edit(fn){ var i = item(V.sel); if(!i) return; push(); fn(i); E.clampIn(S, i); if(G) G.rebuild(i); if(G) G.select(i.id); calc(); drawStage(); }
function turn(a){ edit(function(i){ i.r = ((i.r+a)%360+360)%360; }); }
function del(){ var i = item(V.sel); if(!i) return; push(); S.items = S.items.filter(function(q){ return q !== i; }); V.sel = null; if(G){ G.remove(i.id); G.select(null); } calc(); drawStage(); }
function dup(){ var i = item(V.sel); if(!i) return; push(); var n = cp(i); n.id = 'n'+(uid++); var e = E.ext(i), tr = [[2*e[0]+.1,0],[-2*e[0]-.1,0],[0,2*e[1]+.1],[0,-2*e[1]-.1]], ok = tr.filter(function(d){ n.x = i.x+d[0]; n.z = i.z+d[1]; return !E.outside(S, n) && !S.items.some(function(q){ return E.overlap(q, n); }); })[0] || [.3, .3]; n.x = i.x+ok[0]; n.z = i.z+ok[1]; E.clampIn(S, n); S.items.push(n); if(G) G.rebuild(n); calc(); pick(n.id); }
function setMode(m){ if(!G) return; if(m === 'walk') pick(null); G.mode(m); G.flow(V.flow); G.heat(V.heat ? E.heat(S, A, LOG) : null); drawStage(); if(m === 'walk') $('cv').focus({preventScroll:true}); }

/* 播放來客：1 秒＝1 分鐘（可加速）；走路速度是示意 */
var COL = ['#E2603A', '#2F7FB5', '#8A5FA8', '#D19A1B', '#3F8F6B', '#C24F77', '#5B6B73'], WALK = 2.2, warned = false;
function plen(p){ var l = 0; for(var i = 1; i < p.length; i++) l += Math.hypot(p[i][0]-p[i-1][0], p[i][1]-p[i-1][1]); return l; }
function along(p, d){ for(var i = 1; i < p.length; i++){ var s = Math.hypot(p[i][0]-p[i-1][0], p[i][1]-p[i-1][1]); if(d <= s) return s ? [p[i-1][0]+(p[i][0]-p[i-1][0])*d/s, p[i-1][1]+(p[i][1]-p[i-1][1])*d/s] : p[i]; d -= s; } return p[p.length-1]; }
var SEATP = {t2:[[0,.5],[0,-.5]], t4:[[-.29,.55],[-.29,-.55],[.29,.55],[.29,-.55]], sofa:[[-.4,.62],[-.4,-.62],[.4,.62],[.4,-.62]], bed:[[0,-.5]], hair:[[0,.2]]};
function seatAt(i, k, s){ if(i.t === 'bar'){ var n = E.seatsOf(i); return E.glo(i, -i.w/2+i.w/n*(Math.min(n-1, s+k)+.5), .2); } if(i.t === 't6'){ var a = k*Math.PI/3; return E.glo(i, Math.sin(a)*.74, Math.cos(a)*.74); } var q = SEATP[i.t]; return q ? E.glo(i, q[k%q.length][0], q[k%q.length][1]) : [i.x, i.z]; }
function frame(dt){
  if(!V.on || !A) return; V.t += dt*V.sp; if(V.t >= 120){ V.t = 120; V.on = false; drawStage(); } paint(); }
function paint(){
  var L = [], t = V.t, dz = S.D+.9, wq = 0, nIn = 0, nLost = 0, nServed = 0;
  LOG.forEach(function(e, k){
    if(e.t > t) return; var col = COL[k%COL.length], j;
    if(e.at == null){ nLost++; if(t < e.t+2.5) for(j = 0; j < e.n; j++) L.push({x:S.door-.5-(t-e.t)*.5-j*.45, z:dz, c:'#8A9792'}); return; }
    if(t < e.at){ for(j = 0; j < e.n; j++) L.push({x:S.door+S.doorW/2+.4+(wq++)*.45, z:dz, c:col}); return; } nServed++;
    var ids = e.stops || [e.seat], r = A.routes[ids[0]]; if(!r) return; var lin = plen(r.in_)/WALK, w = t-e.at;
    function walk(p, d){ for(var q = 0; q < e.n; q++){ var a = along(p, Math.max(0, d-q*.45)); L.push({x:a[0], z:a[1], c:col}); } }
    if(w < lin){ nIn += e.n; walk(r.in_, w*WALK); return; }
    if(t < e.end){ nIn += e.n;
      if(e.stops){ var per = (e.end-e.at-lin)/e.stops.length, s = Math.min(e.stops.length-1, Math.floor((w-lin)/per)), into = (w-lin)-s*per, b = s ? E.between(S, A, e.stops[s-1], e.stops[s]) : null; if(b && into*WALK < plen(b.pts)) walk(b.pts, into*WALK); else { var en = b ? b.pts[b.pts.length-1] : A.routes[e.stops[s]] ? A.routes[e.stops[s]].in_[A.routes[e.stops[s]].in_.length-1] : r.in_[r.in_.length-1]; for(j = 0; j < e.n; j++) L.push({x:en[0]+j*.4, z:en[1], c:col}); } return; }
      var it = item(e.seat); if(!it) return; for(j = 0; j < e.n; j++){ var p = seatAt(it, j, e.s || 0), bed = it.t === 'bed'; L.push({x:p[0], z:p[1], c:col, y:bed ? .25 : it.t === 'bar' ? .3 : .02, sit:1}); }
      if(r.serve && S.biz === 'food'){ var sv = w-lin-5, sl = plen(r.serve); if(sv > 0 && sv < 2*sl/WALK+.6){ var d2 = sv*WALK; var a2 = along(r.serve, d2 < sl ? d2 : Math.max(0, 2*sl-d2)); L.push({x:a2[0], z:a2[1], c:'#FFFFFF'}); } }
      return; }
    var o = t-e.end, last = A.routes[ids[ids.length-1]], pay = last && last.pay ? last.pay.slice().reverse() : null, lp = pay ? plen(pay)/WALK : 0, back = last ? last.in_.slice().reverse() : null, out = pay && A.out ? A.out : back;
    if(pay && o < lp) walk(pay, o*WALK); else if(out && o-lp-.6 < plen(out)/WALK) walk(out, Math.max(0, o-lp-.6)*WALK);
  });
  G.people(L); var c = $('clk'); if(c) c.textContent = clock(t); var h = $('hud'); if(h) h.textContent = '店內 '+nIn+' 人・等候 '+wq+'・接待 '+nServed+' 組・離開 '+nLost+' 組'; }
function clock(t){ return Math.floor(t/60)+':'+('0'+Math.floor(t%60)).slice(-2); }
function stopPlay(){ if(!V.on && !V.t) return; V.on = false; V.t = 0; if(G) G.people([]); drawStage(); }
function play(){ if(V.on){ V.on = false; drawStage(); return; } if(V.t >= 120) V.t = 0; V.on = true; drawStage(); }

/* 畫面：左側家具 */
function ico(t){
  var c = C[t], k = 34/Math.max(c.w, c.d, 1.2), w = c.w*k, d = c.d*k, o = function(x, y, a, b, f, r){ return '<rect x="'+(x*k-a*k/2).toFixed(1)+'" y="'+(y*k-b*k/2).toFixed(1)+'" width="'+(a*k).toFixed(1)+'" height="'+(b*k).toFixed(1)+'" rx="'+(r || 1)+'" fill="'+f+'"/>'; }, ci = function(x, y, r, f){ return '<circle cx="'+(x*k).toFixed(1)+'" cy="'+(y*k).toFixed(1)+'" r="'+(r*k).toFixed(1)+'" fill="'+f+'"/>'; }, W = '#D8A56C', R = '#E2603A', F = '#CFDAD4', K = '#2C3F3C', s = '';
  if(t === 't2') s = o(0,.5,.42,.42,R,3)+o(0,-.5,.42,.42,R,3)+o(0,0,.68,.62,W,2); else if(t === 't4') s = [-.29,.29].map(function(x){ return o(x,.58,.42,.42,R,3)+o(x,-.58,.42,.42,R,3); }).join('')+o(0,0,1.18,.72,W,2);
  else if(t === 't6'){ for(var q = 0; q < 6; q++) s += ci(Math.sin(q*Math.PI/3)*.76, Math.cos(q*Math.PI/3)*.76, .22, R); s += ci(0,0,.6,W); }
  else if(t === 'bar'){ for(q = 0; q < 4; q++) s += ci(-.9+q*.6,.25,.18,R); s += o(0,-.2,2.4,.42,W); } else if(t === 'sofa') s = o(0,.7,1.7,.55,'#5E8C87',3)+o(0,-.7,1.7,.55,'#5E8C87',3)+o(0,0,.9,.5,W);
  else if(t === 'bed') s = o(0,0,.8,1.9,'#8FB8AE',3)+o(0,-.7,.45,.3,'#fff',2); else if(t === 'hair') s = o(0,-.6,.8,.12,W)+o(0,.2,.55,.55,K,3);
  else if(t === 'plant') s = ci(0,0,.4,'#4E8F57')+ci(.1,-.1,.18,'#6BA56A'); else if(t === 'kitchen') s = o(0,0,3,2.4,F)+o(0,-.85,2.8,.5,'#8FA0A3')+ci(-.9,-.85,.17,K)+ci(-.4,-.85,.17,K)+o(0,.2,1.4,.5,'#8FA0A3');
  else if(C[t].room) s = o(0,0,c.w,c.d,F)+o(c.w*.2,c.d/2-.05,c.w*.45,.1,W); else if(t === 'rack') s = o(0,0,1.4,.06,K)+[-.5,-.3,-.1,.1,.3,.5].map(function(x, n){ return o(x,0,.07,.5,n%2 ? R : '#4B8FB3'); }).join('');
  else s = o(0,0,c.w,Math.max(c.d,.16),{counter:'#F0B429', prep:'#8FA0A3', shelf:'#B67C45', isle:W, fridge:'#BFE3EA', wait:'#5E8C87', wall:K, pillar:'#8FA0A3'}[t] || F,2);
  return '<svg viewBox="-19 -19 38 38" aria-hidden="true">'+s+'</svg>'; }
function drawPal(){ $('pal').innerHTML = E.CATS.map(function(k){ return '<h2>'+k[1]+'</h2><div class="g">'+Object.keys(C).filter(function(t){ return C[t].c === k[0]; }).map(function(t){ return '<button data-add="'+t+'">'+ico(t)+C[t].n+'</button>'; }).join('')+'</div>'; }).join(''); }

/* 3D 畫面上的按鈕 */
function drawStage(){
  if(!G) return; var m = G.cur, w = m === 'walk';
  $('ovT').innerHTML = '<div class="seg" role="group" aria-label="視角">'+[['3d','3D'],['top','俯視'],['walk','走進店裡']].map(function(a){ return '<button data-mode="'+a[0]+'" aria-pressed="'+(m === a[0])+'">'+a[1]+'</button>'; }).join('')+'</div>'+(w ? '' : '<div class="seg"><button data-a="flow" aria-pressed="'+V.flow+'">動線</button><button data-a="heat" aria-pressed="'+V.heat+'">人流熱度</button></div>');
  $('ovR').innerHTML = w ? '' : '<button class="sb" data-a="undo" aria-label="復原"'+(undo.length ? '' : ' disabled')+'>↶</button><button class="sb" data-a="redo" aria-label="重做"'+(redo.length ? '' : ' disabled')+'>↷</button><button class="sb" data-a="fit" aria-label="回到全景" title="回到全景">⛶</button>';
  var i = item(V.sel), h = '';
  if(w) h = '<span class="hint">拖曳畫面轉頭，按方向鍵或右邊按鈕走動</span><div class="pad"><button data-k="tl" aria-label="左轉">↺</button><button data-k="f" aria-label="前進">▲</button><button data-k="tr" aria-label="右轉">↻</button><button data-k="l" aria-label="往左">◀</button><button data-k="b" aria-label="後退">▼</button><button data-k="r" aria-label="往右">▶</button></div>';
  else if(i){ var c = C[i.t], q = c.rs, inp = function(k, a, b, n){ return a < b ? '<label>'+n+'<input type="number" data-dim="'+k+'" min="'+Math.round(a*100)+'" max="'+Math.round(b*100)+'" step="10" value="'+Math.round(i[k]*100)+'"></label>' : ''; };
    h = '<div class="tool"><b>'+c.n+'</b>'+(q ? inp('w', q[0], q[1], '寬')+inp('d', q[2], q[3], '深')+'<span class="s">公分</span>' : '')+'<button data-a="rot">轉 90°</button><button data-a="rot45">轉 45°</button><button data-a="dup">複製</button><button class="del" data-a="del">刪除</button></div>'; }
  else h = '<div class="play"><button class="go" data-a="play">'+(V.on ? '❚❚ 暫停' : V.t ? '▶ 繼續' : '▶ 模擬來客')+'</button>'+(V.t || V.on ? '<span class="num" id="clk">'+clock(V.t)+'</span><select id="spd" aria-label="播放速度">'+[[1,'1 秒＝1 分'],[3,'3 倍快'],[8,'8 倍快']].map(function(a){ return '<option value="'+a[0]+'"'+(V.sp === a[0] ? ' selected' : '')+'>'+a[1]+'</option>'; }).join('')+'</select><button class="link" data-a="stop">結束</button>' : '')+'</div><span class="hint" id="hud">'+(V.t || V.on ? '' : '拖曳家具移動位置，拖曳空地旋轉視角')+'</span>';
  $('ovB').innerHTML = h; if(V.t || V.on) paint(); }

/* 右欄 */
function wcm(){ return A.aisle ? (A.aisle >= 1.195 ? '120<u>+公分</u>' : Math.round(A.aisle*100)+'<u>公分</u>') : '—'; }
function drawSum(){ var r = S.biz === 'retail'; $('sum').innerHTML = '<div><small>面積</small><b>'+A.ping.toFixed(1)+'<u>坪</u></b></div><div><small>'+(r ? '陳列占比' : '座位')+'</small><b>'+(r ? A.showPct.toFixed(0)+'<u>%</u>' : A.seats+'<u>席</u>')+'</b></div><div><small>最窄走道</small><b class="'+(!A.aisle ? '' : A.aisle < E.LIM.low-.01 ? 'r' : A.aisle < E.LIM.ok-.01 ? 'y' : '')+'">'+wcm()+'</b></div><div><small>尖峰時營收</small><b>'+(Q.rev >= 99500 ? (Q.rev/10000).toFixed(0)+'<u>萬</u>' : nf(Q.rev/10)*1 === 0 ? '0<u>元</u>' : nf(Math.round(Q.rev/100)*100)+'<u>元</u>')+'</b></div>'; }
var TABS = [['shop','店面'],['check','檢查'],['sim','來客'],['cmp','比較']];
function drawTabs(){ $('tabs').innerHTML = TABS.map(function(t){ var n = t[0] === 'check' ? (A.nBad ? '<i>'+A.nBad+'</i>' : A.nWarn ? '<i class="w">'+A.nWarn+'</i>' : '') : t[0] === 'cmp' && plans.length ? ' '+plans.length : ''; return '<button role="tab" data-tab="'+t[0]+'" aria-selected="'+(V.tab === t[0])+'">'+t[1]+n+'</button>'; }).join(''); }
function num(k, n, v, a, b, st, u){ return '<label class="f">'+n+' <small>'+u+'</small><input type="number" inputmode="decimal" data-num="'+k+'" value="'+v+'" min="'+a+'" max="'+b+'" step="'+st+'"></label>'; }
var LV = {bad:'要改', warn:'注意', good:'不錯', info:'提醒'};
var PANE = {
  shop:function(){ return '<h3>從範例開始</h3><label class="f" style="margin-top:0"><span hidden>範例</span><select id="pre" aria-label="選擇範例"><option value="">選一間店套用…</option>'+Object.keys(E.PRE).map(function(k){ return '<option value="'+k+'">'+E.PRE[k].n+'</option>'; }).join('')+'</select></label><p class="s">範例的店名和數字都是虛構的。</p><h3>店面設定</h3><label class="f">方案名稱<input id="nm" maxlength="30" value="'+esc(S.n)+'"></label><label class="f">業態 <small>檢查標準會跟著換</small><select id="biz">'+Object.keys(E.BIZ).map(function(k){ return '<option value="'+k+'"'+(S.biz === k ? ' selected' : '')+'>'+E.BIZ[k]+'</option>'; }).join('')+'</select></label><div class="two">'+num('W','寬度',S.W,2.5,20,.1,'公尺')+num('D','深度',S.D,2.5,20,.1,'公尺')+num('door','門的位置',S.door,.5,19.5,.1,'離左牆，公尺')+num('doorW','門寬',S.doorW,.8,3,.1,'公尺')+'</div><p class="s">'+S.W.toFixed(1)+' × '+S.D.toFixed(1)+' ＝ '+A.m2.toFixed(1)+' 平方公尺，約 <b>'+A.ping.toFixed(1)+' 坪</b>（1 坪約 3.3 平方公尺）。地板每格 1 公尺。</p><h3>下一步</h3><p class="s">按「檢查」看走道夠不夠寬，再到「來客」試算尖峰時段。覺得不錯就到「比較」把方案存起來。</p>'; },
  check:function(){ return '<h3>'+(A.nBad ? '有 '+A.nBad+' 項要先改' : A.nWarn ? '可以用，有 '+A.nWarn+' 項值得調整' : '配置沒有明顯問題')+'</h3><p class="s">點一項，店面上會標出是哪裡。</p>'+A.checks.map(function(c, k){ return '<button class="ck '+c.lv+'" data-ck="'+k+'" aria-pressed="'+(V.ck === c.t)+'"><em>'+LV[c.lv]+'</em><div><b><strong>'+c.t+'</strong><strong>'+c.v+'</strong></b><span>'+c.d+'</span></div></button>'; }).join('')+'<p class="s" style="margin-top:.8rem">標準是常見的規劃經驗值，不是法規。消防、無障礙、建管規定請向主管機關或設計師確認。</p>'; },
  sim:function(){ var r = S.biz === 'retail'; return '<h3>尖峰時段的來客</h3><div class="two">'+num('rate','每小時來客',S.sim.rate,1,120,1,'組')+num('stay',r ? '逛多久' : S.biz === 'food' ? '用餐時間' : '服務時間',S.sim.stay,3,240,1,'分鐘')+num('spend',r ? '平均消費' : '客單價',S.sim.spend,10,20000,10,'元／人')+(r ? '' : num('wait','願意等多久',S.sim.wait,0,60,1,'分鐘'))+'</div><div class="big"><div><small>每小時接待</small><b>'+Q.served.toFixed(1)+' 組</b></div><div><small>'+(r ? '太擠而離開' : '等不到而離開')+'</small><b>'+Q.lost.toFixed(1)+' 組</b></div><div><small>每小時營收</small><b>'+nf(Q.rev)+' 元</b></div><div><small>'+(r ? '店內同時上限' : '座位使用率')+'</small><b>'+(r ? E.simulate(S, A, simP(1), 1).cap+' 人' : Math.round(Q.busy*100)+'%')+'</b></div>'+(r ? '' : '<div><small>平均等候</small><b>'+Q.wait.toFixed(1)+' 分</b></div><div><small>桌子坐滿率</small><b>'+Math.round(Q.fill*100)+'%</b></div>')+'</div><div class="tip"><ul>'+Q.tips.map(function(t){ return '<li>'+t+'</li>'; }).join('')+'</ul></div><div class="btns"><button class="btn" data-a="play2">▶ 在店裡看動畫</button></div><p class="s">'+(r ? '零售以「每人 2 平方公尺」估算店內人數上限。' : '<b>桌子坐滿率</b>：兩個人坐四人桌，就是坐滿 50%。')+'數字是 40 次隨機模擬（每次 2 小時）的平均，不含外帶，也沒有算進走道太擠、出餐太慢的影響。</p>'+(S.biz === 'food' ? '<h3>接著算損益</h3><p class="s">把 '+A.ping.toFixed(0)+' 坪、'+A.seats+' 席、客單價 '+nf(S.sim.spend)+' 元帶到<a href="https://m255525.github.io/restaurant-feasibility-calculator/" target="_blank" rel="noopener">餐飲店經營評估試算</a>，看租金撐不撐得住。</p>' : ''); },
  cmp:function(){ var L = [{s:S, a:A, q:Q, now:1}].concat(plans.map(function(p){ var a = E.analyze(p); return {s:p, a:a, q:E.simStats(p, a, {rate:p.sim.rate, stay:p.sim.stay, spend:p.sim.spend, wait:p.sim.wait, mins:120})}; })), r = S.biz === 'retail';
    var rows = [['面積', function(x){ return x.a.ping; }, function(v){ return v.toFixed(1)+' 坪'; }, 0], ['座位', function(x){ return x.a.seats; }, function(v){ return v+' 席'; }, 1], ['最窄走道', function(x){ return x.a.aisle; }, function(v){ return v ? v >= 1.195 ? '120+ 公分' : Math.round(v*100)+' 公分' : '—'; }, 1], ['要改／注意', function(x){ return x.a.nBad*100+x.a.nWarn; }, function(v){ return Math.floor(v/100)+'／'+v%100; }, -1], ['送餐距離', function(x){ return x.a.serve || 0; }, function(v){ return v ? v.toFixed(1)+' 公尺' : '—'; }, 0], ['每小時接待', function(x){ return x.q.served; }, function(v){ return v.toFixed(1)+' 組'; }, 1, 1], ['每小時離開', function(x){ return x.q.lost; }, function(v){ return v.toFixed(1)+' 組'; }, -1, 1], ['每小時營收', function(x){ return x.q.rev; }, function(v){ return nf(v)+' 元'; }, 1, 1], ['營收／坪', function(x){ return x.q.rev/x.a.ping; }, function(v){ return nf(v)+' 元'; }, 1, 1]];
    CMP = {L:L, rows:rows}; return '<h3>方案比較</h3><p class="s">先把現在的擺法存起來，再改另一種，就能並排比較。最多 6 個。</p><div class="btns" style="margin-top:.4rem"><button class="btn" data-a="keep"'+(plans.length >= 6 ? ' disabled' : '')+'>儲存目前的擺法</button></div><div class="cmp">'+cmpTable(true)+'</div>'+(L.length > 1 ? '<p class="s">綠色粗體是該列最好的數字。來客設定不同時，營收不能直接比。</p>' : '')+cmpNote(); }
};
var CMP = null;
function cmpNote(){ return CMP.L.some(function(x){ return x.a.nBad; }) ? '<p class="s">＊這個方案還有「要改」的項目。走道太擠會拖慢出餐和帶位，模擬沒有算進去，實際接待和營收會比表上少，所以不列入最佳。</p>' : ''; }
function cmpTable(btn){ var L = CMP.L; return '<table><thead><tr><th></th>'+L.map(function(x){ return '<th class="'+(x.now ? 'now' : '')+'">'+(x.now ? '目前<br>' : '')+esc(x.s.n)+'</th>'; }).join('')+'</tr></thead><tbody>'+CMP.rows.map(function(r){
  // 有「要改」項目的方案，接待與營收不參加評比（模擬沒算擁擠延誤，數字會偏樂觀）
  var v = L.map(r[1]), use = v.filter(function(_, k){ return !(r[4] && L[k].a.nBad); }), b = r[3] && L.length > 1 && use.length ? Math[r[3] > 0 ? 'max' : 'min'].apply(0, use) : null, same = v.every(function(q){ return r[2](q) === r[2](v[0]); });
  return '<tr><th>'+r[0]+'</th>'+v.map(function(q, k){ var out = r[4] && L[k].a.nBad; return '<td class="'+(L[k].now ? 'now ' : '')+(b !== null && !same && !out && r[2](q) === r[2](b) ? 'best' : '')+'">'+r[2](q)+(out ? '＊' : '')+'</td>'; }).join('')+'</tr>'; }).join('')+(btn && plans.length ? '<tr><th></th><td class="now"></td>'+plans.map(function(_, k){ return '<td><button data-load="'+k+'">載入</button> <button data-rm="'+k+'" aria-label="刪除方案 '+esc(plans[k].n)+'">刪除</button></td>'; }).join('')+'</tr>' : '')+'</tbody></table>'; }
function drawPane(){ var p = $('pane'), f = document.activeElement, k = f && p.contains(f) ? (f.dataset.num ? '[data-num="'+f.dataset.num+'"]' : f.id ? '#'+f.id : f.dataset.ck ? '[data-ck="'+f.dataset.ck+'"]' : '') : '', st = p.scrollTop; p.innerHTML = PANE[V.tab](); p.scrollTop = st; if(k){ var n = p.querySelector(k); if(n) n.focus({preventScroll:true}); } }
function tab(t){ if(V.tab === t) return; V.tab = t; if(V.ck && t !== 'check'){ V.ck = null; if(G) G.focus([], null); } drawTabs(); drawPane(); $('pane').scrollTop = 0; }

/* 報告 */
function fname(){ var d = new Date(); return '開店空間模擬-'+S.n.replace(/[\\/:*?"<>|]/g, '')+'-'+d.getFullYear()+('0'+(d.getMonth()+1)).slice(-2)+('0'+d.getDate()).slice(-2); }
function report(){ var h = '';
  PANE.cmp(); var sm = {}; S.items.forEach(function(i){ sm[i.t] = (sm[i.t] || 0)+1; });
  if(G){ G.people([]); h = '<div class="rv"><img class="v" alt="3D 視角" src="'+G.snap('3d', 1200, 760)+'"><img class="v" alt="俯視圖" src="'+G.snap('top', 1200, 760)+'"></div>'; }
  $('report').innerHTML = '<h1>'+esc(S.n)+'：空間規劃報告</h1><p>'+E.BIZ[S.biz]+'，'+S.W.toFixed(1)+' × '+S.D.toFixed(1)+' 公尺，約 '+A.ping.toFixed(1)+' 坪'+(A.seats ? '，'+A.seats+' 席' : '')+'。</p>'+h+'<h2>檢查結果</h2><table class="l"><thead><tr><th>狀態</th><th>項目</th><th>數值</th><th>說明</th></tr></thead><tbody>'+A.checks.map(function(c){ return '<tr><td>'+LV[c.lv]+'</td><td>'+c.t+'</td><td>'+c.v+'</td><td>'+c.d+'</td></tr>'; }).join('')+'</tbody></table><h2>尖峰時段試算</h2><p>假設每小時 '+S.sim.rate+' 組、停留 '+S.sim.stay+' 分鐘、每人 '+nf(S.sim.spend)+' 元'+(S.biz === 'retail' ? '' : '、願意等 '+S.sim.wait+' 分鐘')+'。</p><p><b>每小時接待 '+Q.served.toFixed(1)+' 組，離開 '+Q.lost.toFixed(1)+' 組，營收約 '+nf(Q.rev)+' 元。</b></p><ul>'+Q.tips.map(function(t){ return '<li>'+t+'</li>'; }).join('')+'</ul>'+(plans.length ? '<h2>方案比較</h2>'+cmpTable(false)+cmpNote() : '')+'<h2>設備清單</h2><p>'+Object.keys(sm).map(function(t){ return C[t].n+' × '+sm[t]; }).join('、')+'</p><p class="s">走道與占比標準為一般經驗值，不是法規；模擬結果為估計，不保證實際營收。消防、無障礙與建管規定請洽主管機關或專業設計師。<br>開店空間模擬器・創作者 Mark Tsai（蔡豐全）</p>'; }
function md(){ PANE.cmp(); return ['# '+S.n+'：空間規劃', '', '- 業態：'+E.BIZ[S.biz], '- 面積：'+S.W+' × '+S.D+' 公尺，約 '+A.ping.toFixed(1)+' 坪', '- 座位：'+A.seats+' 席', '', '## 檢查', '', '| 狀態 | 項目 | 數值 | 說明 |', '|---|---|---|---|'].concat(A.checks.map(function(c){ return '| '+[LV[c.lv], c.t, c.v, c.d].join(' | ')+' |'; }), ['', '## 尖峰試算', '', '每小時 '+S.sim.rate+' 組、停留 '+S.sim.stay+' 分、每人 '+S.sim.spend+' 元：接待 '+Q.served.toFixed(1)+' 組，離開 '+Q.lost.toFixed(1)+' 組，營收約 '+nf(Q.rev)+' 元。', ''], Q.tips.map(function(t){ return '- '+t; }), plans.length ? ['', '## 方案比較', '', '| |'+CMP.L.map(function(x){ return ' '+x.s.n.replace(/\|/g, '／')+(x.now ? '（目前）' : '')+' |'; }).join(''), '|---|'+CMP.L.map(function(){ return '---|'; }).join('')].concat(CMP.rows.map(function(r){ return '| '+r[0]+' |'+CMP.L.map(function(x){ return ' '+r[2](r[1](x))+' |'; }).join(''); })) : []).join('\n'); }
function download(n, u){ var a = document.createElement('a'); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); }
function copyText(t){ var no = function(){ openModal('<h2>請手動複製</h2><textarea readonly rows="10" style="width:100%">'+esc(t)+'</textarea><div class="vstack"><button class="btn" data-a="close">關閉</button></div>'); }; if(navigator.clipboard) navigator.clipboard.writeText(t).then(function(){ toast('已複製，可以貼到 Obsidian'); }, no); else no(); }

/* 對話框與設定 */
var back = null, toastT;
function openModal(h){ if(!$('modal').classList.contains('show')) back = document.activeElement; $('modalBox').innerHTML = h; $('modal').classList.add('show'); $('modalBox').scrollTop = 0; var f = $('modalBox').querySelector('button,a,input,textarea'); if(f) f.focus(); }
function closeModal(){ $('modal').classList.remove('show'); if(back && back.isConnected) back.focus(); }
function toast(m){ var o = document.querySelector('.toast'); if(o) o.remove(); var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(function(){ t.remove(); }, 3000); }
var WARN = '<h2>⚠ 使用警語</h2><ul><li><b>這是規劃用的示意工具，不是施工圖。</b>尺寸以 5 公分為單位，簽約或施工前請實際丈量。</li><li>走道寬度、廚房占比等標準是常見經驗值，<b>不是法規</b>。消防、無障礙、建管、食品衛生規定，請向當地主管機關或專業設計師確認。</li><li>來客與營收是隨機模擬的估計，取決於你輸入的數字，不保證實際結果，也不是投資或財務建議。</li><li>模擬沒有算進走道太擠造成的延誤、出餐速度和人力，實際接待量可能更低。</li><li>範例店面都是虛構的。</li><li>資料只存在這台裝置的瀏覽器，不會上傳。換裝置或清除瀏覽資料前，請先下載備份。</li></ul>';
function showWarn(){ openModal(WARN+'<div class="vstack"><button class="btn" data-a="close">我知道了</button></div>'); }
function sec(id, t, v, b){ return '<details class="set-sec" data-sec="'+id+'"><summary><span class="sst">'+t+'</span><span class="ssv">'+v+'</span></summary><div class="set-body">'+b+'</div></details>'; }
function settings(force){ var xl = lsGet('fsize') === 'xl';
  openModal('<h2>⚙ 常用設定</h2>'+sec('data', '💾 資料', '只存在這台裝置', '<div class="vstack"><button class="btn" data-a="backup">下載備份檔</button><button class="btn alt" data-a="restore">從備份檔還原</button><button class="btn red" data-a="wipe">清除全部資料</button></div><input type="file" id="rf" accept=".json,application/json" hidden>')+sec('view', '🔠 顯示', xl ? '大字' : '標準字', '<div class="vstack"><button class="btn'+(xl ? ' alt' : '')+'" data-fs="m">標準字</button><button class="btn'+(xl ? '' : ' alt')+'" data-fs="xl">大字</button></div>')+sec('about', 'ℹ 關於本工具', '', '<p>創作者 Mark Tsai（蔡豐全）<br><a href="manual.html#creator">創作者資料與聯絡方式</a></p><div class="vstack"><a class="btn alt" href="manual.html">📖 操作手冊</a><button class="btn alt" data-a="feedback">💬 意見回饋</button><button class="btn alt" data-a="warn">⚠ 使用警語</button>'+(standalone ? '' : '<button class="btn alt" data-a="install">📲 加入主畫面</button>')+'</div><p class="s">訪客數 <img src="'+COUNTER+'" alt="訪客次數" height="20" loading="lazy" style="vertical-align:middle"></p>')+'<div class="vstack"><button class="btn" data-a="close">關閉</button></div>');
  var open = lsJson('fold', []) || []; document.querySelectorAll('.set-sec').forEach(function(d){ d.open = d.dataset.sec === force || open.indexOf(d.dataset.sec) >= 0; d.addEventListener('toggle', function(){ lsSet('fold', JSON.stringify(Array.prototype.filter.call(document.querySelectorAll('.set-sec'), function(x){ return x.open; }).map(function(x){ return x.dataset.sec; }))); }); });
  $('rf').addEventListener('change', function(ev){ var f = ev.target.files[0]; if(!f) return; var rd = new FileReader(); rd.onload = function(){ try{ var j = JSON.parse(rd.result), s = j.app === APP && E.clean(j.state); if(!s) throw 0; push(); S = s; plans = (Array.isArray(j.plans) ? j.plans : []).map(E.clean).filter(Boolean).slice(0, 6); V.sel = null; closeModal(); stopPlay(); reload(true); toast('已還原備份'); }catch(e){ toast('這不是本工具的備份檔'); } }; rd.readAsText(f); }); }
function applyView(){ document.documentElement.dataset.fsize = lsGet('fsize') === 'xl' ? 'xl' : 'm'; }

/* 事件 */
var ACT = {
  feedback:function(){ closeModal(); if(window.MKFeedback) MKFeedback.open(); else toast('回饋功能還在載入，請稍後再試'); },
  warn:showWarn, settings:function(){ settings(); }, close:closeModal, undo:function(){ stopPlay(); jump(undo, redo); }, redo:function(){ stopPlay(); jump(redo, undo); }, fit:function(){ G.fit(); },
  rot:function(){ turn(90); }, rot45:function(){ turn(45); }, dup:dup, del:del, play:play, play2:function(){ if(!G) return; if(G.cur === 'walk') setMode('3d'); pick(null); if(!V.on) play(); document.querySelector('.stage').scrollIntoView({block:'nearest'}); }, stop:stopPlay,
  flow:function(){ V.flow = !V.flow; G.flow(V.flow); drawStage(); if(V.flow) toast(S.biz === 'food' ? '橘線是客人走的路，藍線是送餐的路' : '橘線是客人從門口走進來的路'); },
  heat:function(){ V.heat = !V.heat; G.heat(V.heat ? E.heat(S, A, LOG) : null); drawStage(); if(V.heat) toast('顏色越紅，經過的人越多'); },
  keep:function(){ if(plans.length >= 6) return; var p = cp(S), b = p.n, k = 2; while(plans.some(function(q){ return q.n === p.n; })) p.n = (b.slice(0, 26)+' '+k++); plans.push(p); save(); drawTabs(); drawPane(); toast('已儲存「'+p.n+'」'); },
  report:function(){ openModal('<h2>輸出報告</h2><p class="s">報告包含店面圖、檢查結果、尖峰試算和方案比較。</p><div class="vstack"><button class="btn" data-a="pdf">輸出 PDF（列印）</button><button class="btn alt" data-a="png">下載店面圖片</button><button class="btn alt" data-a="md">複製文字（可貼 Obsidian）</button><button class="btn alt" data-a="close">取消</button></div>'); },
  pdf:function(){ closeModal(); stopPlay(); report(); var o = document.title; document.title = fname(); var d = function(){ document.title = o; window.removeEventListener('afterprint', d); }; window.addEventListener('afterprint', d); setTimeout(function(){ window.print(); }, 250); },
  png:function(){ if(!G) return; closeModal(); download(fname()+'.jpg', G.snap(G.cur === 'top' ? 'top' : '3d', 1920, 1200)); }, md:function(){ closeModal(); copyText(md()); },
  backup:function(){ var u = URL.createObjectURL(new Blob([JSON.stringify({app:APP, v:1, saved:new Date().toISOString(), state:S, plans:plans}, null, 1)], {type:'application/json'})); download(fname()+'-備份.json', u); setTimeout(function(){ URL.revokeObjectURL(u); }, 800); }, restore:function(){ $('rf').click(); },
  wipe:function(){ openModal('<h2>清除全部資料？</h2><p>目前的店面和存起來的方案都會刪掉，無法復原。</p><div class="vstack"><button class="btn red" data-a="wipeYes">確定清除</button><button class="btn alt" data-a="close">取消</button></div>'); },
  wipeYes:function(){ plans = []; undo = []; redo = []; S = E.preset('blank'); V.sel = null; stopPlay(); closeModal(); reload(true); toast('已清除'); },
  install:function(){ if(window._dp){ window._dp.prompt(); window._dp = null; return; } openModal('<h2>📲 加入主畫面</h2><p>'+(ios ? '用 Safari 開啟，按分享按鈕，再選「加入主畫面」。' : '按瀏覽器右上角的選單，選「安裝應用程式」或「加到主畫面」。')+'</p><div class="vstack"><button class="btn" data-a="close">知道了</button></div>'); }
};
document.addEventListener('click', function(ev){ if(ev.target === $('modal')){ closeModal(); return; } var t = ev.target.closest('button'); if(!t) return; var d = t.dataset;
  if(d.a && ACT[d.a]) ACT[d.a](); else if(d.add){ stopPlay(); add(d.add); } else if(d.mode) setMode(d.mode); else if(d.tab) tab(d.tab); else if(d.fs){ lsSet('fsize', d.fs); applyView(); settings('view'); if(G) G.size(); }
  else if(d.ck){ var c = A.checks[+d.ck], on = V.ck !== c.t; V.ck = on ? c.t : null; if(G){ if(on && G.cur === 'walk') setMode('3d'); if(on) pick(null); G.focus(on ? c.ids : [], on ? c.spot : null); } drawPane(); }
  else if(d.load){ push(); S = cp(plans[+d.load]); V.sel = null; stopPlay(); reload(true); toast('已載入「'+S.n+'」，可以按復原回到剛才'); } else if(d.rm){ plans.splice(+d.rm, 1); save(); drawTabs(); drawPane(); } });
document.addEventListener('change', function(ev){ var t = ev.target, d = t.dataset;
  if(t.id === 'pre'){ if(!t.value) return; push(); S = E.preset(t.value); delete S.note; V.sel = null; stopPlay(); if(G && G.cur === 'walk') setMode('3d'); reload(true); toast('已套用「'+S.n+'」，可以按復原回到剛才'); }
  else if(t.id === 'nm'){ S.n = t.value.trim().slice(0, 30) || '我的店'; save(); } else if(t.id === 'biz'){ push(); S.biz = t.value; stopPlay(); calc(); drawStage(); } else if(t.id === 'spd') V.sp = +t.value;
  else if(d.num){ var v = parseFloat(t.value); if(!isFinite(v)){ drawPane(); return; } v = Math.min(+t.max, Math.max(+t.min, v)); push(); stopPlay(); if(d.num in S.sim){ S.sim[d.num] = v; calc(); drawStage(); } else { S[d.num] = E.r2(v); S.doorW = Math.min(S.doorW, E.r2(S.W-.4)); S.door = E.r2(Math.min(S.W-S.doorW/2-.1, Math.max(S.doorW/2+.1, S.door))); S.items.forEach(function(i){ E.clampIn(S, i); }); reload(d.num === 'W' || d.num === 'D'); } }
  else if(d.dim){ var c = item(V.sel), q = c && C[c.t].rs, x = parseFloat(t.value)/100; if(q && isFinite(x)) edit(function(i){ var k = d.dim === 'w' ? 0 : 2; i[d.dim] = E.r2(Math.min(q[k+1], Math.max(q[k], x))); }); else drawStage(); } });
function padKey(ev, on){ var b = ev.target.closest && ev.target.closest('[data-k]'); if(b){ ev.preventDefault(); G.key(b.dataset.k, on); } else if(!on && G && G.cur === 'walk') ['f','b','l','r','tl','tr'].forEach(function(k){ G.key(k, false); }); }
document.addEventListener('pointerdown', function(e){ padKey(e, true); }); document.addEventListener('pointerup', function(e){ padKey(e, false); }); document.addEventListener('pointercancel', function(e){ padKey(e, false); }); document.addEventListener('contextmenu', function(e){ if(e.target.closest('.pad')) e.preventDefault(); });
window.addEventListener('blur', function(){ if(G) ['f','b','l','r','tl','tr'].forEach(function(k){ G.key(k, false); }); });
var WK = {ArrowUp:'f', ArrowDown:'b', ArrowLeft:'tl', ArrowRight:'tr', w:'f', s:'b', a:'l', d:'r', q:'tl', e:'tr'};
document.addEventListener('keydown', function(e){
  if($('modal').classList.contains('show')){ if(e.key === 'Escape') closeModal(); if(e.key === 'Tab'){ var f = Array.prototype.filter.call($('modalBox').querySelectorAll('button:not([disabled]),a[href],textarea,summary'), function(x){ return x.offsetParent; }); if(!f.length) return; if(e.shiftKey && document.activeElement === f[0]){ e.preventDefault(); f[f.length-1].focus(); } else if(!e.shiftKey && document.activeElement === f[f.length-1]){ e.preventDefault(); f[0].focus(); } } return; }
  if(!G || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.target.isContentEditable) return; var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if((e.ctrlKey || e.metaKey) && k === 'z'){ e.preventDefault(); ACT[e.shiftKey ? 'redo' : 'undo'](); return; } if((e.ctrlKey || e.metaKey) && k === 'y'){ e.preventDefault(); ACT.redo(); return; } if(e.ctrlKey || e.metaKey || e.altKey) return;
  if(G.cur === 'walk'){ if(k === 'Escape') setMode('3d'); else if(WK[k]){ e.preventDefault(); G.key(WK[k], true); } return; }
  if(!V.sel) return; var mv = {ArrowUp:[0,-.05], ArrowDown:[0,.05], ArrowLeft:[-.05,0], ArrowRight:[.05,0]}[k];
  if(mv && (e.target === $('cv') || e.target === document.body)){ e.preventDefault(); if(!e.repeat) push(); var i = item(V.sel); move(V.sel, i.x+mv[0]*(e.shiftKey ? 10 : 1), i.z+mv[1]*(e.shiftKey ? 10 : 1)); } else if(k === 'r') turn(e.shiftKey ? 45 : 90); else if(k === 'Delete' || k === 'Backspace'){ e.preventDefault(); del(); } else if(k === 'd') dup(); else if(k === 'Escape') pick(null); });
document.addEventListener('keyup', function(e){ var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if(G && WK[k]) G.key(WK[k], false); });

/* 跑馬燈（工作區共用公告，不可關；每秒 90px） */
function initMarquee(){
  var URL_ = "https://script.google.com/macros/s/AKfycbwKX0DNNbY8y4nf90BFTHtxgfqJcHHcZasRrgycl4QAe52_hkjMWSkYk4xOsqU-JPCROw/exec";
  var REFRESH = 20 * 60 * 1000, bar = $('marqueeBar'), track = $('marqueeTrack'), lastKey = null;
  function appendText(c, text){ var re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, li = 0, m; while((m = re.exec(text))){ if(m.index > li) c.appendChild(document.createTextNode(text.slice(li, m.index))); var a = document.createElement('a'); a.href = m[2]; a.textContent = m[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.color = 'inherit'; a.style.textDecoration = 'underline'; c.appendChild(a); li = re.lastIndex; } if(li < text.length) c.appendChild(document.createTextNode(text.slice(li))); }
  function renderM(items){
    if(!items || !items.length) return;
    var k = JSON.stringify(items); if(k === lastKey) return; lastKey = k; track.innerHTML = '';
    var fr = document.createDocumentFragment();
    function pass(){ items.forEach(function(it, i){ if(i > 0) fr.appendChild(document.createTextNode('　★　')); appendText(fr, String(it)); }); }
    pass(); fr.appendChild(document.createTextNode('　★　')); pass(); track.appendChild(fr);
    bar.classList.add('show'); document.body.classList.add('has-marquee');
    track.style.animationDuration = Math.max(track.scrollWidth / 2 / 90, 10) + 's';
  }
  function fetchM(){ fetch(URL_, {method:'POST', body:JSON.stringify({serial:''})}).then(function(r){ return r.json(); }).then(function(d){ if(d && Array.isArray(d.marquee) && d.marquee.length){ lsSet('marquee', JSON.stringify(d.marquee)); renderM(d.marquee); } }).catch(function(){}); }
  renderM(lsJson('marquee', [])); fetchM(); setInterval(fetchM, REFRESH);
}
window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); window._dp = e; });
if('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('service-worker.js').catch(function(){});
if(window.TOOL_WATERMARK){ var wm = document.createElement('div'); wm.id = 'pdfWatermark'; wm.setAttribute('aria-hidden', 'true'); wm.innerHTML = '<img alt="" src="'+window.TOOL_WATERMARK+'">'; document.body.appendChild(wm); }
applyView(); drawPal(); delete S.note; reload(true); initMarquee();
if(!lsGet('warnSeen')){ lsSet('warnSeen', '1'); showWarn(); }
window._tool = {get S(){ return S; }, get A(){ return A; }, get V(){ return V; }, get Q(){ return Q; }, get plans(){ return plans; }, G:G, md:md, report:report}; // 測試掛鉤
})();
