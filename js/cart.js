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
      '<div class="carrinho__dados" data-dados>' +
        '<label class="campo"><span>Seu nome</span><input type="text" name="nome" autocomplete="name" maxlength="60" placeholder="Como podemos te chamar?"></label>' +
        '<label class="campo"><span>Observações do pedido</span><textarea name="obs" rows="3" maxlength="400" placeholder="Endereço para entrega ou retirada, troco, forma de pagamento..."></textarea></label>' +
      "</div>" +
    "</div>" +
    '<footer class="carrinho__rodape" data-rodape>' +
      '<div class="carrinho__total"><span>Total</span><strong data-total>R$ 0,00</strong></div>' +
      '<p class="carrinho__nota">Entrega, taxa e pagamento são combinados com a loja no WhatsApp.</p>' +
      '<button type="button" class="btn btn--wa btn--lg carrinho__enviar" data-enviar><svg class="ic" aria-hidden="true"><use href="#i-wa"/></svg><span>Enviar pedido pelo WhatsApp</span></button>' +
      '<button type="button" class="carrinho__limpar" data-limpar>Esvaziar carrinho</button>' +
    "</footer>";

  var inpNome = $('input[name="nome"]', jCarrinho);
  var inpObs = $('textarea[name="obs"]', jCarrinho);
  inpNome.value = estado.nome || "";
  inpObs.value = estado.obs || "";
  inpNome.addEventListener("input", function () { estado.nome = inpNome.value; salvar(); });
  inpObs.addEventListener("input", function () { estado.obs = inpObs.value; salvar(); });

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
    if (e.target.closest("[data-enviar]")) {
      window.open(M.waLink(mensagemPedido()), "_blank", "noopener");
    }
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
    if (estado.nome && estado.nome.trim()) linhas.push("", "Nome: " + estado.nome.trim());
    if (estado.obs && estado.obs.trim()) linhas.push((estado.nome && estado.nome.trim()) ? "Observações: " + estado.obs.trim() : "\nObservações: " + estado.obs.trim());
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
