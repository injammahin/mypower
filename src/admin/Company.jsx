import { CheckIcon, DownloadIcon } from "lucide-react";
import { useState } from "react";
import { DataTable, Filters, ListEditor, On, Page, Panel, Pick, Search, StatusBadge, act } from "./shared";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Table, Td, Th } from "@/components/ui/misc";
import { permissions, roles } from "@/data/access";
import { downloadCsv, formatDateTime } from "@/lib/utils";
import { useStore } from "@/store";

const roleOptions = Object.entries(roles).map(([value, r]) => ({ value, label: r.name }));

export function Staff() {
  const branches = useStore((s) => s.branches);
  return (
    <>
      <ListEditor
        list="staff"
        title="Users & roles"
        intro="Each person sees only the pages their role allows. The live site also asks for a password and checks every action on the server."
        singular="User"
        blank={{ name: "", role: "support", branches: [], active: true }}
        columns={[
          ["Name", (u) => <span className="whitespace-nowrap">{u.name}</span>],
          ["Role", (u) => <span className="whitespace-nowrap">{roles[u.role].name}</span>],
          ["Branches", (u) => (u.role === "inventory" ? branches.filter((b) => u.branches.includes(b.id)).map((b) => b.name.en).join(", ") || "None" : "All")],
          ["Status", (u) => <On on={u.active} />],
        ]}
        fields={[
          { key: "name", label: "Name" },
          { key: "role", label: "Role", options: roleOptions },
          { key: "branches", label: "Branches (for a Branch Manager)", type: "many", wide: true, options: branches.map((b) => ({ value: b.id, label: b.name.en })) },
          { key: "active", label: "Can sign in", type: "switch" },
        ]}
        check={(u) => {
          if (!u.name.trim()) return "Add a name";
          if (u.role === "inventory" && !u.branches.length) return "Choose at least one branch for a Branch Manager";
        }}
      />
      <div className="mx-auto max-w-[100rem] px-4 pb-10 sm:px-6 lg:px-8">
        <Panel title="What each role can do">
          <Table>
            <thead>
              <tr>
                <Th>Permission</Th>
                {Object.values(roles).map((r) => (
                  <Th key={r.name} className="whitespace-normal text-center align-bottom">
                    {r.name}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(permissions).map(([k, label]) => (
                <tr key={k}>
                  <Td className="min-w-64 text-sm">{label}</Td>
                  {Object.values(roles).map((r) => (
                    <Td key={r.name} className="text-center">
                      {r.can.includes(k) ? <Icon icon={CheckIcon} className="text-teal" aria-label="Yes" aria-hidden={false} /> : <span className="sr-only">No</span>}
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
      </div>
    </>
  );
}

export function Audit() {
  const audit = useStore((s) => s.audit);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const list = audit.filter((a) => (!role || a.role === role) && [a.who, a.action, a.target, a.detail].join(" ").toLowerCase().includes(q.toLowerCase()));
  return (
    <Page
      title="Audit log"
      intro="Every change made in this panel, with who made it. Entries cannot be edited here."
      actions={
        <Button variant="outline" disabled={!list.length} onClick={() => downloadCsv("mypower-audit.csv", list.map((a) => ({ date: a.at, who: a.who, role: roles[a.role]?.name ?? "", action: a.action, record: a.target, detail: a.detail })))}>
          <Icon icon={DownloadIcon} />
          Export CSV
        </Button>
      }
    >
      <Filters>
        <Search value={q} onChange={setQ} placeholder="Person, action or record" />
        <Pick label="Role" all="All roles" value={role} onChange={setRole} options={roleOptions} />
      </Filters>
      <Panel>
        <DataTable
          rows={list.slice(0, 200)}
          empty="Nothing matches."
          cols={[
            ["When", (a) => <span className="whitespace-nowrap text-sm">{formatDateTime(a.at)}</span>],
            ["Who", (a) => <span className="text-sm">{a.who}</span>],
            ["Action", (a) => <span className="whitespace-nowrap text-sm">{a.action}</span>],
            ["Record", (a) => <span className="text-sm">{a.target}</span>],
            ["Detail", (a) => <span className="block min-w-48 text-sm text-muted-foreground">{a.detail}</span>],
          ]}
        />
      </Panel>
    </Page>
  );
}

const useDraft = () => {
  const { settings, patchSettings } = useStore();
  const [s, setS] = useState(settings);
  return {
    s,
    setS,
    patchSettings,
    set: (k, v) => setS((x) => ({ ...x, [k]: v })),
    bind: (k) => ({ value: s[k] ?? "", onChange: (e) => setS({ ...s, [k]: e.target.value }) }),
    bindL: (k, l) => ({ value: s[k]?.[l] ?? "", onChange: (e) => setS({ ...s, [k]: { ...s[k], [l]: e.target.value } }) }),
  };
};

export function Integrations() {
  const { s, setS, patchSettings, bind } = useDraft();
  const save = (e) => {
    e.preventDefault();
    const next = { ga4: s.ga4.trim(), pixel: s.pixel.trim(), searchConsole: s.searchConsole.trim() };
    if (next.ga4 && !/^G-[A-Z0-9]+$/i.test(next.ga4)) return toast.error("A Google Analytics ID starts with G-");
    if (next.pixel && !/^\d{6,20}$/.test(next.pixel)) return toast.error("A Meta Pixel ID has only numbers");
    if (act(patchSettings(next), "Saved")) setS({ ...s, ...next });
  };
  return (
    <Page title="Integrations">
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Measuring visits">
          <form noValidate onSubmit={save} className="grid gap-4 p-5">
            <Field label="Google Analytics 4 ID" hint="Loads only after a visitor agrees">
              <Input placeholder="G-XXXXXXXXXX" {...bind("ga4")} />
            </Field>
            <Field label="Meta Pixel ID" hint="Loads only after a visitor agrees">
              <Input placeholder="123456789012345" {...bind("pixel")} />
            </Field>
            <Field label="Google Search Console code" hint="The content value of the verification tag. The live site must print it on the server.">
              <Input {...bind("searchConsole")} />
            </Field>
            <Button type="submit" className="justify-self-start">
              Save
            </Button>
          </form>
        </Panel>
        <Panel title="Needs the live server">
          <ul className="px-5">
            {[
              ["Online payment", "bKash, Nagad or card. Simulated in this demo. The provider's server must confirm each payment."],
              ["SMS and one-time codes", "The demo shows the code on the screen instead of sending it."],
              ["Email", "Order and request messages to customers and staff."],
              ["Courier", "Tracking numbers are typed in by hand in this demo."],
              ["EMI partner", "Requests are followed up by staff until a partner agreement exists."],
            ].map(([name, text]) => (
              <li key={name} className="flex items-start justify-between gap-6 border-b py-4 last:border-0">
                <span>
                  {name}
                  <span className="mt-0.5 block text-sm text-muted-foreground">{text}</span>
                </span>
                <StatusBadge status="not connected" />
              </li>
            ))}
          </ul>
          <p className="border-t px-5 py-4 text-sm text-muted-foreground">Keep passwords and secret keys on the server. Never type them into this page.</p>
        </Panel>
      </div>
    </Page>
  );
}

const Grid = ({ children }) => <div className="grid gap-4 p-5 sm:grid-cols-2">{children}</div>;

export function Settings() {
  const { s, setS, set, patchSettings, bind, bindL } = useDraft();
  const { resetDemo, clearDemo, addDemo, orders } = useStore();
  const [confirm, setConfirm] = useState(false);
  const hasDemo = orders.some((o) => o.demo);
  const toggle = (k, label) => (
    <label key={k} className="flex items-center gap-3">
      <Switch checked={!!s[k]} onCheckedChange={(v) => set(k, v)} />
      {label}
    </label>
  );
  const save = (e) => {
    e.preventDefault();
    const num = (v) => Math.max(0, +v || 0);
    const orEmpty = (v) => (v === "" || v == null ? "" : num(v));
    const months = [...new Set(String(s.emiMonths).split(/[^\d]+/).map(Number).filter((n) => n > 0 && n <= 60))].sort((a, b) => a - b);
    if (!s.payCod && !s.payOnline && !s.payEmi) return toast.error("Keep at least one payment method on");
    if (s.payEmi && !months.length) return toast.error("Add at least one EMI length in months");
    const badLink = Object.entries(s.social).find(([, v]) => v && !/^https:\/\//.test(v));
    if (badLink) return toast.error(`Start the ${badLink[0]} link with https://`);
    const next = {
      ...s,
      feeDhaka: num(s.feeDhaka),
      feeOutside: num(s.feeOutside),
      feeBattery: orEmpty(s.feeBattery),
      batteryAdvance: orEmpty(s.batteryAdvance),
      vat: orEmpty(s.vat),
      emiCharge: num(s.emiCharge),
      emiMonths: months.join(", "),
      lowStock: Math.floor(num(s.lowStock)),
      maxCompare: Math.min(4, Math.max(2, Math.floor(num(s.maxCompare)))),
      orderPrefix: (s.orderPrefix ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "MP",
    };
    if (act(patchSettings(next), "Settings saved")) setS(next);
  };
  return (
    <Page title="Settings" intro="Fees, EMI terms, advance and VAT are demo values until MyPower confirms them.">
      <form noValidate onSubmit={save} className="grid gap-5 xl:grid-cols-2">
        <Panel title="Contact">
          <Grid>
            <Field label="Phone and WhatsApp">
              <Input {...bind("phone")} />
            </Field>
            <Field label="Email">
              <Input {...bind("email")} />
            </Field>
            <Field label="Address (English)">
              <Input {...bindL("address", "en")} />
            </Field>
            <Field label="Address (Bangla)">
              <Input {...bindL("address", "bn")} />
            </Field>
            <Field label="Opening hours (English)">
              <Input {...bindL("hours", "en")} />
            </Field>
            <Field label="Opening hours (Bangla)">
              <Input {...bindL("hours", "bn")} />
            </Field>
            <Field label="Top bar text (English)">
              <Input {...bindL("notice", "en")} />
            </Field>
            <Field label="Top bar text (Bangla)">
              <Input {...bindL("notice", "bn")} />
            </Field>
          </Grid>
        </Panel>
        <Panel title="Orders, delivery and stock">
          <Grid>
            <Field label="Delivery inside Dhaka (৳)">
              <Input type="number" min="0" {...bind("feeDhaka")} />
            </Field>
            <Field label="Delivery outside Dhaka (৳)">
              <Input type="number" min="0" {...bind("feeOutside")} />
            </Field>
            <Field label="Battery delivery (৳)" hint="Empty: confirmed by phone">
              <Input type="number" min="0" {...bind("feeBattery")} />
            </Field>
            <Field label="Battery advance (৳)" hint="Empty: no advance">
              <Input type="number" min="0" {...bind("batteryAdvance")} />
            </Field>
            <Field label="VAT (%)" hint="Empty: not added at checkout">
              <Input type="number" min="0" step="0.1" {...bind("vat")} />
            </Field>
            <Field label="Order number starts with">
              <Input maxLength={6} {...bind("orderPrefix")} />
            </Field>
            <Field label="Low stock alert at">
              <Input type="number" min="0" {...bind("lowStock")} />
            </Field>
            <Field label="Products to compare" hint="2 to 4">
              <Input type="number" min="2" max="4" {...bind("maxCompare")} />
            </Field>
            {toggle("pickup", "Customers can collect from a branch")}
          </Grid>
        </Panel>
        <Panel title="Payment and EMI">
          <Grid>
            {toggle("payCod", "Cash on delivery")}
            {toggle("payOnline", "Online payment (simulated)")}
            {toggle("payEmi", "EMI request")}
            <Field label="EMI lengths (months)" hint="Separate with commas">
              <Input {...bind("emiMonths")} />
            </Field>
            <Field label="EMI charge (%)" hint="Added in the calculator">
              <Input type="number" min="0" step="0.1" {...bind("emiCharge")} />
            </Field>
            <span className="hidden sm:block" />
            <Field label="Partner names (English)" hint="Only after an agreement">
              <Input {...bindL("emiPartner", "en")} />
            </Field>
            <Field label="Partner names (Bangla)">
              <Input {...bindL("emiPartner", "bn")} />
            </Field>
            <Field label="Who can apply (English)">
              <Textarea rows={3} {...bindL("emiNotes", "en")} />
            </Field>
            <Field label="Who can apply (Bangla)">
              <Textarea rows={3} {...bindL("emiNotes", "bn")} />
            </Field>
          </Grid>
        </Panel>
        <div className="grid content-start gap-5">
          <Panel title="Social media">
            <Grid>
              {["facebook", "instagram", "youtube", "tiktok"].map((k) => (
                <Field key={k} label={{ facebook: "Facebook", instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" }[k]}>
                  <Input placeholder="https://" value={s.social[k] ?? ""} onChange={(e) => set("social", { ...s.social, [k]: e.target.value.trim() })} />
                </Field>
              ))}
            </Grid>
          </Panel>
          <Panel title="Demo data">
            <div className="grid gap-4 p-5">
              <p className="text-sm text-muted-foreground">Demo orders, messages, warranty claims, reviews and stock changes show how the panel works. Clear them before real use.</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => act(hasDemo ? clearDemo() : addDemo(), hasDemo ? "Demo records cleared" : "Demo records added")}>
                  {hasDemo ? "Clear demo records" : "Add demo records"}
                </Button>
                {!confirm && (
                  <Button variant="outline" onClick={() => setConfirm(true)}>
                    Reset everything…
                  </Button>
                )}
              </div>
              {confirm && (
                <div className="flex flex-wrap items-center gap-3 border-t pt-4">
                  <span>Every change you made in this browser will be lost.</span>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      if (act(resetDemo(), "The demo is back to its first state")) setS(useStore.getState().settings);
                      setConfirm(false);
                    }}
                  >
                    Reset everything
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirm(false)}>
                    Keep my data
                  </Button>
                </div>
              )}
            </div>
          </Panel>
        </div>
        <Button type="submit" size="lg" className="justify-self-start">
          Save settings
        </Button>
      </form>
    </Page>
  );
}
