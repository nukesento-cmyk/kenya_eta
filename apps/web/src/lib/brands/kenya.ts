// src/lib/brands/kenya.ts

export const kenya = {
  slug: "kenya",
  name: "Your Brand Kenya",
  locale: "en-KE",
  currency: "KES",
  country: "KE",
  phone: "+254708919211",

  socials: {
    instagram: "https://www.instagram.com/your-handle",
    linkedin: "https://www.linkedin.com/company/your-page",
    whatsapp: "https://wa.me/254708919211",
  },

  contact: {
    email: "hello@yourbrand.co.ke",
    phone: "+254708919211",
    address: {
      street: "Your Street",
      city: "Nairobi",
      county: "Nairobi County",
      postalCode: "00100",
      country: "Kenya",
    },
  },

  hours: {
    timezone: "Africa/Nairobi",
    weekdays: "08:00–18:00",
    saturday: "09:00–14:00",
    sunday: "Closed",
  },

  payment: {
    methods: ["mpesa", "card", "bank-transfer"],
    mpesaPaybill: "000000",
    mpesaAccount: "YOURBRAND",
  },

  shipping: {
    local: { label: "Nairobi same-day", fee: 300, currency: "KES" },
    national: { label: "Countrywide", fee: 500, currency: "KES" },
    freeThreshold: 5000,
  },

  seo: {
    title: "Your Brand Kenya",
    description: "Your brand's description for Kenya.",
    url: "https://yourbrand.co.ke",
    ogImage: "/og/kenya.png",
  },

  links: {
    privacy: "/ke/privacy",
    terms: "/ke/terms",
    returns: "/ke/returns",
  },
} as const;

export type KenyaBrand = typeof kenya;
export default kenya;