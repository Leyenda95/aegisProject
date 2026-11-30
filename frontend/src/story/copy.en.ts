import type { StoryCopy } from './copy.ts';

export const storyEn: StoryCopy = {
  ui: {
    backToStart: 'Back to the start',
    skipIntro: 'Skip intro',
    repository: 'Repository',
    backToDemo: '← Back to the demo',
    resetToIntro: '↺ Back to the intro',
    slideOf: (n, total) => `${n} of ${total}`,
    keysHint: 'Use the arrow keys or click to navigate',
    previous: 'Previous',
    next: 'Next',
    startJourney: 'Start the journey',
    behindTheScenes: 'Behind the scenes',
    back: 'Back',
    yourTurn: 'Your turn',
    stepDone: 'Done',
    switchToFree: 'Explore freely',
    switchToTour: 'Guided tour',
    exploreFreely: 'Explore freely',
    seeRecap: 'See the recap',
    showMore: 'Show more',
    showLess: 'Show less',
  },

  art: { store: 'Store', customer: 'Customer', midnight: 'Midnight', market: 'Market', agent: 'AI agent' },

  intro: {
    welcome: {
      kicker: 'Welcome to',
      title: 'Aegis',
      body: 'Every purchase says something about you, and today others sell that data. What if the market knew **what sells** without knowing **who bought it**? What if offers found you **without anyone looking for you**?',
    },
    problem: {
      title: 'Your purchases have an owner, and it is not you',
      body: 'Every purchase, every loyalty card, every click: data brokers and big platforms build **profiles about you** and sell them to the highest bidder. Stores that cannot afford them **compete blind**.',
    },
    idea: {
      title: 'One purchase, one anonymous signal',
      body: '*Aegis* turns every purchase into an **anonymous signal**. Added together, they form a **public database** of the market, available to any store. On their own, they say nothing about anyone. The customer always decides what is revealed.',
    },
    rewards: {
      kicker: 'A paradigm shift',
      title: 'Offers find you',
      body: 'Until now, to make you an offer, a store had to know who you are: your name, your age, what you buy and where. With *Aegis* it needs none of that. Your phone **proves** you meet its conditions, and your data never leaves it.',
      profile: {
        before: 'Today: your interests and your history',
        after: 'With Aegis: it never leaves your phone',
        name: 'Charles H.',
        details: '39 · Wyoming, USA · charles@example.com',
        fields: [
          { label: 'Interests', value: 'Fashion, sports, electronics' },
          { label: 'History', value: '48 purchases this year' },
          { label: 'Bought', value: 'T-shirts' },
          { label: 'Colour', value: 'White' },
          { label: 'Size', value: 'M' },
          { label: 'When', value: '12 days ago' },
        ],
        proof: 'Qualifies',
        note: 'The only thing that leaves your phone',
        offers: [
          {
            offer: 'Black jacket',
            discount: '−20%',
            clauses: [
              { text: 'Bought T-shirts', field: 2 },
              { text: 'In white', field: 3 },
              { text: 'Size M or L', field: 4 },
              { text: 'In the last 30 days', field: 5 },
            ],
          },
          {
            offer: 'Trainers',
            discount: '−15%',
            clauses: [
              { text: 'Over 20 purchases this year', field: 1 },
              { text: 'Bought in the last 30 days', field: 5 },
            ],
          },
          {
            offer: 'Jeans',
            discount: '−10%',
            clauses: [
              { text: 'Bought T-shirts', field: 2 },
              { text: 'Size M', field: 4 },
            ],
          },
        ],
        granted: 'Coupon granted',
      },
    },
    mission: {
      title: 'Your mission in this demo',
      body: 'Explore the public market, buy, publish an **anonymous signal** and get an offer without revealing who you are. Along the way you will see what happens behind each step.',
    },
    ready: {
      title: 'Ready to begin?',
      body: 'The guided demo starts with the public market and moves on by itself as you complete each step.',
    },
  },

  recap: {
    experienced: {
      title: 'What you just did',
      body: 'You turned a purchase into market data and into a credential, without giving away your data. That is how any store competes with the big ones, and you keep ownership of your information:',
      steps: [
        'You walked through both pillars: the public market database and the offers catalog',
        'The store sealed your receipt without saying which one it is, and you took it to your phone',
        'You chose what to share and a ZK proof published the signal',
        'The agent read only the whole, and a store published its offer in the catalog',
        'You proved you met it without showing your purchase',
      ],
    },
    flow: {
      title: 'How a purchase travels',
      body: 'From the store to the market in five steps.',
      steps: [
        'The store charges and seals the receipt: it publishes a commitment and proves, anonymously, that it is in the tree.',
        'The customer gets the receipt as a QR and keeps it on their phone. The full receipt never goes on-chain.',
        'Whenever they want, the customer publishes the signal: a ZK proof that their receipt is sealed and unused. They decide what to reveal.',
        'The contract marks the receipt as used and adds the units to the public data.',
        'The agent reads the public data and summarises the market in real time.',
      ],
    },
    players: {
      title: 'Who takes part',
      body: 'Five pieces, each with its own role, and none sees more than it needs.',
      items: [
        { title: 'Store', text: 'Charges and seals the receipt without showing its identity. Publishes offers with conditions to reach its ideal customer.' },
        { title: 'Customer', text: 'Keeps their tickets on their phone and decides when to publish the signal and what gets published.' },
        { title: 'Midnight', text: 'Runs the contract and verifies the proofs. Keeps the store registry and the public counters.' },
        { title: 'Public market', text: 'Anyone can see what is happening in the market, in real time.' },
        { title: 'AI agent', text: 'Reads only the anonymous signals and writes a personalised report for each store.' },
      ],
    },
    publicPrivate: {
      title: 'What is public and what is not',
      body: 'What anyone can see on-chain, and what never leaves your phone.',
      columns: [
        {
          title: 'Public on Midnight',
          items: [
            'That a registered store sealed a receipt, not which one',
            'The receipt commitment',
            'The information from each receipt that the customer decides to publish',
            'The counters for each category',
            'Store offers and how many people have applied',
          ],
        },
        {
          title: 'Only on your phone',
          items: [
            'The full receipt: products, amount, card, etc.',
            'The store where you bought',
            'Your shopping profile',
            'Ownership of your data',
          ],
        },
      ],
    },
    pieces: {
      title: 'Built on Midnight',
      body: 'What *Aegis* uses from Midnight, and where to read more.',
    },
    disclaimer: {
      title: 'About this demo',
      body: 'This is a **demo** on **Preprod**, the Midnight test network. The stores and the products are made up and the signals have no real value. What is real: every step is an **actual transaction**, with a zero-knowledge proof anyone can verify.',
    },
    start: {
      title: 'Carry on by yourself',
      body: 'The code is open. You can deploy your own contract and try it yourself.',
    },
  },

  stackGroups: ['Midnight', 'Tools'],
  stack: {
    compact: { title: 'Compact', text: 'The contract language: the circuits that prove each step and the public counters.' },
    proofServer: { title: 'Proof server', text: 'Generates the zero-knowledge proofs, at *Aegis* or on your own machine.' },
    disclosure: { title: 'Selective disclosure', text: 'Each customer decides what becomes public about their purchase and what they prove with it. The rest stays on their phone.' },
    indexer: { title: 'Indexer', text: 'Reads the public contract state and follows every transaction live.' },
    dust: { title: 'Sponsored fees', text: 'The resource that pays the fees. Here *Aegis* can pay them for you.' },
    midnightJs: { title: 'Midnight.js', text: 'The SDK used to build, prove and send the transactions.' },
    wallets: { title: 'Lace and 1AM', text: 'Midnight wallets: they sign and pay from the browser with the DApp Connector.' },
  },

  mission: {
    buy: { title: 'Buy', text: 'at the store till' },
    choose: { title: 'Choose what to share', text: 'and publish the signal' },
    watch: { title: 'Explore the market', text: 'and its offers catalog' },
    offer: { title: 'Get an offer', text: 'by proving you qualify' },
  },

  resources: {
    repo: { title: 'Repository', text: 'The *Aegis* code: the contract, the backend and this website.' },
    docs: { title: 'Midnight docs', text: 'Compact, ZK proofs and how to build on Midnight.' },
    contact: { title: 'Get in touch', text: 'alvaro@tricubo.tech' },
  },

  tour: {
    market: {
      title: 'A public market database',
      body: 'This is what *Aegis* puts within reach of any store: what sells, what is rising and what is falling, and which days people buy. Figures that live on Midnight and anyone can check.\n\nEach one comes from a **verified purchase**. None of them says who bought.',
    },
    buyers: {
      title: 'Who buys, without knowing who',
      body: 'Customers decide what to share from each purchase: how much they spend, which day they buy, their age. Always in **bands**, never the exact figure. The details of each purchase (colour, size...) never leave the phone, but they let the customer prove they meet an offer.\n\nIn the **lab** anyone can cross this data: which ages buy the most shoes, which days people spend the most, which price band each product moves in. It is the market research that only a big chain could pay for before, now within reach of any store.\n\nCells with very few purchases are hidden so that nobody gets singled out.',
    },
    board: {
      title: 'Offers more powerful than ever',
      body: 'The second pillar of *Aegis*: **highly targeted** offers. Imagine getting a discount at one store for having bought at another. With *Aegis*, a store reaches **its competitors\' customers**, chosen by what they bought, without knowing who they are. Until now, only whoever held your data could do that.\n\nThe customer applies: they prove they meet the offer\'s requirements with the receipts on their phone, without saying which ones, where they are from, or who they are. In return they get a single-use **coupon**. The store wins a new customer and nobody has handed over a single piece of private data.',
    },
    wallet: {
      title: 'Connect your wallet (optional)',
      body: 'Where does all this come from? From purchases like the one you are about to make, from a store\'s till all the way to the market. Every step will be a **real transaction** on Midnight.\n\nYou can sign them yourself with **Lace** or **1AM** on a computer, or carry on without connecting anything: *Aegis* pays the fees for you.',
    },
    addToCart: {
      title: 'Add something to the basket',
      body: 'It all starts with a simple gesture: a purchase. Every product has a **category** and a **subcategory** that identify it, for example Fashion › Shoes.\n\nThat is the minimum the chain will see, and it is enough to analyse the market. The rest of the information is not lost: size, colour and amount stay in your receipt, and later they will let you **prove** you meet an offer, without showing them.',
      todo: 'Add a product to the basket',
    },
    charge: {
      title: 'The store seals the receipt',
      body: 'At checkout, the store does not put the receipt on-chain. It publishes a **commitment**: a sealed envelope that proves the receipt exists without showing what is inside.\n\nWith a **ZK proof** it shows it is in the **store registry** without saying which store it is. That way nobody can make up purchases and fake the market.',
      todo: 'Press "Charge & generate QR"',
    },
    ticket: {
      title: 'The receipt travels with you',
      body: 'The full receipt is not in any database: it travels in a **QR** and is kept **only on your phone**, with no account or server behind it. You can scan it with your real phone or carry on here.\n\nThe store has already sealed the envelope. Now you decide what to do with it.',
      todo: 'Press "Publish signal" on the new receipt',
    },
    share: {
      title: 'Your data, your decision',
      body: 'Today, others decide what is known about your purchases. Here **you** decide: this is **selective disclosure**. The subcategory and the units always go. The amount band, the purchase day, your age and your average ticket, only if you tick them.\n\nYour receipt never reaches Midnight, only a **proof** that a registered store sealed it and nobody has used it. From then on the purchase is also your **credential** for offers.',
      todo: 'Publish the signal',
    },
    offer: {
      title: 'From the report to the offer',
      body: 'Step into the shoes of **Elm Bazaar**, an ordinary store. Its **AI agent** reads the public figures, tells it what is rising and what is falling, and suggests an offer.\n\nElm Bazaar chooses who it is looking for: for example, anyone who bought that same thing **at another store**. It won\'t receive a list. Customers will prove they qualify.',
      todo: 'Press "Publish offer"',
    },
    apply: {
      title: 'Your receipt is your credential',
      body: 'Your phone compared the offer with your purchases **without sending anything**, and one of them meets it. When you apply, a **ZK proof** tells Midnight "I hold a verified purchase that meets this", without saying which one, your size or who you are.\n\nIn return you get a **coupon** that works only once, and only at the store that made the offer. Elm Bazaar wins a new customer without buying anyone\'s data.',
      todo: 'Press "Apply" on the offer',
    },
    explore: {
      title: 'Now, on your own',
      body: 'You have followed the whole journey. Now the demo is yours: redeem your coupon in **My store**, browse the catalog and the sectors, publish another offer, leave a verified review or make more purchases.\n\nWhenever you want, the recap goes over everything you saw.',
    },
  },
};
