/* ==========================================================================
   Manoel Lanches — carrinho e pedido pelo WhatsApp
   - "Adicionar" nos cartões do cardápio (itens com tamanho/adicionais abrem
     uma janela de opções)
   - carrinho com quantidades, observações, total e envio pelo WhatsApp
   - fica salvo no navegador (localStorage) se a pessoa sair e voltar
   ========================================================================== */
(function () {
  "use strict";

  var M = window.Manoel;
  var MENU = window.MANOEL_MENU || { products: [] };
  var CFG = window.MANOEL_CONFIG || {};
  if (!M) return;

  var doc = document;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var preco = M.preco;
  var CHAVE = "manoel_carrinho_v1";

  var produtos = {};
  (MENU.products || []).forEach(function (p) { if (p && p.id) produtos[p.id] = p; });
  if (!Object.keys(produtos).length) return; // sem cardápio, sem carrinho

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- Estado ---------- */
  var estado = { itens: [], nome: "", obs: "" };
  try {
    var salvo = JSON.parse(localStorage.getItem(CHAVE) || "null");
    if (salvo && Array.isArray(salvo.itens)) {
      estado = salvo;
      // descarta itens que saíram do cardápio
      estado.itens = estado.itens.filter(function (i) { return produtos[i.id] && produtos[i.id].available !== false && i.qty > 0; });
    }
  } catch (e) { /* navegador sem localStorage: segue só na memória */ }

  function salvar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* ignora */ }
  }

  /** Preço base do produto (considera tamanho e promoção). */
  function precoBase(p, tamanho) {
    if (Array.isArray(p.sizes) && p.sizes.length) {
      var t = p.sizes.filter(function (s) { return s.label === tamanho; })[0] || p.sizes[0];
      return Number(t.price) || 0;
    }
    if (p.promo && p.promo.price != null) return Number(p.promo.price) || 0;
    return Number(p.price) || 0;
  }
  function precoUnit(item) {
    var p = produtos[item.id];
    var extras = (p.extras || []).filter(function (x) { return (item.extras || []).indexOf(x.name) >= 0; });
    return precoBase(p, item.size) + extras.reduce(function (s, x) { return s + (Number(x.price) || 0); }, 0);
  }
  function totais() {
    var qtd = 0, total = 0;
    estado.itens.forEach(function (i) { qtd += i.qty; total += precoUnit(i) * i.qty; });
    return { qtd: qtd, total: total };
  }

  function adicionar(item) {
    item.extras = (item.extras || []).slice().sort();
    item.note = (item.note || "").trim();
    item.key = [item.id, item.size || "", item.extras.join("+"), item.note].join("|");
    var igual = estado.itens.filter(function (i) { return i.key === item.key; })[0];
    if (igual) igual.qty += item.qty; else estado.itens.push(item);
    salvar();
    atualizar();
    var p = produtos[item.id];
    avisar(item.qty + "x " + p.name + (item.size ? " (" + item.size + ")" : "") + " no carrinho");
    pulsar();
  }

  /* ---------- Elementos fixos ---------- */
  var ICON_SACOLA = '<svg class="ic" aria-hidden="true"><use href="#i-bag"/></svg>';

  // botão do cabeçalho
  var btnTopo = doc.createElement("button");
  btnTopo.type = "button";
  btnTopo.className = "carrinho-btn";
  btnTopo.setAttribute("data-abrir-carrinho", "");
  btnTopo.innerHTML = ICON_SACOLA + '<span class="carrinho-btn__qtd" data-qtd hidden>0</span><span class="sr-only" data-carrinho-rotulo>Carrinho vazio</span>';
  var menuBtn = $("[data-menu-btn]");
  menuBtn.parentNode.insertBefore(btnTopo, menuBtn);

  // barra inferior
  var barra = doc.createElement("div");
  barra.className = "barra-carrinho";
  barra.hidden = true;
  barra.innerHTML =
    '<button type="button" class="barra-carrinho__btn" data-abrir-carrinho>' +
      '<span class="barra-carrinho__qtd" data-qtd>0</span>' +
      '<span class="barra-carrinho__txt">Ver carrinho</span>' +
      '<strong class="barra-carrinho__total" data-total>R$ 0,00</strong>' +
    "</button>";
  doc.body.appendChild(barra);

  // aviso rápido (toast)
  var toast = doc.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  doc.body.appendChild(toast);
  var toastTimer;
  function avisar(txt) {
    toast.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>' + esc(txt);
    toast.classList.add("is-visivel");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("is-visivel"); }, 2200);
  }
  function pulsar() {
    [btnTopo, barra].forEach(function (el) {
      el.classList.remove("is-pulso"); void el.offsetWidth; el.classList.add("is-pulso");
    });
  }

  /* ---------- Janelas (opções e carrinho) ---------- */
  var ultimoFoco = null;
  function criarPainel(classe, rotulo) {
    var fundo = doc.createElement("div");
    fundo.className = "painel-fundo " + classe;
    fundo.hidden = true;
    fundo.innerHTML = '<div class="painel" role="dialog" aria-modal="true" aria-label="' + esc(rotulo) + '" tabindex="-1"></div>';
    doc.body.appendChild(fundo);
    fundo.addEventListener("mousedown", function (e) { if (e.target === fundo) fechar(fundo); });
    return fundo;
  }
  function abrir(fundo) {
    ultimoFoco = doc.activeElement;
    fundo.hidden = false;
    doc.body.classList.add("painel-aberto");
    requestAnimationFrame(function () {
      fundo.classList.add("is-aberto");
      var alvo = $("[data-foco]", fundo) || $(".painel", fundo);
      alvo.focus({ preventScroll: true });
    });
  }
  function fechar(fundo) {
    fundo.classList.remove("is-aberto");
    setTimeout(function () {
      fundo.hidden = true;
      if (!$(".painel-fundo.is-aberto")) doc.body.classList.remove("painel-aberto");
    }, 250);
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus({ preventScroll: true });
  }
  doc.addEventListener("keydown", function (e) {
    var aberto = $$(".painel-fundo.is-aberto").pop();
    if (!aberto) return;
    if (e.key === "Escape") { e.preventDefault(); fechar(aberto); return; }
    if (e.key === "Tab") { // mantém o foco dentro da janela
      var focaveis = $$('button:not([disabled]), a[href], input, textarea, select', aberto).filter(function (el) { return el.offsetParent !== null; });
      if (!focaveis.length) return;
      var primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
      if (e.shiftKey && doc.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && doc.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }
  });

  /* ---------- Janela de opções do produto ---------- */
  var jOpcoes = criarPainel("painel-opcoes", "Escolha as opções");
  var opcoesAtual = null;

  function abrirOpcoes(p) {
    var temTam = Array.isArray(p.sizes) && p.sizes.length;
    var extras = p.extras || [];
    opcoesAtual = { p: p, qty: 1 };
    var painel = $(".painel", jOpcoes);
    painel.setAttribute("aria-label", "Opções de " + p.name);
    painel.innerHTML =
      '<button type="button" class="painel__fechar" data-fechar aria-label="Fechar"><svg class="ic" aria-hidden="true"><use href="#i-close"/></svg></button>' +
      (p.image ? '<figure class="opcoes__foto"><img src="' + esc(p.image) + '" alt="" width="640" height="480"></figure>' : "") +
      '<div class="opcoes__corpo">' +
        '<h2 class="opcoes__nome">' + esc(p.name) + "</h2>" +
        (p.description ? '<p class="opcoes__desc">' + esc(p.description) + "</p>" : "") +
        (temTam
          ? '<fieldset class="opcoes__grupo"><legend>Tamanho <span class="opcoes__obrig">obrigatório</span></legend>' +
            p.sizes.map(function (t, i) {
              return '<label class="opcao"><input type="radio" name="tamanho" value="' + esc(t.label) + '"' + (i === 0 ? " checked" : "") + '><span class="opcao__nome">' + esc(t.label) + '</span><span class="opcao__preco">' + preco(t.price) + "</span></label>";
            }).join("") + "</fieldset>"
          : "") +
        (extras.length
          ? '<fieldset class="opcoes__grupo"><legend>Adicionais <span class="opcoes__opc">opcional</span></legend>' +
            extras.map(function (x) {
              return '<label class="opcao"><input type="checkbox" name="extra" value="' + esc(x.name) + '"><span class="opcao__nome">' + esc(x.name) + '</span><span class="opcao__preco">+ ' + preco(x.price) + "</span></label>";
            }).join("") + "</fieldset>"
          : "") +
        '<label class="campo"><span>Alguma observação?</span><textarea name="obs" rows="2" maxlength="140" placeholder="Ex.: sem cebola, bem passado"></textarea></label>' +
      "</div>" +
      '<div class="opcoes__rodape">' +
        '<div class="qtd" role="group" aria-label="Quantidade">' +
          '<button type="button" data-qtd-menos aria-label="Diminuir quantidade"><svg class="ic" aria-hidden="true"><use href="#i-minus"/></svg></button>' +
          '<output data-qtd-valor aria-live="polite">1</output>' +
          '<button type="button" data-qtd-mais aria-label="Aumentar quantidade"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg></button>' +
        "</div>" +
        '<button type="button" class="btn btn--wa opcoes__add" data-confirmar data-foco><span>Adicionar</span><strong data-opcoes-total></strong></button>' +
      "</div>";
    recalcOpcoes();
    abrir(jOpcoes);
  }
  function lerOpcoes() {
    var tam = $('input[name="tamanho"]:checked', jOpcoes);
    return {
      id: opcoesAtual.p.id,
      size: tam ? tam.value : "",
      extras: $$('input[name="extra"]:checked', jOpcoes).map(function (c) { return c.value; }),
      note: ($('textarea[name="obs"]', jOpcoes) || {}).value || "",
      qty: opcoesAtual.qty
    };
  }
  function recalcOpcoes() {
    var it = lerOpcoes();
    $("[data-qtd-valor]", jOpcoes).textContent = it.qty;
    $("[data-qtd-menos]", jOpcoes).disabled = it.qty <= 1;
    $("[data-opcoes-total]", jOpcoes).textContent = preco(precoUnit(it) * it.qty);
  }
  jOpcoes.addEventListener("change", recalcOpcoes);
  jOpcoes.addEventListener("click", function (e) {
    if (e.target.closest("[data-fechar]")) return fechar(jOpcoes);
    if (e.target.closest("[data-qtd-menos]")) { opcoesAtual.qty = Math.max(1, opcoesAtual.qty - 1); return recalcOpcoes(); }
    if (e.target.closest("[data-qtd-mais]")) { opcoesAtual.qty = Math.min(50, opcoesAtual.qty + 1); return recalcOpcoes(); }
    if (e.target.closest("[data-confirmar]")) {
      adicionar(lerOpcoes());
      fechar(jOpcoes);
    }
  });

  /* ---------- Carrinho ---------- */
  var RECEBER = Array.isArray(CFG.services) && CFG.services.length ? CFG.services : ["Entrega", "Retirada no local"];
  var PAGAR = Array.isArray(CFG.payments) && CFG.payments.length ? CFG.payments : ["Pix", "Dinheiro", "Cartão de crédito", "Cartão de débito"];
  var CAMPOS = ["nome", "telefone", "tipo", "rua", "numero", "bairro", "complemento", "referencia", "pagamento", "troco", "obs"];
  function campo(nome, rotulo, controle, classe) {
    return '<label class="campo ' + (classe || "") + '" data-campo="' + nome + '"><span>' + rotulo + "</span>" + controle +
      '<em class="form__erro" data-erro="' + nome + '"></em></label>';
  }
  function ehEntrega(tipo) { return /entrega/i.test(tipo || "") && !/retir/i.test(tipo || ""); }
  function ehDinheiro(pg) { return /dinheiro/i.test(pg || ""); }
  estado.cliente = estado.cliente || { nome: estado.nome || "", obs: estado.obs || "" };

  var jCarrinho = criarPainel("painel-carrinho", "Seu carrinho");
  $(".painel", jCarrinho).innerHTML =
    '<header class="carrinho__topo">' +
      '<h2 class="carrinho__titulo">Seu pedido</h2>' +
      '<button type="button" class="painel__fechar" data-fechar aria-label="Fechar carrinho" data-foco><svg class="ic" aria-hidden="true"><use href="#i-close"/></svg></button>' +
    "</header>" +
    '<div class="carrinho__corpo">' +
      '<ul class="carrinho__lista" data-lista></ul>' +
      '<div class="carrinho__vazio" data-vazio>' +
        '<img src="img/logo-192.png" alt="" width="88" height="88">' +
        "<p><strong>Seu carrinho está vazio</strong></p>" +
        "<p>Escolha seus lanches, pizzas e pastéis no cardápio.</p>" +
        '<button type="button" class="btn btn--vinho" data-ir-cardapio>Ver cardápio</button>' +
      "</div>" +
      '<form class="carrinho__dados" data-dados novalidate>' +
        '<h3 class="form__titulo">Seus dados</h3>' +
        campo("nome", "Nome <b class=\"form__obrig\">*</b>", '<input type="text" name="nome" autocomplete="name" maxlength="60" required placeholder="Seu nome">') +
        campo("telefone", "Telefone / WhatsApp <b class=\"form__obrig\">*</b>", '<input type="tel" name="telefone" autocomplete="tel-national" inputmode="tel" maxlength="16" required placeholder="(22) 99999-9999">') +
        '<fieldset class="form__grupo" data-grupo="tipo"><legend>Como prefere receber? <span class="form__obrig">*</span></legend>' +
          '<div class="escolhas">' + RECEBER.map(function (r) {
            return '<label class="escolha"><input type="radio" name="tipo" value="' + esc(r) + '" required><span>' + esc(r) + "</span></label>";
          }).join("") + "</div>" +
          '<p class="form__erro" data-erro="tipo"></p>' +
        "</fieldset>" +
        '<div class="form__endereco" data-endereco hidden>' +
          '<div class="form__linha">' +
            campo("rua", "Rua <b class=\"form__obrig\">*</b>", '<input type="text" name="rua" autocomplete="address-line1" maxlength="80" placeholder="Nome da rua">') +
            campo("numero", "Número <b class=\"form__obrig\">*</b>", '<input type="text" name="numero" inputmode="numeric" maxlength="10" placeholder="Nº">', "campo--num") +
          "</div>" +
          campo("bairro", "Bairro <b class=\"form__obrig\">*</b>", '<input type="text" name="bairro" autocomplete="address-level3" maxlength="60" placeholder="Bairro">') +
          campo("complemento", "Complemento <small>(opcional)</small>", '<input type="text" name="complemento" autocomplete="address-line2" maxlength="60" placeholder="Apto, casa, bloco...">') +
          campo("referencia", "Ponto de referência <small>(opcional)</small>", '<input type="text" name="referencia" maxlength="80" placeholder="Perto de...">') +
        "</div>" +
        '<fieldset class="form__grupo" data-grupo="pagamento"><legend>Forma de pagamento <span class="form__obrig">*</span></legend>' +
          '<div class="escolhas escolhas--2">' + PAGAR.map(function (r) {
            return '<label class="escolha"><input type="radio" name="pagamento" value="' + esc(r) + '" required><span>' + esc(r) + "</span></label>";
          }).join("") + "</div>" +
          '<p class="form__erro" data-erro="pagamento"></p>' +
        "</fieldset>" +
        '<div data-troco hidden>' +
          campo("troco", "Troco para quanto? <small>(opcional)</small>", '<input type="text" name="troco" inputmode="decimal" maxlength="10" placeholder="Ex.: 100">') +
        "</div>" +
        campo("obs", "Observações do pedido <small>(opcional)</small>", '<textarea name="obs" rows="2" maxlength="300" placeholder="Algo que a loja precisa saber?"></textarea>') +
      "</form>" +
      "</div>" +
    "</div>" +
    '<footer class="carrinho__rodape" data-rodape>' +
      '<div class="carrinho__total"><span>Total</span><strong data-total>R$ 0,00</strong></div>' +
      '<p class="carrinho__nota">A taxa de entrega, se houver, é confirmada pela loja no WhatsApp.</p>' +
      '<button type="button" class="btn btn--wa btn--lg carrinho__enviar" data-enviar><svg class="ic" aria-hidden="true"><use href="#i-wa"/></svg><span>Enviar pedido pelo WhatsApp</span></button>' +
      '<button type="button" class="carrinho__limpar" data-limpar>Esvaziar carrinho</button>' +
    "</footer>";

  var form = $("[data-dados]", jCarrinho);
  var cli = estado.cliente;
  CAMPOS.forEach(function (n) {
    var els = form.elements[n];
    if (!els || cli[n] == null) return;
    if (els.length && els[0] && els[0].type === "radio") { $$('input[name="' + n + '"]', form).forEach(function (r) { r.checked = r.value === cli[n]; }); }
    else els.value = cli[n];
  });
  function mascaraFone(v) {
    var d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d.length ? "(" + d : "";
    if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    if (d.length <= 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
    return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
  }
  function condicionais() {
    var tipo = cli.tipo, pg = cli.pagamento;
    $("[data-endereco]", form).hidden = !ehEntrega(tipo);
    $("[data-troco]", form).hidden = !ehDinheiro(pg);
  }
  function lerForm() {
    CAMPOS.forEach(function (n) {
      var el = form.elements[n];
      if (!el) return;
      if (el.length && el[0] && el[0].type === "radio") { var c = $('input[name="' + n + '"]:checked', form); cli[n] = c ? c.value : ""; }
      else cli[n] = el.value;
    });
  }
  form.addEventListener("input", function (e) {
    if (e.target.name === "telefone") e.target.value = mascaraFone(e.target.value);
    lerForm(); condicionais(); salvar();
    if (e.target.name) limparErro(e.target.name);
  });
  form.addEventListener("change", function (e) { lerForm(); condicionais(); salvar(); if (e.target.name) limparErro(e.target.name); });
  form.addEventListener("submit", function (e) { e.preventDefault(); enviar(); });
  condicionais();

  function erro(nome, msg) {
    var box = $('[data-erro="' + nome + '"]', form);
    if (box) box.textContent = msg;
    var alvo = $('[name="' + nome + '"]', form);
    $$('[name="' + nome + '"]', form).forEach(function (el) { el.setAttribute("aria-invalid", "true"); if (box) { box.id = "erro-" + nome; el.setAttribute("aria-describedby", box.id); } });
    var wrap = $('[data-campo="' + nome + '"], [data-grupo="' + nome + '"]', form);
    if (wrap) wrap.classList.add("tem-erro");
    return alvo;
  }
  function limparErro(nome) {
    var box = $('[data-erro="' + nome + '"]', form);
    if (box) box.textContent = "";
    $$('[name="' + nome + '"]', form).forEach(function (el) { el.removeAttribute("aria-invalid"); });
    var wrap = $('[data-campo="' + nome + '"], [data-grupo="' + nome + '"]', form);
    if (wrap) wrap.classList.remove("tem-erro");
  }
  function validar() {
    CAMPOS.forEach(limparErro);
    var primeiro = null;
    function f(n, m) { var a = erro(n, m); if (!primeiro) primeiro = a; }
    if (!(cli.nome || "").trim()) f("nome", "Informe seu nome.");
    var dig = (cli.telefone || "").replace(/\D/g, "");
    if (dig.length < 10) f("telefone", "Informe um telefone com DDD.");
    if (!cli.tipo) f("tipo", "Escolha entrega ou retirada.");
    if (ehEntrega(cli.tipo)) {
      if (!(cli.rua || "").trim()) f("rua", "Informe a rua.");
      if (!(cli.numero || "").trim()) f("numero", "Informe o número.");
      if (!(cli.bairro || "").trim()) f("bairro", "Informe o bairro.");
    }
    if (!cli.pagamento) f("pagamento", "Escolha a forma de pagamento.");
    if (ehDinheiro(cli.pagamento) && (cli.troco || "").trim()) {
      var v = parseFloat(cli.troco.replace(/[^\d,.]/g, "").replace(",", "."));
      if (!(v > 0)) f("troco", "Digite só o valor, ex.: 100.");
      else if (v < totais().total) f("troco", "O troco precisa ser maior que o total (" + preco(totais().total) + ").");
    }
    if (primeiro) {
      primeiro.scrollIntoView({ behavior: "smooth", block: "center" });
      primeiro.focus({ preventScroll: true });
      avisar("Confira os campos destacados");
      return false;
    }
    return true;
  }
  function enviar() {
    lerForm();
    if (!validar()) return;
    window.open(M.waLink(mensagemPedido()), "_blank", "noopener");
  }

  function desenharLista() {
    var lista = $("[data-lista]", jCarrinho);
    lista.innerHTML = estado.itens.map(function (i, idx) {
      var p = produtos[i.id];
      var det = [];
      if (i.size) det.push(esc(i.size));
      if (i.extras && i.extras.length) det.push("+ " + i.extras.map(esc).join(", "));
      return '<li class="item">' +
        '<div class="item__foto">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" width="72" height="72" loading="lazy">' : '<img src="img/logo-192.png" alt="" width="72" height="72">') + "</div>" +
        '<div class="item__info">' +
          '<p class="item__nome">' + esc(p.name) + "</p>" +
          (det.length ? '<p class="item__det">' + det.join(" · ") + "</p>" : "") +
          (i.note ? '<p class="item__det">Obs.: ' + esc(i.note) + "</p>" : "") +
          '<p class="item__preco">' + preco(precoUnit(i) * i.qty) + (i.qty > 1 ? ' <small>(' + preco(precoUnit(i)) + " cada)</small>" : "") + "</p>" +
        "</div>" +
        '<div class="item__acoes">' +
          '<div class="qtd qtd--sm" role="group" aria-label="Quantidade de ' + esc(p.name) + '">' +
            '<button type="button" data-menos="' + idx + '" aria-label="' + (i.qty > 1 ? "Diminuir" : "Remover") + " " + esc(p.name) + '"><svg class="ic" aria-hidden="true"><use href="' + (i.qty > 1 ? "#i-minus" : "#i-trash") + '"/></svg></button>' +
            "<output>" + i.qty + "</output>" +
            '<button type="button" data-mais="' + idx + '" aria-label="Aumentar ' + esc(p.name) + '"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg></button>' +
          "</div>" +
        "</div>" +
      "</li>";
    }).join("");
  }

  function atualizar() {
    var t = totais();
    $$("[data-qtd]").forEach(function (el) { el.textContent = t.qtd; el.hidden = t.qtd === 0; });
    $$("[data-total]").forEach(function (el) { el.textContent = preco(t.total); });
    $("[data-carrinho-rotulo]").textContent = t.qtd ? "Carrinho: " + t.qtd + (t.qtd > 1 ? " itens" : " item") + ", " + preco(t.total) : "Carrinho vazio";
    btnTopo.setAttribute("aria-label", t.qtd ? "Abrir carrinho, " + t.qtd + (t.qtd > 1 ? " itens" : " item") : "Abrir carrinho (vazio)");
    barra.hidden = t.qtd === 0;
    doc.body.classList.toggle("tem-carrinho", t.qtd > 0);
    var vazio = t.qtd === 0;
    $("[data-vazio]", jCarrinho).hidden = !vazio;
    $("[data-dados]", jCarrinho).hidden = vazio;
    $("[data-rodape]", jCarrinho).hidden = vazio;
    desenharLista();
  }

  jCarrinho.addEventListener("click", function (e) {
    var b;
    if (e.target.closest("[data-fechar]")) return fechar(jCarrinho);
    if ((b = e.target.closest("[data-mais]"))) {
      var it = estado.itens[+b.getAttribute("data-mais")];
      it.qty = Math.min(50, it.qty + 1); salvar(); atualizar();
      var m = $('[data-mais="' + b.getAttribute("data-mais") + '"]', jCarrinho); if (m) m.focus();
      return;
    }
    if ((b = e.target.closest("[data-menos]"))) {
      var idx = +b.getAttribute("data-menos");
      var item = estado.itens[idx];
      item.qty -= 1;
      if (item.qty <= 0) { estado.itens.splice(idx, 1); avisar(produtos[item.id].name + " removido"); }
      salvar(); atualizar();
      var f = $('[data-menos="' + idx + '"]', jCarrinho) || $("[data-fechar]", jCarrinho); if (f) f.focus();
      return;
    }
    if (e.target.closest("[data-limpar]")) {
      estado.itens = []; salvar(); atualizar(); avisar("Carrinho esvaziado");
      $("[data-fechar]", jCarrinho).focus();
      return;
    }
    if (e.target.closest("[data-ir-cardapio]")) {
      fechar(jCarrinho);
      var c = $("#cardapio"); if (c) c.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (e.target.closest("[data-enviar]")) enviar();
  });

  /** Texto do pedido que vai para o WhatsApp. */
  function mensagemPedido() {
    var linhas = ["*Pedido - " + (CFG.name || "Manoel Lanches") + "*", ""];
    estado.itens.forEach(function (i) {
      var p = produtos[i.id];
      linhas.push(i.qty + "x " + p.name + (i.size ? " (" + i.size + ")" : "") + " - " + preco(precoUnit(i) * i.qty));
      if (i.extras && i.extras.length) linhas.push("   Adicionais: " + i.extras.join(", "));
      if (i.note) linhas.push("   Obs.: " + i.note);
    });
    linhas.push("", "*Total: " + preco(totais().total) + "*");
    var c = estado.cliente || {};
    var t = function (v) { return (v || "").trim(); };
    linhas.push("", "*Cliente*", "Nome: " + t(c.nome), "Telefone: " + t(c.telefone));
    if (ehEntrega(c.tipo)) {
      linhas.push("", "*" + c.tipo + "*", t(c.rua) + ", " + t(c.numero) + " - " + t(c.bairro));
      if (t(c.complemento)) linhas.push("Complemento: " + t(c.complemento));
      if (t(c.referencia)) linhas.push("Referência: " + t(c.referencia));
    } else if (c.tipo) {
      linhas.push("", "*" + c.tipo + "*");
    }
    var pg = "*Pagamento:* " + (c.pagamento || "");
    if (ehDinheiro(c.pagamento)) {
      var v = parseFloat((c.troco || "").replace(/[^\d,.]/g, "").replace(",", "."));
      pg += v > 0 ? " (troco para " + preco(v) + ")" : " (sem troco)";
    }
    linhas.push("", pg);
    if (t(c.obs)) linhas.push("", "Observações: " + t(c.obs));
    if (ehEntrega(c.tipo)) linhas.push("", "Taxa de entrega a confirmar pela loja.");
    linhas.push("", "Pedido feito pelo site.");
    return linhas.join("\n");
  }
  M.mensagemPedido = mensagemPedido;

  /* ---------- Ligações com a página ---------- */
  doc.addEventListener("click", function (e) {
    var add = e.target.closest("[data-add]");
    if (add) {
      var p = produtos[add.getAttribute("data-add")];
      if (!p || p.available === false) return;
      var temOpcoes = (Array.isArray(p.sizes) && p.sizes.length > 1) || (Array.isArray(p.extras) && p.extras.length);
      if (temOpcoes) abrirOpcoes(p);
      else adicionar({ id: p.id, size: (p.sizes && p.sizes[0] && p.sizes[0].label) || "", extras: [], note: "", qty: 1 });
      return;
    }
    if (e.target.closest("[data-abrir-carrinho]")) abrir(jCarrinho);
  });

  atualizar();
})();
