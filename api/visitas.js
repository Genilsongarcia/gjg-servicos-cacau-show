// Contador de visitas, tempo de permanência e origem das visitas do site local
// (mesmo modelo do Portal). Conta em memória: reinicia quando a função "esfria".
let total = 0;
const porPagina = {};
let tempoTotalSegundos = 0;
let permanencias = 0;
const tempoPorPagina = {};
const origens = {};

// Origem: WhatsApp, Facebook Página, Facebook grupo, Telegram, Instagram,
// YouTube, Google, Direto ou Outro. Aceita ?origem=facebook-grupo (ou
// utm_source) no link compartilhado e, sem isso, usa o referrer.
function classificarOrigem(origemBruta, referrer) {
  const texto = String(origemBruta || "").toLowerCase();
  if (/whatsapp/.test(texto)) return "WhatsApp";
  if (/facebook|fb/.test(texto)) return /grupo|group/.test(texto) ? "Facebook grupo" : "Facebook Página";
  if (/telegram/.test(texto)) return "Telegram";
  if (/instagram/.test(texto)) return "Instagram";
  if (/youtube/.test(texto)) return "YouTube";
  if (/google/.test(texto)) return "Google";
  if (/direto|direct/.test(texto)) return "Direto";
  const ref = String(referrer || "");
  if (!ref) return "Direto";
  try {
    const urlRef = new URL(ref);
    const host = urlRef.hostname.toLowerCase();
    if (host.includes("whatsapp") || host === "wa.me") return "WhatsApp";
    if (host.includes("facebook") || host === "fb.watch" || host === "fb.com") {
      return urlRef.pathname.includes("/groups/") ? "Facebook grupo" : "Facebook Página";
    }
    if (host.includes("instagram")) return "Instagram";
    if (host === "t.me" || host.includes("telegram")) return "Telegram";
    if (host.includes("youtube") || host === "youtu.be") return "YouTube";
    if (host.includes("google.")) return "Google";
  } catch (e) { return "Outro"; }
  return "Outro";
}

function resumo() {
  const urls = new Set([...Object.keys(porPagina), ...Object.keys(tempoPorPagina)]);
  const paginas = [...urls].map((url) => {
    const tempo = tempoPorPagina[url];
    return {
      url,
      visitas: porPagina[url] || 0,
      tempoMedioSegundos: tempo && tempo.vezes ? Math.round(tempo.segundos / tempo.vezes) : 0,
    };
  });
  const porPermanencia = paginas
    .filter((p) => p.tempoMedioSegundos > 0)
    .sort((a, b) => b.tempoMedioSegundos - a.tempoMedioSegundos);
  const listaOrigens = Object.entries(origens)
    .map(([origem, visitas]) => ({ origem, visitas }))
    .sort((a, b) => b.visitas - a.visitas);
  return {
    total,
    porPagina,
    paginas,
    tempoTotalSegundos,
    permanencias,
    tempoMedioSegundos: permanencias ? Math.round(tempoTotalSegundos / permanencias) : 0,
    paginaMaiorPermanencia: porPermanencia[0] || null,
    origens: listaOrigens,
    origemPrincipal: listaOrigens[0] || null,
  };
}

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST') {
    let body = req.body || {};
    if (typeof body === "string") {
      try { body = JSON.parse(body || "{}"); } catch (e) { body = {}; }
    }
    const url = String(body.url || "/").slice(0, 500);
    if (body.tipo === "permanencia") {
      const segundos = Math.min(3600, Math.max(0, Math.round(Number(body.segundos) || 0)));
      if (segundos > 0) {
        tempoTotalSegundos += segundos;
        permanencias += 1;
        const atual = tempoPorPagina[url] || { segundos: 0, vezes: 0 };
        atual.segundos += segundos;
        atual.vezes += 1;
        tempoPorPagina[url] = atual;
      }
    } else {
      total += 1;
      porPagina[url] = (porPagina[url] || 0) + 1;
      if (body.origem !== "interno") {
        const origem = classificarOrigem(body.origem, body.referrer);
        origens[origem] = (origens[origem] || 0) + 1;
      }
    }
  }
  res.status(200).json(resumo());
};
