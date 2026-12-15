// Contador de visitas e tempo de permanência do site local (mesmo visual do Portal).
(function () {
  var inicio = Date.now();
  var enviado = false;
  function formatarTempo(segundos) {
    var total = Math.max(0, Math.round(segundos || 0));
    if (total < 60) return total + "s";
    var minutos = Math.floor(total / 60);
    var resto = total % 60;
    return resto ? minutos + "min " + resto + "s" : minutos + "min";
  }
  function enviarPermanencia() {
    if (enviado) return;
    var segundos = Math.round((Date.now() - inicio) / 1000);
    if (segundos < 1) return;
    enviado = true;
    var corpo = JSON.stringify({ tipo: "permanencia", url: location.pathname, segundos: segundos });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/visitas", new Blob([corpo], { type: "text/plain;charset=UTF-8" }));
        return;
      }
    } catch (e) { /* usa fetch abaixo */ }
    fetch("/api/visitas", { method: "POST", headers: { "Content-Type": "application/json" }, body: corpo, keepalive: true }).catch(function () {});
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") enviarPermanencia();
  });
  window.addEventListener("pagehide", enviarPermanencia);
  var caixa = document.createElement("div");
  caixa.id = "contador-visitas";
  caixa.title = "Visitas e tempo de permanência neste site";
  caixa.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:9999;background:rgba(20,20,20,.88);color:#fff;padding:8px 14px;border-radius:16px;font:700 14px Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35);line-height:1.35";
  caixa.innerHTML = "\uD83D\uDC41 Visitas: <span id=\"contador-visitas-numero\">\u2026</span><br><span id=\"contador-permanencia\" style=\"font-size:12px;font-weight:600\">\u23F1 Permanência média: \u2026</span>";
  document.body.appendChild(caixa);
  fetch("/api/visitas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: location.pathname, referrer: document.referrer || "" })
  })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      document.getElementById("contador-visitas-numero").textContent = d.total;
      var texto = "\u23F1 Permanência média: " + formatarTempo(d.tempoMedioSegundos);
      if (d.paginaMaiorPermanencia) {
        texto += "<br>Maior permanência: " + d.paginaMaiorPermanencia.url + " (" + formatarTempo(d.paginaMaiorPermanencia.tempoMedioSegundos) + ")";
      }
      document.getElementById("contador-permanencia").innerHTML = texto;
    })
    .catch(function () {
      document.getElementById("contador-visitas-numero").textContent = "\u2014";
      document.getElementById("contador-permanencia").textContent = "\u23F1 Permanência média: \u2014";
    });
})();
