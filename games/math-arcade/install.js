// Offline is opt-in. No player progress is written to Cache Storage.
export async function prepareOffline() {
  if (!navigator.serviceWorker || !window.isSecureContext) throw new Error('Offline requires HTTPS or localhost.');
  const worker = new URL('../math-arcade-sw.js', import.meta.url);
  const scope = new URL('../', import.meta.url);
  const existing = await navigator.serviceWorker.getRegistration(scope.href);
  if (existing && existing.scope === scope.href &&
      [existing.active, existing.waiting, existing.installing].some(w => w && w.scriptURL !== worker.href))
    throw new Error('Another app already controls this location.');
  const reg = await navigator.serviceWorker.register(worker, {scope: scope.href, updateViaCache: 'none'});
  // Wait for a fully installed revision, not merely successful registration.
  if (!reg.active && !reg.waiting) {
    const installing = reg.installing;
    if (!installing) throw new Error('Offline setup did not start.');
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { installing.removeEventListener('statechange', check); reject(new Error('Offline download took too long.')); }, 90000);
      function check() {
        if (['installed','activated','redundant'].includes(installing.state)) {
          clearTimeout(timer); installing.removeEventListener('statechange', check);
          if (installing.state === 'redundant') reject(new Error('Offline download failed.')); else resolve();
        }
      }
      installing.addEventListener('statechange', check); check();
    });
  }
  return reg.waiting && reg.active ? 'Offline is ready. Close all arcade tabs before reopening to use the latest version.' :
    'Offline copy is ready. Reopen the arcade once while online before trying airplane mode.';
}
