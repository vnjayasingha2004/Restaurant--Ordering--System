// Ownership: Member 1 (project owner) — UI/UX.
//
// The manager's screen: sales, dishes, menu sections, tables and the team. Changes go straight
// to the live menu and floor plan. Removing asks for a second tap.
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { formatLkr } from "../../lib/price";
import { describeFailure } from "../../services/api";
import {
  addCategory,
  addMenuItem,
  addTable,
  getAllCategories,
  getAllMenuItems,
  getTables,
  removeCategory,
  removeMenuItem,
  removeTable,
  setMenuItemAvailability,
  setTableMaintenance,
  updateCategory,
  updateMenuItem,
  updateTable,
} from "../../services/adminService";
import type {
  AdminCategory,
  AdminMenuItem,
  AdminTable,
  MealPeriodOrAllDay,
  MenuItemInput,
  SpiceLevelValue,
} from "../../types/admin";
import { SalesPanel } from "./SalesPanel";
import { TeamPanel } from "./TeamPanel";
import { previewCategories, previewMenuItems, previewTables } from "./teamPreview";
import { WorkGate } from "./WorkLayout";

type Mode = "live" | "preview";
type Tab = "sales" | "dishes" | "sections" | "tables" | "team";

const MEAL_LABEL: Record<MealPeriodOrAllDay, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  all_day: "All day",
};

const SPICE_LABEL: Record<SpiceLevelValue, string> = {
  none: "Not spicy",
  mild: "Mild",
  medium: "Medium",
  hot: "Hot",
  extra_hot: "Very hot",
};

const MAX_SEATS = 6;

function useTwoTap() {
  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(null), 4000);
    return () => window.clearTimeout(timer);
  }, [armed]);
  const ask = (id: string) => {
    if (armed === id) {
      setArmed(null);
      return true;
    }
    setArmed(id);
    return false;
  };
  return { armed, ask };
}

