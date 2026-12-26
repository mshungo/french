/* 冬休みの自習：仏検形式（3級 5回＝hiver-toku.js・解説 hiver-kai.js、準2級 2回＝hiver-jun2.js）と、読み物（hiver-yomu.js）7回。
   仏検の1回は15分ほどの区切りに分け（PARTS）、開始画面から時間を計って解く。1画面＝大問1つで、全部に答えてから採点する。答え合わせのあいだ、時計は止まる。
   記録はこの端末（nlHiver_v3_<ID>）、結果は文法練習としてサーバーにも送る */
(function(){
"use strict";
var app,KEY,S,cur=null;
var $=function(q){return app.querySelector(q);},$$=function(q){return [].slice.call(app.querySelectorAll(q));};
function esc(s){return String(s==null?"":s).replace(/ (?=[?!:;»])/g,"\u00a0").replace(/« /g,"«\u00a0").replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
function load(){try{S=JSON.parse(localStorage.getItem(KEY))||{};}catch(e){S={};}
  /* 12/26 に Lecture を入れかえた回は、そのページの古い答えだけを消す */
  HA.forEach(function(d){var r=S[d.id],n=-1;if(!r||r.vr>=2||d.no===3||d.no===4)return;r.vr=2;
    d.steps.forEach(function(x){if(/^(read|dlg|acc|vid)$/.test(x.k))n++;if(x.k==="acc"||x.k==="vid"){if(r.g&&n in r.g){delete r.g[n];r.i=n;r.done=false;}if(r.m)delete r.m[n];if(r.rd)delete r.rd[n];}});});
  /* 12/27 に動画を先頭へ移した回は、記録のページ番号も合わせる（0,1,2 → 1,2,0） */
  HA.forEach(function(d){var r=S[d.id];if(!d.vid1||!r||r.vr>=3)return;r.vr=3;
    function mv(o){var z={};Object.keys(o).forEach(function(k){z[k<2?+k+1:+k===2?0:k]=o[k];});return z;}
    ["g","m","rd","dl"].forEach(function(k){if(r[k])r[k]=mv(r[k]);});r.i=!r.g||!r.g[0]?0:r.i<2?r.i+1:r.i===2?0:r.i;});}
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
function sayAll(L,each,end,rate){if(!canSay())return;stop();var my=tok,who=L.map(function(l){return l[0];}).filter(function(n,i,a){return a.indexOf(n)===i;});
  (function go(i){if(my!==tok)return;if(i>=L.length){if(end)end();return;}if(each)each(i);
    utter(L[i][1],rate||.88,who.length>1&&who.indexOf(L[i][0])?.8:1.1,function(){setTimeout(function(){go(i+1);},300);});})(0);}
function playBtn(slow){return '<button type="button" class="hv-play" data-r="'+(slow?".6":".88")+'">'+NLI.svg("speaker",20)+'<span>'+(slow?"ゆっくり":"聞く")+'</span></button>';}
function wirePlay(L,each){$$(".hv-play").forEach(function(b){b.onclick=function(){if(b.classList.contains("on")){stop();return;}sayAll(L,each,stop,+b.dataset.r);b.classList.add("on");};});}

/* ---- 1回分をページに分ける ---- */
var ALL=HB.map(function(d){d.lv="3級";d.lim=60;return d;}).concat(HJ);
var W1="（　）に入れるのに最も適切なものを選んでください。",W2="（　）に入れるのに最も適切なものを、下の語群から選んでください。",TF="内容に一致するかどうかを答えてください。";
var RULE={d1:"日本語に合うように、（　）に入る語を選んでください。",d2:"（　）内の語を必要な形にしてください。",d3:W1,d4:W2,
 d5:"①〜⑤をすべて使って文を完成したとき、（　）に入るのはどれですか。",d6:"B の下線部に入れるのに最も適切なものを選んでください。",d7:W2,
 d8:"文章を読み、"+TF,d9:"会話の（1）〜（4）に入れるのに最も適切なものを、下から選んでください。",
 l1:"会話を聞いて、（1）〜（5）に入るものを選んでください。",l3:"会話を聞いて、"+TF,
 e1:W2,e2:"日本語に合うように、（　）に入る語を選んでください。",e3:"A と B がほぼ同じ意味になるように、（　）に入るものを選んでください。",e4:W2,
 e5:"文章の（1）〜（5）に入れるのに最も適切なものを選んでください。",e6:"文章を読み、"+TF,e7:"会話の（1）〜（5）に入れるのに最も適切なものを選んでください。",
 w1:"文章を聞いて、（1）〜（6）に入る正しいつづりを選んでください。",w2:"会話を聞いて、（　）に入る語を選んでください。",w3:"話を聞いて、"+TF};
var NAME={d1:"決まり文句",d2:"動詞の活用",d3:"代名詞・疑問詞など",d4:"前置詞",d5:"語順",d6:"応答",d7:"語彙",d8:"長文",d9:"会話文",l1:"聞き取り",l3:"聞き取り",
 e1:"前置詞",e2:"熟語",e3:"動詞・言いかえ",e4:"代名詞",e5:"長文の穴うめ",e6:"長文",e7:"会話文",w1:"書き取り",w2:"聞き取り",w3:"聞き取り"};
var PT={d7:1,d8:1,w2:1,w3:1},MARU="①②③④⑤⑥⑦⑧⑨";
function pages(d,sd,ear){seed=sd||(S[d.id]&&S[d.id].s)||1;
  if(d.steps)return pagesA(d);
  if(ear==null)ear=canSay();
  var K=d.lv==="3級"?[["d1","1"],["d2","2"],["d3","3"],["d4","4"],["d5","5"],["d6","6"],["d7","7"],["d8","8"],["d9","9"],["l1","聞1"],["l3","聞2"]]
    :[["e1","1"],["e2","2"],["e3","3"],["e4","4"],["e5","5"],["e6","6"],["e7","7"],["w1","書"],["w2","聞1"],["w3","聞2"]],kai=window.HK&&HK[d.id];
  return K.filter(function(k){return ear||!/^[lw]/.test(k[0]);}).map(function(k){
    var p={k:k[0],no:k[1],ear:/^[lw]/.test(k[0]),x:d[k[0]],pt:PT[k[0]]||2};
    p.q=items(p);
    if(kai&&kai[p.k])p.q.forEach(function(q,j){q.e=kai[p.k][j]||q.e;});
    if(p.ear&&p.k!=="w1")p.q.forEach(function(q){q.e="";});   /* 聞き取りは、せりふと訳だけ見せて解説は出さない */
    return layout(p);});}
/* 選択肢の並べ方は、ページごとにそろえる */
function layout(p){var m=0;p.q.forEach(function(q){q.o.forEach(function(o){m=Math.max(m,o.length*(isFr(o)?1:2));});});
  p.col=p.q.length&&p.q.every(function(q){return q.tf;})?"c2":p.q.some(function(q){return q.tf;})?"c1":m<=8?"c3":p.bank&&m<=13||p.k==="d5"?"c2":"c1";return p;}
/* やり直すとき、選択肢をもう一度並べかえる（n 回目の並びはいつも同じ） */
function again(i,k){var b=cur.base[i],n=((cur.r.rd||{})[i]||0)+(k||0);return n?shuffle(b,(cur.r.s+(b.i0==null?i:b.i0)*7919+n*104729)%2147483647):b;}
function shuffle(b,sd){var p=Object.assign({},b);seed=sd;if(b.bank)p.bank=mix(b.bank);
  p.q=b.q.map(function(q){if(q.tf)return q;var o=b.bank?p.bank:mix(q.o);return Object.assign({},q,{o:o,a:o.indexOf(q.o[q.a])});});return p;}
/* 設問 → {h:問題文, o:[選択肢], a:正解の番号, j:訳, ev:根拠, e:解説, f:完成した文} */
function gap(t){return '<span class="gap"><i>'+(t||"&nbsp;")+'</i></span>';}
function lines(t){return t.indexOf("|")<0?esc(t):t.split("|").map(function(l){return '<div class="ds">'+esc(l.replace(/^— /,""))+'</div>';}).join("");}
function items(p){var x=p.x,k=p.k;
  function it(h,o,a,j,e,f){return {h:h,o:o,a:o.indexOf(a),j:j,e:e,f:f};}
  function tf(h,a,ev,e){return {h:esc(h),o:["一致する","一致しない"],a:a?0:1,ev:ev,e:e,tf:1,ja:!isFr(h)};}
  function bank(b){p.bank=mix(x.q.map(function(q){return q[1];}).concat(x.x));return x.q.map(function(q){return it(lines(q[0]).replace("_",gap()),p.bank,q[1],q[2],q[3]);});}
  if(k==="d1")return x.map(function(q){return it('<div class="ja">'+esc(q[0])+'</div>'+esc(q[1]).replace("_",gap(esc(q[2].charAt(0)))),mix([q[2]].concat(q[3])),q[2]);});
  if(k==="e2")return x.map(function(q){return it('<div class="ja">'+esc(q[0])+'</div>'+esc(q[1]).replace("_",gap()),mix([q[2]].concat(q[3])),q[2],"",q[4]);});
  if(k==="d2")return x.map(function(q){return it('<div class="ds">'+esc(q[0])+'</div><div class="ds">'+esc(q[1]).replace(/\{(.+)\}/,"(&nbsp;$1&nbsp;)")+'</div>',mix([q[2]].concat(q[3])),q[2],q[4],q[5]);});
  if(k==="d3")return x.map(function(q){return it(esc(q[0]).replace("_",gap()),mix([q[1]].concat(q[2])),q[1],q[3],q[4]);});
  if(k==="e3")return x.map(function(q){return it('<div class="ab"><b>A</b><span>'+esc(q[0])+'</span></div><div class="ab"><b>B</b><span>'+esc(q[1]).replace("_",gap())+'</span></div>',mix([q[2]].concat(q[3])),q[2],q[4],q[5]);});
  if(k==="d5")return x.map(function(q){var w=q[1],l='<i class="sl">&nbsp;</i> ';return it(esc(q[0])+' '+l+l+gap()+' '+l+l+(q[2]==="."?".":esc(q[2])),mix(w),w[2],q[3],q[4],esc(q[0]+" "+w.slice(0,2).join(" "))+" <b>"+esc(w[2])+"</b> "+esc(w.slice(3).join(" ")+(q[2]==="."?".":" "+q[2])));});
  if(k==="d6")return x.map(function(q){return it('<div class="ab"><b>A</b><span>'+esc(q[0])+'</span></div><div class="ab"><b>B</b><i class="ln"></i></div><div class="ab"><b>A</b><span>'+esc(q[2])+'</span></div>',mix([q[1]].concat(q[3])),q[1],q[4]);});
  if(k==="d4"||k==="d7"||k==="e1"||k==="e4")return bank();
  if(k==="d9"){p.bank=mix(x.a.concat(x.x));return x.a.map(function(a){return it("",p.bank,a);});}
  if(k==="d8")return x.q.map(function(q){return tf(q[0],q[1],q[2]);});
  if(k==="e6")return x.q.map(function(q){return tf(q[0],q[1],q[2],q[3]);});
  if(k==="l3"||k==="w3")return x.q.map(function(q){return tf(q[0],q[1],"",q[2]);});
  if(k==="w2")return x.q.map(function(q){return it(esc(q[0]).replace("_",gap()),mix([q[1]].concat(q[2])),q[1],"",q[3]);});
  if(k==="e5"||k==="e7")return x.o.map(function(q){return it("",mix(q.slice(0,3)),q[0],"",q[3]);});
  /* l1・w1：せりふの中の {正解|ほか|ほか} */
  var o=[];x.l.forEach(function(l){(l[1].match(/\{[^}]+\}/g)||[]).forEach(function(m){var a=m.slice(1,-1).split("|");o.push(it("",mix(a),a[0],"",x.e&&x.e[o.length]));});});return o;}
/* 読み物：読みもの・会話・教科書の Lecture を、問いといっしょに1ページにする */
function pagesA(d){var out=[],g="",p=null;
  d.steps.forEach(function(x){
    if(x.k==="g"){g=x.t;return;}
    if(x.k==="read"||x.k==="dlg"||x.k==="acc"||x.k==="vid"){p={k:x.k,g:g,x:x,q:[],pt:1};out.push(p);return;}
    var t=x.k==="tf",o=t?["一致する","一致しない"]:mix(x.o);
    p.q.push({h:esc(x.q),o:o,a:t?(x.a?0:1):o.indexOf(x.o[0]),e:x.ex,tf:t,ja:!isFr(x.q)});});
  out=out.map(layout);
  /* 動画の回は動画から始める（並べかえは選択肢の並びを決めたあと） */
  if(d.vid1){out.forEach(function(p,i){p.i0=i;});out.sort(function(a,b){return (b.k==="vid")-(a.k==="vid")||a.i0-b.i0;});}
  return out;}

/* ---- 目次 ---- */
function home(){stop();drop();clk.on=false;save();cur=null;
  function st(id){var r=S[id];return r&&r.done?r.score+"点":r&&(r.st||r.i!=null)?"途中":"";}
  function ovals(lv){return '<div class="hv-lv"><h3>'+lv+'</h3><div class="hv-no">'+ALL.filter(function(d){return d.lv===lv;}).map(function(d){var s=S[d.id];return '<button type="button" data-id="'+d.id+'" aria-label="'+lv+' 第'+d.no+'回"'+(s&&s.done?' class="done"':"")+'><i>'+d.no+'</i><small>'+st(d.id)+'</small></button>';}).join("")+'</div></div>';}
  app.innerHTML='<main class="hv hv-home"><header><p lang="fr">Bonnes vacances !</p><h1>冬休みの自習</h1></header>'+
    '<section class="ex"><h2>仏検</h2><p>毎年、春と秋に1回ずつ実施されます。皆さんのレベルなら、3級以上は確実です。実際の雰囲気を味わいつつ、チャレンジしてみましょう！</p>'+ovals("3級")+ovals("準2級")+'</section>'+
    '<section class="rd"><h2>読み物</h2><p>年明けからは、長文読解を通じて文法を復習しつつ、残りの単元も学んでいきます。と言っても、いつも解いている一行の文章をつなげただけですから、一行一行ていねいに読んでいけば簡単です！　今のうちに目をならしておきましょう。</p>'+
    '<div class="hv-list">'+HA.map(function(d){return '<button type="button" data-id="'+d.id+'"><span>'+d.no+'</span>'+esc(d.t)+(d.vid1?'<em>YouTube</em>':'')+'<small>'+st(d.id)+'</small></button>';}).join("")+'</div></section>'+
    '<footer><p>今年も大変お世話になりました！<br>よいお年をお迎えください。</p><a class="hv-home-link" href="index.html" aria-label="メニュー">'+NLI.svg("home",24)+'</a></footer></main>';
  $$("[data-id]").forEach(function(b){b.onclick=function(){start(b.dataset.id);};});window.scrollTo(0,0);}
function find(id){return ALL.concat(HA).filter(function(d){return d.id===id;})[0];}
function title(d){return d.steps?d.t:"仏検"+d.lv+"　第"+d.no+"回";}
/* 仏検の1回は、続けて15分ほどで終わる長さに区切る（m＝筆記の制限時間・分） */
var PARTS={"3級":[{t:"大問1〜6",k:"d1 d2 d3 d4 d5 d6",m:12},{t:"大問7〜9",u:"・聞き取り",k:"d7 d8 d9 l1 l3",m:10}],
 "準2級":[{t:"大問1〜4",k:"e1 e2 e3 e4",m:10},{t:"大問5〜7",k:"e5 e6 e7",m:15},{t:"書き取り・聞き取り",k:"w1 w2 w3",m:0}]};
function parts(){return PARTS[cur.d.lv].map(function(z,n){var id=[];cur.p.forEach(function(p,i){if((" "+z.k+" ").indexOf(" "+p.k+" ")>=0)id.push(i);});
    return {n:n,t:z.t+(z.u&&cur.r.ear?z.u:""),m:z.m,id:id};}).filter(function(z){return z.id.length;});}
function part(){return parts().filter(function(z){return z.n===cur.k;})[0];}
function ids(){return cur.d.steps?cur.p.map(function(p,i){return i;}):part().id;}
function shut(){return cur.d.steps?!!cur.r.done:!!cur.r.dn[cur.k];}
function start(id){var d=find(id),r=S[id],sd=(r&&r.s)||1+Math.floor(Math.random()*2e9),
    ear=r?(r.ear!=null?r.ear:r.len>9):canSay(),p=pages(d,sd,ear);
  if(!r||r.len!==p.length)r=S[id]={vr:3,i:0,len:p.length,s:sd,ear:ear,m:{},g:{}};
  cur={d:d,p:p,base:p,r:r,k:null,re:null};cur.p=p.map(function(x,i){return again(i);});
  if(d.steps){if(window.NLStudy)NLStudy.take();return r.done?result():show(r.i||0);}
  r.ear=ear;r.tp=r.tp||{};if(!r.dn){r.dn={};if(r.done)parts().forEach(function(z){r.dn[z.n]=1;});}
  if(r.done)result();else intro();}
function restart(){var d=cur.d;delete S[d.id];save();start(d.id);}
/* 大問をやり直す。答え合わせをするまで、前の答えを残しておく */
function redo(i){var p=cur.p[i],r=cur.r;if(p.k==="dlg")return dlg(p,i);
  cur.re=i;cur.rm=[];cur.old=p;cur.p[i]=again(i,1);show(i);}
function drop(){if(cur&&cur.re!=null){cur.p[cur.re]=cur.old;cur.re=null;}}
/* 区切りをまるごとやり直す */
function redoPart(){var r=cur.r;r.rd=r.rd||{};part().id.forEach(function(i){r.rd[i]=(r.rd[i]||0)+1;r.m[i]=[];r.g[i]=0;cur.p[i]=again(i);});
  r.dn[cur.k]=0;r.tp[cur.k]=0;r.i=null;open(cur.k);}
/* 区切りを始める（途中なら、採点していない大問から） */
function open(n){cur.k=n;var r=cur.r,z=part(),left=z.id.filter(function(i){return !r.g[i];});
  if(r.dn[n])return result();
  if(window.NLStudy)NLStudy.take();r.st=1;r.tp[n]=r.tp[n]||0;save();
  if(!left.length)finish();else show(left.indexOf(r.i)>=0?r.i:left[0]);}

/* ---- 開始画面：区切りごとのスタートと、実際の試験の案内 ---- */
function intro(){drop();var d=cur.d,j=d.lv!=="3級",r=cur.r,first=true;clk.on=false;cur.k=null;
  app.innerHTML='<main class="hv hv-in"><div class="hv-top"><button type="button" class="hv-x" aria-label="目次へ">×</button></div><h1>'+title(d)+'</h1>'+
    '<div class="pts">'+parts().map(function(z){var dn=r.dn[z.n],on=!dn&&z.id.some(function(i){return r.g[i]||(r.m[i]||[]).length;}),t=tally(z.id),pri=!dn&&first;if(pri)first=false;
      return '<div class="pt'+(dn?" dn":"")+'"><div><b>'+z.t+'</b>'+(dn?'<span class="sc">'+t.pt+'<small> / '+t.max+'点</small></span>':z.m?'<span class="sc">'+z.m+'<small>分</small></span>':"")+'</div>'+
        '<button type="button" class="hv-go'+(pri?"":" sub")+'" data-n="'+z.n+'">'+(dn?"見直す":on?"つづき":"スタート")+'</button></div>';}).join("")+'</div>'+
    (r.ear?"":'<p class="nb">この端末にはフランス語の音声がないので、聞き取りは出ません。</p>')+
    '<h2>実際の試験</h2><dl><dt>筆記</dt><dd>'+d.lim+'分<small>（'+(j?"大問4":"大問7")+'までを30分が目安）</small></dd><dt>'+(j?"書き取り・聞き取り":"聞き取り")+'</dt><dd>約'+(j?25:15)+'分</dd><dt>合格基準点</dt><dd>'+(j?"春62点・秋57点":"春・秋とも60点")+'<small>（2025年度、100点満点）</small></dd>'+(j?"<dt>2次試験</dt><dd>約5分の面接</dd>":"")+'</dl>'+
    '<p>6割'+(j?"ほど":"")+'取れれば合格です。わからない問題は飛ばして先へ進み、最後に空欄だけは残さないようにしましょう。聞き取りは、音声の前に'+(j?"設問":"選択肢")+'を読んでおくと楽になります。</p></main>';
  $(".hv-x").onclick=home;window.scrollTo(0,0);
  $$("[data-n]").forEach(function(b){b.onclick=function(){open(+b.dataset.n);};});}

/* ---- 時計：筆記を解いているあいだだけ進む ---- */
var clk={on:false,last:0,n:0};
function mmss(ms){var s=Math.floor(Math.abs(ms)/1000);return Math.floor(s/60)+":"+("0"+s%60).slice(-2);}
function drawClk(){var e=app&&$("#clk");if(!e||!cur)return;var z=part(),left=z.m*60000-(cur.r.tp[z.n]||0);
  e.textContent=left>=0?"残り "+mmss(left+999):"超過 "+mmss(left);e.classList.toggle("over",left<0);e.classList.toggle("off",!clk.on);}
setInterval(function(){var now=Date.now();
  if(clk.on&&cur&&!document.hidden){cur.r.tp[cur.k]=(cur.r.tp[cur.k]||0)+Math.min(now-clk.last,2000);if(++clk.n%10===0)save();}
  clk.last=now;drawClk();},500);
document.addEventListener("visibilitychange",function(){if(document.hidden&&cur)save();});

/* ---- ページ ---- */
function right(p,i,r){return (r.g[i]?p.q.filter(function(q,j){return (r.m[i]||[])[j]===q.a;}).length:0);}
function mark(ok){return '<span class="mk '+(ok?"ok":"ng")+'" aria-label="'+(ok?"正解":"まちがい")+'">'+(ok?"○":"×")+'</span>';}
function show(i){stop();if(cur.re!==i)drop();var p=cur.p[i],r=cur.r,ex=!cur.d.steps,dn=shut();cur.i=i;if(!dn){r.i=i;save();}
  if(p.k==="dlg"&&!r.g[i])return dlg(p,i);
  var re=cur.re===i,m=re?cur.rm:r.m[i]||(r.m[i]=[]),g=!!r.g[i]&&!re,h="",x=p.x,act=0,bank=!!p.bank;
  clk.on=ex&&!p.ear&&!g&&!dn&&!re;clk.last=Date.now();
  while(bank&&act<p.q.length-1&&m[act]!=null)act++;
  /* 本文 */
  if(p.k==="read")h+=readHTML(x);
  if(p.k==="dlg")h+=script(x.turns.reduce(function(a,t){a.push(["",t.p,t.pj],["",t.o[0],t.j,t.h]);return a;},[]),true);
  if(p.k==="acc")h+='<p class="hv-ref">教科書 p. '+x.p+'<br><b>'+esc(x.d)+'</b></p>'+gloss(x.gl);
  if(p.k==="vid")h+='<div class="hv-vid"><iframe src="https://www.youtube-nocookie.com/embed/'+x.v+'?rel=0&amp;playsinline=1&amp;cc_load_policy=1&amp;cc_lang_pref=fr&amp;hl=ja" title="'+esc(x.t)+'" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'+
    '<p class="hv-ref"><b lang="fr">'+esc(x.t)+'</b><br><a href="https://www.youtube.com/watch?v='+x.v+'" target="_blank" rel="noopener">'+esc(x.by)+'（YouTube）</a></p>'+gloss(x.gl);
  if(p.k==="d8"||p.k==="e6"||p.k==="e5"){var n=0;h+='<div class="hv-tx">'+x.p.map(function(t,j){return '<p>'+esc(t).replace(/_/g,function(){return gap(String(++n));})+'</p>'+(g?'<p class="ja hv-tr">'+esc(x.j[j])+'</p>':"");}).join("")+'</div>'+gloss(x.gl,"* ");}
  if(p.k==="d9"||p.k==="l1"||p.k==="e7"||p.k==="w1")h+=script(x.l,g)+gloss(x.gl,"* ");
  if((p.k==="l3"||p.k==="w2"||p.k==="w3")&&g)h+=script(x.l,true);
  /* 設問 */
  if(p.k!=="d9"||g)h+='<ol class="hv-qs '+p.col+'">'+p.q.map(function(q,j){var ok=m[j]===q.a;
    return '<li data-j="'+j+'">'+'<span class="n">('+(j+1)+')</span>'+
      '<div class="t'+(q.ja?" ja":" fr")+'">'+(p.k==="d9"?"<b>"+esc(q.o[q.a])+"</b>":q.h)+'</div>'+(g?mark(ok):"")+
      (bank?"":'<div class="os">'+q.o.map(function(o,n){return '<button type="button" class="o'+(isFr(o)?" fr":"")+'">'+'<span class="ov">'+(n+1)+'</span><span class="w">'+esc(o)+'</span></button>';}).join("")+'</div>')+
      (g?note(q):"")+'</li>';}).join("")+'</ol>';
  var last=ex?next(i)<0:i===cur.p.length-1;
  h+='<div class="hv-dock">'+(bank&&!g?'<div class="hv-bank '+p.col+'">'+p.bank.map(function(o,n){return '<button type="button" class="o fr"><span class="ov">'+(n+1)+'</span><span class="w">'+esc(o)+'</span></button>';}).join("")+'</div>':"")+
    (g?road(i):"")+'<div class="bar"><span id="cnt">'+(g&&!dn?left(i):"")+'</span>'+(g&&(p.q.length||p.k==="dlg")?'<button type="button" class="hv-go sub" id="re">やり直す</button>':"")+'<button type="button" class="hv-go" id="go">'+(g?(dn?"結果へ":last?"結果を見る":"次へ"):"答え合わせ")+'</button></div></div>';
  frame(p,i,h,g&&p.q.length?banner(p,m):"");
  if(p.k==="read")wireRead(x);
  if(p.ear)wirePlay(x.l.map(function(l){return [l[0],l[1].replace(/\{([^|}]+)[^}]*\}/g,"$1")];}));

  /* 空欄：設問ごと（gapsIn）か、本文の中（番号つき） */
  var inText=/^(d9|l1|w1|e5|e7)$/.test(p.k),G=$$(inText?".hv-sc .gap,.hv-tx .gap":".hv-qs .gap"),own=/^(d3|e2|e3|d1|w2|d5)$/.test(p.k);
  function paint(){
    G.forEach(function(e,j){var v=m[j],q=p.q[j],t=v!=null&&(inText||bank||own)?esc(q.o[v]):inText?String(j+1):p.k==="d1"?esc(q.o[q.a].charAt(0)):"&nbsp;";
      if(g&&v!==q.a)t="<s>"+esc(q.o[v])+"</s> <u>"+esc(q.o[q.a])+"</u>";
      e.firstChild.innerHTML=t;e.className="gap"+(v!=null?" in":"")+(bank&&!g&&j===act?" act":"")+(g?" g":"");});
    if(bank)$$(".hv-bank .o").forEach(function(b,n){b.classList.toggle("used",m.indexOf(n)>=0);});
    else $$(".hv-qs li").forEach(function(li,j){[].forEach.call(li.querySelectorAll(".o"),function(b,n){
        b.classList.toggle("on",m[j]===n);b.setAttribute("aria-pressed",m[j]===n);b.disabled=g;if(g){b.classList.toggle("ans",n===p.q[j].a);b.classList.toggle("bad",m[j]===n&&n!==p.q[j].a);}});});
    var c=p.q.filter(function(q,j){return m[j]!=null;}).length;
    if(!g&&p.q.length){$("#cnt").innerHTML="解答 <b>"+c+"</b> / "+p.q.length;$("#go").classList.toggle("wait",c<p.q.length);}}
  paint();
  if(!g){
    if(bank){
      G.forEach(function(e,j){(inText?e:e.closest("li")).onclick=function(){act=j;paint();};});
      $$(".hv-bank .o").forEach(function(b,n){b.onclick=function(){var k=m.indexOf(n);
        if(k>=0){m[k]=null;act=k;}else{m[act]=n;for(var z=0;z<p.q.length;z++)if(m[z]==null){act=z;break;}}
        save();paint();};});
    }else $$(".hv-qs li").forEach(function(li,j){[].forEach.call(li.querySelectorAll(".o"),function(b,n){b.onclick=function(){m[j]=n;save();paint();};});});
  }
  $("#go").onclick=function(){
    if(g){if(dn)return result();if(last)return finish();return show(ex?next(i):i+1);}
    for(var j=0;j<p.q.length;j++)if(m[j]==null){act=j;paint();var e=p.k==="d9"?G[j]:$$(".hv-qs li")[j];if(e)e.scrollIntoView({block:"center",behavior:"smooth"});return;}
    if(re){r.m[i]=m;r.rd=r.rd||{};r.rd[i]=(r.rd[i]||0)+1;cur.re=null;}
    r.g[i]=1;if(r.done)r.score=tally().pt;save();show(i);};
  if($("#re"))$("#re").onclick=function(){redo(i);};
  if($("#sk"))$("#sk").onclick=function(){r.m[i]=[];r.g[i]=0;save();last?finish():show(i+1);};
}
/* まだ採点していない、次の大問（なければ -1） */
function next(i){var L=ids(),n=L.indexOf(i);for(var k=1;k<L.length;k++){var j=L[(n+k)%L.length];if(!cur.r.g[j])return j;}return -1;}
/* 1回分のうち、どこまで進んだか。長さは設問の数、すき間は区切り */
function road(i){var end=cur.d.steps?[]:parts().map(function(z){return z.id[z.id.length-1];});
  return '<div class="hv-road" aria-hidden="true">'+cur.p.map(function(p,j){return '<i style="flex-grow:'+Math.max(p.q.length,p.k==="dlg"?p.x.turns.length:1)+'" class="'+(cur.r.g[j]?"fin":"")+(j===i?" now":"")+(end.indexOf(j)>=0?" end":"")+'"></i>';}).join("")+'</div>';}
