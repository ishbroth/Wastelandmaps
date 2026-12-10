// Joins the promo clips into the videos: the App Store cut (portrait 886x1920, under 30 s) and the full cut (portrait) and a landscape 1920x1080 version.
//   node _tools/promo/make.mjs        (needs the scene folders from scenes.mjs in %TEMP%/promo: cities fight vault [nav])
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, sleep } from './rig.mjs';

const DIR = process.env.PROMO_DIR || process.env.TEMP + '/promo';
const OUT = process.env.PROMO_OUT || 'C:/Users/appli/StudioProjects/RadMaps/_data/promo'; fs.mkdirSync(OUT, { recursive: true });
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });

const CSS = `*{box-sizing:border-box;margin:0}body{width:443px;height:960px;overflow:hidden;background:#f6ecd0;font-family:'Rockwell Extra Bold','Rockwell',serif;position:relative}
.rays{position:absolute;inset:-60%;background:repeating-conic-gradient(from 0deg at 50% 46%,#f6ecd0 0 7deg,#efdfae 7deg 14deg)}
.frame{position:absolute;inset:16px;border:5px solid #1d5370;box-shadow:inset 0 0 0 4px #f6ecd0,inset 0 0 0 7px #d3402a}
.c{position:absolute;left:0;right:0;text-align:center}
h1{font:400 66px/.92 'Showcard Gothic','Cooper Black',serif;color:#d3402a;text-shadow:4px 4px 0 #1d5370;text-transform:uppercase;letter-spacing:1px}
h2{font:400 27px/1.05 'Showcard Gothic','Cooper Black',serif;color:#1d5370;text-transform:uppercase;letter-spacing:1.5px}
p{font:800 15px/1.3 'Rockwell Extra Bold',serif;color:#1d5370;text-transform:uppercase;letter-spacing:2.4px}
.big{display:inline-block;background:#d3402a;color:#f6ecd0;border:4px solid #1d5370;box-shadow:6px 6px 0 rgba(0,0,0,.4);padding:12px 22px;font:400 26px/1 'Showcard Gothic',serif;letter-spacing:2px;transform:rotate(-2deg)}
.star{font:400 40px/1 'Showcard Gothic',serif;color:#d3402a}`;
const title = `<style>${CSS}</style><div class="rays"></div><div class="frame"></div>
<div class="c star" style="top:110px">★ ★ ★</div>
<div class="c" style="top:170px"><h2>The atomic-age atlas of</h2></div>
<div class="c" style="top:215px"><h1>Wasteland<br>Maps!</h1></div>
<div class="c" style="top:420px"><p>See your city after the bombs</p></div>
<div class="c" style="top:520px"><div class="big">Authentic footage<br>of the war!</div></div>
<div class="c star" style="top:760px">★ ★ ★</div>`;
const end = `<style>${CSS}</style><div class="rays"></div><div class="frame"></div>
<div class="c star" style="top:120px">★ ★ ★</div>
<div class="c" style="top:180px"><h1>Wasteland<br>Maps!</h1></div>
<div class="c" style="top:390px"><h2>Your city.<br>After the bombs.</h2></div>
<div class="c" style="top:520px"><p>Discover · Clear · Loot · Build</p></div>
<div class="c" style="top:600px"><div class="big">Download free!</div></div>
<div class="c" style="top:700px"><p>Now on the App Store</p></div>
<div class="c star" style="top:780px">★ ★ ★</div>`;

async function card(name, html) {
  const r = await launch({ url: 'data:text/html;charset=utf-8,' + encodeURIComponent(html), session: '', wait: 1500 });
  await r.shot(`${DIR}/${name}.png`); r.close();
}
fs.mkdirSync(DIR, { recursive: true });
await card('title', title); await card('end', end);

