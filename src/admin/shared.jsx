import { useState } from "react";
import { toast } from "sonner";
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Switch } from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Badge, Table, Td, Th } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { can } from "@/data/access";
import { cn, readPhoto, uid } from "@/lib/utils";
import { useStore } from "@/store";

export const useCan = () => {
  const s = useStore();
  return (permission) => can(s, permission);
};

/** Shows what the store answered. Returns true when the change was saved. */
export function act(result, message) {
  if (result?.error) {
    toast.error(result.error);
    return false;
  }
  if (message) toast.success(message);
  return true;
}

export const orderTone = (status) =>
  ({ pending: "pending", delivered: "good", completed: "good", cancelled: "bad", returned: "bad", return_requested: "bad" })[status] ?? "info";
export const payTone = (status) => ({ paid: "good", refunded: "bad", partially_refunded: "bad", partial: "info" })[status] ?? "default";
export const requestTone = (s) =>
  ["approved", "resolved", "converted", "completed"].includes(s)
    ? "good"
    : ["rejected", "declined", "cancelled"].includes(s)
      ? "bad"
      : ["new", "submitted", "pending"].includes(s)
        ? "pending"
        : "info";
export const StatusBadge = ({ status, tone, className }) => (
  <Badge tone={tone} className={className}>
    {status[0].toUpperCase() + status.slice(1)}
  </Badge>
);

export const Page = ({ title, intro, actions, children }) => (
  <div className="mx-auto max-w-[100rem] p-4 sm:p-6 lg:p-8">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="text-2xl font-normal tracking-tight lg:text-3xl">{title}</h1>
        {intro && <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">{intro}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
    {children}
  </div>
);
export const Panel = ({ title, action, className, children }) => (
  <section className={cn("min-w-0 rounded-xl border bg-card", className)}>
    {title && (
      <header className="flex min-h-14 items-center justify-between gap-3 border-b px-5 py-2.5">
        <h2 className="text-base">{title}</h2>
        {action}
      </header>
    )}
    {children}
  </section>
);
export const Empty = ({ children }) => <p className="px-5 py-14 text-center text-sm text-muted-foreground">{children}</p>;
export const Filters = ({ children }) => <div className="mb-4 flex flex-wrap items-center gap-2.5">{children}</div>;

/** A filter list with an "all" choice first. */
export const Pick = ({ label, all, value, onChange, options, className }) => (
  <Select
    aria-label={label}
    className={cn("h-10 w-auto min-w-40 text-sm", className)}
    value={value || "all"}
    onValueChange={(v) => onChange(v === "all" ? "" : v)}
    options={[{ value: "all", label: all }, ...options]}
  />
);
export const Search = ({ value, onChange, placeholder }) => (
  <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} aria-label={placeholder} placeholder={placeholder} className="h-10 max-w-sm text-sm" />
);

/** A plain list of facts. */
export const Facts = ({ rows }) => (
  <dl className="grid gap-2 text-sm">
    {rows
      .filter(([, v]) => v)
      .map(([k, v]) => (
        <div key={k} className="grid grid-cols-[8rem_1fr] gap-4">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
  </dl>
);

/** Upload, preview and remove one photo. */
export function PhotoInput({ label = "Photo", hint = "JPG, PNG or WebP", value, onChange, max = 1200, className }) {
  const [error, setError] = useState("");
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Field label={label} hint={hint} error={error}>
        <Input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="h-auto py-2 text-sm"
          onChange={async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            e.target.value = "";
            setError("");
            try {
              onChange(await readPhoto(file, max));
            } catch {
              setError("That file is not an image we can read");
            }
          }}
        />
      </Field>
      {value && (
        <span className="relative w-fit">
          <img src={value} alt="" className="max-h-36 rounded-lg border bg-muted object-contain" />
          <Button size="icon" variant="outline" className="absolute right-1 top-1 size-8" aria-label="Remove photo" onClick={() => onChange(null)}>
            <Icon icon={XIcon} />
          </Button>
        </span>
      )}
    </div>
  );
}

export const On = ({ on }) => <StatusBadge status={on ? "active" : "off"} tone={on ? "good" : "default"} />;
export const Mover = ({ list, item, peers }) => {
  const moveIn = useStore((s) => s.moveIn);
  const i = peers.indexOf(item.id);
  return (
    <>
      <Button variant="ghost" size="icon" className="size-8" disabled={i === 0} aria-label="Move up" onClick={() => act(moveIn(list, item.id, -1, peers))}>
        <Icon icon={ArrowUpIcon} />
      </Button>
      <Button variant="ghost" size="icon" className="size-8" disabled={i === peers.length - 1} aria-label="Move down" onClick={() => act(moveIn(list, item.id, 1, peers))}>
        <Icon icon={ArrowDownIcon} />
      </Button>
    </>
  );
};

/** One field of a record form. `get` and `set` take a dotted path such as "name.en". */
export function FormField({ field: { key, label, type, options, wide, hint, render }, get, set, item }) {
  const className = wide ? "sm:col-span-2" : "";
  const value = get(key);
  if (render) return render({ get, set, item });
  if (type === "switch")
    return (
      <label className={cn("flex items-center gap-3 self-center", className)}>
        <Switch checked={!!value} onCheckedChange={(v) => set(key, v)} />
        {label}
      </label>
    );
  if (type === "photo") return <PhotoInput label={label} hint={hint} value={value} onChange={(v) => set(key, v)} className={className} />;
  if (type === "many")
    return (
      <fieldset className={cn("grid gap-2", className)}>
        <legend className="mb-1 text-sm font-medium">{label}</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {options.map((o) => (
            <label key={o.value} className="flex items-center gap-2">
              <Checkbox
                className="size-4"
                checked={value?.includes(o.value)}
                onCheckedChange={(on) => set(key, on ? [...(value ?? []), o.value] : value.filter((x) => x !== o.value))}
              />
              {o.label}
            </label>
          ))}
        </div>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </fieldset>
    );
  return (
    <Field label={label} hint={hint} className={className}>
      {options ? (
        <Select value={value || "none"} onValueChange={(v) => set(key, v === "none" ? null : v)} options={options} />
      ) : type === "area" ? (
        <Textarea value={value ?? ""} onChange={(e) => set(key, e.target.value)} />
      ) : (
        <Input
          type={type ?? "text"}
          value={value ?? ""}
          onChange={(e) => set(key, type === "number" ? (e.target.value === "" ? null : +e.target.value) : e.target.value)}
        />
      )}
    </Field>
  );
}

/** Edits a copy of a record. `check` returns a message when something is wrong. */
export function RecordForm({ initial, fields, check, onSave, label }) {
  const [item, setItem] = useState(() => structuredClone(initial));
  const [error, setError] = useState("");
  const get = (path) => path.split(".").reduce((o, k) => o?.[k], item);
  const set = (path, v) => {
    setError("");
    setItem((s) => {
      const n = structuredClone(s);
      const keys = path.split(".");
      const last = keys.pop();
      keys.reduce((o, k) => (o[k] ??= {}), n)[last] = v;
      return n;
    });
  };
  return (
    <form
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const next = structuredClone(item);
        const problem = check?.(next) || onSave(next)?.error;
        if (problem) setError(problem);
      }}
    >
      {fields.map((f) => (
        <FormField key={f.key} field={f} get={get} set={set} item={item} />
      ))}
      {error && (
        <p role="alert" className="text-destructive sm:col-span-2">
          {error}
        </p>
      )}
      <Button type="submit" className="sm:col-span-2">
        {label}
      </Button>
    </form>
  );
}

