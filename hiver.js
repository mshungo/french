/* 冬休みの自習：仏検3級形式（HB・hiver-toku.js）と、読み物（HA・hiver-yomu.js）。各7回。
   1画面＝冊子の1ページ。全部に答えてから、そのページを採点する。
   記録はこの端末（nlHiver_v3_<ID>）、結果は文法練習としてサーバーにも送る */
(function(){
"use strict";
var app,KEY,S,cur=null;
var $=function(q){return app.querySelector(q);},$$=function(q){return [].slice.call(app.querySelectorAll(q));};
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
function load(){try{S=JSON.parse(localStorage.getItem(KEY))||{};}catch(e){S={};}}
function isFr(s){return !/[぀-ヿ㐀-鿿]/.test(s);}
/* 選択肢はランダムに並べる。種（r.s）は「もう一度」のたびに変わり、途中で閉じても並びは変わらない */
var seed=1;
function rnd(){seed=(seed+0x6D2B79F5)|0;var t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;}
function mix(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;}

/* ---- 音声：端末のフランス語の声で読む ---- */
var syn=window.speechSynthesis,FR=null,tok=0;
function pickVoice(){if(!syn)return;var all=syn.getVoices(),v=all.filter(function(x){return /^fr/i.test(x.lang);});
  if(!v.length){FR=all.length?false:null;return;}
  function p(x){return (/^fr[-_]FR/i.test(x.lang)?4:0)+(/natural|premium|enhanced|google|audrey|aurelie|thomas|denise/i.test(x.name)?2:0);}
  v.sort(function(a,b){return p(b)-p(a);});FR=v[0];}
if(syn){pickVoice();syn.onvoiceschanged=pickVoice;}
function canSay(){return !!syn&&FR!==false;}
function stop(){tok++;if(syn)syn.cancel();$$(".hv-play").forEach(function(b){b.classList.remove("on");});$$(".say").forEach(function(e){e.classList.remove("say");});}
function utter(s,rate,pitch,done){var my=tok,u=new SpeechSynthesisUtterance(s.replace(/[«»*]/g," ").replace(/\s+/g," ").trim());u.lang="fr-FR";if(FR)u.voice=FR;u.rate=rate;u.pitch=pitch;
  u.onend=function(){if(my===tok&&done)done();};syn.speak(u);}
function say(s){if(!canSay())return;stop();utter(s,.9,1);}
/* 会話を通して読む（人ごとに声の高さをかえる） */
function sayAll(L,each,end){if(!canSay())return;stop();var my=tok,who=L.map(function(l){return l[0];}).filter(function(n,i,a){return a.indexOf(n)===i;});
  (function go(i){if(my!==tok)return;if(i>=L.length){if(end)end();return;}if(each)each(i);
    utter(L[i][1],.88,who.length>1&&who.indexOf(L[i][0])?.8:1.1,function(){setTimeout(function(){go(i+1);},300);});})(0);}
function playBtn(){return '<button type="button" class="hv-play" aria-label="聞く">'+NLI.svg("speaker",22)+'</button>';}
function wirePlay(L,each){var b=$(".hv-play");if(b)b.onclick=function(){if(b.classList.contains("on")){stop();return;}sayAll(L,each,stop);b.classList.add("on");};}

/* ---- 1回分をページに分ける ---- */
var RULE={
 d1:"日本語に合うように、（　）に入る語を選んでください。",
 d2:"（　）内の語を必要な形にしてください。",
 d3:"（　）内に入れるのに最も適切なものを選んでください。",
 d4:"（　）内に入れるのに最も適切なものを、下から選んでください。",
 d5:"①〜⑤をすべて使って文を完成したとき、（　）内に入るのはどれですか。",
 d6:"B の下線部に入れるのに最も適切なものを選んでください。",
 d7:"（　）内に入れるのに最も適切なものを、下から選んでください。",
 d8:"文章の内容に一致すれば①、しなければ②。",
 d9:"（1）〜（4）に入れるのに最も適切なものを、下から選んでください。",
 l1:"会話を聞いて、（1）〜（5）に入るものを選んでください。",
 l3:"会話の内容に一致すれば①、しなければ②。"};
var PT={d7:1,d8:1};
function pages(d,sd){seed=sd||(S[d.id]&&S[d.id].s)||1;
  if(d.steps)return pagesA(d);
  var out=["d1","d2","d3","d4","d5","d6","d7","d8","d9"].map(function(k){return {k:k,no:k.charAt(1),x:d[k]};});
  if(canSay())out.push({k:"l1",no:"1",ear:1,x:d.l1},{k:"l3",no:"2",ear:1,x:d.l3});
  out.forEach(function(p){p.pt=PT[p.k]||2;p.q=items(p);});return out;}
/* 設問 → {h:問題文, o:[選択肢], a:正解の番号, j:訳, e:解説, f:完成した文} */
function gap(t){return '<span class="gap">'+(t||"")+'</span>';}
function items(p){var x=p.x,k=p.k;
  function it(h,o,a,j,e,f){return {h:h,o:o,a:o.indexOf(a),j:j,e:e,f:f};}
  if(k==="d1")return x.map(function(q){return it('<div class="ja">'+esc(q[0])+'</div>'+esc(q[1]).replace("_",gap(esc(q[2].charAt(0)))),mix([q[2]].concat(q[3])),q[2]);});
  if(k==="d2")return x.map(function(q){return it('<div class="ds">'+esc(q[0])+'</div><div class="ds">'+esc(q[1]).replace(/\{(.+)\}/,"(&nbsp;$1&nbsp;)")+'</div>',mix([q[2]].concat(q[3])),q[2],q[4],q[5]);});
  if(k==="d3")return x.map(function(q){return it(esc(q[0]).replace("_",gap()),mix([q[1]].concat(q[2])),q[1],q[3],q[4]);});
  if(k==="d5")return x.map(function(q){var w=q[1];return it(esc(q[0])+' <i class="sl">&nbsp;</i> <i class="sl">&nbsp;</i> <i class="sl">(　)</i> <i class="sl">&nbsp;</i> <i class="sl">&nbsp;</i>'+(q[2]==="."?".":" "+esc(q[2])),mix(w),w[2],q[3],q[4],esc(q[0]+" "+w.slice(0,2).join(" "))+" <b>"+esc(w[2])+"</b> "+esc(w.slice(3).join(" ")+(q[2]==="."?".":" "+q[2])));});
  if(k==="d6")return x.map(function(q){return it('<div class="ab"><b>A</b>'+esc(q[0])+'</div><div class="ab"><b>B</b><i class="ln"></i></div><div class="ab"><b>A</b>'+esc(q[2])+'</div>',mix([q[1]].concat(q[3])),q[1],q[4]);});
  if(k==="d4"||k==="d7"){p.bank=mix(x.q.map(function(q){return q[1];}).concat(x.x));return x.q.map(function(q){return it(esc(q[0]).replace("_",gap()),p.bank,q[1],q[2]);});}
  if(k==="d9"){p.bank=mix(x.a.concat(x.x));return x.a.map(function(a){return it("",p.bank,a);});}
  if(k==="d8")return x.q.map(function(q){return it(esc(q[0]),["",""],"","",q[2]);}).map(function(z,i){z.a=x.q[i][1]?0:1;return z;});
  if(k==="l3")return x.q.map(function(q){var z=it(esc(q[0]),["",""],"");z.a=q[1]?0:1;return z;});
  if(k==="l1"){var o=[];x.l.forEach(function(l){(l[1].match(/\{[^}]+\}/g)||[]).forEach(function(m){var a=m.slice(1,-1).split("|");o.push(it("",mix(a),a[0]));});});return o;}
}
/* 読む・話す：読みもの・会話・教科書の Lecture を、問いといっしょに1ページにする */
function pagesA(d){var out=[],g="",p=null;
  d.steps.forEach(function(x){
    if(x.k==="g"){g=x.t;return;}
    if(x.k==="read"||x.k==="dlg"||x.k==="acc"){p={k:x.k,g:g,x:x,q:[],pt:1};out.push(p);return;}
    var o=x.k==="tf"?["",""]:mix(x.o);
    p.q.push({h:esc(x.q),o:o,a:x.k==="tf"?(x.a?0:1):o.indexOf(x.o[0]),e:x.ex,lab:x.k==="tf"?["○","×"]:null});});
  return out;}

/* ---- 目次 ---- */
function home(){stop();cur=null;
  function st(id){var r=S[id];return r&&r.done?r.score+"点":r&&r.i!=null?"…":"";}
  app.innerHTML='<main class="hv hv-home"><header><p lang="fr">Bonnes vacances !</p><h1>冬休みの自習</h1></header>'+
    '<section class="ex"><h2>仏検</h2><p>毎年、春と秋に1回ずつ実施されます。皆さんのレベルなら、3級以上は確実です。実際の雰囲気を味わいつつ、チャレンジしてみましょう！</p>'+
    '<div class="hv-no">'+HB.map(function(d){var s=S[d.id];return '<button type="button" data-id="'+d.id+'" aria-label="第'+d.no+'回"'+(s&&s.done?' class="done"':"")+'><i>'+d.no+'</i><small>'+st(d.id)+'</small></button>';}).join("")+'</div></section>'+
    '<section class="rd"><h2>読み物</h2><p>年明けからは、長文読解を通じて文法を復習しつつ、残りの単元も学んでいきます。と言っても、いつも解いている一行の文章をつなげただけですから、一行一行ていねいに読んでいけば簡単です！　今のうちに目をならしておきましょう。</p>'+
    '<div class="hv-list">'+HA.map(function(d){return '<button type="button" data-id="'+d.id+'"><span>'+d.no+'</span>'+esc(d.t)+'<small>'+st(d.id)+'</small></button>';}).join("")+'</div></section>'+
    '<footer><p>今年も大変お世話になりました！<br>よいお年をお迎えください。</p><a class="hv-home-link" href="index.html" aria-label="メニュー">'+NLI.svg("home",24)+'</a></footer></main>';
  $$("[data-id]").forEach(function(b){b.onclick=function(){start(b.dataset.id);};});window.scrollTo(0,0);}
function find(id){return HB.concat(HA).filter(function(d){return d.id===id;})[0];}
function start(id){var d=find(id),r=S[id],sd=(r&&r.s)||1+Math.floor(Math.random()*2e9),p=pages(d,sd);
  if(window.NLStudy)NLStudy.take();
  if(!r||r.len!==p.length)r=S[id]={i:0,len:p.length,s:sd,m:{},g:{}};
  cur={d:d,p:p,r:r};
  if(r.done)result();else show(r.i||0);}
function restart(){var d=cur.d;S[d.id]=null;delete S[d.id];save();start(d.id);}

/* ---- ページ ---- */
function ov(n,cls){return '<span class="ov'+(cls||"")+'">'+n+'</span>';}
function right(p,i,r){return (r.g[i]?p.q.filter(function(q,j){return (r.m[i]||[])[j]===q.a;}).length:0);}
function show(i){stop();var p=cur.p[i],r=cur.r;cur.i=i;if(!r.done){r.i=i;save();}
  if(p.k==="dlg"&&!r.g[i])return dlg(p,i);
  var m=r.m[i]||(r.m[i]=[]),g=!!r.g[i],h="",x=p.x,act=0;
  var A=!!cur.d.steps;
  /* 本文 */
  if(p.k==="read")h+=readHTML(x);
  if(p.k==="dlg")h+=script(x.turns.reduce(function(a,t){a.push(["",t.p,t.pj],["",t.o[0],t.j]);return a;},[]),true);
  if(p.k==="acc")h+='<p class="hv-ref">教科書 p. '+x.p+'<br><b>'+esc(x.d)+'</b></p>'+gloss(x.gl);
  if(p.k==="d8")h+='<div class="hv-tx">'+x.p.map(function(t,j){return '<p>'+esc(t)+'</p>'+(g?'<p class="ja hv-tr">'+esc(x.j[j])+'</p>':"");}).join("")+'</div>'+gloss(x.gl,"* ");
  if(p.k==="d9")h+=script(x.l,g,true);
  if(p.k==="l1")h+=script(x.l,g,true);
  if(p.k==="l3"&&g)h+=script(x.l,true);
  /* 設問 */
  var bank=!!p.bank,tf=function(q){return q.o[0]===""&&q.o.length===2;};
  if(p.k!=="d9")h+='<ol class="hv-qs">'+p.q.map(function(q,j){
    var body=q.h;if(bank)body=body.replace(gap(),gap(m[j]!=null?esc(q.o[m[j]]):""));
    return '<li data-j="'+j+'" class="'+(tf(q)?"tf":"")+(bank?" bk":"")+(q.h?"":" nt")+'"><span class="n">('+(j+1)+')</span><div class="b'+(/<div|[A-Za-zÀ-ÿ]{2}/.test(q.h)&&!/[぀-ヿ]/.test(q.h.replace(/<div class="ja">.*?<\/div>/,""))?" fr":"")+'">'+(body?'<div class="t">'+body+'</div>':"")+
      (bank?"":'<div class="os'+(q.o.length===5?" g5":q.o.join("").replace(/[^\u0000-\u024f]/g,"**").length<20?" row":"")+'">'+q.o.map(function(o,n){return '<button type="button" class="o'+(isFr(o)?" fr":"")+'" data-n="'+n+'" aria-label="'+(n+1)+' '+esc(o)+'">'+ov(q.lab?q.lab[n]:n+1,q.lab?" mk":"")+(o?'<span>'+esc(o)+'</span>':"")+'</button>';}).join("")+'</div>')+
      (g?note(p,q,m[j]===q.a):"")+'</div></li>';}).join("")+'</ol>';
  if(bank)h+='<div class="hv-bank'+(p.k==="d9"?" long":"")+'">'+p.bank.map(function(o,n){return '<button type="button" class="o fr" data-n="'+n+'">'+ov(n+1)+'<span>'+esc(o)+'</span></button>';}).join("")+'</div>';
  var last=i===cur.p.length-1;
  h+='<div class="hv-foot"><button type="button" class="hv-go" id="go">'+(g?(r.done?"戻る":last?"結果":"次へ"):"答え合わせ")+'</button></div>';
  frame(p,i,h,g?right(p,i,r)*p.pt+" / "+p.q.length*p.pt:"");
  if(p.k==="read")wireRead(x);
  if(p.ear)wirePlay(x.l.map(function(l){return [l[0],l[1].replace(/\{([^|}]+)[^}]*\}/g,"$1")];}));

  function gaps(){return p.k==="d9"?$$(".hv-sc .gap"):$$(".hv-qs .gap");}
  function paint(){
    if(bank){gaps().forEach(function(e,j){var v=m[j];e.innerHTML=v!=null?esc(p.bank[v]):p.k==="d9"?"&nbsp;"+(j+1)+"&nbsp;":"&nbsp;";
        e.className="gap"+(v!=null?" in":"")+(!g&&j===act?" act":"")+(g?(v===p.q[j].a?" ok":" no"):"");
        if(g&&v!==p.q[j].a)e.innerHTML=(v!=null?"<s>"+esc(p.bank[v])+"</s> ":"")+"<u>"+esc(p.bank[p.q[j].a])+"</u>";});
      $$(".hv-bank .o").forEach(function(b,n){b.classList.toggle("used",m.indexOf(n)>=0);b.disabled=g;});
    }else $$(".hv-qs li").forEach(function(li,j){[].forEach.call(li.querySelectorAll(".o"),function(b,n){
        b.classList.toggle("on",m[j]===n);b.disabled=g;if(g){b.classList.toggle("ans",n===p.q[j].a);b.classList.toggle("bad",m[j]===n&&n!==p.q[j].a);}});});
    if(!g){var full=p.q.every(function(q,j){return m[j]!=null;});$("#go").classList.toggle("wait",!full);}}
  paint();
  if(!g){
    if(bank){
      gaps().forEach(function(e,j){(p.k==="d9"?e:e.closest("li")).onclick=function(){act=j;paint();};});
      $$(".hv-bank .o").forEach(function(b,n){b.onclick=function(){var k=m.indexOf(n);
        if(k>=0){m[k]=null;act=k;}else{m[act]=n;for(var z=0;z<p.q.length;z++)if(m[z]==null){act=z;break;}}
        save();paint();};});
    }else $$(".hv-qs .o").forEach(function(b){b.onclick=function(){m[+b.closest("li").dataset.j]=+b.dataset.n;save();paint();};});
  }
  $("#go").onclick=function(){
    if(g){if(r.done)return result();return last?finish():show(i+1);}
    for(var j=0;j<p.q.length;j++)if(m[j]==null){act=j;paint();var e=p.k==="d9"?gaps()[j]:$$(".hv-qs li")[j];if(e)e.scrollIntoView({block:"center",behavior:"smooth"});return;}
    if(p.k==="acc"&&!p.q.length)return;
    r.g[i]=1;save();show(i);};
  if($("#sk"))$("#sk").onclick=function(){r.m[i]=[];r.g[i]=0;save();last?finish():show(i+1);};
}
/* 採点後に添えるもの：まちがえた問いにだけ、完成した文・訳・解説を出す */
function note(p,q,ok){if(ok)return "";var s=(q.f?'<div class="fr">'+q.f+'</div>':"")+(q.j?'<div>'+esc(q.j)+'</div>':"")+(q.e?'<div'+(isFr(q.e)?' class="fr"':"")+'>'+esc(q.e)+'</div>':"");return s?'<div class="hv-note">'+s+'</div>':"";}
function gloss(g,pre){return g&&g.length?'<div class="hv-gl">'+g.map(function(x){return '<span><b>'+(pre||"")+esc(x[0])+'</b> '+esc(x[1])+'</span>';}).join("")+'</div>':"";}
/* 会話文。空欄は _ または {正解|…} */
function script(L,tr,num){var n=0,p=cur.p[cur.i],g=cur.r.g[cur.i],m=cur.r.m[cur.i]||[];
  return '<div class="hv-sc'+(L[0][0]?"":" nn")+'">'+L.map(function(l){
    var t=esc(l[1]).replace(/_|\{[^}]+\}/g,function(){n++;if(p.k==="l1")return g?'<b class="fill'+(m[n-1]===p.q[n-1].a?"":" x")+'">'+esc(p.q[n-1].o[p.q[n-1].a])+'</b>':'<span class="gap">&nbsp;'+n+'&nbsp;</span>';return gap();});
    return '<div class="l">'+(l[0]?'<b class="w">'+esc(l[0])+'</b>':'')+'<div>'+t+(tr?'<div class="ja hv-tr">'+esc(l[2])+'</div>':"")+'</div></div>';}).join("")+'</div>';}
