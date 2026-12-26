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
- Admin: `/admin`, then **Open admin**. There is no login in this demo.
- Demo sign-in and tracking codes appear on the screen because no SMS is sent.
- Demo coupons: `WELCOME5`, `RIDE2000`
- To start clean: Admin > Settings > Reset demo

## Where things are

| Path | What it holds |
| --- | --- |
| `src/data/catalogue.js` | Products, categories, brands, specification fields |
| `src/data/photos.js` | Product cut-outs, original photos and photo credits |
| `src/lib/assistant.js` | The shop assistant's answers. Rule-based demo, no AI model |
| `src/data/content.js` | Contact details, fees, FAQs, policies, statuses |
| `src/store/index.js` | Every action (cart, orders, stock, requests). Replace these bodies with `/api/v1` calls |
| `src/store/demoOrders.js` | Invented orders for the admin panel |
| `src/components/ui` | shadcn/ui-style building blocks |
| `src/components/site` | Header, cart, product photos, logo |
| `src/pages`, `src/admin` | Screens |
| `src/index.css` | Colours, type and the 1px corner radius (`--radius-*`) |

Text is bilingual: `t("English", "বাংলা")`.

## Confirm with MyPower before launch

- **Sample products.** Everything except the three MyPower batteries is placeholder stock (`sample: true`), including names, specs and prices.
- **Photos.** Sample products, categories and the rickshaw use stock photos, and some show other brands' devices. Replace them with approved product photos. Keep `/credits` for as long as the CC BY photos are used.
- **Stock numbers, delivery fees and coupons** are demo values.
- **Guarantee.** 30 + 20 months comes from the leaflets. The written terms are still missing.
- **Cycle life.** The leaflets print `৪০০০+` (4000+). The SRS says 8000+. The site shows neither.
- **Waterproof, app monitoring and range claims** are left out until there is proof, as the SRS asks.
- **৳1,000 battery advance** is not charged or shown. The policy is unconfirmed.
- **Policies** are short drafts, marked as drafts on the page.
- **Logo** is redrawn from the leaflet. Swap in the original vector file.

## Not real yet (needs a backend)

A real AI model behind the assistant (see the note at the top of `src/lib/assistant.js`), payments, SMS codes, admin login and roles, file uploads, email, and data shared between devices. The browser checks stock and prices here, so the server must check them again.
