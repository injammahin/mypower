import {
  BellIcon,
  BoxesIcon,
  ChartColumnIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  FileTextIcon,
  GaugeIcon,
  HistoryIcon,
  InboxIcon,
  LayersIcon,
  LogOutIcon,
  MenuIcon,
  MoonIcon,
  PackageIcon,
  PlugIcon,
  ReceiptIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  StarIcon,
  StoreIcon,
  SunIcon,
  TagIcon,
  TicketIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Brands, Categories } from "./Catalogue";
import { Audit, Integrations, Settings, Staff } from "./Company";
import Content from "./Content";
import Dashboard from "./Dashboard";
import { Customers, Requests, Reviews, Warranty } from "./Desk";
import Inventory from "./Inventory";
import { BranchesAdmin, Coupons } from "./Lists";
import Orders from "./Orders";
import Products from "./Products";
import Reports from "./Reports";
import { Empty, Page, useCan } from "./shared";
import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, SheetContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { currentStaff, roles } from "@/data/access";
import { useSeo } from "@/lib/i18n";
import { searchProducts } from "@/lib/search";
import { cn } from "@/lib/utils";
import { useStore } from "@/store";
import { useCatalog } from "@/store/catalog";

/** path, name, icon, permission, page */
const groups = [
  ["", [["", "Dashboard", GaugeIcon, null, Dashboard]]],
  [
    "Sales",
    [
      ["orders", "Orders", ReceiptIcon, "order.view", Orders],
      ["requests", "Messages & EMI", InboxIcon, "enquiry.manage", Requests],
      ["warranty", "Warranty", ShieldCheckIcon, "warranty.manage", Warranty],
      ["customers", "Customers", UsersIcon, "customer.view", Customers],
      ["reviews", "Reviews", StarIcon, "review.moderate", Reviews],
    ],
  ],
  [
    "Catalogue",
    [
      ["products", "Products", PackageIcon, "product.view", Products],
      ["categories", "Categories", LayersIcon, "product.update", Categories],
      ["brands", "Brands", TagIcon, "product.update", Brands],
      ["inventory", "Stock", BoxesIcon, "inventory.view", Inventory],
    ],
  ],
  [
    "Marketing",
    [
      ["coupons", "Coupons", TicketIcon, "promo.update", Coupons],
      ["content", "Content & SEO", FileTextIcon, "content.publish", Content],
      ["reports", "Reports", ChartColumnIcon, "report.view", Reports],
    ],
  ],
  [
    "Company",
    [
      ["branches", "Branches", StoreIcon, "branch.update", BranchesAdmin],
      ["users", "Users & roles", UserCogIcon, "user.manage", Staff],
      ["integrations", "Integrations", PlugIcon, "settings.update", Integrations],
      ["settings", "Settings", SettingsIcon, "settings.update", Settings],
      ["audit", "Audit log", HistoryIcon, "user.manage", Audit],
    ],
  ],
];

/** What needs someone's attention now, limited to what this person may open. */
export function useAlerts() {
  const { orders, requests, products, reviews, settings } = useStore();
  const allowed = useCan();
  const fresh = (kinds) => requests.filter((r) => kinds.includes(r.kind) && ["new", "submitted"].includes(r.status)).length;
  const low = products.flatMap((p) => p.variants).filter((v) => v.stock <= settings.lowStock).length;
  return [
    ["orders", "order.view", orders.filter((o) => o.status === "pending").length, "new orders", "/admin/orders?status=pending"],
    ["returns", "order.cancel", orders.filter((o) => o.status === "return_requested").length, "return requests", "/admin/orders?status=return_requested"],
    ["requests", "enquiry.manage", fresh(["enquiry", "emi"]), "new messages and EMI requests", "/admin/requests"],
    ["warranty", "warranty.manage", fresh(["warranty", "claim"]), "new warranty requests", "/admin/warranty"],
    ["reviews", "review.moderate", reviews.filter((r) => r.status === "pending").length, "reviews to approve", "/admin/reviews"],
    ["inventory", "inventory.view", low, "options low on stock", "/admin/inventory?state=low"],
  ].flatMap(([id, permission, n, label, to]) => (n && allowed(permission) ? [{ id, n, label, to }] : []));
}

