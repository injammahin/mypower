import { seedProducts } from "@/data/catalogue";
import { withDemo } from "./demoData";

/**
 * Brings data saved by an older version of the demo up to date. Whatever the visitor changed stays as it was.
 * Version 2 gave the sample products real photos. Version 3 added branch stock, managed categories, roles and content.
 * Version 4 added demo requests, reviews, stock changes and log entries next to the demo orders.
 */
export function migrate(old, version, seed) {
  if (!old?.products) return old;
  if (version >= 4) return old;
  const state = version >= 3 ? old : toVersion3(old, seed);
  return { ...state, ...withDemo(state, seedProducts) };
}

function toVersion3(old, seed) {
  const fresh = seed();
  const main = old.branches?.[0]?.id ?? "hq";
  const products = old.products.map((p) => {
    const s = seedProducts.find((x) => x.id === p.id);
    const sameArt = s && !p.art.photo && s.art.type === p.art.type;
    // The cable has a new photo of a different cable, so its text follows, unless someone already renamed it.
    const cable = s?.id === "p15" && p.name.en === "Braided USB-C cable";
    return {
      ...p,
      ...(sameArt ? { art: s.art } : {}),
      ...(cable ? { name: s.name, short: s.short, description: s.description, specs: s.specs } : {}),
      extra: p.extra ?? s?.extra ?? [],
      ship: p.ship ?? s?.ship,
      variants: p.variants.map((v) => ({ ...v, at: v.at ?? { [main]: v.stock } })),
    };
  });
  return {
    ...fresh,
    ...old,
    products,
    settings: { ...fresh.settings, ...old.settings },
    branches: old.branches.map((b) => ({ hours: { en: "", bn: "" }, services: { en: "", bn: "" }, email: "", lat: "", lng: "", manager: "", ...b })),
    coupons: old.coupons.map((c) => ({ start: "", end: "", limit: null, categories: [], ...c })),
    // Reviews used to go live at once, so the old ones stay visible.
    reviews: old.reviews.map((r) => ({ status: "approved", ...r })),
    orders: old.orders.map((o) => ({
      ...o,
      items: o.items.map((i) => ({ ...i, brand: i.brand ?? products.find((p) => p.id === i.pid)?.brand, from: i.from ?? { [o.branch ?? main]: i.qty } })),
    })),
    admin: old.admin ? "u1" : null,
  };
}
