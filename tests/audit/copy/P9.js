(()=>{const t=[...document.querySelectorAll('.help .row > span:last-child')].map(e=>e.dataset.text!=null?e.dataset.text:e.textContent),bad=[];
if(!t.includes('Direction, machine and groove: MENU › DIRECTION and MENU › PATTERN'))bad.push('the row for the direction does not say "Direction, machine and groove: MENU › DIRECTION and MENU › PATTERN" (Build 70: the d-pad punches on the play screen)');
if(t.some(s=>/\brolls?\b/i.test(s)))bad.push('a row still says "rolls" for the randomizer');
if(!t.some(s=>/a stick click randomizes too/.test(s)))bad.push('the stick-click row is missing');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' CONTROLS sheet: the direction, the machine and the groove are found in the menu (Build 70), and the randomizer is one word throughout'})()
