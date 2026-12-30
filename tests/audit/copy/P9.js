(()=>{const t=[...document.querySelectorAll('.help .row > span:last-child')].map(e=>e.dataset.text!=null?e.dataset.text:e.textContent),bad=[];
/* (Build 84, Zac 12-29: "super concise, tight, and clear") one short line a control, and none that says the d-pad steers the arp: it punches (Build 70) */
const long=[...document.querySelectorAll('#help .row > span:last-child')].map(e=>e.textContent).find(s=>s.length>60);if(long)bad.push('a row is long again: '+long);if(t.some(s=>/direction/i.test(s)))bad.push('a row sends the player to the d-pad for the direction');
if(t.some(s=>/\brolls?\b/i.test(s)))bad.push('a row still says "rolls" for the randomizer');
if(!t.some(s=>/click a stick/i.test(s)))bad.push('the stick-click row is missing');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' CONTROLS sheet: every control in one short line, and the randomizer is there on a stick click too'})()
