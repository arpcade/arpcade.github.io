(()=>{const g=ARP.gfx.GLYPH['*'],bad=[];if(!g||g.length!==7)return 'FAIL the lettering has no * of seven rows';
/* (Build 77) the * a name can hold is an asterisk: the same seen upside down and in a mirror, through its middle, with air above and below (the five-point star it was drew as a dot over a zigzag) */
const bit=(r,c)=>(g[r]>>(4-c))&1;for(let r=0;r<7;r++)for(let c=0;c<5;c++){if(bit(r,c)!==bit(6-r,c))bad.push('row '+(r+1)+' is not the mirror of row '+(7-r));if(bit(r,c)!==bit(r,4-c))bad.push('row '+(r+1)+' is not the same left and right')}
if(!bit(3,2))bad.push('its arms do not meet in the middle');if(g[0]||g[6])bad.push('it fills the whole height (a letter, not a mark)');if(!(bit(2,0)&&bit(2,4)&&bit(1,2)))bad.push('it has no arms up, left and right');
if(ARP.gfx.strokesOf('*')===ARP.gfx.strokesOf('?'))bad.push('it draws as ?');
return (bad.length?'FAIL '+[...new Set(bad)].slice(0,4).join('; '):'ok')+' THE * IN A NAME IS AN ASTERISK (Build 77): six arms through one middle, the same upside down and mirrored, with air above and below, so it still reads once the lettering draws it in lines'})()
