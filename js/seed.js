/* =========================================================
   FaunaLog — Metadados taxonômicos, contextos e dados de exemplo
   ========================================================= */

window.FaunaLog = window.FaunaLog || {};

window.FaunaLog.Meta = {
  categories: [
    { id: 'mamifero', label: 'Mamíferos', emoji: '🐆', color: '#b45309' },
    { id: 'ave', label: 'Aves', emoji: '🦜', color: '#0f766e' },
    { id: 'reptil', label: 'Répteis', emoji: '🐊', color: '#4d7c0f' },
    { id: 'anfibio', label: 'Anfíbios', emoji: '🐸', color: '#15803d' },
    { id: 'marinho', label: 'Marinhos & Peixes', emoji: '🐋', color: '#0369a1' },
    { id: 'inseto', label: 'Insetos & Outros', emoji: '🦋', color: '#7e22ce' }
  ],

  contexts: [
    { id: 'casa', label: 'Em casa / Quintal', short: 'Em casa', emoji: '🏡' },
    { id: 'parque', label: 'Parque / Cidade', short: 'Parque', emoji: '🌳' },
    { id: 'trilha', label: 'Trilha / Natureza', short: 'Trilha', emoji: '🥾' },
    { id: 'viagem', label: 'Viagem', short: 'Viagem', emoji: '✈️' },
    { id: 'outro', label: 'Outro', short: 'Outro', emoji: '🐾' }
  ],

  albumTypes: [
    { id: 'cotidiano', label: 'Dia a dia / Quintal', emoji: '🏡' },
    { id: 'parque', label: 'Parque / Reserva', emoji: '🌳' },
    { id: 'trilha', label: 'Trilhas & Passeios', emoji: '🥾' },
    { id: 'viagem', label: 'Viagem / Expedição', emoji: '✈️' },
    { id: 'tema', label: 'Coleção Temática', emoji: '📚' }
  ],

  rarities: {
    comum: { label: 'Comum', rank: 1 },
    incomum: { label: 'Incomum', rank: 2 },
    raro: { label: 'Raro', rank: 3 },
    epico: { label: 'Épico', rank: 4 }
  },

  conservation: {
    NE: 'Não avaliado (NE)',
    LC: 'Pouco preocupante (LC)',
    NT: 'Quase ameaçada (NT)',
    VU: 'Vulnerável (VU)',
    EN: 'Em perigo (EN)',
    CR: 'Criticamente em perigo (CR)'
  },

  getCategory(id) {
    return this.categories.find(c => c.id === id) || this.categories[0];
  },

  getContext(id) {
    return this.contexts.find(c => c.id === id) || this.contexts[4];
  },

  getAlbumType(id) {
    return this.albumTypes.find(t => t.id === id) || this.albumTypes[4];
  },

  evaluateAchievements(sightings, trips) {
    const list = sightings || [];
    const albums = trips || [];
    const uniqueByCat = (catId) =>
      new Set(
        list
          .filter((s) => s.category === catId)
          .map((s) => ((s.scientificName || s.name || '').trim().toLowerCase()))
          .filter(Boolean)
      ).size;

    const totalPhotos = list.reduce((acc, s) => acc + ((s.photos && s.photos.length) || 0), 0);
    const smallFauna = list.filter((s) => ['inseto', 'reptil', 'anfibio'].includes(s.category)).length;
    const marine = list.filter((s) => s.category === 'marinho').length;
    const withGPS = list.filter(
      (s) => typeof s.lat === 'number' && !isNaN(s.lat) && typeof s.lng === 'number' && !isNaN(s.lng)
    ).length;
    const rareOrEpic = list.filter((s) => s.rarity === 'raro' || s.rarity === 'epico').length;
    const threatened = list.filter((s) => ['VU', 'EN', 'CR'].includes(s.conservation)).length;

    const defs = [
      { id: 'first', emoji: '🌱', title: 'Primeiro Avistamento', desc: 'Salvar o primeiro animal no seu diário', current: list.length, target: 1 },
      { id: 'birds', emoji: '🦜', title: 'Observador de Aves', desc: 'Registrar 3 espécies diferentes de aves', current: uniqueByCat('ave'), target: 3 },
      { id: 'mammals', emoji: '🐆', title: 'Rastreador de Mamíferos', desc: 'Registrar 2 espécies diferentes de mamíferos', current: uniqueByCat('mamifero'), target: 2 },
      { id: 'small', emoji: '🦋', title: 'Olho nos Detalhes', desc: 'Observar um inseto, réptil ou anfíbio', current: smallFauna, target: 1 },
      { id: 'marine', emoji: '🐋', title: 'Vida nas Águas', desc: 'Registrar um animal marinho ou peixe', current: marine, target: 1 },
      { id: 'photo', emoji: '📸', title: 'Fotógrafo de Campo', desc: 'Guardar 5 ou mais fotos no diário', current: totalPhotos, target: 5 },
      { id: 'traveler', emoji: '🧭', title: 'Viajante Naturalista', desc: 'Criar 2 ou mais álbuns ou expedições', current: albums.length, target: 2 },
      { id: 'cartographer', emoji: '🗺️', title: 'Cartógrafo da Fauna', desc: 'Mapear 5 avistamentos com GPS', current: withGPS, target: 5 },
      { id: 'epic', emoji: '✨', title: 'Encontro Inesquecível', desc: 'Registrar um animal Raro ou Épico', current: rareOrEpic, target: 1 },
      { id: 'guardian', emoji: '🛡️', title: 'Guardião da Biodiversidade', desc: 'Registrar uma espécie ameaçada (VU, EN ou CR)', current: threatened, target: 1 }
    ];

    return defs.map((a) => ({
      ...a,
      unlocked: a.current >= a.target,
      pct: Math.min(100, Math.round((a.current / a.target) * 100))
    }));
  }
};

