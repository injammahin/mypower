# MyPower Technology: storefront and admin demo

React 19, Vite, Tailwind CSS 4, shadcn/ui components on Radix, Lucide icons and the Geist and Anek Bangla fonts. Frontend only: all data is saved in the visitor's browser.

## Run it

Needs Node.js 22.12 or newer.

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # production site in dist/
npm run build:single   # one self-contained HTML file in dist-single/
```

Deploy `dist/` to Vercel, Netlify or any static host. `vercel.json` and `public/_redirects` already send every route to `index.html`.

- Shop: `/`
- Admin: `/admin`, then choose a role. There are no passwords in this demo. The panel is white; the moon button switches it to night view.
- Demo sign-in and tracking codes appear on the screen because no SMS is sent.
- Demo coupons: `WELCOME5`, `RIDE2000`
- Demo records (orders, messages, EMI, warranty, reviews, stock changes) are marked "demo". Clear them or bring them back under Admin > Settings.
- To start clean: Admin > Settings > Reset everything

## Where things are

| Path | What it holds |
| --- | --- |
| `src/data/catalogue.js` | Products, categories, brands, specification fields |
| `src/data/photos.js` | Product cut-outs, original photos and photo credits |
| `src/lib/assistant.js` | The shop assistant's answers. Rule-based demo, no AI model |
| `src/data/content.js` | Contact details, fees, banners, FAQs, policies, statuses |
| `src/data/access.js` | Admin roles and permissions |
| `src/store/index.js` | Every action (cart, orders, stock, requests). Replace these bodies with `/api/v1` calls |
| `src/store/demoData.js` | Invented records for the admin panel |
| `src/store/migrate.js` | Updates data saved by an older version of the demo |
| `src/lib/analytics.js` | Campaign tracking, GA4 and Meta Pixel (only after consent) |
| `seo/plugin.js` | Writes the sitemap, robots.txt and one HTML file per page after a build |
| `src/components/ui` | shadcn/ui-style building blocks |
| `src/components/site` | Header, cart, product photos, logo |
| `src/pages`, `src/admin` | Screens |
| `src/index.css` | Colours, type and the 1px corner radius (`--radius-*`) |

Text is bilingual: `t("English", "বাংলা")`. The admin panel is in English.

Link previews and the sitemap use `https://www.mypowerbd.com`, or the Vercel production address when built there. Set `VITE_SITE_URL` to change it.

## Confirm with MyPower before launch

- **Sample products.** Everything except the three MyPower batteries is placeholder stock (`sample: true`), including names, specs and prices.
- **Photos.** Sample products, categories and the rickshaw use stock photos, and some show other brands' devices. Replace them with approved product photos. Keep `/credits` for as long as the CC BY photos are used.
- **Stock numbers, delivery fees and coupons** are demo values.
- **Guarantee.** 30 + 20 months comes from the leaflets. The written terms are still missing.
- **Cycle life.** The leaflets print `৪০০০+` (4000+). The SRS says 8000+. The site shows neither.
- **Waterproof, app monitoring and range claims** are left out until there is proof, as the SRS asks.
- **৳1,000 battery advance, VAT, branch pickup and the 15 January 2027 opening banner** are built but switched off. Turn them on in the admin once confirmed.
- **EMI.** Charges, lengths and partner names need an agreement first. A request is never shown as an approval.
- **Policies** are short drafts, marked as drafts on the page.
- **Logo** is redrawn from the leaflet. Swap in the original vector file.

## Not real yet (needs a backend)

- Data shared between devices. Each browser has its own copy.
- Staff passwords, and permission checks on the server. The roles here only control this browser.
- Real payments confirmed by the provider, SMS codes, email and courier links.
- Stock and price checks inside a database transaction.
- File storage, backups and server-rendered pages. Products added in the admin are not in the sitemap until then.
- A real AI model behind the assistant (see the note at the top of `src/lib/assistant.js`).
