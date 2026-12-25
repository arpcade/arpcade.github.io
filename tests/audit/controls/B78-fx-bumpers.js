(()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],tap=k=>{G.press(k);G.release(k)};if(S.screen==='boot')G.enterPlay();if(S.playing){S.screen='play';tap('select')}const keep=[S.fxCat,S.ctl,S.screen,S.menuIdx,S.mlv,S.editing];S.naming=null;S.pickList=null;S.recipe=false;
/* (Build 78, Zac 12-25: the bumpers law) on EFFECTS LT steps the kind back and LB on, from anywhere on the page (the tabs, a dial, a punch box), the focus staying where it is; at DRIVE and
   REVERB they stop. RB and RT stay as they were (nothing) */
try{const at=(c,ctl)=>{S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='EFFECTS');S.mlv=1;S.editing=false;S.fxCat=c;S.ctl=ctl},n=G.ctls('EFFECTS').length;
 for(const ctl of [0,1,3,7,n-1]){at(2,ctl);tap('l');if(S.fxCat!==3||S.ctl!==ctl)bad.push('LB on control '+ctl+' of MOTION gave kind '+S.fxCat+', control '+S.ctl);tap('l2');tap('l2');if(S.fxCat!==1||S.ctl!==ctl)bad.push('LT twice from STUTTER on control '+ctl+' gave kind '+S.fxCat+', control '+S.ctl)}
 at(0,3);tap('l2');if(S.fxCat!==0)bad.push('LT at DRIVE went to kind '+S.fxCat);at(5,3);tap('l');if(S.fxCat!==5)bad.push('LB at REVERB went to kind '+S.fxCat);
 at(2,3);tap('r');tap('r2');if(S.fxCat!==2||S.ctl!==3)bad.push('RB or RT moved EFFECTS to kind '+S.fxCat+', control '+S.ctl);
}catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,160))}finally{[S.fxCat,S.ctl,S.screen,S.menuIdx,S.mlv,S.editing]=keep}
return (bad.length?'FAIL ':'ok ')+'B78 LT and LB step the six kinds of EFFECTS from anywhere on the page'+(bad.length?' — '+bad.join(' · '):'')})()