function left(i){var L=ids(),n=cur.d.steps?L.length-1-i:L.filter(function(j){return !cur.r.g[j];}).length;return n?'あと <b>'+n+'</b> '+(cur.d.steps?"ページ":"題"):"";}
/* 採点の結果：何問中何問正解か */
function banner(p,m){var ok=p.q.filter(function(q,j){return m[j]===q.a;}).length;
  return '<div class="hv-mark" data-ok="'+ok+'" data-n="'+p.q.length+'"><div class="big">'+p.q.length+'問中 <b>'+ok+'</b>問 正解'+(ok===p.q.length?'<em>全問正解！</em>':"")+'</div>'+
    '<div class="row">'+p.q.map(function(q,j){return '<span class="'+(m[j]===q.a?"ok":"ng")+'"><small>('+(j+1)+')</small>'+(m[j]===q.a?"○":"×")+'</span>';}).join("")+'</div></div>';}
/* 採点後は、正誤にかかわらず、訳と解説を出す */
function note(q){function row(t,s,fr){return s?'<dt>'+t+'</dt><dd'+(fr?' class="fr"':"")+'>'+s+'</dd>':"";}
  var s=row("完成文",q.f,1)+row("訳",esc(q.j||""))+row("根拠",esc(q.ev||""),1)+row("解説",esc(q.e||""));return s?'<dl class="hv-note">'+s+'</dl>':"";}
