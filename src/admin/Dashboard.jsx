import { PlusIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Bars, TrendChart, perDay } from "./charts";
import { DataTable, Page, Panel, StatusBadge, act, orderTone, requestTone, useCan } from "./shared";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { counts, orderStatuses } from "@/data/content";
import { cn, dayKey, formatDateTime, taka } from "@/lib/utils";
import { paidOf, useStore } from "@/store";
import { useCatalog } from "@/store/catalog";

const kinds = { enquiry: "Message", emi: "EMI", warranty: "Registration", claim: "Claim" };
const All = ({ to, children }) => (
  <Button asChild variant="link" className="text-sm">
    <Link to={to}>{children}</Link>
  </Button>
);

export default function Dashboard() {
  const { orders, products, requests, settings, audit, branches, clearDemo } = useStore();
  const catalog = useCatalog();
  const allowed = useCan();
  const live = orders.filter(counts);
  const today = dayKey();
  const from = dayKey(Date.now() - 29 * 864e5);
  const recent = live.filter((o) => dayKey(o.createdAt) >= from);
  const received = recent.reduce((n, o) => n + paidOf(o).paid - paidOf(o).refunded, 0);
  const isNew = (r) => ["new", "submitted"].includes(r.status);
  const low = products
    .filter((p) => p.status === "published")
    .flatMap((p) => p.variants.filter((v) => v.stock <= settings.lowStock).map((v) => ({ id: v.id, p, v })))
    .sort((a, b) => a.v.stock - b.v.stock);
  const openClaims = requests.filter((r) => r.kind === "claim" && !["resolved", "rejected", "closed"].includes(r.status));
  const byCategory = catalog.all
    .filter((c) => !c.parent)
    .map((c) => ({ name: c.name.en, value: recent.flatMap((o) => o.items).filter((i) => i.category === c.slug || catalog.category(i.category)?.parent === c.slug).reduce((n, i) => n + i.price * i.qty, 0) }))
    .sort((a, b) => b.value - a.value);
  const kpis = [
    ["order.view", "Orders today", orders.filter((o) => dayKey(o.createdAt) === today).length, `/admin/orders?from=${today}`],
    ["order.view", "Waiting for a call", orders.filter((o) => o.status === "pending").length, "/admin/orders?status=pending"],
    ["order.view", "Money received", taka(received), "/admin/orders?payment=paid"],
    ["enquiry.manage", "New messages", requests.filter((r) => ["enquiry", "emi"].includes(r.kind) && isNew(r)).length, "/admin/requests"],
    ["inventory.view", "Low stock options", low.length, "/admin/inventory?state=low"],
    ["warranty.manage", "Open warranty claims", openClaims.length, "/admin/warranty"],
  ].filter(([permission]) => allowed(permission));
  const inbox = requests.filter((r) => allowed(["warranty", "claim"].includes(r.kind) ? "warranty.manage" : "enquiry.manage"));
  const seesSales = allowed("order.view") || allowed("report.view");
  return (
    <Page
      title="Dashboard"
      actions={
        <>
          {allowed("order.view") && (
            <Button asChild variant="outline">
              <Link to="/admin/orders?status=pending">View new orders</Link>
            </Button>
          )}
          {allowed("promo.update") && (
            <Button asChild variant="outline">
              <Link to="/admin/coupons">Create coupon</Link>
            </Button>
          )}
          {allowed("product.update") && (
            <Button asChild>
              <Link to="/admin/products?new=1">
                <Icon icon={PlusIcon} />
                Add product
              </Link>
            </Button>
          )}
        </>
      }
    >
      {orders.some((o) => o.demo) && (
        <p className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border bg-card px-5 py-3 text-sm">
          <span>These numbers include demo records. They are marked “demo” and you can clear them at any time.</span>
          {allowed("settings.update") && (
            <button type="button" onClick={() => act(clearDemo(), "Demo records cleared. Bring them back under Settings.")} className="underline underline-offset-4 hover:text-teal">
              Clear demo records
            </button>
          )}
        </p>
      )}
      {kpis.length > 0 && (
        <div className={cn("mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3", kpis.length > 3 && "xl:grid-cols-6")}>
          {kpis.map(([, label, value, to]) => (
            <Link key={label} to={to} className="bg-card p-5 transition-colors hover:bg-muted/60">
              <span className="block text-sm text-muted-foreground">{label}</span>
              <span className="mt-1 block text-2xl tracking-tight">{value}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        {seesSales && (
          <>
            <Panel title="Order value per day, last 30 days">
              <TrendChart days={perDay(recent, from, today)} />
            </Panel>
            <Panel title="Order value by category, last 30 days">
              <Bars rows={byCategory} />
            </Panel>
          </>
        )}
        {allowed("order.view") && (
          <Panel title="Latest orders" action={<All to="/admin/orders">All orders</All>}>
            <DataTable
              rows={orders.slice(0, 7)}
              empty="Orders placed in the shop show up here."
              cols={[
                [
                  "Order",
                  (o) => (
                    <>
                      <Link to={`/admin/orders?open=${o.no}`} className="whitespace-nowrap text-teal underline-offset-4 hover:underline">
                        {o.no}
                      </Link>
                      <span className="block whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(o.createdAt)}</span>
                    </>
                  ),
                ],
                ["Customer", (o) => <span className="whitespace-nowrap">{o.customer.name}</span>],
                ["Status", (o) => <StatusBadge status={orderStatuses[o.status].en} tone={orderTone(o.status)} />],
                ["Total", (o) => taka(o.totals.total), true],
              ]}
            />
          </Panel>
        )}
        {allowed("inventory.view") && (
          <Panel title="Low stock" action={<All to="/admin/inventory?state=low">All low stock</All>}>
            <DataTable
              rows={low.slice(0, 7)}
              empty={`Every option has more than ${settings.lowStock} units.`}
              cols={[
                [
                  "Option",
                  ({ p, v }) => (
                    <>
                      <span className="text-sm">{v.sku}</span>
                      <span className="block text-sm text-muted-foreground">{p.name.en}</span>
                    </>
                  ),
                ],
                ["Branch", ({ v }) => <span className="whitespace-nowrap text-sm text-muted-foreground">{branches.filter((b) => v.at[b.id]).map((b) => b.name.en).join(", ") || "None"}</span>],
                ["Left", ({ v }) => <span className={cn(!v.stock && "text-destructive")}>{v.stock}</span>, true],
              ]}
            />
          </Panel>
        )}
        {inbox.length > 0 && (
          <Panel title="Latest messages and requests" action={allowed("enquiry.manage") && <All to="/admin/requests">All messages</All>}>
            <DataTable
              rows={inbox.slice(0, 6)}
              cols={[
                [
                  "Request",
                  (r) => (
                    <>
                      <Link to={`/admin/${["warranty", "claim"].includes(r.kind) ? "warranty" : "requests"}?open=${r.id}`} className="whitespace-nowrap text-teal underline-offset-4 hover:underline">
                        {r.id}
                      </Link>
                      <span className="block text-sm text-muted-foreground">{kinds[r.kind]}</span>
                    </>
                  ),
                ],
                ["From", (r) => <span className="whitespace-nowrap">{r.name}</span>],
                ["About", (r) => <span className="line-clamp-2 min-w-40 text-sm">{r.message || r.text || r.product}</span>],
                ["Status", (r) => <StatusBadge status={r.status} tone={requestTone(r.status)} />],
              ]}
            />
          </Panel>
        )}
        {allowed("user.manage") && (
          <Panel title="Recent admin actions" action={<All to="/admin/audit">Audit log</All>}>
            <DataTable
              rows={audit.slice(0, 6)}
              empty="Every change made here is written down."
              cols={[
                [
                  "Action",
                  (a) => (
                    <>
                      <span className="text-sm">{a.action}</span>
                      <span className="block text-sm text-muted-foreground">{a.target}</span>
                    </>
                  ),
                ],
                [
                  "By",
                  (a) => (
                    <span className="text-sm">
                      {a.who}
                      <span className="block text-muted-foreground">{formatDateTime(a.at)}</span>
                    </span>
                  ),
                ],
              ]}
            />
          </Panel>
        )}
      </div>
      {seesSales && (
        <p className="mt-5 max-w-[80ch] text-sm text-muted-foreground">
          Order value leaves out cancelled and returned orders. Money received is what customers paid for orders of the last 30 days, minus refunds. Days follow Bangladesh time.
        </p>
      )}
    </Page>
  );
}
