(()=>{const t=[...document.querySelectorAll('.help .row > span:last-child')].map(e=>e.dataset.text!=null?e.dataset.text:e.textContent),bad=[];
if(!t.includes('Direction or machine'))bad.push('the ◀▶ row does not say "Direction or machine"');
if(t.some(s=>/\brolls?\b/i.test(s)))bad.push('a row still says "rolls" for the randomizer');
if(!t.some(s=>/a stick click randomizes too/.test(s)))bad.push('the stick-click row is missing');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' CONTROLS sheet: ◀▶ is "Direction or machine", and the randomizer is one word throughout'})()
