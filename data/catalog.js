/* ===== الكتالوج الابتدائي: تصنيفات، مقاسات، ألوان، منتجات ===== */
window.CATEGORIES = [
  { id: "shirts", name: "قمصان", nameEn: "Shirts" },
  { id: "tops", name: "تيشيرتات وبولو", nameEn: "Tops" },
  { id: "trousers", name: "بناطيل", nameEn: "Trousers" },
];
window.SIZES = [
  { id: "s", name: "S" }, { id: "m", name: "M" }, { id: "l", name: "L" },
  { id: "xl", name: "XL" }, { id: "xxl", name: "XXL" },
];
window.COLORS = [
  { id: "black", name: "أسود", hex: "#141414" },
  { id: "navy", name: "كحلي", hex: "#1e2a44" },
  { id: "white", name: "أبيض", hex: "#f5f2ec" },
  { id: "beige", name: "بيج", hex: "#cbb794" },
  { id: "camel", name: "كاميل", hex: "#b1855a" },
  { id: "brown", name: "بني", hex: "#5c3a24" },
  { id: "olive", name: "زيتي", hex: "#5a5f3a" },
  { id: "grey", name: "رمادي", hex: "#8b8b8b" },
];
window.PRODUCTS = [
  { id: "3", cat: "shirts", name: "قميص أوكسفورد أبيض", price: 850, image: "img/shirt-white.jpg",
    desc: "قميص أوكسفورد قطن أبيض بقصة عادية، أساسي في كل دولاب.",
    details: "قطن 100% · قصة عادية · ياقة كلاسيكية · غسيل في الماكينة",
    sizes: ["s", "m", "l", "xl", "xxl"], colors: ["white"], featured: true },
  { id: "4", cat: "tops", name: "تيشيرت قطن أسود", price: 550, image: "img/tee-black.jpg",
    desc: "تيشيرت قطن ثقيل أسود بقصة مريحة، يستحمل الغسيل المتكرر.",
    details: "قطن 100% · 240 جرام · رقبة دائرية · قصة مريحة",
    sizes: ["s", "m", "l", "xl", "xxl"], colors: ["black", "white"], featured: true },
  { id: "5", cat: "tops", name: "بولو زيتي محبوك", price: 750, image: "img/polo-olive.jpg",
    desc: "بولو محبوك بلون زيتي هادي، خامة مريحة للاستخدام اليومي.",
    details: "قطن محبوك · ياقة مضلعة · أزرار صدف",
    sizes: ["s", "m", "l", "xl"], colors: ["olive", "navy"] },
  { id: "6", cat: "trousers", name: "بنطلون شينو بيج", price: 1150, image: "img/chinos-beige.jpg",
    desc: "بنطلون شينو بيج بقصة مستقيمة، خفيف ومريح للنهار.",
    details: "قطن 98% وإيلاستين 2% · قصة مستقيمة · أربع جيوب",
    sizes: ["s", "m", "l", "xl", "xxl"], colors: ["beige", "black", "navy"] },
];
