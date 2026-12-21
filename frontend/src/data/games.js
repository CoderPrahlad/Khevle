// Local artwork keyed by the codes in the club catalogue.
// Art = emoji + gradient (our own, no third-party assets).
const g = (id, title, provider, icon, from, to) => ({ id, title, provider, icon, from, to });

export const categories = [
  { id: 'popular', label: 'Popular', icon: '🔥' },
  { id: 'original', label: 'Original', icon: '🎮' },
  { id: 'slots', label: 'Slots', icon: '🎰' },
  { id: 'lottery', label: 'Lottery', icon: '🎱' },
  { id: 'sports', label: 'Sports', icon: '🏏' },
  { id: 'mini', label: 'Mini', icon: '🚀' },
];

export const sections = [
  {
    id: 'popular', title: 'Popular', rows: 2,
    games: [
      g('aviator', 'Aviator', 'Spribe', '✈️', '#8a1c2b', '#c0394a'),
      g('fortune', 'Fortune Gems', 'JILI', '💎', '#6b2fa3', '#b05be0'),
      g('mines', 'Mines', 'JILI', '💣', '#1f3fae', '#3b7be8'),
      g('boom', 'Boom', 'Original', '💥', '#1a5fb4', '#3aa0e8'),
      g('superace', 'Super Ace', 'JILI', '🃏', '#1f8a3b', '#7fd13b'),
      g('crash', 'Crash', 'Original', '📈', '#a3322f', '#e8703a'),
    ],
  },
  {
    id: 'original', title: 'Original', rows: 1,
    games: [
      g('dice', 'Dice', 'Original', '🎲', '#7a2230', '#d9363e'),
      g('plinko', 'Plinko', 'Original', '🔴', '#2b3f9e', '#3b5bdb'),
      g('limbo', 'Limbo', 'Original', '🎯', '#5b2b9e', '#a05be0'),
    ],
  },
  {
    id: 'slots', title: 'Slots', rows: 2,
    games: [
      g('s1', 'Pirate Gold', 'JILI', '🏴‍☠️', '#d9363e', '#4a6fe0'),
      g('s2', 'Mystic Wild', 'PG', '🧙', '#d9363e', '#4a6fe0'),
      g('s3', 'Thunder God', 'JDB', '⚡', '#d9363e', '#4a6fe0'),
      g('s4', 'Fortune Cat', 'CG', '🐱', '#d9363e', '#4a6fe0'),
      g('s5', 'Lucky Hen', 'Original', '🐔', '#d9363e', '#4a6fe0'),
      g('s6', 'Street King', 'BG', '👑', '#d9363e', '#4a6fe0'),
    ],
  },
  {
    id: 'lottery', title: 'Lottery', rows: 2,
    games: [
      g('wingo', 'WINGO', 'Lottery', '🎱', '#d9363e', '#4a6fe0'),
      g('k3', 'K3', 'Lottery', '🎲', '#d9363e', '#4a6fe0'),
      g('5d', '5D', 'Lottery', '🔮', '#d9363e', '#4a6fe0'),
      g('trx', 'TRX Wingo', 'Lottery', '🪙', '#d9363e', '#4a6fe0'),
      g('moto', 'Moto Racing', 'Lottery', '🏍️', '#d9363e', '#4a6fe0'),
    ],
  },
  {
    id: 'sports', title: 'Sports', rows: 1,
    games: [
      g('cricket', 'Cricket', 'Sports', '🏏', '#1f8a3b', '#2b3f9e'),
      g('football', 'Football', 'Sports', '⚽', '#1a5fb4', '#1f8a3b'),
      g('tennis', 'Tennis', 'Sports', '🎾', '#7a8a1c', '#1f8a3b'),
    ],
  },
  {
    id: 'mini', title: 'Mini Games', rows: 1,
    games: [
      g('chicken', 'Chicken Road', 'Mini', '🐔', '#a3322f', '#e8a03a'),
      g('rocket', 'Rocket', 'Mini', '🚀', '#1f3fae', '#8a3be8'),
      g('cricketx', 'Cricket X', 'Mini', '🏏', '#1f8a3b', '#7fd13b'),
    ],
  },
];
