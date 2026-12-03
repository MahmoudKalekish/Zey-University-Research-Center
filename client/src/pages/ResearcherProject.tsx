import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { api } from "../services/api";
import { useFetch } from "../hooks/useFetch";
import { Container, Loading, PageHero } from "../components/ui";
import type { Area } from "../types";

export function ResearcherProject() {
  const { user, loading } = useAuth();
  const areas = useFetch<Area[]>("/areas");
  // Reuse the key after a network error; a retry must not create another record.
  const [requestKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{ projectNumber: string }>();
  const [areaIds, setAreaIds] = useState<string[]>([]);

  if (loading || areas.loading) return <Loading />;
  if (user?.role !== "RESEARCHER") return <Navigate to="/login" />;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      setSaved(await api("/researcher/projects", {
        method: "POST",
        headers: { "idempotency-key": requestKey },
        body: JSON.stringify({
          title: form.get("title"),
          description: form.get("description"),
          abstract: form.get("abstract"),
          objectives: String(form.get("objectives")).split("\n").map(value => value.trim()).filter(Boolean),
          startDate: form.get("startDate"),
          endDate: form.get("endDate") || null,
          status: form.get("status"),
          areaIds,
        }),
      }));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not submit project.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHero eyebrow="Researcher workspace" title="Submit a research project"
        text="Your project receives a permanent number and is reviewed before it appears in the public catalogue." />
      <Container className="draft-layout">
        <Link to="/researcher">← My workspace</Link>
        {saved ? (
          <section className="form-card">
            <h2>Project submitted</h2>
            <p>Your project number is <strong>{saved.projectNumber}</strong>. It is pending administrator review.</p>
            <Link to="/researcher">View my projects</Link>
          </section>
        ) : (
          <form className="form-card" onSubmit={submit}>
            {(error || areas.error) && <p role="alert" className="form-error">{error || areas.error}</p>}
            <label>Project title<input name="title" required minLength={3} maxLength={300} /></label>
            <label>Description<textarea name="description" required minLength={10} maxLength={10000} /></label>
            <label>Research abstract<textarea name="abstract" required minLength={20} maxLength={10000} rows={5} /></label>
            <label>Objectives (one per line)<textarea name="objectives" required maxLength={5000} /></label>
            <div className="form-row">
              <label>Start date<input name="startDate" type="date" required /></label>
              <label>End date (optional)<input name="endDate" type="date" /></label>
            </div>
            <label>Project status
              <select name="status">
                <option value="PLANNED">Planned</option><option value="ACTIVE">Active</option>
                <option value="COMPLETED">Completed</option><option value="SUSPENDED">Suspended</option>
              </select>
            </label>
            <label>Research areas
              <select multiple required value={areaIds}
                onChange={event => setAreaIds(Array.from(event.target.selectedOptions, option => option.value))}>
                {areas.data?.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}
              </select>
              <small>Hold Ctrl (Windows/Linux) or Command (Mac) to select multiple areas.</small>
            </label>
            <p>You are assigned as the submitting researcher. The administrator manages the project team.</p>
            <button className="button" disabled={busy || Boolean(areas.error)}>
              {busy ? "Submitting…" : "Submit for review"}
            </button>
          </form>
        )}
      </Container>
    </>
  );
}
