import { parseUnits } from "fundora-off-chain";

// The demo storefront. Merchants are the ones `just deploy` registers on
// chain (their terms are read from the chain); products are a static
// catalogue. Product photos are CC0 stock photography from StockSnap.io (see
// public/img/products/CREDITS.txt).

export type Category = "tech" | "home" | "fashion" | "health" | "education" | "sports" | "daily";

/** A file from public/, under the app's base path (it may be served from a sub-folder). */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;

export const photo = (name: string) => asset(`img/products/${name}.webp`);

export const CATEGORIES: { id: Category; label: string; photo: string }[] = [
  { id: "tech", label: "Tecnología", photo: "laptop" },
  { id: "home", label: "Hogar", photo: "sofa" },
  { id: "fashion", label: "Moda", photo: "dress" },
  { id: "health", label: "Salud", photo: "checkup" },
  { id: "education", label: "Educación", photo: "english" },
  { id: "sports", label: "Deportes", photo: "ball" },
  { id: "daily", label: "Cotidiano", photo: "groceries" },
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

/**
 * A small brand for each demo merchant: a typographic logo (its colours and
 * lettering) and a one-line tagline. `photo` is its storefront picture.
 */
export const MERCHANT_BRAND: Record<string, { bg: string; fg: string; logo: string; style: string; tagline: string; photo: string }> = {
  techstore: { bg: "#0b1e3f", fg: "#7cc4ff", logo: "TECH\nSTORE", style: "font-display font-extrabold tracking-[0.14em]", tagline: "Tecnología y gaming", photo: "laptop" },
  casahogar: { bg: "#f6ead7", fg: "#8a4a10", logo: "casa&\nhogar", style: "font-serif italic font-bold tracking-tight", tagline: "Muebles y hogar", photo: "sofa" },
  modaurbana: { bg: "#141414", fg: "#ff9ec4", logo: "MODA/\nURBANA", style: "font-display font-extrabold tracking-tight", tagline: "Ropa y accesorios", photo: "jacket" },
  academiaplus: { bg: "#ece6ff", fg: "#4f2fd0", logo: "academia+", style: "font-display font-bold tracking-tight", tagline: "Cursos y formación", photo: "course" },
  deportesya: { bg: "#0f3d1f", fg: "#b6f36b", logo: "DEPORTES YA!", style: "font-display font-extrabold italic tracking-tight", tagline: "Deporte y aire libre", photo: "bike" },
  farmaciasalud: { bg: "#e4f8ee", fg: "#0b6b3f", logo: "+farmacia salud", style: "font-display font-bold tracking-tight", tagline: "Farmacia y bienestar", photo: "pharmacy" },
  mercadocentral: { bg: "#fff0e2", fg: "#b8400b", logo: "mercado central", style: "font-serif font-bold tracking-tight", tagline: "Mercado y víveres", photo: "groceries" },
  saborcriollo: { bg: "#3a1407", fg: "#ffb26b", logo: "Sabor Criollo", style: "font-serif italic font-bold", tagline: "Comida criolla", photo: "dinner" },
};

export type Product = {
  id: string;
  name: string;
  merchantId: string;
  price: bigint;
  /** List price before the merchant's discount, if any. */
  was?: bigint;
  /** Photo name under public/img/products. */
  image: string;
  blurb: string;
  featured?: boolean;
};

const p = (
  id: string,
  name: string,
  merchantId: string,
  price: string,
  image: string,
  blurb: string,
  extra: { was?: string; featured?: boolean } = {},
): Product => ({
  id,
  name,
  merchantId,
  price: parseUnits(price),
  ...(extra.was ? { was: parseUnits(extra.was) } : {}),
  image,
  blurb,
  featured: extra.featured,
});

export const PRODUCTS: Product[] = [
  p("laptop", "Laptop Pro 14\"", "techstore", "700", "laptop", "16 GB RAM, 512 GB SSD, pantalla Retina.", { featured: true }),
  p("headphones", "Audífonos Premium", "techstore", "200", "headphones", "Cancelación de ruido, 40 h de batería.", { was: "249" }),
  p("phone", "Smartphone X12 256 GB", "techstore", "480", "phone", "Triple cámara de 50 MP y carga rápida.", { was: "560", featured: true }),
  p("tv", "Smart TV 50\" 4K", "techstore", "520", "tv", "HDR, apps incluidas y control por voz."),
  p("console", "Consola de videojuegos", "techstore", "450", "console", "Edición digital con dos controles.", { featured: true }),
  p("watch", "Reloj inteligente", "techstore", "160", "watch", "Salud, GPS y 7 días de batería.", { was: "199" }),
  p("camera", "Cámara mirrorless", "techstore", "620", "camera", "Sensor APS-C y video 4K."),
  p("sofa", "Sofá Nórdico 3 puestos", "casahogar", "600", "sofa", "Tela antimanchas, entrega incluida.", { featured: true }),
  p("bed", "Cama Queen + colchón", "casahogar", "540", "bed", "Colchón ortopédico de resortes."),
  p("lamp", "Lámpara de escritorio LED", "casahogar", "120", "lamp", "Luz cálida regulable, bajo consumo.", { was: "150" }),
  p("jacket", "Chaqueta de invierno", "modaurbana", "180", "jacket", "Edición limitada de temporada."),
  p("sneakers", "Zapatos urbanos", "modaurbana", "95", "sneakers", "Comodidad para todo el día.", { was: "120" }),
  p("dress", "Vestido de fiesta", "modaurbana", "130", "dress", "Diseño local, tallas XS a XL."),
  p("bag", "Bolso de cuero", "modaurbana", "150", "bag", "Cuero genuino hecho a mano."),
  p("sunglasses", "Lentes de sol polarizados", "modaurbana", "70", "sunglasses", "Protección UV400."),
  p("course", "Bootcamp de programación", "academiaplus", "450", "course", "12 semanas, certificado incluido.", { featured: true }),
  p("english", "Curso de inglés online", "academiaplus", "150", "english", "6 meses con tutor personal."),
  p("guitar", "Guitarra eléctrica + 10 clases", "academiaplus", "260", "guitar", "Con amplificador y clases online."),
  p("bike", "Bicicleta urbana", "deportesya", "380", "bike", "Cuadro de aluminio, 21 velocidades.", { was: "430" }),
  p("ball", "Kit de fútbol", "deportesya", "60", "ball", "Balón profesional y accesorios."),
  p("backpack", "Morral deportivo", "deportesya", "55", "backpack", "Impermeable, 30 litros."),
  p("pharmacy", "Vitaminas del mes", "farmaciasalud", "45", "pharmacy", "Línea cotidiana, sin intereses."),
  p("checkup", "Chequeo médico completo", "farmaciasalud", "60", "checkup", "Consulta y exámenes de laboratorio."),
  p("groceries", "Mercado del mes", "mercadocentral", "75", "groceries", "Compra cotidiana en cuotas.", { featured: true }),
  p("bakery", "Panadería semanal", "mercadocentral", "24", "bakery", "Pan fresco todos los días."),
  p("dinner", "Cena para dos", "saborcriollo", "40", "dinner", "Comida criolla, paga después."),
  p("burger", "Combo familiar", "saborcriollo", "30", "burger", "4 hamburguesas, papas y bebidas.", { was: "36" }),
];

/** The picture for a merchant: its storefront photo. */
export const productImageFor = (merchantId: string): string => MERCHANT_BRAND[merchantId]?.photo ?? "groceries";

/** A one-off product for an in-store payment (QR or payment link). */
export function customProduct(merchantId: string, price: bigint, description?: string): Product {
  const name = MERCHANT_NAMES[merchantId] ?? merchantId;
  return {
    id: `custom-${merchantId}-${price}`,
    name: description?.trim() || `Compra en ${name}`,
    merchantId,
    price,
    image: productImageFor(merchantId),
    blurb: `Pago en tienda en ${name}.`,
  };
}
