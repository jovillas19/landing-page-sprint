/**
 * Sprint® — comportamento da landing de lançamento.
 *
 * Responsabilidades:
 *  - Validar os 3 campos obrigatorios (nome, WhatsApp, e-mail) e o contador 0/3.
 *  - Controlar os "chips" das perguntas opcionais (escolha unica ou multipla).
 *  - Enviar o cadastro para o Google Apps Script, que grava na planilha.
 *  - Guardar UTMs da URL para saber de onde veio cada cadastro.
 *
 * Dependencias: nenhuma (JS puro). Backend: apps-script/Code.gs publicado como App da Web.
 */
(function () {
  'use strict';

  /**
   * URL do App da Web do Google Apps Script (termina em /exec).
   * Gerada em "Implantar > Nova implantacao". Se o script for reimplantado como
   * NOVA implantacao a URL muda; use "Gerenciar implantacoes > Nova versao" para mante-la.
   * Se ficar vazia, o envio e simulado (modo teste) e nada vai para a planilha.
   */
  var URL_PLANILHA = 'https://script.google.com/macros/s/AKfycbzHSan27u4YSQqr4DGxVcqTqQzecUhAKE5P8k7-fczfmIJgv4x9RBW96OFpYBMrfDga/exec';

  /**
   * Tempo maximo (ms) que o botao fica em "Enviando…" antes de mostrar o sucesso.
   * 1500 ms: suficiente para detectar falha de rede imediata sem parecer travado.
   */
  var ESPERA_MAX_MS = 1500;

  /** Parametros de campanha lidos da URL e repassados para a planilha. */
  var UTM_CHAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];

  var form = document.getElementById('form-lista');
  var btn = document.getElementById('btn-enviar');
  var contador = document.getElementById('contador');
  var erro = document.getElementById('form-erro');
  var ok = document.getElementById('form-ok');
  var obrigatorios = ['nome', 'whatsapp', 'email'].map(function (n) { return form.elements[n]; });

  /* ---------- Nav fica solida depois do hero ---------- */
  var nav = document.querySelector('.nav');
  function atualizarNav() { nav.classList.toggle('is-solid', window.scrollY > window.innerHeight * 0.6); }
  window.addEventListener('scroll', atualizarNav, { passive: true });
  atualizarNav();

  /* ---------- Validacao ---------- */

  /**
   * Diz se um campo obrigatorio esta valido.
   *
   * @param {HTMLInputElement} input Campo nome, whatsapp ou email.
   * @returns {boolean} true se o valor e aceitavel.
   * @example valido(form.elements.whatsapp) // "(11) 98888-7777" => true
   */
  function valido(input) {
    var v = input.value.trim();
    if (input.name === 'nome') return v.length >= 2;
    // WhatsApp: DDD + numero = 10 ou 11 digitos (aceita +55 na frente).
    if (input.name === 'whatsapp') {
      var d = v.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
      return d.length === 10 || d.length === 11;
    }
    if (input.name === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    return true;
  }

  /**
   * Aplica mascara (11) 98888-7777 enquanto a pessoa digita o WhatsApp.
   *
   * @param {string} v Valor bruto digitado.
   * @returns {string} Valor formatado.
   */
  function mascaraTel(v) {
    var d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d.length ? '(' + d : '';
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }

  /** Atualiza o ✓ de cada campo, o contador 0/3 e libera o botao. */
  function atualizarEstado() {
    var n = 0;
    obrigatorios.forEach(function (input) {
      var bom = valido(input);
      input.closest('.field').classList.toggle('is-ok', bom);
      if (bom) {
        n++;
        input.closest('.field').classList.remove('is-bad');
      }
    });
    contador.textContent = n + '/3';
    btn.disabled = n < 3;
  }

  obrigatorios.forEach(function (input) {
    input.addEventListener('input', function () {
      if (input.name === 'whatsapp') input.value = mascaraTel(input.value);
      atualizarEstado();
    });
    // So marca erro ao sair do campo, para nao "brigar" com quem ainda esta digitando.
    input.addEventListener('blur', function () {
      if (input.value.trim() && !valido(input)) input.closest('.field').classList.add('is-bad');
    });
  });

  /* ---------- Chips das perguntas opcionais ---------- */
  document.querySelectorAll('.chips').forEach(function (grupo) {
    var multi = grupo.hasAttribute('data-multi');
    grupo.setAttribute('role', 'group');
    grupo.querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        var ativo = b.getAttribute('aria-pressed') === 'true';
        // Escolha unica: clicar num chip desmarca os outros; clicar de novo desmarca ele.
        if (!multi) grupo.querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', String(!ativo));
      });
    });
  });

  /**
   * Le os chips marcados de um grupo.
   *
   * @param {string} nome Valor de data-name do grupo (ex.: "esporte").
   * @returns {string} Opcoes marcadas separadas por virgula, ou "".
   */
  function lerChips(nome) {
    var grupo = form.querySelector('.chips[data-name="' + nome + '"]');
    return Array.prototype.map.call(
      grupo.querySelectorAll('button[aria-pressed="true"]'),
      function (b) { return b.textContent.trim(); }
    ).join(', ');
  }

  /* ---------- UTMs ---------- */

  /**
   * Captura UTMs da URL e guarda na sessao, para nao perder se a pessoa
   * navegar pelas ancoras antes de enviar.
   *
   * @returns {Object<string,string>} Mapa utm_* -> valor.
   */
  function lerUtms() {
    var params = new URLSearchParams(window.location.search);
    var salvo = {};
    try { salvo = JSON.parse(sessionStorage.getItem('sprint_utm') || '{}'); } catch (e) { /* sessao indisponivel */ }
    UTM_CHAVES.forEach(function (k) { if (params.get(k)) salvo[k] = params.get(k); });
    try { sessionStorage.setItem('sprint_utm', JSON.stringify(salvo)); } catch (e) { /* ignora */ }
    return salvo;
  }
  var utms = lerUtms();

  /* ---------- Envio ---------- */

  /**
   * Monta o objeto enviado ao Apps Script. As chaves batem com COLUNAS em Code.gs.
   *
   * @returns {Object} Cadastro completo.
   */
  function montarDados() {
    var f = form.elements;
    var dados = {
      nome: f.nome.value.trim(),
      whatsapp: f.whatsapp.value.trim(),
      email: f.email.value.trim().toLowerCase(),
      esporte: lerChips('esporte'),
      frequencia: lerChips('frequencia'),
      distancia: lerChips('distancia'),
      usaHoje: lerChips('usaHoje'),
      cidade: f.cidade.value.trim(),
      proximaProva: f.proximaProva.value.trim(),
      consentimento: 'Sim',
      pagina: window.location.href.split('?')[0],
      dispositivo: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'Celular' : 'Computador',
      website: f.website.value // honeypot
    };
    UTM_CHAVES.forEach(function (k) { dados[k] = utms[k] || ''; });
    return dados;
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    erro.hidden = true;

    var invalidos = obrigatorios.filter(function (i) { return !valido(i); });
    if (invalidos.length) {
      invalidos.forEach(function (i) { i.closest('.field').classList.add('is-bad'); });
      invalidos[0].focus();
      return;
    }

    var dados = montarDados();
    btn.classList.add('is-loading');
    btn.firstElementChild.textContent = 'Enviando…';

    var envio;
    if (!URL_PLANILHA) {
      // Modo teste: sem URL configurada, so registra no console.
      console.info('[Sprint] Modo teste — cadastro NAO enviado à planilha:', dados);
      envio = new Promise(function (r) { setTimeout(r, 500); });
    } else {
      // NOTA: "no-cors" + text/plain porque o Apps Script nao responde ao preflight CORS.
      // A resposta fica opaca; se a rede falhar, o fetch rejeita e mostramos erro.
      // keepalive: o envio termina mesmo se a pessoa fechar a aba logo apos o sucesso.
      var requisicao = fetch(URL_PLANILHA, {
        method: 'POST',
        mode: 'no-cors',
        keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(dados)
      });
      // O Apps Script costuma levar 5–10 s (execucao + redirect). Para nao deixar a pessoa
      // esperando, mostramos sucesso apos ESPERA_MAX_MS; falhas de rede rapidas
      // (ex.: offline) ainda rejeitam antes disso e caem no erro.
      envio = Promise.race([requisicao, new Promise(function (r) { setTimeout(r, ESPERA_MAX_MS); })]);
    }

    envio.then(function () {
      ok.hidden = false;
      form.querySelectorAll('input, button').forEach(function (el) { el.disabled = true; });
      ok.querySelector('.subheading').setAttribute('tabindex', '-1');
      ok.querySelector('.subheading').focus();
    }).catch(function () {
      erro.textContent = 'Não deu pra enviar agora. Confere a conexão e tenta de novo.';
      erro.hidden = false;
      btn.classList.remove('is-loading');
      btn.firstElementChild.textContent = 'Quero ser avisado';
    });
  });

  atualizarEstado();
})();
