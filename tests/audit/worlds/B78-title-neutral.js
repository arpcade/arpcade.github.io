(async()=>{const bad=[],seen=[],B=ARP.scenes&&ARP.scenes.Boot;if(!B)return 'FAIL set-up: no title scene (ARP.scenes.Boot)';
/* (Build 78, Zac 12-25: "make it the game's white and grey") the launch and the PRESS START title: letters and the flash white, tagline and byline neutral grey, with the one orange and black (they were warm cream) */
const okc=(r,g,b)=>{const mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(mx-mn<=4)return true;const dev=(r-g)-(g-b)*164/86;return r>=g&&g>=b-2&&Math.abs(dev)<=7};
const cv=document.createElement('canvas');cv.width=480;cv.height=360;const x=cv.getContext('2d'),v={ctx:x,cv,k:1};
try{for(const t of [2.62,2.66,2.72,7.5]){x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.fillStyle='#000';x.fillRect(0,0,cv.width,cv.height);B.prototype.draw.call({},v,{t});
 const d=x.getImageData(0,0,cv.width,cv.height).data;let lit=0,off=0;const top={};for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(r+g+b<24)continue;lit++;if(!okc(r,g,b)){off++;const k=[r>>3<<3,g>>3<<3,b>>3<<3].join(',');top[k]=(top[k]||0)+1}}
 const worst=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,2).map(e=>'('+e[0]+') x'+e[1]).join(' ');seen.push(t+' s: '+off+' of '+lit+' lit pixels off the palette'+(off?' '+worst:''));
 if(lit<200)bad.push('at '+t+' s the title drew only '+lit+' lit pixels (set-up)');else if(off>lit*.002)bad.push('at '+t+' s '+off+' of '+lit+' lit pixels are off black, white, grey and the orange '+worst)}}
catch(e){bad.push('threw '+(e&&e.message||e))}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE TITLE WEARS THE GAME\'S WHITE AND GREY (Build 78): the launch flash and the finished title draw only black, white, neutral grey and the one orange · '+seen.join(' · ')})()
