// Contador de visitas do site local (mesmo visual do Portal).
(function () {
  var caixa = document.createElement('div');
  caixa.id = 'contador-visitas';
  caixa.title = 'Visitas neste site';
  caixa.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:9999;background:rgba(20,20,20,.88);color:#fff;padding:8px 14px;border-radius:999px;font:700 14px Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35)';
  caixa.innerHTML = '\uD83D\uDC41 Visitas: <span id="contador-visitas-numero">\u2026</span>';
  document.body.appendChild(caixa);
  fetch('/api/visitas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: location.href, referrer: document.referrer || '' })
  })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      document.getElementById('contador-visitas-numero').textContent = d.total;
    })
    .catch(function () {
      document.getElementById('contador-visitas-numero').textContent = '\u2014';
    });
})();
