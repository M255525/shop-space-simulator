/* 3D 場景：家具、牆、人物、視角。只負責畫，不碰計算與介面。 */
window.SCN = function(canvas, cb){
'use strict';
var T = THREE, E = SSS, S, A, mode = '3d', items = {}, hits = [], sel = null, dirty = true, figs = [];
var R = new T.WebGLRenderer({canvas:canvas, antialias:true, preserveDrawingBuffer:false});
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
var sc = new T.Scene(), MAT_BG = new T.Color('#1C574A'), SKY = new T.Color('#DDE9EC'); sc.background = MAT_BG;
var cam = new T.PerspectiveCamera(40, 1, .05, 200), top = new T.OrthographicCamera(-5, 5, 5, -5, .1, 100), eye = new T.PerspectiveCamera(68, 1, .05, 100);
var oc = new T.OrbitControls(cam, canvas); oc.maxPolarAngle = 1.42; oc.minDistance = 2; oc.maxDistance = 60; oc.addEventListener('change', inval);
var ot = new T.OrbitControls(top, canvas); ot.enableRotate = false; ot.enabled = false; ot.mouseButtons = {LEFT:T.MOUSE.PAN, MIDDLE:T.MOUSE.DOLLY, RIGHT:T.MOUSE.PAN}; ot.touches = {ONE:T.TOUCH.PAN, TWO:T.TOUCH.DOLLY_PAN}; ot.addEventListener('change', inval);
var hemi = new T.HemisphereLight('#FFFFFF', '#C9D2CB', 2.2), sun = new T.DirectionalLight('#FFF4E0', 2.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sc.add(hemi, sun, sun.target);
var gShop = new T.Group(), gItems = new T.Group(), gFlow = new T.Group(), gPeople = new T.Group(), gMark = new T.Group(); sc.add(gShop, gItems, gFlow, gPeople, gMark);
function inval(){ dirty = true; }

/* 材質 */
var MC = {};
function m(c, r, o){ var k = c+(r || .7)+(o || 1); return MC[k] || (MC[k] = new T.MeshStandardMaterial({color:c, roughness:r || .7, transparent:o < 1, opacity:o || 1})); }
var WOOD = '#D8A56C', WOOD2 = '#B67C45', FOAM = '#F7F6F1', SEAT = '#E2603A', STEEL = '#B9C3C6', DARK = '#2C3F3C', GLASS = '#BFE3EA', LEAF = '#4E8F57';
var GEO = {};
function box(g, w, h, d, mat, x, y, z, rr){ // y 為底部
  var r = Math.min(rr == null ? .025 : rr, w/2.1, h/2.1, d/2.1), k = [w,h,d,r].map(function(n){ return n.toFixed(3); }).join();
  var ge = GEO[k] || (GEO[k] = r > .004 ? new T.RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)), o = new T.Mesh(ge, mat); o.position.set(x || 0, (y || 0)+h/2, z || 0); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
function cyl(g, r1, r2, h, mat, x, y, z){ var k = 'c'+[r1,r2,h].join(), ge = GEO[k] || (GEO[k] = new T.CylinderGeometry(r1, r2, h, 28)), o = new T.Mesh(ge, mat); o.position.set(x || 0, (y || 0)+h/2, z || 0); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
function ball(g, r, mat, x, y, z){ var k = 's'+r, ge = GEO[k] || (GEO[k] = new T.SphereGeometry(r, 18, 12)), o = new T.Mesh(ge, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }
function label(txt, size, fg, bg){
  var c = document.createElement('canvas'), x = c.getContext('2d'), f = '700 44px "Noto Sans TC","Microsoft JhengHei",sans-serif'; x.font = f; var w = Math.ceil(x.measureText(txt).width)+36; c.width = w; c.height = 68; x.font = f;
  if(bg){ x.fillStyle = bg; x.beginPath(); if(x.roundRect) x.roundRect(0, 0, w, 68, 16); else x.rect(0, 0, w, 68); x.fill(); }
  x.fillStyle = fg; x.textBaseline = 'middle'; x.fillText(txt, 18, 36);
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; var s = new T.Sprite(new T.SpriteMaterial({map:t, depthTest:false, transparent:true})); s.scale.set(size*w/68, size, 1); s.renderOrder = 20; s.userData.tmp = 1; return s; }
function wipe(g){ for(var i = g.children.length-1; i >= 0; i--){ var o = g.children[i]; o.traverse(function(q){ if(q.userData.tmp){ if(q.geometry && q.type !== 'Sprite') q.geometry.dispose(); if(q.material){ if(q.material.map) q.material.map.dispose(); q.material.dispose(); } } }); g.remove(o); } }

/* 家具：局部座標，原點在占地中心 */
function chair(g, x, z, back){ // back：椅背朝向（弧度，0＝背對 +z）
  var q = new T.Group(); box(q, .42, .06, .42, m(SEAT), 0, .42, 0, .03); box(q, .42, .42, .05, m(SEAT), 0, .48, .2, .02); [[-.17,-.17],[.17,-.17],[-.17,.17],[.17,.17]].forEach(function(p){ cyl(q, .016, .016, .42, m(WOOD2), p[0], 0, p[1]); }); q.position.set(x, 0, z); q.rotation.y = back; g.add(q); }
function table(g, w, d){ box(g, w, .045, d, m(WOOD, .5), 0, .7, 0, .02); cyl(g, .04, .04, .7, m(DARK), w > 1 ? -w/2+.2 : 0, 0, 0); if(w > 1) cyl(g, .04, .04, .7, m(DARK), w/2-.2, 0, 0); cyl(g, .2, .22, .025, m(DARK), w > 1 ? -w/2+.2 : 0, 0, 0); if(w > 1) cyl(g, .2, .22, .025, m(DARK), w/2-.2, 0, 0); }
var GOODS = ['#E2603A', '#F0B429', '#4B8FB3', '#7FA98F', '#F7F6F1', '#C9785D'];
function room(g, i, H, col){ var w = i.w, d = i.d, t = .07; box(g, w, .02, d, m(col), 0, 0, 0, 0); box(g, w, H, t, m(FOAM), 0, 0, -d/2+t/2, 0); box(g, t, H, d, m(FOAM), -w/2+t/2, 0, 0, 0); box(g, t, H, d, m(FOAM), w/2-t/2, 0, 0, 0); var dw = Math.min(.75, w-.3), a = w-dw-.12; if(a > .05) box(g, a, H, t, m(FOAM), -w/2+a/2, 0, d/2-t/2, 0); box(g, .12, H, t, m(FOAM), w/2-.06, 0, d/2-t/2, 0); box(g, dw-.04, H*.9, .035, m(WOOD), w/2-.12-dw/2, 0, d/2-.05, 0); }
var BUILD = {
  t2:function(g){ table(g, .68, .62); chair(g, 0, .5, 0); chair(g, 0, -.5, Math.PI); },
  t4:function(g){ table(g, 1.18, .72); [-.29, .29].forEach(function(x){ chair(g, x, .55, 0); chair(g, x, -.55, Math.PI); }); },
  t6:function(g){ cyl(g, .6, .6, .045, m(WOOD, .5), 0, .7, 0); cyl(g, .06, .06, .7, m(DARK)); cyl(g, .32, .34, .03, m(DARK)); for(var k = 0; k < 6; k++){ var a = k*Math.PI/3; chair(g, Math.sin(a)*.74, Math.cos(a)*.74, a); } },
  bar:function(g, i){ box(g, i.w, .05, .42, m(WOOD, .5), 0, 1, -.22, .02); box(g, i.w-.1, 1, .06, m(FOAM), 0, 0, -.38, .01); var n = E.seatsOf(i), p = i.w/n; for(var k = 0; k < n; k++){ var x = -i.w/2+p*(k+.5); cyl(g, .17, .17, .06, m(SEAT), x, .68, .2); cyl(g, .022, .022, .68, m(DARK), x, 0, .2); cyl(g, .17, .18, .02, m(DARK), x, 0, .2); } },
  sofa:function(g, i){ [1, -1].forEach(function(s){ box(g, i.w-.1, .3, .6, m('#5E8C87'), 0, .12, s*(i.d/2-.32), .06); box(g, i.w-.1, .5, .16, m('#5E8C87'), 0, .3, s*(i.d/2-.1), .05); }); box(g, .9, .05, .5, m(WOOD, .5), 0, .4, 0, .02); box(g, .7, .4, .3, m(DARK), 0, 0, 0, .02); },
  bed:function(g){ box(g, .72, .42, 1.85, m(FOAM), 0, .1, 0, .03); box(g, .74, .14, 1.87, m('#8FB8AE'), 0, .52, 0, .06); box(g, .45, .1, .3, m(FOAM), 0, .66, -.72, .04); cyl(g, .14, .14, .05, m(SEAT), .3, .45, -.6).visible = false; },
  hair:function(g){ box(g, .8, 1.7, .05, m(WOOD), 0, 0, -.6, .01); box(g, .6, 1, .02, m(GLASS, .1), 0, .6, -.565, .01); box(g, .7, .04, .25, m(WOOD), 0, .75, -.45, .01); box(g, .55, .16, .5, m(DARK), 0, .42, .2, .05); box(g, .55, .5, .12, m(DARK), 0, .55, .42, .04); cyl(g, .05, .05, .42, m(STEEL), 0, 0, .2); cyl(g, .24, .26, .03, m(STEEL), 0, 0, .2); },
  counter:function(g, i){ box(g, i.w, .92, i.d, m('#F0B429'), 0, 0, 0, .03); box(g, i.w+.04, .05, i.d+.04, m(WOOD, .5), 0, .92, 0, .015); box(g, .3, .24, .04, m(DARK), i.w/2-.35, 1.02, 0, .01); box(g, .1, .06, .1, m(DARK), i.w/2-.35, .97, 0, .01); },
  kitchen:function(g, i, H){ var w = i.w, d = i.d, h = H > 2 ? 1.1 : .9; box(g, w, .02, d, m('#C9D5D6'), 0, 0, 0, 0); box(g, w, H > 2 ? H : 1.2, .06, m(FOAM), 0, 0, -d/2+.03, 0); box(g, .06, h, d, m(FOAM), -w/2+.03, 0, 0, 0); box(g, .06, h, d, m(FOAM), w/2-.03, 0, 0, 0); box(g, w-.9, h, .06, m(FOAM), -.45, 0, d/2-.03, 0); box(g, w-.9, .04, .3, m(WOOD), -.45, h, d/2-.1, .01);
    box(g, w-.2, .85, .6, m(STEEL, .35), 0, 0, -d/2+.38, .01); var n = Math.max(1, Math.floor((w-.8)/.5)); for(var k = 0; k < Math.min(n, 4); k++){ cyl(g, .15, .15, .03, m(DARK), -w/2+.45+k*.45, .85, -d/2+.38); if(k < 2) cyl(g, .14, .12, .16, m(k ? SEAT : '#8A979A', .4), -w/2+.45+k*.45, .88, -d/2+.38); } if(d > 2) box(g, Math.max(.6, w-2), .85, .55, m(STEEL, .35), 0, 0, .15, .01); box(g, .6, Math.min(1.8, H > 2 ? 1.8 : 1.15), .6, m('#E9EEEE', .4), w/2-.4, 0, -d/2+.38, .02); },
  prep:function(g, i){ box(g, i.w, .04, i.d, m(STEEL, .35), 0, .82, 0, .01); box(g, i.w-.1, .03, i.d-.1, m(STEEL, .35), 0, .3, 0, .01); [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(p){ cyl(g, .02, .02, .82, m(STEEL, .35), p[0]*(i.w/2-.06), 0, p[1]*(i.d/2-.06)); }); box(g, .35, .03, .25, m(WOOD), -.2, .86, 0, .01); },
  wc:function(g, i, H){ room(g, i, H, '#A9CBD6'); box(g, .36, .38, .5, m('#FFFFFF', .3), -i.w/2+.42, 0, -i.d/2+.4, .08); box(g, .4, .36, .16, m('#FFFFFF', .3), -i.w/2+.42, .36, -i.d/2+.17, .03); cyl(g, .18, .12, .12, m('#FFFFFF', .3), i.w/2-.32, .7, -i.d/2+.3); },
  store:function(g, i, H){ room(g, i, H, '#D9CDB8'); for(var k = 0; k < 3; k++) box(g, .42, .32, .38, m(WOOD), -i.w/2+.35+(k%2)*.46, k > 1 ? .33 : .02, -i.d/2+.35, .01); },
  shelf:function(g, i){ box(g, i.w, 1.85, .03, m(WOOD2), 0, 0, -i.d/2+.015, 0); [-1, 1].forEach(function(s){ box(g, .03, 1.85, i.d, m(WOOD2), s*(i.w/2-.015), 0, 0, 0); }); for(var y = 0; y < 4; y++){ box(g, i.w, .03, i.d, m(WOOD), 0, .1+y*.45, 0, 0); var n = Math.floor(i.w/.3); for(var k = 0; k < n; k++) if((k*7+y*3)%5) box(g, .2, .16+((k*3+y)%3)*.06, i.d*.55, m(GOODS[(k+y*2)%6]), -i.w/2+i.w*(k+.5)/n, .13+y*.45, .02, .01); } },
  isle:function(g, i){ box(g, i.w, .5, i.d, m(WOOD2), 0, 0, 0, .02); box(g, i.w*.72, .32, i.d*.6, m(WOOD), 0, .5, 0, .02); var n = Math.floor(i.w/.28); for(var k = 0; k < n; k++){ var x = -i.w/2+i.w*(k+.5)/n; [-1, 1].forEach(function(s){ box(g, .16, .12, .12, m(GOODS[(k+(s > 0 ? 2 : 0))%6]), x, .5, s*i.d*.4, .015); }); if(Math.abs(x) < i.w*.32) box(g, .16, .2, .2, m(GOODS[(k+4)%6]), x, .82, 0, .02); } },
  rack:function(g, i){ [-1, 1].forEach(function(s){ cyl(g, .02, .02, 1.4, m(DARK), s*(i.w/2-.05), 0, 0); box(g, .05, .04, i.d-.05, m(DARK), s*(i.w/2-.05), 0, 0, .01); }); box(g, i.w-.1, .03, .03, m(DARK), 0, 1.38, 0, .01); var n = Math.floor((i.w-.2)/.11); for(var k = 0; k < n; k++) box(g, .05, .75+(k%3)*.08, .42, m(GOODS[(k*2+1)%6]), -i.w/2+.15+k*.11, .5, 0, .015); },
  fridge:function(g, i){ box(g, i.w, 1.9, i.d, m('#EDF2F2', .4), 0, 0, 0, .03); box(g, i.w-.12, 1.35, .03, m(GLASS, .1), 0, .4, i.d/2, .01); for(var y = 0; y < 3; y++){ var n = Math.floor(i.w/.16); for(var k = 0; k < n; k++) cyl(g, .035, .035, .2, m(GOODS[(k+y)%6]), -i.w/2+i.w*(k+.5)/n, .5+y*.42, i.d/2+.01); } },
  fit:function(g, i, H){ var h = Math.min(H, 2); box(g, i.w, h, .05, m(FOAM), 0, 0, -i.d/2+.025, 0); [-1, 1].forEach(function(s){ box(g, .05, h, i.d, m(FOAM), s*(i.w/2-.025), 0, 0, 0); }); box(g, i.w*.75, h*.88, .06, m(SEAT), -i.w*.08, .1, i.d/2-.06, .02); box(g, .4, .4, .3, m(WOOD), 0, 0, -i.d/2+.25, .02); },
  wait:function(g, i){ box(g, i.w, .08, i.d*.9, m('#5E8C87'), 0, .38, 0, .03); [-1, 1].forEach(function(s){ box(g, .05, .38, i.d*.7, m(WOOD2), s*(i.w/2-.12), 0, 0, .01); }); },
  wall:function(g, i, H){ box(g, i.w, H > 2 ? H : 1.5, i.d, m(FOAM), 0, 0, 0, 0); },
  pillar:function(g, i, H){ box(g, i.w, H > 2 ? H : 2.2, i.d, m('#D5D8D2'), 0, 0, 0, 0); },
  plant:function(g){ cyl(g, .17, .13, .3, m(FOAM), 0, 0, 0); cyl(g, .02, .025, .4, m(WOOD2), 0, .3, 0); ball(g, .22, m(LEAF), 0, .82, 0); ball(g, .16, m('#6BA56A'), .12, 1.02, .05); ball(g, .15, m(LEAF), -.11, .98, -.06); }
};
var LBL = {kitchen:1, wc:1, store:1, fit:1, counter:1};
function wallH(){ return mode === 'walk' ? 2.6 : 1.5; }
function buildItem(i){
  var g = new T.Group(), c = E.CAT[i.t], H = c.room || i.t === 'wall' || i.t === 'pillar' ? wallH() : c.h; BUILD[i.t](g, i, H);
  var hit = new T.Mesh(new T.BoxGeometry(i.w, Math.max(.5, Math.min(H, 2)), Math.max(i.d, .3)), HITM); hit.position.y = Math.max(.5, Math.min(H, 2))/2; hit.userData = {id:i.id, tmpG:1}; g.add(hit);
  if(LBL[i.t] && mode !== 'walk'){ var l = label(c.n, .3, '#16302A', 'rgba(255,255,255,.9)'); l.position.y = (c.room ? (i.t === 'kitchen' ? 1.5 : H) : 1.2)+.3; g.add(l); }
  var ring = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(i.w+.06, .02, i.d+.06)), new T.LineBasicMaterial({color:'#FFFFFF'})); ring.position.y = .04; ring.visible = false; g.add(ring);
  var pad = new T.Mesh(new T.PlaneGeometry(i.w+.06, i.d+.06), new T.MeshBasicMaterial({color:'#E2603A', transparent:true, opacity:.5, depthWrite:false})); pad.rotation.x = -Math.PI/2; pad.position.y = .022; pad.visible = false; g.add(pad);
  items[i.id] = {g:g, hit:hit, ring:ring, pad:pad}; hits.push(hit); gItems.add(g); place(i);
}
var HITM = new T.MeshBasicMaterial({visible:false});
function place(i){ var q = items[i.id]; if(!q) return; q.g.position.set(i.x, 0, i.z); q.g.rotation.y = -i.r*Math.PI/180; dirty = true; }
function clearItems(){ Object.keys(items).forEach(function(k){ var q = items[k]; q.hit.geometry.dispose(); q.ring.geometry.dispose(); q.ring.material.dispose(); q.pad.geometry.dispose(); q.pad.material.dispose(); }); wipe(gItems); items = {}; hits = []; }

/* 店面 */
var walls = [], heatMesh = null;
function floorTex(W, D){ var k = 64, c = document.createElement('canvas'); c.width = Math.ceil(W*k); c.height = Math.ceil(D*k); var x = c.getContext('2d'); x.fillStyle = '#EFEBE0'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = 'rgba(40,80,70,.2)'; x.lineWidth = 1.5; for(var a = 0; a <= W; a++){ x.beginPath(); x.moveTo(a*k, 0); x.lineTo(a*k, c.height); x.stroke(); } for(var b = 0; b <= D; b++){ x.beginPath(); x.moveTo(0, b*k); x.lineTo(c.width, b*k); x.stroke(); } var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
function buildShop(){
  wipe(gShop); walls = []; heatMesh = null; var W = S.W, D = S.D, t = .12, H = mode === 'walk' ? 2.8 : 2.4;
  var fl = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({map:floorTex(W, D), roughness:.9})); fl.rotation.x = -Math.PI/2; fl.position.set(W/2, 0, D/2); fl.receiveShadow = true; fl.userData.tmp = 1; gShop.add(fl);
  // 切割墊：底板與刻度線
  var mw = W+7, md = D+7, mat = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({color:mode === 'walk' ? '#B8C4BE' : '#1C574A', roughness:1})); mat.rotation.x = -Math.PI/2; mat.position.set(W/2, -.05, D/2); mat.receiveShadow = true; mat.userData.tmp = 1; gShop.add(mat);
  if(mode !== 'walk'){ var p = [], x0 = W/2-Math.ceil(mw/2), x1 = W/2+Math.ceil(mw/2), z0 = -4, z1 = D+4; for(var a = Math.ceil(x0); a <= x1; a++) p.push(a, -.045, z0, a, -.045, z1); for(var b = z0; b <= z1; b++) p.push(x0, -.045, b, x1, -.045, b); var ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(p, 3)); var ln = new T.LineSegments(ge, new T.LineBasicMaterial({color:'#3F8171'})); ln.userData.tmp = 1; gShop.add(ln); }
  var dl = S.door-S.doorW/2, dr = S.door+S.doorW/2, F = m(FOAM, .9);
  function seg(g, x, z, w, d, h, mt, y){ if(w > .01 && d > .01) box(g, w, h, d, mt || F, x, y || 0, z, 0); }
  function side(nx, nz, fn){ var g = new T.Group(); fn(g); g.userData.n = [nx, nz]; gShop.add(g); walls.push(g); }
  side(0, -1, function(g){ seg(g, W/2, -t/2, W+2*t, t, H); });
  side(-1, 0, function(g){ seg(g, -t/2, D/2, t, D, H); });
  side(1, 0, function(g){ seg(g, W+t/2, D/2, t, D, H); });
  side(0, 1, function(g){ // 玻璃店面
    [[0, dl], [dr, W]].forEach(function(s){ var w = s[1]-s[0], x = (s[0]+s[1])/2; if(w < .02) return; seg(g, x, D+t/2, w, t, .4); if(w > .15) seg(g, x, D+t/2, w-.06, .03, H-.75, m(GLASS, .1, .35), .4); seg(g, s[0]+.03, D+t/2, .06, t, H); seg(g, s[1]-.03, D+t/2, .06, t, H); });
    seg(g, W/2, D+t/2, W+2*t, t+.02, .35, m(SEAT, .8), H-.35); });
  // 低牆：視角轉到外側時仍看得出店面邊界
  var cu = new T.Group(); seg(cu, W/2, -t/2, W+2*t, t, .1); seg(cu, -t/2, D/2, t, D, .1); seg(cu, W+t/2, D/2, t, D, .1); seg(cu, (dl-t)/2, D+t/2, dl+t, t, .1); seg(cu, (dr+W+t)/2, D+t/2, W+t-dr, t, .1); gShop.add(cu);
  box(gShop, S.doorW, .02, .7, m('#F0B429'), S.door, -.03, D+.5, 0);
  if(mode !== 'walk'){ var a1 = label(W.toFixed(1)+' 公尺', .36, '#E8F4EF'), a2 = label(D.toFixed(1)+' 公尺', .36, '#E8F4EF'), a3 = label('門口', .34, '#16302A', '#F0B429'); a1.position.set(S.door < W/2 ? Math.max(W*.8, S.door+1.9) : Math.min(W*.2, S.door-1.9), .05, D+1.15); a2.position.set(W+.95, .05, D/2); a3.position.set(S.door, .05, D+1.15); gShop.add(a1, a2, a3); }
  var r = Math.max(W, D)*.75+2; sun.position.set(W/2-r*.55, r*1.5, D/2+r*.5); sun.target.position.set(W/2, 0, D/2); var c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = .1; c.far = r*4; c.updateProjectionMatrix(); dirty = true;
}
// 找出剛好看得到整間店的距離：逐步拉遠，直到四角、牆頂與標示都在畫面內
function frameCam(a){ var W = S.W, D = S.D, P = [], v = new T.Vector3(), c = new T.PerspectiveCamera(cam.fov, a, .05, 200), t = new T.Vector3(W/2, 0, D/2+.2); [[-.3,0],[W+.3,0],[-.3,D+1.2],[W+1.1,D+.6]].forEach(function(p, k){ P.push([p[0], 0, p[1]]); if(k < 2) P.push([p[0], 2.4, p[1]]); });
  for(var d = 4; d < 90; d *= 1.03){ c.position.set(t.x+d*.3, d*.74, t.z+d*.62); c.lookAt(t); c.updateMatrixWorld(); if(P.every(function(p){ v.set(p[0], p[1], p[2]).project(c); return Math.abs(v.x) < .95 && v.y < .8 && v.y > -.82; })) break; } return {p:c.position, t:t}; }
