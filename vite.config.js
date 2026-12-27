import { defineConfig } from 'vite';

// Chrome la "Install app" varadhukku thevaiyaana files (manifest, icons, service worker)
// build la thaanaave serthukkum. Idha thodavendaam.

const ICON_192 = 'iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAIAAADdvvtQAAAFeUlEQVR42u2dT2gcZRiHZ76ZMdlkm02b3bot6z9S/zaKRqiHmoNQRGOpeIlixZtU6cWTiOBFQg/iMRSRIIII9lDxJuJBe1BKQayoFCJUKw1tk6Zpst3sJrOT9SAIetjZbbMz873v85wnO/v95pn3e2e+yay7vXy/A3CzGCIABAIEAgQCBAJAIEAgQCBAIAAEAgQCBAIEAkAgQCBAIEAgAAQCBAIEAgQCBAJAIEAgQCBAIAAEAgQCBAIEAkAgQCBAIEAgAAQCBAIEAgQC1fhE8C8Xj13sfOPKOxUScxzH1fye6K6MwScE2mJpkEmRQAl4o9Mk4QKl4o0qk8QKlBF1xGskUKAMqiNYI1ECZVwdkRoZ7OHbaq9AVh8M20uRwR6+v9IKJGYWsLoUGexhROoEkmePveMypMzotPRAstWxtCUy2MN45QukzR6LRm3IkbFrvIwHBKL8SEjAkB0OyRQIe6xIw5AXDtFEAwJRfuxMxpARDjGFQWpkazG1R6fX/g/KF661ewvA5Fj9o5eXuvrMY18Xjp/a1mYDzzgXpntVLbKz1GrE28NExhQGXIVRfoQmRgUC+wWi/NibGxUILBeI8mN1elQgQCBQKxDzl+0ZUoEAgUCnQMxfApKkAgECAQIBAtEAaWyDqECAQIBAgECAQHTQ9NFUIEAgQCBAIAAEAgQCBAIEAkAgQCBAIEAgAAQCBOoI101jpwjUOxJ+R6Sfxih9ryU7VUUVKEj8WKa1UwTqCf1BCsey30cgKQznNttvUFvvumOpNmKi2z6wiUBCKOZjjuXyWtc5XI/7k5E8Aknp+HYVmu03mFsImlF3Rei3S0HMToci8R20lgo0WowRqBG6Z+eDzj9wseqdv+rH7LTUpAIJ4d6d8cfyszP5zj/w0zODsdvsKYUIJISHymHshdiXP+fOXe6oCF1Z9T7+Id628Ts2EEjItO17rUcrMYczjNyjn++I7aYboXv0xI7r9ZjNKsPRrkIkL0mlFchxnAMPNGK3mVsInv9wZ5vu+K9lf2q2dPqPvg52V1cSrK9knM+N1ae/KsRudv6q/8zM7ZN768/urY/fuVEcjDzjLNXML/O3fXOu/+TZgbCzi7WDD2sRKP0fnEvsH3Jf+aT43Vx/AjvaU2p+++blxFZw0/3xOUWPc7wxUU1mR0cmqq6rJVVFAu0fXe+kE7pFHiyHU+M1PammL1CSFXj60HIh18MVBt9rvf/Csmdkpqe9Av1zdT3z4rXeHeD3Dq48puP2T7YESvI0euq+xvGXlnrxtNe7kyuvPnFDam5UoP9c0p98bbEyvGU3+gq5zdnDS0eerCoMM0O/G5/wC7ZurLszp4Zmv883wpu/ZPKMM/V47a0Dq6VtUcJxZeSn431HK/m+1ttPr7w+UT3x4+AXPw3EPp7xP+4ZaR56ZO3wvtruQuQoJkMVyEn13YlXVr3Tf/b9Oh/8vhhcWvEWqmZtwzSaruM4fX4rF7SK+ag8FI2WmmO7w313rd89kubTGhkpP5kTyOH9m1bZ4/CPhSBNoEydXpQfKysQDlmUDFMYSBSIImRLJoa8sEfsFIZD2c/BkB0J0EQDAlGE7By7IUdGrWIK0+aQLePN3GJqLOJXW+06VQz5Mjp1V2FSHbJxXIasGZGuHkheS2T1yWBIn++vugLZW4pkzMJyljLsOh5iejg5FciWUiSs/RcoUGY1Enn3QaxAmdJI8M1P4QKla5KG9TstAiVpkqp1X3UC9UgmtQ8tqRboVnziWVsEgi2AZ6IBgQCBAIEAgQAQCBAIEAgQCACBAIEAgQCBABAIEAgQCBAIAIEAgQCBAIEAgQAQCBAIEAgQCACBAIEAgQCBABAIEAgQCBAIAIEAgQCBwHr+Biy7oPuYmjCJAAAAAElFTkSuQmCC';
const ICON_512 = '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';

const manifest = JSON.stringify({
  id: '/',
  name: 'Uthukottai Entry Receipt',
  short_name: 'Uthukottai',
  description: 'Vehicle entry receipt',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  prefer_related_applications: false,
  orientation: 'portrait',
  background_color: '#172033',
  theme_color: '#172033',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 2);

const serviceWorker = `
const CACHE = 'uthukottai-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match('/')))
  );
});
`;

function pwaFiles() {
  return {
    name: 'pwa-files',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(
          /<link\s+rel=["']manifest["'][^>]*>/i,
          '<link rel="manifest" href="/app.webmanifest">'
        );
      }
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'app.webmanifest', source: manifest });
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest });
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker });
      this.emitFile({ type: 'asset', fileName: 'icon-192.png', source: Buffer.from(ICON_192, 'base64') });
      this.emitFile({ type: 'asset', fileName: 'icon-512.png', source: Buffer.from(ICON_512, 'base64') });
    }
  };
}

export default defineConfig({
  plugins: [pwaFiles()]
});
