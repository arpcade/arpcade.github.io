(async()=>{const P=ARP.gfx.Hi.prototype,ot=P.text;try{const G=ARP.game,S=G.S,T=ARP.theory,bad=[],J=JSON.stringify,tap=k=>{G.press(k);G.release(k)},keep=G.capture(),ks={screen:S.screen,slot:S.slot,libRoot:S.libRoot,libQ:S.libQ,libCol:S.libCol,libBackup:S.libBackup,key:S.key,mode:S.mode},fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)});if(S.screen==='boot')G.enterPlay();if(S.playing)tap('select');
const words=async()=>{const s=[];P.text=function(t,x,y,o){s.push({t:String(t),x,y,w:this.textW(String(t),o&&o.sc),al:o&&o.align});return ot.apply(this,arguments)};try{await fr(3)}finally{P.text=ot}return s};
const Q=T.QUALITIES,F=T.FAMILIES,built=(r,qi)=>T.buildChord(r,qi,r>6?36:48);
/* E♭ minor, A maj9 (the case found), and a few keys and chords more: the library writes the chord the way the editor does */
for(const [key,mode,r,sym] of [[3,1,9,'maj9'],[1,0,4,'m7'],[6,0,5,'7'],[8,1,11,''],[10,1,6,'dim7'],[0,0,8,'aug']]){const qi=Q.findIndex(q=>q.sym===sym);if(qi<0){bad.push('no quality '+sym);continue}
 S.key=key;S.mode=mode;S.progIdx=-1;S.progSig='';S.slots=[[48,52,55],[53,57,60]];S.orders=[[],[]];S.slot=0;S.screen='chords';tap('x');S.libRoot=r;S.libQ=qi;S.libCol=2;tap('down');tap('up');
 const ctx={key,mode},nm=T.nameChord(built(r,qi),ctx).name,sp=T.spellNotes(built(r,qi),ctx),ws=await words(),txt=ws.map(o=>o.t),id=T.keyName(key,mode)+', '+nm;
 if(!txt.includes(nm))bad.push(id+': the title or the CHORD column does not read '+nm+' ('+txt.filter(t=>/maj|m7|dim|aug|[A-G]/.test(t)).slice(0,30).join(' | ')+')');
 if(!txt.some(t=>t.replace(/\s+/g,' ')===sp.join(' ')))bad.push(id+': the notes line is not '+sp.join(' '));
 const fam=F.find(f=>f.q.includes(qi));for(const q2 of fam.q){const n2=T.nameChord(built(r,q2),ctx).name;if(!txt.includes(n2))bad.push(id+': the CHORD column lacks '+n2)}
 for(let k=0;k<12;k++)if(!txt.includes(T.BOTH[k]))bad.push(id+': the ROOT column lost '+T.BOTH[k]);
 for(const o of ws){const e=o.al==='r'?o.x:o.al==='c'?o.x+o.w/2:o.x+o.w;if(e>318.5)bad.push(id+': "'+o.t+'" runs off the page ('+e.toFixed(1)+')')}
 tap('a');if(S.screen!=='chords')bad.push(id+': A USE did not go back to the editor');const en=T.nameChord(S.slots[S.slot],ctx).name;if(en!==nm)bad.push(id+': after A USE the editor reads '+en+', the library read '+nm)}
G.loadPatch(keep);Object.assign(S,ks);S.screen=ks.screen==='boot'||ks.screen==='lib'?'play':ks.screen;
return (bad.length?'FAIL '+bad.slice(0,8).join('; '):'ok')+' CHORD LIBRARY (Build 78): its title, CHORD column and notes are spelled by the key, as the editor spells them (B♭♭maj9 in E♭ minor), so the name stays the same after A USE; ROOT keeps both names'}catch(e){P.text=ot;return 'FAIL B78-LIBSPELL the check itself broke: '+(e&&e.stack||e)}})()
