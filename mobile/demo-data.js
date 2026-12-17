export const DEMO_STORES = [
  {
    id: "demo-food", name: "مطعم البيت", category: "مطاعم",
    description: "وجبات شرقي وغربي", rating: "4.8", eta: "25-35 دقيقة", delivery_fee: 20,
    products: [
      { id: "df-1", name: "برجر لحم", description: "برجر طازج", price: 125 },
      { id: "df-2", name: "وجبة فراخ", description: "فراخ مع أرز", price: 145 },
      { id: "df-3", name: "بطاطس", description: "بطاطس مقرمشة", price: 40 }
    ]
  },
  {
    id: "demo-market", name: "ماركت المدينة", category: "سوبر ماركت",
    description: "احتياجات البيت اليومية", rating: "4.6", eta: "30-40 دقيقة", delivery_fee: 25,
    products: [
      { id: "dm-1", name: "مياه معدنية", description: "زجاجة مياه", price: 10 },
      { id: "dm-2", name: "لبن", description: "عبوة لبن", price: 35 },
      { id: "dm-3", name: "فاكهة مشكلة", description: "تشكيلة فاكهة", price: 65 }
    ]
  },
  {
    id: "demo-pharmacy", name: "صيدلية الشفاء", category: "صيدليات",
    description: "عناية شخصية ومستلزمات", rating: "4.7", eta: "20-30 دقيقة", delivery_fee: 18,
    products: [
      { id: "dp-1", name: "كمامات", description: "عبوة كمامات", price: 30 },
      { id: "dp-2", name: "مطهر يدين", description: "عبوة مطهر", price: 45 }
    ]
  }
];
