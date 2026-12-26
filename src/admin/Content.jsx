import { ExternalLinkIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DataTable, ListEditor, On, Page, Panel, RecordForm, StatusBadge, act } from "./shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isLive } from "@/pages/Home";
import { formatDate, slugify, uid } from "@/lib/utils";
import { useStore } from "@/store";

const words = () => ({ en: "", bn: "" });
/** Copies the English text into an empty Bangla field, so no page shows a gap. */
const fill = (o, ...keys) => {
  for (const k of keys) {
    o[k] ??= words();
    o[k].bn ||= o[k].en;
  }
};
const both = (key, label, extra) => [
  { key: `${key}.en`, label: `${label} (English)`, ...extra },
  { key: `${key}.bn`, label: `${label} (Bangla)`, ...extra },
];

function HomeText() {
  const { home, patchHome } = useStore();
  return (
    <Panel title="Top of the home page">
      <div className="max-w-4xl p-5">
        <RecordForm
          initial={home}
          label="Save home page"
          fields={[...both("line1", "Line 1"), ...both("line2", "Line 2"), ...both("line3", "Line 3"), ...both("intro", "Text under the heading", { type: "area" })]}
          check={(h) => {
            fill(h, "line1", "line2", "line3", "intro");
            if (!h.line1.en.trim()) return "Add the first line";
          }}
          onSave={(h) => {
            const r = patchHome(h);
            act(r, "Home page saved");
            return r;
          }}
        />
      </div>
    </Panel>
  );
}

const Banners = () => (
  <ListEditor
    embedded
    ordered
    list="banners"
    singular="Banner"
    intro="Wide banners on the home page. Set dates to start and stop them by themselves."
    blank={{ title: words(), text: words(), label: words(), link: "", image: null, active: true, start: "", end: "" }}
    columns={[
      ["Banner", (b) => <span className="block min-w-56">{b.title.en}</span>],
      ["Dates", (b) => <span className="whitespace-nowrap text-sm">{b.start || b.end ? `${b.start ? formatDate(b.start) : "Now"} to ${b.end ? formatDate(b.end) : "no end"}` : "Always"}</span>],
      ["Status", (b) => (b.active && !isLive(b) ? <StatusBadge status="scheduled or ended" /> : <On on={b.active} />)],
    ]}
    fields={[
      ...both("title", "Title"),
      ...both("text", "Text", { type: "area" }),
      ...both("label", "Button text"),
      { key: "link", label: "Button link", hint: "For example /offers. Leave empty for a WhatsApp button." },
      { key: "image", label: "Photo", type: "photo", hint: "At least 1600 px wide. Leave empty to use the easy-bike photo.", max: 2000 },
      { key: "start", label: "First day (optional)", type: "date" },
      { key: "end", label: "Last day (optional)", type: "date" },
      { key: "active", label: "Active", type: "switch" },
    ]}
    check={(b) => {
      fill(b, "title", "text", "label");
      if (!b.title.en.trim()) return "Add a title";
      if (b.link && !/^(\/|https:\/\/)/.test(b.link)) return "Start the link with / or https://";
      if (b.start && b.end && b.end < b.start) return "The last day is before the first day";
    }}
  />
);

function Sections({ get, set }) {
  const rows = get("body") ?? [];
  const change = (i, k, l, v) => set("body", rows.map((r, j) => (j === i ? { ...r, [k]: { ...r[k], [l]: v } } : r)));
  return (
    <div className="grid gap-4 sm:col-span-2">
      <p className="text-sm font-medium">Sections</p>
      {rows.map((r, i) => (
        <fieldset key={i} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
          {["en", "bn"].map((l) => (
            <div key={l} className="grid gap-2">
              <Input aria-label={`Section ${i + 1} heading (${l})`} placeholder={l === "en" ? "Heading in English" : "Heading in Bangla"} value={r.heading[l]} onChange={(e) => change(i, "heading", l, e.target.value)} />
              <Textarea aria-label={`Section ${i + 1} text (${l})`} placeholder={l === "en" ? "Text in English" : "Text in Bangla"} value={r.text[l]} onChange={(e) => change(i, "text", l, e.target.value)} />
            </div>
          ))}
          <Button variant="ghost" size="sm" className="justify-self-start px-0" onClick={() => set("body", rows.filter((_, j) => j !== i))}>
            <Icon icon={Trash2Icon} />
            Remove section
          </Button>
        </fieldset>
      ))}
      <Button variant="outline" size="sm" className="justify-self-start" onClick={() => set("body", [...rows, { heading: words(), text: words() }])}>
        <Icon icon={PlusIcon} />
        Add section
      </Button>
    </div>
  );
}