// a clip from a folder of frames (30 fps, numbered): the frames of the folder from t0 for dur seconds
const clip = (name, dir, t0, dur) => {
  const first = Math.round(t0 * 30);
  ff('-framerate', '30', '-start_number', String(first), '-i', `${DIR}/${dir}/f%05d.jpg`, '-t', String(dur), '-vf', 'scale=886:1920:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-r', '30', `${DIR}/${name}.mp4`);
};
const still = (name, png, dur) => ff('-loop', '1', '-framerate', '30', '-i', png, '-t', String(dur), '-vf', `scale=1772:3840:flags=lanczos,zoompan=z='1+0.05*on/${Math.round(dur * 30)}':d=1:s=886x1920:fps=30,fade=t=out:st=${dur - 0.35}:d=0.35,format=yuv420p`, '-c:v', 'libx264', '-crf', '17', '-r', '30', `${DIR}/${name}.mp4`);
const have = (d) => fs.existsSync(`${DIR}/${d}`) && fs.readdirSync(`${DIR}/${d}`).filter((f) => f.endsWith('.jpg')).length > 60;
still('c-title-s', `${DIR}/title.png`, 2); still('c-end-s', `${DIR}/end.png`, 2.5);
still('c-title', `${DIR}/title.png`, 3.5); still('c-end', `${DIR}/end.png`, 3.5);
const parts = {};
if (have('cities')) { clip('cities-a', 'cities', 0, 4); clip('cities-b', 'cities', 11.6, 3.5); clip('cities-full', 'cities', 0, 27); parts.cities = true; }
if (have('nav')) { clip('nav-s', 'nav', 0, 5.5); clip('nav-full', 'nav', 0, 14); parts.nav = true; }
if (have('fight')) { clip('fight-s', 'fight', 0, 8); clip('fight-full', 'fight', 0, 16); parts.fight = true; }
if (have('vault')) { clip('vault-s', 'vault', 0, 3.5); clip('vault-full', 'vault', 0, 9); parts.vault = true; }
const concat = (list, out) => { fs.writeFileSync(`${DIR}/list.txt`, list.map((n) => `file '${n}.mp4'`).join('\n')); ff('-f', 'concat', '-safe', '0', '-i', `${DIR}/list.txt`, '-c', 'copy', out); };
const store = ['c-title-s', ...(parts.cities ? ['cities-a', 'cities-b'] : []), ...(parts.nav ? ['nav-s'] : []), ...(parts.fight ? ['fight-s'] : []), ...(parts.vault ? ['vault-s'] : []), 'c-end-s'];
const full = ['c-title', ...(parts.cities ? ['cities-full'] : []), ...(parts.nav ? ['nav-full'] : []), ...(parts.fight ? ['fight-full'] : []), ...(parts.vault ? ['vault-full'] : []), 'c-end'];
concat(store, `${OUT}/wastelandmaps-appstore-886x1920.mp4`);
concat(full, `${OUT}/wastelandmaps-full-portrait.mp4`);

// the landscape version: the phone in the middle of a retro poster
const poster = `<style>*{box-sizing:border-box;margin:0}body{width:1920px;height:1080px;overflow:hidden;background:#f6ecd0;position:relative;font-family:'Rockwell Extra Bold',serif}
.rays{position:absolute;inset:-60%;background:repeating-conic-gradient(from 0deg at 50% 50%,#f6ecd0 0 6deg,#efdfae 6deg 12deg)}
.fr{position:absolute;inset:22px;border:7px solid #1d5370;box-shadow:inset 0 0 0 5px #f6ecd0,inset 0 0 0 9px #d3402a}
.ph{position:absolute;left:729px;top:36px;width:462px;height:1008px;background:#101418;border:10px solid #1d5370;border-radius:40px;box-shadow:12px 12px 0 rgba(0,0,0,.4)}
.col{position:absolute;top:150px;width:540px;text-align:center}.l{left:80px}.r{right:80px}
h1{font:400 88px/.92 'Showcard Gothic','Cooper Black',serif;color:#d3402a;text-shadow:5px 5px 0 #1d5370;text-transform:uppercase}
h2{font:400 44px/1.05 'Showcard Gothic','Cooper Black',serif;color:#1d5370;text-transform:uppercase;margin-top:34px}
p{font:800 24px/1.35 'Rockwell Extra Bold',serif;color:#1d5370;text-transform:uppercase;letter-spacing:3px;margin-top:26px}
.b{display:inline-block;margin-top:34px;background:#d3402a;color:#f6ecd0;border:5px solid #1d5370;box-shadow:8px 8px 0 rgba(0,0,0,.4);padding:16px 30px;font:400 38px/1 'Showcard Gothic',serif;letter-spacing:2px;transform:rotate(-2deg)}</style>
<div class="rays"></div><div class="fr"></div><div class="ph"></div>
<div class="col l"><h1>Wasteland<br>Maps!</h1><h2>See your city<br>after the bombs</h2><div class="b">Authentic footage of the war!</div></div>
<div class="col r"><h2 style="margin-top:0">Discover the landmarks you knew</h2><h2>Clear hordes of enemies</h2><h2>Gain loot · Earn XP</h2><h2>Build your vault</h2><p>Free on the App Store</p></div>`;
{ const r = await launch({ url: 'data:text/html;charset=utf-8,' + encodeURIComponent(poster), session: '', width: 1920, height: 1080, scale: 1, wait: 1500 }); await r.shot(`${DIR}/poster.png`); r.close(); }
ff('-loop', '1', '-framerate', '30', '-i', `${DIR}/poster.png`, '-i', `${OUT}/wastelandmaps-full-portrait.mp4`, '-filter_complex', '[1:v]scale=442:988:flags=lanczos[v];[0:v][v]overlay=739:46:shortest=1,format=yuv420p', '-t', '73', '-shortest', '-c:v', 'libx264', '-crf', '17', '-r', '30', `${OUT}/wastelandmaps-full-landscape-1920x1080.mp4`);
console.log('made', fs.readdirSync(OUT));