function gloss(g,pre){return g&&g.length?'<div class="hv-gl">'+g.map(function(x){return '<span><b>'+(pre||"")+esc(x[0])+'</b> '+esc(x[1])+'</span>';}).join("")+'</div>':"";}
/* 会話文。空欄は _ または {正解|…}。4つめがあれば解説 */
function script(L,tr){var n=0;
  return '<div class="hv-sc'+(L[0][0]?"":cur.p[cur.i].ear?" pl":" nn")+'">'+L.map(function(l){
    var t=esc(l[1]).replace(/_|\{[^}]+\}/g,function(){return gap(String(++n));});
    return '<div class="l">'+(l[0]?'<b class="w">'+esc(l[0])+'</b>':'')+'<div>'+t+(tr?'<div class="ja hv-tr">'+esc(l[2])+'</div>':"")+(l[3]?'<div class="ja hv-h">'+esc(l[3])+'</div>':"")+'</div></div>';}).join("")+'</div>';}
/* × は、仏検なら開始画面へ、読み物なら目次へ */
function back(){stop();clk.on=false;save();if(cur.r.done)home();else intro();}
function frame(p,i,h,bn){var ex=!cur.d.steps,r=cur.r;
  app.innerHTML='<main class="hv"><div class="hv-top"><button type="button" class="hv-x" aria-label="目次へ">×</button><span>'+esc(title(cur.d))+'</span>'+(ex?(p.ear||shut()?"":'<span class="clk" id="clk"></span>'):'<span class="clk">'+(i+1)+' / '+cur.p.length+'</span>')+'</div>'+
    (ex?'<nav class="hv-nav">'+ids().map(function(j){var q=cur.p[j];return '<button type="button" data-i="'+j+'" class="'+(j===i?"now":"")+(r.g[j]?" fin":"")+'" aria-label="大問 '+q.no+'">'+q.no+'</button>';}).join("")+'</nav>':"")+
    bn+'<div class="hv-hd">'+(ex?'<span class="box">'+p.no+'</span><p>'+RULE[p.k]+'</p>':'<h2>'+(p.k==="acc"?"Lecture "+p.x.t.replace(/^Lecture /,""):esc(p.g))+'</h2>'+((p.k==="acc"||p.k==="vid")&&!r.g[i]&&!r.done?'<button type="button" class="hv-tx-btn" id="sk">とばす</button>':""))+'</div>'+
    (p.ear?'<div class="hv-plays">'+playBtn()+(p.k==="w1"?playBtn(1):"")+'</div>':"")+h+'</main>';
  $(".hv-x").onclick=ex?back:home;$$(".hv-nav button").forEach(function(b){b.onclick=function(){show(+b.dataset.i);};});drawClk();window.scrollTo(0,0);}

