import { parseUnits } from "fundora-off-chain";

// The demo storefront. Merchants are the ones `just deploy` registers on
// chain (their terms are read from the chain); products are a static catalogue.

export type Category = "tech" | "home" | "fashion" | "health" | "education" | "sports" | "daily";

export const CATEGORIES: { id: Category; label: string; image: string }[] = [
  { id: "tech", label: "Tecnología", image: "/img/cat-tech.jpg" },
  { id: "home", label: "Hogar", image: "/img/cat-home.jpg" },
  { id: "fashion", label: "Moda", image: "/img/cat-fashion.jpg" },
  { id: "health", label: "Salud", image: "/img/cat-health.jpg" },
  { id: "education", label: "Educación", image: "/img/cat-education.jpg" },
  { id: "sports", label: "Deportes", image: "/img/cat-sports.jpg" },
];

export const MERCHANT_CATEGORY: Record<string, Category> = {
  techstore: "tech",
  casahogar: "home",
  modaurbana: "fashion",
  academiaplus: "education",
  deportesya: "sports",
  farmaciasalud: "health",
  mercadocentral: "daily",
  saborcriollo: "daily",
};

/** Display names, matching the demo merchants `just deploy` registers. */
export const MERCHANT_NAMES: Record<string, string> = {
  techstore: "TechStore",
  casahogar: "Casa & Hogar",
  modaurbana: "Moda Urbana",
  academiaplus: "Academia+",
  deportesya: "Deportes Ya",
  farmaciasalud: "Farmacia Salud",
  mercadocentral: "Mercado Central",
  saborcriollo: "Sabor Criollo",
};

export type Product = {
  id: string;
  name: string;
  merchantId: string;
  price: bigint;
  image: string;
  blurb: string;
};

const p = (id: string, name: string, merchantId: string, price: string, image: string, blurb: string): Product => ({
  id,
  name,
  merchantId,
  price: parseUnits(price),
  image,
  blurb,
});

export const PRODUCTS: Product[] = [
  p("headphones", "Audífonos Premium", "techstore", "200", "/img/headphones.jpg", "Cancelación de ruido, 40 h de batería."),
  p("laptop", "Laptop Pro 14\"", "techstore", "700", "/img/laptop.jpg", "16 GB RAM, 512 GB SSD, pantalla Retina."),
  p("tablet", "Tablet Air 11\"", "techstore", "240", "/img/cat-tech.jpg", "Ideal para estudiar y crear."),
  p("sofa", "Sofá Nórdico 3 puestos", "casahogar", "600", "/img/cat-home.jpg", "Tela antimanchas, entrega incluida."),
  p("lamp", "Kit de iluminación LED", "casahogar", "120", "/img/cat-home.jpg", "Ahorra energía en todo tu hogar."),
  p("jacket", "Chaqueta de cuero", "modaurbana", "180", "/img/cat-fashion.jpg", "Edición limitada de temporada."),
  p("sneakers", "Zapatos urbanos", "modaurbana", "95", "/img/cat-fashion.jpg", "Comodidad para todo el día."),
  p("course", "Bootcamp de programación", "academiaplus", "450", "/img/cat-education.jpg", "12 semanas, certificado incluido."),
  p("english", "Curso de inglés online", "academiaplus", "150", "/img/cat-education.jpg", "6 meses con tutor personal."),
  p("bike", "Bicicleta de montaña", "deportesya", "380", "/img/cat-sports.jpg", "Cuadro de aluminio, 21 velocidades."),
  p("ball", "Kit de fútbol", "deportesya", "60", "/img/cat-sports.jpg", "Balón profesional y accesorios."),
  p("pharmacy", "Tratamiento mensual", "farmaciasalud", "45", "/img/cat-health.jpg", "Línea cotidiana, sin intereses."),
  p("groceries", "Mercado del mes", "mercadocentral", "75", "/img/cat-home.jpg", "Compra cotidiana en cuotas."),
  p("dinner", "Cena para dos", "saborcriollo", "40", "/img/cat-health.jpg", "Comida criolla, paga después."),
];

export const productImageFor = (merchantId: string) =>
  PRODUCTS.find((x) => x.merchantId === merchantId)?.image ?? "/img/cat-tech.jpg";
