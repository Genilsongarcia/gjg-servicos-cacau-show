// Contador de visitas, tempo de permanência e origem das visitas do site local
// (mesmo visual do Portal).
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
  // Origem só conta uma vez por sessão: ?origem=whatsapp,
  // ?origem=facebook-pagina, ?origem=facebook-grupo, ?origem=telegram,
  // ?origem=instagram, ?origem=youtube (ou utm_source) no link
  // compartilhado; sem isso, vale o referrer.
  function origemDaSessao() {
    try {
      if (sessionStorage.getItem("origemVisitaRegistrada")) return "interno";
      var params = new URLSearchParams(location.search);
      var origem = [params.get("origem"), params.get("utm_source"), params.get("utm_medium"), params.get("utm_campaign")]
        .filter(Boolean)
        .join("-");
      sessionStorage.setItem("origemVisitaRegistrada", "1");
      return origem;
    } catch (e) { return ""; }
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
  caixa.title = "Visitas, tempo de permanência e origem das visitas neste site";
  caixa.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:9999;background:rgba(20,20,20,.88);color:#fff;padding:8px 14px;border-radius:16px;font:700 14px Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35);line-height:1.35";
  caixa.innerHTML = "\uD83D\uDC41 Visitas: <span id=\"contador-visitas-numero\">\u2026</span><br><span id=\"contador-permanencia\" style=\"font-size:12px;font-weight:600\">\u23F1 Permanência média: \u2026</span><br><span id=\"contador-origem\" style=\"font-size:12px;font-weight:600\">\uD83E\uDDED Origem: \u2026</span>";
  document.body.appendChild(caixa);
  fetch("/api/visitas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: location.pathname, origem: origemDaSessao(), referrer: document.referrer || "" })
  })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      document.getElementById("contador-visitas-numero").textContent = d.total;
      var texto = "\u23F1 Permanência média: " + formatarTempo(d.tempoMedioSegundos);
      if (d.paginaMaiorPermanencia) {
        texto += "<br>Maior permanência: " + d.paginaMaiorPermanencia.url + " (" + formatarTempo(d.paginaMaiorPermanencia.tempoMedioSegundos) + ")";
      }
      document.getElementById("contador-permanencia").innerHTML = texto;
      var origens = (d.origens || []).slice(0, 3).map(function (o) {
        return o.origem + " " + o.visitas;
      });
      document.getElementById("contador-origem").textContent =
        "\uD83E\uDDED Origem: " + (origens.length ? origens.join(" \u00B7 ") : "\u2014");
      caixa.title = "Origem das visitas: " + ((d.origens || []).map(function (o) {
        return o.origem + " " + o.visitas;
      }).join(", ") || "sem registro");
    })
    .catch(function () {
      document.getElementById("contador-visitas-numero").textContent = "\u2014";
      document.getElementById("contador-permanencia").textContent = "\u23F1 Permanência média: \u2014";
      document.getElementById("contador-origem").textContent = "\uD83E\uDDED Origem: \u2014";
    });
})();

/* Tag do Google (GA4 + Google Ads) */
(function(){var s=document.createElement("script");s.src="/google-tag.js";s.async=true;document.head.appendChild(s);})();