function fit(){ size(); var f = frameCam(cam.aspect || 1); oc.target.copy(f.t); cam.position.copy(f.p); oc.update(); ot.target.set(S.W/2, 0, S.D/2); top.position.set(S.W/2, 50, S.D/2+.001); top.zoom = 1; ot.update(); size(); }
function size(){ var w = canvas.clientWidth || 600, h = canvas.clientHeight || 400; R.setSize(w, h, false); cam.aspect = eye.aspect = w/h; cam.updateProjectionMatrix(); eye.updateProjectionMatrix(); if(S){ var v = Math.max(S.D+3.4, (S.W+3)/(w/h)); top.top = v/2; top.bottom = -v/2; top.left = -v/2*w/h; top.right = v/2*w/h; top.updateProjectionMatrix(); } dirty = true; }
function camNow(){ return mode === 'top' ? top : mode === 'walk' ? eye : cam; }

/* 標示 */
function marks(){
  Object.keys(items).forEach(function(k){ var q = items[k], b = A && A.bad.indexOf(k) >= 0; q.ring.visible = k === sel; q.pad.visible = mode !== 'walk' && (b || k === sel || hi.indexOf(k) >= 0); q.pad.material.color.set(b ? '#D92D20' : k === sel ? '#FFFFFF' : '#F0B429'); q.pad.material.opacity = b ? .65 : k === sel ? .45 : .7; });
  wipe(gMark); if(spot && mode !== 'walk'){ var r = new T.Mesh(new T.RingGeometry(.26, .36, 40), new T.MeshBasicMaterial({color:'#D92D20', depthTest:false, transparent:true})); r.rotation.x = -Math.PI/2; r.position.set(spot.x, .06, spot.z); r.renderOrder = 15; r.userData.tmp = 1; var l = label(Math.round(spot.w*100)+' 公分', .38, '#FFFFFF', '#D92D20'); l.position.set(spot.x, 1.35, spot.z); gMark.add(r, l); }
  dirty = true; }
