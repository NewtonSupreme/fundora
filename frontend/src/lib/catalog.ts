import { parseUnits } from "fundora-off-chain";

// The demo storefront. Merchants are the ones `just deploy` registers on
// chain (their terms are read from the chain); products are a static
// catalogue. Product art is Microsoft's Fluent Emoji 3D set (MIT licence, see
// public/img/3d/LICENSE-fluentui-emoji.txt).

export type Category = "tech" | "home" | "fashion" | "health" | "education" | "sports" | "daily";

/** Tints for product tiles, one per category. */
export type Tint = "sky" | "amber" | "rose" | "violet" | "lime" | "emerald" | "orange" | "slate";

/** A file from public/, under the app's base path (it may be served from a sub-folder). */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;

export const art3d = (name: string) => asset(`img/3d/${name}.webp`);

export const CATEGORIES: { id: Category; label: string; icon: string; tint: Tint }[] = [
  { id: "tech", label: "Tecnología", icon: "laptop", tint: "sky" },
  { id: "home", label: "Hogar", icon: "couch_and_lamp", tint: "amber" },
  { id: "fashion", label: "Moda", icon: "t_shirt", tint: "rose" },
  { id: "health", label: "Salud", icon: "pill", tint: "emerald" },
  { id: "education", label: "Educación", icon: "graduation_cap", tint: "violet" },
  { id: "sports", label: "Deportes", icon: "soccer_ball", tint: "lime" },
  { id: "daily", label: "Cotidiano", icon: "shopping_cart", tint: "orange" },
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

/** A small brand for each demo merchant: its colours and its emblem. */
export const MERCHANT_BRAND: Record<string, { bg: string; fg: string; icon: string; tagline: string }> = {
  techstore: { bg: "#0b1e3f", fg: "#7cc4ff", icon: "desktop_computer", tagline: "Tecnología y gaming" },
  casahogar: { bg: "#fff4e0", fg: "#a55a12", icon: "couch_and_lamp", tagline: "Muebles y hogar" },
  modaurbana: { bg: "#1b1b1f", fg: "#ff9ec4", icon: "handbag", tagline: "Ropa y accesorios" },
  academiaplus: { bg: "#efe9ff", fg: "#5b3bd6", icon: "books", tagline: "Cursos y formación" },
  deportesya: { bg: "#0f3d1f", fg: "#b6f36b", icon: "sports_medal", tagline: "Deporte y aire libre" },
  farmaciasalud: { bg: "#e7fbf2", fg: "#0e7c4a", icon: "stethoscope", tagline: "Farmacia y bienestar" },
  mercadocentral: { bg: "#fff1e6", fg: "#c2410c", icon: "basket", tagline: "Mercado y víveres" },
  saborcriollo: { bg: "#3a1407", fg: "#ffb26b", icon: "pot_of_food", tagline: "Comida criolla" },
};

export type Product = {
  id: string;
  name: string;
  merchantId: string;
  price: bigint;
  /** List price before the merchant's discount, if any. */
  was?: bigint;
  /** Fluent 3D art name under /img/3d. */
  icon: string;
  tint: Tint;
  blurb: string;
  featured?: boolean;
};

const TINT_OF: Record<string, Tint> = {
  techstore: "sky",
  casahogar: "amber",
  modaurbana: "rose",
  academiaplus: "violet",
  deportesya: "lime",
  farmaciasalud: "emerald",
  mercadocentral: "orange",
  saborcriollo: "orange",
};

const p = (
  id: string,
  name: string,
  merchantId: string,
  price: string,
  icon: string,
  blurb: string,
  extra: { was?: string; featured?: boolean } = {},
): Product => ({
  id,
  name,
  merchantId,
  price: parseUnits(price),
  ...(extra.was ? { was: parseUnits(extra.was) } : {}),
  icon,
  tint: TINT_OF[merchantId] ?? "slate",
  blurb,
  featured: extra.featured,
});

export const PRODUCTS: Product[] = [
  p("laptop", "Laptop Pro 14\"", "techstore", "700", "laptop", "16 GB RAM, 512 GB SSD, pantalla Retina.", { featured: true }),
  p("headphones", "Audífonos Premium", "techstore", "200", "headphone", "Cancelación de ruido, 40 h de batería.", { was: "249" }),
  p("phone", "Smartphone X12 256 GB", "techstore", "480", "mobile_phone", "Triple cámara de 50 MP y carga rápida.", { was: "560", featured: true }),
  p("tv", "Smart TV 50\" 4K", "techstore", "520", "television", "HDR, apps incluidas y control por voz."),
  p("console", "Consola de videojuegos", "techstore", "450", "video_game", "Edición digital con dos controles.", { featured: true }),
  p("watch", "Reloj inteligente", "techstore", "160", "watch", "Salud, GPS y 7 días de batería.", { was: "199" }),
  p("camera", "Cámara mirrorless", "techstore", "620", "camera", "Sensor APS-C y video 4K."),
  p("sofa", "Sofá Nórdico 3 puestos", "casahogar", "600", "couch_and_lamp", "Tela antimanchas, entrega incluida.", { featured: true }),
  p("bed", "Cama Queen + colchón", "casahogar", "540", "bed", "Colchón ortopédico de resortes."),
  p("lamp", "Kit de iluminación LED", "casahogar", "120", "light_bulb", "Ahorra energía en todo tu hogar.", { was: "150" }),
  p("jacket", "Chaqueta de invierno", "modaurbana", "180", "coat", "Edición limitada de temporada."),
  p("sneakers", "Zapatos urbanos", "modaurbana", "95", "running_shoe", "Comodidad para todo el día.", { was: "120" }),
  p("dress", "Vestido de fiesta", "modaurbana", "130", "dress", "Diseño local, tallas XS a XL."),
  p("bag", "Bolso de cuero", "modaurbana", "150", "handbag", "Cuero genuino hecho a mano."),
  p("sunglasses", "Lentes de sol polarizados", "modaurbana", "70", "sunglasses", "Protección UV400."),
  p("course", "Bootcamp de programación", "academiaplus", "450", "graduation_cap", "12 semanas, certificado incluido.", { featured: true }),
  p("english", "Curso de inglés online", "academiaplus", "150", "books", "6 meses con tutor personal."),
  p("guitar", "Guitarra + 10 clases", "academiaplus", "260", "guitar", "Eléctrica con amplificador."),
  p("bike", "Bicicleta de montaña", "deportesya", "380", "bicycle", "Cuadro de aluminio, 21 velocidades.", { was: "430" }),
  p("ball", "Kit de fútbol", "deportesya", "60", "soccer_ball", "Balón profesional y accesorios."),
  p("backpack", "Morral deportivo", "deportesya", "55", "backpack", "Impermeable, 30 litros."),
  p("pharmacy", "Tratamiento mensual", "farmaciasalud", "45", "pill", "Línea cotidiana, sin intereses."),
  p("checkup", "Chequeo médico completo", "farmaciasalud", "60", "stethoscope", "Consulta y exámenes de laboratorio."),
  p("groceries", "Mercado del mes", "mercadocentral", "75", "shopping_cart", "Compra cotidiana en cuotas.", { featured: true }),
  p("bakery", "Panadería semanal", "mercadocentral", "24", "bread", "Pan fresco todos los días."),
  p("dinner", "Cena para dos", "saborcriollo", "40", "pot_of_food", "Comida criolla, paga después."),
  p("burger", "Combo familiar", "saborcriollo", "30", "hamburger", "4 hamburguesas, papas y bebidas.", { was: "36" }),
];

/** The picture for a merchant: its brand emblem. */
export const productImageFor = (merchantId: string): { icon: string; tint: Tint } => ({
  icon: MERCHANT_BRAND[merchantId]?.icon ?? "shopping_bags",
  tint: TINT_OF[merchantId] ?? "slate",
});

/** A one-off product for an in-store payment (QR or payment link). */
export function customProduct(merchantId: string, price: bigint, description?: string): Product {
  const name = MERCHANT_NAMES[merchantId] ?? merchantId;
  return {
    id: `custom-${merchantId}-${price}`,
    name: description?.trim() || `Compra en ${name}`,
    merchantId,
    price,
    icon: MERCHANT_BRAND[merchantId]?.icon ?? "shopping_bags",
    tint: TINT_OF[merchantId] ?? "slate",
    blurb: `Pago en tienda en ${name}.`,
  };
}