/** List, add, edit, order and delete the records of a simple list in the store. */
export function ListEditor({ list, title, intro, singular, columns, blank, fields, check, ordered, filter, embedded }) {
  const store = useStore();
  const [item, setItem] = useState(null);
  const rows = store[list].filter(filter ?? (() => true));
  if (ordered) rows.sort((a, b) => a.order - b.order);
  const add = (
    <Button onClick={() => setItem({ id: uid(), ...(ordered ? { order: rows.length + 1 } : {}), ...structuredClone(blank) })}>
      <Icon icon={PlusIcon} />
      Add {singular.toLowerCase()}
    </Button>
  );
  const body = (
    <>
      <Panel>
        {rows.length ? (
          <Table>
            <thead>
              <tr>
                {columns.map(([h]) => (
                  <Th key={h}>{h}</Th>
                ))}
                <Th />
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id} className="hover:bg-muted/60">
                  {columns.map(([h, show]) => (
                    <Td key={h}>{show(x)}</Td>
                  ))}
                  <Td>
                    <div className="flex justify-end">
                      {ordered && <Mover list={list} item={x} peers={rows.map((r) => r.id)} />}
                      <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${singular.toLowerCase()}`} onClick={() => setItem(x)}>
                        <Icon icon={PencilIcon} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={`Delete ${singular.toLowerCase()}`}
                        onClick={() => {
                          if (act(store.removeFrom(list, x.id)))
                            toast(`${singular} deleted`, { action: { label: "Undo", onClick: () => act(store.saveIn(list, x), "Restored") } });
                        }}
                      >
                        <Icon icon={Trash2Icon} />
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>Nothing here yet.</Empty>
        )}
      </Panel>
      <Dialog open={!!item} onOpenChange={() => setItem(null)}>
        {item && (
          <DialogContent title={singular} className="max-w-3xl">
            <RecordForm
              initial={item}
              fields={fields}
              label={`Save ${singular.toLowerCase()}`}
              check={(x) => check?.(x, store[list])}
              onSave={(x) => {
                const r = store.saveIn(list, x);
                if (act(r, `${singular} saved`)) setItem(null);
                return r;
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
  if (embedded)
    return (
      <>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-[70ch] text-sm text-muted-foreground">{intro}</p>
          {add}
        </div>
        {body}
      </>
    );
  return (
    <Page title={title} intro={intro} actions={add}>
      {body}
    </Page>
  );
}

/** A small table of rows with an optional CSV button. `cols`: [heading, value, align right?] */
export const DataTable = ({ rows, cols, empty = "Nothing in this period." }) =>
  rows.length ? (
    <Table>
      <thead>
        <tr>
          {cols.map(([h, , right]) => (
            <Th key={h} className={right ? "text-right" : ""}>
              {h}
            </Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.id ?? r.no ?? i} className="hover:bg-muted/60">
            {cols.map(([h, show, right]) => (
              <Td key={h} className={cn(right && "text-right tabular-nums")}>
                {show(r)}
              </Td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  ) : (
    <Empty>{empty}</Empty>
  );
