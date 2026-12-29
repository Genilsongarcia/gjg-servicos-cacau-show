/* Tag do Google: GA4 Serralheria + Cacau Show e Google Ads */
(function () {
  var GA4_ID = "G-Z2EYY4QKDK";
  var ADS_ID = "AW-18038756306";
  if (document.getElementById("google-tag")) return;
  var script = document.createElement("script");
  script.id = "google-tag";
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + GA4_ID;
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", GA4_ID);
  window.gtag("config", ADS_ID);
  document.addEventListener("click", function (evento) {
    var alvo = evento.target;
    var link = alvo && alvo.closest ? alvo.closest("a") : null;
    if (link && /wa\.me|api\.whatsapp\.com|whatsapp/i.test(link.href)) {
      window.gtag("event", "clique_whatsapp", { event_category: "contato", event_label: "WhatsApp", link_url: link.href });
      window.gtag("event", "generate_lead", { method: "WhatsApp" });
    }
  });
  document.addEventListener("submit", function () {
    window.gtag("event", "envio_formulario", { event_category: "contato" });
    window.gtag("event", "generate_lead", { method: "Formulario" });
  });
})();
