// 여러 스레드로 계산할 수 없는 서버라면 헤더를 붙이는 서비스 워커를 켜고, 처음 한 번만 새로 연다. 이미 누르거나 입력했다면 새로 열지 않고 다음 방문부터 쓴다
(() => {
  if (crossOriginIsolated || !isSecureContext || !navigator.serviceWorker || (navigator.hardwareConcurrency || 1) < 2) return;
  const once = 'isolate-reload'; let used = false; for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { used = true; }, { once: true, capture: true });
  const again = () => { try { if (used || sessionStorage.getItem(once)) return; sessionStorage.setItem(once, 1); } catch { return; } location.reload(); };
  navigator.serviceWorker.register('isolate-sw.js').then(() => navigator.serviceWorker.controller ? again() : navigator.serviceWorker.addEventListener('controllerchange', again, { once: true })).catch(() => {});
})();