function frame(p,i,h,sc){var B=!cur.d.steps;
  app.innerHTML='<main class="hv"><div class="hv-top"><button type="button" class="hv-x" aria-label="目次へ">×</button><span>'+(B?"第"+cur.d.no+"回":esc(cur.d.t))+'</span><span class="pg">'+(i+1)+' / '+cur.p.length+'</span></div>'+
    '<div class="hv-hd">'+(B?'<span class="box">'+p.no+'</span><p>'+(p.ear?"<b>聞き取り</b>　":"")+RULE[p.k]+'</p>':'<h2>'+(p.k==="acc"?"Lecture "+p.x.t.replace(/^Lecture /,""):esc(p.g))+'</h2>'+(p.k==="acc"&&!cur.r.g[i]&&!cur.r.done?'<button type="button" class="hv-tx-btn" id="sk">とばす</button>':""))+
    (sc?'<span class="sc">'+sc+'</span>':"")+'</div>'+(p.ear?playBtn():"")+h+'</main>';
  $(".hv-x").onclick=home;window.scrollTo(0,0);}

/* ---- 読みもの：文を押すと訳と音 ---- */
function readHTML(x){return '<div class="hv-rd"><h3>'+esc(x.t)+(x.tj?'<small>'+esc(x.tj)+'</small>':"")+'</h3><div class="hv-tools">'+(canSay()?playBtn():"")+'<button type="button" class="hv-tx-btn" id="tr">訳</button></div>'+
  x.lines.map(function(l){return '<div class="rl" role="button" tabindex="0">'+esc(l[0])+'<div class="ja">'+esc(l[1])+'</div></div>';}).join("")+gloss(x.gl)+(x.src?'<div class="hv-src">'+esc(x.src)+'</div>':"")+'</div>';}
