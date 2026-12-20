(()=>{const F=ARP.game.factory,bad=[],f=F.find(x=>x.name==='STREET CANON');
if(!f)bad.push('STREET CANON is gone');else if(f.tech!=='AUGMENTATION CANON')bad.push('STREET CANON is tagged "'+f.tech+'"');
for(const x of F)if(/AUGMENTED CANON/.test(x.tech||''))bad.push(x.name+' says AUGMENTED CANON');
for(const row of ARP.testsApi.tests())for(const x of row)if(/AUGMENTED CANON/.test(x.tech||''))bad.push(x.name+' says AUGMENTED CANON');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' the canon whose answer is slower is a canon by augmentation: AUGMENTATION CANON, never AUGMENTED CANON'})()
