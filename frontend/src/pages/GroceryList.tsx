import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Minus, Trash2, ArrowRight, Save } from "lucide-react";
import {
  api,
  actions,
  useAppDispatch,
  useAppSelector,
  errorMessage,
} from "../state";
import {
  useCatalog,
  PageTitle,
  Loading,
  Failure,
  Empty,
  BrowseLink,
  LocalitySelect,
} from "../ui";
import {
  money,
  expiryStatus,
  validExpiryDate,
  EXPIRY_MIN,
  EXPIRY_MAX,
  type Product,
} from "../types";
// Keeps the typed text while it is empty or mid-edit, so clearing the field
// does not snap it back to 1. Whole numbers are committed as they are typed.
export function QuantityInput({
  label,
  quantity,
  onChange,
}: {
  label: string;
  quantity: number;
  onChange: (quantity: number) => void;
}) {
  const [text, setText] = useState(String(quantity));
  useEffect(() => setText(String(quantity)), [quantity]);
  return (
    <input
      aria-label={label}
      type="number"
      min={1}
      max={999}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== "" && Number.isInteger(n) && n >= 1) onChange(n);
      }}
      onBlur={() => setText(String(quantity))}
    />
  );
}
export default function GroceryList() {
  const { data, isLoading, error } = useCatalog();
  const draft = useAppSelector((s) => s.draft);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { data: account } = api.useMeQuery();
  const [saveList, { isLoading: saving }] = api.useSaveListMutation();
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const [alternative, setAlternative] = useState<Product | null>(null);
  if (isLoading) return <Loading />;
  if (error) return <Failure error={error} />;
  if (!data) return null;
  const expiryTones = draft.items.map((l) => expiryStatus(l.expiryDate)?.tone);
  const expiredCount = expiryTones.filter((t) => t === "expired").length;
  const soonCount = expiryTones.filter((t) => t === "soon").length;
  const validExpiry = draft.items.every((l) => validExpiryDate(l.expiryDate));
  const validBudget =
    draft.budget === null ||
    (Number.isSafeInteger(draft.budget) &&
      draft.budget >= 0 &&
      draft.budget <= 1000000000);
  function newList() {
    dispatch(
      actions.load({
        name: "My weekly essentials",
        locality: draft.locality,
        budget: null,
        items: [],
      }),
    );
    setNotice("");
    setFailure("");
    setAlternative(null);
  }
  async function save(asNew = false) {
    if (!account?.user) {
      navigate("/login?next=/list");
      return;
    }
    try {
      const saved = await saveList(
        asNew ? { ...draft, id: undefined } : draft,
      ).unwrap();
      dispatch(actions.load({ ...draft, id: saved.list.id }));
      setNotice("Your grocery list is saved.");
      setFailure("");
    } catch (e) {
      setFailure(errorMessage(e));
    }
  }
  return (
    <>
      <PageTitle eyebrow="A LITTLE PLANNING" title="Your grocery list.">
        <div className="page-title-actions">
          <button className="button" onClick={newList}>
            New grocery list
          </button>
          <BrowseLink />
        </div>
      </PageTitle>
      <div className="notice sample">
        Exact brands and pack sizes stay fixed. Alternatives are used only when
        you choose them.
      </div>
      <div className="list-layout">
        <section className="panel">
          <div className="form-row">
            <label>
              List name
              <input
                maxLength={100}
                required
                value={draft.name}
                onChange={(e) =>
                  dispatch(actions.settings({ name: e.target.value }))
                }
              />
            </label>
            <label>
              Locality
              <LocalitySelect
                value={draft.locality}
                onChange={(locality) =>
                  dispatch(actions.settings({ locality }))
                }
              />
            </label>
            <label>
              Budget in rupees (optional)
              <input
                type="number"
                min="0"
                max="10000000"
                step="0.01"
                value={draft.budget === null ? "" : draft.budget / 100}
                onChange={(e) =>
                  dispatch(
                    actions.settings({
                      budget:
                        e.target.value === ""
                          ? null
                          : Math.round(Number(e.target.value) * 100),
                    }),
                  )
                }
              />
            </label>
          </div>
          {draft.items.length ? (
            <div className="list-rows">
              {draft.items.map((line) => {
                const p = data.products.find((p) => p.id === line.productId);
                const expiry = expiryStatus(line.expiryDate);
                return (
                  <article
                    className={`list-row${expiry ? ` ${expiry.tone}` : ""}`}
                    key={line.productId}
                  >
                    {p ? (
                      <>
                        <img width="70" height="70" src={p.imageUrl} alt="" />
                        <div className="list-product">
                          <span>{p.brand}</span>
                          <h3>{p.name}</h3>
                          <small>
                            {p.packSize} · MRP {money(p.mrp)}
                          </small>
                          <button
                            className="text-button"
                            onClick={() => setAlternative(p)}
                          >
                            View alternatives
                          </button>
                        </div>
                      </>
                    ) : (
                      <p>Product unavailable (#{line.productId})</p>
                    )}
                    <div className="list-expiry">
                      <label>
                        Expiry date (optional)
                        <input
                          type="date"
                          aria-label={`Expiry date for ${p?.name}`}
                          min={EXPIRY_MIN}
                          max={EXPIRY_MAX}
                          aria-invalid={!validExpiryDate(line.expiryDate)}
                          value={line.expiryDate ?? ""}
                          onChange={(e) =>
                            dispatch(
                              actions.expiry({
                                productId: line.productId,
                                expiryDate: e.target.value || null,
                              }),
                            )
                          }
                        />
                      </label>
                      {expiry ? (
                        <span className={`expiry-badge ${expiry.tone}`}>
                          {expiry.label}
                        </span>
                      ) : null}
                    </div>
                    <div className="quantity">
                      <button
                        aria-label={`Decrease ${p?.name}`}
                        disabled={line.quantity <= 1}
                        onClick={() =>
                          dispatch(
                            actions.quantity({
                              ...line,
                              quantity: line.quantity - 1,
                            }),
                          )
                        }
                      >
                        <Minus size={14} />
                      </button>
                      <QuantityInput
                        label={`Quantity for ${p?.name}`}
                        quantity={line.quantity}
                        onChange={(quantity) =>
                          dispatch(actions.quantity({ ...line, quantity }))
                        }
                      />
                      <button
                        aria-label={`Increase ${p?.name}`}
                        disabled={line.quantity >= 999}
                        onClick={() =>
                          dispatch(
                            actions.quantity({
                              ...line,
                              quantity: line.quantity + 1,
                            }),
                          )
                        }
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <button
                      className="icon-button"
                      aria-label={`Remove ${p?.name}`}
                      onClick={() => dispatch(actions.remove(line.productId))}
                    >
                      <Trash2 size={17} />
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty title="Your next good shop starts here.">
              <p>Add rice, milk, or anything on your everyday list.</p>
              <BrowseLink />
            </Empty>
          )}
        </section>
        <aside className="panel list-summary">
          <p className="eyebrow">READY WHEN YOU ARE</p>
          <h2>Let’s find your basket.</h2>
          <p>
            {draft.items.length} products ·{" "}
            {draft.items.reduce((s, l) => s + l.quantity, 0)} packs
          </p>
          <p>We’ll check the full list, stock, and every store’s fees.</p>
          {expiredCount || soonCount ? (
            <p className="notice warning" role="status">
              {[
                expiredCount ? `${expiredCount} expired` : "",
                soonCount ? `${soonCount} expiring soon` : "",
              ]
                .filter(Boolean)
                .join(" · ")}
              . Use these first or replace them.
            </p>
          ) : null}
          {notice ? (
            <p className="notice success" role="status">
              {notice}
            </p>
          ) : null}
          {failure ? (
            <p className="notice error" role="alert">
              {failure}
            </p>
          ) : null}
          {!validBudget ? (
            <p role="alert" className="notice error">
              Enter a budget between ₹0 and ₹1,00,00,000.
            </p>
          ) : null}
          {!validExpiry ? (
            <p role="alert" className="notice error">
              Enter expiry dates between 1 Jan 2000 and 31 Dec 2099, or leave
              them empty.
            </p>
          ) : null}
          <button
            className="button primary full"
            disabled={
              !draft.items.length ||
              !draft.name.trim() ||
              !validBudget ||
              !validExpiry
            }
            onClick={() => navigate("/compare")}
          >
            Compare my basket <ArrowRight size={16} />
          </button>
          <button
            className="button full"
            disabled={
              !draft.items.length ||
              !draft.name.trim() ||
              saving ||
              !validBudget ||
              !validExpiry
            }
            onClick={() => void save()}
          >
            <Save size={16} />
            {saving ? "Saving…" : "Save grocery list"}
          </button>
          {draft.id ? (
            <button
              className="button full"
              disabled={
                !draft.items.length ||
                !draft.name.trim() ||
                saving ||
                !validBudget ||
                !validExpiry
              }
              onClick={() => void save(true)}
            >
              Save as new list
            </button>
          ) : null}
          <Link className="text-button" to="/history">
            Open a saved list
          </Link>
        </aside>
      </div>
      {alternative ? (
        <section
          className="panel alternative-panel"
          aria-label="Product alternatives"
        >
          <h2>Alternatives to {alternative.name}</h2>
          <p>
            Accepting a replacement changes your selected brand. Comparisons
            will use the new product.
          </p>
          {data.products
            .filter(
              (p) =>
                p.name === alternative.name &&
                p.packSize === alternative.packSize &&
                p.id !== alternative.id,
            )
            .map((p) => (
              <div className="alternative-row" key={p.id}>
                <span>
                  {p.brand} · {p.name} · {p.packSize}
                </span>
                <button
                  onClick={() => {
                    const qty =
                      draft.items.find((i) => i.productId === alternative.id)
                        ?.quantity ?? 1;
                    const existing =
                      draft.items.find((i) => i.productId === p.id)?.quantity ??
                      0;
                    dispatch(
                      actions.load({
                        ...draft,
                        items: [
                          ...draft.items.filter(
                            (i) =>
                              i.productId !== alternative.id &&
                              i.productId !== p.id,
                          ),
                          {
                            productId: p.id,
                            quantity: Math.min(999, qty + existing),
                          },
                        ],
                      }),
                    );
                    setAlternative(null);
                  }}
                >
                  Accept replacement
                </button>
              </div>
            ))}
          {!data.products.some(
            (p) =>
              p.name === alternative.name &&
              p.packSize === alternative.packSize &&
              p.id !== alternative.id,
          ) ? (
            <p>No matching alternatives in this sample catalog.</p>
          ) : null}
          <button className="text-button" onClick={() => setAlternative(null)}>
            Close alternatives
          </button>
        </section>
      ) : null}
    </>
  );
}