var hi = [], spot = null;
function line(p, col, y, r){ if(!p || p.length < 2) return; var c = new T.CatmullRomCurve3(p.map(function(a){ return new T.Vector3(a[0], y, a[1]); })), o = new T.Mesh(new T.TubeGeometry(c, Math.min(120, p.length*3), r, 5), new T.MeshBasicMaterial({color:col})); o.userData.tmp = 1; gFlow.add(o); }
function flow(on){ wipe(gFlow); if(on && A) Object.keys(A.routes).forEach(function(k){ var r = A.routes[k]; line(r.in_, '#E2603A', .05, .022); if(S.biz === 'food') line(r.serve, '#2F7FB5', .09, .018); }); dirty = true; }
function heatmap(h){
  if(heatMesh){ gShop.remove(heatMesh); heatMesh.material.map.dispose(); heatMesh.material.dispose(); heatMesh.geometry.dispose(); heatMesh = null; } dirty = true; if(!h || !h.max) return;
  var F = h.F, c = document.createElement('canvas'); c.width = F.nx; c.height = F.nz; var x = c.getContext('2d'), d = x.createImageData(F.nx, F.nz); for(var i = 0; i < h.g.length; i++){ var v = Math.pow(h.g[i]/h.max, .6); d.data[i*4] = v < .5 ? 250 : 226; d.data[i*4+1] = v < .5 ? 200-v*120 : 140-(v-.5)*200; d.data[i*4+2] = 40; d.data[i*4+3] = v < .04 ? 0 : Math.min(235, 60+v*200); } x.putImageData(d, 0, 0);
  var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; heatMesh = new T.Mesh(new T.PlaneGeometry(S.W, S.D), new T.MeshBasicMaterial({map:t, transparent:true, depthWrite:false})); heatMesh.rotation.x = -Math.PI/2; heatMesh.position.set(S.W/2, .014, S.D/2); heatMesh.userData.tmp = 1; gShop.add(heatMesh); }

