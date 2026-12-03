import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../services/api";

type Kind = "INSTITUTION" | "DEPARTMENT" | "POSITION" | "TOPIC";
interface CatalogOption {
  id: string;
  kind: Kind;
  value: string;
  parentId: string | null;
  active: boolean;
}
const kinds: Record<Kind, string> = {
  INSTITUTION: "Institutions",
  DEPARTMENT: "Departments and programs",
  POSITION: "Positions",
  TOPIC: "Research topics",
};
const endpoint = "/admin/catalog-options";
const messageOf = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "The operation failed. Please try again.";

export function CatalogManagement() {
  const [options, setOptions] = useState<CatalogOption[]>([]);
  const [kind, setKind] = useState<Kind>("INSTITUTION");
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [parentId, setParentId] = useState("");
  const [active, setActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    api<CatalogOption[]>(endpoint)
      .then((items) => {
        if (mounted) {
          setOptions(items);
          setLoaded(true);
        }
      })
      .catch((failure: unknown) => {
        if (mounted) setError(messageOf(failure));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);
  async function reload() {
    setLoading(true);
    setError("");
    try {
      setOptions(await api<CatalogOption[]>(endpoint));
      setLoaded(true);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setLoading(false);
    }
  }
  function reset() {
    setEditing(null);
    setValue("");
    setParentId("");
    setActive(true);
    setDeleting(null);
  }
  async function mutate(method: "POST" | "PUT" | "DELETE", id?: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body =
        method === "DELETE"
          ? undefined
          : JSON.stringify({
              ...(method === "POST" ? { kind } : {}),
              value: value.trim(),
              parentId: kind === "DEPARTMENT" ? parentId : null,
              active,
            });
      await api(id ? `${endpoint}/${encodeURIComponent(id)}` : endpoint, {
        method,
        ...(body ? { body } : {}),
      });
      // Announce success only when the refreshed catalogue is available.
      setOptions(await api<CatalogOption[]>(endpoint));
      reset();
      setMessage(
        method === "POST"
          ? "Option added."
          : method === "PUT"
            ? "Option updated."
            : "Option deleted.",
      );
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }
  const institutions = options.filter(
    (option) =>
      option.kind === "INSTITUTION" &&
      (option.active || option.id === parentId),
  );
  const selectedOptions = options.filter(option => option.kind === kind);
  const activeCount = selectedOptions.filter(option => option.active).length;
  return (
    <section className="catalog-manager" aria-label="Managed catalogue options">
      <header className="catalog-toolbar">
        <div>
          <h2>Manage your catalogue</h2>
          <p>Control the choices available in researcher forms.</p>
        </div>
        <label className="catalog-kind">
          Catalogue kind
          <select value={kind} disabled={busy} onChange={event => {
            setKind(event.target.value as Kind);
            reset();
            setError("");
            setMessage("");
          }}>
            {Object.entries(kinds).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </label>
      </header>

      {error && <p role="alert" className="form-error catalog-feedback">{error}</p>}
      {message && <p role="status" className="catalog-feedback catalog-success">{message}</p>}
      {loading && <p className="catalog-loading">Loading catalogue…</p>}
      {!loaded && !loading && (
        <button type="button" className="button small" onClick={() => void reload()}>Retry loading</button>
      )}

      <div className="catalog-layout">
        <form className="form-card catalog-editor" onSubmit={event => {
          event.preventDefault();
          if (value.trim() && (kind !== "DEPARTMENT" || parentId))
            void mutate(editing ? "PUT" : "POST", editing ?? undefined);
        }}>
          <fieldset disabled={busy || loading || !loaded}>
            <legend>{editing ? "Edit option" : "Add option"}</legend>
            <p className="catalog-field-hint">{editing ? "Update the name or availability of this choice." : `Add a new choice to ${kinds[kind].toLowerCase()}.`}</p>
            <label>
              Option value
              <input value={value} required maxLength={150}
                placeholder={kind === "DEPARTMENT" ? "e.g. Computer Science" : kind === "INSTITUTION" ? "e.g. Lebanese University" : kind === "POSITION" ? "e.g. Research Fellow" : "e.g. Artificial Intelligence"}
                onChange={event => setValue(event.target.value)} />
            </label>
            {kind === "DEPARTMENT" && (
              <label>
                Parent institution
                <select required value={parentId} onChange={event => setParentId(event.target.value)}>
                  <option value="">Select an institution</option>
                  {institutions.map(institution => (
                    <option key={institution.id} value={institution.id}>
                      {institution.value}{!institution.active && " (retired)"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="catalog-availability">
              <label className="check-field">
                <input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} />
                <span>Active</span>
              </label>
              <p className="catalog-field-hint">Available for new selections when active.</p>
            </div>
            <div className="catalog-form-actions">
              <button className="button small" type="submit"
                disabled={busy || !value.trim() || (kind === "DEPARTMENT" && !parentId)}>
                {editing ? <Pencil aria-hidden="true" /> : <Plus aria-hidden="true" />}
                {busy ? "Saving…" : editing ? "Save option" : "Add option"}
              </button>
              {editing && <button type="button" className="button small ghost" onClick={reset}>Cancel edit</button>}
            </div>
          </fieldset>
          <p className="catalog-editor-note">Retire choices that are no longer offered. Choices already in use cannot be deleted.</p>
        </form>

        <section className="catalog-list-panel" aria-label={`${kinds[kind]} options`}>
          <header className="catalog-list-header">
            <div>
              <h3>{kinds[kind]}</h3>
              <p>{loaded ? `${selectedOptions.length} ${selectedOptions.length === 1 ? "option" : "options"} · ${activeCount} active` : "Your saved choices will appear here."}</p>
            </div>
          </header>
          {loaded && selectedOptions.length > 0 && (
            <ul className="catalog-option-list">
              {selectedOptions.map(option => (
                <li key={option.id} className={`catalog-option-row${editing === option.id ? " is-editing" : ""}`}>
                  <div className="catalog-row-content">
                    <div className="catalog-option-name">
                      <strong>{option.value}</strong>
                      {option.parentId && <small>{options.find(parent => parent.id === option.parentId)?.value || "Institution unavailable"}</small>}
                    </div>
                    <span className={`catalog-status${option.active ? " is-active" : " is-retired"}`}>{option.active ? "Active" : "Retired"}</span>
                    <div className="catalog-row-actions">
                      <button type="button" className="catalog-action" disabled={busy}
                        aria-label={`Edit ${option.value}`} onClick={() => {
                          setEditing(option.id);
                          setValue(option.value);
                          setParentId(option.parentId ?? "");
                          setActive(option.active);
                          setDeleting(null);
                          setError("");
                          setMessage("");
                        }}>
                        <Pencil aria-hidden="true" />Edit
                      </button>
                      <button type="button" className="catalog-action is-danger" disabled={busy}
                        aria-label={`Delete ${option.value}`} onClick={() => {
                          setDeleting(option.id);
                          setError("");
                          setMessage("");
                        }}>
                        <Trash2 aria-hidden="true" />Delete
                      </button>
                    </div>
                  </div>
                  {deleting === option.id && (
                    <div className="catalog-delete-confirm">
                      <p>Delete this unused option permanently?</p>
                      <div className="catalog-row-actions">
                        <button type="button" className="button small danger" disabled={busy}
                          onClick={() => void mutate("DELETE", option.id)}>Confirm delete</button>
                        <button type="button" className="button small ghost" disabled={busy}
                          onClick={() => setDeleting(null)}>Cancel delete</button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {loaded && !selectedOptions.length && <p className="catalog-empty">No options in this category yet.</p>}
          {!loaded && <p className="catalog-empty">{loading ? "Loading your options…" : "Load the catalogue to manage its options."}</p>}
        </section>
      </div>
    </section>
  );
}
