#!/bin/bash
# The signed-in App Store pictures (needs a demo account's session file in WM_SESSION): the destroyed picture of the Eiffel Tower, the inventory with the loot, and the guns.   bash _tools/store-set2.sh <output folder>
B="$1"
for SZ in "402,874|iPhone-6.3in-1206x2622" "393,852|iPhone-6.1in-1179x2556"; do
  S="${SZ%%|*}"; D="$B/${SZ##*|}"
  node _tools/store-shot.mjs "$D/8-snapshot-eiffel-tower-destroyed.png" "http://localhost:5209/?q=Paris&look=pipboy" 20000 "48.8530,2.3499" "$S" "const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Eiffel Tower')); b?.scrollIntoView({block:'center'}); b?.click(); 'ok'" "wait:2500" "[...document.querySelectorAll('button')].find(b=>/^VIEW\$/.test(b.textContent.trim()))?.click(); 'view'" "wait:5000" "[...document.querySelectorAll('button')].find(b=>/^SNAPSHOT/.test(b.textContent.trim()))?.click(); 'snap'" "wait:3000" "[...document.querySelectorAll('button')].find(b=>/UNLOCK FOR FREE/.test(b.textContent))?.click(); 'unlock'" "wait:22000"
  node _tools/store-shot.mjs "$D/9-inventory-loot.png" "http://localhost:5209/?q=Chicago&look=pipboy" 20000 "41.8781,-87.6298" "$S" "[...document.querySelectorAll('button')].find(b=>/^INVENTORY/i.test(b.textContent.trim()))?.click(); 'inv'" "wait:3000" "window.scrollTo(0, document.body.scrollHeight*0.34); 'scrolled'" "wait:1500"
  node _tools/store-shot.mjs "$D/10-weapon-upgrades.png" "http://localhost:5209/?q=Chicago&look=pipboy" 20000 "41.8781,-87.6298" "$S" "[...document.querySelectorAll('button')].find(b=>/^INVENTORY/i.test(b.textContent.trim()))?.click(); 'inv'" "wait:3000" "window.scrollTo(0, document.body.scrollHeight*0.6); 'scrolled'" "wait:1500"
done
