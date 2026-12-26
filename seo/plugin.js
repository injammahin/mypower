import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { seedBrands, seedCategories, seedProducts } from "../src/data/catalogue.js";
import { seedPages } from "../src/data/content.js";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const name = "MyPower Technology";

/** Every public page with the Bangla title and description a new visitor sees. */
function pages() {
  const on = seedCategories.filter((c) => c.active);
  return [
    ["/", "", "ইজি বাইকের LiFePO₄ লিথিয়াম ব্যাটারি, মোবাইল ফোন, অডিও, স্মার্টওয়াচ ও এক্সেসরিজ।"],
    ["/shop", "সব পণ্য"],
    ["/offers", "অফার"],
    ["/brands", "ব্র্যান্ড"],
    ["/emi", "কিস্তি"],
    ["/support", "ওয়ারেন্টি ও সাপোর্ট"],
    ["/branches", "শাখা"],
    ["/about", "আমাদের সম্পর্কে"],
    ["/contact", "যোগাযোগ"],
    ["/faq", "সাধারণ প্রশ্ন"],
    ...on.map((c) => [`/category/${c.slug}`, c.name.bn, c.intro.bn]),
    ...seedBrands.filter((b) => b.active).map((b) => [`/brand/${b.slug}`, b.name, b.intro.bn]),
    ...seedProducts.filter((p) => p.status === "published").map((p) => [`/product/${p.slug}`, p.name.bn, p.short.bn]),
    ...seedPages.filter((p) => p.status !== "hidden").map((p) => [`/policy/${p.id}`, p.title.bn, p.body[0]?.text.bn]),
  ];
}

/**
 * After `npm run build`: writes sitemap.xml, robots.txt and one HTML file per public page.
 * Link previews (WhatsApp, Facebook) do not run JavaScript, so each page needs its own title and description in the file.
 * The list comes from the starting data. With the real backend, build it from the database instead.
 */
export const seoFiles = (site) => ({
  name: "mypower-seo-files",
  apply: "build",
  writeBundle({ dir }) {
    const write = (file, text) => {
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      writeFileSync(path.join(dir, file), text);
    };
    const html = readFileSync(path.join(dir, "index.html"), "utf8");
    const list = pages();
    for (const [url, title, text] of list) {
      const heading = title ? `${title} | ${name}` : name;
      const about = text || list[0][2];
      const head = [
        `<link rel="canonical" href="${site}${url}" />`,
        ...Object.entries({ title: heading, description: about, url: site + url, type: "website", image: `${site}/share.jpg` }).map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}" />`),
      ].join("\n    ");
      write(
        path.join(url, "index.html"),
        html
          .replace(/<title>.*?<\/title>/, () => `<title>${esc(heading)}</title>\n    ${head}`)
          .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(about))
          .replace('<div id="root"></div>', () => `<div id="root"></div>\n    <noscript><h1>${esc(title || name)}</h1><p>${esc(about)}</p></noscript>`),
      );
    }
    write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${list.map(([u]) => `  <url><loc>${site}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
    write("robots.txt", `User-agent: *\n${["/admin", "/account", "/cart", "/checkout", "/order/", "/login", "/wishlist", "/compare", "/track"].map((x) => `Disallow: ${x}`).join("\n")}\n\nSitemap: ${site}/sitemap.xml\n`);
  },
});
