// Sample catalogue used only for filming the reel (served in place of the real API)
const P = '/products/';
const day = (n) => new Date(Date.UTC(2026, 11, n)).toISOString();
const vs = (colors, qty = 8) => colors.map(c => ({ color: c, size: '', quantity: qty }));

const products = [
  {
    _id: 'p1', id: 1, name: 'Croc-Embossed 2-Piece Bag Set', category: 'Handbags',
    price: 45000, discountPercentage: 20, createdAt: day(10),
    description: 'Structured top-handle bag with a matching chain purse. Croc-embossed finish, gold-tone hardware.',
    images: [P + 'bag-1.jpg', P + 'bag-2.jpg', P + 'shoe-1.jpg', P + 'shoe-2.jpg'],
    colors: [
      { name: 'Grey', hex: '#6B6B6B' }, { name: 'Royal Blue', hex: '#1F4FBF' },
      { name: 'Cognac', hex: '#A8693B' }, { name: 'Red', hex: '#B3242B' },
    ],
    sizes: [],
    variantStock: vs(['Grey', 'Royal Blue', 'Cognac', 'Red']),
    wholesalePrice: 32000, wholesaleMinQty: 6,
  },
  {
    _id: 'p2', id: 2, name: 'Tan Structured Tote Set', category: 'Handbags',
    price: 38000, discountPercentage: 10, createdAt: day(11),
    images: [P + '1773448055079-288987457.jpeg'],
    colors: [{ name: 'Tan', hex: '#B07A4F' }], sizes: [], stockQuantity: 12,
  },
  {
    _id: 'p3', id: 3, name: 'Travel Backpack with USB Port', category: 'Backpacks',
    price: 29500, discountPercentage: 0, createdAt: day(12),
    images: [P + '1773448070957-863054595.jpeg'],
    colors: [{ name: 'Grey', hex: '#5E6166' }], sizes: [], stockQuantity: 20,
  },
  {
    _id: 'p4', id: 4, name: 'Red Croc Handbag Duo', category: 'Handbags',
    price: 42000, discountPercentage: 15, createdAt: day(9),
    images: [P + '1773448040907-230927505.jpeg'],
    colors: [{ name: 'Red', hex: '#B3242B' }], sizes: [], stockQuantity: 9,
  },
  {
    _id: 'p5', id: 5, name: 'Royal Blue Croc Set', category: 'Handbags',
    price: 42000, discountPercentage: 0, createdAt: day(8),
    images: [P + '1773448113817-598026639.jpeg'],
    colors: [{ name: 'Royal Blue', hex: '#1F4FBF' }], sizes: [], stockQuantity: 7,
  },
  {
    _id: 'p6', id: 6, name: 'Cognac Croc Top-Handle', category: 'Handbags',
    price: 40000, discountPercentage: 0, createdAt: day(7),
    images: [P + 'shoe-1.jpg'],
    colors: [{ name: 'Cognac', hex: '#A8693B' }], sizes: [], stockQuantity: 6,
  },
];

const categories = [
  { name: 'Handbags', image: P + 'bag-2.jpg', productCount: 5 },
  { name: 'Backpacks', image: P + '1773448070957-863054595.jpeg', productCount: 1 },
  { name: 'Purses', image: P + 'shoe-2.jpg', productCount: 4 },
];

const fs = require('fs');
const PUB = require('path').join(__dirname, '../../client/public');
async function mockApi(context) {
  await context.route(/\/products\/[^/]+\.(jpe?g|png)$/, (route) => {
    const p = new URL(route.request().url()).pathname;
    route.fulfill({ status: 200, contentType: 'image/jpeg', body: fs.readFileSync(PUB + p) });
  });
  await context.route(/\/api\//, (route) => {
    const url = new URL(route.request().url());
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    const p = url.pathname;
    if (p === '/api/products') return json(products);
    if (p === '/api/products/top-sellers') return json([products[3], products[0], products[2], products[4]]);
    if (p === '/api/categories') return json(categories);
    if (p === '/api/banners') return json([]);
    if (p.startsWith('/api/wishlist')) return json([]);
    return json({});
  });
}

module.exports = { mockApi, products };
