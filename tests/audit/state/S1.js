(()=>{const G=ARP.game,F=G.factory,bad=[],i=F.findIndex((f,q)=>q!==G.lastPreset()&&f.eng===0&&typeof ARP.slots.list[0][f.snd]==='number'),f=F[i],k0=ARP.factoryEdits()[f.name];
const own=ARP.slots.list[0][f.snd],other=ARP.slots.list[0].filter(r=>typeof r==='number'&&r!==own)[3],nameOf=b=>ARP.audio.ENGINES[0].sounds[b].name,was=ARP.slots.name(0,f.snd);
ARP.factoryEditsMerge({[f.name]:{at:'9999-a',eng:0,snd:other}});const got=ARP.slots.name(0,F[i].snd);if(got!==nameOf(other))bad.push('an edit kept before the 33 asked for '+nameOf(other)+' and got '+got);
ARP.factoryEditsMerge({[f.name]:{at:'9999-b',eng:0,snd:20}});if(ARP.slots.name(0,F[i].snd)!==was)bad.push('an old edit naming a sound the engine never had was let in');
const slot=ARP.slots.list[0].findIndex(r=>typeof r==='string');ARP.factoryEditsMerge({[f.name]:{at:'9999-c',sv:2,st:G.capture().st,eng:0,snd:slot}});if(F[i].snd!==slot)bad.push('an edit of today (a place among the 33) was not taken as it is');
ARP.factoryRevert(f.name);if(k0)ARP.factoryEditsMerge({[f.name]:k0});
return (bad.length?'FAIL '+bad.join('; '):'ok')+' S1 a FACTORY edit kept before the ENGINE\'s 33 names its sound by the engine\'s own number and lands on that sound ('+f.name+': '+nameOf(other)+')'})()
