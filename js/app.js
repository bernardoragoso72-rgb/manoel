/* ==========================================================================
   Manoel Lanches — comportamento do site
   - links do WhatsApp/telefone a partir de js/config.js
   - menu do celular, cabeçalho ao rolar, link ativo, animações
   - cardápio montado a partir de js/menu-data.js (vazio = aviso "em breve")
   ========================================================================== */
(function () {
  "use strict";

  var CFG = window.MANOEL_CONFIG || {};
  var MENU = window.MANOEL_MENU || { categories: [], products: [] };
  var doc = document;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var reduzMovimento = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  doc.documentElement.classList.add("js");

  /* ---------- Utilidades (também usadas pelo futuro carrinho) ---------- */
  var Manoel = (window.Manoel = window.Manoel || {});

  /** Link do WhatsApp com mensagem já escrita. */
  Manoel.waLink = function (mensagem) {
    var numero = String(CFG.whatsapp || "5522999429814").replace(/\D/g, "");
    var texto = mensagem || CFG.whatsappMessage || "";
    return "https://wa.me/" + numero + (texto ? "?text=" + encodeURIComponent(texto) : "");
  };

  /** Formata número em reais: 18.5 -> "R$ 18,50" */
  var fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  Manoel.preco = function (valor) { return fmt.format(Number(valor) || 0); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- WhatsApp e telefone ---------- */
  function ligarContatos(raiz) {
    $$("[data-wa]", raiz).forEach(function (a) {
      var msg = a.getAttribute("data-wa");
      a.href = Manoel.waLink(msg || undefined);
      a.target = "_blank";
      a.rel = "noopener";
    });
  }
  ligarContatos();
  if (CFG.phoneTel) $$("[data-tel]").forEach(function (a) { a.href = "tel:" + CFG.phoneTel; });
  if (CFG.phoneDisplay) $$("[data-phone]").forEach(function (el) { el.textContent = CFG.phoneDisplay; });

  // Copiar número
  var btnCopiar = $("[data-copiar]");
  var aviso = $("[data-aviso]");
  if (btnCopiar) {
    btnCopiar.addEventListener("click", function () {
      var numero = CFG.phoneDisplay || "+55 22 99942-9814";
      var ok = function () {
        var t = $("[data-copiar-texto]", btnCopiar);
        btnCopiar.classList.add("is-copiado");
        $("use", btnCopiar).setAttribute("href", "#i-check");
        t.textContent = "Número copiado";
        if (aviso) aviso.textContent = "Número " + numero + " copiado.";
        setTimeout(function () {
          btnCopiar.classList.remove("is-copiado");
          $("use", btnCopiar).setAttribute("href", "#i-copy");
          t.textContent = "Copiar número";
        }, 2200);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(numero).then(ok, function () { copiaAntiga(numero) && ok(); });
      } else if (copiaAntiga(numero)) { ok(); }
    });
  }
  function copiaAntiga(texto) {
    var ta = doc.createElement("textarea");
    ta.value = texto; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    doc.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = doc.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  /* ---------- Informações opcionais (endereço, horário...) ---------- */
  (function extras() {
    var ul = $("[data-extras]");
    if (!ul) return;
    var itens = [];
    if (CFG.address) {
      itens.push('<li><svg class="ic" aria-hidden="true"><use href="#i-pin"/></svg><span><strong>Endereço</strong>' + esc(CFG.address) +
        (CFG.mapsUrl ? ' · <a href="' + esc(CFG.mapsUrl) + '" target="_blank" rel="noopener">Ver no mapa</a>' : "") + "</span></li>");
    }
    if (Array.isArray(CFG.hours) && CFG.hours.length) {
      itens.push('<li><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg><span><strong>Horário</strong>' +
        CFG.hours.map(function (h) { return esc(h.days) + ": " + esc(h.time); }).join("<br>") + "</span></li>");
    }
    if (Array.isArray(CFG.services) && CFG.services.length) {
      itens.push('<li><svg class="ic" aria-hidden="true"><use href="#i-bag"/></svg><span><strong>Atendimento</strong>' + CFG.services.map(esc).join(" · ") + "</span></li>");
    }
    if (Array.isArray(CFG.payments) && CFG.payments.length) {
      itens.push('<li><svg class="ic" aria-hidden="true"><use href="#i-card"/></svg><span><strong>Pagamento</strong>' + CFG.payments.map(esc).join(" · ") + "</span></li>");
    }
    var insta = CFG.instagram && /^https:\/\/(www\.)?instagram\.com\//.test(CFG.instagram.url || "") ? CFG.instagram : null;
    if (insta) {
      itens.push('<li><svg class="ic" aria-hidden="true"><use href="#i-insta"/></svg><span><strong>Instagram</strong><a href="' + esc(insta.url) + '" target="_blank" rel="noopener">@' + esc(insta.user) + "</a></span></li>");
      var li = $("[data-rodape-insta]");
      if (li) {
        li.innerHTML = '<a href="' + esc(insta.url) + '" target="_blank" rel="noopener"><svg class="ic" aria-hidden="true"><use href="#i-insta"/></svg>@' + esc(insta.user) + "</a>";
        li.hidden = false;
      }
    }
    if (itens.length) { ul.innerHTML = itens.join(""); ul.hidden = false; }
  })();

  /* ---------- Cabeçalho, menu do celular, link ativo ---------- */
  var topo = $("[data-topo]");
  var nav = $("[data-nav]");
  var menuBtn = $("[data-menu-btn]");
  var flutuante = $("[data-wa-flutuante]");
  var hero = $("#inicio");

  function aoRolar() {
    var y = window.scrollY || 0;
    topo.classList.toggle("is-rolado", y > 24);
    if (flutuante) flutuante.classList.toggle("is-visivel", y > (hero ? hero.offsetHeight * 0.6 : 400) && !nav.classList.contains("is-aberto"));
  }
  window.addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  function abrirMenu(abrir) {
    nav.classList.toggle("is-aberto", abrir);
    menuBtn.setAttribute("aria-expanded", String(abrir));
    menuBtn.setAttribute("aria-label", abrir ? "Fechar menu" : "Abrir menu");
    doc.body.style.overflow = abrir ? "hidden" : "";
    if (abrir) { var p = $("a", nav); if (p) p.focus({ preventScroll: true }); }
    aoRolar();
  }
  menuBtn.addEventListener("click", function () { abrirMenu(!nav.classList.contains("is-aberto")); });
  $$("a", nav).forEach(function (a) { a.addEventListener("click", function () { if (nav.classList.contains("is-aberto")) abrirMenu(false); }); });
  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("is-aberto")) { abrirMenu(false); menuBtn.focus(); }
  });
  doc.addEventListener("click", function (e) {
    if (nav.classList.contains("is-aberto") && !nav.contains(e.target) && !menuBtn.contains(e.target)) abrirMenu(false);
  });
  var mqDesktop = window.matchMedia("(min-width: 921px)");
  (mqDesktop.addEventListener ? mqDesktop.addEventListener.bind(mqDesktop, "change") : mqDesktop.addListener.bind(mqDesktop))(function (e) {
    if (e.matches) abrirMenu(false);
  });

  // Link ativo conforme a seção visível
  var links = $$("[data-link]");
  if ("IntersectionObserver" in window) {
    var secoes = links.map(function (a) { return $(a.getAttribute("href")); }).filter(Boolean);
    var obsSecao = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) {
          var ativo = a.getAttribute("href") === "#" + en.target.id;
          a.classList.toggle("is-ativo", ativo);
          if (ativo) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    secoes.forEach(function (s) { obsSecao.observe(s); });
  }

  /* ---------- Revelar ao rolar ---------- */
  function observarRevelar(raiz) {
    var els = $$(".revelar:not(.is-visivel)", raiz);
    if (reduzMovimento || !("IntersectionObserver" in window)) { els.forEach(function (el) { el.classList.add("is-visivel"); }); return; }
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-visivel"); obs.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach(function (el) { obs.observe(el); });
  }

  /* ---------- Cardápio ---------- */
  var ICONES = { lanche: "#i-lanche", pizza: "#i-pizza", pastel: "#i-pastel", copo: "#i-copo" };

  function cartaoProduto(p) {
    var disponivel = p.available !== false;
    var temTamanhos = Array.isArray(p.sizes) && p.sizes.length;
    var precos = temTamanhos ? p.sizes.map(function (t) { return Number(t.price); }) : [Number(p.price)];
    var menor = Math.min.apply(null, precos);
    var promo = p.promo && p.promo.price != null ? p.promo : null;

    var precoHtml;
    if (promo) precoHtml = '<p class="preco"><small>' + esc(promo.label || "Promoção") + "</small><s>" + Manoel.preco(menor) + "</s>" + Manoel.preco(promo.price) + "</p>";
    else if (temTamanhos && p.sizes.length > 1) precoHtml = '<p class="preco"><small>a partir de</small>' + Manoel.preco(menor) + "</p>";
    else precoHtml = '<p class="preco">' + Manoel.preco(menor) + "</p>";

    var foto = p.image
      ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async" width="640" height="480">'
      : '<img src="img/logo-192.png" alt="" loading="lazy" width="192" height="192">';

    var selo = !disponivel ? '<span class="produto__selo produto__selo--off">Indisponível</span>'
      : promo ? '<span class="produto__selo">' + esc(promo.label || "Promoção") + "</span>" : "";

    var msg = "Olá! Gostaria de pedir: " + p.name + (temTamanhos && p.sizes.length > 1 ? " (qual tamanho?)" : "") + ".";

    return '<article class="produto' + (disponivel ? "" : " is-off") + '" data-produto="' + esc(p.id) + '">' +
      '<div class="produto__foto' + (p.image ? "" : " produto__foto--vazia") + '">' + foto + selo + "</div>" +
      '<div class="produto__corpo">' +
        '<h3 class="produto__nome">' + esc(p.name) + "</h3>" +
        (p.description ? '<p class="produto__desc">' + esc(p.description) + "</p>" : "") +
        (Array.isArray(p.ingredients) && p.ingredients.length ? '<p class="produto__ing">' + p.ingredients.map(esc).join(", ") + "</p>" : "") +
        (temTamanhos ? '<ul class="produto__tamanhos" aria-label="Tamanhos">' + p.sizes.map(function (t) { return "<li>" + esc(t.label) + " · " + Manoel.preco(t.price) + "</li>"; }).join("") + "</ul>" : "") +
        (Array.isArray(p.extras) && p.extras.length ? '<p class="produto__ing">Adicionais: ' + p.extras.map(function (x) { return esc(x.name) + " (+" + Manoel.preco(x.price) + ")"; }).join(", ") + "</p>" : "") +
        '<div class="produto__rodape">' + precoHtml +
          (disponivel
            ? '<a class="btn btn--vinho" data-wa="' + esc(msg) + '" aria-label="Pedir ' + esc(p.name) + ' pelo WhatsApp"><svg class="ic" aria-hidden="true"><use href="#i-wa"/></svg><span>Pedir</span></a>'
            : "") +
        "</div>" +
      "</div>" +
    "</article>";
  }

  (function montarCardapio() {
    var produtos = (MENU.products || []).filter(function (p) { return p && p.name; });
    var vazio = $("[data-em-breve]");
    var grade = $("[data-produtos]");
    var abas = $("[data-abas]");
    if (!produtos.length) return; // fica o aviso "em breve"

    vazio.hidden = true;
    grade.hidden = false;

    // só mostra categorias que têm produto
    var cats = (MENU.categories || []).filter(function (c) {
      return produtos.some(function (p) { return p.category === c.id; });
    });
    var semCat = produtos.filter(function (p) { return !cats.some(function (c) { return c.id === p.category; }); });
    if (semCat.length) cats.push({ id: "__outros", name: "Outros" });

    function mostrar(catId) {
      var lista = produtos.filter(function (p) {
        return catId === "__todos" ? true : catId === "__outros" ? semCat.indexOf(p) >= 0 : p.category === catId;
      });
      grade.innerHTML = lista.map(cartaoProduto).join("");
      ligarContatos(grade);
      $$("[data-aba]", abas).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-aba") === catId)); });
    }

    if (cats.length > 1) {
      abas.innerHTML = [{ id: "__todos", name: "Tudo" }].concat(cats).map(function (c, i) {
        var ic = ICONES[c.icon] ? '<svg aria-hidden="true"><use href="' + ICONES[c.icon] + '"/></svg>' : "";
        return '<button class="aba" type="button" data-aba="' + esc(c.id) + '" aria-pressed="' + (i === 0) + '">' + ic + esc(c.name) + "</button>";
      }).join("");
      abas.hidden = false;
      abas.addEventListener("click", function (e) {
        var b = e.target.closest("[data-aba]");
        if (b) mostrar(b.getAttribute("data-aba"));
      });
    }
    mostrar("__todos");
  })();

  observarRevelar();

  var ano = $("[data-ano]");
  if (ano) ano.textContent = new Date().getFullYear();
})();
