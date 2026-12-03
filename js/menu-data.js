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
    { id: "pasteis", name: "Pastéis", icon: "pastel" },
    { id: "bebidas", name: "Bebidas", icon: "copo" }
  ],

  /* CARDÁPIO DE EXEMPLO (pedido do Matheus em 03/12/2026 para demonstração).
     Nomes, descrições, preços e fotos são ILUSTRATIVOS (exemplo: true).
     Substituir pelo cardápio oficial da loja. */
  products: [
    { id: "x-burguer", category: "lanches", name: "X-Burguer", description: "Pão, hambúrguer e queijo.", price: 15, image: "https://images.unsplash.com/photo-1757834787931-ddd70f3379a5?auto=format&fit=crop&w=640&h=480&q=70", extras: [{ name: "Bacon", price: 4 }, { name: "Ovo", price: 2 }, { name: "Cheddar", price: 3 }], exemplo: true },
    { id: "x-salada", category: "lanches", name: "X-Salada", description: "Pão, hambúrguer, queijo, alface, tomate e maionese.", price: 17, image: "https://images.unsplash.com/photo-1603064752734-4c48eff53d05?auto=format&fit=crop&w=640&h=480&q=70", extras: [{ name: "Bacon", price: 4 }, { name: "Ovo", price: 2 }, { name: "Cheddar", price: 3 }], exemplo: true },
    { id: "x-bacon", category: "lanches", name: "X-Bacon", description: "Pão, hambúrguer, queijo e bacon crocante.", price: 20, image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=640&h=480&q=70", extras: [{ name: "Bacon", price: 4 }, { name: "Ovo", price: 2 }, { name: "Cheddar", price: 3 }], exemplo: true },
    { id: "x-tudo", category: "lanches", name: "X-Tudo", description: "Pão, dois hambúrgueres, queijo, bacon, ovo, presunto, alface e tomate.", price: 25, image: "https://images.unsplash.com/photo-1607013251379-e6eecfffe234?auto=format&fit=crop&w=640&h=480&q=70", extras: [{ name: "Bacon", price: 4 }, { name: "Ovo", price: 2 }, { name: "Cheddar", price: 3 }], exemplo: true },
    { id: "misto-quente", category: "lanches", name: "Misto Quente", description: "Pão de forma na chapa com presunto e queijo.", price: 9, image: "https://images.unsplash.com/photo-1528736235302-52922df5c122?auto=format&fit=crop&w=640&h=480&q=70", exemplo: true },
    { id: "cachorro-quente", category: "lanches", name: "Cachorro-Quente", description: "Pão, salsicha, molho, batata palha, milho e ervilha.", price: 10, image: "https://images.unsplash.com/photo-1776260486226-11dabfacf5f2?auto=format&fit=crop&w=640&h=480&q=70", exemplo: true },
    { id: "pizza-mussarela", category: "pizzas", name: "Pizza Mussarela", description: "Molho de tomate, mussarela e orégano.", sizes: [{ label: "Média", price: 40 }, { label: "Grande", price: 50 }], image: "https://images.unsplash.com/photo-1732223229355-95a1433404bf?auto=format&fit=crop&w=640&h=480&q=70", extras: [{ name: "Borda recheada", price: 8 }], exemplo: true },
    { id: "pizza-calabresa", category: "pizzas", name: "Pizza Calabresa", description: "Molho de tomate, mussarela, calabresa fatiada e cebola.", sizes: [{ label: "Média", price: 42 }, { label: "Grande", price: 52 }], image: "https://images.unsplash.com/photo-1692737580547-b45bb4a02356?auto=format&fit=crop&w=640&h=480&q=70", extras: [{ name: "Borda recheada", price: 8 }], exemplo: true },
    { id: "pizza-portuguesa", category: "pizzas", name: "Pizza Portuguesa", description: "Mussarela, presunto, ovo, cebola, azeitona e ervilha.", sizes: [{ label: "Média", price: 45 }, { label: "Grande", price: 55 }], image: "https://images.unsplash.com/photo-1700760934249-93efbb574d23?auto=format&fit=crop&w=640&h=480&q=70", extras: [{ name: "Borda recheada", price: 8 }], exemplo: true },
    { id: "pizza-frango", category: "pizzas", name: "Pizza Frango com Milho", description: "Mussarela, frango desfiado, milho e catupiry.", sizes: [{ label: "Média", price: 45 }, { label: "Grande", price: 55 }], image: "https://images.unsplash.com/photo-1620894599483-aefd71cb525f?auto=format&fit=crop&w=640&h=480&q=70", extras: [{ name: "Borda recheada", price: 8 }], exemplo: true },
    { id: "pastel-carne", category: "pasteis", name: "Pastel de Carne", description: "Carne moída temperada.", price: 8, image: "https://images.unsplash.com/photo-1625586349981-372b523cb619?auto=format&fit=crop&w=640&h=480&q=70", exemplo: true },
    { id: "pastel-queijo", category: "pasteis", name: "Pastel de Queijo", description: "Mussarela derretida.", price: 8, image: "https://images.unsplash.com/photo-1619684269380-2974defaf857?auto=format&fit=crop&w=640&h=480&q=70", exemplo: true },
    { id: "pastel-frango", category: "pasteis", name: "Pastel de Frango com Catupiry", description: "Frango desfiado com catupiry.", price: 9, image: "https://images.unsplash.com/photo-1769254870299-338bfd99aabd?auto=format&fit=crop&w=640&h=480&q=70", exemplo: true },
    { id: "pastel-pizza", category: "pasteis", name: "Pastel de Pizza", description: "Mussarela, presunto, tomate e orégano.", price: 9, image: "https://images.unsplash.com/photo-1677370261616-48751f23f8a2?auto=format&fit=crop&w=640&h=480&q=70", exemplo: true },
    { id: "refri-lata", category: "bebidas", name: "Refrigerante Lata", description: "350 ml.", price: 6, exemplo: true },
    { id: "refri-2l", category: "bebidas", name: "Refrigerante 2 Litros", price: 14, exemplo: true }
  ]
};