function Nav() {
  const allowed = useCan();
  const alerts = useAlerts();
  const badge = (to) => alerts.find((a) => a.id === to && a.id !== "inventory")?.n;
  return (
    <nav className="grow overflow-y-auto px-3 pb-6" aria-label="Admin">
      {groups.map(([title, links]) => {
        const own = links.filter(([, , , permission]) => !permission || allowed(permission));
        return own.length ? (
          <div key={title} className="pt-4">
            {title && <p className="px-3 pb-1.5 text-xs text-muted-foreground">{title}</p>}
            {own.map(([to, label, icon]) => (
              <NavLink
                key={to}
                to={to ? `/admin/${to}` : "/admin"}
                end={!to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 border-l-2 border-transparent px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground",
                    isActive && "border-teal bg-accent text-foreground",
                  )
                }
              >
                <Icon icon={icon} className="text-base" />
                {label}
                {badge(to) > 0 && <span className="ml-auto bg-[#22bccf] px-1.5 text-xs tabular-nums text-[#04121c]">{badge(to)}</span>}
              </NavLink>
            ))}
          </div>
        ) : null;
      })}
    </nav>
  );
}

/** Finds orders, products, customers and requests in one place. */
function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const allowed = useCan();
  const { orders, products, requests } = useStore();
  const catalog = useCatalog();
  const { pathname, search } = useLocation();
  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const term = q.trim().toLowerCase();
  const hit = (...x) => x.join(" ").toLowerCase().includes(term);
  const people = [...new Map(orders.map((o) => [o.customer.mobile, o.customer])).values()];
  const found = term
    ? [
        ["Orders", "order.view", orders.filter((o) => hit(o.no, o.customer.name, o.customer.mobile)).map((o) => [o.no, o.customer.name, `/admin/orders?open=${o.no}`])],
        ["Products", "product.view", searchProducts(products.map((p) => ({ ...p, status: "published" })), q, catalog).map((p) => [p.name.en, p.variants[0].sku, `/admin/products?q=${encodeURIComponent(p.variants[0].sku)}`])],
        ["Customers", "customer.view", people.filter((c) => hit(c.name, c.mobile)).map((c) => [c.name, c.mobile, `/admin/customers?open=${c.mobile}`])],
        [
          "Requests",
          "enquiry.manage",
          requests.filter((r) => hit(r.id, r.name, r.mobile, r.serial ?? "")).map((r) => [r.id, r.name, `/admin/${["warranty", "claim"].includes(r.kind) ? "warranty" : "requests"}?open=${r.id}`]),
        ],
      ].filter(([, permission, list]) => list.length && allowed(permission))
    : [];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 min-w-0 grow items-center gap-3 rounded-lg border border-input px-3.5 text-left text-sm text-muted-foreground transition-colors hover:border-foreground/40 sm:max-w-md"
      >
        <Icon icon={SearchIcon} />
        <span className="truncate">Search orders, products, customers</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Search" className="top-20 max-w-2xl translate-y-0">
          <input
            autoFocus
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search the admin panel"
            placeholder="Order number, SKU, name or mobile"
            className="h-12 w-full rounded-lg border border-input bg-background px-4"
          />
          {found.map(([title, , list]) => (
            <div key={title}>
              <p className="mb-1 text-sm text-muted-foreground">{title}</p>
              {list.slice(0, 5).map(([a, b, to]) => (
                <Link key={to} to={to} onClick={() => setOpen(false)} className="flex justify-between gap-4 border-b py-2.5 hover:text-teal">
                  <span className="truncate">{a}</span>
                  <span className="shrink-0 text-sm text-muted-foreground">{b}</span>
                </Link>
              ))}
            </div>
          ))}
          {term && !found.length && <p className="text-muted-foreground">Nothing matches.</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TopBar({ openMenu }) {
  const navigate = useNavigate();
  const user = useStore(currentStaff);
  const { adminSignOut: signOut, adminTheme, setAdminTheme } = useStore();
  const night = adminTheme === "dark";
  const alerts = useAlerts();
  const total = alerts.reduce((n, a) => n + a.n, 0);
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b bg-background px-3 sm:px-6 lg:px-8">
      <Button variant="ghost" size="icon" className="-ml-1 lg:hidden" aria-label="Open menu" onClick={openMenu}>
        <Icon icon={MenuIcon} className="text-xl" />
      </Button>
      <GlobalSearch />
      <span className="ml-auto" />
      <Button asChild variant="ghost" className="hidden px-3 sm:inline-flex">
        <Link to="/">
          <Icon icon={ExternalLinkIcon} />
          View shop
        </Link>
      </Button>
      <Button variant="ghost" size="icon" aria-label={night ? "Switch to day view" : "Switch to night view"} onClick={() => setAdminTheme(night ? "light" : "dark")}>
        <Icon icon={night ? SunIcon : MoonIcon} className="text-lg" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications, ${total} waiting`}>
            <Icon icon={BellIcon} className="text-lg" />
            {total > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-[#22bccf]" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-72">
          {alerts.length ? (
            alerts.map((a) => (
              <DropdownMenuItem key={a.id} onSelect={() => navigate(a.to)}>
                <span className="w-8 text-right tabular-nums">{a.n}</span>
                {a.label}
              </DropdownMenuItem>
            ))
          ) : (
            <p className="px-3 py-4 text-muted-foreground">Nothing is waiting.</p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="px-2.5 sm:px-3">
            <span className="grid size-7 place-items-center rounded-full bg-primary text-xs text-primary-foreground">{user.name[0]}</span>
            <span className="hidden max-w-44 truncate md:block">{roles[user.role].name}</span>
            <Icon icon={ChevronDownIcon} className="text-xs" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <p className="px-3 py-2">
            {user.name}
            <span className="block text-xs text-muted-foreground">{roles[user.role].about}</span>
          </p>
          <DropdownMenuItem onSelect={signOut}>
            <Icon icon={LogOutIcon} />
            Sign out or change role
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}

/** The demo has no passwords: choose a role and see the panel as that person would. */
function SignIn() {
  const { staff, adminSignIn } = useStore();
  return (
    <div className="grid min-h-dvh content-center bg-muted/40">
      <div className="wrap max-w-4xl! py-12">
        <Logo />
        <h1 className="mt-10 text-3xl font-normal tracking-tight lg:text-5xl">Admin demo</h1>
        <p className="mt-3 max-w-[60ch] text-muted-foreground">
          Choose a role to see what that person can open and change. The live site asks each staff member for their own login and checks every action on the server.
        </p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {staff
            .filter((u) => u.active)
            .map((u) => (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => adminSignIn(u.id)}
                  className="h-full w-full rounded-xl border bg-card p-5 text-left transition-colors hover:border-teal"
                >
                  <span className="block">{roles[u.role].name}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{roles[u.role].about}</span>
                </button>
              </li>
            ))}
        </ul>
        <Button asChild variant="link" className="mt-8">
          <Link to="/">Back to shop</Link>
        </Button>
      </div>
    </div>
  );
}

const NoAccess = ({ missing }) => (
  <Page title={missing ? "Page not found" : "Not part of your role"}>
    <Empty>{missing ? "This admin page does not exist." : "Your role cannot open this page. Ask a Super Admin if you need it."}</Empty>
  </Page>
);

export default function Admin() {
  const user = useStore(currentStaff);
  const allowed = useCan();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  useSeo("Admin", undefined, { noindex: true });
  useEffect(() => {
    setMenu(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  if (!user) return <SignIn />;
  return (
    <div className="lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="no-print sticky top-0 hidden h-dvh flex-col border-r bg-background lg:flex">
        <Link to="/admin" className="flex h-16 shrink-0 items-center border-b px-5" aria-label="Admin dashboard">
          <Logo />
        </Link>
        <Nav />
      </aside>
      <Dialog open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" title="Admin">
          <Nav />
        </SheetContent>
      </Dialog>
      <div className="min-w-0">
        <TopBar openMenu={() => setMenu(true)} />
        <main className="min-h-[calc(100dvh-4rem)] bg-muted/40">
          <Routes>
            {groups
              .flatMap(([, links]) => links)
              .map(([to, , , permission, Screen]) => (
                <Route key={to} index={!to} path={to || undefined} element={!permission || allowed(permission) ? <Screen /> : <NoAccess />} />
              ))}
            <Route path="*" element={<NoAccess missing />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
