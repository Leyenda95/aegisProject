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
      body: 'Every purchase, every loyalty card, every click: data brokers and big platforms build **profiles about you** and sell them to the highest bidder. Small shops, which cannot afford them, **compete blind**.',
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
      body: 'Buy, publish an **anonymous signal** and get an offer without revealing who you are. Along the way you will see what happens behind each step.',
    },
    ready: {
      title: 'Ready to begin?',
      body: 'The guided demo starts with your Midnight wallet and moves on by itself as you complete each step.',
    },
  },

  recap: {
    experienced: {
      title: 'What you just did',
      body: 'You turned a purchase into market data and into a credential, without giving away your data. That is how small shops compete with the big ones, and you keep ownership of your information:',
      steps: [
        'You checked on Midnight that the store is registered',
        'The store sealed your receipt without saying which one it is, and you took it to your phone',
        'You chose what to share and a ZK proof published the signal',
        'Your signal added to the public figures, and the agent only read the whole',
        'Another store published an offer, and you proved you met it without showing your purchase',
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
    beyond: {
      title: 'Beyond commerce',
      body: 'The purchase is just the example. The same idea works wherever you need to **count without watching** and **prove without showing**: a registered issuer seals a fact, and the person decides when to publish it and what to prove with it. Surveys, public transport, event attendance or the requirements of a clinical trial.',
    },
    pieces: {
      title: 'Built on Midnight',
      body: 'What *Aegis* uses from Midnight, and where to read more.',
    },
    disclaimer: {
      title: 'Before we start',
      body: 'This is a **demo** on **Preprod**, the Midnight test network. The store and the products are made up and the signals have no real value. What is real: every step is an **actual transaction**, with a zero-knowledge proof anyone can verify.',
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
    watch: { title: 'Watch the market', text: 'with your purchase in it' },
    offer: { title: 'Get an offer', text: 'by proving you qualify' },
  },

  resources: {
    repo: { title: 'Repository', text: 'The *Aegis* code: the contract, the backend and this website.' },
    docs: { title: 'Midnight docs', text: 'Compact, ZK proofs and how to build on Midnight.' },
    contact: { title: 'Get in touch', text: 'alvaro@tricubo.tech' },
  },

  tour: {
    wallet: {
      title: 'Connect your wallet (optional)',
      body: 'You are about to follow a purchase from a store\'s till all the way to the public market, and every step will be a **real transaction** on Midnight.\n\nYou can sign them yourself with **Lace** or **1AM** on a computer, or carry on without connecting anything: *Aegis* pays the fees for you.',
    },
    registry: {
      title: 'A registry you can trust',
      body: 'If anyone could seal receipts, anyone could make up purchases and fake the market. That is why stores sign up, and their **public key** goes into a **Merkle tree**, a compact list kept in the contract.\n\nThat way, every small shop knows the figures it reads come from real purchases.',
      todo: 'Press "Check registry"',
    },
    addToCart: {
      title: 'Add something to the basket',
      body: 'It all starts as usual: someone buys something. Every product carries a **category** and a **subcategory**, for example Fashion › Shoes.\n\nThat is the minimum that will reach the market, and it is enough to know what sells. The rest is not lost: size, colour and amount stay in your receipt, and later they will let you **prove** you meet an offer, without showing them.',
      todo: 'Add a product to the basket',
    },
    charge: {
      title: 'The store issues the receipt',
      body: 'At checkout, the store does not put the receipt on-chain. It publishes a **commitment**: a sealed envelope that proves the receipt exists without showing what is inside.\n\nAt the same time, with a **ZK proof**, it shows it is in the registry **without saying which store it is**. Midnight checks it and the envelope is sealed.',
      todo: 'Press "Charge & generate QR"',
    },
    receipt: {
      title: 'The receipt travels with you',
      body: 'The full receipt is not in any database. It travels inside this **QR**, and no server ever reads it.\n\nScan it with your phone to live the real flow, or carry on here. Either way the receipt is already yours, and later you will choose which information from it you want to share.',
    },
    ticket: {
      title: 'The receipt, on your phone',
      body: 'The *Aegis* app keeps receipts **only on your device**, with no account or server behind it. At the top is the one you just received. Below, your earlier purchases.\n\nThe store has already sealed the envelope. Now you decide what to do with it.',
      todo: 'Press "Publish signal" on the new receipt',
    },
    share: {
      title: 'Your data, your decision',
      body: 'Today, others decide what is known about your purchases. Here **you** decide: this is **selective disclosure**, and whatever you do not share stays on your phone.\n\nWhat reaches Midnight is not your receipt but a **ZK proof** that a registered store sealed it and nobody has used it. Midnight verifies it without seeing anything else, and from then on the purchase is also your **credential** for offers.',
      todo: 'Publish the signal',
    },
    market: {
      title: 'Your signal now counts',
      body: 'In a few seconds, your signal will be part of the **public figures**, which live on Midnight and anyone can check. Here you can compare periods and watch the latest signals live.\n\nAnyone can see that one more signal has arrived. Nobody knows it was you. And a small shop, somewhere, knows a little better what to sell.',
    },
    report: {
      title: 'A small store, with the vision of a big one',
      body: 'This is what everything before is for. An **AI agent** reads the public figures and tells each store what is rising, what is falling and what to do to sell more.\n\nWhat only the big chains could afford before is now within reach of any store. And without any customer giving up their privacy.',
    },
    offer: {
      title: 'From the report to the offer',
      body: 'Knowing what sells is half of it. The other half is **reaching whoever buys it**.\n\nStep into the shoes of **Elm Bazaar**, a local shop that wants new customers. It can offer shoes to anyone who bought trousers in the last 30 days, or a black jacket to anyone who bought white T-shirts, **at any store**. Publish its offer and say who it is looking for: it will get no list, the customers will be the ones proving they qualify.',
      todo: 'Press "Publish offer"',
    },
    apply: {
      title: 'Your receipt is your credential',
      body: 'Your phone compared the offer with your purchases **without sending anything**, and one of them meets it. When you apply, a **ZK proof** tells Midnight "I hold a verified purchase that meets this", without saying which one, your size or who you are.\n\nIn return you get a **coupon** that works only once, and only at the store that made the offer. Elm Bazaar wins a new customer without buying anyone\'s data.',
      todo: 'Press "Apply" on the offer',
    },
    explore: {
      title: 'Now, on your own',
      body: 'You have followed the whole journey. Now the demo is yours: redeem your coupon at the store, publish another offer, rate the store with a verified review or make more purchases.\n\nWhenever you want, the recap goes over everything you saw.',
    },
  },
};
