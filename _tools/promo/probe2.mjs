import { launch } from './rig.mjs';
const r = await launch({ wait: 8000, url: 'http://localhost:5176/?look=pipboy', extraScript: 'window.__x = 42;' });
console.log('x', await r.ev('window.__x'), 'session', await r.ev('!!localStorage.getItem("sb-tdwikatzogfwfssyzmlw-auth-token")'));
r.close();
