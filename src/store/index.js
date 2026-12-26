import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { can, currentStaff, seedStaff } from "@/data/access";
import { seedBrands, seedCategories, seedProducts } from "@/data/catalogue";
import {
  defaultSettings,
  isOpen,
  nextStatuses,
  reasonNeeded,
  seedBanners,
  seedBranches,
  seedCoupons,
  seedFaqs,
  seedHome,
  seedPages,
} from "@/data/content";
import { attribution } from "@/lib/analytics";
import { taka, track, uid } from "@/lib/utils";
import { inside } from "./catalog";
import { makeDemo, withDemo, withoutDemo } from "./demoData";
import { migrate } from "./migrate";

/**
 * The whole demo "backend" lives here and is saved in the browser.
 * To connect the real API, replace the body of each action with a request to /api/v1.
 */

// Falls back to memory when the browser blocks localStorage (for example in a sandboxed preview).
const memory = {};
const safeStorage = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return memory[k] ?? null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      memory[k] = v;
      if (e?.name === "QuotaExceededError") window.dispatchEvent(new Event("mypower:storage-full"));
    }
  },
  removeItem: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      delete memory[k];
    }
  },
};

const now = () => new Date().toISOString();

export const seed = () => ({
  ...structuredClone({
    categories: seedCategories,
    brands: seedBrands,
    products: seedProducts,
    coupons: seedCoupons,
    faqs: seedFaqs,
    branches: seedBranches,
    settings: defaultSettings,
    home: seedHome,
    banners: seedBanners,
    pages: seedPages,
    staff: seedStaff,
  }),
  seo: {}, // path -> { title, text }
  // orders, requests ({ kind: "enquiry" | "emi" | "warranty" | "claim", … }), reviews, movements and audit
  ...makeDemo(seedProducts),
});

const nextOrderNo = (orders, prefix) => {
  const last = Math.max(0, ...orders.filter((o) => !o.demo).map((o) => +o.no.split("-").at(-1) || 0));
  return `${prefix || "MP"}-${new Date().getFullYear()}-${String(last + 1).padStart(6, "0")}`;
};

// Stock ------------------------------------------------------------------------
// `variant.at` holds the units free to sell in each branch and `variant.stock` is their total.

const withStock = (v, at) => ({ ...v, at, stock: Object.values(at).reduce((n, x) => n + x, 0) });

/** Takes units from the preferred branch first, then from the others. Returns the variant and where the units came from. */
function takeStock(v, qty, prefer) {
  const at = { ...v.at };
  const from = {};
  let left = qty;
  for (const b of new Set([prefer, ...Object.keys(at)])) {
    const n = Math.min(at[b] ?? 0, left);
    if (n > 0) {
      at[b] -= n;
      from[b] = n;
      left -= n;
    }
  }
  return { variant: withStock(v, at), from, left };
}
const giveStock = (v, from) => withStock(v, Object.entries(from).reduce((at, [b, n]) => ({ ...at, [b]: (at[b] ?? 0) + n }), { ...v.at }));

const mapVariants = (products, fn) => products.map((p) => ({ ...p, variants: p.variants.map((v) => fn(v, p)) }));

/** Puts every item of an order back where it came from. */
const returnItems = (s, order) =>
  mapVariants(s.products, (v) => {
    const i = order.items.find((x) => x.vid === v.id);
    return i ? giveStock(v, i.from ?? { [order.branch ?? s.branches[0].id]: i.qty }) : v;
  });

/** Units promised to open orders but not sent yet. Demo orders never took any stock. */
export const reservedUnits = (orders, vid, branch) =>
  orders
    .filter((o) => !o.demo && isOpen(o))
    .flatMap((o) => o.items)
    .filter((i) => i.vid === vid)
    .reduce((n, i) => n + (branch ? (i.from?.[branch] ?? 0) : i.qty), 0);

const moves = (items, order, reason, sign, who) =>
  items.flatMap((i) =>
    Object.entries(i.from ?? {}).map(([branch, n]) => ({ id: uid(), at: now(), sku: i.sku, branch, delta: sign * n, reason: `${reason} ${order}`, who })),
  );

// Coupons ----------------------------------------------------------------------

