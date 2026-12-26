/** Invented orders so the admin panel has something to show. All carry `demo: true` and can be cleared in one click. */
export function makeDemoOrders(products) {
  const rows = [
    // days ago, product index, variant index, qty, status, district
    [0, 2, 0, 1, "pending", "Rangpur"],
    [0, 7, 0, 1, "pending", "Dhaka"],
    [1, 0, 0, 1, "confirmed", "Gazipur"],
    [1, 12, 0, 2, "processing", "Dhaka"],
    [2, 1, 0, 1, "processing", "Bogura"],
    [3, 3, 0, 1, "shipped", "Dhaka"],
    [4, 2, 0, 1, "shipped", "Dinajpur"],
    [5, 8, 0, 2, "delivered", "Cumilla"],
    [6, 0, 0, 2, "delivered", "Rangpur"],
    [7, 10, 0, 1, "delivered", "Dhaka"],
    [8, 5, 0, 1, "cancelled", "Khulna"],
    [9, 1, 0, 1, "delivered", "Rangpur"],
    [10, 13, 0, 1, "delivered", "Sylhet"],
    [11, 2, 0, 1, "delivered", "Dhaka"],
    [12, 4, 0, 1, "delivered", "Dhaka"],
    [13, 0, 0, 1, "delivered", "Nilphamari"],
  ];
  const flow = ["pending", "confirmed", "processing", "shipped", "delivered"];
  return rows.map(([days, pi, vi, qty, status, district], i) => {
    const p = products[pi],
      v = p.variants[vi],
      price = v.sale ?? v.price;
    const at = new Date(Date.now() - days * 864e5 - (i % 5) * 36e5).toISOString();
    const delivery = p.category === "lithium-batteries" ? 0 : district === "Dhaka" ? 80 : 150;
    const steps = status === "cancelled" ? ["pending", "cancelled"] : flow.slice(0, flow.indexOf(status) + 1);
    return {
      demo: true,
      no: `MP-${new Date().getFullYear()}-${String(rows.length - i).padStart(6, "0")}`,
      createdAt: at,
      status,
      note: "",
      branch: status === "pending" ? null : "hq",
      customer: {
        name: `Demo customer ${rows.length - i}`,
        mobile: `017000000${String(rows.length - i).padStart(2, "0")}`,
        email: "",
      },
      address: { division: "", district, area: "Demo area", line: "Demo address" },
      payment: { method: i % 4 === 1 ? "online" : "cod", status: i % 4 === 1 || status === "delivered" ? "paid" : "unpaid" },
      items: [
        { pid: p.id, vid: v.id, sku: v.sku, name: p.name, options: v.options, art: p.art, category: p.category, brand: p.brand, price, qty },
      ],
      totals: {
        subtotal: price * qty,
        discount: 0,
        delivery,
        batteryByPhone: p.category === "lithium-batteries",
        total: price * qty + delivery,
      },
      history: steps.map((s) => ({ status: s, at })),
    };
  });
}
