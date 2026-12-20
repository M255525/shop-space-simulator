import { createRequire } from 'module'; import assert from 'assert';
const E = createRequire(import.meta.url)('../engine.js'); let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const it = (t, x, z, r=0, w, d, id) => ({t, x, z, r, w:w??E.CAT[t].w, d:d??E.CAT[t].d, id});
const shop = (items, o={}) => ({biz:'food', W:6, D:8, door:3, doorW:1.2, items, ...o});
// 走道寬：兩面隔牆夾出已知寬度的通道，桌子在通道後面
for (const g of [.6,.75,.8,.9,1.05]) { const L = 3-g/2, S = shop([it('wall',L/2,4,0,L,.1,'a'), it('wall',6-L/2,4,0,L,.1,'b'), it('t2',3,1.5,0,undefined,undefined,'t')]); const w = E.analyze(S).acc.t.w; ok(Math.abs(w-g) <= .051, `gap ${g} got ${w}`); }
// 完全封死
{ const A = E.analyze(shop([it('wall',3,4,0,6,.1,'a'), it('t2',3,1.5,0,undefined,undefined,'t')])); ok(A.acc.t.w === 0); ok(A.checks.some(c => c.t === '走不到的地方')); ok(E.simulate(shop([it('wall',3,4,0,6,.1,'a')]),A,{rate:10,stay:40,spend:1,wait:5,mins:60},1).log.every(e => e.at == null)); }
// 門寬是上限
{ const A = E.analyze(shop([it('t2',3,1.5,0,undefined,undefined,'t')], {doorW:.8})); ok(Math.abs(A.acc.t.w-.8) < .06, 'door '+A.acc.t.w); }
// 旋轉與重疊
ok(E.overlap(it('t4',2,2), it('t4',2.5,2))); ok(!E.overlap(it('t4',2,2), it('t4',3.2,2))); ok(E.overlap(it('wall',2,2,90), it('t2',2,2.9)));
{ const e = E.ext(it('wall',0,0,90,4,.1)); ok(Math.abs(e[0]-.05) < 1e-6 && Math.abs(e[1]-2) < 1e-6); const p = E.glo(it('t2',1,1,90), .3, .1), q = E.loc(it('t2',1,1,90), p[0], p[1]); ok(Math.abs(q[0]-.3) < 1e-9 && Math.abs(q[1]-.1) < 1e-9); }
// 模擬：同一張桌子同時間只有一組；人數不超過座位；等待不超過上限
for (const k of ['cafe','noodle','noodle2','beauty']) { const S = E.preset(k), A = E.analyze(S), p = {...S.sim, mins:180}, r = E.simulate(S,A,p,5), by = {};
  r.log.forEach(e => { if (e.at == null) return; ok(e.n <= e.cap); ok(e.at-e.t <= p.wait+1e-6); const key = e.seat+'/'+e.s; (by[key] ??= []).push([e.at,e.end]); });
  Object.values(by).forEach(v => { v.sort((a,b) => a[0]-b[0]); for (let i=1;i<v.length;i++) ok(v[i][0] >= v[i-1][1], k+' 桌位重複'); }); }
// 座位充足時沒有人離開；來客守恆
{ const S = E.preset('cafe'), A = E.analyze(S), q = E.simStats(S,A,{...S.sim,rate:2,mins:120}); ok(q.lost < .05); ok(Math.abs(q.parties-q.served-q.lost) < 1e-9); ok(Math.abs(q.parties-2) < .5); const z = E.simStats(S,A,{...S.sim,rate:60,mins:120}); ok(z.lost > 20); ok(z.busy <= 1); }
// 備份清理
ok(E.clean(null) === null); ok(E.clean({items:[{t:'constructor'},{t:'<img>'},{t:'t2',x:'a',z:999}], W:999}).items.length === 1); ok(E.clean({items:[],W:999}).W === 20);
const t0 = performance.now(); { const S = {...E.preset('cafe'), W:20, D:20}; E.analyze(S); } const big = performance.now()-t0;
for (const k of Object.keys(E.PRE)) { const S = E.preset(k), t = performance.now(), A = E.analyze(S), ms = performance.now()-t, q = E.simStats(S,A,{...S.sim,mins:120}); console.log(`\n${S.n} ${A.ping.toFixed(1)}坪 ${A.seats}席 ${ms|0}ms 接待${q.served.toFixed(1)} 離開${q.lost.toFixed(1)} 坐滿${(q.fill*100)|0}% 使用${(q.busy*100)|0}% 營收${q.rev|0} | ${q.tips.join(' / ')}`); A.checks.forEach(c => console.log('  ',c.lv,c.t,c.v)); if (k !== 'noodle' && k !== 'blank') ok(A.nBad === 0, k); }
ok(E.analyze(E.preset('noodle')).nBad > 0);
console.log(`\n${n} 項通過，20×20 公尺分析 ${big|0}ms`);