window.FaunaLog.Seed = {
  trips: [
    {
      id: 'album-quintal-bairro',
      name: 'Quintal & Parque do Bairro',
      type: 'cotidiano',
      destination: 'Perto de casa',
      biome: 'Área urbana / Jardim',
      startDate: '',
      endDate: '',
      description: 'Registro contínuo das aves, borboletas e pequenos animais que aparecem no jardim, na janela e nos parques da cidade.'
    },
    {
      id: 'trip-pantanal-2026',
      name: 'Expedição Pantanal Norte',
      type: 'viagem',
      destination: 'Porto Jofre & Transpantaneira, MT',
      biome: 'Pantanal',
      startDate: '2026-08-10',
      endDate: '2026-08-17',
      description: 'Travessia fotográfica pela Transpantaneira até os rios Cuiabá e Três Irmãos durante a estação seca, época ideal para observar onças-pintadas e aves aquáticas.'
    },
    {
      id: 'trip-bahia-2026',
      name: 'Litoral da Bahia & Abrolhos',
      type: 'viagem',
      destination: 'Caravelas & Praia do Forte, BA',
      biome: 'Costa Marinha',
      startDate: '2026-09-04',
      endDate: '2026-09-11',
      description: 'Navegação para avistamento de baleias-jubarte na temporada reprodutiva e mergulho de superfície nos recifes costeiros.'
    },
    {
      id: 'trip-iguacu-2026',
      name: 'Parque Nacional do Iguaçu',
      type: 'parque',
      destination: 'Foz do Iguaçu, PR',
      biome: 'Mata Atlântica',
      startDate: '2026-10-18',
      endDate: '2026-10-22',
      description: 'Trilhas matinais pelo Parque Nacional com foco em observação de aves, mamíferos silvestres e borboletas da floresta estacional.'
    }
  ],

  sightings: [
    {
      id: 'sight-onca-01',
      name: 'Onça-pintada',
      scientificName: 'Panthera onca',
      category: 'mamifero',
      context: 'viagem',
      rarity: 'epico',
      conservation: 'NT',
      tripId: 'trip-pantanal-2026',
      date: '2026-08-14',
      time: '16:45',
      location: 'Encontro das Águas — Rio Cuiabá, Porto Jofre',
      country: 'Brasil',
      lat: -17.3592,
      lng: -56.7745,
      count: 1,
      habitat: 'Pantanal / Áreas alagadas',
      behavior: 'Descansando no barranco ao entardecer',
      notes: 'Macho adulto muito tranquilo na margem arenosa sob luz dourada. Ficamos de barco a cerca de 35 metros observando por quase 20 minutos antes de ele entrar na mata ciliar.',
      favorite: true,
      photos: ['assets/onca-pintada.jpg'],
      createdAt: '2026-08-14T20:10:00Z'
    },
    {
      id: 'sight-arara-02',
      name: 'Arara-azul-grande',
      scientificName: 'Anodorhynchus hyacinthinus',
      category: 'ave',
      context: 'viagem',
      rarity: 'raro',
      conservation: 'VU',
      tripId: 'trip-pantanal-2026',
      date: '2026-08-12',
      time: '07:20',
      location: 'Pousada na Transpantaneira, Km 65 — Poconé',
      country: 'Brasil',
      lat: -16.5068,
      lng: -56.6189,
      count: 2,
      habitat: 'Pantanal / Áreas alagadas',
      behavior: 'Alimentando-se de frutos de acuri',
      notes: 'Casal vocalizando alto logo após o nascer do sol nas palmeiras próximas à sede. Plumagem azul-cobalto impressionante contra o verde da copa.',
      favorite: true,
      photos: ['assets/arara-azul.jpg'],
      createdAt: '2026-08-12T12:00:00Z'
    },
    {
      id: 'sight-baleia-03',
      name: 'Baleia-jubarte',
      scientificName: 'Megaptera novaeangliae',
      category: 'marinho',
      context: 'viagem',
      rarity: 'epico',
      conservation: 'LC',
      tripId: 'trip-bahia-2026',
      date: '2026-09-07',
      time: '10:15',
      location: 'Arquipélago de Abrolhos — Caravelas',
      country: 'Brasil',
      lat: -17.9631,
      lng: -38.7042,
      count: 3,
      habitat: 'Oceano / Costa marinha',
      behavior: 'Exibição de nadadeira caudal (mergulho profundo)',
      notes: 'Grupo com fêmea, filhote e escolta. Conseguimos registrar a cauda erguida inteira fora d’água com o motor da embarcação desligado à distância regulamentar.',
      favorite: true,
      photos: ['assets/baleia-jubarte.jpg'],
      createdAt: '2026-09-07T15:30:00Z'
    },
    {
      id: 'sight-tucano-04',
      name: 'Tucano-toco',
      scientificName: 'Ramphastos toco',
      category: 'ave',
      context: 'trilha',
      rarity: 'incomum',
      conservation: 'LC',
      tripId: 'trip-iguacu-2026',
      date: '2026-10-19',
      time: '08:05',
      location: 'Trilha das Cataratas — Parque Nacional do Iguaçu',
      country: 'Brasil',
      lat: -25.6953,
      lng: -54.4367,
      count: 2,
      habitat: 'Mata Atlântica',
      behavior: 'Empoleirado observando o dossel',
      notes: 'Pousou bem próximo ao mirante inicial durante a névoa leve da manhã, destacando o bico alaranjado vibrante entre as bromélias.',
      favorite: false,
      photos: ['assets/tucano-toco.jpg'],
      createdAt: '2026-10-19T11:40:00Z'
    },
    {
      id: 'sight-beijaflor-07',
      name: 'Beija-flor-tesoura',
      scientificName: 'Eupetomena macroura',
      category: 'ave',
      context: 'casa',
      rarity: 'comum',
      conservation: 'LC',
      tripId: 'album-quintal-bairro',
      date: '2026-11-05',
      time: '09:15',
      location: 'Jardim de casa',
      country: 'Brasil',
      lat: -23.5505,
      lng: -46.6333,
      count: 1,
      habitat: 'Área urbana / Parque',
      behavior: 'Visitando flores de hibisco pela manhã',
      notes: 'Aparece quase toda manhã nas flores perto da varanda, com a cauda longa azulada bem visível contra o sol.',
      favorite: false,
      photos: [],
      createdAt: '2026-11-05T12:15:00Z'
    },
    {
      id: 'sight-jacare-05',
      name: 'Jacaré-do-pantanal',
      scientificName: 'Caiman yacare',
      category: 'reptil',
      context: 'viagem',
      rarity: 'comum',
      conservation: 'LC',
      tripId: 'trip-pantanal-2026',
      date: '2026-08-11',
      time: '15:10',
      location: 'Corixo da Ponte de Madeira — Transpantaneira',
      country: 'Brasil',
      lat: -16.7204,
      lng: -56.6821,
      count: 14,
      habitat: 'Rio / Lagoa',
      behavior: 'Termorregulação ao sol na margem',
      notes: 'Mais de uma dezena de indivíduos reunidos em uma lagoa rasa que secava rapidamente, ao lado de tuiuiús e garças-brancas.',
      favorite: false,
      photos: [],
      createdAt: '2026-08-11T19:05:00Z'
    },
    {
      id: 'sight-tartaruga-06',
      name: 'Tartaruga-verde',
      scientificName: 'Chelonia mydas',
      category: 'marinho',
      context: 'viagem',
      rarity: 'incomum',
      conservation: 'EN',
      tripId: 'trip-bahia-2026',
      date: '2026-09-10',
      time: '09:30',
      location: 'Piscinas Naturais de Praia do Forte',
      country: 'Brasil',
      lat: -12.5782,
      lng: -38.0014,
      count: 1,
      habitat: 'Oceano / Costa marinha',
      behavior: 'Forrageando algas nos recifes',
      notes: 'Indivíduo juvenil nadando calmamente em água cristalina durante a maré baixa.',
      favorite: false,
      photos: [],
      createdAt: '2026-09-10T13:20:00Z'
    }
  ]
};
