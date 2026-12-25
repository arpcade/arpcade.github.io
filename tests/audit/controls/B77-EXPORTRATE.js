(async()=>{try{const G=ARP.game,S=G.S,R=ARP.arp,bad=[],J=JSON.stringify,keep=G.capture(),kx=S.exportBars,ks=S.screen;if(S.screen==='boot')G.enterPlay();
const line='0.1.4 4.3.4 8.5.4 12.3.4|0.5.8 8.3.8|0.8.4 4.5.4 8.3.4 12.1.4|0.1.16',seed=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return 1000+h%1000000000};
const ex=G.ctls('EXPORT').find(c=>c.n==='BARS'),f=G.factory.find(x=>x.name==='MIDNIGHT SEQUENCE')||G.factory.find(x=>x.dir==='tune');G.applyFactory(f);const base=G.capture();
/* a four-bar line of your own at every RATE: how often the notes really come round, and what EXPORT offers */
for(const [rate,want] of [[1,[4,8,16]],[0,[8,16]],[2,[2,4,8,16]]]){const p=Object.assign({},base,{line,machSeed:seed(line),rate,plen:1,life:0,drift:0,evo:0,was:0,chance:0,ghost:0,swing:0,poly:0,auto:false});delete p.mach;G.loadPatch(p);const nm=R.RATES[rate].name;
 if(!S.line||G.ctls('DIRECTION').length<1){bad.push(nm+': the line did not load');continue}
 const sim=G.simNotes(32),pb=sim.perBar,sig=b=>J(sim.notes.filter(q=>q.k>=b*pb&&q.k<(b+1)*pb).map(q=>[q.k%pb,q.m]));let per=0;for(let P=1;P<=16&&!per;P++){let ok=true;for(let b=0;b+P<32;b++)if(sig(b)!==sig(b+P))ok=false;if(ok)per=P}
 if(per!==want[0])bad.push(nm+': the check expected the line to come round every '+want[0]+' bars, it does every '+per);
 const off=[0,1,2,3,4].filter(i=>!ex.skip(i)).map(i=>[1,2,4,8,16][i]);if(J(off)!==J(want))bad.push(nm+': the line comes round every '+per+' bars, EXPORT offers '+off.join(', ')+' (want '+want.join(', ')+')');
 S.exportBars=0;const b=+(/_(\d+)bars?$/.exec(G.exportName())||[])[1];if(b!==per)bad.push(nm+': the shortest file is '+b+' bars, the line is '+per);if(ex.skipWhy()!=='ONE WHOLE PHRASE IS '+per+' BARS')bad.push(nm+': the reason says "'+ex.skipWhy()+'"')}
/* no line: LENGTH alone decides, at every RATE, as before */
for(const rate of [0,1,2]){const p=Object.assign({},base,{line:'',rate,plen:2});G.loadPatch(p);const off=[0,1,2,3,4].filter(i=>!ex.skip(i)).map(i=>[1,2,4,8,16][i]);if(J(off)!=='[2,4,8,16]')bad.push('LENGTH 2, no line, RATE '+R.RATES[rate].name+': EXPORT offers '+off.join(', '))}
G.loadPatch(keep);S.exportBars=kx;S.screen=ks==='boot'?'play':ks;
return (bad.length?'FAIL '+bad.join('; '):'ok')+' EXPORT with a line of your own (Build 77): one whole phrase is the bars the line takes at the RATE: four written bars are 4 at NORMAL, 8 at HALF, 2 at DOUBLE, and every length offered holds whole lines'}catch(e){return 'FAIL B77-EXPORTRATE the check itself broke: '+(e&&e.stack||e)}})()
