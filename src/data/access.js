/**
 * Who may do what in the admin panel. The store checks these before every change.
 * The live site must check them again on the server, because a browser can be tampered with.
 */
export const permissions = {
  "report.view": "See reports",
  "product.view": "See products",
  "product.update": "Edit products, prices, categories and brands",
  "inventory.view": "See stock",
  "inventory.adjust": "Receive, adjust and transfer stock",
  "order.view": "See orders",
  "order.update_status": "Move orders forward, assign a branch, record payments",
  "order.cancel": "Cancel, return and refund orders",
  "customer.view": "See customers",
  "enquiry.manage": "Answer messages and EMI requests",
  "warranty.manage": "Decide warranty registrations and claims",
  "review.moderate": "Approve reviews",
  "promo.update": "Edit coupons",
  "content.publish": "Edit the home page, banners, pages, FAQs and SEO",
  "branch.update": "Edit branches",
  "user.manage": "Manage users and roles",
  "settings.update": "Change settings and integrations",
};

export const roles = {
  super: { name: "Super Admin", about: "Full control of the shop", can: Object.keys(permissions) },
  catalogue: {
    name: "Catalogue Manager",
    about: "Products, categories, brands, photos and prices",
    can: ["product.view", "product.update", "inventory.view"],
  },
  inventory: {
    name: "Inventory / Branch Manager",
    about: "Stock of the assigned branches and the orders they supply",
    can: ["product.view", "inventory.view", "inventory.adjust", "order.view"],
  },
  orders: {
    name: "Order Manager",
    about: "Orders, payments, delivery and customers",
    can: ["order.view", "order.update_status", "order.cancel", "customer.view", "inventory.view", "product.view"],
  },
  support: {
    name: "Customer Support",
    about: "Messages, EMI requests, warranty and reviews",
    can: ["enquiry.manage", "warranty.manage", "review.moderate", "customer.view", "order.view"],
  },
  content: {
    name: "Content / Marketing Manager",
    about: "Home page, banners, pages, FAQs, SEO and coupons",
    can: ["content.publish", "promo.update", "review.moderate"],
  },
  analyst: { name: "Read-only Analyst", about: "Reports only, no changes", can: ["report.view", "product.view"] },
};

/** One demo account per role. The live site replaces these with real staff logins. */
export const seedStaff = Object.entries(roles).map(([role, r], i) => ({
  id: `u${i + 1}`,
  name: `${r.name} (demo)`,
  role,
  branches: role === "inventory" ? ["hq"] : [],
  active: true,
}));

export const currentStaff = (s) => s.staff.find((u) => u.id === s.admin && u.active) ?? null;
export const can = (s, permission) => !!roles[currentStaff(s)?.role]?.can.includes(permission);
