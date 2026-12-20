/* 開店空間模擬器：計算核心（不碰畫面，node 可 require）
 * 座標單位公尺：x 0..W 由左到右，z 0..D 由後牆到門口；門在前牆 z=D。r 為角度（順時針俯視，45 的倍數）。 */
(function(root, f){ if(typeof module === 'object' && module.exports) module.exports = f(); else root.SSS = f(); })(this, function(){
'use strict';
var PING = 3.305785;
// w,d＝占地（桌子含椅子拉開後有人坐的範圍）；rs＝可調寬深的範圍 [minW,maxW,minD,maxD]
var CAT = {
  t2:{n:'兩人桌', c:'seat', w:.7, d:1.5, h:.75, seats:2},
  t4:{n:'四人桌', c:'seat', w:1.2, d:1.6, h:.75, seats:4},
  t6:{n:'六人圓桌', c:'seat', w:2, d:2, h:.75, seats:6},
  bar:{n:'吧台座', c:'seat', w:2.4, d:.9, h:1.05, seats:4, rs:[1.2,6,.9,.9]},
  sofa:{n:'沙發區', c:'seat', w:1.8, d:2, h:.8, seats:4},
  bed:{n:'美容床', c:'seat', w:.9, d:2, h:.8, seats:1},
  hair:{n:'美髮椅', c:'seat', w:.9, d:1.3, h:1.8, seats:1},
  counter:{n:'收銀櫃檯', c:'work', w:1.8, d:.6, h:1, rs:[.8,4,.5,.9]},
  kitchen:{n:'廚房', c:'work', w:3, d:2.4, h:1.2, rs:[1.5,8,1.5,6], room:1},
  prep:{n:'工作台', c:'work', w:1.5, d:.7, h:.85, rs:[.8,3,.5,.9]},
  wc:{n:'洗手間', c:'work', w:1.5, d:1.6, h:1.5, rs:[1,3.5,1,3.5], room:1},
  store:{n:'倉庫', c:'work', w:1.8, d:1.6, h:1.5, rs:[1,5,1,5], room:1},
  shelf:{n:'靠牆貨架', c:'show', w:1.8, d:.4, h:1.9, rs:[.6,5,.3,.6]},
  isle:{n:'中島陳列', c:'show', w:1.6, d:.9, h:.9, rs:[.8,3.5,.6,1.4]},
  rack:{n:'吊衣架', c:'show', w:1.4, d:.6, h:1.4, rs:[.8,2.4,.5,.7]},
  fridge:{n:'展示冰箱', c:'show', w:1.2, d:.7, h:1.9, rs:[.6,3,.6,.9]},
  fit:{n:'試衣間', c:'show', w:1, d:1.1, h:2, rs:[.9,1.6,.9,1.6], room:1},
  wait:{n:'候位椅', c:'etc', w:1.2, d:.5, h:.45, rs:[.5,3,.5,.5]},
  wall:{n:'隔間牆', c:'etc', w:2, d:.1, h:2, rs:[.4,8,.1,.2]},
  pillar:{n:'柱子', c:'etc', w:.5, d:.5, h:2.6, rs:[.2,1.2,.2,1.2]},
  plant:{n:'盆栽', c:'etc', w:.4, d:.4, h:1.2}
};
var CATS = [['seat','座位'],['work','作業區'],['show','陳列'],['etc','其他']];
var BIZ = {food:'餐飲', retail:'零售', service:'美容服務'};
var LIM = {ok:.9, low:.75, body:.5, reach:.6};   // 走道寬門檻（公尺）

function r2(x){ return Math.round(x*100)/100; }
function seatsOf(i){ return i.t === 'bar' ? Math.floor(i.w/.6 + 1e-6) : (CAT[i.t].seats || 0); }
function mk(t, x, z, r, w, d){ var c = CAT[t]; return {t:t, x:x, z:z, r:r||0, w:w||c.w, d:d||c.d}; }
function rad(i){ return i.r*Math.PI/180; }
// 世界座標 → 物件座標
function loc(i, x, z){ var a = rad(i), c = Math.cos(a), s = Math.sin(a), dx = x-i.x, dz = z-i.z; return [dx*c + dz*s, -dx*s + dz*c]; }
function glo(i, u, v){ var a = rad(i), c = Math.cos(a), s = Math.sin(a); return [i.x + u*c - v*s, i.z + u*s + v*c]; }
// 點到物件占地的距離（裡面為負）
function sdf(i, x, z){ var p = loc(i, x, z), a = Math.abs(p[0])-i.w/2, b = Math.abs(p[1])-i.d/2, m = Math.max(a, b); return m <= 0 ? m : Math.hypot(Math.max(a,0), Math.max(b,0)); }
function ext(i){ var a = rad(i), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [(i.w*c+i.d*s)/2, (i.w*s+i.d*c)/2]; }
function clampIn(S, i){ var e = ext(i); i.x = r2(e[0]*2 >= S.W ? S.W/2 : Math.min(S.W-e[0], Math.max(e[0], i.x))); i.z = r2(e[1]*2 >= S.D ? S.D/2 : Math.min(S.D-e[1], Math.max(e[1], i.z))); return i; }
function outside(S, i){ var e = ext(i); return i.x-e[0] < -.02 || i.x+e[0] > S.W+.02 || i.z-e[1] < -.02 || i.z+e[1] > S.D+.02; }
function corners(i){ return [[-1,-1],[1,-1],[1,1],[-1,1]].map(function(k){ return glo(i, k[0]*i.w/2, k[1]*i.d/2); }); }
function overlap(a, b){ // 分離軸；貼齊不算重疊（容許 2 公分）
  var A = corners(a), B = corners(b), ax = [rad(a), rad(a)+Math.PI/2, rad(b), rad(b)+Math.PI/2];
  return ax.every(function(t){ var c = Math.cos(t), s = Math.sin(t);
    function rg(P){ var v = P.map(function(p){ return p[0]*c+p[1]*s; }); return [Math.min.apply(0,v), Math.max.apply(0,v)]; }
    var p = rg(A), q = rg(B); return Math.min(p[1],q[1]) - Math.max(p[0],q[0]) > .02; });
}
// 某點離最近障礙物多遠（牆＋家具）；門口那段前牆不算牆
function clear(S, x, z, items){
  var m = Math.min(x, S.W-x, z), dl = S.door-S.doorW/2, dr = S.door+S.doorW/2, fz = S.D-z, f;
  f = (x < dl || x > dr) ? fz : Math.min(Math.hypot(x-dl, fz), Math.hypot(x-dr, fz));
  if(f < m) m = f;
  for(var k = 0; k < items.length && m > 0; k++){ var v = sdf(items[k], x, z); if(v < m) m = v; }
  return m;
}
function field(S, h){
  var nx = Math.round(S.W/h), nz = Math.round(S.D/h), c = new Float32Array(nx*nz), k = 0;
  for(var j = 0; j < nz; j++) for(var i = 0; i < nx; i++) c[k++] = clear(S, (i+.5)*h, (j+.5)*h, S.items);
  return {nx:nx, nz:nz, h:h, c:c};
}
var NB = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.4142],[1,-1,1.4142],[-1,1,1.4142],[-1,-1,1.4142]];
// 最寬路徑：從門口到每一格，路上最窄處有多寬（桶排序，單位 1 公分半徑）
function widest(S, F){
  var N = F.c.length, best = new Int16Array(N).fill(-1), par = new Int32Array(N).fill(-1), B = [], MAXB = 100, q = new Int16Array(N), k;
  for(k = 0; k <= MAXB; k++) B.push([]);
  for(k = 0; k < N; k++) q[k] = Math.min(MAXB, Math.floor(F.c[k]*100 + 1e-4));
  var j0 = F.nz-1;
  for(var i = 0; i < F.nx; i++){ var x = (i+.5)*F.h; if(Math.abs(x-S.door) < S.doorW/2){ k = j0*F.nx+i; if(q[k] > 0){ best[k] = q[k]; B[q[k]].push(k); } } }
  for(var b = MAXB; b > 0; b--) while(B[b].length){
    k = B[b].pop(); if(best[k] !== b) continue;
    var cx = k%F.nx, cz = (k-cx)/F.nx;
    for(var n = 0; n < 8; n++){ var X = cx+NB[n][0], Z = cz+NB[n][1]; if(X<0||Z<0||X>=F.nx||Z>=F.nz) continue;
      var m = Z*F.nx+X, v = Math.min(b, q[m]); if(v > best[m] && v > 0){ best[m] = v; par[m] = k; B[v].push(m); } }
  }
  return {best:best, par:par, q:q};
}
function near(F, it, dist, fn){ // 走訪物件周圍 dist 內的格子
  var e = ext(it), h = F.h, a = Math.max(0, Math.floor((it.x-e[0]-dist)/h)), b = Math.min(F.nx-1, Math.ceil((it.x+e[0]+dist)/h)), c = Math.max(0, Math.floor((it.z-e[1]-dist)/h)), d = Math.min(F.nz-1, Math.ceil((it.z+e[1]+dist)/h));
  for(var j = c; j <= d; j++) for(var i = a; i <= b; i++){ var v = sdf(it, (i+.5)*h, (j+.5)*h); if(v > 0 && v <= dist) fn(j*F.nx+i, v); }
}
// 走到某物件要經過的最窄走道寬（公尺）與位置
function access(S, F, W, it){
  var top = -1, at = -1; near(F, it, LIM.reach, function(k){ if(W.best[k] > top){ top = W.best[k]; at = k; } });
  if(top <= 0) return {w:0, x:it.x, z:it.z};
  var k = at, lo = 999, p = at; while(k >= 0){ if(W.q[k] < lo){ lo = W.q[k]; p = k; } k = W.par[k]; }
  var i = p%F.nx; return {w:Math.round((2*top/100 + F.h*.5)/.05)*.05, x:(i+.5)*F.h, z:((p-i)/F.nx+.5)*F.h};
}
// 最省力路徑（Dijkstra）：靠近障礙物成本較高，所以會走走道中間
function Heap(){ this.k = []; this.v = []; }
Heap.prototype.push = function(k, v){ var K = this.k, V = this.v, i = K.length; K.push(k); V.push(v); while(i){ var p = (i-1)>>1; if(K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; };
Heap.prototype.pop = function(){ var K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length, i = 0; this.last = n ? K[0] : k; if(!n) return r; this.last = K[0]; while(true){ var c = 2*i+1; if(c >= n) break; if(c+1 < n && K[c+1] < K[c]) c++; if(K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; return r; };
function flood(F, src){
  var N = F.c.length, cost = new Float32Array(N).fill(1e9), par = new Int32Array(N).fill(-1), len = new Float32Array(N), done = new Uint8Array(N), H = new Heap();
  src.forEach(function(k){ cost[k] = 0; H.push(0, k); });
  while(H.k.length){ var k = H.pop(); if(done[k]) continue; done[k] = 1; var cx = k%F.nx, cz = (k-cx)/F.nx;
    for(var n = 0; n < 8; n++){ var X = cx+NB[n][0], Z = cz+NB[n][1]; if(X<0||Z<0||X>=F.nx||Z>=F.nz) continue; var m = Z*F.nx+X; if(done[m] || F.c[m] < .2) continue;
      var s = NB[n][2]*F.h, v = cost[k] + s*(1 + 6*Math.max(0, .5-F.c[m])); if(v < cost[m]-1e-6){ cost[m] = v; par[m] = k; len[m] = len[k]+s; H.push(v, m); } } }
  return {cost:cost, par:par, len:len, F:F};
}
function srcDoor(S, F){ var r = []; for(var i = 0; i < F.nx; i++) if(Math.abs((i+.5)*F.h-S.door) < .16){ var k = (F.nz-1)*F.nx+i; if(F.c[k] > .05) r.push(k); } return r; }
function srcItem(F, it){ var r = []; near(F, it, .4, function(k){ if(F.c[k] >= .2) r.push(k); }); return r; }
function route(G, it){ // 回傳 {len, pts:[[x,z]…]} 由起點到 it
  var F = G.F, b = 1e9, at = -1; near(F, it, .45, function(k){ if(G.cost[k] < b){ b = G.cost[k]; at = k; } });
  if(at < 0) return null;
  var p = [], k = at; while(k >= 0){ var i = k%F.nx; p.push([(i+.5)*F.h, ((k-i)/F.nx+.5)*F.h]); k = G.par[k]; }
  p.reverse(); return {len:G.len[at], pts:p};
}
function thin(p){ // 抽稀＋平滑，畫線與走路動畫用
  if(p.length < 4) return p; var q = p.filter(function(_, i){ return i%4 === 0 || i === p.length-1; });
  for(var t = 0; t < 2; t++) q = q.map(function(a, i){ if(!i || i === q.length-1) return a; return [(q[i-1][0]+2*a[0]+q[i+1][0])/4, (q[i-1][1]+2*a[1]+q[i+1][1])/4]; });
  return q;
}
function area(S, f){ return S.items.reduce(function(a, i){ return a + (f(i) ? i.w*i.d : 0); }, 0); }

/* ---------- 檢查 ---------- */
function analyze(S){
  var items = S.items, A = {ping:S.W*S.D/PING, m2:S.W*S.D}, checks = [], name = function(i){ return CAT[i.t].n; };
  items.forEach(function(i, k){ i.id = i.id || 'i'+k; });
  A.seats = items.reduce(function(a, i){ return a + seatsOf(i); }, 0);
  A.kPct = area(S, function(i){ return i.t === 'kitchen' || i.t === 'prep'; })/A.m2*100;
  var back = area(S, function(i){ return CAT[i.t].c === 'work'; });
  A.dine = (A.m2-back)/PING; A.perSeat = A.seats ? A.dine/A.seats : 0;
  A.showPct = area(S, function(i){ return CAT[i.t].c === 'show'; })/A.m2*100;
  A.used = area(S, function(){ return true; })/A.m2*100;
  function add(lv, t, v, d, o){ checks.push({lv:lv, t:t, v:v, d:d, ids:(o && o.ids) || [], spot:(o && o.spot) || null}); }
  // 重疊與超出
  var bad = {}; items.forEach(function(a, i){ if(outside(S, a)) bad[a.id] = 1; for(var j = i+1; j < items.length; j++) if(overlap(a, items[j])){ bad[a.id] = 1; bad[items[j].id] = 1; } });
  A.bad = Object.keys(bad);
  if(A.bad.length) add('bad', '有東西疊在一起', A.bad.length+' 件', '把標紅的物件移開，後面的計算才會準。', {ids:A.bad});
  var fine = S.W*S.D <= 160 ? .05 : .1, F = field(S, fine), W = widest(S, F), R = field(S, .1);
  var doorG = flood(R, srcDoor(S, R)); A.F = R;
  A.acc = {}; items.forEach(function(i){ A.acc[i.id] = access(S, F, W, i); });
  // 門口淨空
  var zone = {t:'x', x:S.door, z:S.D-.6, w:Math.max(1.2, S.doorW), d:1.2, r:0}, blk = items.filter(function(i){ return overlap(i, zone); });
  add(blk.length ? 'warn' : 'good', '門口淨空', blk.length ? '被擋住' : '有留', blk.length ? blk.map(name).join('、')+' 離門口太近。門內留 120 公分，客人才不會一進門就卡住。' : '門內 120 公分沒有東西，進出順暢。', {ids:blk.map(function(i){ return i.id; })});
  var seat = items.filter(function(i){ return seatsOf(i) > 0; }), show = items.filter(function(i){ return CAT[i.t].c === 'show'; }), cnt = items.filter(function(i){ return i.t === 'counter'; }), kit = items.filter(function(i){ return i.t === 'kitchen'; });
  var target = S.biz === 'retail' ? show.concat(seat) : seat, what = S.biz === 'retail' ? '陳列' : '座位';
  var no = target.concat(cnt).filter(function(i){ return A.acc[i.id].w < LIM.body; });
  if(no.length) add('bad', '走不到的地方', no.length+' 處', no.slice(0,4).map(name).join('、')+' 沒有 50 公分以上的通道可以走到。', {ids:no.map(function(i){ return i.id; })});
  var ok = target.filter(function(i){ return no.indexOf(i) < 0; });
  if(ok.length){
    var lo = ok.reduce(function(a, b){ return A.acc[b.id].w < A.acc[a.id].w ? b : a; }), w = A.acc[lo.id]; A.aisle = w.w;
    var tight = ok.filter(function(i){ return A.acc[i.id].w < LIM.ok-.01; }).map(function(i){ return i.id; }), cm = Math.round(w.w*100);
    add(w.w >= LIM.ok-.01 ? 'good' : w.w >= LIM.low-.01 ? 'warn' : 'bad', '最窄走道', cm >= 120 ? '120 公分以上' : cm+' 公分', w.w >= LIM.ok-.01 ? '每個'+what+'都有 90 公分以上的走道。' : tight.length+' 處'+what+'要經過窄走道。90 公分大約是一人端餐盤、一人側身能錯開的寬度。', {ids:tight, spot:w.w < LIM.ok-.01 ? w : null});
  } else { A.aisle = 0; add('info', '還沒有'+what, '0', '從左邊加入'+what+'，就會開始檢查動線。'); }
  // 櫃檯
  if(!cnt.length) add('warn', '沒有收銀櫃檯', '未放置', '加一個收銀櫃檯，才能模擬結帳動線。');
  else { var rc = route(doorG, cnt[0]), L = rc ? rc.len : 0; A.doorCounter = L;
    if(rc) add(L <= 6 ? 'good' : 'warn', '門口到櫃檯', L.toFixed(1)+' 公尺', L <= 6 ? '客人進門很快就找得到人。' : '距離偏遠，客人進門可能不知道要找誰，可以加指示牌或把櫃檯往前移。', {ids:[cnt[0].id]}); }
  if(S.biz === 'retail'){
    if(show.length) add(A.showPct < 15 ? 'warn' : A.showPct <= 45 ? 'good' : 'warn', '陳列占比', A.showPct.toFixed(0)+'%', A.showPct < 15 ? '商品偏少，空間可能顯得空。' : A.showPct <= 45 ? '商品和走道比例適中（參考 15～45%）。' : '陳列偏滿，客人容易覺得擠。');
  } else if(A.seats){
    var ps = A.perSeat, S2 = S.biz === 'service';
    if(!S2) add(ps < .4 ? 'warn' : ps <= 1 ? 'good' : 'info', '每席空間', ps.toFixed(2)+' 坪', ps < .4 ? '偏擠，翻桌快的小吃店還可以，想讓客人久坐就要減桌。' : ps <= 1 ? '舒適度和座位數平衡（參考 0.4～1 坪）。' : '很寬鬆。租金壓力大的話，還有加座位的空間。');
  }
  var from = kit[0] || items.filter(function(i){ return i.t === 'prep'; })[0] || cnt[0];
  if(S.biz === 'food'){
    if(!kit.length) add('warn', '沒有廚房', '未放置', '餐飲店請放入廚房，才能計算出餐動線。');
    else add(A.kPct < 15 ? 'warn' : A.kPct <= 40 ? 'good' : 'warn', '廚房占比', A.kPct.toFixed(0)+'%', A.kPct < 15 ? '偏小，確認冷藏、備料、洗滌放得下。' : A.kPct <= 40 ? '在常見範圍（參考 15～40%）。' : '偏大，會壓縮座位和營業額。', {ids:kit.map(function(i){ return i.id; })});
  }
  var G2 = null; if(from && seat.length){ G2 = flood(R, srcItem(R, from));
    var ls = seat.map(function(i){ var r = route(G2, i); return r ? {i:i, l:r.len} : null; }).filter(Boolean);
    if(ls.length && S.biz === 'food'){ A.serve = ls.reduce(function(a, b){ return a+b.l; }, 0)/ls.length; var far = ls.reduce(function(a, b){ return b.l > a.l ? b : a; });
      add(A.serve <= 7 ? 'good' : 'warn', '送餐平均距離', A.serve.toFixed(1)+' 公尺', '從'+name(from)+'出發，最遠的一桌 '+far.l.toFixed(1)+' 公尺。'+(A.serve <= 7 ? '' : '可以加中途備餐台，或把出餐口往座位移。'), {ids:[far.i.id]}); } }
  var wc = items.filter(function(i){ return i.t === 'wc'; })[0];
  if(S.biz !== 'retail' && !wc) add('info', '沒有洗手間', '未放置', '是否一定要設，請依當地主管機關規定確認。');
  else if(wc && A.acc[wc.id].w < LIM.low-.01) add('warn', '往洗手間的走道', A.acc[wc.id].w < LIM.body ? '走不過去' : Math.round(A.acc[wc.id].w*100)+' 公分', A.acc[wc.id].w < LIM.body ? '被擋住了，把旁邊的東西移開。' : '偏窄，客人來回會碰到別桌。', {ids:[wc.id], spot:A.acc[wc.id]});
  var ord = {bad:0, warn:1, info:2, good:3}; checks.sort(function(a, b){ return ord[a.lv]-ord[b.lv]; });
  A.checks = checks; A.nBad = checks.filter(function(c){ return c.lv === 'bad'; }).length; A.nWarn = checks.filter(function(c){ return c.lv === 'warn'; }).length;
  // 路線
  A.routes = {}; var cG = cnt.length ? flood(R, srcItem(R, cnt[0])) : null;
  target.forEach(function(i){ var a = route(doorG, i); if(!a) return; var b = cG && route(cG, i); A.routes[i.id] = {in_:thin(a.pts), pay:b ? thin(b.pts).slice().reverse() : null, serve:null, li:a.len, raw:a.pts, rawPay:b ? b.pts : null}; if(G2){ var s = route(G2, i); if(s){ A.routes[i.id].serve = thin(s.pts); A.routes[i.id].rawServe = s.pts; } } });
  if(cnt.length){ var out = route(doorG, cnt[0]); A.out = out ? thin(out.pts).slice().reverse() : null; A.rawOut = out ? out.pts : null; }
  return A;
}

/* ---------- 來客模擬 ---------- */
function rng(s){ return function(){ s |= 0; s = s+0x6D2B79F5|0; var t = Math.imul(s^s>>>15, 1|s); t = t+Math.imul(t^t>>>7, 61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function partySize(biz, u){ if(biz === 'service') return 1; if(biz === 'retail') return u < .6 ? 1 : 2; return u < .25 ? 1 : u < .7 ? 2 : u < .85 ? 3 : 4; }
// p:{rate 組/時, stay 分, spend 元/人, wait 分, mins 模擬分鐘}
function simulate(S, A, p, seed){
  var R = rng(seed || 1), retail = S.biz === 'retail', log = [], t = 0, tabs = [];
  S.items.forEach(function(i){ var n = seatsOf(i); if(!n || (A.acc[i.id] || {w:0}).w < LIM.body) return; if(i.t === 'bar') for(var k = 0; k < n; k++) tabs.push({id:i.id, n:1, s:k, free:0}); else tabs.push({id:i.id, n:n, s:0, free:0}); });
  var shows = S.items.filter(function(i){ return CAT[i.t].c === 'show' && i.t !== 'fit' && (A.acc[i.id] || {w:0}).w >= LIM.body; });
  var cap = Math.max(1, Math.floor((A.m2*(1-A.used/100))/2)), inside = [], tills = S.items.filter(function(i){ return i.t === 'counter'; }).map(function(){ return 0; });
  while(true){
    t += -Math.log(1-R())*60/p.rate; if(t >= p.mins) break;
    var n = partySize(S.biz, R()), stay = p.stay*(.7+.6*R()), e = {t:t, n:n, seat:null, at:null, end:null};
    log.push(e);
    if(retail){
      inside = inside.filter(function(x){ return x > t; });
      if(!shows.length || inside.length+n > cap) continue;
      e.stops = []; for(var q = 0, m = 2+Math.floor(R()*3); q < m; q++) e.stops.push(shows[Math.floor(R()*shows.length)].id);
      var fin = t+stay; if(tills.length){ var b = tills.indexOf(Math.min.apply(0, tills)), st = Math.max(fin, tills[b]); tills[b] = st+1.5; fin = st+1.5; }
      e.at = t; e.end = fin; e.seat = e.stops[0]; for(q = 0; q < n; q++) inside.push(fin); continue;
    }
    // 先找剛好坐得下的最小桌；都滿了就等最快空出來的
    var pick = null; tabs.forEach(function(b){ if(b.n < n) return; var at = Math.max(t, b.free); if(at-t > p.wait) return; if(!pick || at < pick.at-1e-9 || (Math.abs(at-pick.at) < 1e-9 && b.n < pick.b.n)) pick = {b:b, at:at}; });
    var bars = null; if(!pick && n === 2){ /* 兩人也可以坐吧台相鄰座 */ for(var k2 = 0; k2+1 < tabs.length; k2++){ var a = tabs[k2], c = tabs[k2+1]; if(a.id === c.id && a.n === 1 && c.n === 1){ var at2 = Math.max(t, a.free, c.free); if(at2-t <= p.wait && (!bars || at2 < bars.at)) bars = {a:a, c:c, at:at2}; } } }
    if(pick){ e.seat = pick.b.id; e.s = pick.b.s; e.cap = pick.b.n; e.at = pick.at; e.end = pick.at+stay; pick.b.free = e.end+3; }
    else if(bars){ e.seat = bars.a.id; e.s = bars.a.s; e.cap = 2; e.at = bars.at; e.end = bars.at+stay; bars.a.free = bars.c.free = e.end+3; }
  }
  return {log:log, tabs:tabs, cap:cap};
}
function simStats(S, A, p){
  var N = 40, o = {served:0, lost:0, guests:0, wait:0, fillN:0, fillD:0, busy:0, parties:0, lostBig:0}, hrs = p.mins/60, tot = 0;
  for(var s = 1; s <= N; s++){ var r = simulate(S, A, p, s*7919); tot = r.tabs.reduce(function(a, b){ return a+b.n; }, 0);
    r.log.forEach(function(e){ o.parties++; if(e.at == null){ o.lost++; if(e.n > 2) o.lostBig++; return; } o.served++; o.guests += e.n; o.wait += e.at-e.t; if(e.cap){ o.fillN += e.n; o.fillD += e.cap; o.busy += Math.max(0, Math.min(e.end, p.mins)-e.at)*e.cap; } }); }
  var q = {parties:o.parties/N/hrs, served:o.served/N/hrs, lost:o.lost/N/hrs, guests:o.guests/N/hrs, wait:o.served ? o.wait/o.served : 0, fill:o.fillD ? o.fillN/o.fillD : 0, busy:tot ? Math.min(1, o.busy/N/(tot*p.mins)) : 0, lostBig:o.lost ? o.lostBig/o.lost : 0};
  q.rev = q.guests*p.spend; q.lostPct = q.parties ? q.lost/q.parties : 0; q.tips = [];
  if(S.biz !== 'retail' && !tot) q.tips.push('店裡還沒有走得到的座位，先加幾張桌子。');
  else {
    if(q.lostPct > .15) q.tips.push(S.biz === 'retail' ? '店內常常滿人，可以縮減陳列或加快結帳。' : '每小時約有 '+q.lost.toFixed(1)+' 組等不到位子離開。可以加座位、縮短用餐時間，或引導外帶。');
    if(S.biz === 'food' && q.fill < .65 && o.fillD) q.tips.push('坐下的桌子平均只坐滿 '+Math.round(q.fill*100)+'%，常有兩人佔四人桌。把部分四人桌換成兩人桌，可以併也可以分。');
    if(q.lostPct > .1 && q.lostBig > .6 && S.biz === 'food') q.tips.push('離開的多半是 3 人以上，大桌可能不夠。');
    if(S.biz !== 'retail' && q.busy < .35) q.tips.push('座位使用率只有 '+Math.round(q.busy*100)+'%，座位夠用，重點放在增加來客。');
    if(!q.tips.length) q.tips.push('目前的座位和來客量大致平衡。');
  }
  return q;
}
// 兩件物品之間的路（零售客人逛下一區用），結果快取在 A
function between(S, A, a, b){
  A.btw = A.btw || {}; var key = a+'>'+b; if(A.btw[key] !== undefined) return A.btw[key];
  A.fl = A.fl || {}; var f = function(id){ return S.items.filter(function(i){ return i.id === id; })[0]; }, ia = f(a), ib = f(b);
  if(!ia || !ib || a === b) return A.btw[key] = null;
  var g = A.fl[a] || (A.fl[a] = flood(A.F, srcItem(A.F, ia))), r = route(g, ib); return A.btw[key] = r ? {pts:thin(r.pts), raw:r.pts} : null;
}
// 人流熱度：依動畫那一次的來客，把走過的格子累加
function heat(S, A, log){
  var F = A.F, g = new Float32Array(F.nx*F.nz);
  function put(p, w){ if(!p) return; p.forEach(function(a){ g[Math.min(F.nz-1, Math.floor(a[1]/F.h))*F.nx + Math.min(F.nx-1, Math.floor(a[0]/F.h))] += w; }); }
  log.forEach(function(e){ if(e.at == null) return; (e.stops || [e.seat]).forEach(function(id, k){ var r = A.routes[id]; if(!r) return; if(!k) put(r.raw, e.n); else { var bt = between(S, A, e.stops[k-1], id); if(bt) put(bt.raw, e.n); } if(!e.stops || k === e.stops.length-1) put(r.rawPay, e.n); if(r.rawServe && !e.stops && S.biz === 'food') put(r.rawServe, 2); }); put(A.rawOut, e.n); });
  // 模糊三次，讓線變成面
  for(var t = 0; t < 4; t++){ var o = new Float32Array(g.length); for(var z = 0; z < F.nz; z++) for(var x = 0; x < F.nx; x++){ var s = 0, n = 0; for(var b = -1; b <= 1; b++) for(var a = -1; a <= 1; a++){ var X = x+a, Z = z+b; if(X<0||Z<0||X>=F.nx||Z>=F.nz) continue; s += g[Z*F.nx+X]; n++; } o[z*F.nx+x] = s/n; } g = o; }
  var m = 0; for(var i = 0; i < g.length; i++) if(g[i] > m) m = g[i]; return {g:g, max:m, F:F};
}

/* ---------- 範例 ---------- */
function T(n, biz, W, D, door, doorW, sim, list, note){ return {n:n, biz:biz, W:W, D:D, door:door, doorW:doorW, sim:sim, note:note, items:list}; }
var PRE = {
  cafe:T('早午餐咖啡店', 'food', 8, 7.5, 2.4, 1.2, {rate:10, stay:60, spend:260, wait:10}, [
    mk('kitchen',1.7,1.35,0,3.4,2.7), mk('counter',1.6,3.5,0,2.2,.6), mk('wc',7.2,.8,0,1.6,1.6),
    mk('t4',7.2,2.6,90), mk('t4',7.2,4.1,90), mk('t4',7.2,5.6,90), mk('t2',4.6,2.9,90), mk('t2',4.6,3.9,90), mk('t2',4.6,4.9,90), mk('t2',4.6,5.9,90), mk('bar',.45,5.6,270,2.4,.9), mk('plant',7.7,7.2), mk('plant',4.6,.4)], '四人桌、兩人桌、吧台混搭，動線寬鬆。'),
  noodle:T('巷口麵店（太擠版）', 'food', 5, 9, 2.5, 1, {rate:24, stay:25, spend:130, wait:5}, [
    mk('kitchen',1.65,1.3,0,3.3,2.6), mk('wc',4.35,.7,0,1.3,1.4), mk('counter',1.2,8.3,0,1.2,.6), mk('fridge',3.4,8.4,0,1.2,.7),
    mk('t4',.8,3.6,90), mk('t4',.8,4.9,90), mk('t4',.8,6.2,90), mk('t4',4.2,3.3,90), mk('t4',4.2,4.55,90), mk('t4',4.2,5.8,90), mk('t4',4.2,7.05,90), mk('t2',2.5,4.2), mk('t2',2.5,6.1)], '故意塞太多桌子，練習看出問題並調整。'),
  noodle2:T('巷口麵店（改善版）', 'food', 5, 9, 2.5, 1, {rate:24, stay:25, spend:130, wait:5}, [
    mk('kitchen',1.65,1.3,0,3.3,2.6), mk('wc',4.35,.7,0,1.3,1.4), mk('counter',.8,8.3,0,1.2,.6), mk('fridge',4.4,8.4,0,1.2,.7),
    mk('t4',.8,3.6,90), mk('t2',.75,4.65,90), mk('t2',.75,5.45,90), mk('t2',.75,6.25,90), mk('t2',.75,7.05,90), mk('t4',4.2,4.2,90), mk('t2',4.25,5.3,90), mk('t2',4.25,6.1,90), mk('t2',4.25,6.9,90)], '同一間店，拿掉中間的桌子、四人桌換成兩人桌。'),
  shop:T('服飾選物店', 'retail', 6, 8, 3, 1.4, {rate:20, stay:15, spend:680, wait:0}, [
    mk('store',1.1,.8,0,2.2,1.6), mk('fit',3,.55,0,1,1.1), mk('fit',4.1,.55,0,1,1.1), mk('counter',4.8,2.3,0,1.8,.6), mk('shelf',.2,4.3,270,3.6,.4), mk('shelf',5.8,4.9,90,3,.4), mk('isle',3,4.1,0,1.6,.9), mk('rack',1.8,5.9,90,1.4,.6), mk('rack',4.2,5.9,90,1.4,.6), mk('plant',.4,7.6), mk('plant',5.6,7.6)], '中島擋住視線，引導客人繞一圈。'),
  beauty:T('美容舒壓工作室', 'service', 6, 9, 1.6, 1, {rate:4, stay:75, spend:1500, wait:10}, [
    mk('counter',4.6,7.4,0,1.8,.6), mk('wait',.35,5.9,270,1.8,.5), mk('wc',.8,.8,0,1.6,1.6), mk('store',.8,2.7,0,1.6,1.6), mk('wall',4.6,2.0,0,2.8,.1), mk('wall',4.6,4.05,0,2.8,.1), mk('bed',4.9,1.0,90), mk('bed',4.9,3.0,90), mk('bed',4.9,5.1,90), mk('plant',.4,8.6), mk('plant',5.6,8.6)], '三床用隔間分開，走道集中在左側。'),
  blank:T('空白店面', 'food', 6, 8, 3, 1.2, {rate:10, stay:45, spend:200, wait:10}, [], '從空店面開始。')
};
function preset(k){ var p = JSON.parse(JSON.stringify(PRE[k])); p.items.forEach(function(i, n){ i.id = 'p'+n; clampIn(p, i); }); p.key = k; return p; }
// 還原備份時清理：只留認得的欄位與合理範圍
function clean(o){
  function num(v, a, b, d){ v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }
  if(!o || !Array.isArray(o.items)) return null;
  var s = {n:String(o.n || '我的店').slice(0,30), biz:BIZ[o.biz] ? o.biz : 'food', W:r2(num(o.W,2.5,20,6)), D:r2(num(o.D,2.5,20,8)), doorW:r2(num(o.doorW,.8,3,1.2)), items:[]}, m = o.sim || {};
  s.doorW = Math.min(s.doorW, s.W-.4); s.door = r2(num(o.door, s.doorW/2+.1, s.W-s.doorW/2-.1, s.W/2));
  s.sim = {rate:num(m.rate,1,120,10), stay:num(m.stay,3,240,45), spend:num(m.spend,10,20000,200), wait:num(m.wait,0,60,10)};
  o.items.slice(0,150).forEach(function(i, k){ var c = i && Object.prototype.hasOwnProperty.call(CAT, i.t) && CAT[i.t]; if(!c) return; var q = c.rs || [c.w,c.w,c.d,c.d]; s.items.push(clampIn(s, {id:'c'+k, t:i.t, x:num(i.x,0,20,1), z:num(i.z,0,20,1), r:((Math.round(num(i.r,-720,720,0)/45)*45)%360+360)%360, w:r2(num(i.w,q[0],q[1],c.w)), d:r2(num(i.d,q[2],q[3],c.d))})); });
  return s;
}
return {PING:PING, CAT:CAT, CATS:CATS, BIZ:BIZ, LIM:LIM, PRE:PRE, preset:preset, clean:clean, seatsOf:seatsOf, sdf:sdf, ext:ext, glo:glo, loc:loc, clampIn:clampIn, overlap:overlap, outside:outside, clear:clear, analyze:analyze, simulate:simulate, simStats:simStats, heat:heat, between:between, r2:r2};
});
