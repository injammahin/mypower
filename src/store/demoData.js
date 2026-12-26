/**
 * Invented records so the admin panel has something to show.
 * Everything here carries `demo: true` and can be cleared in one click. It must never reach the live shop.
 */
const DAY = 864e5;
const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 36e5).toISOString();

const people = ["Rahim", "Karim", "Salma", "Jamal", "Nasrin", "Habib", "Farida", "Sohel", "Rubina", "Mizan", "Shirin", "Tareq"].map((name, i) => ({
  name: `${name} (demo)`,
  mobile: `017000000${String(i + 1).padStart(2, "0")}`,
  email: "",
}));
const districts = ["Dhaka", "Rangpur", "Bogura", "Gazipur", "Dinajpur", "Cumilla", "Dhaka", "Nilphamari", "Khulna", "Dhaka", "Sylhet", "Rajshahi"];
const campaign = (source, medium, name) => {
  const touch = { source, medium, campaign: name };
  return { first: touch, last: touch };
};
const sources = [null, campaign("facebook", "paid", "easy-bike-battery"), null, campaign("google", "organic", ""), null, campaign("youtube", "video", "battery-review")];

const flow = ["pending", "confirmed", "processing", "ready", "shipped", "delivered"];
// days ago, product, option, quantity, status, person
const rows = [
  [0, 2, 0, 1, "pending", 0],
  [0, 7, 0, 1, "pending", 2],
  [0, 11, 0, 2, "pending", 8],
  [1, 0, 0, 1, "confirmed", 3],
  [1, 12, 0, 2, "processing", 6],
  [2, 1, 0, 1, "ready", 1],
  [2, 3, 0, 1, "processing", 9],
  [3, 4, 0, 1, "shipped", 4],
  [4, 2, 0, 1, "shipped", 7],
  [5, 8, 0, 2, "delivered", 5],
  [6, 0, 0, 2, "delivered", 1],
  [7, 10, 0, 1, "delivered", 0],
  [8, 5, 0, 1, "cancelled", 8],
  [9, 1, 0, 1, "delivered", 7],
  [9, 9, 0, 1, "return_requested", 2],
  [10, 13, 0, 1, "delivered", 10],
  [11, 2, 0, 1, "delivered", 3],
  [12, 4, 0, 1, "delivered", 9],
  [13, 0, 0, 1, "delivered", 11],
  [15, 3, 1, 1, "delivered", 6],
  [17, 2, 0, 1, "delivered", 1],
  [19, 7, 0, 2, "returned", 4],
  [21, 1, 0, 1, "delivered", 5],
  [24, 6, 0, 1, "delivered", 0],
  [27, 0, 0, 1, "delivered", 11],
  [31, 2, 0, 2, "delivered", 7],
  [35, 14, 0, 3, "delivered", 8],
  [39, 4, 1, 1, "delivered", 2],
  [44, 1, 0, 1, "delivered", 3],
  [49, 10, 0, 1, "delivered", 9],
  [54, 0, 0, 1, "delivered", 1],
  [58, 5, 0, 1, "delivered", 10],
];