/** Why a coupon cannot be used right now, or null when it can. */
export function couponProblem(c, { lines, orders, categories }) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  if (!c?.active || (c.end && c.end < today)) return "inactive";
  if (c.start && c.start > today) return "early";
  if (c.limit && orders.filter((o) => o.totals.coupon === c.code && o.status !== "cancelled").length >= c.limit) return "used";
  const base = couponBase(c, lines, categories);
  if (!base) return "category";
  if (base < c.minOrder) return "min";
  return null;
}
const couponBase = (c, lines, categories) =>
  lines
    .filter((l) => !c.categories?.length || c.categories.some((slug) => inside(categories, l.product, slug)))
    .reduce((n, l) => n + l.price * l.qty, 0);

/** Joins cart lines with live products and calculates every total. The order uses these same numbers. */
export function computeCart(s, { district, pickup = false } = {}) {
  const { cart, products, coupon, coupons, settings, categories, orders } = s;
  const lines = cart.flatMap((l) => {
    const product = products.find((p) => p.id === l.pid && p.status === "published");
    const variant = product?.variants.find((v) => v.id === l.vid);
    return variant ? [{ ...l, product, variant, price: variant.sale ?? variant.price }] : [];
  });
  const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0);
  const c = coupons.find((x) => x.code === coupon);
  let discount = 0;
  if (c && !couponProblem(c, { lines, orders, categories })) {
    const base = couponBase(c, lines, categories);
    discount = c.type === "percent" ? Math.round((base * c.value) / 100) : c.value;
    if (c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
    discount = Math.min(discount, base);
  }
  const isBattery = (l) => inside(categories, l.product, "lithium-batteries");
  const hasBattery = lines.some(isBattery);
  const hasParcel = lines.some((l) => !isBattery(l));
  const batteryByPhone = !pickup && hasBattery && settings.feeBattery === "";
  const delivery = pickup
    ? 0
    : !district
      ? null
      : (hasParcel ? +(district === "Dhaka" ? settings.feeDhaka : settings.feeOutside) : 0) +
        (hasBattery && !batteryByPhone ? +settings.feeBattery : 0);
  const vatRate = +settings.vat || 0;
  const vat = Math.round(((subtotal - discount) * vatRate) / 100);
  const total = subtotal - discount + vat + (delivery ?? 0);
  return {
    lines,
    count: lines.reduce((n, l) => n + l.qty, 0),
    subtotal,
    discount,
    coupon: discount ? c.code : null,
    vat,
    vatRate,
    delivery,
    pickup,
    batteryByPhone,
    advance: hasBattery && +settings.batteryAdvance > 0 ? Math.min(+settings.batteryAdvance, total) : 0,
    total,
  };
}

export const useCart = (options) => computeCart(useStore(), options);

// Store ------------------------------------------------------------------------

