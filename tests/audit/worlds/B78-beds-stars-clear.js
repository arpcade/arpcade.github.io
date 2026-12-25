(async()=>{const bad=[],seen=[];
/* (Build 78, Zac 12-25: "move the stars a touch lower") BEDS: the twelve note-stars sit just under the punch list's row (y 24.7 to 32.3; the names from x 8, the stars' half from x 35 to 114), not in it, so no star reads as part of a punch name (REVERB read REVERB+); still above the flock */
const shot=async cx=>{const im=new Image();im.src=ARP.snap(1,cx,3,false);await im.decode();const c=document.createElement('canvas');c.width=1280;c.height=960;const x=c.getContext('2d');x.drawImage(im,0,0);return x};
const lit=(x,x0,y0,x1,y1)=>{const d=x.getImageData(Math.round(x0*4),Math.round(y0*4),Math.round((x1-x0)*4),Math.round((y1-y0)*4)).data;let n=0;for(let i=0;i<d.length;i+=4)if(Math.max(d[i],d[i+1],d[i+2])>20)n++;return n};
try{for(const cx of [1,4,8]){const x=await shot(cx),row=lit(x,8,24.4,130,32.6),under=lit(x,8,32.6,130,50);seen.push('level '+cx+': '+row+' lit in the punch row, '+under+' under it');
 if(row>0)bad.push('level '+cx+': '+row+' lit pixels of the picture in the punch list row (the stars)');if(!(under>0))bad.push('level '+cx+': no star under the punch list (they are gone, not moved)')}}
catch(e){bad.push('threw '+(e&&e.message||e))}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' BEDS STARS SIT UNDER THE PUNCH LIST (Build 78): the note-stars glint just under the row of punch names, clear of the letters · '+seen.join(' · ')})()