/* 人物：figs 由 app 每格給 [{x,z,y,c,a}] */
var pool = [], bodyG = new T.CapsuleGeometry(.17, .75, 4, 12), headG = new T.SphereGeometry(.14, 16, 12), headM = new T.MeshStandardMaterial({color:'#F0CBA4', roughness:.8});
function people(list){ while(pool.length < list.length){ var g = new T.Group(), b = new T.Mesh(bodyG, new T.MeshStandardMaterial({roughness:.8})), h = new T.Mesh(headG, headM); b.position.y = .62; h.position.y = 1.36; b.castShadow = h.castShadow = true; g.add(b, h); g.userData.b = b; gPeople.add(g); pool.push(g); }
  pool.forEach(function(g, k){ var p = list[k]; g.visible = !!p; if(!p) return; g.position.set(p.x, p.y || 0, p.z); g.userData.b.material.color.set(p.c); g.scale.y = p.sit ? .82 : 1; }); dirty = true; }

/* 走進店裡 */
var W_ = {x:0, z:0, yaw:0, pitch:0}, keys = {};
function walkStep(dt){ if(mode !== 'walk') return; var f = (keys.f ? 1 : 0)-(keys.b ? 1 : 0), s = (keys.r ? 1 : 0)-(keys.l ? 1 : 0), t = (keys.tl ? 1 : 0)-(keys.tr ? 1 : 0); if(t) W_.yaw += t*dt*1.6; if(f || s){ var v = 1.7*dt, sx = -Math.sin(W_.yaw)*f+Math.cos(W_.yaw)*s, sz = -Math.cos(W_.yaw)*f-Math.sin(W_.yaw)*s, nx = W_.x+sx*v, nz = W_.z+sz*v;
    if(free(nx, W_.z)) W_.x = nx; if(free(W_.x, nz)) W_.z = nz; } if(f || s || t) dirty = true;
  eye.position.set(W_.x, 1.58, W_.z); eye.rotation.set(W_.pitch, W_.yaw, 0, 'YXZ'); }
