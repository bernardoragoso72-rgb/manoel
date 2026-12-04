/* ==========================================================================
   Manoel Lanches — painel do cardápio
   Edita js/menu-data.js direto no repositório do GitHub (o site é publicado
   pelo GitHub Pages). A "chave de acesso" é um token do GitHub com permissão
   só de conteúdo neste repositório; fica salva apenas neste navegador.
   ========================================================================== */
(function () {
  "use strict";

  var REPO = "bernardoragoso72-rgb/manoel";
  var BRANCH = "main";
  var API = "https://api.github.com/repos/" + REPO;
  var CHAVE_TOKEN = "manoel_admin_token";
  var ARQ_MENU = "js/menu-data.js";

  var doc = document;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  var preco = function (v) { return fmt.format(Number(v) || 0); };
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v) {
    var n = parseFloat(String(v == null ? "" : v).replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  }
  function fmtNum(v) { return v == null || v === "" ? "" : String(v).replace(".", ","); }
  function slug(s) {
    return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
  }

  var token = "";
  try { token = localStorage.getItem(CHAVE_TOKEN) || ""; } catch (e) { /* sem storage */ }

  var menu = null;      // { categories, products }
  var menuSha = null;   // versão do arquivo no GitHub
  var pendente = false;

  /* ---------- GitHub ---------- */
  function gh(caminho, opcoes) {
    opcoes = opcoes || {};
    opcoes.headers = Object.assign({
      "Authorization": "Bearer " + token,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    }, opcoes.headers || {});
    opcoes.cache = "no-store";
    return fetch(API + caminho, opcoes).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (corpo) {
        if (!r.ok) { var e = new Error(corpo.message || ("Erro " + r.status)); e.status = r.status; throw e; }
        return corpo;
      });
    });
  }
  function b64ParaTexto(b64) {
    var bin = atob(b64.replace(/\n/g, ""));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function textoParaB64(txt) {
    var bytes = new TextEncoder().encode(txt), bin = "";
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function lerArquivo(caminho) {
    return gh("/contents/" + caminho + "?ref=" + BRANCH).then(function (r) {
      return { texto: b64ParaTexto(r.content), sha: r.sha };
    });
  }
  function gravar(caminho, conteudoB64, sha, mensagem) {
    var corpo = { message: mensagem, content: conteudoB64, branch: BRANCH };
    if (sha) corpo.sha = sha;
    return gh("/contents/" + caminho, { method: "PUT", body: JSON.stringify(corpo), headers: { "Content-Type": "application/json" } });
  }

  /* ---------- Telas ---------- */
  function mostrarLogin(msg) {
    $("[data-tela-login]").hidden = false;
    $("[data-tela-painel]").hidden = true;
    $("[data-logado]").hidden = true;
    $("[data-erro-login]").textContent = msg || "";
  }
  function mostrarPainel() {
    $("[data-tela-login]").hidden = true;
    $("[data-tela-painel]").hidden = false;
    $("[data-logado]").hidden = false;
  }

  function entrar() {
    return gh("").then(function (repo) {
      if (!repo.permissions || !repo.permissions.push) throw new Error("Essa chave não tem permissão para alterar o site.");
      return carregarMenu();
    }).then(mostrarPainel);
  }

  function carregarMenu() {
    return lerArquivo(ARQ_MENU).then(function (arq) {
      var w = {};
      new Function("window", arq.texto)(w); // o arquivo é do próprio site
      menu = w.MANOEL_MENU || { categories: [], products: [] };
      menu.categories = menu.categories || [];
      menu.products = menu.products || [];
      menuSha = arq.sha;
      marcarPendente(false);
      desenhar();
    });
  }

  $("[data-form-login]").addEventListener("submit", function (e) {
    e.preventDefault();
    var t = e.target.token.value.trim();
    if (!t) return;
    token = t;
    var btn = $("button[type=submit]", e.target);
    btn.disabled = true;
    entrar().then(function () {
      try { localStorage.setItem(CHAVE_TOKEN, token); } catch (er) { /* ok */ }
    }).catch(function (er) {
      token = "";
      mostrarLogin(er.status === 401 ? "Chave inválida ou vencida." : er.status === 404 ? "Essa chave não tem acesso ao repositório manoel." : er.message);
    }).then(function () { btn.disabled = false; });
  });
  $("[data-sair]").addEventListener("click", function () {
    if (pendente && !confirm("Sair sem publicar as mudanças?")) return;
    try { localStorage.removeItem(CHAVE_TOKEN); } catch (e) { /* ok */ }
    token = ""; menu = null; marcarPendente(false);
    mostrarLogin();
  });

  /* ---------- Lista ---------- */
  function precoTexto(p) {
    if (Array.isArray(p.sizes) && p.sizes.length) return p.sizes.map(function (s) { return esc(s.label) + " " + preco(s.price); }).join(" · ");
    return preco(p.price);
  }
  function fotoUrl(src) { return !src ? "" : /^https?:/.test(src) ? src : "../" + src; }

  function desenhar() {
    var cats = menu.categories.slice();
    var semCat = menu.products.filter(function (p) { return !cats.some(function (c) { return c.id === p.category; }); });
    if (semCat.length) cats.push({ id: "__sem", name: "Sem categoria" });
    var disp = menu.products.filter(function (p) { return p.available !== false; }).length;
    $("[data-resumo]").textContent = menu.products.length + " itens, " + disp + " disponíveis";

    $("[data-lista]").innerHTML = cats.map(function (c) {
      var itens = menu.products.map(function (p, i) { return { p: p, i: i }; }).filter(function (o) {
        return c.id === "__sem" ? semCat.indexOf(o.p) >= 0 : o.p.category === c.id;
      });
      return '<section class="adm-cat"><h2>' + esc(c.name) + " <small>" + itens.length + "</small></h2>" +
        (itens.length ? '<ul class="adm-itens">' + itens.map(function (o) {
          var p = o.p, off = p.available === false;
          return '<li class="adm-item' + (off ? " is-off" : "") + '">' +
            '<div class="adm-item__foto">' + (p.image ? '<img src="' + esc(fotoUrl(p.image)) + '" alt="" loading="lazy">' : '<img src="../img/logo-192.png" alt="">') + "</div>" +
            '<div class="adm-item__info"><p class="adm-item__nome">' + esc(p.name) + "</p><p class=\"adm-item__preco\">" + precoTexto(p) + "</p></div>" +
            '<label class="adm-toggle" title="Disponível"><input type="checkbox" data-disp="' + o.i + '"' + (off ? "" : " checked") + '><span class="adm-toggle__trilho" aria-hidden="true"></span><span class="sr-only">Disponível: ' + esc(p.name) + "</span></label>" +
            '<button type="button" class="adm-ic" data-editar="' + o.i + '" aria-label="Editar ' + esc(p.name) + '"><svg class="ic" aria-hidden="true"><use href="#i-edit"/></svg></button>' +
          "</li>";
        }).join("") + "</ul>" : '<p class="adm-vazio">Nenhum item nesta categoria.</p>') +
      "</section>";
    }).join("");
  }

  $("[data-lista]").addEventListener("change", function (e) {
    var cb = e.target.closest("[data-disp]");
    if (!cb) return;
    var p = menu.products[+cb.getAttribute("data-disp")];
    if (cb.checked) delete p.available; else p.available = false;
    marcarPendente(true);
    desenhar();
  });
  $("[data-lista]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-editar]");
    if (b) abrirEdicao(+b.getAttribute("data-editar"));
  });
  $("[data-novo]").addEventListener("click", function () { abrirEdicao(-1); });

  function marcarPendente(v) {
    pendente = v;
    $("[data-pendente]").hidden = !v;
    $("[data-publicar]").disabled = !v;
  }
  window.addEventListener("beforeunload", function (e) { if (pendente) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- Edição ---------- */
  var janela = $("[data-janela]");
  var fItem = $("[data-form-item]");
  var editando = -1;
  var fotoAtual = "";

  function linha(tipo, a, b) {
    var ph = tipo === "sizes" ? ["Ex.: Grande", "Preço"] : ["Ex.: Bacon", "+ Preço"];
    return '<div class="adm-linha"><input aria-label="Nome" placeholder="' + ph[0] + '" value="' + esc(a || "") + '" maxlength="40">' +
      '<input aria-label="Preço" placeholder="' + ph[1] + '" inputmode="decimal" value="' + esc(fmtNum(b)) + '">' +
      '<button type="button" class="adm-ic" data-tirar-linha aria-label="Remover"><svg class="ic" aria-hidden="true"><use href="#i-close"/></svg></button></div>';
  }
  function tipoPreco() { return $('input[name="tipoPreco"]:checked', fItem).value; }
  function atualizarTipoPreco() {
    var t = tipoPreco();
    $("[data-preco-unico]", fItem).hidden = t !== "unico";
    $("[data-preco-tamanhos]", fItem).hidden = t !== "tamanhos";
    if (t === "tamanhos" && !$$('[data-linhas="sizes"] .adm-linha', fItem).length) {
      $('[data-linhas="sizes"]', fItem).insertAdjacentHTML("beforeend", linha("sizes") + linha("sizes"));
    }
  }
  function mostrarFoto() {
    var img = $("[data-foto-prev]", fItem);
    img.hidden = !fotoAtual;
    if (fotoAtual) img.src = fotoUrl(fotoAtual);
    $("[data-foto-tirar]", fItem).hidden = !fotoAtual;
  }

  function abrirEdicao(i) {
    editando = i;
    var p = i >= 0 ? menu.products[i] : { category: (menu.categories[0] || {}).id, available: true };
    $("#edit-titulo").textContent = i >= 0 ? "Editar item" : "Novo item";
    $("[data-sel-cat]").innerHTML = menu.categories.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + "</option>"; }).join("");
    fItem.name.value = p.name || "";
    fItem.category.value = p.category || "";
    fItem.description.value = p.description || "";
    fItem.price.value = fmtNum(p.price);
    var temTam = Array.isArray(p.sizes) && p.sizes.length;
    $$('input[name="tipoPreco"]', fItem).forEach(function (r) { r.checked = r.value === (temTam ? "tamanhos" : "unico"); });
    $('[data-linhas="sizes"]', fItem).innerHTML = (p.sizes || []).map(function (s) { return linha("sizes", s.label, s.price); }).join("");
    $('[data-linhas="extras"]', fItem).innerHTML = (p.extras || []).map(function (x) { return linha("extras", x.name, x.price); }).join("");
    fItem.available.checked = p.available !== false;
    fotoAtual = p.image || "";
    $("[data-excluir]", fItem).hidden = i < 0;
    $("[data-erro-item]", fItem).textContent = "";
    atualizarTipoPreco();
    mostrarFoto();
    janela.hidden = false;
    requestAnimationFrame(function () { janela.classList.add("is-aberto"); fItem.name.focus(); });
  }
  function fecharEdicao() {
    janela.classList.remove("is-aberto");
    setTimeout(function () { janela.hidden = true; }, 200);
  }

  fItem.addEventListener("change", function (e) { if (e.target.name === "tipoPreco") atualizarTipoPreco(); });
  fItem.addEventListener("click", function (e) {
    if (e.target.closest("[data-fechar]")) return fecharEdicao();
    var add = e.target.closest("[data-add-linha]");
    if (add) {
      var t = add.getAttribute("data-add-linha");
      $('[data-linhas="' + t + '"]', fItem).insertAdjacentHTML("beforeend", linha(t));
      $('[data-linhas="' + t + '"] .adm-linha:last-child input', fItem).focus();
      return;
    }
    var tirar = e.target.closest("[data-tirar-linha]");
    if (tirar) { tirar.parentNode.remove(); return; }
    if (e.target.closest("[data-foto-tirar]")) { fotoAtual = ""; mostrarFoto(); return; }
    if (e.target.closest("[data-excluir]")) {
      var p = menu.products[editando];
      if (confirm('Excluir "' + p.name + '" do cardápio?')) {
        menu.products.splice(editando, 1);
        marcarPendente(true); desenhar(); fecharEdicao();
        avisar("Item excluído. Clique em Publicar para salvar no site.");
      }
    }
  });
  janela.addEventListener("mousedown", function (e) { if (e.target === janela) fecharEdicao(); });
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && !janela.hidden) fecharEdicao(); });

  function lerLinhas(tipo) {
    return $$('[data-linhas="' + tipo + '"] .adm-linha', fItem).map(function (l) {
      var ins = $$("input", l);
      return { a: ins[0].value.trim(), b: num(ins[1].value) };
    }).filter(function (o) { return o.a || !isNaN(o.b); });
  }

  fItem.addEventListener("submit", function (e) {
    e.preventDefault();
    var erro = $("[data-erro-item]", fItem);
    var nome = fItem.name.value.trim();
    if (!nome) { erro.textContent = "Informe o nome."; fItem.name.focus(); return; }
    var p = editando >= 0 ? JSON.parse(JSON.stringify(menu.products[editando])) : {};
    p.name = nome;
    p.category = fItem.category.value;
    var d = fItem.description.value.trim();
    if (d) p.description = d; else delete p.description;

    if (tipoPreco() === "unico") {
      var v = num(fItem.price.value);
      if (isNaN(v) || v < 0) { erro.textContent = "Informe o preço (ex.: 18,50)."; fItem.price.focus(); return; }
      p.price = v; delete p.sizes;
    } else {
      var tams = lerLinhas("sizes");
      if (!tams.length || tams.some(function (t) { return !t.a || isNaN(t.b); })) { erro.textContent = "Preencha nome e preço de cada tamanho."; return; }
      p.sizes = tams.map(function (t) { return { label: t.a, price: t.b }; }); delete p.price;
    }
    var ex = lerLinhas("extras");
    if (ex.some(function (x) { return !x.a || isNaN(x.b); })) { erro.textContent = "Preencha nome e preço de cada adicional."; return; }
    if (ex.length) p.extras = ex.map(function (x) { return { name: x.a, price: x.b }; }); else delete p.extras;
    if (fotoAtual) p.image = fotoAtual; else delete p.image;
    if (fItem.available.checked) delete p.available; else p.available = false;
    delete p.exemplo; // item revisado pelo dono deixa de ser exemplo

    if (editando >= 0) menu.products[editando] = p;
    else {
      var base = slug(nome), id = base, n = 2;
      while (menu.products.some(function (x) { return x.id === id; })) id = base + "-" + n++;
      p.id = id;
      menu.products.push(p);
    }
    marcarPendente(true); desenhar(); fecharEdicao();
    avisar("Item salvo. Clique em Publicar para mandar pro site.");
  });

  /* Foto: reduz no navegador e envia para img/cardapio/ */
  $("[data-foto-arq]").addEventListener("change", function (e) {
    var arq = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!arq) return;
    var lbl = $(".adm-foto__btn", fItem);
    lbl.classList.add("is-carregando");
    reduzir(arq, 900).then(function (b64) {
      var nome = "img/cardapio/" + slug(fItem.name.value || "item") + "-" + Date.now().toString(36) + ".jpg";
      return gravar(nome, b64, null, "Foto do cardápio: " + (fItem.name.value || "item")).then(function () { return nome; });
    }).then(function (caminho) {
      fotoAtual = caminho;
      mostrarFoto();
      // enquanto o site não atualiza, mostra a prévia local
      avisar("Foto enviada.");
    }).catch(function (er) { alert("Não foi possível enviar a foto: " + er.message); })
      .then(function () { lbl.classList.remove("is-carregando"); });
  });
  function reduzir(arquivo, max) {
    return new Promise(function (ok, falha) {
      var img = new Image();
      img.onload = function () {
        var esc = Math.min(1, max / Math.max(img.width, img.height));
        var c = doc.createElement("canvas");
        c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        var dataUrl = c.toDataURL("image/jpeg", 0.82);
        $("[data-foto-prev]", fItem).src = dataUrl;
        ok(dataUrl.split(",")[1]);
      };
      img.onerror = function () { falha(new Error("arquivo de imagem inválido")); };
      img.src = URL.createObjectURL(arquivo);
    });
  }

  /* ---------- Publicar ---------- */
  function gerarArquivo() {
    var cab = "/* ==========================================================================\n" +
      "   Manoel Lanches — CARDÁPIO\n" +
      "   Editado pelo painel (admin/) em " + new Date().toLocaleString("pt-BR") + ".\n" +
      "   Formato de cada item: veja o README.md.\n" +
      "   ========================================================================== */\n";
    return cab + "window.MANOEL_MENU = {\n" +
      '  "categories": [\n' + menu.categories.map(function (c) { return "    " + JSON.stringify(c); }).join(",\n") + "\n  ],\n" +
      '  "products": [\n' + menu.products.map(function (p) { return "    " + JSON.stringify(p); }).join(",\n") + "\n  ]\n};\n";
  }

  $("[data-publicar]").addEventListener("click", function () {
    var btn = this;
    btn.disabled = true;
    $("span", btn).textContent = "Publicando...";
    gravar(ARQ_MENU, textoParaB64(gerarArquivo()), menuSha, "Cardápio atualizado pelo painel")
      .then(function (r) {
        menuSha = r.content.sha;
        // força os navegadores a baixar o cardápio novo
        return lerArquivo("index.html").then(function (idx) {
          var novo = idx.texto.replace(/(js\/menu-data\.js\?v=)[\w.-]+/, "$1" + Date.now().toString(36));
          if (novo === idx.texto) return;
          return gravar("index.html", textoParaB64(novo), idx.sha, "Atualiza versão do cardápio");
        });
      })
      .then(function () {
        marcarPendente(false);
        avisar("Publicado! O site atualiza em 1 ou 2 minutos.", 5000);
      })
      .catch(function (er) {
        btn.disabled = false;
        if (er.status === 409 || er.status === 422) {
          alert("O cardápio foi alterado em outro lugar. Vou recarregar; refaça a mudança e publique de novo.");
          carregarMenu();
        } else alert("Não foi possível publicar: " + er.message);
      })
      .then(function () { $("span", btn).textContent = "Publicar"; });
  });

  /* ---------- Aviso ---------- */
  var toast = $("[data-toast]"), tt;
  function avisar(txt, ms) {
    toast.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>' + esc(txt);
    toast.classList.add("is-visivel");
    clearTimeout(tt);
    tt = setTimeout(function () { toast.classList.remove("is-visivel"); }, ms || 2600);
  }

  /* ---------- Início ---------- */
  if (token) {
    entrar().catch(function (er) {
      if (er.status === 401) { try { localStorage.removeItem(CHAVE_TOKEN); } catch (e) { /* ok */ } token = ""; mostrarLogin("Sua chave venceu. Cole uma nova."); }
      else mostrarLogin("Não foi possível carregar: " + er.message);
    });
  } else mostrarLogin();
})();
