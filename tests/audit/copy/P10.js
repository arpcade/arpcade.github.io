(()=>{const n=ARP.theory.FAMILIES.map(f=>f.name),bad=[];
if(n.includes('SIXTH · ADD'))bad.push('the family still reads SIXTH · ADD');if(!n.includes('SIXTHS · ADD'))bad.push('no SIXTHS · ADD family ('+n.join(', ')+')');
for(const s of n)if(s.length*6-1>82)bad.push('too wide for the FAMILY column: '+s);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' chord library: the families are all plurals (TRIADS … SIXTHS · ADD … THIRTEENTHS)'})()
