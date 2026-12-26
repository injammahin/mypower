import { Icon } from "@/components/ui/icon";
import { MapPinIcon, PencilIcon, PlusIcon, LogOutIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AddressFields, blankAddress, checkAddress } from "./Checkout";
import { OrderBody } from "./Order";
import { useForm, useRules } from "@/components/site/EnquiryForm";
import { PageHead } from "@/components/site/PageHead";
import { ProductGrid } from "@/components/site/ProductCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Badge } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orderStatuses, paymentStatuses, statusBn } from "@/data/content";
import { useSeo, useT } from "@/lib/i18n";
import { formatDate, normalizeMobile, taka, uid } from "@/lib/utils";
import { useStore } from "@/store";

/** Demo one-time code. The real site sends it by SMS and checks it on the server. */
export function OtpForm({ mobile, onDone, onBack }) {
  const { t } = useT();
  const [code] = useState(() => String(Math.floor(100000 + Math.random() * 900000)));
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        value.trim() === code ? onDone() : setError(t("That code does not match. Type it again.", "কোডটি মেলেনি। আবার লিখুন।"));
      }}
    >
      <p>{t(`Enter the 6-digit code for ${mobile}.`, `${mobile} নম্বরের ৬ সংখ্যার কোডটি দিন।`)}</p>
      <p className="rounded-lg border bg-muted px-4 py-3 text-foreground">
        {t("Demo mode sends no SMS. Your code is", "ডেমোতে SMS যায় না। আপনার কোড")}{" "}
        <strong className="text-lg tabular-nums tracking-widest">{code}</strong>
      </p>
      <Field label={t("Code", "কোড")} error={error}>
        <Input
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
          }}
          className="text-center text-2xl font-medium tracking-[0.4em]"
        />
      </Field>
      <div className="flex gap-3">
        <Button type="submit" variant="default" className="grow">
          {t("Confirm code", "কোড নিশ্চিত করুন")}
        </Button>
        <Button variant="ghost" onClick={onBack}>
          {t("Back", "ফিরে যান")}
        </Button>
      </div>
    </form>
  );
}

export function Login() {
  const { t } = useT();
  const r = useRules();
  const navigate = useNavigate();
  const { user, signIn } = useStore();
  const [sent, setSent] = useState(false);
  useSeo(t("Sign in", "সাইন ইন"), undefined, { noindex: true });
  const f = useForm(
    { name: "", mobile: "" },
    (v) => ({ mobile: r.mobile(v.mobile) }),
    () => setSent(true),
  );
  if (user) return <Navigate to="/account" replace />;
  const mobile = normalizeMobile(f.values.mobile);
  return (
    <>
      <PageHead
        title={t("Sign in or register", "সাইন ইন বা রেজিস্টার")}
        intro={t(
          "Your mobile number is your account. No password to remember.",
          "আপনার মোবাইল নম্বরই আপনার অ্যাকাউন্ট। পাসওয়ার্ড মনে রাখতে হবে না।",
        )}
      />
      <div className="wrap max-w-md! pt-10">
        {sent ? (
          <OtpForm
            mobile={mobile}
            onBack={() => setSent(false)}
            onDone={() => {
              signIn(mobile, f.values.name.trim());
              navigate("/account");
            }}
          />
        ) : (
          <form noValidate onSubmit={f.submit} className="grid gap-4">
            <Field label={t("Mobile number", "মোবাইল নম্বর")} error={f.errors.mobile}>
              <Input type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" {...f.bind("mobile")} />
            </Field>
            <Field label={t("Name (new customers)", "নাম (নতুন গ্রাহক)")}>
              <Input autoComplete="name" {...f.bind("name")} />
            </Field>
            <Button type="submit" size="lg">
              {t("Send code", "কোড পাঠান")}
            </Button>
          </form>
        )}
      </div>
    </>
  );
}

