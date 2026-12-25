(async()=>{try{const G=ARP.game,S=G.S,T=ARP.theory,bad=[],J=JSON.stringify,keep=G.capture(),kx=S.exportBars,kn=S.presetName;if(S.screen==='boot')G.enterPlay();
const safe=x=>x.replace(/×/g,'x').replace(/♯/g,'#').replace(/♭/g,'b').replace(/[^A-Za-z0-9#]+/g,'-').replace(/^-|-$/g,''),tonal=()=>G.exportName().split('_')[2],bars=()=>+(/_(\d+)bars?$/.exec(G.exportName())||[])[1],ctx=()=>({key:S.key,mode:S.mode}),nm=i=>safe(T.nameChord(S.slots[i],ctx()).name),key=()=>safe(T.keyName(S.key,S.mode).split(' ')[0]+(S.mode?'m':''));
const set=(cb,slot)=>{S.presetName='';S.key=9;S.mode=1;S.progIdx=-1;S.progSig='';S.src=0;S.notes=[];S.line='';S.plen=1;S.slots=[[57,60,64],[53,57,60,64],[48,52,55,59],[55,59,62]];S.orders=[[],[],[],[]];S.cbars=cb;S.auto=true;S.slot=slot;G.loadPatch(G.capture())};
/* AUTO on, four one-bar chords: BARS 1 holds the chord that sounds and is named by it; BARS 2 and more hold several and are named by the key, as before */
set([1,1,1,1],0);for(const [i,want] of [[0,()=>nm(0)],[1,key],[2,key]]){S.exportBars=i;const b=bars(),t=tonal();if(t!==want())bad.push('four one-bar chords, BARS '+b+': named '+t+' (want '+want()+')')}
/* from the third chord: BARS 1 is that chord */
set([1,1,1,1],2);S.exportBars=0;if(tonal()!==nm(2))bad.push('on the third chord, BARS 1: named '+tonal()+' (want '+nm(2)+')');
/* two bars a chord: BARS 1 and 2 hold one chord, BARS 4 two */
set([2,2,2,2],1);for(const [i,one] of [[0,true],[1,true],[2,false]]){S.exportBars=i;const want=one?nm(1):key();if(tonal()!==want)bad.push('two bars a chord, BARS '+bars()+': named '+tonal()+' (want '+want+')')}
/* AUTO off: the chord, as before */
set([1,1,1,1],3);S.auto=false;S.exportBars=2;if(tonal()!==nm(3))bad.push('AUTO off: named '+tonal()+' (want '+nm(3)+')');
G.loadPatch(keep);S.exportBars=kx;S.presetName=kn;
return (bad.length?'FAIL '+bad.join('; '):'ok')+' EXPORT with AUTO on (Build 78): a file that holds only the chord sounding (BARS no longer than its BARS PER CHORD) is named by that chord, a file of several chords by the key; BARS stay as you set them'}catch(e){return 'FAIL B78-EXPORTONECHORD the check itself broke: '+(e&&e.stack||e)}})()
