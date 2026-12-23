// Contador de visitas, tempo de permanência e origem das visitas do site local
// (mesmo modelo do Portal). Os totais ficam salvos de forma permanente num
// arquivo JSON privado do Vercel Blob (loja contador-genilson, conectada a
// este projeto): não reiniciam quando a função "esfria" nem a cada publicação.
// Só guarda números agregados: nenhuma pessoa é identificada.
const { get, put } = require("@vercel/blob");

const CAMINHO = "contador/gjg-servicos-cacau-show.json";

function dadosVazios() {
  return {
    total: 0,
    porPagina: {},
    tempoTotalSegundos: 0,
    permanencias: 0,
    tempoPorPagina: {},
    origens: {},
    desde: new Date().toISOString(),
  };
}

function numero(valor) {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function normalizar(bruto) {
  const dados = dadosVazios();
  if (!bruto || typeof bruto !== "object") return dados;
  dados.total = numero(bruto.total);
  dados.tempoTotalSegundos = numero(bruto.tempoTotalSegundos);
  dados.permanencias = numero(bruto.permanencias);
  if (typeof bruto.desde === "string" && bruto.desde) dados.desde = bruto.desde;
  if (bruto.porPagina && typeof bruto.porPagina === "object") {
    for (const [url, visitas] of Object.entries(bruto.porPagina)) {
      dados.porPagina[String(url).slice(0, 500)] = numero(visitas);
    }
  }
  if (bruto.origens && typeof bruto.origens === "object") {
    for (const [origem, visitas] of Object.entries(bruto.origens)) {
      dados.origens[String(origem).slice(0, 60)] = numero(visitas);
    }
  }
  if (bruto.tempoPorPagina && typeof bruto.tempoPorPagina === "object") {
    for (const [url, tempo] of Object.entries(bruto.tempoPorPagina)) {
      if (tempo && typeof tempo === "object") {
        dados.tempoPorPagina[String(url).slice(0, 500)] = {
          segundos: numero(tempo.segundos),
          vezes: numero(tempo.vezes),
        };
      }
    }
  }
  return dados;
}

// Última cópia conhecida nesta instância: só é usada se o Blob falhar,
// para o contador visível nunca quebrar (e volta ao permanente na próxima).
let copiaMemoria = null;

async function lerDados() {
  const resultado = await get(CAMINHO, { access: "private", useCache: false });
  if (!resultado || resultado.statusCode !== 200 || !resultado.stream) {
    return { dados: dadosVazios(), etag: null };
  }
  const texto = await new Response(resultado.stream).text();
  return { dados: normalizar(JSON.parse(texto || "{}")), etag: resultado.blob.etag };
}

async function salvarDados(dados, etag) {
  await put(CAMINHO, JSON.stringify(dados), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
    contentType: "application/json",
    ...(etag ? { ifMatch: etag } : {}),
  });
}

function ehConflito(erro) {
  return erro && (erro.name === "BlobPreconditionFailedError" || /precondition/i.test(String(erro.message || "")));
}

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

function chavePagina(dados, url) {
  if (dados.porPagina[url] !== undefined || dados.tempoPorPagina[url] !== undefined) return url;
  const conhecidas = new Set([...Object.keys(dados.porPagina), ...Object.keys(dados.tempoPorPagina)]);
  return conhecidas.size >= 200 ? "/outras" : url;
}

function aplicar(dados, body) {
  const urlBruta = String(body.url || "/").slice(0, 500);
  const url = chavePagina(dados, urlBruta.startsWith("/") ? urlBruta : "/");
  if (body.tipo === "permanencia") {
    const segundos = Math.min(3600, Math.max(0, Math.round(Number(body.segundos) || 0)));
    if (segundos > 0) {
      dados.tempoTotalSegundos += segundos;
      dados.permanencias += 1;
      const atual = dados.tempoPorPagina[url] || { segundos: 0, vezes: 0 };
      atual.segundos += segundos;
      atual.vezes += 1;
      dados.tempoPorPagina[url] = atual;
    }
  } else {
    dados.total += 1;
    dados.porPagina[url] = (dados.porPagina[url] || 0) + 1;
    if (body.origem !== "interno") {
      const origem = classificarOrigem(body.origem, body.referrer);
      dados.origens[origem] = (dados.origens[origem] || 0) + 1;
    }
  }
  return dados;
}

function resumo(dados, permanente) {
  const urls = new Set([...Object.keys(dados.porPagina), ...Object.keys(dados.tempoPorPagina)]);
  const paginas = [...urls].map((url) => {
    const tempo = dados.tempoPorPagina[url];
    return {
      url,
      visitas: dados.porPagina[url] || 0,
      tempoMedioSegundos: tempo && tempo.vezes ? Math.round(tempo.segundos / tempo.vezes) : 0,
    };
  });
  const porPermanencia = paginas
    .filter((p) => p.tempoMedioSegundos > 0)
    .sort((a, b) => b.tempoMedioSegundos - a.tempoMedioSegundos);
  const listaOrigens = Object.entries(dados.origens)
    .map(([origem, visitas]) => ({ origem, visitas }))
    .sort((a, b) => b.visitas - a.visitas);
  return {
    total: dados.total,
    desde: dados.desde,
    permanente: Boolean(permanente),
    porPagina: dados.porPagina,
    paginas,
    tempoTotalSegundos: dados.tempoTotalSegundos,
    permanencias: dados.permanencias,
    tempoMedioSegundos: dados.permanencias ? Math.round(dados.tempoTotalSegundos / dados.permanencias) : 0,
    paginaMaiorPermanencia: porPermanencia[0] || null,
    origens: listaOrigens,
    origemPrincipal: listaOrigens[0] || null,
  };
}