/** `address` is null when closed, {} for a new one, or the saved address to change. */
function AddressDialog({ address, onClose }) {
  const { t } = useT();
  const r = useRules();
  const { user, profiles, patchProfile } = useStore();
  const list = profiles[user].addresses;
  const f = useForm(
    { ...blankAddress, label: "", ...address },
    (v) => ({ label: r.required(v.label), ...checkAddress(v, r) }),
    (v) => {
      patchProfile({
        addresses: v.id ? list.map((a) => (a.id === v.id ? v : a)) : [...list, { ...v, id: uid(), isDefault: !list.length }],
      });
      onClose();
      toast.success(t("Address saved", "ঠিকানা সেভ হয়েছে"));
    },
  );
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent title={address.id ? t("Change address", "ঠিকানা বদলান") : t("Add address", "ঠিকানা যোগ করুন")} className="max-w-2xl">
        <form noValidate onSubmit={f.submit} className="grid gap-4 sm:grid-cols-2">
          <Field
            className="sm:col-span-2"
            label={t("Label, such as Home or Garage", "নাম, যেমন বাসা বা গ্যারেজ")}
            error={f.errors.label}
          >
            <Input {...f.bind("label")} />
          </Field>
          <AddressFields form={f} />
          <Button type="submit" className="sm:col-span-2">
            {t("Save address", "ঠিকানা সেভ করুন")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Account() {
  const { t, pick, lang } = useT();
  const r = useRules();
  const { user, profiles, orders, requests, signOut, patchProfile } = useStore();
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  const profile = profiles[user];
  useSeo(t("My account", "আমার অ্যাকাউন্ট"), undefined, { noindex: true });
  const f = useForm(
    { name: profile?.name ?? "", email: profile?.email ?? "", consent: !!profile?.consent },
    (v) => ({ name: r.required(v.name), email: r.email(v.email) }),
    (v) => {
      patchProfile(v);
      toast.success(t("Profile saved", "প্রোফাইল সেভ হয়েছে"));
    },
  );
  if (!profile) return <Navigate to="/login" replace />;
  const mine = orders.filter((o) => o.customer.mobile === user && !o.demo);
  const asked = requests.filter((x) => x.mobile === user && x.kind !== "enquiry");
  const kinds = {
    emi: t("EMI request", "EMI অনুরোধ"),
    warranty: t("Warranty registration", "ওয়ারেন্টি রেজিস্ট্রেশন"),
    claim: t("Warranty claim", "ওয়ারেন্টি দাবি"),
  };
  const shown = mine.find((o) => o.no === open);
  const row = "flex flex-wrap items-center gap-x-6 gap-y-1 border-b py-4";
  return (
    <>
      <PageHead
        title={profile.name ? t(`Hello, ${profile.name}`, `স্বাগতম, ${profile.name}`) : t("My account", "আমার অ্যাকাউন্ট")}
        intro={user}
      />
      <div className="wrap pt-8">
        <Tabs defaultValue="orders">
          <TabsList>
            {[
              ["orders", t("Orders", "অর্ডার")],
              ["requests", t("Warranty & EMI", "ওয়ারেন্টি ও EMI")],
              ["addresses", t("Addresses", "ঠিকানা")],
              ["profile", t("Profile", "প্রোফাইল")],
            ].map(([v, l]) => (
              <TabsTrigger key={v} value={v}>
                {l}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="orders">
            {mine.length ? (
              mine.map((o) => (
                <div key={o.no} className={row}>
                  <strong className="tabular-nums">{o.no}</strong>
                  <span className="text-muted-foreground">{formatDate(o.createdAt, lang)}</span>
                  <Badge tone={["delivered", "completed"].includes(o.status) ? "good" : ["cancelled", "returned"].includes(o.status) ? "bad" : "info"}>
                    {pick(orderStatuses[o.status])}
                  </Badge>
                  <span className="text-sm text-muted-foreground">{pick(paymentStatuses[o.payment.status])}</span>
                  <span className="ml-auto font-medium tabular-nums">{taka(o.totals.total)}</span>
                  <Button size="sm" variant="outline" onClick={() => setOpen(o.no)}>
                    {t("View", "দেখুন")}
                  </Button>
                </div>
              ))
            ) : (
              <p className="py-6 text-muted-foreground">
                {t("No orders with this number yet.", "এই নম্বরে এখনও কোনো অর্ডার নেই।")}{" "}
                <Link to="/shop" className="font-medium text-primary underline">
                  {t("Start shopping", "কেনাকাটা শুরু করুন")}
                </Link>
              </p>
            )}
          </TabsContent>
          <TabsContent value="requests">
            {asked.length ? (
              asked.map((x) => (
                <div key={x.id} className={row}>
                  <strong>{x.id}</strong>
                  <span>{kinds[x.kind]}</span>
                  <span className="text-muted-foreground">
                    {[x.product, x.serial, x.registration].filter(Boolean).join(", ")}
                    {x.reply && <span className="block text-sm text-foreground">{x.reply}</span>}
                  </span>
                  <Badge tone="info" className="ml-auto">
                    {t(x.status, statusBn[x.status])}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="py-6 text-muted-foreground">
                {t(
                  "Nothing here yet. Register a product to keep its warranty on record.",
                  "এখনও কিছু নেই। ওয়ারেন্টি রেকর্ডে রাখতে পণ্য রেজিস্টার করুন।",
                )}{" "}
                <Link to="/support" className="font-medium text-primary underline">
                  {t("Register a product", "পণ্য রেজিস্টার করুন")}
                </Link>
              </p>
            )}
          </TabsContent>
          <TabsContent value="addresses">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {profile.addresses.map((a) => (
                <div key={a.id} className="rounded-xl border bg-card p-5">
                  <p className="flex items-center gap-2 text-lg font-medium">
                    <Icon icon={MapPinIcon} className="text-primary" />
                    {a.label}
                    {a.isDefault && <Badge>{t("Default", "ডিফল্ট")}</Badge>}
                  </p>
                  <p className="my-2">{[a.line, a.area, a.district, a.postcode].filter(Boolean).join(", ")}</p>
                  {(a.recipient || a.phone) && <p className="mb-2 text-sm text-muted-foreground">{[a.recipient, a.phone].filter(Boolean).join(", ")}</p>}
                  <div className="flex gap-2">
                    {!a.isDefault && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          patchProfile({ addresses: profile.addresses.map((x) => ({ ...x, isDefault: x.id === a.id })) })
                        }
                      >
                        {t("Make default", "ডিফল্ট করুন")}
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" aria-label={t("Change address", "ঠিকানা বদলান")} onClick={() => setEditing(a)}>
                      <Icon icon={PencilIcon} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={t("Delete address", "ঠিকানা মুছুন")}
                      onClick={() =>
                        patchProfile({
                          addresses: profile.addresses
                            .filter((x) => x.id !== a.id)
                            .map((x, i, all) => ({ ...x, isDefault: all.some((y) => y.isDefault) ? x.isDefault : i === 0 })),
                        })
                      }
                    >
                      <Icon icon={Trash2Icon} />
                    </Button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setEditing({})}
                className="grid min-h-36 place-content-center gap-2 rounded-xl border border-dashed border-input hover:bg-muted"
              >
                <Icon icon={PlusIcon} className="text-xl text-primary" />
                {t("Add address", "ঠিকানা যোগ করুন")}
              </button>
            </div>
            {editing && <AddressDialog address={editing} onClose={() => setEditing(null)} />}
          </TabsContent>
          <TabsContent value="profile">
            <form noValidate onSubmit={f.submit} className="grid max-w-md gap-4">
              <Field label={t("Name", "নাম")} error={f.errors.name}>
                <Input {...f.bind("name")} />
              </Field>
              <Field label={t("Email (optional)", "ইমেইল (ঐচ্ছিক)")} error={f.errors.email}>
                <Input type="email" {...f.bind("email")} />
              </Field>
              <label className="flex items-start gap-3">
                <Checkbox className="mt-0.5" checked={f.values.consent} onCheckedChange={(v) => f.set("consent", !!v)} />
                {t("Send me offers by SMS or email", "SMS বা ইমেইলে অফার পাঠাতে পারেন")}
              </label>
              <div className="flex gap-3">
                <Button type="submit">{t("Save profile", "প্রোফাইল সেভ করুন")}</Button>
                <Button variant="outline" onClick={signOut}>
                  <Icon icon={LogOutIcon} />
                  {t("Sign out", "সাইন আউট")}
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </div>
      <Dialog open={!!shown} onOpenChange={() => setOpen(null)}>
        {shown && (
          <DialogContent title={shown.no} className="max-w-3xl">
            <OrderBody order={shown} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export function Wishlist() {
  const { t } = useT();
  const { wishlist, products } = useStore();
  const items = products.filter((p) => wishlist.includes(p.id) && p.status === "published");
  useSeo(t("Wishlist", "উইশলিস্ট"), undefined, { noindex: true });
  return (
    <>
      <PageHead title={t("Wishlist", "উইশলিস্ট")} />
      <div className="wrap pt-10">
        {items.length ? (
          <ProductGrid products={items} />
        ) : (
          <p className="py-12 text-center text-lg text-muted-foreground">
            {t("Tap the heart on any product to keep it here.", "যেকোনো পণ্যের হার্টে চাপ দিলে সেটি এখানে থাকবে।")}{" "}
            <Link to="/shop" className="font-medium text-primary underline">
              {t("Shop all", "সব পণ্য")}
            </Link>
          </p>
        )}
      </div>
    </>
  );
}
