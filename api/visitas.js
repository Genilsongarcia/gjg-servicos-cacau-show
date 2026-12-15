// Contador de visitas e tempo de permanência do site local (mesmo modelo do Portal).
// Conta em memória da função: reinicia quando a função "esfria".
let total = 0;
const porPagina = {};
let tempoTotalSegundos = 0;
let permanencias = 0;
const tempoPorPagina = {};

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
  return {
    total,
    porPagina,
    paginas,
    tempoTotalSegundos,
    permanencias,
    tempoMedioSegundos: permanencias ? Math.round(tempoTotalSegundos / permanencias) : 0,
    paginaMaiorPermanencia: porPermanencia[0] || null,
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
    }
  }
  res.status(200).json(resumo());
};
