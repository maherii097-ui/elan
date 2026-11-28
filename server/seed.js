'use strict';
/* أول تشغيل: البيانات بتتبني من ملفات الموقع نفسها data/config.js + data/catalog.js.
   مفيش طلبات ولا عملاء ولا أسعار مخترعة. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function readSite() {
  const w = {};
  for (const f of ['config.js', 'catalog.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'data', f), 'utf8'), { window: w });
  }
  return w;
}

function buildSeed() {
  const w = readSite();
  const S = w.SITE || {};
  const sizes = (w.SIZES || []).map((s, i) => ({ id: s.id, name: s.name, active: true, sort: i + 1 }));
  const colors = (w.COLORS || []).map((c, i) => ({ id: c.id, name: c.name, hex: c.hex || '#999999', active: true, sort: i + 1 }));
  const products = (w.PRODUCTS || []).map((p, i) => {
    const variants = [];
    for (const s of p.sizes || []) for (const c of p.colors || []) variants.push({ size: s, color: c, stock: 6, sku: '' });
    return {
      id: String(p.id), cat: p.cat, name: p.name, desc: p.desc || '', details: p.details || '',
      price: p.price == null ? null : p.price, salePrice: p.salePrice == null ? null : p.salePrice,
      images: p.image ? [p.image] : [], sizes: p.sizes || [], colors: p.colors || [], variants,
      active: true, featured: !!p.featured, sort: i + 1,
    };
  });
  const doc = {
    version: 1,
    seq: {},
    users: [], customers: [], migrations: { menswear: new Date().toISOString() }, sessions: {}, notifications: [], activity: [], orders: [],
    settings: {
      name: S.name || 'إيلان', nameEn: S.nameEn || 'ELAN', phone: S.phone || '', whatsapp: S.whatsapp || '',
      email: S.email || '', address: S.address || '', city: S.city || '', hours: S.hours || '',
      facebook: S.facebook || '', instagram: S.instagram || '', tiktok: S.tiktok || '',
      currency: S.currency || 'ج.م', shippingFee: S.shippingFee == null ? 60 : S.shippingFee,
      freeShippingFrom: S.freeShippingFrom == null ? 2500 : S.freeShippingFrom,
      announcement: S.announcement || 'Free delivery across Egypt on orders over 2,500 EGP', lowStock: 3, acceptOrders: true,
    },
    content: {
      logo: '', heroImage: 'img/hero-clothing.jpg', heroKicker: 'Winter & Summer 2026',
      heroTitle: 'Dress with quiet confidence.', heroSub: 'Selected pieces for the man who reads the details.',
      collectionsTitle: 'Shop by collection', bestTitle: 'Best sellers',
      aboutTitle: 'About ELAN', aboutText: 'ELAN is men\'s clothing for winter and summer. Clean cuts, honest fabrics, and pieces made to be worn every day.',
      aboutImage: '', lookbookTitle: 'Lookbook', lookbookImage: '',
      promiseTitle: '14-day exchange', promiseText: 'If the size is not right, exchange it within 14 days of delivery.',
      footerNote: '', metaDescription: 'ELAN: men\'s winter and summer clothing. Shirts, tops and trousers in honest fabrics.',
    },
    categories: (w.CATEGORIES || []).map((c, i) => ({ id: c.id, name: c.name, nameEn: c.nameEn || '', image: '', active: true, sort: i + 1 })),
    sizes, colors, products,
    offers: [],
  };
  doc.seq = { products: 100, categories: 100, sizes: 100, colors: 100, orders: 1000, users: 0, customers: 0, notifications: 0, activity: 0, media: 0 };
  return doc;
}
module.exports = { buildSeed };
