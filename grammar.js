/* ============================================================
   文法練習エンジン（各 Leçon のページが読み込む）
   各ページでは、このファイルのあとに LESSON（課の情報）と問題を書く。
     C(セクション, 問題文, 正解, [選択肢], 解説, {ja, cw:false})   選択（記述式モードでは書いて答える）
     W(セクション, 問題文, 正解 or [別解...], 解説, {ja})          書いて答える
     T(セクション, 指示, 元の文, 正解 or [別解...], 解説)          文の書きかえ
     B(セクション, 日本語, 正解の文, [まぎらわしい札], 解説)        並べかえ（仏作文）
   問題文の ___ が空欄になる。
   ============================================================ */
(function(){
"use strict";
const ITEMS=[];
/* 問題IDは「課の番号-その課での通し番号」。問題を別のページへ移しても記録が引き継がれるよう、
   FROM(課, 番号) で番号の起点を、SKIP(n) で移した問題の分だけ番号を進められる */
let IDP=null,SEQ=0;
function add(o){o.id=(IDP!=null?IDP:(window.LESSON?window.LESSON.no:0))+"-"+(SEQ++);ITEMS.push(o);}
window.FROM=function(no,start){IDP=no;SEQ=start;};
window.SKIP=function(n){SEQ+=n;};
function arr(a){return Array.isArray(a)?a:[a];}
window.C=function(sec,q,a,o,ex,x){add(Object.assign({t:"c",sec,q,a:[a],o,ex},x||{}));};
window.W=function(sec,q,a,ex,x){add(Object.assign({t:"w",sec,q,a:arr(a),ex},x||{}));};
window.T=function(sec,inst,src,a,ex,x){add(Object.assign({t:"t",sec,inst,src,a:arr(a),ex},x||{}));};
window.B=function(sec,ja,a,extra,ex,x){add(Object.assign({t:"b",sec,ja,a:[a],extra:extra||[],ex},x||{}));};

const ROUND=10;
const CLEAR_ANS=300;      // 累計解答数がこれに達したら「クリア」（約1時間の練習の目安）
const FAST_MS=8000;       // 記述で8秒以内に正解したら、その場で「習得」
const $=id=>document.getElementById(id);
function LB(){return L.label||"Leçon "+L.no;}   // 画面での呼び名（verbs-data.js では別名）
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function pick(a){return a[Math.floor(Math.random()*a.length)];}

/* ---------- 照合 ---------- */
function nz(s,keepAcc){
  s=String(s||"").replace(/[’ʼ`´]/g,"'").replace(/ /g," ").replace(/\s*,\s*/g," ")   // 読点（,）はあってもなくても正解
    .replace(/\s*-\s*/g,"-").replace(/\s*'\s*/g,"'")
    .replace(/\s*,\s*/g," ")   // 読点（virgule）はあってもなくても同じに扱う（Non, je… ＝ Non je…）
    .replace(/\s+([?!:;.])/g,"$1").replace(/\s+/g," ").trim()
    .replace(/[.!?]+$/,"").trim().toLowerCase();
  if(!keepAcc)s=s.normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/œ/g,"oe");
  return s;
}
/* 戻り値：2=完全一致、1=アクセント記号だけ違う、0=不正解 */
function judge(input,answers){
  if(answers.some(a=>nz(input,true)===nz(a,true)))return 2;
  if(answers.some(a=>nz(input)===nz(a)))return 1;
  return 0;
}

/* ---------- 並べかえの札 ---------- */
const PRON=/^(.+?)(-t-(?:il|elle|on)|-(?:vous|tu|moi|toi|on|je|il|elle|ils|elles|nous))$/i;
/* 並べかえの札は、固有名詞（Paris, Julie など）以外すべて小文字にする（文の先頭の語も）。
   固有名詞＝問題の正解文のどこかで、文の途中に大文字で出てくる語 */
let PROPER=null;
function properSet(){
  if(PROPER)return PROPER;PROPER=new Set("Paris Lyon Tokyo Kyoto Osaka Nara Kobe Julie Marie Paul Pierre Luc Léa Chloé Marc Camille Isabelle Québec France Japon Yui Hugo Madame Martin".split(" "));
  ITEMS.forEach(it=>(it.a||[]).forEach(a=>String(a).trim().split(/\s+/).forEach((w,i)=>{
    const c=w.replace(/^[«"(]+|[»",.!?;:)]+$/g,"");if(i>0&&/^[A-ZÀ-Ý]/.test(c)&&!/^(Je|Il|Elle|Nous|Vous|Ils|Elles|On)$/.test(c))PROPER.add(c);})));
  return PROPER;
}
function lowTile(w){const c=w.replace(/[,.!?;:]+$/,"");return properSet().has(c)?w:w.charAt(0).toLowerCase()+w.slice(1);}
function tiles(s,cap){
  let t=s.trim(),end="";
  const m=t.match(/\s*([.!?]+)$/);if(m){end=m[1];t=t.slice(0,m.index);}
  const words=[];
  t.split(/\s+/).filter(Boolean).forEach((w,i)=>{
    w=w.replace(/,+$/,"");if(!w)return;   // 札にはコンマをつけない（語順を入れかえても並べられるように。判定でもコンマは見ない）
    if(i===0)w=lowTile(w);
    const p=w.match(PRON);
    if(p&&!/^est-ce$/i.test(w)){words.push(p[1]);words.push(p[2]);}else words.push(w);
  });
  return {words,end};
}
function joinTiles(ws){
  const s=ws.join(" ").replace(/ -/g,"-");
  return s.charAt(0).toUpperCase()+s.slice(1);
}

/* ---------- 記録 ---------- */
let L,store,KEY,WHO;
function load(){
  try{const r=JSON.parse(localStorage.getItem(KEY));if(r&&typeof r.tries==="number"){r.it=r.it||{};return r;}}catch(e){}
  return {tries:0,answered:0,correct:0,best:null,it:{},mode:"choice",timeMs:0};
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(store));}catch(e){}}
/* 達成ポイント（1問 0〜4点。4点で「習得」）
   ・選択式で正解：+1点（選択式だけでは2点＝50%まで）
   ・記述式で正解：+2点（記述で8秒以内に正解なら一気に4点）
   ・間違えたら：−1点（0点より下にはならない）。「苦手」も付き、2回続けて正解すると外れる
   達成率は、点数の合計 ÷（問題数×4点）。選択式でも少しずつ伸びるが、記述式の方が倍の速さで伸びる。 */
const PT_MAX=4,PT_CHOICE_MAX=2;
function st(it){
  const s=store.it[it.id]||{c:0,w:0,last:null};
  if(s.run==null)s.run=(s.last===1?Math.min(s.c,1):0);
  if(s.wrun==null)s.wrun=0;
  if(s.pt==null)s.pt=(!s.wk&&((s.wrun>=1&&s.run>=2)||s.m===true))?4:(!s.wk&&s.run>=2)?2:(s.c>0&&s.last===1)?1:0;   // 前の版の記録から換算
  return s;
}
function mastered(it){const s=st(it);return !s.wk&&s.pt>=PT_MAX;}
function choiceDone(it){return st(it).pt>=PT_CHOICE_MAX;}
function partOf(it){return Math.min(PT_MAX,st(it).pt)/PT_MAX;}
/* 苦手：間違えたら付き、2回連続で正解するまで消えない */
function weak(it){return !!st(it).wk;}
/* 復習（間隔をあけて、もう一度）：復習の日に正解するたびに、次までの日数がのびる（1→3→7→14→30→60日）。間違えたら翌日から。
   s.rv＝段、s.due＝次に出す日（日本時間の通し日）。この版より前の記録は common.js の Quiz.dueDay が、最後に解いた日から決める */
const REV_DAYS=[1,3,7,14,30,60],REV_IN_TODAY=5,BACK_N=5;
function today(){return Quiz.dayNum();}
function dueOf(it){return Quiz.dueDay(store.it[it.id]);}
function isDue(it){const d=dueOf(it);return d!=null&&d<=today();}
function dueList(pool){return pool.filter(isDue).sort((a,b)=>(weak(b)-weak(a))||(dueOf(a)-dueOf(b)));}
const XSEC={mix:"総まとめ",weak:"苦手を復習",today:"今日の1回",rev:"今日の復習",back:"おかえり復習"};
function isAll(sec){return sec==="mix"||sec==="today"||sec==="rev"||sec==="back";}
function fmtDur(ms){const m=Math.round((ms||0)/60000);if(m<60)return m+"分";return Math.floor(m/60)+"時間"+(m%60?(m%60)+"分":"");}
function pctOf(list){return list.length?Math.floor(list.reduce((a,it)=>a+partOf(it),0)/list.length*100):0;}
function pctMastered(){return pctOf(ITEMS);}
/* 日本語ヒントの **〜** を太字に。問題データの h:[…] は「考える手がかり」の札として出す（例：人／目的語（だれを）） */
function jaHTML(s){return esc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");}
function plain(s){return String(s||"").replace(/\*\*/g,"");}
function tagsHTML(it){return it.h&&it.h.length?'<div class="q-tags"><span class="q-tl">ヒント</span>'+it.h.map(t=>'<span class="q-tag">'+jaHTML(t)+'</span>').join("")+'</div>':'';}
/* 達成メーター（10マス）：濃い色＝習得した問題、薄い色＝それ以外で取った点 */
function meterHTML(list){
  const N=list.length||1,p=pctOf(list),m=list.filter(mastered).length/N*100;
  return '<span class="gm-bar" role="img" aria-label="達成 '+p+'%"><span class="gm-m" style="width:'+m+'%"></span><span class="gm-p" style="width:'+Math.max(0,p-m)+'%"></span></span>'+
    '<span class="gm-v'+(p>=100?' full':'')+'">'+p+'<small>%</small></span>';
}
/* 学習記録ページ（成果カード）用に、達成の数を控えておく */
function saveSum(){store.sum={n:ITEMS.length,m:ITEMS.filter(mastered).length,c:ITEMS.filter(it=>choiceDone(it)&&!mastered(it)).length,pts:ITEMS.reduce((a,it)=>a+Math.min(PT_MAX,st(it).pt),0),p:pctMastered(),dq:dueHist(),lt:ITEMS.reduce((a,it)=>Math.max(a,(store.it[it.id]||{}).t||0),0)};save();}
function dueHist(){const t=today(),h={};ITEMS.forEach(it=>{const d=dueOf(it);if(d==null)return;const k=Math.max(d,t-1);h[k]=(h[k]||0)+1;});return h;}
/* ---------- バッジ ----------
   項目（セクション）の問題をすべて習得 → 項目バッジ ／ 累計300問 → クリア ／ 全問習得 → 勲章
   一度もらったバッジは、あとで苦手が付いても消えない */
let fresh={};
function badgeTargets(){
  const out=L.sections.map(s=>{const list=itemsOf(s.k);return {key:"s:"+s.k,kind:"sec",color:s.c,name:s.t,
    done:list.length>0&&list.every(mastered),sub:"この項目の "+list.length+" 問をすべて習得しました"};});
  out.push({key:"clear",kind:"clear",name:LB()+" クリア",done:store.answered>=CLEAR_ANS,sub:"累計 "+CLEAR_ANS+" 問の練習を達成しました"});
  out.push({key:"medal",kind:"medal",name:LB()+" 勲章",done:ITEMS.length>0&&ITEMS.every(mastered),sub:"全 "+ITEMS.length+" 問を習得しました"});
  return out;
}
/* まだ持っていないバッジのうち、条件を満たしたものを付与して返す */
function awardBadges(){
  store.badges=store.badges||{};
  const got=badgeTargets().filter(b=>b.done&&!store.badges[b.key]);
  got.forEach(b=>{store.badges[b.key]=Date.now();fresh[b.key]=1;});
  if(got.length)save();
  return got;
}
function renderShelf(){
  const B=store.badges||{},T=badgeTargets(),ans=store.answered;
  const items=L.sections.map((s,i)=>{const list=itemsOf(s.k),m=list.filter(mastered).length;
    return {kind:"sec",on:!!B["s:"+s.k],fresh:!!fresh["s:"+s.k],color:s.c,pct:list.length?m/list.length:0,label:i+1,cap:String(i+1),title:s.t};});
  const m=ITEMS.filter(mastered).length;
  const big=[
    {kind:"clear",on:!!B.clear,fresh:!!fresh.clear,pct:Math.min(1,ans/CLEAR_ANS),cap:"クリア",
     status:B.clear?"累計"+CLEAR_ANS+"問 達成":"あと "+Math.max(0,CLEAR_ANS-ans)+" 問"},
    {kind:"medal",on:!!B.medal,fresh:!!fresh.medal,pct:ITEMS.length?m/ITEMS.length:0,cap:"勲章",
     status:B.medal?"全問習得":"習得 "+m+" / "+ITEMS.length+" 問"}];
  fresh={};
  return window.Badge?Badge.shelf({title:"項目バッジ",items,big}):"";
}

function itemsOf(sec){
  if(isAll(sec))return ITEMS.slice();
  if(sec==="weak")return ITEMS.filter(weak);
  return ITEMS.filter(it=>it.sec===sec);
}

/* ---------- 画面の組み立て ---------- */
function shell(){
  const secBtns=L.sections.map((s,i)=>
    '<button class="start-btn" data-sec="'+s.k+'" style="--vc:'+s.c+';--vcw:'+s.cw+'"><i class="wk">'+(i+1)+'</i>'+
    '<span class="sb-name">'+esc(s.t)+'<span class="sb-desc">'+esc(s.d||"")+'</span><span class="gm" data-gm="'+s.k+'"></span></span>'+
    '<span class="sb-prog" data-prog="'+s.k+'"></span></button>').join("");
  const memos=L.sections.filter(s=>s.memo).map(s=>
    '<details class="memo"><summary>'+esc(s.t)+'</summary><div class="memo-body">'+s.memo+'</div></details>').join("");
  return ''+
'<div class="wrap">'+
'  <div class="crown"><div class="crest">'+(L.crest||'<svg width="30" height="30" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7.5c-1.2 5.5-1.3 11.4.8 15.6 2 4 10.4 4 12.4 0 2.1-4.2 2-10.1.8-15.6-3.1 2-10.9 2-14 0z"/><circle cx="12.8" cy="14.6" r="2.7"/><circle cx="19.2" cy="14.6" r="2.7"/><circle cx="12.8" cy="14.6" r=".8" fill="currentColor" stroke="none"/><circle cx="19.2" cy="14.6" r=".8" fill="currentColor" stroke="none"/><path d="M15.2 18.2l.8 1.5.8-1.5"/><path d="M12 23.2c1.3.8 2.7.8 4 0 1.3.8 2.7.8 4 0"/></svg>')+'</div><div class="eyebrow">Naralingo · '+esc(L.eyebrow||"Leçon "+L.no)+'</div><h1>'+esc(L.title)+'</h1>'+
'    <span class="verbs">'+esc(L.sub||"")+'</span></div>'+
'  <div class="panel" id="homeScreen">'+
'    <div class="acct"><div class="row"><a class="ic-nav" href="'+esc(L.back||"grammar.html")+'" aria-label="'+esc((L.backText||"Leçon 一覧").replace(/^←\s*/,""))+'" title="'+esc((L.backText||"Leçon 一覧").replace(/^←\s*/,""))+'">'+NLI.svg("back",20)+'</a><div class="streak" id="streak"></div></div></div>'+

'    <div class="stat-grid">'+
'      <div class="stat"><div class="n" id="hTries">0</div><div class="l">挑戦回数</div></div>'+
'      <div class="stat acc"><div class="n" id="hAcc">—</div><div class="l">通算正答率</div></div>'+
'      <div class="stat"><div class="n" id="hMaster">0</div><div class="l">達成率</div></div>'+
'      <div class="stat"><div class="n" id="hTime">0分</div><div class="l">勉強時間</div></div>'+
'    </div>'+
'    <div id="goal"></div>'+
'    <div class="mode-pick"><div class="mp-row">'+
'      <button class="mode-btn mp" data-mode="choice"><span class="mp-ic"><svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3.5\" y=\"4\" width=\"17\" height=\"4.5\" rx=\"2\"/><rect x=\"3.5\" y=\"10\" width=\"17\" height=\"4.5\" rx=\"2\"/><rect x=\"3.5\" y=\"16\" width=\"17\" height=\"4.5\" rx=\"2\"/><path d=\"M6.5 12.2l1.3 1.2 2.4-2.6\"/></svg></span><b>選択式</b><span class="mp-dots">'+NLI.dots(2,4)+'</span></button>'+
'      <button class="mode-btn mp" data-mode="write"><span class="mp-ic"><svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z\"/><path d=\"M14.5 7.5l3 3\"/><path d=\"M12 20h8\"/></svg></span><b>記述式</b><span class="mp-dots">'+NLI.dots(4,4)+'</span></button></div></div>'+
'    <div class="sections">'+secBtns+'</div>'+
'    <button class="start-btn rev hidden" id="revBtn"><i>↻</i><span class="sb-name">復習<span class="sb-desc" id="revCount"></span></span></button>'+
'    <div class="extra-row">'+
'      <button class="start-btn summary" id="mixBtn"><i>★</i><span class="sb-name">総まとめ<span class="sb-desc" id="mixProg"></span><span class="gm" data-gm="mix"></span></span></button>'+
'      <button class="start-btn weak" id="weakBtn"><i>!</i><span class="sb-name">苦手<span class="sb-desc" id="weakCount"></span></span></button>'+
'    </div>'+
(memos?'    <div class="section-label">'+esc(L.memoTitle||"文法のポイント")+'</div><div class="memos">'+memos+'</div>':'')+
'  </div>'+
'  <div class="panel hidden" id="quizScreen">'+
'    <div class="topbar"><button class="back" id="backBtn" aria-label="ホームに戻る">←</button>'+
'      <div class="live-timer" id="liveTimer">0.0秒</div><div class="qcount" id="qcount">1 / 10</div></div>'+
'    <div class="hearts" id="hearts" style="justify-content:center;margin-bottom:14px;"></div>'+
'    <div class="round-label" id="roundLabel"></div>'+
'    <div class="bar"><div class="fill" id="fill"></div></div>'+
'    <div class="chiprow"><span class="verb-chip" id="qType"></span></div>'+
'    <div class="qtext" style="margin:10px 0 0" id="qSec"></div>'+
'    <div id="stage"></div>'+
'    <div class="fb" id="fb"></div>'+
'    <div class="after hidden" id="after"></div>'+
'    <div class="hint" id="hintLine"></div>'+
'  </div>'+
'  <div class="panel hidden result" id="resultScreen">'+
'    <div class="face" id="rFace">◎</div>'+
'    <div class="ring" id="rScore">0<small> / 10</small></div>'+
'    <div><span class="pct-pill" id="rPct">0%</span></div>'+
'    <div class="msg" id="rMsg"></div><div class="rtime" id="rTime"></div><div class="mastery" id="rMastery"></div><div id="nudge"></div>'+
'    <button class="play retry hidden" id="retryBtn"></button>'+
'    <button class="play again" id="againBtn" aria-label="もう一度" title="もう一度">'+NLI.svg("again",26)+'<span class="btn-t">もう一度</span></button>'+
'    <button class="home-link ic wide" id="toHomeBtn" aria-label="もどる" title="もどる">'+NLI.svg("back",22)+'<span class="btn-t">もどる</span></button>'+
'    <div class="review" id="review"></div>'+
'  </div>'+
'</div>';
}

/* ---------- 状態 ---------- */
let questions=[],idx=0,roundCorrect=0,locked=false,curSec="mix",curMode="choice";
let fromTop=false;   // トップページの「今日の1回」「復習」から開いた
let retry=false;   // 間違えたところだけの練習中（成績・習得・記録には入れない）
let roundStart=0,timerHandle=null,autoNext=null;

/* ---------- 答えの音声（audio/grammar/ と audio/verbs/ の録音。ファイル名は問題ID） ----------
   答えたあと、正しい文を読み上げる。設定（トップの「答えの音声」）で自動再生を止められる。
   録音のない問題（あとから足した問題など）は、ボタンを出さない */
const vBufs={};let vSrc=null,vTok=0;
function vFile(it){return "audio/"+(L.audio||(L.secPrefix==="V-"?"verbs":"grammar"))+"/"+it.id+".mp3";}   // L.audio：録音のフォルダ（小テスト練習は quiz）
function voiceAuto(){return !(window.Quiz&&Quiz.prefs&&Quiz.prefs().voiceOff);}
function vStop(){vTok++;try{if(vSrc){if(vSrc.stop)vSrc.stop();else vSrc.pause();}}catch(e){}vSrc=null;}
function vLoad(f){
  if(!vBufs[f])vBufs[f]=fetch(f).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).then(ab=>new Promise((res,rej)=>actx.decodeAudioData(ab,res,rej)));
  return vBufs[f].catch(e=>{delete vBufs[f];throw e;});
}
/* 鳴らせたら、鳴り終わるまでの秒数を返す。録音がなければ -1、鳴らせなければ 0 */
function voice(it,delay){
  vStop();const tok=vTok,f=vFile(it);
  return new Promise(done=>setTimeout(()=>{
    if(tok!==vTok)return done(0);
    if(typeof ensureAudio==="function")ensureAudio();
    if(typeof actx!=="undefined"&&actx&&window.fetch){
      vLoad(f).then(b=>{if(tok!==vTok)return done(0);if(actx.state==="suspended")actx.resume();
        const s=actx.createBufferSource();s.buffer=b;s.connect(actx.destination);vSrc=s;s.start(actx.currentTime+.02);done(b.duration);}).catch(()=>done(-1));
    }else{try{const a=new Audio(f);vSrc=a;a.onerror=()=>done(-1);a.play().then(()=>done(a.duration||2),()=>done(0));}catch(e){done(0);}}
  },delay||0));
}
function preVoice(it){if(typeof actx!=="undefined"&&actx&&window.fetch)vLoad(vFile(it)).catch(()=>{});}
let homeScreen,quizScreen,resultScreen;
function show(el){[homeScreen,quizScreen,resultScreen].forEach(s=>s.classList.add("hidden"));el.classList.remove("hidden");try{window.scrollTo(0,0);}catch(e){}}
function secInfo(k){return L.sections.find(s=>s.k===k)||{t:XSEC[k]||k,c:"#c0a06a",ci:"#9a7b45",cw:"#f8f1e4"};}
function setAccent(k){
  const s=k?secInfo(k):null,b=document.body.style;
  if(!s){b.removeProperty("--accent");b.removeProperty("--accent-ink");b.removeProperty("--accent-wash");return;}
  b.setProperty("--accent",s.c);b.setProperty("--accent-ink",s.ci||s.c);b.setProperty("--accent-wash",s.cw);
}
function fmtTime(ms){const s=ms/1000,m=Math.floor(s/60);return m>0?(m+"分"+(s-m*60).toFixed(0)+"秒"):(s.toFixed(1)+"秒");}

function renderHome(){
  $("hTries").textContent=store.tries;
  $("hAcc").textContent=store.answered?Math.round(store.correct/store.answered*100)+"%":"—";
  const m=ITEMS.filter(mastered).length;
  $("hMaster").innerHTML=pctMastered()+'<small>%</small>';
  $("hTime").textContent=fmtDur(store.timeMs);
  const B=store.badges||{};
  L.sections.forEach(s=>{
    const list=itemsOf(s.k),mm=list.filter(mastered).length,done=!!B["s:"+s.k];
    const el=document.querySelector('[data-prog="'+s.k+'"]');if(!el)return;
    el.parentNode.classList.toggle("mastered",done);
    el.innerHTML=done&&window.Badge?
      Badge.seal({kind:"sec",on:true,color:s.c,size:30})+'<span class="sb-done">'+mm+'/'+list.length+'</span>':
      '<span>'+mm+'/'+list.length+'</span>';
    const g=document.querySelector('[data-gm="'+s.k+'"]');if(g)g.innerHTML=meterHTML(list);
  });
  const gx=document.querySelector('[data-gm="mix"]');if(gx)gx.innerHTML=meterHTML(ITEMS);
  $("goal").innerHTML=renderShelf();
  saveSum();
  const wk=itemsOf("weak").length;
  $("weakCount").textContent=wk?wk:"";$("weakBtn").disabled=wk<1;
  const due=dueList(ITEMS).length,left=Quiz.revLeft();   // 復習：今日までに出す問題があるときだけ
  $("revBtn").classList.toggle("hidden",due<1);
  $("revCount").textContent=due?(left>0?"今日は "+Math.min(due,left)+"問":"今日の分は完了（つづけてもOK）"):"";
  document.querySelectorAll(".mode-btn[data-mode]").forEach(b=>b.classList.toggle("on",b.dataset.mode===curMode));
  const sEl=$("streak");
  if(sEl&&window.Quiz){const r=Quiz.streak();sEl.innerHTML=Quiz.streakHTML();}
}

/* ---------- 出題 ---------- */
/* 出題の順番
   1) 苦手（1ラウンド3問まで。「苦手を復習」では全部）
   2) まだ一度も解いていない問題 ← まずは一通り解くことを優先
   3) 1回だけ解いた問題（習得していないもの）
   4) 2回以上解いた問題・習得した問題（8秒以内に正解など）は「しばらくお休み」。他がなくなったら古い順に出す
   直近15分以内に出た問題は、ほかに出すものがある限り出さない。 */
const REST_MS=15*60*1000;
function attempts(it){const s=st(it);return (s.c||0)+(s.w||0);}
function buildRound(sec){
  const now=Date.now(),pool=itemsOf(sec),used=new Set(),out=[];
  const recent=it=>{const t=st(it).t;return t&&now-t<REST_MS;};
  const older=(a,b)=>(st(a).t||0)-(st(b).t||0);
  function take(list,max){for(const it of list){if(out.length>=ROUND||max<=0)break;if(used.has(it.id))continue;used.add(it.id);out.push(it);max--;}}
  if(sec==="rev"){take(dueList(pool),ROUND);return shuffle(out.map(makeQ));}   // 今日の復習：復習の日が来た問題だけ
  if(sec==="back"){   // おかえり復習：前に正解できた問題から、少しだけ
    take(shuffle(pool.filter(it=>{const s=st(it);return s.c>0&&s.last===1&&!s.wk;})).sort((a,b)=>st(b).pt-st(a).pt),BACK_N);
    take(shuffle(pool.filter(it=>attempts(it)>0)),BACK_N-out.length);
    if(out.length)return shuffle(out.map(makeQ));
  }
  if(sec==="today"||sec==="back")take(dueList(pool),REV_IN_TODAY);   // 今日の1回：復習を先に入れ、残りはいつもの順
  const wk=shuffle(pool.filter(it=>weak(it)&&!recent(it)));
  take(wk,sec==="weak"?ROUND:3);
  take(shuffle(pool.filter(it=>attempts(it)===0)),ROUND);
  take(pool.filter(it=>attempts(it)===1&&!mastered(it)&&!weak(it)&&!recent(it)).sort(older),ROUND);
  // 記述式では「まだ書いて習得していない」問題を、選択式では「まだ選択でできていない」問題を先に
  take(pool.filter(it=>!(curMode==="write"?mastered(it):choiceDone(it))&&!weak(it)&&!recent(it)).sort(older),ROUND);
  take(pool.filter(it=>!mastered(it)).sort(older),ROUND);          // まだ習得していない問題は、直近に出たものでも先に
  // 習得ずみの問題は、ほかに出す問題が足りないときだけ（ふだんは1ラウンドに多くて1問の復習）
  const done=pool.filter(it=>mastered(it)).sort(older);
  if(out.length<ROUND&&done.length)take(done.filter(it=>!recent(it)),1);
  take(pool.filter(it=>!mastered(it)),ROUND);
  take(done,ROUND);
  return shuffle(out.map(makeQ));
}
/* 選択式で出すとき、書いて答える問題（W）の選択肢を自動で作る。
   ① 同じ語（（aller）など）を使う問題の正解 ② 語尾などを取り違えた形 ③ 同じ項目の問題の正解 の順に選ぶ */
function hintOf(it){const m=String(it.q||"").match(/（([^）]+)）\s*$/);return m?m[1]:"";}
const LAT=/^[a-zàâçéèêëîïôûùüÿœæ' -]+$/i;
const NUM20=["zéro","un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix","onze","douze","treize","quatorze","quinze","seize","dix-sept","dix-huit","dix-neuf","vingt"];
const IRR_IR=/(venir|tenir|partir|sortir|dormir|sentir|servir|ouvrir|offrir|courir|mourir|acquérir)$/;
function capF(x){return x.charAt(0).toUpperCase()+x.slice(1);}
// 規則動詞（-er／-ir 第2群）の直説法現在の形。ほかの動詞は null（同じ動詞の別の問題の答えを使う）
function verbForms(inf){
  if(!inf||inf==="aller")return null;
  if(/er$/.test(inf)){const st=inf.slice(0,-2);return [st+"e",st+"es",st+"ons",st+"ez",st+"ent"];}
  if(/ir$/.test(inf)&&!/oir$/.test(inf)&&!IRR_IR.test(inf)){const st=inf.slice(0,-2);return [st+"is",st+"it",st+"issons",st+"issez",st+"issent"];}
  return null;
}
// 名詞・形容詞の性数の取り違え
function agree(w,src){
  const r=[];
  if(/aux$/.test(w))r.push(w.slice(0,-3)+"als");
  else if(/(eau|eu)x$/.test(w))r.push(w.slice(0,-1)+"s");
  else if(/es$/.test(w))r.push(w.slice(0,-1));
  else if(/s$/.test(w)){if(src!==w)r.push(w.slice(0,-1));}
  else if(/[ez]$/.test(w))r.push(w+"s");
  else if(!/x$/.test(w))r.push(w+"s",w+"e");
  const noAcc=w.normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  if(noAcc!==w)r.push(noAcc);
  return r.filter(x=>x.length>=2);
}
function autoOptions(it){
  const ans=it.a[0],ok=new Set(it.a.map(a=>nz(a,true))),seen=new Set([nz(ans,true)]),out=[];
  const upper=/^[A-ZÀ-ÖØ-Þ]/.test(ans);
  const add=x=>{x=String(x||"").trim();if(!x||out.length>=3)return;
    x=upper?capF(x):(/^[A-ZÀ-ÖØ-Þ][a-zà-ÿ]/.test(x)?x.charAt(0).toLowerCase()+x.slice(1):x);   // 大文字・小文字を答えにそろえる
    const k=nz(x,true);if(ok.has(k)||seen.has(k))return;seen.add(k);out.push(x);};
  const h=hintOf(it),ws=ITEMS.filter(o=>o!==it&&o.t==="w");
  const base=h.split("：")[0].split("・")[0].trim(),imp=h.indexOf("：")>=0&&LAT.test(base);   // 「（jouer・半過去）」の「・」から後ろは時制などの指示
  const refl=/^(se |s')/.test(base),inf=base.replace(/^(se |s')/,"");
  const plain=x=>x.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const verb=LAT.test(base)&&/(er|ir|re|oir)$/.test(inf)&&!plain(ans).startsWith(plain(inf));   // noir → noire などは形容詞として扱う
  const hb=x=>x.split("・")[0].trim();   // 時制などの指示をのぞいた、動詞・語の部分
  if(h)shuffle(ws.filter(o=>hintOf(o)===h).map(o=>o.a[0])).forEach(add);      // 同じ動詞・語の別の形（同じ指示）
  if(h)shuffle(ws.filter(o=>hintOf(o)!==h&&hb(hintOf(o))===hb(h)).map(o=>o.a[0])).forEach(add);   // 同じ動詞のほかの時制
  if(imp){                                                                      // 命令法
    let f=base==="être"?["Sois","Soyons","Soyez","Es"]:base==="avoir"?["Aie","Ayons","Ayez","As"]:null;
    const v=verbForms(base);if(!f&&v)f=(/er$/.test(base)?[v[0],v[1],v[2],v[3]]:[v[0],v[2],v[3],v[1]]).map(capF);
    if(f)shuffle(f).forEach(add);
  }else if(refl){                                                               // 代名動詞：再帰代名詞・語尾の取り違え
    const m=ans.match(/^(me |te |se |nous |vous |m'|t'|s')(.+)$/);
    if(m){
      const form=m[2],vow=/^[aeiouyhàâéèêëîïôû]/i.test(form);
      const prs=(vow?["m'","t'","s'","nous ","vous "]:["me ","te ","se ","nous ","vous "]).filter(p=>p!==m[1]);
      shuffle(prs).slice(0,2).forEach(p=>add(p+form));
      const v=verbForms(inf);if(v)shuffle(v).forEach(x=>add(m[1]+x));
    }
  }else if(verb){
    const v=verbForms(inf);
    if(v)shuffle(v).forEach(add);
    else if(/(venir|tenir)$/.test(inf)&&!/^(venir|tenir)$/.test(inf)){        // devenir, obtenir など
      const root=/venir$/.test(inf)?"venir":"tenir",pfx=inf.slice(0,-5);
      shuffle(ITEMS.filter(o=>o.t==="w"&&hintOf(o)===root).map(o=>pfx+o.a[0])).forEach(add);
    }
  }
  const num=(String(it.q||"").match(/^(\d+)\s*＝\s*___$/)||[])[1];            // 数（0〜20）
  if(num&&+num<=20){const n=+num;[n+1,n-1,n+10,n-10,n+2].filter(x=>x>=0&&x<=20).forEach(x=>add(NUM20[x]));}
  const src=(String(it.q||"").match(/^(?:le |la |les |l'|un |une |des )?([^→（]+?)\s*→/)||[])[1];
  if(!verb&&!refl&&!imp&&/^[a-zàâçéèêëîïôûùüÿœæ]/.test(ans)&&!/\s/.test(ans)&&((h&&LAT.test(h))||src)){   // 性・数
    if(h&&LAT.test(h))add(h);
    if(src&&LAT.test(src))add(src);
    shuffle(agree(ans,src)).forEach(add);
  }
  const eq=/＝/.test(it.q||""),words=ans.split(/\s+/).length,wc=x=>x.split(/\s+/).length;
  const secAns=ws.filter(o=>o.sec===it.sec&&/＝/.test(o.q||"")===eq).map(o=>o.a[0]);
  shuffle(secAns.filter(x=>wc(x)===words)).forEach(add);                       // 同じ項目・同じ形の問題の答え（語数が同じものから）
  shuffle(secAns).forEach(add);
  shuffle(ws.filter(o=>/^[A-ZÀ-ÖØ-Þ]/.test(o.a[0])===upper&&o.a[0].split(/\s+/).length===words&&/＝/.test(o.q||"")===eq).map(o=>o.a[0])).forEach(add);
  return out.length>=2?shuffle(out.concat([ans])):null;
}
/* 札の品詞（pos-data.js）：その問題の「語 → 品詞」。なければ null（色をつけない） */
const POS_CACHE={};
function posMap(it){
  const k=L.no+"|"+it.id;
  if(k in POS_CACHE)return POS_CACHE[k];
  const s=window.NL_POS&&window.NL_POS[k];let m=null;
  if(s){m={};s.split("|").forEach(x=>{const i=x.lastIndexOf(":");if(i>0)m[x.slice(0,i)]=x.slice(i+1);});}
  return POS_CACHE[k]=m;
}
/* 札を減らす：並べる札（まぎらわしい語もふくむ）が MAX_TILES 枚をこえるときは、文の前後を「はじめから置いてある語」（q.pre・q.suf）にして、
   まん中の一部（q.words）だけを並べる。まん中には、その問題の要点の語をかならず入れる。
   要点の語＝まぎらわしい語（extra）と同じ品詞で、つづりがいちばん近い語。書きかえ（T）では、もとの文に無い語 */
const MAX_TILES=6,MIN_PLACE=3;
function trimTiles(q,it){
  const all=q.words,n=all.length,ex=(it.extra||[]).map(lowTile),keep=Math.max(MIN_PLACE,MAX_TILES-ex.length);
  q.pre=[];q.suf=[];
  if(n<=keep)return;
  const low=w=>String(w).toLowerCase(),pos=w=>q.pos?q.pos[low(w)]||"":"";
  const pre=(a,b)=>{a=low(a);b=low(b);let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;return i;};
  let key=[];
  ex.forEach(e=>{
    let c=all.map((w,i)=>i).filter(i=>q.pos?pos(all[i])===pos(e):true);
    if(!c.length)c=all.map((w,i)=>i);
    const best=Math.max(...c.map(i=>pre(all[i],e)));
    c.filter(i=>pre(all[i],e)===best).forEach(i=>{if(key.indexOf(i)<0)key.push(i);});
  });
  if(it.t==="t"&&it.src){const src=tiles(it.src).words.map(low);all.forEach((w,i)=>{if(src.indexOf(low(w))<0&&key.indexOf(i)<0)key.push(i);});}
  if(!key.length)key=[Math.floor(n/2)];
  let lo=Math.min(...key),hi=Math.max(...key);
  for(let side=0;hi-lo+1<keep;side++){   // 要点の前後を、左右かわるがわるに広げる
    if((side%2===0&&lo>0)||hi===n-1)lo--;else hi++;
  }
  if(hi-lo+1>=n)return;
  q.pre=all.slice(0,lo);q.suf=all.slice(hi+1);q.words=all.slice(lo,hi+1);
}
function makeQ(it){
  const q={it,ok:null};
  if(it.t==="c")q.kind=(curMode==="write"&&it.cw!==false)?"w":"c";
  else q.kind=it.t;
  if(q.kind==="c")q.options=shuffle(it.o.slice());
  // 選択式では書く問題を出さない：空欄（W）は選択肢に、書きかえ（T）は札の並べかえにする
  if(curMode==="choice"&&it.t==="w"){const o=autoOptions(it);if(o){q.kind="c";q.options=o;q.label="選んで答える";}}
  if(curMode==="choice"&&it.t==="t"){q.kind="b";q.label="書きかえ（札を並べる）";}
  if(curMode==="write"&&it.t==="b"){   // 記述式では、並べかえ（仏作文）も文全体を書いて答える。使う語は（札と同じく、まぎらわしい語もまぜて）ヒントに出す
    q.kind="s";q.label="仏作文（書いて答える）";
    const m=tiles(it.a[0],it.cap);q.words=chunkTiles(m.words,it.ch);
    q.bank=shuffle(q.words.concat((it.extra||[]).map(lowTile)));q.pos=posMap(it);
  }
  if(q.kind==="b"){
    const m=tiles(it.a[0],it.cap);q.words=chunkTiles(m.words,it.ch);q.end=m.end;q.pos=posMap(it);
    trimTiles(q,it);
    q.tiles=shuffle(q.words.concat((it.extra||[]).map(lowTile)).map((w,i)=>({w,id:i})));
    if(q.tiles.length>1&&q.tiles.map(t=>t.w).join(" ")===q.words.join(" "))q.tiles.reverse();
  }
  return q;
}
const KIND_LABEL={c:"選んで答える",w:"書いて答える",t:"書きかえ",b:"並べかえ（仏作文）",s:"仏作文（書いて答える）"};

function startRound(sec){
  retry=false;curSec=sec;setAccent(sec);
  if(sec==="back")curMode="choice";   // おかえり復習は選択式で（設定は変えない）
  if(typeof ensureAudio==="function"){ensureAudio();if(actx&&actx.state==="suspended")actx.resume();playStart();}
  questions=buildRound(sec);if(!questions.length)return;
  idx=0;roundCorrect=0;
  $("roundLabel").textContent=secInfo(sec).t+" ／ "+(curMode==="choice"?"選択式":"記述式");
  show(quizScreen);
  roundStart=performance.now();clearInterval(timerHandle);
  timerHandle=setInterval(()=>{$("liveTimer").textContent=fmtTime(performance.now()-roundStart);},200);
  render();
}
/* 間違えたところだけを、もう一度（成績・習得・記録には入らない） */
function startRetry(){
  const miss=questions.filter(q=>!q.ok).map(q=>q.it);if(!miss.length)return;
  retry=true;
  if(typeof ensureAudio==="function"){ensureAudio();if(actx&&actx.state==="suspended")actx.resume();playStart();}
  questions=shuffle(miss.map(makeQ));idx=0;roundCorrect=0;
  $("roundLabel").innerHTML=NLI.svg("again",14)+' '+NLI.svg("x",14);
  show(quizScreen);
  roundStart=performance.now();clearInterval(timerHandle);
  timerHandle=setInterval(()=>{$("liveTimer").textContent=fmtTime(performance.now()-roundStart);},200);
  render();
}
function promptHTML(q,filled){
  const it=q.it;
  const blank=filled!=null?'<span class="blank filled">'+esc(filled)+'</span>':'<span class="blank">　</span>';
  return esc(it.q).replace("___",blank);
}
function render(){
  if(questions[idx])preVoice(questions[idx].it);   // 答える前に、答えの音声を読みこんでおく
  clearTimeout(autoNext);
  const q=questions[idx],it=q.it;q.t0=performance.now();locked=false;
  const N=questions.length;
  $("qcount").textContent=(idx+1)+" / "+N;
  $("fill").style.width=(idx/N*100)+"%";
  let dots="";for(let i=0;i<N;i++)dots+='<span class="pdot '+(i<idx?(questions[i].ok?"d-ok":"d-no"):(i===idx?"d-now":"d-todo"))+'"></span>';
  $("hearts").innerHTML=dots;
  $("qType").textContent=q.label||KIND_LABEL[q.kind];
  $("qSec").innerHTML=esc(secInfo(it.sec).t)+(mastered(it)?' <span class="fx-bolt" title="習得ずみ">'+NLI.svg("star",14)+'</span>':'');
  NLI.slide($("stage"));   // 次の問題は横からすべりこむ
  $("fb").className="fb";$("fb").textContent="";
  const a=$("after");a.classList.add("hidden");a.innerHTML="";
  const stg=$("stage"),hint=$("hintLine");
  const ja=tagsHTML(it)+(it.ja?'<div class="jp-hint">'+jaHTML(it.ja)+'</div>':'');
  if(q.kind==="c"){
    const long=q.options.some(o=>o.length>14);
    stg.innerHTML='<div class="prompt gq">'+promptHTML(q)+'</div>'+ja+'<div class="opts'+(long?' long':'')+'" id="opts"></div>';
    const box=$("opts");
    q.options.forEach((opt,i)=>{
      const b=document.createElement("button");b.className="opt";b.dataset.val=opt;
      b.innerHTML=(long?'<span class="k">'+(i+1)+'</span>':'')+esc(opt);
      b.onclick=()=>{if(locked)return;
        document.querySelectorAll("#opts .opt").forEach(x=>{x.disabled=true;
          if(x.dataset.val===it.a[0])x.classList.add("correct");else if(x===b)x.classList.add("wrong");else x.classList.add("dim");});
        grade(opt===it.a[0]?2:0,opt);};
      box.appendChild(b);
    });
    hint.textContent="";
  }else if(q.kind==="w"){
    stg.innerHTML='<div class="prompt gq">'+promptHTML(q)+'</div>'+ja+
      '<div class="write-box"><input type="text" id="writeInput" class="write-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="空欄に入る語">'+
      '<button class="write-btn" id="writeBtn">解答</button></div>';
    bindWrite(q);hint.textContent="";
  }else if(q.kind==="t"){
    stg.innerHTML='<div class="inst">'+esc(it.inst)+'</div><div class="src">'+esc(it.src)+'</div>'+ja+
      '<div class="write-box col"><textarea id="writeInput" class="write-input long" rows="2" autocomplete="off" autocapitalize="sentences" spellcheck="false" placeholder="文全体を書く"></textarea>'+
      '<button class="write-btn" id="writeBtn">解答</button></div>';
    bindWrite(q);hint.textContent="";
  }else if(q.kind==="s"){
    stg.innerHTML=tagsHTML(it)+'<div class="prompt-ja">'+jaHTML(it.ja)+'</div>'+
      '<div class="s-bank"><span class="s-bl">使う語</span>'+q.bank.map(w=>{const pc=window.NLTiles&&NLTiles.posOf?NLTiles.posOf(q.pos,w):"";return '<span class="s-w'+(pc?' pos-k pos-'+pc:'')+'">'+esc(w)+'</span>';}).join("")+'</div>'+
      (q.pos&&window.NLTiles&&NLTiles.legendHTML&&NLTiles.legendHTML()?'<div class="pos-leg">'+NLTiles.legendHTML()+'</div>':'')+
      '<div class="s-note">使わない語もまじっています。文全体を書きましょう（大文字・小文字、コンマはどちらでも可）</div>'+
      '<div class="write-box col"><textarea id="writeInput" class="write-input long" rows="2" autocomplete="off" autocapitalize="sentences" spellcheck="false" placeholder="文全体を書く"></textarea>'+
      '<button class="write-btn" id="writeBtn">解答</button></div>';
    bindWrite(q);hint.textContent="";
  }else if(q.kind==="b"){
    stg.innerHTML=(it.t==="t"?'<div class="inst">'+esc(it.inst)+'</div><div class="src">'+esc(it.src)+'</div>':
      tagsHTML(it)+'<div class="prompt-ja">'+jaHTML(it.ja)+'</div>')+
      '<div class="tile-note">タップで入れる・もどす／ドラッグで並べかえ<br>'+((q.pre&&q.pre.length)||(q.suf&&q.suf.length)?'※ うすい字の語は、はじめから置いてあります。あいだに入る語だけを並べます':'※ 固有名詞のほかは、文頭の語も小文字')+'</div><div class="tray" id="tray"></div><div class="bank" id="bank"></div>'+
      '<div class="build-ctl"><button class="mini ic-only" id="undoBtn" aria-label="1つ戻す" title="1つ戻す">'+NLI.svg("undo",17)+'</button><button class="mini ic-only" id="clearBtn" aria-label="やり直す" title="やり直す">'+NLI.svg("clear",17)+'</button></div>';
    q.picked=[];drawTiles(q);
    $("undoBtn").onclick=()=>{if(locked)return;q.picked.pop();drawTiles(q);};
    $("clearBtn").onclick=()=>{if(locked)return;q.picked=[];drawTiles(q);};
    hint.textContent="";
  }
  /* 45秒（並べかえは75秒）なにも操作しなければ「時間切れ」で不正解（common.js の NLIdle）。並べかえは、25秒たつと、つぎの札が点滅する */
  if(window.NLIdle)NLIdle.start(()=>timeUp(q),()=>questions[idx]===q&&q.ok===null&&!locked&&!quizScreen.classList.contains("hidden"),
    q.kind==="b"?{limit:75000,hintAt:25000,onHint:()=>{if($("tray"))NLTiles.hint(q,{tray:$("tray"),bank:$("bank"),locked:()=>locked});}}:q.kind==="s"||q.kind==="t"?{limit:75000}:null);
}
function timeUp(q){
  if(locked||q.ok!==null||questions[idx]!==q)return;
  document.querySelectorAll("#opts .opt").forEach(x=>{x.disabled=true;x.classList.add(x.dataset.val===q.it.a[0]?"correct":"dim");});
  const inp=$("writeInput");if(inp){inp.disabled=true;inp.classList.add("no");const wb=$("writeBtn");if(wb)wb.disabled=true;}
  const tr=$("tray");if(q.kind==="b"&&tr)tr.classList.add("no");
  q.t0+=NLIdle.idleMs();   // 勉強時間は、最後に操作したときまで
  grade(0,"（時間切れ）");
}
function bindWrite(q){
  const inp=$("writeInput");
  $("writeBtn").onclick=()=>checkWrite(q);
  inp.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();e.stopPropagation();if(!locked)checkWrite(q);}});
  setTimeout(()=>inp.focus(),30);
}
function checkWrite(q){
  if(locked)return;
  const inp=$("writeInput"),val=inp.value;
  if(!val.trim()){inp.focus();return;}
  const r=judge(val,q.it.a);
  inp.disabled=true;$("writeBtn").disabled=true;inp.classList.add(r?"ok":"no");
  grade(r,val.trim());
}
/* 並べかえ：タップ・ドラッグ・意味の表示・「解答」ボタンは tiles.js（会話練習と共通）。全部ならべても自動では採点しない */
function drawTiles(q){
  NLTiles.draw(q,{tray:$("tray"),bank:$("bank"),ctl:document.querySelector(".build-ctl"),locked:()=>locked,onCheck:()=>checkBuild(q)});
}
/* 札のまとまり：問題の ch:["chez sa grand-mère", …] にある語のならびを1枚の札にする（札が多くなりすぎないように） */
function chunkTiles(words,ch){
  if(!ch||!ch.length)return words;
  let out=words.slice();
  ch.forEach(c=>{
    const cw=tiles(c).words.map(w=>w.toLowerCase());
    for(let i=0;i+cw.length<=out.length;i++){
      if(cw.every((w,j)=>out[i+j].toLowerCase()===w)){out.splice(i,cw.length,out.slice(i,i+cw.length).join(" "));break;}
    }
  });
  return out;
}
/* 並べかえの判定：正解（別解もふくむ）と、語のならびが同じなら正解。大文字・小文字とコンマは見ない */
function buildKey(ws){return ws.join(" ").toLowerCase().replace(/\s+/g," ").trim();}
function checkBuild(q){
  const all=(q.pre||[]).concat(q.picked.map(t=>t.w),q.suf||[]),got=buildKey(all);
  const ok=q.it.a.some(a=>buildKey(tiles(a).words)===got);
  $("tray").classList.add(ok?"ok":"no");
  grade(ok?2:0,joinTiles(all)+(q.end?(/[?!]/.test(q.end)?" ":"")+q.end:""));
}

/* ---------- 採点・解説 ---------- */
function grade(r,chosen){
  const q=questions[idx];if(q.ok!==null)return;
  locked=true;q.rt=performance.now()-q.t0;
  q.ok=r>0;q.accent=(r===1);q.chosen=chosen;
  const s=st(q.it);
  q.fast=false;
  if(q.ok)roundCorrect++;
  if(!retry){   // 間違えたところだけの練習では、習得・苦手を動かさない
    const td=today(),wasDue=isDue(q.it),first=!((s.c||0)+(s.w||0));
    if(s.rv==null)s.rv=first?0:s.pt>=PT_MAX?2:s.pt>=PT_CHOICE_MAX?1:0;
    s.t=Date.now();
    if(q.ok){
      s.c++;s.last=1;s.run=(s.run||0)+1;if(curMode==="write")s.wrun=(s.wrun||0)+1;
      q.ptBefore=s.pt;
      if(curMode==="write")s.pt=Math.min(PT_MAX,s.pt+2);else if(s.pt<PT_CHOICE_MAX)s.pt++;
      if(s.wk&&s.run>=2)s.wk=false;                       // 苦手は2回連続正解で解除
      if(!s.wk&&(q.kind==="w"||q.kind==="t"||q.kind==="s")&&q.rt<=FAST_MS){if(s.pt<PT_MAX)q.fast=true;s.m=true;s.pt=PT_MAX;}  // 記述で8秒以内 → 即習得
      if(first||wasDue||s.due==null){s.rv=Math.min(REV_DAYS.length,Math.max(s.rv+1,s.pt>=PT_MAX?2:1));s.due=td+REV_DAYS[s.rv-1];}   // 復習の日に正解 → 次はもっと先
    }else{s.w++;s.last=0;s.run=0;s.wrun=0;s.wk=true;s.m=false;s.pt=Math.max(0,s.pt-1);s.rv=0;s.due=td+1;}
    if(wasDue)Quiz.revDone(1);
    store.it[q.it.id]=s;save();
  }
  const fb=$("fb");
  if(q.ok){fb.className="fb show ok";fb.textContent=pick(["Bien !","Très bien !","Parfait !","Exact !","Bravo !"]);if(typeof playCorrect==="function")playCorrect();}
  else{fb.className="fb show no";fb.textContent=pick(["Pas tout à fait…","Presque !","Attention…"]);if(typeof playWrong==="function")playWrong();}
  q.voice=voiceAuto()?voice(q.it,q.ok?520:420):null;   // 効果音のあとに、正しい文を読み上げる
  showAfter(q);
}
function resultMsg(p){return p===100?"全問正解！":p>=80?"クリア！":p>=50?"あと少し！":"もう一回やってみよう";}
function answerLine(q){
  const it=q.it;
  if(it.t==="c"||it.t==="w")return promptHTML(q,it.a[0]);
  return esc(it.a[0]);
}
function showAfter(q){
  const it=q.it,a=$("after");a.classList.remove("hidden");
  let extra="";
  /* 達成ポイントは点（●●○○）で見せる。8秒以内の即習得は稲妻、選択式の上限は鉛筆（記述式へ） */
  if(q.ok&&!retry&&q.ptBefore!=null){const pt=st(it).pt,d=Math.max(0,pt-q.ptBefore);
    extra+='<div class="heard pt nl-badge">'+(q.fast?'<span class="fx-bolt">'+NLI.svg("bolt",18)+'</span>':'')+NLI.dots(pt,4,d)+
      (!d&&pt>=PT_CHOICE_MAX&&curMode==="choice"&&pt<4?'<span class="fx-pencil" title="記述式で答えると、さらに点が入ります">'+NLI.svg("pencil",17)+'</span>':'')+'</div>';}
  if(q.accent)extra+='<div class="heard nl-badge"><b>'+esc(it.a[0])+'</b></div>';
  if(!q.ok&&q.chosen!=null)extra+='<div class="heard nl-badge"><span style="color:var(--bad-ink)">'+NLI.svg("x",15)+'</span>'+NLIdle.miss(q.chosen)+'</div>';
  const alts=it.a.slice(1);
  if(alts.length&&(it.t==="t"||it.t==="w"))extra+='<div class="ans-alt">＝ '+alts.map(esc).join(" ／ ")+'</div>';
  a.innerHTML='<div class="ans-fr">'+answerLine(q)+'<button class="g-spk" id="spkBtn" type="button" aria-label="音声" title="音声をもう一度">'+NLI.svg("speaker",18)+'</button></div>'+(it.ja&&it.t!=="b"?'<div class="ans-ja">'+jaHTML(it.ja)+'</div>':'')+extra+
    (it.ex?'<div class="ex"><span class="ex-h">ポイント</span>'+esc(it.ex)+'</div>':'')+
    /* 書いて答えてまちがえたときは、正しい形を一度自分で書いてみる（写して覚える）。書かずに進むこともできる */
    (!q.ok&&q.kind==="w"?'<div class="retype"><span class="rt-l">'+NLI.svg("pencil",15)+'正しい形を書いて覚えよう</span><input type="text" id="rtIn" class="write-input rt-in" autocomplete="off" autocapitalize="off" spellcheck="false"><span class="rt-ok" id="rtOk"></span></div>':'')+
    '<div class="btns nx"><button class="next-btn" id="nextBtn" aria-label="'+(idx+1<questions.length?"次へ":"結果を見る")+'">'+NLI.svg(idx+1<questions.length?"next":"flag",28)+'</button></div>';
  $("nextBtn").onclick=next;
  const sb=$("spkBtn");
  sb.onclick=()=>{clearTimeout(autoNext);sb.classList.remove("ring");void sb.offsetWidth;sb.classList.add("ring");
    voice(it,0).then(d=>{if(d<0)sb.remove();});};
  if(q.voice)q.voice.then(d=>{if(d<0&&sb.isConnected)sb.remove();});
  else if(typeof actx!=="undefined"&&actx&&window.fetch)vLoad(vFile(it)).catch(()=>{if(sb.isConnected)sb.remove();});
  $("hintLine").textContent="";
  const rt=$("rtIn");
  if(rt){
    setTimeout(()=>{try{rt.focus({preventScroll:true});}catch(e){}},80);
    rt.addEventListener("keydown",e=>{
      if(e.key!=="Enter")return;
      e.preventDefault();e.stopPropagation();
      if(judge(rt.value,it.a)>0){rt.classList.add("ok");rt.disabled=true;$("rtOk").innerHTML=NLI.svg("star",18);$("rtOk").classList.add("on");
        if(typeof playCorrect==="function")try{playCorrect();}catch(er){}
        setTimeout(()=>{const b=$("nextBtn");if(b)b.focus();},250);}
      else{rt.classList.remove("shake");void rt.offsetWidth;rt.classList.add("shake");}
    });
  }
  if(q.ok&&!q.accent&&(!window.Quiz||!Quiz.autoNext||Quiz.autoNext())){   // 間違えたときは自動では進まない
    const wait=Quiz.nextDelay?Quiz.nextDelay(1000):1000,t0=Date.now();
    if(!q.voice)autoNext=setTimeout(next,wait);
    else q.voice.then(d=>{if(questions[idx]!==q)return;clearTimeout(autoNext);   // 読み上げが終わってから次へ
      autoNext=setTimeout(next,Math.max(0,Math.max(wait,d>0?520+d*1000+350:0)-(Date.now()-t0)));});
  }
}
function next(){
  clearTimeout(autoNext);vStop();
  const q=questions[idx];if(!q||q.ok===null)return;
  idx++;if(idx<questions.length)render();else finishRound();
}
function finishRound(){
  clearInterval(timerHandle);
  /* 勉強時間：ページで操作していた時間（解説・結果・メニューもふくむ）。60秒以上なにもしなかったあいだは数えない（common.js の NLStudy） */
  const N=questions.length,time=retry?NLStudy.peek():NLStudy.take();   // まちがえたところだけの練習は記録に入れないので、時間は次の回にまとめて数える
  const wasClear=store.answered>=CLEAR_ANS,wasAll=ITEMS.every(mastered)&&false;
  if(!retry){
    store.tries++;store.answered+=N;store.correct+=roundCorrect;
    store.timeMs=(store.timeMs||0)+Math.max(60000,time);   // 1回は最低1分
    if(store.best===null||roundCorrect>store.best)store.best=roundCorrect;
    saveSum();if(window.Quiz)Quiz.markToday();
  }
  const pct=Math.round(roundCorrect/N*100);
  $("rScore").innerHTML=roundCorrect+'<small> / '+N+'</small>';
  $("rPct").textContent=pct+"%";
  $("rFace").textContent=pct>=80?"◎":pct>=50?"△":"✕";NLI.slide&&$("rFace").classList.remove("nl-pop");void $("rFace").offsetWidth;$("rFace").classList.add("nl-pop");
  $("rMsg").textContent=resultMsg(pct);
  $("rTime").innerHTML='<span class="nl-badge">'+NLI.svg("clock",15)+fmtTime(time)+'</span>';
  const list=itemsOf(curSec==="weak"?"mix":curSec);
  const newB=retry?[]:awardBadges();
  $("rMastery").innerHTML=retry?"":'<span class="gm r-gm">'+meterHTML(list)+'</span>';   // この項目の達成メーター
  /* 選択式でよくできたら、記述式へさそう */
  const nd=$("nudge");nd.innerHTML="";
  if(!retry&&curMode==="choice"&&pct>=80&&curSec!=="back"){   // 選択式でよくできたら、記述式へ（鉛筆のボタンだけ）
    nd.innerHTML='<button class="play nd-go" id="ndGo" aria-label="記述式で挑戦" title="記述式で挑戦"><span class="nl-badge">'+NLI.svg("pencil",22)+'<span class="btn-t">記述式で挑戦</span>'+NLI.svg("next",20)+'</span></button>';
    $("ndGo").onclick=()=>{curMode="write";store.mode="write";save();startRound(curSec);};
  }
  const miss=questions.filter(q=>!q.ok);
  /* 今回の問題をすべて並べる（間違えた問題を先に）。解説もここでゆっくり読める */
  let h='<div class="ttl">今回の問題</div>';
  questions.filter(q=>!q.ok).concat(questions.filter(q=>q.ok)).forEach(q=>{
    h+='<div class="rrow'+(q.ok?' okrow':'')+'"><span class="mk '+(q.ok?'ok':'no')+'">'+(q.ok?'○':'✕')+'</span><span class="rtx">'+
      (q.it.t==="t"?'<span class="rja">'+esc(q.it.inst)+'：'+esc(q.it.src)+'</span>':q.it.t==="b"?'<span class="rja">'+jaHTML(q.it.ja)+'</span>':'')+
      '<span class="rfr">'+answerLine(q)+'</span>'+
      (q.it.ja&&q.it.t!=="b"?'<span class="rja">'+jaHTML(q.it.ja)+'</span>':'')+
      (!q.ok&&q.chosen!=null&&q.chosen!==""?'<span class="rja rmy">'+NLIdle.miss(q.chosen)+'</span>':'')+
      (q.it.ex?'<span class="rex">'+esc(q.it.ex)+'</span>':'')+'</span></div>';
  });
  $("review").innerHTML=h;
  $("retryBtn").classList.toggle("hidden",!miss.length);
  $("retryBtn").innerHTML='<span class="nl-badge">'+NLI.svg("again",20)+'<span class="btn-t">間違えた <b>'+miss.length+'</b> 問だけ練習</span></span>';$("retryBtn").setAttribute("aria-label","間違えたところだけ練習");$("retryBtn").title="間違えたところだけ練習";
  show(resultScreen);
  if(pct>=80&&typeof playFanfare==="function")setTimeout(playFanfare,280);   // 8割以上でクリア
  if(newB.length&&window.Badge)setTimeout(()=>Badge.celebrate(newB),pct>=80?1900:500);
  if(retry)return;
  if(window.Quiz)Quiz.submit("grammar",{section:(L.secPrefix||"L"+L.no+"-")+curSec,mode:curMode,durMs:Math.round(time),score:roundCorrect,total:N,timeAttack:false,timeMs:null,
    misses:miss.map(q=>({full:q.it.t==="b"?plain(q.it.ja):(q.it.q||q.it.src||""),verb:L.secPrefix?L.secPrefix.replace(/-$/,""):"L"+L.no,chosen:q.chosen||"",answer:q.it.a[0]}))});
}
/* 問題の報告用：このラウンドで出た問題（新しい順）。feedback.js が使う */
window.FB_QUESTIONS=function(){
  if(!L||!questions.length)return [];
  const out=[],n=Math.min(questions.length,idx+1);
  for(let i=n-1;i>=0;i--){
    const q=questions[i],it=q.it,body=it.t==="t"?it.inst+"："+it.src:it.t==="b"?it.ja:(it.q||"");
    out.push({label:(i+1)+". "+body,
      detail:(L.fbName||"文法練習 Leçon "+L.no)+"／"+secInfo(it.sec).t+"／ラウンドの第"+(i+1)+"問（問題ID "+it.id+"）\n問題："+plain(body)+(it.ja&&it.t!=="b"?"（"+plain(it.ja)+"）":"")+
        "\n正解："+it.a.join(" / ")+"\n自分の答え："+(q.ok==null?"（まだ答えていない）":(q.chosen||"")+(q.ok?"　○":"　✕"))});
  }
  return out;
};
function goHome(){clearInterval(timerHandle);clearTimeout(autoNext);vStop();
  if(fromTop){location.href="index.html";return;}   // トップの「今日の1回」から来たときは、トップへ戻る
  if(L.home){location.href=L.home;return;}   // 動詞活用ページから開いたときは、そこへ戻る
  setAccent(null);renderHome();show(homeScreen);}

/* ---------- 起動 ---------- */
function init(){
  if(window.Quiz){if(!Quiz.requireLogin())return;Quiz.refresh();}
  L=window.LESSON;
  WHO=(window.Quiz&&Quiz.user())?Quiz.user().id:"guest";
  KEY=(L.store||"gramQuiz_L"+L.no+"_v1")+"_"+WHO;
  store=load();curMode=store.mode||"choice";
  if(!store.badges){store.badges={};awardBadges();fresh={};}   // この版より前に達成していた分は、お祝いなしで付ける
  const app=document.getElementById("app");app.innerHTML=shell();
  homeScreen=$("homeScreen");quizScreen=$("quizScreen");resultScreen=$("resultScreen");
  document.querySelectorAll(".sections .start-btn").forEach(b=>b.onclick=()=>startRound(b.dataset.sec));
  $("mixBtn").onclick=()=>startRound("mix");
  $("weakBtn").onclick=()=>startRound("weak");
  $("revBtn").onclick=()=>startRound("rev");
  document.querySelectorAll(".mode-btn[data-mode]").forEach(b=>b.onclick=()=>{curMode=b.dataset.mode;store.mode=curMode;save();renderHome();});
  $("retryBtn").onclick=startRetry;
  $("againBtn").onclick=()=>{
    if(curSec==="weak"&&!itemsOf("weak").length){goHome();return;}
    if(curSec==="rev"&&!dueList(ITEMS).length){goHome();return;}
    startRound(curSec==="back"?"today":curSec);};
  $("backBtn").onclick=goHome;$("toHomeBtn").onclick=goHome;
  document.addEventListener("keydown",e=>{
    if(quizScreen.classList.contains("hidden"))return;
    const q=questions[idx];if(!q)return;
    if(q.ok!==null){if(e.key==="Enter"){e.preventDefault();next();}return;}
    if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))return;
    if(q.kind==="c"&&/^[1-9]$/.test(e.key)){const b=document.querySelectorAll("#opts .opt")[+e.key-1];if(b&&!b.disabled)b.click();}
  });
  /* #項目:答え方（例 #er:write）つきで開いたら、すぐにその項目の問題を始める */
  const hm=/^#([a-z0-9]+)(?::(choice|write))?$/.exec(location.hash||"");
  if(hm&&(Object.prototype.hasOwnProperty.call(XSEC,hm[1])||L.sections.some(x=>x.k===hm[1]))){
    fromTop=hm[1]==="today"||hm[1]==="rev"||hm[1]==="back";
    if(hm[2]){curMode=hm[2];store.mode=curMode;save();}
    try{history.replaceState(null,"",location.pathname+location.search);}catch(e){}   // 読み込み直しで、また始まらないように
    renderHome();
    if(hm[1]==="weak"&&!itemsOf("weak").length){goHome();return;}
    if(hm[1]==="rev"&&!dueList(ITEMS).length){goHome();return;}
    startRound(hm[1]);return;
  }
  if(L.home){location.replace(L.home);return;}
  renderHome();show(homeScreen);
}
window.GRAMMAR={ITEMS,judge,nz,tiles,init,chunkTiles,buildKey,lowTile,get questions(){return questions;},get idx(){return idx;}};
document.addEventListener("DOMContentLoaded",init);
})();
