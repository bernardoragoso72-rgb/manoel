/* ==========================================================================
   Manoel Lanches — CARDÁPIO
   --------------------------------------------------------------------------
   Fase 1: o cardápio oficial ainda não foi enviado, então "products" está
   vazio e o site mostra um aviso elegante de "cardápio em preparação".
   Nada de produto, preço ou foto inventado.

   Fase 2: preencher "products" com os itens reais. O site monta sozinho as
   abas de categoria e os cartões. Nenhum outro arquivo precisa mudar.

   Formato de um produto (só "id", "category", "name" e "price" ou "sizes"
   são obrigatórios; o resto é opcional e some quando não existe):

   {
     id: "x-burguer",                 // único, sem espaços
     category: "lanches",             // id de uma categoria abaixo
     name: "X-Burguer",
     description: "Pão, hambúrguer, queijo...",
     price: 18.5,                     // número em reais (18.5 = R$ 18,50)
     image: "img/cardapio/x-burguer.webp", // foto real do produto
     ingredients: ["pão", "hambúrguer", "queijo"],
     sizes: [                         // tamanhos (ex.: pizzas); substitui "price"
       { label: "Média", price: 40 },
       { label: "Grande", price: 50 }
     ],
     extras: [                        // adicionais pagos
       { name: "Bacon", price: 4 }
     ],
     available: true,                 // false = aparece como "Indisponível"
     promo: { label: "Promoção", price: 15 } // preço promocional (opcional)
   }
   ========================================================================== */
window.MANOEL_MENU = {
  // Categorias confirmadas pelo perfil da loja. Adicione outras (ex.: bebidas)
  // só quando aparecerem no cardápio oficial.
  categories: [
    { id: "lanches", name: "Lanches", icon: "lanche" },
    { id: "pizzas", name: "Pizzas", icon: "pizza" },
    { id: "pasteis", name: "Pastéis", icon: "pastel" }
  ],

  products: []
};