// Gravação em lote no Vercel Blob: visitas, permanência e origem acumulam
// em memória do processo e só são gravados a cada cerca de 10 eventos
// acumulados ou 15 minutos desde o primeiro pendente, em vez de gravar a
// cada visita. O formato salvo e os totais já gravados não mudam: ao gravar,
// o lote é somado aos dados atuais do Blob (com trava de etag).
const LOTE_VISITAS = 10;
const INTERVALO_GRAVACAO_MS = 15 * 60 * 1000;
let lotePendente = null;
let loteQtd = 0;
let loteDesde = 0;
let loteGravando = null;

function pendentes() {
  if (!lotePendente) {
    lotePendente = dadosVazios();
    loteQtd = 0;
  }
  return lotePendente;
}

function clonarDados(dados) {
  return normalizar(JSON.parse(JSON.stringify(dados)));
}

function somarDados(destino, delta) {
  destino.total += delta.total;
  destino.tempoTotalSegundos += delta.tempoTotalSegundos;
  destino.permanencias += delta.permanencias;
  for (const [url, visitas] of Object.entries(delta.porPagina)) {
    destino.porPagina[url] = (destino.porPagina[url] || 0) + visitas;
  }
  for (const [origem, visitas] of Object.entries(delta.origens)) {
    destino.origens[origem] = (destino.origens[origem] || 0) + visitas;
  }
  for (const [url, tempo] of Object.entries(delta.tempoPorPagina)) {
    const atual = destino.tempoPorPagina[url] || { segundos: 0, vezes: 0 };
    atual.segundos += tempo.segundos;
    atual.vezes += tempo.vezes;
    destino.tempoPorPagina[url] = atual;
  }
  return destino;
}

async function gravarPendentes() {
  if (loteGravando) return loteGravando;
  const qtd = loteQtd;
  if (!qtd) return undefined;
  const delta = pendentes();
  lotePendente = dadosVazios();
  loteQtd = 0;
  loteDesde = 0;
  let gravacao;
  gravacao = (async () => {
    try {
      for (let tentativa = 0; tentativa < 5; tentativa += 1) {
        const { dados, etag } = await lerDados();
        somarDados(dados, delta);
        try {
          await salvarDados(dados, etag);
          copiaMemoria = dados;
          return;
        } catch (erro) {
          if (!ehConflito(erro) || tentativa === 4) throw erro;
        }
      }
    } catch (erro) {
      // Se o Blob falhar, o lote volta para a memória e tenta de novo no
      // próximo evento, sem perder nem zerar os totais.
      somarDados(pendentes(), delta);
      loteQtd += qtd;
      if (!loteDesde) loteDesde = Date.now();
      throw erro;
    } finally {
      if (loteGravando === gravacao) loteGravando = null;
    }
  })();
  loteGravando = gravacao;
  return gravacao;
}

async function talvezGravarPendentes() {
  if (!loteQtd) return;
  const desde = loteDesde || Date.now();
  if (loteQtd >= LOTE_VISITAS || Date.now() - desde >= INTERVALO_GRAVACAO_MS) {
    await gravarPendentes();
  }
}

function agendarGravacao() {
  const temporizador = setTimeout(() => {
    talvezGravarPendentes().catch(() => undefined);
  }, INTERVALO_GRAVACAO_MS);
  if (temporizador && typeof temporizador.unref === "function") temporizador.unref();
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  let body = {};
  if (req.method === "POST") {
    body = req.body || {};
    if (typeof body === "string") {
      try { body = JSON.parse(body || "{}"); } catch (e) { body = {}; }
    }
    if (!body || typeof body !== "object") body = {};
  }
  if (req.method !== "POST") {
    try {
      await talvezGravarPendentes();
    } catch (erro) {
      console.error("contador de visitas: gravacao em lote falhou, lote mantido em memoria", erro);
    }
    try {
      const { dados } = await lerDados();
      copiaMemoria = dados;
      const combinado = somarDados(clonarDados(dados), pendentes());
      return res.status(200).json(resumo(combinado, true));
    } catch (erro) {
      const combinado = somarDados(clonarDados(copiaMemoria || dadosVazios()), pendentes());
      return res.status(200).json(resumo(combinado, false));
    }
  }
  let base = null;
  let permanente = true;
  try {
    const { dados } = await lerDados();
    base = dados;
    copiaMemoria = dados;
  } catch (erro) {
    permanente = false;
    base = copiaMemoria || null;
  }
  const delta = pendentes();
  if (!loteQtd) {
    loteDesde = Date.now();
    agendarGravacao();
  }
  aplicar(delta, body);
  loteQtd += 1;
  const combinado = somarDados(clonarDados(base || dadosVazios()), delta);
  try {
    await talvezGravarPendentes();
  } catch (erro) {
    console.error("contador de visitas: gravacao em lote falhou, lote mantido em memoria", erro);
  }
  return res.status(200).json(resumo(combinado, permanente));
};