function wireRead(x){var L=$$(".rl");
  L.forEach(function(e,j){e.onclick=function(){e.classList.toggle("open");if(e.classList.contains("open"))say(x.lines[j][0]);else stop();};});
  $("#tr").onclick=function(){var on=$(".hv-rd").classList.toggle("all");this.classList.toggle("on",on);};
  wirePlay(x.lines.map(function(l){return ["",l[0]];}),function(j){L.forEach(function(e,z){e.classList.toggle("say",z===j);});L[j].scrollIntoView({block:"center",behavior:"smooth"});});}

/* ---- 会話：相手のことばに、返事を選ぶ ---- */
function dlg(p,i){var x=p.x,r=cur.r,n=0,miss=0,log=[];
  function draw(){var t=x.turns[n],bad=false;
    frame(p,i,'<div class="hv-sc nn">'+log.map(function(b){return '<div class="l'+(b[2]?" me":"")+'"><div>'+esc(b[0])+'<div class="ja hv-tr">'+esc(b[1])+'</div></div></div>';}).join("")+(t?'<div class="l now"><div>'+esc(t.p)+'</div></div>':"")+'</div>'+
      (t?'<div class="hv-qs one"><div class="os">'+mix(t.o).map(function(o,z){return '<button type="button" class="o fr" data-v="'+esc(o)+'">'+ov(z+1)+'<span>'+esc(o)+'</span></button>';}).join("")+'</div><p class="hv-hint"></p></div>':'<div class="hv-foot"><button type="button" class="hv-go" id="go">'+(i===cur.p.length-1?"結果":"次へ")+'</button></div>'),t?"":(x.turns.length-miss)+" / "+x.turns.length);
    if(!t){$("#go").onclick=function(){i===cur.p.length-1?finish():show(i+1);};$("#go").scrollIntoView({block:"nearest"});return;}
    $$(".o").forEach(function(b){b.onclick=function(){
      if(b.dataset.v===t.o[0]){log.push([t.p,t.pj,0],[t.o[0],t.j,1]);n++;
        if(!x.turns[n]){r.g[i]=1;r.dl=r.dl||{};r.dl[i]=x.turns.length-miss;save();}
        stop();draw();var nx=x.turns[n];if(canSay()){utter(t.o[0],.92,1.1,function(){if(nx)utter(nx.p,.92,.8);});}}
      else{if(!bad){bad=true;miss++;}b.classList.add("bad");b.disabled=true;$(".hv-hint").textContent=t.h;}};});
    var now=$(".now");if(n)now.scrollIntoView({block:"center"});}
  draw();if(canSay())utter(x.turns[0].p,.92,.8);}

