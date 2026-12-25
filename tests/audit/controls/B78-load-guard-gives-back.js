(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),keep=G.capture(),tap=k=>{G.press(k);G.release(k)},snd=()=>S.engine+':'+S.sound[S.engine],soft=()=>au.voiceSoft();
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;if(S.playing){tap('select');await w(300)}
const ix=n=>G.factory.findIndex(f=>f.name===n),iA=ix('SKY CHAPEL'),iB=ix('SUN ON WATER');if(iA<0||iB<0)return 'FAIL set-up: no SKY CHAPEL or SUN ON WATER';G.loadFactory(iB);const kB=snd();G.loadFactory(iA);if(snd()===kB)return 'FAIL set-up: the two presets share a sound';
const by={};G.factory.forEach((f,i)=>{if(f.eng>0)(by[f.eng+':'+f.snd]=by[f.eng+':'+f.snd]||[]).push(i)});const pair=Object.values(by).find(a=>a.length>1);
au.onLoad(.2);tap('select');await w(2700);if(!S.playing)return 'FAIL set-up: not playing';
const orig=au.onLoad;au.onLoad=()=>{};const feed=(v,n)=>{for(let k=0;k<n;k++)orig(v)};   /* the Mac's own readings are kept out: only the fed ones count (four readings are a second on the handheld) */
/* (Build 78) a busy moment, then a BEDS preset as it plays on the Mangmi (0.66, between LOAD_OK and LOAD_HI): the notes come back two at a time, all of them */
const nv=Math.min(24,(au.synthNodes&&au.synthNodes[S.engine]||{}).nv||24);orig(.8);const s1=soft();if(!(s1<24)){au.onLoad=orig;return 'FAIL set-up: a reading of .80 shed nothing'}
feed(.66,12);if(!(soft()>s1))bad.push('twelve readings of .66 after one busy moment gave no notes back ('+s1+', then '+soft()+')');
feed(.66,150);if(soft()!==24)bad.push('at .66 the count never came back to 24: '+soft());
/* the thinning never stays for good: two busy spells with a little calm between, then calm (the reviewer's run that Build 77's held fix left at 4) */
feed(.5,4);feed(.8,6);feed(.5,13);feed(.8,6);feed(.5,170);if(soft()!==24)bad.push('after two busy spells and 42 calm seconds the count is '+soft()+' (24 is right)');
/* six minutes of a heavy pad with one busy reading every 16 s: each time the notes it rings are all back before the next (nv: the most it rang in the last second) */
for(const v of [.61,.66]){let low=24;for(let c=0;c<22;c++){orig(.8);feed(v,63);low=Math.min(low,soft())}if(low<nv)bad.push('a pad at '+v+' with one busy reading every 16 s for six minutes: before the next busy reading the count was down to '+low+', under the '+nv+' notes it rings')}
/* another sound starts with every note */
orig(.8);G.loadFactory(iB);orig(.5);if(soft()!==24)bad.push('SUN ON WATER loaded after SKY CHAPEL thinned started with '+soft()+' of 24 notes');
/* and so does another preset on the same sound */
if(pair){G.loadFactory(pair[0]);orig(.5);orig(.8);orig(.8);const s3=soft();G.loadFactory(pair[1]);orig(.5);if(s3<24&&soft()!==24)bad.push(G.factory[pair[1]].name+' (the same sound as '+G.factory[pair[0]].name+', thinned to '+s3+') started with '+soft()+' of 24 notes')}
au.onLoad=orig;tap('select');await w(300);au.onLoad(.2);if(soft()!==24)bad.push('a stop did not give every note back');G.loadPatch(keep);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE LOAD GUARD GIVES THE NOTES BACK (Build 78): after a busy moment a pad that plays at 0.66 of the audio thread gets its notes back two at a time, up to all 24, and the thinning never stays for good; the next preset starts with every note, on another sound or the same one'})()
