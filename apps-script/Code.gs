/**
 * Receptor de cadastros da landing de lançamento da Sprint.
 *
 * Proposito: receber o POST do formulario da landing (lista de lançamento)
 * e gravar uma linha na aba "Cadastros" da planilha
 * "Sprint — Lista de lançamento (cadastros da landing)".
 *
 * Dependencias: Google Apps Script vinculado a planilha (Extensoes > Apps Script)
 * e publicado como App da Web (acesso: "Qualquer pessoa").
 *
 * NOTA: a landing envia com `mode: "no-cors"` e corpo `text/plain`,
 * porque o Apps Script nao responde ao preflight CORS. Por isso o corpo
 * chega em `e.postData.contents` como JSON em texto.
 */

/** Nome da aba que recebe os cadastros. Deve bater com a planilha. */
var ABA_CADASTROS = 'Cadastros';

/**
 * Ordem das colunas da aba "Cadastros" (A..Q). Cada item e a chave
 * correspondente no JSON enviado pela landing.
 * Manter em sincronia com o cabecalho da planilha.
 */
var COLUNAS = [
  'dataHora', 'nome', 'whatsapp', 'email',
  'esporte', 'frequencia', 'distancia', 'usaHoje', 'cidade', 'proximaProva',
  'consentimento',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content',
  'pagina', 'dispositivo'
];

/** Tamanho maximo de cada campo, em caracteres. Evita lixo/abuso na planilha. */
var LIMITE_CAMPO = 300;

/**
 * Recebe o POST da landing e grava o cadastro.
 *
 * @param {GoogleAppsScript.Events.DoPost} e Evento do App da Web; o JSON vem em e.postData.contents.
 * @returns {GoogleAppsScript.Content.TextOutput} JSON {ok: true} ou {ok: false, erro: string}.
 * @throws Nada: erros sao capturados e devolvidos no JSON.
 * @example
 *   // Na landing:
 *   fetch(URL_DO_APP, { method: 'POST', mode: 'no-cors', body: JSON.stringify({ nome: 'Ana', ... }) });
 */
function doPost(e) {
  // SEGURANCA: o lock evita que dois envios simultaneos escrevam na mesma linha.
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var dados = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Honeypot: campo invisivel na landing; se veio preenchido, e robo.
    if (dados.website) return responder_({ ok: true });

    if (!dados.nome || !dados.email || !dados.whatsapp) {
      return responder_({ ok: false, erro: 'Campos obrigatorios ausentes' });
    }

    dados.dataHora = new Date();
    var linha = COLUNAS.map(function (chave) {
      var v = dados[chave];
      if (v instanceof Date) return v;
      return limpar_(v);
    });

    SpreadsheetApp.getActive().getSheetByName(ABA_CADASTROS).appendRow(linha);
    return responder_({ ok: true });
  } catch (err) {
    return responder_({ ok: false, erro: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Responde a GET so para conferir no navegador que o App da Web esta no ar.
 *
 * @returns {GoogleAppsScript.Content.TextOutput} JSON {ok: true, servico: string}.
 */
function doGet() {
  return responder_({ ok: true, servico: 'sprint-lista-lancamento' });
}

/**
 * Normaliza um valor para gravar na planilha.
 *
 * SEGURANCA: valores que comecam com = + - @ sao prefixados com apostrofo
 * para impedir injecao de formula (CSV/formula injection) na planilha.
 *
 * @param {*} v Valor recebido (string, array ou vazio).
 * @returns {string} Texto limpo, cortado em LIMITE_CAMPO caracteres.
 * @example limpar_(['Corrida', 'Ciclismo']) // => "Corrida, Ciclismo"
 */
function limpar_(v) {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) v = v.join(', ');
  var s = String(v).trim().slice(0, LIMITE_CAMPO);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

/**
 * Monta a resposta JSON do App da Web.
 *
 * @param {Object} obj Objeto a serializar.
 * @returns {GoogleAppsScript.Content.TextOutput} Saida com MIME JSON.
 */
function responder_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