function free(x, z){ if(z > S.D-.05) return z < S.D+2.5 && (Math.abs(x-S.door) < S.doorW/2-.12 || z > S.D+.35); var c = E.clear(S, x, z, S.items), o = E.clear(S, W_.x, W_.z, S.items); return c > .2 || c > o; }

/* 滑鼠與觸控 */
var ray = new T.Raycaster(), P2 = new T.Vector2(), FL = new T.Plane(new T.Vector3(0, 1, 0), 0), V3 = new T.Vector3(), drag = null, dn = null;
function at(ev){ var r = canvas.getBoundingClientRect(); P2.set((ev.clientX-r.left)/r.width*2-1, -(ev.clientY-r.top)/r.height*2+1); ray.setFromCamera(P2, camNow()); }
function floor(ev){ at(ev); return ray.ray.intersectPlane(FL, V3) ? [V3.x, V3.z] : null; }
canvas.addEventListener('pointerdown', function(ev){ canvas.focus({preventScroll:true}); dn = {x:ev.clientX, y:ev.clientY, id:ev.pointerId, hit:null, n:(dn && dn.id !== ev.pointerId) ? 2 : 1}; if(mode === 'walk'){ canvas.setPointerCapture(ev.pointerId); return; } if(ev.button) return; at(ev); gItems.updateMatrixWorld(); var h = ray.intersectObjects(hits, false)[0]; if(!h) return; var id = h.object.userData.id, f = floor(ev), i = S.items.filter(function(q){ return q.id === id; })[0]; dn.hit = id; if(f && i){ drag = {id:id, dx:i.x-f[0], dz:i.z-f[1], mv:false}; oc.enabled = ot.enabled = false; canvas.setPointerCapture(ev.pointerId); } }, true);
canvas.addEventListener('pointermove', function(ev){ if(!dn){ if(mode !== 'walk' && ev.pointerType === 'mouse'){ at(ev); canvas.style.cursor = ray.intersectObjects(hits, false).length ? 'grab' : ''; } return; }
  if(mode === 'walk'){ W_.yaw += (ev.clientX-(dn.lx || dn.x))*.0045; W_.pitch = Math.max(-1.1, Math.min(1.1, W_.pitch+(ev.clientY-(dn.ly || dn.y))*.0035)); dn.lx = ev.clientX; dn.ly = ev.clientY; dirty = true; return; }
  if(!drag || ev.pointerId !== dn.id) return; if(!drag.mv && Math.hypot(ev.clientX-dn.x, ev.clientY-dn.y) < 5) return; var f = floor(ev); if(!f) return; if(!drag.mv){ drag.mv = true; cb.start(drag.id); } canvas.style.cursor = 'grabbing'; cb.move(drag.id, f[0]+drag.dx, f[1]+drag.dz); });
