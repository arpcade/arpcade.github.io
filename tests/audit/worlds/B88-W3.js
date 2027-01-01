(async()=>{const G=ARP.game,S=G.S,bad=[],P=ARP.gfx.Hi.prototype,ot=P.text,ov=P.veil,fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};if(S.screen==="boot")G.enterPlay();
/* (Build 88) with MANUAL DRUMS on, a message on the play screen stands under the pads' names: its box lay on their line and cut the third name in the middle of a word */
const t0=[S.toast,S.toastUntil],mdr0=S.mdr,was=S.playing;let box=null,row=[];
try{S.screen='play';S.mlv=0;if(!S.playing)tap('select');S.mdr=true;await fr(4);G.press('a');G.press('b');G.press('up');await fr(4);S.toast='B SECTION · D MINOR';S.toastUntil=1e12;
 P.veil=function(x,y,ww,h,dark){if(S.screen==='play'&&dark&&Math.abs(ww-(this.textW(S.toast)+12))<.01)box=[x,y,x+ww,y+h];return ov.apply(this,arguments)};
 P.text=function(s,x,y,o){const r=ot.call(this,s,x,y,o);if(/^(SNARE|KICK|OPEN HAT|CLOSED HAT|LOW TOM|HIGH TOM|CLAP|RIDE)/.test(String(s))){o=o||{};const sc=this.scOf(o.sc);row.push([String(s),x,y-3.5*(sc-(o.sc||1)),x+(r||0),y+7*sc-3.5*(sc-(o.sc||1))])}return r};
 row=[];await fr(4);
 if(!box)bad.push('no message box was drawn');else if(row.length<3)bad.push('the three pads\' names were not drawn ('+row.length+'): nothing proven');else{const hit=row.filter(t=>t[1]<box[2]&&t[3]>box[0]&&t[2]<box[3]&&t[4]>box[1]);if(hit.length)bad.push('the message box (y '+box[1]+' to '+box[3]+', from x '+box[0].toFixed(1)+') lies on '+hit[0][0]+' (to x '+hit[0][3].toFixed(1)+', y '+hit[0][2].toFixed(1)+' to '+hit[0][4].toFixed(1)+')');if(box[3]>60)bad.push('the box reaches y '+box[3]+', far down the picture')}
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{P.veil=ov;P.text=ot;G.release('a');G.release('b');G.release('up');S.mdr=mdr0;[S.toast,S.toastUntil]=t0;S.screen='play';S.mlv=0;if(S.playing!==was)tap('select');await fr(2)}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' A MESSAGE CLEARS THE MANUAL DRUMS ROW (Build 88): three pads held, the message box'+(box?' (y '+box[1]+' to '+box[3]+')':'')+' touches none of their names'})()
