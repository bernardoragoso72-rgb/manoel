/* ==========================================================================
   Manoel Lanches — dados da loja
   --------------------------------------------------------------------------
   Tudo o que é informação do negócio fica aqui. Para mostrar um dado novo no
   site (endereço, horário, Instagram...), basta preencher o campo. Campos com
   null ficam ESCONDIDOS automaticamente: nada aparece pela metade.
   ========================================================================== */
window.MANOEL_CONFIG = {
  name: "Manoel Lanches",
  description: "Lanchonete, Pizzaria e Pastelaria do Manoel",

  // Telefone confirmado (perfil do WhatsApp da loja)
  phoneDisplay: "+55 22 99942-9814",
  phoneTel: "+5522999429814",
  whatsapp: "5522999429814",
  whatsappMessage: "Olá! Gostaria de conhecer o cardápio do Manoel Lanches.",

  /* ----- Ainda não confirmados: preencher quando o cliente informar ----- */

  // Ex.: "Rua Exemplo, 123 - Centro, Cidade - RJ"
  address: null,
  // Ex.: "https://maps.app.goo.gl/..." (link do Google Maps da loja)
  mapsUrl: null,
  // Ex.: [{ days: "Terça a domingo", time: "18h às 23h" }]
  hours: null,
  // Ex.: { user: "manoellanches", url: "https://instagram.com/manoellanches" }
  instagram: null,
  // Ex.: ["Dinheiro", "Pix", "Cartão"]
  payments: null,
  // Ex.: ["Entrega", "Retirada no local"]
  services: null
};
