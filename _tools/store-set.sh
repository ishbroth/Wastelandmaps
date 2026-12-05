#!/bin/bash
# The App Store screenshots of the map, the cards and the scenes (phone shaped, real map tiles): bash _tools/store-set.sh <output folder>
B="$1"
CARD="const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('NAME')); b?.scrollIntoView({block:'center'}); b?.click(); 'ok'"
for SZ in "402,874|iPhone-6.3in-1206x2622" "393,852|iPhone-6.1in-1179x2556"; do
  S="${SZ%%|*}"; D="$B/${SZ##*|}"
  node _tools/store-shot.mjs "$D/1-map-paris.png" "http://localhost:5209/?q=Paris&look=pipboy" 18000 "48.8530,2.3499" "$S"
  node _tools/store-shot.mjs "$D/2-location-card-eiffel-tower.png" "http://localhost:5209/?q=Paris&look=pipboy" 18000 "48.8530,2.3499" "$S" "${CARD/NAME/Eiffel Tower}" "wait:3000"
  node _tools/store-shot.mjs "$D/3-scene-eiffel-tower.png" "http://localhost:5209/?q=Paris&look=pipboy" 18000 "48.8530,2.3499" "$S" "${CARD/NAME/Eiffel Tower}" "wait:2500" "[...document.querySelectorAll('button')].find(b=>/^VIEW\$/.test(b.textContent.trim()))?.click(); 'view'" "wait:8000"
  node _tools/store-shot.mjs "$D/4-parchment-los-angeles.png" "http://localhost:5209/?q=Los%20Angeles&look=parchment" 18000 "34.0522,-118.2437" "$S"
  node _tools/store-shot.mjs "$D/5-location-card-statue-of-liberty.png" "http://localhost:5209/?q=New%20York&look=pipboy" 18000 "40.7128,-74.0060" "$S" "${CARD/NAME/Statue of Liberty}" "wait:3000"
  node _tools/store-shot.mjs "$D/6-scene-statue-of-liberty.png" "http://localhost:5209/?q=New%20York&look=pipboy" 18000 "40.7128,-74.0060" "$S" "${CARD/NAME/Statue of Liberty}" "wait:2500" "[...document.querySelectorAll('button')].find(b=>/^VIEW\$/.test(b.textContent.trim()))?.click(); 'view'" "wait:8000"
done
# navigation (run after the map pictures): the turn bubble above, the arrival bubble below
for SZ in "402,874|iPhone-6.3in-1206x2622" "393,852|iPhone-6.1in-1179x2556"; do
  S="${SZ%%|*}"; D="$B/${SZ##*|}"
  node _tools/store-shot.mjs "$D/7-navigation-paris.png" "http://localhost:5209/?q=Paris&look=pipboy" 18000 "48.8625,2.3350" "$S" "const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Eiffel Tower')); b?.scrollIntoView({block:'center'}); b?.click(); 'ok'" "wait:2500" "[...document.querySelectorAll('button')].find(b=>/FAST TRAVEL/.test(b.textContent))?.click(); 'ft'" "wait:9000"
done
