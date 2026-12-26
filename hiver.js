/* 冬休みの自習：読む・話す（A）／仏検形式ドリル（B）。各7回。
   問題のデータは hiver-yomu.js（HA）と hiver-toku.js（HB）。記録はこの端末（nlHiver_v1_<ID>）、結果は文法練習としてサーバーにも送る */
(function(){
"use strict";
var app,WHO,KEY,S,cur=null;
var $=function(q){return app.querySelector(q);};
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
function load(){try{S=JSON.parse(localStorage.getItem(KEY))||{};}catch(e){S={};}}
var isFr=function(s){return !/[぀-ヿ㐀-鿿]/.test(s);};

/* ---- 音声：端末のフランス語の声で読む ---- */
var syn=window.speechSynthesis,FR=null,tok=0;
function pickVoice(){if(!syn)return;var v=syn.getVoices().filter(function(x){return /^fr/i.test(x.lang);});
  if(!v.length){FR=syn.getVoices().length?false:null;return;}
  v.sort(function(a,b){function p(x){return (/^fr[-_]FR/i.test(x.lang)?4:0)+(/natural|premium|enhanced|google|audrey|aurelie|thomas|denise/i.test(x.name)?2:0);}return p(b)-p(a);});FR=v[0];}
if(syn){pickVoice();syn.onvoiceschanged=pickVoice;}
function canSay(){return !!syn&&FR!==false;}
function clean(s){return s.replace(/[«»“”]/g," ").replace(/\s+([?!:;.,])/g,"$1").replace(/\s+/g," ").trim();}
function stop(){tok++;if(syn)syn.cancel();}
function say(s,rate,done){if(!canSay())return;stop();var my=tok,u=new SpeechSynthesisUtterance(clean(s));u.lang="fr-FR";if(FR)u.voice=FR;u.rate=rate||.9;
  u.onend=function(){if(my===tok&&done)done();};syn.speak(u);}
function spk(s){return canSay()?'<button type="button" class="hv-spk" data-say="'+esc(s)+'" aria-label="音声">'+NLI.svg("speaker",18)+'</button>':"";}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-say]");if(b)say(b.getAttribute("data-say"));});

/* ---- 判定（grammar.js と同じ考え方：2=正解、1=アクセント記号だけちがう、0=ちがう） ---- */
function nz(s,acc){s=String(s||"").replace(/[’ʼ`´]/g,"'").replace(/[\u00a0\u202f]/g," ").replace(/\s*'\s*/g,"'").replace(/,/g," ").replace(/\s+/g," ").trim().replace(/\s*[.!?]+$/,"").toLowerCase();
  if(!acc)s=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/œ/g,"oe");return s;}
function judge(v,as){return as.some(function(a){return nz(v,1)===nz(a,1);})?2:as.some(function(a){return nz(v)===nz(a);})?1:0;}

/* ---- 1回分を、画面の並びにほどく ---- */
function flat(d){var out=[],pas=null,g="";
  d.steps.forEach(function(x){
    if(x.k==="g"){g=x.t;return;}
    if(x.k==="acc")pas=null;
    if(x.k==="read"){pas=x;out.push({k:"read",x:x,g:g});return;}
    if(x.k==="pas"){pas=x;return;}
    if(x.k==="nopas"){pas=null;return;}
    if(x.k==="l"&&!canSay())return;   // 端末にフランス語の声がないときは、聞き取りを出さない
    out.push({k:x.k,x:x,g:g,pas:x.k==="dlg"||x.k==="acc"?null:pas});});
  return out;}
function isQ(s){return /^(c|tf|w|b|l)$/.test(s.k);}

/* ---- 目次 ---- */
function home(){stop();cur=null;document.body.scrollTop=0;window.scrollTo(0,0);
  function list(D,cls){return D.map(function(d){var r=S[d.id]||{},st=r.done?r.best+" / "+r.total:(r.i?"つづきから":"");
    return '<button type="button" class="hv-day '+cls+(r.done?" done":"")+'" data-id="'+d.id+'"><span class="no">'+(r.done?"✓":d.no)+'</span><span class="tx"><b>'+esc(d.t)+'</b><small>'+d.d.split("｜").map(function(z){return '<i>'+esc(z)+'</i>';}).join("")+'</small></span><span class="st">'+st+'</span></button>';}).join("");}
  app.innerHTML='<div class="wrap"><div class="crown"><div class="eyebrow">Naralingo · Vacances d\'hiver</div><h1>冬休みの自習</h1></div>'+
    '<div class="panel hv"><p class="lead">提出はありません。答え合わせはその場でできます。途中でやめても、つづきから始められます。</p>'+
    '<h2>読む・話す</h2><p>寝ころんだままタップだけで進む読みものと会話。1回10分くらい。</p>'+list(HA,"hv-a")+
    '<h2>仏検形式ドリル</h2><p>仏検4級・3級に近い出題形式で、Leçon 1〜11 を復習。1回15分くらい。</p>'+list(HB,"hv-b")+
    '<a class="home-link ic" href="index.html" aria-label="メニュー" title="メニュー">'+NLI.svg("home",22)+'</a></div></div>';
  app.querySelectorAll(".hv-day").forEach(function(b){b.onclick=function(){start(b.dataset.id);};});}

function find(id){return HA.concat(HB).filter(function(d){return d.id===id;})[0];}
function start(id,only){
  var d=find(id),st=flat(d),r=S[id]||{};
  if(window.NLStudy)NLStudy.take();
  if(only){cur={d:d,st:only,i:0,ok:0,n:0,miss:[],retry:true};}
  else{cur={d:d,st:st,i:0,ok:0,n:0,miss:[]};
    if(!r.done&&r.i&&r.i<st.length&&r.len===st.length){cur.i=r.i;cur.ok=r.ok||0;cur.n=r.n||0;cur.miss=(r.miss||[]).map(function(m){return {s:st[m.j],j:m.j,ch:m.ch};});}
    else if(r.done&&r.i&&r.i<st.length&&r.len===st.length&&r.again){cur.i=r.i;cur.ok=r.ok||0;cur.n=r.n||0;cur.miss=(r.miss||[]).map(function(m){return {s:st[m.j],j:m.j,ch:m.ch};});}}
  step();}
function keep(){if(cur.retry)return;var r=S[cur.d.id]||(S[cur.d.id]={});r.i=cur.i;r.ok=cur.ok;r.n=cur.n;r.len=cur.st.length;r.again=!!r.done;
  r.miss=cur.miss.map(function(m){return {j:m.j,ch:m.ch};});save();}

function frame(inner){var N=cur.st.length;
  app.innerHTML='<div class="wrap"><div class="panel hv '+(cur.d.id.charAt(0)==="a"?"hv-a":"hv-b")+'"><div class="hv-top"><button type="button" class="hv-x" aria-label="やめて目次へ">×</button><div class="hv-bar"><i style="width:'+(cur.i/N*100)+'%"></i></div><span class="hv-n">'+Math.min(cur.i+1,N)+' / '+N+'</span></div>'+inner+'</div></div>';
  $(".hv-x").onclick=function(){home();};window.scrollTo(0,0);}
function nextBtn(t){return '<button type="button" class="hv-go hv-next" id="nx">'+(t||"次へ")+'</button>';}
function next(){stop();cur.i++;keep();cur.i<cur.st.length?step():finish();}
function gloss(g){return g&&g.length?'<div class="hv-gl">'+g.map(function(x){return '<span><b>'+esc(x[0])+'</b> '+esc(x[1])+'</span>';}).join("")+'</div>':"";}

function step(){var s=cur.st[cur.i],x=s.x;stop();
  if(s.k==="read")return read(s);
  if(s.k==="dlg")return dlg(s);
  if(s.k==="acc")return acc(s);
  var pas=s.pas?(s.pas.k==="read"?
      '<details class="hv-pas"><summary>本文を見る</summary>'+s.pas.lines.map(function(l){return '<p>'+esc(l[0])+'</p>';}).join("")+gloss(s.pas.gl)+'</details>':
      '<div class="hv-pas">'+s.pas.fr.map(function(p){return '<p>'+esc(p)+'</p>';}).join("")+gloss(s.pas.gl)+'</div>'):"";
  var h=(s.g?'<div class="hv-g">'+esc(s.g)+'</div>':"")+pas;
  if(s.k==="l")h+='<div class="hv-ear"><button type="button" id="ear" aria-label="聞く">'+NLI.svg("speaker",38)+'</button><small>何度でも聞けます</small><button type="button" class="hv-mute" id="mu">音が出ないときは、とばす</button></div>';
  if(x.q)h+='<div class="hv-q'+(isFr(x.q)?" fr":"")+'">'+esc(x.q).replace(/___/g,'<span class="bl">　</span>')+'</div>';
  if(x.ja)h+='<div class="hv-qj">'+esc(x.ja)+'</div>';
  h+='<div id="ans"></div><div id="fb"></div>';frame(h);
  var A=$("#ans");
  if(s.k==="l"){$("#ear").onclick=function(){say(x.say,.85);};$("#mu").onclick=next;say(x.say,.85);}
  if(s.k==="c"||s.k==="l"){shuffle(x.o).forEach(function(o){var b=document.createElement("button");b.type="button";b.className="hv-o"+(isFr(o)?" fr":"");b.textContent=o;b.dataset.v=o;
      b.onclick=function(){mark(A,b,x.o[0]);done(s,o===x.o[0],o);};A.appendChild(b);});}
  if(s.k==="tf"){A.className="hv-tf";["○","×"].forEach(function(o){var b=document.createElement("button");b.type="button";b.className="hv-o";b.textContent=o;b.dataset.v=o;
      b.onclick=function(){mark(A,b,x.a?"○":"×");done(s,(o==="○")===!!x.a,o);};A.appendChild(b);});}
  if(s.k==="w")write(s,A);
  if(s.k==="b")build(s,A);
}
function mark(A,b,right){A.querySelectorAll(".hv-o").forEach(function(y){y.disabled=true;y.classList.add(y.dataset.v===right?"ok":y===b?"no":"dim");});}
function fill(x,a){return esc(x.q).replace(/___/g,'<b>'+esc(a)+'</b>');}
function answerHTML(s){var x=s.x;
  if(s.k==="l")return esc(x.say);
  if(s.k==="b")return esc(x.a);
  if(s.k==="tf")return "";
  var a=s.k==="w"?x.a[0]:x.o[0];
  return /___/.test(x.q)?fill(x,a):esc(a);}
function sayText(s){var x=s.x;if(s.k==="l")return x.say;if(s.k==="b")return x.a;if(s.k==="tf")return "";
  var a=s.k==="w"?x.a[0]:x.o[0],t=/___/.test(x.q)?x.q.replace(/___/g,a):a;t=t.replace(/（[^）]*）/g,"").replace(/(^|\n)[AB] : /g,"$1");return isFr(t)?t:"";}
function done(s,ok,ch,accent){
  cur.n++;if(ok)cur.ok++;else cur.miss.push({s:s,j:cur.i,ch:ch});
  var a=answerHTML(s),t=sayText(s),x=s.x;
  $("#fb").innerHTML='<div class="hv-fb'+(ok?"":" no")+'"><span class="mk">'+(ok?"○ 正解":"× ざんねん")+'</span>'+(accent?"アクセント記号だけ直しましょう。":"")+
    (a?'<div class="an" style="white-space:pre-line">'+a+(t?spk(t):"")+'</div>':"")+(x.tr?'<div class="jj">'+esc(x.tr)+'</div>':"")+(x.ex?'<div>'+esc(x.ex)+'</div>':"")+'</div>'+nextBtn();
  var nb=$("#nx");nb.onclick=next;setTimeout(function(){try{nb.scrollIntoView({block:"nearest",behavior:"smooth"});}catch(e){}},40);
  if(s.k==="w"||s.k==="b")setTimeout(function(){nb.focus({preventScroll:true});},60);}
function write(s,A){
  A.innerHTML='<div class="hv-w"><input id="in" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="fr" placeholder="空欄に入る語"><button type="button" class="hv-go" id="ok">答える</button></div><div class="hv-acc">'+["é","è","ê","ç","û","î"].map(function(c){return '<button type="button">'+c+'</button>';}).join("")+'</div>';
  var i=$("#in"),go=function(){if(i.disabled)return;var v=i.value.trim();if(!v){i.focus();return;}var r=judge(v,s.x.a);i.disabled=true;$("#ok").disabled=true;i.classList.add(r?"ok":"no");$(".hv-acc").remove();done(s,r>0,v,r===1);};
  $("#ok").onclick=go;i.onkeydown=function(e){if(e.key==="Enter"&&!e.isComposing){e.preventDefault();e.stopPropagation();go();}};
  A.querySelectorAll(".hv-acc button").forEach(function(b){b.onclick=function(){var p=i.selectionStart==null?i.value.length:i.selectionStart;i.value=i.value.slice(0,p)+b.textContent+i.value.slice(i.selectionEnd==null?p:i.selectionEnd);i.focus();i.setSelectionRange(p+1,p+1);};});
  setTimeout(function(){i.focus({preventScroll:true});},40);}
function build(s,A){
  var W=s.x.w,bank=shuffle(W.map(function(w,i){return {w:w,i:i};})),pick=[],lock=false;
  if(bank.map(function(t){return t.w;}).join(" ")===W.join(" "))bank.reverse();
  A.innerHTML='<div class="hv-tray" id="tr"></div><div class="hv-bank" id="bk"></div><button type="button" class="hv-go" id="ok">答える</button>';
  function draw(){[["#tr",pick,function(t){pick.splice(pick.indexOf(t),1);}],["#bk",bank.filter(function(t){return pick.indexOf(t)<0;}),function(t){pick.push(t);}]].forEach(function(r){var box=$(r[0]);box.innerHTML="";
      r[1].forEach(function(t){var b=document.createElement("button");b.type="button";b.className="hv-tl";b.textContent=t.w;b.onclick=function(){if(lock)return;r[2](t);draw();};box.appendChild(b);});});
    $("#ok").disabled=pick.length!==W.length;}
  draw();
  $("#ok").onclick=function(){if(lock)return;lock=true;var g=pick.map(function(t){return t.w;}).join(" ");
    var ok=[W.join(" ")].concat(s.x.alt||[]).some(function(a){return a===g;});$("#tr").classList.add(ok?"ok":"no");$("#ok").remove();done(s,ok,g);};}

/* ---- 読みもの ---- */
function read(s){var x=s.x;
  frame((s.g?'<div class="hv-g">'+esc(s.g)+'</div>':"")+'<div class="hv-t">'+esc(x.t)+'</div><div class="hv-tj">'+esc(x.tj)+'</div>'+
    '<div class="hv-tools">'+(canSay()?'<button type="button" class="hv-tool" id="pl">通して聞く</button>':"")+'<button type="button" class="hv-tool" id="tj">訳をぜんぶ出す</button></div>'+
    '<div id="ls">'+x.lines.map(function(l){return '<div class="hv-l" role="button" tabindex="0"><div class="fr">'+esc(l[0])+'</div><div class="ja">'+esc(l[1])+'</div></div>';}).join("")+'</div>'+gloss(x.gl)+
    (x.src?'<div class="hv-src">'+esc(x.src)+'</div>':"")+nextBtn("読めた"));
  var L=[].slice.call(app.querySelectorAll(".hv-l")),pl=$("#pl"),playing=false;
  function off(){playing=false;L.forEach(function(e){e.classList.remove("say");});if(pl){pl.classList.remove("on");pl.textContent="通して聞く";}}
  L.forEach(function(e,i){e.onclick=function(){off();e.classList.toggle("open");if(e.classList.contains("open"))say(x.lines[i][0]);else stop();};});
  $("#tj").onclick=function(){var on=$("#ls").classList.toggle("hv-ja");this.classList.toggle("on",on);this.textContent=on?"訳をかくす":"訳をぜんぶ出す";};
  if(pl)pl.onclick=function(){if(playing){stop();off();return;}playing=true;pl.classList.add("on");pl.textContent="止める";
    (function go(i){if(!playing)return;L.forEach(function(e,j){e.classList.toggle("say",j===i);});if(i>=L.length)return off();
      try{L[i].scrollIntoView({block:"center",behavior:"smooth"});}catch(e){}say(x.lines[i][0],.88,function(){setTimeout(function(){go(i+1);},260);});})(0);};
  $("#nx").onclick=next;}

/* ---- 会話：相手のことばを聞いて、返事を選ぶ ---- */
function dlg(s){var x=s.x,i=0,log=[],miss=0;
  function draw(note){var t=x.turns[i];
    frame('<div class="hv-g">'+esc(s.g)+'</div><div class="hv-t">'+esc(x.t)+'</div><div class="hv-tj">'+esc(x.tj)+'</div><div class="hv-c">'+
      log.map(function(b){return '<div class="hv-bb '+b[0]+'" data-say="'+esc(b[1])+'">'+esc(b[1])+'<small>'+esc(b[2])+'</small></div>';}).join("")+
      (t?'<div class="hv-bb p" data-say="'+esc(t.p)+'">'+esc(t.p)+'</div>':"")+'</div>'+
      '<div id="ans"></div>');
    var A=$("#ans");
    if(!t){A.innerHTML=nextBtn();$("#nx").onclick=function(){cur.n+=x.turns.length;cur.ok+=x.turns.length-miss;next();};$("#nx").scrollIntoView({block:"nearest"});return;}
    var bad=false;
    shuffle(t.o).forEach(function(o){var b=document.createElement("button");b.type="button";b.className="hv-o fr";b.textContent=o;
      b.onclick=function(){if(o===t.o[0]){log.push(["p",t.p,t.pj],["m",o,t.j]);i++;stop();draw();say(o,.92,function(){if(x.turns[i])say(x.turns[i].p,.92);});}
        else{if(!bad){bad=true;miss++;}b.classList.add("no");b.disabled=true;var n=$(".hv-try")||A.insertBefore(Object.assign(document.createElement("div"),{className:"hv-try"}),A.firstChild);n.textContent=t.h;}};
      A.appendChild(b);});
    var last=app.querySelectorAll(".hv-bb");if(i&&last.length)last[last.length-1].scrollIntoView({block:"start"});}
  draw();say(x.turns[0].p,.92);}

/* ---- 教科書の Lecture へ ---- */
function acc(s){var x=s.x;
  frame('<div class="hv-g">'+esc(s.g)+'</div><div class="hv-t">'+esc(x.t)+'</div><div class="hv-tj">教科書 p. '+x.p+'　'+esc(x.d)+'</div>'+
    '<p style="font-size:14.5px;line-height:1.9;margin:0 0 6px">教科書のこのページを読んでから、次の'+x.n+'問に答えましょう。教科書が手元にないときは、とばしてかまいません。</p>'+gloss(x.gl)+
    nextBtn("読んだ")+'<button type="button" class="hv-go hv-next hv-2" id="sk">とばす</button>');
  $("#nx").onclick=next;$("#sk").onclick=function(){cur.i+=x.n;next();};}

/* ---- 結果 ---- */
function finish(){var c=cur,d=c.d,p=c.n?Math.round(c.ok/c.n*100):0,time=window.NLStudy?(c.retry?NLStudy.peek():NLStudy.take()):0;
  if(!c.retry){var r=S[d.id]||(S[d.id]={});if(!r.done||c.ok/Math.max(1,c.n)>=r.best/r.total){r.best=c.ok;r.total=c.n;}r.done=true;r.i=0;r.again=false;r.miss=[];r.t=Date.now();save();
    if(window.Quiz){Quiz.markToday();Quiz.submit("grammar",{section:"冬休み "+(d.id.charAt(0)==="a"?"読む・話す":"仏検形式")+" "+d.no,mode:"choice",durMs:Math.round(time),score:Math.min(c.ok,50),total:Math.max(1,Math.min(c.n,50)),timeAttack:false,timeMs:null,
      misses:c.miss.map(function(m){var x=m.s.x;return {full:x.q||x.say||x.ja||"",verb:"冬"+d.no,chosen:m.ch||"",answer:m.s.k==="w"?x.a[0]:m.s.k==="b"?x.a:m.s.k==="tf"?(x.a?"○":"×"):x.o[0]};})});}}
  c.i=c.st.length;
  frame('<div class="hv-r"><div class="hv-tj">'+esc(d.t)+'</div><div class="s">'+c.ok+'<small> / '+c.n+'</small></div><div class="hv-tj">'+(p>=80?"よくできました！":p>=50?"まちがえたところを見直しましょう。":"解説を読んで、もう一度やってみましょう。")+'</div></div>'+
    (c.miss.length?'<button type="button" class="hv-go hv-next" id="re">まちがえた '+c.miss.length+' 問だけもう一度</button>':"")+
    '<button type="button" class="hv-go hv-next hv-2" id="hm">目次へ</button>'+
    (c.miss.length?'<div style="margin-top:20px">'+c.miss.map(function(m){var x=m.s.x,a=answerHTML(m.s),t=sayText(m.s);
      return '<div class="hv-ms">'+(m.s.k==="tf"?'<div>'+esc(x.q)+'　→ '+(x.a?"○":"×")+'</div>':(!/___/.test(x.q||"")&&x.q?'<div>'+esc(x.q)+'</div>':"")+'<div class="fr" style="white-space:pre-line">'+a+(t?spk(t):"")+'</div>')+
        (x.tr||x.ja?'<div style="color:var(--ink-soft)">'+esc(x.tr||x.ja)+'</div>':"")+(x.ex?'<div>'+esc(x.ex)+'</div>':"")+'</div>';}).join("")+'</div>':""));
  if(c.miss.length)$("#re").onclick=function(){start(d.id,c.miss.map(function(m){return m.s;}));};
  $("#hm").onclick=home;}

document.addEventListener("DOMContentLoaded",function(){
  if(window.Quiz&&!Quiz.requireLogin())return;
  app=document.getElementById("app");WHO=window.Quiz&&Quiz.user()?Quiz.user().id:"guest";KEY="nlHiver_v1_"+WHO;load();home();});
window.HIVER={flat:flat,judge:judge,start:function(id){start(id);},isQ:isQ};
})();
