const Product = require('./Product');

const products = [
  {
    _id: 'stadium-01', name: 'Stadium 01', category: 'Retro', color: 'Krémová / zelená',
    price: 2190, image: '/img/stadium.webp', sizes: [38, 39, 40, 41, 42, 43, 44, 45],
    description: 'Nízké tenisky inspirované starými sálovkami. Krémový svršek, zelené detaily a gumová podrážka, kterou snadno sladíš s džínami i volnými kalhotami.'
  },
  {
    _id: 'tempo-02', name: 'Tempo 02', category: 'Runner', color: 'Stříbrná / šedá',
    price: 2490, image: '/img/tempo.webp', sizes: [39, 40, 41, 42, 43, 44, 45, 46],
    description: 'Lehký model s prodyšnou síťovinou a stříbrnými panely. Měkčená mezipodešev se hodí na dny, kdy toho nachodíš víc.'
  },
  {
    _id: 'district-03', name: 'District 03', category: 'Lifestyle', color: 'Hnědá / karamelová',
    price: 2290, image: '/img/district.webp', sizes: [37, 38, 39, 40, 41, 42, 43, 44],
    description: 'Hnědý semiš v kombinaci s karamelovou podrážkou. Jednoduchá nízká silueta, polstrovaná pata a tkaničky v barvě svršku.'
  },
  {
    _id: 'court-04', name: 'Court 04', category: 'Lifestyle', color: 'Bílá / námořnická modrá',
    price: 1990, image: '/img/court.webp', sizes: [38, 39, 40, 41, 42, 43, 44, 45],
    description: 'Kotníkové plátěnky s námořnicky modrými detaily. Vyšší lem a plochá gumová podrážka odkazují na klasické basketbalové boty.'
  },
  {
    _id: 'ridge-05', name: 'Ridge 05', category: 'Runner', color: 'Černá / krémová',
    price: 2790, image: '/img/ridge.webp', sizes: [39, 40, 41, 42, 43, 44, 45, 46],
    description: 'Černé tenisky s výrazným vzorkem podrážky a kontrastní krémovou mezipodešví. Síťovaný svršek doplňují zesílené panely kolem špičky a paty.'
  }
];

module.exports = () => Product.bulkWrite(products.map(({ _id, ...product }) => ({
  updateOne: { filter: { _id }, update: { $setOnInsert: { ...product, orderCount: 0 } }, upsert: true }
})));