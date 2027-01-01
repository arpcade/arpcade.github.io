/* (Build 88 audit, CT-3) INSIDE AN APP THE BUTTONS KEEP THEIR LETTERS: the page asks its own address whether it is an app, so a system that reports a mouse does not turn the letters into
   keyboard keys (the app's page marked itself too late, the play screen read "8 OCTAVE JUMP", and the app's controller never took the key names away). Needs a screen with a mouse (the audit's desktop page). */
(() => { const here = location.href, bad = []; let fine = false; try { fine = matchMedia('(any-hover:hover) and (any-pointer:fine)').matches } catch (e) {} const B = document.body.classList;
  if (B.contains('inapp')) return (B.contains('keysOn') ? 'FAIL the app page shows keyboard keys on its buttons' : 'ok') + ' CT-3 inside the app the buttons keep their letters (read on the app page itself' + (fine ? ', a mouse reported)' : ', no mouse reported here: a weak reading)');
  if (!fine || B.contains('phone')) return 'ok CT-3 not judged here (no mouse on this screen: run it on the desktop page)';
  const was = B.contains('keysOn'); try { ARP.keyNames(true); if (!B.contains('keysOn')) bad.push('on a computer the key names no longer come on'); history.replaceState(null, '', location.pathname + '?skipintro&nova&native'); ARP.keyNames(false); ARP.keyNames(true);
    if (B.contains('keysOn')) bad.push('at an app address the buttons read as keyboard keys');
  } catch (e) { bad.push('threw ' + String(e && e.message || e)) } finally { try { history.replaceState(null, '', here) } catch (e) { bad.push('the address could not be put back') } ARP.keyNames(false); ARP.keyNames(was) }
  if (B.contains('keysOn') !== was) bad.push('the key names were not left as they were');
  return (bad.length ? 'FAIL ' + bad.join('; ') : 'ok') + ' CT-3 at an app address the buttons keep their letters, with a mouse reported' })()