function makeOrders(products) {
  return rows.map(([days, pi, vi, qty, status, who], i) => {
    const p = products[pi];
    const v = p.variants[vi] ?? p.variants[0];
    const price = v.sale ?? v.price;
    const battery = p.category === "lithium-batteries";
    const district = districts[who];
    const delivery = battery ? 0 : district === "Dhaka" ? 80 : 150;
    const total = price * qty + delivery;
    const at = ago(days, i % 5);
    const online = i % 4 === 1;
    const done = ["delivered", "returned", "return_requested"].includes(status);
    const advance = battery && !done && status !== "pending" ? 1000 : 0;
    const paid = online || done ? total : advance;
    const steps =
      status === "cancelled" ? ["pending", "cancelled"] : flow.includes(status) ? flow.slice(0, flow.indexOf(status) + 1) : [...flow, ...(status === "returned" ? ["return_requested", "returned"] : ["return_requested"])];
    const notes = { cancelled: "Customer changed their mind", return_requested: "One side has no sound", returned: "Checked and accepted" };
    const refund = status === "returned" ? total : 0;
    return {
      demo: true,
      no: `MP-DEMO-${String(rows.length - i).padStart(3, "0")}`,
      createdAt: at,
      status,
      fulfilment: "delivery",
      note: i === 0 ? "Please call before you send it." : "",
      branch: status === "pending" ? null : "hq",
      assignee: status === "pending" ? null : "u4",
      courier: ["shipped", "delivered"].includes(status) ? { name: "Demo courier", code: `DC-${4100 + i}` } : undefined,
      customer: people[who],
      address: { division: "", district, area: "Demo area", line: "Demo address" },
      source: sources[i % sources.length],
      payment: {
        method: online ? "online" : "cod",
        status: refund ? "refunded" : paid >= total ? "paid" : paid ? "partial" : "unpaid",
        log: [
          ...(refund ? [{ at, type: "refund", amount: refund, method: "Returned item", ref: "", who: "Order Manager (demo)" }] : []),
          ...(paid ? [{ at, type: "received", amount: paid, method: online ? "Online (simulated)" : advance ? "bKash" : "Cash", ref: "DEMO", who: online ? undefined : "Order Manager (demo)" }] : []),
        ],
      },
      items: [{ pid: p.id, vid: v.id, sku: v.sku, name: p.name, options: v.options, art: p.art, category: p.category, brand: p.brand, price, qty, from: { hq: qty } }],
      totals: { subtotal: price * qty, discount: 0, delivery, batteryByPhone: battery, total },
      history: steps.map((s, k) => ({ status: s, at: new Date(Math.min(Date.now(), new Date(at).getTime() + k * 6 * 36e5)).toISOString(), note: notes[s], who: k ? "Order Manager (demo)" : undefined })),
    };
  });
}

function makeRequests(products) {
  const product = (i) => ({ product: products[i].name.en, pid: products[i].id });
  const list = [
    ["enquiry", "EN", 0, 2, "new", 4, { message: "Which battery fits a 60V easy-bike? I am not sure about the voltage.", ...product(2) }],
    ["enquiry", "EN", 0, 6, "new", 6, { message: "Do you deliver to Cumilla? How long does it take?", product: "", channel: "Facebook", source: sources[1] }],
    ["enquiry", "EN", 1, 3, "contacted", 9, { message: "I need 5 batteries for my garage. Is there a dealer price?", ...product(1), channel: "Phone", priority: "high", assignee: "u5", followUp: ago(-1).slice(0, 10), staffNote: "Asked for a price list. Call again tomorrow." }],
    ["enquiry", "EN", 4, 1, "converted", 1, { message: "Is the 64V 206Ah battery in stock?", ...product(2), channel: "WhatsApp", assignee: "u5" }],
    ["enquiry", "EN", 9, 2, "closed", 8, { message: "What are your opening hours?", product: "", assignee: "u5" }],
    ["emi", "EMI", 0, 4, "submitted", 7, { ...product(2), tenure: 12, down: 44000, price: 220000, notes: "I drive an easy-bike in Nilphamari.", source: sources[1] }],
    ["emi", "EMI", 2, 5, "documents pending", 3, { ...product(0), tenure: 6, down: 40000, price: 160000, notes: "", assignee: "u5", staffNote: "Waiting for a copy of the NID." }],
    ["emi", "EMI", 6, 1, "sent to partner", 5, { ...product(1), tenure: 9, down: 38000, price: 190000, notes: "", assignee: "u5", partner: "Demo finance partner" }],
    ["emi", "EMI", 14, 0, "declined", 10, { ...product(4), tenure: 6, down: 8000, price: 38990, notes: "", decision: "The partner could not verify the income papers.", assignee: "u5" }],
    ["warranty", "WR", 1, 1, "submitted", 1, { ...product(2), serial: "DEMO-64206-0117", invoice: "MP-DEMO-012", date: ago(17).slice(0, 10), branch: "hq", file: null }],
    ["warranty", "WR", 5, 2, "approved", 11, { ...product(0), serial: "DEMO-51178-0042", invoice: "MP-DEMO-014", date: ago(27).slice(0, 10), branch: "hq", file: null, decision: "Serial and invoice match." }],
    ["claim", "CL", 0, 7, "submitted", 11, { product: products[0].name.en, ref: "WR-D11", registration: "WR-D11", issue: "Backup is low", text: "The bike used to run all day. Now it needs a charge by afternoon.", file: null, priority: "high" }],
    ["claim", "CL", 3, 3, "in service", 5, { product: products[7].name.en, ref: "MP-DEMO-023", issue: "Does not charge", text: "The charging light does not come on.", file: null, assignee: "u5", decision: "Accepted for repair.", outcome: "Repair", staffNote: "Charging port is loose." }],
    ["claim", "CL", 12, 2, "resolved", 0, { product: products[10].name.en, ref: "MP-DEMO-009", issue: "Does not turn on", text: "The watch stopped after two weeks.", file: null, decision: "Replaced with a new unit.", outcome: "Replacement", resolvedAt: ago(10) }],
  ];
  return list.map(([kind, prefix, days, hours, status, who, data], i) => ({
    demo: true,
    id: `${prefix}-D${String(i + 1).padStart(2, "0")}`,
    kind,
    status,
    createdAt: ago(days, hours),
    source: null,
    channel: "Website",
    name: people[who].name,
    mobile: people[who].mobile,
    ...data,
  }));
}