/* ---- 読みもの：文を押すと訳と音 ---- */
function readHTML(x){return '<div class="hv-rd"><h3>'+esc(x.t)+(x.tj?'<small>'+esc(x.tj)+'</small>':"")+'</h3><div class="hv-plays">'+(canSay()?playBtn():"")+'<button type="button" class="hv-tx-btn" id="tr">全文の訳</button></div>'+
  x.lines.map(function(l){return '<div class="rl" role="button" tabindex="0">'+esc(l[0])+'<div class="ja">'+esc(l[1])+'</div></div>';}).join("")+gloss(x.gl)+(x.src?'<div class="hv-src">'+esc(x.src)+'</div>':"")+'</div>';}
function wireRead(x){var L=$$(".rl");
  L.forEach(function(e,j){e.onclick=function(){e.classList.toggle("open");if(e.classList.contains("open"))say(x.lines[j][0]);else stop();};});
  $("#tr").onclick=function(){var on=$(".hv-rd").classList.toggle("all");this.classList.toggle("on",on);};
  wirePlay(x.lines.map(function(l){return ["",l[0]];}),function(j){L.forEach(function(e,z){e.classList.toggle("say",z===j);});L[j].scrollIntoView({block:"center",behavior:"smooth"});});}

/* ---- 会話：相手のことばに、返事を選ぶ ---- */
function dlg(p,i){var x=p.x,r=cur.r,n=0,miss=0,log=[];
  function draw(){var t=x.turns[n],bad=false;
    if(!t){r.g[i]=1;r.dl=r.dl||{};r.dl[i]=x.turns.length-miss;if(r.done)r.score=tally().pt;save();return end();}
    frame(p,i,'<div class="hv-sc nn">'+log.map(function(b){return '<div class="l'+(b[2]?" me":"")+'"><div>'+esc(b[0])+'<div class="ja hv-tr">'+esc(b[1])+'</div></div></div>';}).join("")+'<div class="l now"><div>'+esc(t.p)+'</div></div></div>'+
      '<div class="hv-qs c1"><div class="os">'+mix(t.o).map(function(o,z){return '<button type="button" class="o fr" data-v="'+t.o.indexOf(o)+'"><span class="ov">'+(z+1)+'</span><span class="w">'+esc(o)+'</span></button>';}).join("")+'</div><p class="hv-hint"></p></div>',"");
    $$(".o").forEach(function(b){b.onclick=function(){
      if(b.dataset.v==="0"){log.push([t.p,t.pj,0],[t.o[0],t.j,1]);n++;
        stop();draw();var nx=x.turns[n];if(canSay()){utter(t.o[0],.92,1.1,function(){if(nx)utter(nx.p,.92,.8);});}}
      else{if(!bad){bad=true;miss++;}b.classList.add("bad");b.disabled=true;$(".hv-hint").textContent=t.h;}};});
    if(n)$(".now").scrollIntoView({block:"center"});}
  /* 終わったら、全部の会話を解説つきで見せる */
  function end(){show(i);$(".hv-hd").insertAdjacentHTML("beforebegin",'<div class="hv-mark" data-ok="'+(x.turns.length-miss)+'" data-n="'+x.turns.length+'"><div class="big">'+x.turns.length+'問中 <b>'+(x.turns.length-miss)+'</b>問 正解'+(miss?"":"<em>全問正解！</em>")+'</div></div>');}
  draw();if(canSay())utter(x.turns[0].p,.92,.8);}