/* ---- 結果 ---- */
function tally(){var ok=0,n=0,pt=0,max=0,rows=[];cur.p.forEach(function(p,i){var a,b;
    if(p.k==="dlg"){b=p.x.turns.length;a=(cur.r.dl||{})[i]||0;}else{b=p.q.length;a=right(p,i,cur.r);}
    if(cur.d.steps&&!cur.r.g[i]){rows.push([p,null]);return;}
    ok+=a;n+=b;pt+=a*p.pt;max+=b*p.pt;rows.push([p,a*p.pt,b*p.pt]);});
  return {ok:ok,n:n,pt:pt,max:max,rows:rows};}
function finish(){var r=cur.r,d=cur.d,t=tally();r.done=true;r.score=t.pt;r.i=null;save();
  if(window.Quiz){var ms=[],time=window.NLStudy?NLStudy.take():0,k=t.n>50?50/t.n:1;
    cur.p.forEach(function(p,i){if(p.k==="dlg"||!r.g[i])return;p.q.forEach(function(q,j){var v=(r.m[i]||[])[j];if(v!==q.a&&ms.length<50)ms.push({full:q.h.replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").trim()||p.no,verb:"冬"+d.no,chosen:q.o[v]||String(v+1),answer:q.o[q.a]||String(q.a+1)});});});
    Quiz.markToday();if(t.n)Quiz.submit("grammar",{section:"冬休み "+(d.steps?"読み物":"仏検3級形式")+" "+d.no,mode:"choice",durMs:Math.round(time),score:Math.round(t.ok*k),total:Math.round(t.n*k),timeAttack:false,timeMs:null,misses:ms});}
  result();}
function result(){stop();var t=tally(),d=cur.d;
  app.innerHTML='<main class="hv hv-res"><div class="hv-top"><button type="button" class="hv-x" aria-label="目次へ">×</button><span>'+(d.steps?esc(d.t):"第"+d.no+"回")+'</span><span></span></div>'+
    '<div class="big">'+t.pt+'<small> / '+t.max+'</small></div><div class="tb">'+t.rows.map(function(w,i){var p=w[0];
      return '<button type="button" data-i="'+i+'"><span>'+(d.steps?(p.k==="acc"?"Lecture "+p.x.t.replace(/^Lecture /,""):esc(p.g)):(p.ear?'聞き取り ':"")+p.no)+'</span><b'+(w[1]!=null&&w[1]<w[2]?' class="x"':"")+'>'+(w[1]==null?"―":w[1]+" / "+w[2])+'</b></button>';}).join("")+'</div>'+
    '<div class="hv-foot"><button type="button" class="hv-go sub" id="again">もう一度</button></div></main>';
  $(".hv-x").onclick=home;$("#again").onclick=restart;
  $$(".tb button").forEach(function(b){b.onclick=function(){if(cur.r.g[+b.dataset.i])show(+b.dataset.i);};});window.scrollTo(0,0);}

document.addEventListener("DOMContentLoaded",function(){
  if(window.Quiz&&!Quiz.requireLogin())return;
  app=document.getElementById("app");KEY="nlHiver_v3_"+(window.Quiz&&Quiz.user()?Quiz.user().id:"guest");load();home();});
window.HIVER={pages:pages,find:find};
})();