export const useStore = create(
  persist(
    (set, get) => {
      const entry = (s, action, target, detail = "") => {
        const u = currentStaff(s);
        return { id: uid(), at: now(), who: u?.name ?? "Customer", role: u?.role ?? "", action, target, detail };
      };
      /**
       * Wraps every admin action: checks the permission first, then saves the change together with who made it.
       * `run` returns { patch, audit: [action, target, detail] } or { error }.
       */
      const staff =
        (permission, run) =>
        (...args) => {
          const s = get();
          if (!can(s, permission)) return { error: "You do not have permission to do this" };
          const r = run(s, ...args) ?? {};
          if (r.error) return r;
          const { patch, audit, ...rest } = r;
          if (patch || audit) set({ ...patch, ...(audit ? { audit: [entry(s, ...audit), ...s.audit].slice(0, 500) } : {}) });
          return rest;
        };
      const changeOrder = (s, no, patch) => s.orders.map((o) => (o.no === no ? { ...o, ...patch } : o));

      /** Moves an order to a new status and brings its stock back when it is cancelled or returned. */
      const moveOrder = (s, order, status, note, who) => {
        const back = ["cancelled", "returned"].includes(status);
        return {
          orders: changeOrder(s, order.no, { status, history: [...order.history, { status, at: now(), note, who }] }),
          ...(back && !order.demo
            ? {
                products: returnItems(s, order),
                movements: [...moves(order.items, order.no, status === "returned" ? "Returned" : "Cancelled", 1, who), ...s.movements],
              }
            : {}),
        };
      };

      return {
        ...seed(),
        lang: "bn",
        theme: "light",
        cart: [],
        coupon: null,
        compare: [],
        wishlist: [],
        recent: [],
        searches: [],
        user: null,
        profiles: {}, // mobile -> { name, email, addresses, consent }
        consent: null, // "yes" or "no" to analytics cookies
        admin: null, // id of the signed-in staff member
        adminTheme: "light", // the admin panel starts white, whatever the shop is set to

        setLang: (lang) => set({ lang }),
        setTheme: (theme) => set({ theme }),
        setAdminTheme: (adminTheme) => set({ adminTheme }),
        setConsent: (consent) => set({ consent }),

        // Cart ---------------------------------------------------------------
        addToCart: (product, variant, qty = 1) => {
          const line = get().cart.find((l) => l.vid === variant.id);
          const wanted = (line?.qty ?? 0) + qty;
          if (wanted > variant.stock) return false;
          set((s) => ({
            cart: line
              ? s.cart.map((l) => (l.vid === variant.id ? { ...l, qty: wanted } : l))
              : [...s.cart, { pid: product.id, vid: variant.id, qty }],
          }));
          track("add_to_cart", { item_id: variant.sku, quantity: qty, price: variant.sale ?? variant.price, currency: "BDT" });
          return true;
        },
        setQty: (vid, qty) => set((s) => ({ cart: s.cart.map((l) => (l.vid === vid ? { ...l, qty } : l)) })),
        removeFromCart: (vid) => {
          set((s) => ({ cart: s.cart.filter((l) => l.vid !== vid) }));
          track("remove_from_cart", { item_id: vid });
        },
        setCoupon: (coupon) => set({ coupon }),

        // Lists --------------------------------------------------------------
        toggleWish: (pid) =>
          set((s) => ({ wishlist: s.wishlist.includes(pid) ? s.wishlist.filter((x) => x !== pid) : [...s.wishlist, pid] })),
        /** Returns "added", "removed", "full" or "category". Only one category can be compared at a time. */
        toggleCompare: (pid) => {
          const { compare, products, settings } = get();
          if (compare.includes(pid)) {
            set({ compare: compare.filter((x) => x !== pid) });
            return "removed";
          }
          const cat = (id) => products.find((p) => p.id === id)?.category;
          if (compare.length && cat(compare[0]) !== cat(pid)) return "category";
          if (compare.length >= settings.maxCompare) return "full";
          set({ compare: [...compare, pid] });
          track("compare_products", { item_ids: [...compare, pid] });
          return "added";
        },
        clearCompare: () => set({ compare: [] }),
        viewed: (pid) => set((s) => ({ recent: [pid, ...s.recent.filter((x) => x !== pid)].slice(0, 8) })),
        searched: (q) =>
          set((s) => ({ searches: q ? [q, ...s.searches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6) : [] })),

        // Orders -------------------------------------------------------------
        /**
         * Checks price, coupon and stock again at the moment of ordering, using the live catalogue.
         * `key` belongs to one visit of the checkout, so a double click or a retry cannot make a second order.
         */
        placeOrder: ({ key, expected, customer, address, pickup, branch, payment, note }) => {
          const s = get();
          const done = key && s.orders.find((o) => o.key === key);
          if (done) return { order: done };
          const { lines, count: _count, ...totals } = computeCart(s, { district: address?.district, pickup });
          if (!lines.length) return { error: "empty" };
          const short = lines.find((l) => l.variant.stock < l.qty);
          if (short) return { error: "stock", name: short.product.name };
          if (totals.total !== expected) return { error: "price", total: totals.total };

          const from = {};
          const products = mapVariants(s.products, (v) => {
            const l = lines.find((x) => x.vid === v.id);
            if (!l) return v;
            const r = takeStock(v, l.qty, branch);
            from[v.id] = r.from;
            return r.variant;
          });
          const no = nextOrderNo(s.orders, s.settings.orderPrefix);
          const order = {
            no,
            key,
            createdAt: now(),
            customer,
            address: pickup ? null : address,
            fulfilment: pickup ? "pickup" : "delivery",
            note,
            status: "pending",
            // The provider's page is simulated. On the live site only the server may mark an online payment as paid.
            payment: {
              method: payment,
              status: payment === "online" ? "paid" : "unpaid",
              log: payment === "online" ? [{ at: now(), type: "received", amount: totals.total, method: "Online (simulated)", ref: `DEMO-${no}` }] : [],
            },
            branch: pickup ? branch : null,
            source: attribution(),
            totals,
            items: lines.map((l) => ({
              pid: l.product.id,
              vid: l.variant.id,
              sku: l.variant.sku,
              name: l.product.name,
              options: l.variant.options,
              art: l.product.art,
              category: l.product.category,
              brand: l.product.brand,
              price: l.price,
              qty: l.qty,
              from: from[l.vid],
            })),
            history: [{ status: "pending", at: now() }],
          };
          set({
            orders: [order, ...s.orders],
            cart: [],
            coupon: null,
            products,
            movements: [...moves(order.items, no, "Order", -1, "Customer"), ...s.movements],
          });
          track("purchase", {
            transaction_id: no,
            value: totals.total,
            currency: "BDT",
            items: order.items.map((i) => ({ item_id: i.sku, quantity: i.qty, price: i.price })),
          });
          return { order };
        },
        /** What a customer may do to their own order: cancel it before we confirm it, or ask to return it. */
        customerOrder: (no, status, note) => {
          const s = get();
          const order = s.orders.find((o) => o.no === no);
          const allowed =
            (status === "cancelled" && order?.status === "pending") ||
            (status === "return_requested" && ["delivered", "completed"].includes(order?.status));
          if (!allowed || !note?.trim()) return false;
          set(moveOrder(s, order, status, note.trim(), "Customer"));
          return true;
        },

        setOrderStatus: (no, status, note = "") =>
          staff(reasonNeeded.includes(status) ? "order.cancel" : "order.update_status", (s) => {
            const order = s.orders.find((o) => o.no === no);
            if (!order || !nextStatuses(order).includes(status)) return { error: "This order cannot move to that status" };
            if (reasonNeeded.includes(status) && !note.trim()) return { error: "Write a reason first" };
            return {
              patch: moveOrder(s, order, status, note.trim(), currentStaff(s).name),
              audit: ["order.update_status", no, `${order.status} → ${status}${note ? `. ${note}` : ""}`],
            };
          })(),
        /** Moves the order's stock to the chosen branch, if that branch has enough. */
        assignBranch: staff("order.update_status", (s, no, branch) => {
          const order = s.orders.find((o) => o.no === no);
          if (order.demo || !isOpen(order))
            return { patch: { orders: changeOrder(s, no, { branch }) }, audit: ["order.assign_branch", no, branch] };
          const missing = order.items.find((i) => {
            const v = s.products.flatMap((p) => p.variants).find((x) => x.id === i.vid);
            return v && (v.at[branch] ?? 0) + (i.from?.[branch] ?? 0) < i.qty;
          });
          if (missing) return { error: `That branch does not have enough ${missing.sku}` };
          const items = order.items.map((i) => ({ ...i, from: { [branch]: i.qty } }));
          const changed = order.items.filter((i) => (i.from?.[branch] ?? 0) !== i.qty);
          const who = currentStaff(s).name;
          return {
            patch: {
              orders: changeOrder(s, no, { branch, items }),
              products: mapVariants(returnItems(s, order), (v) => {
                const i = order.items.find((x) => x.vid === v.id);
                return i ? withStock(v, { ...v.at, [branch]: v.at[branch] - i.qty }) : v;
              }),
              movements: [
                ...moves(items.filter((i) => changed.some((c) => c.vid === i.vid)), no, "Order", -1, who),
                ...moves(changed, no, "Moved to another branch, order", 1, who),
                ...s.movements,
              ],
            },
            audit: ["order.assign_branch", no, branch],
          };
        }),
        /** Staff notes, the person in charge and the courier. */
        patchOrder: staff("order.update_status", (s, no, patch) => ({
          patch: { orders: changeOrder(s, no, patch) },
          audit: ["order.update", no, Object.keys(patch).join(", ")],
        })),
        recordPayment: staff("order.update_status", (s, no, { amount, method, ref }) => {
          const order = s.orders.find((o) => o.no === no);
          const log = [{ at: now(), type: "received", amount, method, ref, who: currentStaff(s).name }, ...(order.payment.log ?? [])];
          const { paid, refunded } = paidOf({ ...order, payment: { ...order.payment, log } });
          if (!(amount > 0) || paid - refunded > order.totals.total) return { error: "Enter an amount up to what is still owed" };
          const status = paid - refunded >= order.totals.total ? "paid" : "partial";
          return {
            patch: { orders: changeOrder(s, no, { payment: { ...order.payment, status, log } }) },
            audit: ["payment.record", no, `${taka(amount)}, ${method}${ref ? `, ${ref}` : ""}`],
          };
        }),
        refundOrder: staff("order.cancel", (s, no, { amount, reason, ref }) => {
          const order = s.orders.find((o) => o.no === no);
          const { paid, refunded } = paidOf(order);
          if (!reason?.trim()) return { error: "Write a reason first" };
          if (!(amount > 0) || amount > paid - refunded) return { error: `You can refund up to ${taka(paid - refunded)}` };
          const log = [{ at: now(), type: "refund", amount, method: reason.trim(), ref, who: currentStaff(s).name }, ...(order.payment.log ?? [])];
          const status = refunded + amount >= paid ? "refunded" : "partially_refunded";
          return {
            patch: { orders: changeOrder(s, no, { payment: { ...order.payment, status, log } }) },
            audit: ["payment.refund", no, `${taka(amount)}. ${reason.trim()}`],
          };
        }),

        // Requests -----------------------------------------------------------
        addRequest: (kind, data) => {
          const last = Math.max(1000, ...get().requests.map((r) => +r.id.split("-")[1] || 0));
          const id = `${{ enquiry: "EN", emi: "EMI", warranty: "WR", claim: "CL" }[kind]}-${last + 1}`;
          set((s) => ({
            requests: [
              { id, kind, status: kind === "enquiry" ? "new" : "submitted", createdAt: now(), source: attribution(), channel: "Website", ...data },
              ...s.requests,
            ],
          }));
          track("generate_lead", { form_type: kind });
          return id;
        },
        patchRequest: (id, patch) => {
          const r = get().requests.find((x) => x.id === id);
          return staff(["warranty", "claim"].includes(r.kind) ? "warranty.manage" : "enquiry.manage", (s) => {
            if (patch.status && ["approved", "rejected", "declined", "resolved"].includes(patch.status) && r.kind !== "enquiry" && !(patch.decision ?? r.decision)?.trim())
              return { error: "Write the decision or reason first" };
            return {
              patch: { requests: s.requests.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: now() } : x)) },
              audit: [`${r.kind}.update`, id, patch.status ? `${r.status} → ${patch.status}` : Object.keys(patch).join(", ")],
            };
          })();
        },
        addReview: (review) => set((s) => ({ reviews: [{ id: uid(), at: now(), status: "pending", ...review }, ...s.reviews] })),
        setReview: staff("review.moderate", (s, id, status) => ({
          patch: { reviews: s.reviews.map((r) => (r.id === id ? { ...r, status } : r)) },
          audit: ["review.moderate", id, status],
        })),

        // Account ------------------------------------------------------------
        signIn: (mobile, name) =>
          set((s) => {
            const old = s.profiles[mobile] ?? { name: "", email: "", addresses: [] };
            return { user: mobile, profiles: { ...s.profiles, [mobile]: { ...old, name: name || old.name } } };
          }),
        signOut: () => set({ user: null }),
        patchProfile: (patch) => set((s) => ({ profiles: { ...s.profiles, [s.user]: { ...s.profiles[s.user], ...patch } } })),

        // Admin --------------------------------------------------------------
        adminSignIn: (id) => {
          const s = { ...get(), admin: id };
          if (currentStaff(s)) set({ admin: id, audit: [entry(s, "admin.sign_in", currentStaff(s).name), ...s.audit].slice(0, 500) });
        },
        adminSignOut: () => set({ admin: null }),

        saveProduct: staff("product.update", (s, product) => {
          const old = s.products.find((p) => p.id === product.id);
          const main = s.branches[0].id;
          const who = currentStaff(s).name;
          const opening = [];
          const variants = product.variants.map((v) => {
            const before = old?.variants.find((x) => x.id === v.id);
            // Stock of an existing option changes only on the Stock page, so every change is written down.
            if (before) return { ...v, stock: before.stock, at: before.at };
            if (v.stock > 0) opening.push({ id: uid(), at: now(), sku: v.sku, branch: main, delta: v.stock, reason: "Opening stock", who });
            return { ...v, at: { [main]: v.stock } };
          });
          const prices = variants.flatMap((v) => {
            const b = old?.variants.find((x) => x.id === v.id);
            return b && (b.price !== v.price || b.sale !== v.sale) ? [`${v.sku}: ${taka(b.sale ?? b.price)} → ${taka(v.sale ?? v.price)}`] : [];
          });
          const oldSlugs = [...new Set([...(product.oldSlugs ?? []), ...(old && old.slug !== product.slug ? [old.slug] : [])])].filter((x) => x !== product.slug);
          const next = { ...product, variants, oldSlugs, updatedAt: now() };
          return {
            patch: {
              products: old ? s.products.map((p) => (p.id === next.id ? next : p)) : [next, ...s.products],
              movements: [...opening, ...s.movements],
            },
            audit: [old ? "product.update" : "product.create", product.name.en, prices.join("; ")],
          };
        }),
        setProductStatus: staff("product.update", (s, id, status) => ({
          patch: { products: s.products.map((p) => (p.id === id ? { ...p, status, updatedAt: now() } : p)) },
          audit: ["product.status", s.products.find((p) => p.id === id).name.en, status],
        })),

        adjustStock: staff("inventory.adjust", (s, vid, branch, delta, reason, note = "") => {
          const v = s.products.flatMap((p) => p.variants).find((x) => x.id === vid);
          if (!mayTouch(s, branch)) return { error: "This branch is not assigned to you" };
          if (!delta || (v.at[branch] ?? 0) + delta < 0) return { error: "Stock cannot go below zero" };
          return {
            patch: {
              products: mapVariants(s.products, (x) => (x.id === vid ? withStock(x, { ...x.at, [branch]: (x.at[branch] ?? 0) + delta }) : x)),
              movements: [{ id: uid(), at: now(), sku: v.sku, branch, delta, reason: note ? `${reason}. ${note}` : reason, who: currentStaff(s).name }, ...s.movements],
            },
            audit: ["inventory.adjust", v.sku, `${delta > 0 ? "+" : ""}${delta} at ${branch}. ${reason}`],
          };
        }),
        transferStock: staff("inventory.adjust", (s, vid, from, to, qty) => {
          const v = s.products.flatMap((p) => p.variants).find((x) => x.id === vid);
          if (!mayTouch(s, from)) return { error: "This branch is not assigned to you" };
          if (from === to || !(qty > 0) || (v.at[from] ?? 0) < qty) return { error: "Choose two branches and a quantity the first one has" };
          const line = { at: now(), sku: v.sku, who: currentStaff(s).name };
          return {
            patch: {
              products: mapVariants(s.products, (x) =>
                x.id === vid ? withStock(x, { ...x.at, [from]: x.at[from] - qty, [to]: (x.at[to] ?? 0) + qty }) : x,
              ),
              movements: [
                { id: uid(), ...line, branch: from, delta: -qty, reason: "Transfer out" },
                { id: uid(), ...line, branch: to, delta: qty, reason: "Transfer in" },
                ...s.movements,
              ],
            },
            audit: ["inventory.transfer", v.sku, `${qty} from ${from} to ${to}`],
          };
        }),

        /** Adds or replaces one record in a simple list: categories, brands, coupons, branches, banners, pages, faqs or staff. */
        saveIn: (list, item) =>
          staff(listPermission[list], (s) => {
            const old = s[list].find((x) => x.id === item.id);
            if (list === "staff" && old?.role === "super" && (item.role !== "super" || !item.active) && s.staff.filter((u) => u.role === "super" && u.active).length < 2)
              return { error: "Keep at least one active Super Admin" };
            return {
              patch: { [list]: old ? s[list].map((x) => (x.id === item.id ? item : x)) : [...s[list], item] },
              audit: [`${list}.${old ? "update" : "create"}`, nameOf(item)],
            };
          })(),
        removeFrom: (list, id) =>
          staff(listPermission[list], (s) => {
            const item = s[list].find((x) => x.id === id);
            const problem = inUse(s, list, item);
            if (problem) return { error: problem };
            return { patch: { [list]: s[list].filter((x) => x.id !== id) }, audit: [`${list}.delete`, nameOf(item)] };
          })(),
        /** Swaps an item with its neighbour. `peers` are the ids shown together, in order. */
        moveIn: (list, id, step, peers) =>
          staff(listPermission[list], (s) => {
            const i = peers.indexOf(id);
            const j = i + step;
            if (j < 0 || j >= peers.length) return {};
            const order = [...peers];
            [order[i], order[j]] = [order[j], order[i]];
            return { patch: { [list]: s[list].map((x) => (order.includes(x.id) ? { ...x, order: order.indexOf(x.id) + 1 } : x)) } };
          })(),
        patchHome: staff("content.publish", (s, home) => ({ patch: { home }, audit: ["content.update", "Home page"] })),
        saveSeo: staff("content.publish", (s, path, value) => ({ patch: { seo: { ...s.seo, [path]: value } }, audit: ["seo.update", path] })),
        patchSettings: staff("settings.update", (s, patch) => {
          const changed = Object.keys(patch).filter((k) => JSON.stringify(patch[k]) !== JSON.stringify(s.settings[k]));
          return { patch: { settings: { ...s.settings, ...patch } }, audit: changed.length ? ["settings.update", changed.join(", ")] : undefined };
        }),
        clearDemo: staff("settings.update", (s) => ({ patch: withoutDemo(s) })),
        addDemo: staff("settings.update", (s) => ({ patch: withDemo(s, seedProducts) })),
        resetDemo: staff("settings.update", (s) => ({
          patch: { ...seed(), cart: [], coupon: null, compare: [], wishlist: [], recent: [], searches: [], admin: s.admin },
        })),
      };
    },
    { name: "mypower-demo", version: 4, storage: createJSONStorage(() => safeStorage), migrate: (state, version) => migrate(state, version, seed) },
  ),
);

