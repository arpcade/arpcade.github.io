(()=>{const G=ARP.game,S=G.S,au=G.au,B=S.boot,bad=[],keep={screen:S.screen,phase:B.phase,t0:B.t0,wall0:B.wall0,bedNow:B.bedNow,shimNext:B.shimNext};
const kd=(c,k,o)=>document.body.dispatchEvent(new KeyboardEvent('keydown',Object.assign({code:c,key:k,bubbles:true,cancelable:true},o||{}))),ku=(c,k)=>document.body.dispatchEvent(new KeyboardEvent('keyup',{code:c,key:k,bubbles:true}));
/* the first screen (PRESS ANY BUTTON), with the sound said to be unavailable so that the launch goes straight to the title and nothing plays: all in one go, no frame is drawn in between */
au.unlock=()=>false;const tryKey=(c,k,o)=>{S.screen='boot';B.phase='wait';kd(c,k,o);ku(c,k);return B.phase!=='wait'};
/* (Build 77) any key of the keyboard starts the launch, not only the seventeen that are buttons */
for(const [c,k] of [['KeyG','g'],['KeyP','p'],['Digit1','1'],['Comma',','],['Backspace','Backspace']])if(!tryKey(c,k))bad.push('the '+k.toUpperCase()+' key does not answer PRESS ANY BUTTON');
if(!tryKey('KeyD','d'))bad.push('the D key (A) no longer starts the launch');
/* a modifier alone, a browser shortcut and F (the view) do not */
for(const [c,k,o,nm] of [['ShiftLeft','Shift',{shiftKey:true},'Shift alone'],['KeyR','r',{metaKey:true},'Cmd + R'],['KeyL','l',{ctrlKey:true},'Ctrl + L'],['Tab','Tab',null,'Tab'],['F5','F5',null,'F5']])if(tryKey(c,k,o))bad.push(nm+' started the launch');
delete au.unlock;S.screen=keep.screen;B.phase=keep.phase;B.t0=keep.t0;B.wall0=keep.wall0;B.bedNow=keep.bedNow;B.shimNext=keep.shimNext;
return (bad.length?'FAIL '+bad.join('; '):'ok')+' PRESS ANY BUTTON (Build 77): on the first screen every key of a keyboard starts the launch (letters, digits, marks), as a click and the seventeen button keys always did; a modifier alone, a browser shortcut, Tab and the function keys do not'})()