/* ---- 結果 ---- */
function tally(L){var ok=0,n=0,pt=0,max=0,rows=[];(L||cur.p.map(function(p,i){return i;})).forEach(function(i){var p=cur.p[i],a,b;
    if(p.k==="dlg"){b=p.x.turns.length;a=(cur.r.dl||{})[i]||0;}else{b=p.q.length;a=right(p,i,cur.r);}
    if(cur.d.steps&&!cur.r.g[i]){rows.push([p,null,0,i]);return;}
    ok+=a;n+=b;pt+=a*p.pt;max+=b*p.pt;rows.push([p,a,b,i]);});
  return {ok:ok,n:n,pt:pt,max:max,rows:rows};}
/* 区切り（読み物は1回）が終わったところ */
function finish(){var r=cur.r,d=cur.d,ex=!d.steps,L=ids(),t=tally(L);clk.on=false;r.i=null;
  if(ex){r.dn[cur.k]=1;r.done=parts().every(function(z){return r.dn[z.n];});}else r.done=true;
  if(r.done)r.score=tally().pt;save();
  if(window.Quiz){var ms=[],time=window.NLStudy?NLStudy.take():0,k=t.n>50?50/t.n:1;
    L.forEach(function(i){var p=cur.p[i];if(p.k==="dlg"||!r.g[i])return;p.q.forEach(function(q,j){var v=(r.m[i]||[])[j];if(v!==q.a&&ms.length<50)ms.push({full:q.h.replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ").trim()||p.no+" ("+(j+1)+")",verb:"冬"+d.no,chosen:q.o[v]||"",answer:q.o[q.a]});});});
    Quiz.markToday();if(t.n)Quiz.submit("grammar",{section:"冬休み "+(ex?"仏検"+d.lv+"形式 "+d.no+"-"+(cur.k+1):"読み物 "+d.no),mode:"choice",durMs:Math.round(time),score:Math.round(t.ok*k),total:Math.round(t.n*k),timeAttack:false,timeMs:null,misses:ms});}
  result();}
/* 仏検は、区切りごとの結果。全部終わったら1回分の合計 */
function result(){stop();drop();clk.on=false;var d=cur.d,r=cur.r,ex=!d.steps,all=!ex||r.done,z=all?null:part(),t=tally(z?z.id:null),line=Math.ceil(t.max*.6),
    nx=z&&parts().filter(function(y){return !r.dn[y.n];})[0],ms=0;
  if(ex)parts().forEach(function(y){ms+=r.tp[y.n]||0;});
  app.innerHTML='<main class="hv hv-res"><div class="hv-top"><button type="button" class="hv-x" aria-label="もどる">×</button><span>'+esc(title(d))+'</span></div>'+
    (z?'<h1>'+z.t+'</h1>':"")+'<div class="big">'+t.pt+'<small> / '+t.max+'点</small></div>'+
    (!ex?"":z?(z.m?'<p class="tm">時間　<b>'+mmss(r.tp[z.n]||0)+'</b> / '+z.m+'分</p>':""):
      '<p class="ps'+(t.pt>=line?" ok":"")+'">'+(t.pt>=line?"合格ラインをこえました！":"合格ラインまで、あと"+(line-t.pt)+"点")+'<small>6割＝'+line+'点</small></p>'+(ms?'<p class="tm">筆記の時間　<b>'+mmss(ms)+'</b></p>':""))+
    (z?road(-1):"")+'<div class="tb">'+t.rows.map(function(w){var p=w[0];
      return '<button type="button" data-i="'+w[3]+'"'+(w[1]==null?" disabled":"")+'><span>'+(ex?'<i>'+p.no+'</i>'+NAME[p.k]:(p.k==="acc"?"Lecture "+p.x.t.replace(/^Lecture /,""):esc(p.g)))+'</span>'+(w[1]==null?"<b>―</b>":'<b class="'+(w[1]<w[2]?"x":"")+'">'+w[2]+'問中 '+w[1]+'問</b>')+'</button>';}).join("")+'</div>'+
    (nx?'<button type="button" class="hv-go nx" id="nx">'+nx.t+'へ</button><button type="button" class="hv-go sub" id="rp">やり直す</button>':all?'<button type="button" class="hv-go sub" id="again">最初からやり直す</button>':"")+'</main>';
  $(".hv-x").onclick=all?home:intro;if(nx){$("#nx").onclick=intro;$("#rp").onclick=redoPart;}if(all)$("#again").onclick=restart;
  $$(".tb button").forEach(function(b){b.onclick=function(){var i=+b.dataset.i;if(ex)cur.k=parts().filter(function(y){return y.id.indexOf(i)>=0;})[0].n;show(i);};});window.scrollTo(0,0);}

document.addEventListener("DOMContentLoaded",function(){
  if(window.Quiz&&!Quiz.requireLogin())return;
  app=document.getElementById("app");KEY="nlHiver_v3_"+(window.Quiz&&Quiz.user()?Quiz.user().id:"guest");load();home();});
window.HIVER={pages:pages,find:find,all:function(){return ALL.concat(HA);},cur:function(){return cur;}};
})();