function up(ev){ if(!dn) return; var tap = Math.hypot(ev.clientX-dn.x, ev.clientY-dn.y) < 6; if(drag){ if(drag.mv) cb.end(drag.id); else cb.pick(drag.id); } else if(tap && mode !== 'walk' && ev.type === 'pointerup' && !ev.button) cb.pick(null); drag = null; dn = null; canvas.style.cursor = ''; oc.enabled = mode === '3d'; ot.enabled = mode === 'top'; }
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

/* 主迴圈 */
var last = 0;
function draw(){ var c = camNow(); walls.forEach(function(g){ if(mode === 'walk' || mode === 'top'){ g.visible = mode === 'walk'; return; } var n = g.userData.n, dx = cam.position.x-(n[0] > 0 ? S.W : n[0] < 0 ? 0 : S.W/2), dz = cam.position.z-(n[1] > 0 ? S.D : n[1] < 0 ? 0 : S.D/2); g.visible = dx*n[0]+dz*n[1] < 0; }); sc.background = mode === 'walk' ? SKY : MAT_BG; R.render(sc, c); }
function tick(t){ requestAnimationFrame(tick); var dt = Math.min(.05, (t-last)/1000); last = t; if(!S) return; cb.frame(dt); walkStep(dt); if(dirty && canvas.clientWidth){ dirty = false; draw(); } }
requestAnimationFrame(tick); if(window.ResizeObserver) new ResizeObserver(size).observe(canvas); else window.addEventListener('resize', size);
function snap(md, w, h){ var om = mode, o = [canvas.clientWidth, canvas.clientHeight], pr = R.getPixelRatio(), cp = cam.position.clone(), ct = oc.target.clone(), tz = top.zoom, tp = top.position.clone(), tt = ot.target.clone(); setMode(md); R.setPixelRatio(1); R.setSize(w, h, false); cam.aspect = w/h; cam.updateProjectionMatrix(); fitAt(w/h); draw(); var u = canvas.toDataURL('image/jpeg', .9); R.setPixelRatio(pr); setMode(om); cam.position.copy(cp); oc.target.copy(ct); oc.update(); top.position.copy(tp); ot.target.copy(tt); top.zoom = tz; ot.update(); size(); return u; }
function fitAt(a){ var W = S.W, D = S.D, f = frameCam(a); cam.position.copy(f.p); cam.lookAt(f.t); cam.updateMatrixWorld(); top.position.set(W/2, 50, D/2+.001); top.lookAt(W/2, 0, D/2); top.zoom = 1; var v = Math.max(D+3.4, (W+3)/a); top.top = v/2; top.bottom = -v/2; top.left = -v/2*a; top.right = v/2*a; top.updateProjectionMatrix(); }
function setMode(v){ if(v === mode) return; var w = (mode === 'walk') !== (v === 'walk'); mode = v; oc.enabled = v === '3d'; ot.enabled = v === 'top'; keys = {}; if(w){ buildShop(); clearItems(); S.items.forEach(buildItem); gFlow.visible = v !== 'walk'; if(v === 'walk'){ W_ = {x:S.door, z:S.D+1.4, yaw:0, pitch:-.05}; } } marks(); size(); }
return {
  load:function(s, refit){ S = s; buildShop(); clearItems(); S.items.forEach(buildItem); if(refit) fit(); marks(); },
  rebuild:function(i){ var q = items[i.id]; if(q){ gItems.remove(q.g); hits.splice(hits.indexOf(q.hit), 1); q.hit.geometry.dispose(); delete items[i.id]; } buildItem(i); marks(); },
  remove:function(id){ var q = items[id]; if(!q) return; gItems.remove(q.g); hits.splice(hits.indexOf(q.hit), 1); delete items[id]; dirty = true; },
  place:place, result:function(a){ A = a; marks(); }, select:function(id){ sel = id; marks(); }, focus:function(ids, p){ hi = ids || []; spot = p; marks(); },
  flow:flow, heat:heatmap, people:people, mode:setMode, get cur(){ return mode; }, fit:fit, size:size, snap:snap, key:function(k, v){ keys[k] = v; }, inval:inval, center:function(){ var t = mode === 'top' ? ot.target : oc.target; return [t.x, t.z]; },
  screen:function(x, z, y){ var v = new T.Vector3(x, y || 0, z).project(camNow()), r = canvas.getBoundingClientRect(); return [r.left+(v.x+1)/2*r.width, r.top+(1-v.y)/2*r.height]; }, walk:function(){ return W_; }
};
};