function Pages() {
  const { pages, saveIn } = useStore();
  const [item, setItem] = useState(null);
  const isNew = item && !pages.some((p) => p.id === item.id);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[70ch] text-sm text-muted-foreground">Policies and other text pages. “Needs approval” shows customers a note that the text is not final.</p>
        <Button onClick={() => setItem({ id: uid(), title: words(), body: [{ heading: words(), text: words() }], status: "hidden", seoTitle: words(), seoText: words(), fresh: true })}>
          <Icon icon={PlusIcon} />
          Add page
        </Button>
      </div>
      <Panel>
        <DataTable
          rows={pages}
          cols={[
            ["Page", (p) => p.title.en],
            ["Web address", (p) => <span className="text-sm text-muted-foreground">/policy/{p.id}</span>],
            ["Status", (p) => <StatusBadge status={{ review: "needs approval", published: "published", hidden: "hidden" }[p.status]} tone={p.status === "published" ? "good" : p.status === "review" ? "pending" : "default"} />],
            [
              "",
              (p) => (
                <span className="flex justify-end">
                  {p.status !== "hidden" && (
                    <Button asChild variant="ghost" size="icon" className="size-8">
                      <Link to={`/policy/${p.id}`} aria-label={`Open ${p.title.en}`}>
                        <Icon icon={ExternalLinkIcon} />
                      </Link>
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${p.title.en}`} onClick={() => setItem(p)}>
                    <Icon icon={PencilIcon} />
                  </Button>
                </span>
              ),
            ],
          ]}
        />
      </Panel>
      <Dialog open={!!item} onOpenChange={() => setItem(null)}>
        {item && (
          <DialogContent title={item.title.en || "New page"} className="max-w-4xl">
            <RecordForm
              initial={item}
              label="Save page"
              fields={[
                ...both("title", "Title"),
                {
                  key: "status",
                  label: "Status",
                  options: [
                    { value: "review", label: "Needs approval (visible with a note)" },
                    { value: "published", label: "Published" },
                    { value: "hidden", label: "Hidden" },
                  ],
                },
                { key: "body", render: ({ get, set }) => <Sections key="body" get={get} set={set} /> },
                ...both("seoTitle", "Search title"),
                ...both("seoText", "Search description"),
              ]}
              check={(p) => {
                fill(p, "title", "seoTitle", "seoText");
                p.body = p.body.filter((s) => s.heading.en.trim() || s.text.en.trim());
                p.body.forEach((s) => fill(s, "heading", "text"));
                if (!p.title.en.trim()) return "Add an English title";
                if (!p.body.length) return "Add at least one section";
                if (isNew) {
                  p.id = slugify(p.title.en);
                  delete p.fresh;
                  if (!p.id || pages.some((x) => x.id === p.id)) return "Another page uses this title";
                }
              }}
              onSave={(p) => {
                const r = saveIn("pages", p);
                if (act(r, "Page saved")) setItem(null);
                return r;
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

const Faqs = () => (
  <ListEditor
    embedded
    list="faqs"
    singular="Question"
    intro="Shown on the FAQ page. The shop assistant answers from this list too."
    blank={{ topic: { en: "Orders", bn: "অর্ডার" }, q: words(), a: words() }}
    columns={[
      ["Topic", (f) => <span className="whitespace-nowrap">{f.topic.en}</span>],
      ["Question", (f) => <span className="block min-w-64">{f.q.en}</span>],
    ]}
    fields={[...both("topic", "Topic"), ...both("q", "Question", { wide: true }), ...both("a", "Answer", { type: "area", wide: true })]}
    check={(f) => {
      fill(f, "topic", "q", "a");
      if (!f.topic.en || !f.q.en || !f.a.en) return "Add a topic, question and answer";
    }}
  />
);

const paths = [
  ["/", "Home"],
  ["/shop", "All products"],
  ["/offers", "Offers"],
  ["/brands", "Brands"],
  ["/emi", "EMI"],
  ["/support", "Warranty & support"],
  ["/branches", "Branches"],
  ["/about", "About"],
  ["/contact", "Contact"],
  ["/faq", "FAQ"],
];

function Seo() {
  const { seo, saveSeo } = useStore();
  const [item, setItem] = useState(null);
  return (
    <>
      <p className="mb-4 max-w-[70ch] text-sm text-muted-foreground">
        What search engines show for each page. Leave a page empty to use its own title. Products, categories and text pages have these fields in their own forms.
      </p>
      <Panel>
        <DataTable
          rows={paths.map(([path, name]) => ({ id: path, path, name, own: seo[path] }))}
          cols={[
            ["Page", (p) => p.name],
            ["Web address", (p) => <span className="text-sm text-muted-foreground">{p.path}</span>],
            ["Search title", (p) => p.own?.title?.en || <span className="text-muted-foreground">Automatic</span>],
            [
              "",
              (p) => (
                <span className="flex justify-end">
                  <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit SEO of ${p.name}`} onClick={() => setItem(p)}>
                    <Icon icon={PencilIcon} />
                  </Button>
                </span>
              ),
            ],
          ]}
        />
      </Panel>
      <Dialog open={!!item} onOpenChange={() => setItem(null)}>
        {item && (
          <DialogContent title={`Search result: ${item.name}`} className="max-w-3xl">
            <RecordForm
              initial={{ title: item.own?.title ?? words(), text: item.own?.text ?? words() }}
              label="Save"
              fields={[...both("title", "Title"), ...both("text", "Description", { type: "area", hint: "About 150 letters" })]}
              onSave={(v) => {
                fill(v, "title", "text");
                const r = saveSeo(item.path, v);
                if (act(r, "Saved")) setItem(null);
                return r;
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export default function Content() {
  const [params, setParams] = useSearchParams();
  return (
    <Page title="Content & SEO">
      <Tabs value={params.get("tab") ?? "home"} onValueChange={(tab) => setParams({ tab }, { replace: true })}>
        <TabsList>
          {[
            ["home", "Home page"],
            ["banners", "Banners"],
            ["pages", "Pages"],
            ["faqs", "FAQs"],
            ["seo", "SEO"],
          ].map(([v, l]) => (
            <TabsTrigger key={v} value={v}>
              {l}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="home">
          <HomeText />
        </TabsContent>
        <TabsContent value="banners">
          <Banners />
        </TabsContent>
        <TabsContent value="pages">
          <Pages />
        </TabsContent>
        <TabsContent value="faqs">
          <Faqs />
        </TabsContent>
        <TabsContent value="seo">
          <Seo />
        </TabsContent>
      </Tabs>
    </Page>
  );
}
