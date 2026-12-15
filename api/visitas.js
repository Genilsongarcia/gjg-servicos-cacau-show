// Contador de visitas do site local (mesmo modelo do Portal).
// Conta em memória da função: reinicia quando a função "esfria".
let total = 0;
const porPagina = {};

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST') {
    total += 1;
    const url = (req.body && req.body.url) || '';
    if (url) porPagina[url] = (porPagina[url] || 0) + 1;
  }
  res.status(200).json({ total, porPagina });
};
