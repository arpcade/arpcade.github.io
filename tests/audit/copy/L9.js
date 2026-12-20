(()=>{const src=document.documentElement.outerHTML,bad=[],m=src.match(new RegExp('.{0,40}game ?'+'boy.{0,40}','i'));
if(m)bad.push('the page still carries the name: "'+m[0].replace(/\s+/g,' ')+'"');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' the page every visitor downloads never names another maker\'s handheld — it says "the handheld"'})()
