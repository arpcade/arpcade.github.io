(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],fr=async()=>{for(let i=0;i<3;i++)await new Promise(r=>requestAnimationFrame(r))},was=window.ArpNative,i=M.findIndex(m=>m.k==='ABOUT');
/* (Build 83) CHECK FOR UPDATES: on ABOUT only where the app says so; A opens the page, A again asks the app once; nothing on the website or in a store build */
if(S.screen==='boot')G.enterPlay();let n=0,ans=true;S.screen='menu';S.menuIdx=i;S.mlv=0;
const tryA=async()=>{S.screen='menu';S.menuIdx=i;S.mlv=0;S.ctl=0;S.toast='';S.toastUntil=0;for(let k=0;k<2;k++){G.press('a');G.release('a');await fr()}return S.toast||''};
try{delete window.ArpNative;if(await tryA())bad.push('it is offered on the website: "'+S.toast+'"');window.ArpNative={updates:()=>false,getUpdate:()=>{n++;return true}};if(await tryA())bad.push('it is offered in a store build');if(n)bad.push('a store build asked for an update');S.mlv=0;S.menuIdx=i;S.ctl=0;S.screen='menu';window.ArpNative.updates=()=>true;
G.press('a');G.release('a');await fr();if(S.mlv!==1)bad.push('A does not open ABOUT');if(n)bad.push('opening the page already asked');G.press('a');G.release('a');await fr();if(n!==1)bad.push('A asked '+n+' times');if(!/OPENING/.test(S.toast))bad.push('it says "'+S.toast+'"');
window.ArpNative.getUpdate=()=>false;G.press('a');G.release('a');await fr();if(!/ARPCADE\.GITHUB\.IO/.test(S.toast))bad.push('with no browser it says "'+S.toast+'"');G.press('b');G.release('b');if(S.mlv!==0)bad.push('B does not go back')}
finally{if(was===undefined)delete window.ArpNative;else window.ArpNative=was;S.mlv=0;S.screen='play';S.toastUntil=0}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' CHECK FOR UPDATES: on ABOUT in the website\'s own downloads only, one press asks once, and with no browser it gives the address'})()