function useAdminData(mode: Mode) {
  const [dishes, setDishes] = useState<AdminMenuItem[]>(() => (mode === "preview" ? previewMenuItems() : []));
  const [sections, setSections] = useState<AdminCategory[]>(() => (mode === "preview" ? previewCategories() : []));
  const [tables, setTables] = useState<AdminTable[]>(() => (mode === "preview" ? previewTables() : []));
  const [loading, setLoading] = useState(mode !== "preview");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const load = useCallback(() => {
    if (mode === "preview") return Promise.resolve();
    return Promise.all([getAllMenuItems(), getAllCategories(), getTables()])
      .then(([freshDishes, freshSections, freshTables]) => {
        setDishes(freshDishes.filter((dish) => dish.isActive));
        setSections(freshSections);
        setTables(freshTables);
      })
      .catch((failure) => setError(describeFailure(failure).message))
      .finally(() => setLoading(false));
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(null), 3000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const run = async (done: string, call: () => Promise<unknown>, preview: () => void) => {
    setError(null);
    if (mode === "preview") {
      preview();
      setSaved(done);
      return true;
    }
    try {
      await call();
      setSaved(done);
      await load();
      return true;
    } catch (failure) {
      setError(describeFailure(failure).message);
      return false;
    }
  };

  return { dishes, setDishes, sections, setSections, tables, setTables, loading, error, saved, run };
}

type Data = ReturnType<typeof useAdminData>;

const emptyDish = (categoryId: string): MenuItemInput => ({
  name: "",
  description: "",
  categoryId,
  price: 0,
  mealPeriod: "dinner",
  spiceLevel: "medium",
});

function DishForm({ start, sections, submitLabel, onSave, onCancel }: {
  start: MenuItemInput;
  sections: AdminCategory[];
  submitLabel: string;
  onSave: (input: MenuItemInput) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof MenuItemInput>(key: K, value: MenuItemInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const ok = await onSave({ ...form, name: form.name.trim(), description: form.description?.trim() || undefined });
    setBusy(false);
    if (ok && !onCancel) setForm(emptyDish(form.categoryId));
  };

  return (
    <form className="admin-form" onSubmit={submit}>
      <label className="admin-field admin-field--wide">
        <span className="label">Name</span>
        <input required minLength={2} maxLength={120} value={form.name} onChange={(event) => set("name", event.target.value)} />
      </label>
      <label className="admin-field">
        <span className="label">Section</span>
        <select required value={form.categoryId} onChange={(event) => set("categoryId", event.target.value)}>
          <option value="" disabled>
            Choose…
          </option>
          {sections.map((section) => (
            <option key={section._id} value={section._id}>
              {section.name}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        <span className="label">Price (Rs.)</span>
        <input
          required
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={form.price || ""}
          onChange={(event) => set("price", Number(event.target.value))}
        />
      </label>
      <label className="admin-field">
        <span className="label">Served</span>
        <select value={form.mealPeriod} onChange={(event) => set("mealPeriod", event.target.value as MealPeriodOrAllDay)}>
          {Object.entries(MEAL_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        <span className="label">Heat</span>
        <select value={form.spiceLevel} onChange={(event) => set("spiceLevel", event.target.value as SpiceLevelValue)}>
          {Object.entries(SPICE_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-field admin-field--wide">
        <span className="label">Description (optional)</span>
        <textarea rows={2} maxLength={1000} value={form.description ?? ""} onChange={(event) => set("description", event.target.value)} />
      </label>
      <div className="admin-form__actions">
        <button type="submit" className="button" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function Dishes({ data }: { data: Data }) {
  const { dishes, setDishes, sections, run } = data;
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { armed, ask } = useTwoTap();
  const sectionOf = (id: string) => sections.find((section) => section._id === id);

  const add = (input: MenuItemInput) =>
    run(
      `${input.name} added`,
      () => addMenuItem(input),
      () => {
        const section = sectionOf(input.categoryId);
        const itemId = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        setDishes((current) => [
          ...current,
          {
            ...input,
            _id: itemId,
            itemId,
            categoryId: section ? { _id: section._id, name: section.name, slug: section.slug } : null,
            isAvailable: true,
            isActive: true,
          },
        ]);
      },
    ).then((ok) => {
      if (ok) setAdding(false);
      return ok;
    });

  const save = (dish: AdminMenuItem, input: MenuItemInput) =>
    run(
      `${input.name} saved`,
      () => updateMenuItem(dish.itemId, input),
      () => {
        const section = sectionOf(input.categoryId);
        setDishes((current) =>
          current.map((item) =>
            item._id === dish._id
              ? { ...item, ...input, categoryId: section ? { _id: section._id, name: section.name, slug: section.slug } : null }
              : item,
          ),
        );
      },
    ).then((ok) => {
      if (ok) setEditing(null);
      return ok;
    });

  const toggle = (dish: AdminMenuItem) =>
    run(
      dish.isAvailable ? `${dish.name} marked sold out` : `${dish.name} is back on`,
      () => setMenuItemAvailability(dish.itemId, !dish.isAvailable),
      () => setDishes((current) => current.map((item) => (item._id === dish._id ? { ...item, isAvailable: !item.isAvailable } : item))),
    );

  const remove = (dish: AdminMenuItem) => {
    if (!ask(dish._id)) return;
    run(
      `${dish.name} removed`,
      () => removeMenuItem(dish.itemId),
      () => setDishes((current) => current.filter((item) => item._id !== dish._id)),
    );
  };

  const groups = [
    ...sections.map((section) => ({ id: section._id, name: section.name, items: dishes.filter((dish) => dish.categoryId?._id === section._id) })),
    { id: "none", name: "No section", items: dishes.filter((dish) => !dish.categoryId) },
  ].filter((group) => group.items.length > 0);

  return (
    <div className="admin-panel">
      <div className="admin-panel__head">
        <p className="admin-panel__intro">
          {dishes.length} dishes. “Mark sold out” hides a dish from ordering for now; “Remove” takes it off the menu.
        </p>
        {!adding && (
          <button type="button" className="button" onClick={() => setAdding(true)} disabled={sections.length === 0}>
            Add a dish
          </button>
        )}
      </div>

      {adding && (
        <section className="admin-card" aria-label="New dish">
          <h2 className="admin-card__title">New dish</h2>
          <DishForm
            start={emptyDish(sections[0]?._id ?? "")}
            sections={sections}
            submitLabel="Add to the menu"
            onSave={add}
            onCancel={() => setAdding(false)}
          />
        </section>
      )}

      {groups.map((group) => (
        <section key={group.id} className="admin-group" aria-labelledby={`group-${group.id}`}>
          <h2 id={`group-${group.id}`} className="label admin-group__title">
            {group.name}
          </h2>
          <ul className="admin-list" role="list">
            {group.items.map((dish) =>
              editing === dish._id ? (
                <li key={dish._id} className="admin-card">
                  <DishForm
                    start={{
                      name: dish.name,
                      description: dish.description ?? "",
                      categoryId: dish.categoryId?._id ?? "",
                      price: dish.price,
                      mealPeriod: dish.mealPeriod,
                      spiceLevel: dish.spiceLevel ?? "none",
                    }}
                    sections={sections}
                    submitLabel="Save"
                    onSave={(input) => save(dish, input)}
                    onCancel={() => setEditing(null)}
                  />
                </li>
              ) : (
                <li key={dish._id} className="admin-row" data-off={dish.isAvailable ? undefined : "true"}>
                  <div className="admin-row__main">
                    <p className="admin-row__name">
                      {dish.name}
                      {!dish.isAvailable && <span className="admin-tag">Sold out</span>}
                    </p>
                    <p className="admin-row__meta">
                      <span className="numerals">{formatLkr(dish.price)}</span> · {MEAL_LABEL[dish.mealPeriod]}
                      {dish.spiceLevel && dish.spiceLevel !== "none" ? ` · ${SPICE_LABEL[dish.spiceLevel]}` : ""}
                    </p>
                  </div>
                  <div className="admin-row__actions">
                    <button type="button" className="button button--ghost" onClick={() => toggle(dish)}>
                      {dish.isAvailable ? "Mark sold out" : "Back on"}
                    </button>
                    <button type="button" className="button button--ghost" onClick={() => setEditing(dish._id)}>
                      Edit
                    </button>
                    <button type="button" className="button button--ghost admin-row__remove" onClick={() => remove(dish)}>
                      {armed === dish._id ? "Tap again" : "Remove"}
                    </button>
                  </div>
                </li>
              ),
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Sections({ data }: { data: Data }) {
  const { sections, setSections, dishes, run } = data;
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const { armed, ask } = useTwoTap();

  const add = async (event: FormEvent) => {
    event.preventDefault();
    const clean = name.trim();
    const ok = await run(
      `${clean} added`,
      () => addCategory(clean),
      () => setSections((current) => [...current, { _id: `c-${Date.now()}`, name: clean, slug: clean.toLowerCase(), isActive: true }]),
    );
    if (ok) setName("");
  };

  const rename = async (event: FormEvent) => {
    event.preventDefault();
    if (!renaming) return;
    const clean = renaming.name.trim();
    const ok = await run(
      "Name saved",
      () => updateCategory(renaming.id, { name: clean }),
      () => setSections((current) => current.map((section) => (section._id === renaming.id ? { ...section, name: clean } : section))),
    );
    if (ok) setRenaming(null);
  };

  const toggle = (section: AdminCategory) =>
    run(
      section.isActive ? `${section.name} hidden from the menu` : `${section.name} shown on the menu`,
      () => updateCategory(section._id, { isActive: !section.isActive }),
      () => setSections((current) => current.map((item) => (item._id === section._id ? { ...item, isActive: !item.isActive } : item))),
    );

  const remove = (section: AdminCategory) => {
    if (!ask(section._id)) return;
    run(
      `${section.name} removed`,
      () => removeCategory(section._id),
      () => setSections((current) => current.filter((item) => item._id !== section._id)),
    );
  };

  return (
    <div className="admin-panel">
      <p className="admin-panel__intro">
        Sections are the headings on the menu page. A section can only be removed once it has no dishes in it.
      </p>

      <form className="admin-inline" onSubmit={add}>
        <label className="admin-field">
          <span className="label">New section</span>
          <input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <button type="submit" className="button">
          Add
        </button>
      </form>

      <ul className="admin-list" role="list">
        {sections.map((section) => {
          const count = dishes.filter((dish) => dish.categoryId?._id === section._id).length;
          return (
            <li key={section._id} className="admin-row" data-off={section.isActive ? undefined : "true"}>
              {renaming?.id === section._id ? (
                <form className="admin-inline" onSubmit={rename}>
                  <label className="admin-field">
                    <span className="visually-hidden">Section name</span>
                    <input
                      required
                      minLength={2}
                      maxLength={80}
                      value={renaming.name}
                      onChange={(event) => setRenaming({ id: section._id, name: event.target.value })}
                    />
                  </label>
                  <button type="submit" className="button">
                    Save
                  </button>
                  <button type="button" className="button button--ghost" onClick={() => setRenaming(null)}>
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <div className="admin-row__main">
                    <p className="admin-row__name">
                      {section.name}
                      {!section.isActive && <span className="admin-tag">Hidden</span>}
                    </p>
                    <p className="admin-row__meta">{count === 1 ? "1 dish" : `${count} dishes`}</p>
                  </div>
                  <div className="admin-row__actions">
                    <button type="button" className="button button--ghost" onClick={() => toggle(section)}>
                      {section.isActive ? "Hide" : "Show"}
                    </button>
                    <button type="button" className="button button--ghost" onClick={() => setRenaming({ id: section._id, name: section.name })}>
                      Rename
                    </button>
                    {count === 0 && (
                      <button type="button" className="button button--ghost admin-row__remove" onClick={() => remove(section)}>
                        {armed === section._id ? "Tap again" : "Remove"}
                      </button>
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Tables({ data }: { data: Data }) {
  const { tables, setTables, run } = data;
  const [number, setNumber] = useState("");
  const [seats, setSeats] = useState(2);
  const { armed, ask } = useTwoTap();

  const add = async (event: FormEvent) => {
    event.preventDefault();
    const clean = number.trim().toUpperCase();
    const ok = await run(
      `Table ${clean} added`,
      () => addTable(clean, seats),
      () =>
        setTables((current) => [
          ...current,
          { _id: `t-${Date.now()}`, tableNumber: clean, capacity: seats, isActive: true, operationalStatus: "available" },
        ]),
    );
    if (ok) setNumber("");
  };

  const changeSeats = (table: AdminTable, capacity: number) =>
    run(
      `Table ${table.tableNumber} now seats ${capacity}`,
      () => updateTable(table._id, { capacity }),
      () => setTables((current) => current.map((item) => (item._id === table._id ? { ...item, capacity } : item))),
    );

  const toggleRepair = (table: AdminTable) => {
    const off = table.operationalStatus !== "maintenance";
    return run(
      off ? `Table ${table.tableNumber} taken out of use` : `Table ${table.tableNumber} back in use`,
      () => setTableMaintenance(table._id, off),
      () =>
        setTables((current) =>
          current.map((item) => (item._id === table._id ? { ...item, operationalStatus: off ? "maintenance" : "available" } : item)),
        ),
    );
  };

  const remove = (table: AdminTable) => {
    if (!ask(table._id)) return;
    run(
      `Table ${table.tableNumber} removed`,
      () => removeTable(table._id),
      () => setTables((current) => current.filter((item) => item._id !== table._id)),
    );
  };

  const shown = tables.filter((table) => table.isActive);

  return (
    <div className="admin-panel">
      <p className="admin-panel__intro">
        Tables guests can book. “Out of use” keeps a table off the booking page until it is fixed. A table can't seat more
        than {MAX_SEATS}.
      </p>

      <form className="admin-inline" onSubmit={add}>
        <label className="admin-field">
          <span className="label">Table number</span>
          <input required maxLength={20} placeholder="T10" value={number} onChange={(event) => setNumber(event.target.value)} />
        </label>
        <label className="admin-field">
          <span className="label">Seats</span>
          <select value={seats} onChange={(event) => setSeats(Number(event.target.value))}>
            {Array.from({ length: MAX_SEATS }, (_, index) => index + 1).map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="button">
          Add table
        </button>
      </form>

      <ul className="admin-list" role="list">
        {shown.map((table) => (
          <li key={table._id} className="admin-row" data-off={table.operationalStatus === "maintenance" ? "true" : undefined}>
            <div className="admin-row__main">
              <p className="admin-row__name numerals">
                Table {table.tableNumber}
                {table.operationalStatus === "maintenance" && <span className="admin-tag">Out of use</span>}
              </p>
            </div>
            <div className="admin-row__actions">
              <label className="admin-field admin-field--small">
                <span className="visually-hidden">Seats at table {table.tableNumber}</span>
                <select value={table.capacity} onChange={(event) => changeSeats(table, Number(event.target.value))}>
                  {Array.from({ length: MAX_SEATS }, (_, index) => index + 1).map((count) => (
                    <option key={count} value={count}>
                      {count === 1 ? "1 seat" : `${count} seats`}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="button button--ghost"
                disabled={table.operationalStatus === "occupied" || table.operationalStatus === "cleaning"}
                onClick={() => toggleRepair(table)}
              >
                {table.operationalStatus === "maintenance" ? "Back in use" : "Out of use"}
              </button>
              <button type="button" className="button button--ghost admin-row__remove" onClick={() => remove(table)}>
                {armed === table._id ? "Tap again" : "Remove"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const TABS: { id: Tab; label: string }[] = [
  { id: "sales", label: "Sales" },
  { id: "dishes", label: "Dishes" },
  { id: "sections", label: "Menu sections" },
  { id: "tables", label: "Tables" },
  { id: "team", label: "Team" },
];

function Manage({ mode }: { mode: Mode }) {
  const data = useAdminData(mode);
  const [tab, setTab] = useState<Tab>("sales");

  return (
    <div className="admin">
      <title>Manage the restaurant</title>
      <div className="kitchen-board__top">
        <div>
          <h1 className="kitchen-board__title">Manage</h1>
          {mode === "preview" && <p className="kitchen-board__live label">Preview: changes aren't saved</p>}
        </div>
        <div className="kitchen-board__filters" role="group" aria-label="Show">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="kitchen-board__filter"
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {data.error && (
        <p className="work-error" role="alert">
          {data.error}
        </p>
      )}
      {tab !== "sales" && tab !== "team" && (
        <p className="admin__saved" role="status">
          {data.saved}
        </p>
      )}

      {tab === "sales" ? (
        <SalesPanel mode={mode} />
      ) : tab === "team" ? (
        <TeamPanel mode={mode} />
      ) : data.loading ? (
        <p className="work-empty">Loading…</p>
      ) : tab === "dishes" ? (
        <Dishes data={data} />
      ) : tab === "sections" ? (
        <Sections data={data} />
      ) : (
        <Tables data={data} />
      )}
    </div>
  );
}

export function AdminPage() {
  return (
    <WorkGate roles={["admin"]} title="Manage the restaurant">
      {(mode) => <Manage mode={mode} />}
    </WorkGate>
  );
}