/** A branch manager may only touch the branches assigned to them. Everyone else with the permission may touch all. */
export const mayTouch = (s, branch) => {
  const u = currentStaff(s);
  return u?.role !== "inventory" || u.branches.includes(branch);
};

export function paidOf(order) {
  const sum = (type) => (order.payment.log ?? []).filter((x) => x.type === type).reduce((n, x) => n + x.amount, 0);
  // Older orders have a status but no payment lines.
  const paid = order.payment.log?.length ? sum("received") : order.payment.status === "paid" ? order.totals.total : 0;
  return { paid, refunded: sum("refund") };
}

const listPermission = {
  categories: "product.update",
  brands: "product.update",
  coupons: "promo.update",
  branches: "branch.update",
  banners: "content.publish",
  pages: "content.publish",
  faqs: "content.publish",
  staff: "user.manage",
};
const nameOf = (x) => x.name?.en ?? x.title?.en ?? x.q?.en ?? x.code ?? x.name ?? x.id;

/** Records that other records point to cannot be deleted. Switch them off instead. */
function inUse(s, list, item) {
  const n = {
    categories: () => s.products.filter((p) => p.category === item.slug || p.extra?.includes(item.slug)).length + s.categories.filter((c) => c.parent === item.slug).length,
    brands: () => s.products.filter((p) => p.brand === item.slug).length,
    branches: () => s.products.flatMap((p) => p.variants).filter((v) => v.at[item.id] > 0).length + s.orders.filter((o) => o.branch === item.id).length,
  }[list]?.();
  if (n) return `In use by ${n} ${n === 1 ? "record" : "records"}. Move them first, or switch it off.`;
  if (list === "branches" && s.branches.length === 1) return "Keep at least one branch";
  if (list === "staff" && item.id === s.admin) return "You cannot delete the account you are using";
  if (list === "staff" && item.role === "super" && s.staff.filter((u) => u.role === "super" && u.active).length < 2) return "Keep at least one active Super Admin";
  return null;
}

// Two open tabs show the same shop: a change in one is read by the other.
if (typeof window !== "undefined")
  window.addEventListener("storage", (e) => {
    if (e.key === "mypower-demo" && e.newValue) useStore.persist.rehydrate();
  });
