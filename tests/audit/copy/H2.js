(()=>{const t=[...document.querySelectorAll('.help .row > span:last-child')].map(e=>e.dataset.text!=null?e.dataset.text:e.textContent),bad=[];
if(!t.length)bad.push('the CONTROLS sheet has no rows');
if(t.some(s=>/takes it back|undo/i.test(s)))bad.push('the CONTROLS sheet promises an undo the game does not have');
if(!t.includes('Randomize: one of the FACTORY presets, at its own tempo'))bad.push('the randomizer row is not the plain sentence');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' CONTROLS sheet: the randomizer row promises nothing the game does not do (X on PRESETS opens THE RECIPE)'})()
