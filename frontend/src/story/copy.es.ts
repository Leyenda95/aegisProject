import type { StoryCopy } from './copy.ts';

export const storyEs: StoryCopy = {
  ui: {
    backToStart: 'Volver al principio',
    skipIntro: 'Saltar intro',
    repository: 'Repositorio',
    backToDemo: '← Volver a la demo',
    resetToIntro: '↺ Volver a la intro',
    slideOf: (n, total) => `${n} de ${total}`,
    keysHint: 'Usa las flechas del teclado o pulsa para avanzar',
    previous: 'Anterior',
    next: 'Siguiente',
    startJourney: 'Iniciar el recorrido',
    behindTheScenes: 'Detrás de escena',
    back: 'Atrás',
    yourTurn: 'Te toca',
    stepDone: 'Hecho',
    switchToFree: 'Explorar por libre',
    switchToTour: 'Tour guiado',
    exploreFreely: 'Explorar por libre',
    seeRecap: 'Ver el resumen',
    showMore: 'Ver más',
    showLess: 'Ver menos',
  },

  art: { store: 'Tienda', customer: 'Cliente', midnight: 'Midnight', market: 'Mercado', agent: 'Agente IA' },

  intro: {
    welcome: {
      kicker: 'Te damos la bienvenida a',
      title: 'Aegis',
      body: 'Cada compra dice algo de ti, y hoy ese dato lo venden otros. ¿Y si el mercado supiera **qué se vende** sin saber **quién lo compra**? ¿Y si las ofertas te encontraran a ti **sin que nadie te busque**?',
    },
    problem: {
      title: 'Tus compras tienen dueño, y no eres tú',
      body: 'Cada compra, cada tarjeta de fidelidad, cada clic: intermediarios de datos y grandes plataformas crean **perfiles sobre ti** y los venden al mejor postor. Las tiendas que no pueden pagarlos **compiten a ciegas**.',
    },
    idea: {
      title: 'Una compra, una señal anónima',
      body: '*Aegis* convierte cada compra en una **señal anónima**. Sumadas, forman una **base de datos pública** del mercado, al alcance de cualquier tienda. Por separado, no dicen nada de nadie. El cliente siempre decide qué se revela.',
    },
    rewards: {
      kicker: 'Un cambio de paradigma',
      title: 'Las ofertas te encuentran a ti',
      body: 'Hasta hoy, para hacerte una oferta, una tienda tenía que saber quién eres: tu nombre, tu edad, qué compras y dónde. Con *Aegis* no necesita saber nada de eso. Tu móvil le **demuestra** que cumples sus condiciones, y tus datos no salen nunca de él.',
      profile: {
        before: 'Hoy: tus intereses y tu historial',
        after: 'Con Aegis: no sale de tu móvil',
        name: 'Charles H.',
        details: '39 años · Wyoming, EE. UU. · charles@ejemplo.com',
        fields: [
          { label: 'Intereses', value: 'Moda, deporte, electrónica' },
          { label: 'Historial', value: '48 compras este año' },
          { label: 'Compró', value: 'Camisetas' },
          { label: 'Color', value: 'Blanco' },
          { label: 'Talla', value: 'M' },
          { label: 'Cuándo', value: 'Hace 12 días' },
        ],
        proof: 'Cumple',
        note: 'Lo único que sale de tu móvil',
        offers: [
          {
            offer: 'Chaqueta negra',
            discount: '−20 %',
            clauses: [
              { text: 'Compró camisetas', field: 2 },
              { text: 'De color blanco', field: 3 },
              { text: 'Talla M o L', field: 4 },
              { text: 'En los últimos 30 días', field: 5 },
            ],
          },
          {
            offer: 'Zapatillas',
            discount: '−15 %',
            clauses: [
              { text: 'Más de 20 compras este año', field: 1 },
              { text: 'Compró en los últimos 30 días', field: 5 },
            ],
          },
          {
            offer: 'Vaqueros',
            discount: '−10 %',
            clauses: [
              { text: 'Compró camisetas', field: 2 },
              { text: 'Talla M', field: 4 },
            ],
          },
        ],
        granted: 'Cupón concedido',
      },
    },
    mission: {
      title: 'Tu misión en esta demo',
      body: 'Explora el mercado público, compra, publica una **señal anónima** y consigue una oferta sin revelar quién eres. Por el camino verás qué pasa detrás de cada paso.',
    },
    ready: {
      title: '¿Empezamos?',
      body: 'La demo guiada arranca por el mercado público y avanza sola a medida que completas cada paso.',
    },
  },

  recap: {
    experienced: {
      title: 'Lo que acabas de hacer',
      body: 'Has convertido una compra en dato de mercado y en credencial, sin dar tus datos. Así cualquier tienda compite con las grandes, y tú conservas la propiedad de tu información:',
      steps: [
        'Recorriste los dos pilares: la base de datos pública del mercado y el catálogo de ofertas',
        'La tienda selló tu recibo sin decir cuál es, y te lo llevaste al móvil',
        'Elegiste qué compartir y una prueba ZK publicó la señal',
        'El agente leyó solo el conjunto, y una tienda publicó su oferta en el catálogo',
        'Demostraste que la cumplías sin enseñar tu compra',
      ],
    },
    flow: {
      title: 'Cómo viaja una compra',
      body: 'De la tienda al mercado en cinco pasos.',
      steps: [
        'La tienda cobra y sella el recibo: publica un compromiso y demuestra que está en el árbol de forma anónima.',
        'El cliente recibe el recibo en un QR y lo guarda en su móvil. El recibo completo nunca va a la cadena.',
        'Cuando quiere, el cliente publica la señal: una prueba ZK de que su recibo está sellado y sin usar. Él decide qué revelar.',
        'El contrato marca el recibo como usado y suma las unidades a los datos públicos.',
        'El agente lee los datos públicos y hace un resumen del mercado en tiempo real.',
      ],
    },
    players: {
      title: 'Quién participa',
      body: 'Cinco piezas, cada una con su papel y sin ver más de lo que necesita.',
      items: [
        { title: 'Tienda', text: 'Cobra y sella el recibo sin mostrar su identidad. Publica ofertas con condiciones para llegar a su cliente ideal.' },
        { title: 'Cliente', text: 'Guarda sus tickets en el móvil y decide cuándo publicar la señal y qué se publica.' },
        { title: 'Midnight', text: 'Ejecuta el contrato y verifica las pruebas. Guarda el registro de tiendas y los contadores públicos.' },
        { title: 'Mercado público', text: 'Cualquiera puede ver lo que ocurre en el mercado en tiempo real.' },
        { title: 'Agente de IA', text: 'Lee solo las señales anónimas y escribe un informe personalizado para cada tienda.' },
      ],
    },
    publicPrivate: {
      title: 'Qué es público y qué no',
      body: 'Lo que cualquiera puede ver en la cadena, y lo que nunca sale de tu móvil.',
      columns: [
        {
          title: 'Público en Midnight',
          items: [
            'Una tienda registrada selló un recibo, sin decir cuál',
            'El compromiso del recibo',
            'La información de cada recibo que el cliente decide publicar',
            'Los contadores de cada categoría',
            'Las ofertas de las tiendas y cuántas personas han aplicado',
          ],
        },
        {
          title: 'Solo en tu móvil',
          items: [
            'El recibo completo: productos, importe, tarjeta, etc.',
            'La tienda en la que compraste',
            'Tu perfil de compra',
            'La propiedad de tus datos',
          ],
        },
      ],
    },
    pieces: {
      title: 'Construido sobre Midnight',
      body: 'Lo que *Aegis* usa de Midnight, y dónde leer más.',
    },
    disclaimer: {
      title: 'Sobre esta demo',
      body: 'Esto es una **demo** sobre **Preprod**, la red de pruebas de Midnight. Las tiendas y los productos son inventados y las señales no tienen valor real. Lo que sí es real: cada paso es una **transacción de verdad**, con una prueba de conocimiento cero que cualquiera puede verificar.',
    },
    start: {
      title: 'Sigue por tu cuenta',
      body: 'El código es abierto. Puedes desplegar tu propio contrato y probarlo tú mismo.',
    },
  },

  stackGroups: ['Midnight', 'Herramientas'],
  stack: {
    compact: { title: 'Compact', text: 'El lenguaje del contrato: los circuitos que prueban cada paso y los contadores públicos.' },
    proofServer: { title: 'Proof server', text: 'Genera las pruebas de conocimiento cero, en *Aegis* o en tu propio equipo.' },
    disclosure: { title: 'Revelación selectiva', text: 'Cada cliente decide qué se hace público de su compra y qué demuestra con ella. El resto se queda en su móvil.' },
    indexer: { title: 'Indexer', text: 'Lee el estado público del contrato y sigue cada transacción en directo.' },
    dust: { title: 'Comisiones patrocinadas', text: 'El recurso con el que se pagan las comisiones. Aquí puede pagarlas *Aegis* por ti.' },
    midnightJs: { title: 'Midnight.js', text: 'El SDK con el que se construyen, prueban y envían las transacciones.' },
    wallets: { title: 'Lace y 1AM', text: 'Wallets de Midnight: firman y pagan desde el navegador con el DApp Connector.' },
  },

  mission: {
    buy: { title: 'Compra', text: 'en la caja de la tienda' },
    choose: { title: 'Elige qué compartir', text: 'y publica la señal' },
    watch: { title: 'Explora el mercado', text: 'y su catálogo de ofertas' },
    offer: { title: 'Consigue una oferta', text: 'demostrando que la cumples' },
  },

  resources: {
    repo: { title: 'Repositorio', text: 'El código de *Aegis*: el contrato, el backend y esta web.' },
    docs: { title: 'Documentación de Midnight', text: 'Compact, pruebas ZK y cómo construir sobre Midnight.' },
    contact: { title: 'Contacto', text: 'alvaro@tricubo.tech' },
  },

  tour: {
    market: {
      title: 'Una base de datos pública del mercado',
      body: 'Esto es lo que *Aegis* pone al alcance de cualquier tienda: qué se vende, qué sube y qué baja, y qué días se compra. Cifras que viven en Midnight y cualquiera puede comprobar.\n\nCada una sale de una **compra verificada**. Ninguna dice quién compró.',
    },
    buyers: {
      title: 'Quién compra, sin saber quién',
      body: 'Los clientes deciden qué compartir de cada compra: cuánto gastan, qué día compran, su edad. Siempre en **franjas**, nunca la cifra exacta. Los detalles de cada compra (color, talla...) no salen nunca del móvil, pero sirven para demostrar que el cliente cumple una oferta.\n\nEn el **laboratorio** cualquiera cruza estos datos: qué edades compran más calzado, qué días se gasta más, en qué franja de precio se mueve cada producto. Es el estudio de mercado que antes solo podía pagarse una gran cadena, ahora al alcance de cualquier tienda.\n\nLas celdas con muy pocas compras se ocultan para que nadie quede señalado.',
    },
    board: {
      title: 'Ofertas más poderosas que nunca',
      body: 'El segundo pilar de *Aegis*: ofertas **altamente dirigidas**. ¿Te imaginas recibir un descuento en una tienda por haber comprado en otra? Con *Aegis*, una tienda llega a los **clientes de su competencia**, elegidos por lo que compraron, sin saber quiénes son. Hasta hoy, eso solo podía hacerlo quien tenía tus datos.\n\nEl cliente aplica: demuestra que cumple las exigencias de la oferta con los recibos de su móvil, sin decir cuáles, de dónde son, ni quién es. A cambio recibe un **cupón** de un solo uso. La tienda gana un cliente nuevo y nadie ha entregado un solo dato privado.',
    },
    wallet: {
      title: 'Conecta tu wallet (opcional)',
      body: '¿De dónde sale todo esto? De compras como la que vas a hacer ahora, desde la caja de una tienda hasta el mercado. Cada paso será una **transacción real** en Midnight.\n\nPuedes firmarlas tú con **Lace** o **1AM** desde el ordenador, o seguir sin conectar nada: *Aegis* paga las comisiones por ti.',
    },
    addToCart: {
      title: 'Añade algo a la cesta',
      body: 'Todo empieza con un simple gesto: una compra. Cada producto tiene una **categoría** y una **subcategoría** que lo identifican, por ejemplo Moda › Calzado.\n\nEso es lo mínimo que verá la cadena, y basta para analizar el mercado. El resto de la información no se pierde: la talla, el color y el importe se quedan en tu recibo, y más adelante te servirán para **demostrar** que cumples una oferta, sin enseñarlos.',
      todo: 'Añade un producto a la cesta',
    },
    charge: {
      title: 'La tienda sella el recibo',
      body: 'Al cobrar, la tienda no sube el recibo a la cadena. Publica un **compromiso**: un sobre cerrado que prueba que el recibo existe, sin dejar ver lo que hay dentro.\n\nCon una **prueba ZK** demuestra que está en el **registro de tiendas** sin decir cuál es. Así nadie puede inventarse compras y falsear el mercado.',
      todo: 'Pulsa «Cobrar y generar QR»',
    },
    ticket: {
      title: 'El recibo viaja contigo',
      body: 'El recibo completo no está en ninguna base de datos: viaja en un **QR** y se guarda **solo en tu móvil**, sin cuenta ni servidor detrás. Puedes escanearlo con tu móvil de verdad o seguir aquí.\n\nLa tienda ya ha sellado el sobre. Ahora decides tú qué hacer con él.',
      todo: 'Pulsa «Publicar señal» en el ticket nuevo',
    },
    share: {
      title: 'Tus datos, tu decisión',
      body: 'Hoy, otros deciden qué se sabe de tus compras. Aquí decides **tú**: es la **revelación selectiva**. La subcategoría y las unidades van siempre. La franja de importe, el día de compra, tu edad y tu ticket medio, solo si los marcas.\n\nA Midnight tu recibo nunca llega, sino una **prueba** de que lo selló una tienda registrada y nadie lo ha usado. Desde ese momento la compra es también tu **credencial** para conseguir ofertas.',
      todo: 'Publica la señal',
    },
    offer: {
      title: 'Del informe a la oferta',
      body: 'Ponte en la piel de **Bazar Olmo**, una tienda cualquiera. Su **agente de IA** lee las cifras públicas, le explica qué sube y qué baja y le propone una oferta.\n\nBazar Olmo elige a quién busca: por ejemplo, quien compró eso mismo **en otra tienda**. No recibirá ninguna lista. Los clientes demostrarán que cumplen.',
      todo: 'Pulsa «Publicar oferta»',
    },
    apply: {
      title: 'Tu recibo es tu credencial',
      body: 'Tu móvil ha comparado la oferta con tus compras **sin enviar nada**, y una la cumple. Al aplicar, una **prueba ZK** le dice a Midnight «tengo una compra verificada que cumple», sin decir cuál, ni tu talla, ni quién eres.\n\nA cambio recibes un **cupón** que vale una sola vez, y solo en la tienda que hizo la oferta. Bazar Olmo gana un cliente nuevo sin comprarle datos a nadie.',
      todo: 'Pulsa «Aplicar» en la oferta',
    },
    explore: {
      title: 'Ahora, por tu cuenta',
      body: 'Ya has seguido el recorrido completo. Ahora la demo es tuya: canjea tu cupón en **Mi tienda**, recorre el catálogo y los sectores, publica otra oferta, deja una reseña verificada o haz más compras.\n\nCuando quieras, el resumen repasa todo lo que has visto.',
    },
  },
};
