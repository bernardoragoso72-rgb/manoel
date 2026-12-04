# Manoel Lanches — site (fase 1)

Site estático (HTML + CSS + JavaScript puro, sem dependências nem build). Abre em qualquer hospedagem estática (GitHub Pages, Netlify, etc.).

## Estrutura
- `index.html` — página única: Início, Sobre, Cardápio, Contato, rodapé e botão flutuante do WhatsApp.
- `css/site.css` — todo o visual (cores do logo: vinho #7A1F2B, ouro #E8B437, carvão, creme).
- `js/config.js` — dados da loja (WhatsApp, telefone e campos ainda não confirmados: endereço, horário, Instagram, pagamentos, atendimento). Campo `null` = escondido.
- `js/menu-data.js` — cardápio. Vazio na fase 1 (o site mostra o aviso "cardápio em preparação").
- `js/app.js` — menu do celular, links do WhatsApp, botão copiar número, animações e montagem do cardápio.
- `img/` — logo recortado do perfil do WhatsApp (`logo.png`, `logo.webp`, `logo-192.png`), favicon, ícone do iPhone e imagem de compartilhamento (`og.jpg`).
- `fonts/` — Bricolage Grotesque e Manrope hospedadas no próprio site (licença OFL).
- `fonte/perfil-whatsapp-original.png` — print original usado para recortar o logo (não é carregado pelo site).

## Como rodar
Abra uma pasta com servidor local: `python3 -m http.server` dentro desta pasta e acesse http://localhost:8000.
(Abrir o index.html direto com duplo clique também funciona, mas o navegador pode bloquear as fontes.)

## Fase 2: cardápio oficial
Preencha `products` em `js/menu-data.js` (o formato está documentado no topo do arquivo). O site cria sozinho as abas por categoria, os cartões, preços em R$ e o botão "Pedir" que abre o WhatsApp com o nome do produto. Fotos reais vão em `img/cardapio/`.

## Carrinho (feito em 03/12/2026)
`js/cart.js`: botão "Adicionar" em cada item (itens com tamanho ou adicionais abrem uma janela de opções com quantidade e observação), carrinho no cabeçalho e na barra de baixo, quantidades, remover, nome e observações do cliente, total e "Enviar pedido pelo WhatsApp" com o pedido formatado. O carrinho fica salvo no navegador. Na finalização o cliente informa nome, telefone, entrega ou retirada (com endereço), forma de pagamento (troco se for dinheiro) e observações, com validação. As opções vêm de `services` e `payments` em `js/config.js` (padrão: Entrega/Retirada no local; Pix, Dinheiro, Cartão de crédito, Cartão de débito). A taxa de entrega é confirmada pela loja no WhatsApp.

Ao atualizar CSS/JS, aumente o `?v=` nos links do `index.html` para o navegador baixar a versão nova.

## Antes de publicar
- Trocar `og:image` e `canonical` em `index.html` pelo endereço completo do site (ex.: https://usuario.github.io/manoel/img/og.jpg), para a prévia aparecer no WhatsApp.
- Fotos do topo e das categorias são ilustrativas (Unsplash, licença livre, carregadas de images.unsplash.com). Trocar pelas fotos reais quando houver.

## Painel do cardápio (admin/)
Endereço: `/manoel/admin/`. Edita `js/menu-data.js` direto no GitHub: liga/desliga disponibilidade, edita nome, categoria, descrição, preço (único ou por tamanho), adicionais e foto (enviada para `img/cardapio/`), cria e exclui itens. "Publicar" grava o arquivo e atualiza o `?v=` do cardápio no `index.html`; o site atualiza em 1 a 2 minutos.
Acesso: token do GitHub fine-grained da conta bernardoragoso72-rgb, só com o repositório `manoel` e permissão Contents: Read and write. Fica salvo só no navegador de quem entrou.
Atenção: depois que o painel for usado, o repositório passa a ser a versão oficial do cardápio. Antes de editar à mão, puxe a versão do GitHub.