/** They wait for approval, so invented praise never shows up in the shop by itself. */
const makeReviews = (products) =>
  [
    [2, 5, "Charges in about seven hours, as the page says.", 0],
    [7, 4, "Comfortable. The sound is clear on calls.", 5],
    [3, 3, "Good phone, but delivery took a day longer than I expected.", 9],
  ].map(([p, stars, text, who], i) => ({ demo: true, id: `demo-review-${i + 1}`, at: ago(i + 1, 2), status: "pending", pid: products[p].id, stars, name: people[who].name, text }));

const makeMovements = (products) =>
  [
    [0, 5, 2, -1, "Damaged. Box opened"],
    [1, 2, 0, 6, "Stock received. Demo supplier invoice 118"],
    [3, 4, 7, 10, "Stock received. Demo supplier invoice 117"],
    [6, 1, 3, -2, "Count correction. Monthly count"],
    [11, 3, 2, 12, "Stock received. Demo supplier invoice 109"],
    [20, 2, 8, 25, "Stock received. Demo supplier invoice 101"],
  ].map(([days, hours, p, delta, reason], i) => ({ demo: true, id: `demo-move-${i + 1}`, at: ago(days, hours), sku: products[p].variants[0].sku, branch: "hq", delta, reason, who: "Inventory / Branch Manager (demo)" }));

const makeAudit = () =>
  [
    [0, 3, "Order Manager (demo)", "orders", "order.update_status", "MP-DEMO-029", "pending → confirmed"],
    [0, 5, "Inventory / Branch Manager (demo)", "inventory", "inventory.adjust", "MP-DEMO", "Demo stock count"],
    [1, 2, "Customer Support (demo)", "support", "emi.update", "EMI-D07", "contacted → documents pending"],
    [2, 6, "Catalogue Manager (demo)", "catalogue", "product.update", "vivo 5G smartphone", "Sale price changed"],
    [4, 1, "Content / Marketing Manager (demo)", "content", "banners.update", "Power from lithium. Trust in MyPower.", ""],
  ].map(([days, hours, who, role, action, target, detail], i) => ({ demo: true, id: `demo-audit-${i + 1}`, at: ago(days, hours), who, role, action, target, detail }));

export const makeDemo = (products) => ({
  orders: makeOrders(products),
  requests: makeRequests(products),
  reviews: makeReviews(products),
  movements: makeMovements(products),
  audit: makeAudit(),
});

const demoLists = ["orders", "requests", "reviews", "movements", "audit"];
export const withoutDemo = (s) => Object.fromEntries(demoLists.map((k) => [k, (s[k] ?? []).filter((x) => !x.demo)]));
/** Real records first, then a fresh set of demo ones. */
export const withDemo = (s, products) => {
  const own = withoutDemo(s);
  const demo = makeDemo(products);
  return Object.fromEntries(demoLists.map((k) => [k, [...own[k], ...demo[k]].sort((a, b) => ((a.createdAt ?? a.at) < (b.createdAt ?? b.at) ? 1 : -1))]));
};
