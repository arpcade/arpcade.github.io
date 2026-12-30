(async()=>{try{const G=ARP.game,S=G.S,au=G.au,bad=[],wait=ms=>new Promise(r=>setTimeout(r,ms)),K=['mdr','mdi','drums','drumLv','drumMute','bpm','swing','pattern','rate','screen'],keep={};if(S.screen==='boot')G.enterPlay();for(const k of K)keep[k]=S[k];
const C=G.ctls('DRUMS'),man=C.find(c=>c.n==='MANUAL'),iv=C.find(c=>c.n==='INTERVAL');if(!man||!iv)return 'FAIL MANUAL DRUMS: DRUMS has no MANUAL and INTERVAL';
if(!S.playing){S.screen='play';G.press('select');G.release('select')}for(let i=0;i<80&&!au.ready();i++)await wait(50);await wait(500);
S.drums=0;S.swing=0;S.bpm=120;au.setTempo(120);S.screen='play';const hits=[],punches=[],un=[],d0=au.drum,p0=au.punchOn,u0=au.drumUn;au.drum=function(t,k){hits.push({t:t,k,at:au.now(),hand:!!this.dTap});return d0.apply(this,arguments)};au.punchOn=function(f){punches.push(f);return p0.apply(this,arguments)};au.drumUn=function(L){un.push(L);return u0.apply(this,arguments)};
try{
 /* off: the eight buttons are the punch-ins, as ever */
 man.put(0);G.press('b');G.release('b');if(hits.length||!punches.length)bad.push('MANUAL OFF: B is no longer its punch-in');punches.length=0;await wait(300);
 man.put(1);
 /* each button its own sound, struck in the block it was pressed, and no punch-in */
 for(const [k,kind] of [['b',0],['a',1],['x',12],['y',4],['down',2],['up',3],['left',8],['right',10]]){hits.length=0;G.press(k);const h=hits[0];if(!h||h.k!==kind)bad.push(k+' struck '+(h&&h.k)+', not '+kind);else if(h.t-au.handLag()-h.at>.0005)bad.push(k+' waits '+((h.t-au.handLag()-h.at)*1000).toFixed(1)+' ms');G.release(k)}
 if(punches.length)bad.push('MANUAL ON: a punch-in played too ('+punches+')');
 /* a tap is one hit: what was planned after it is taken back */
 await wait(300);hits.length=0;un.length=0;G.press('b');await wait(60);G.release('b');const planned=hits.length;await wait(500);if(hits.length!==planned)bad.push('a tap went on playing');if(planned>1&&un.length<planned-1)bad.push('a tap left '+(planned-1-un.length)+' planned hits sounding');
 /* held: every INTERVAL lands on the grid of the bar the arp is in */
 for(const [i,beats] of [[0,1],[1,.5],[2,1/3],[3,.25],[4,1/6],[5,.125]]){iv.put(i);hits.length=0;G.press('down');await wait(beats>=.5?1700:900);G.release('down');const g=G.gridNow(),sec=beats*60/120/au.tapeSpeed(),t=hits.slice(1).map(h=>h.t);
  if(t.length<3){bad.push('INTERVAL '+i+': '+t.length+' repeats');continue}let off=0;for(const x of t){const q=(x-g.bar)/sec;off=Math.max(off,Math.abs(q-Math.round(q))*sec)}if(off>.0006)bad.push('INTERVAL '+i+' lands '+(off*1000).toFixed(2)+' ms off the clock');
  for(let j=1;j<t.length;j++)if(Math.abs(t[j]-t[j-1]-sec)>.0006){bad.push('INTERVAL '+i+' skips or doubles ('+((t[j]-t[j-1])*1000).toFixed(1)+' ms, not '+(sec*1000).toFixed(1)+')');break}
  if(t[0]-hits[0].t<sec*.49)bad.push('INTERVAL '+i+': a double hit '+((t[0]-hits[0].t)*1000).toFixed(0)+' ms after the press');await wait(60)}
 /* two at once, over a beat; a new tempo under a held button moves the repeats with it */
 S.drums=1;iv.put(1);hits.length=0;G.press('b');G.press('down');await wait(700);const both=new Set(hits.filter(h=>h.hand).map(h=>h.k));if(!both.has(0)||!both.has(2))bad.push('two held buttons did not both go on');if(!hits.some(h=>!h.hand))bad.push('the BEAT stopped under MANUAL');G.release('b');S.drums=0;
 S.bpm=90;au.setTempo(90);await wait(700);hits.length=0;await wait(1500);{const g=G.gridNow(),sec=.5*60/90/au.tapeSpeed();let off=0;for(const h of hits){const q=(h.t-g.bar)/sec;off=Math.max(off,Math.abs(q-Math.round(q))*sec)}if(hits.length<3||off>.0006)bad.push('a new tempo under a held button: '+hits.length+' repeats, '+(off*1000).toFixed(2)+' ms off the clock')}G.release('down');
 /* leaving the play screen lets go; stopped, a held button still goes on */
 G.press('b');G.press('start');G.release('start');await wait(80);hits.length=0;await wait(700);if(hits.length)bad.push('the menu left a drum playing');G.release('b');S.screen='play';
 G.press('select');G.release('select');await wait(200);hits.length=0;G.press('a');await wait(1200);G.release('a');if(hits.length<3)bad.push('stopped: a held button did not go on ('+hits.length+')');G.press('select');G.release('select');
 /* the way you play, not the song: no save carries it */
 if('mdr' in G.capture())bad.push('a song save carries MANUAL')
}finally{au.drum=d0;au.punchOn=p0;au.drumUn=u0;for(const k of ['down','b','a'])G.release(k);man.put(0);for(const k of K)S[k]=keep[k];au.setTempo(S.bpm);if(S.screen==='boot')S.screen='play'}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' MANUAL DRUMS (Build 83): eight sounds on the eight buttons, struck in the block they are pressed; held, they go on exactly on the clock at every INTERVAL, with no double hit; a tap is one hit; OFF gives the punch-ins back'}catch(e){return 'FAIL B83-manual-drums the check itself broke: '+(e&&e.stack||e)}})()
