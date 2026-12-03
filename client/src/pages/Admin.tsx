import { MailQueue } from "../components/MailQueue";
import { CatalogManagement } from "../components/CatalogManagement";
import { ResearcherApplicationReview } from "../components/ResearcherApplicationReview";
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  FlaskConical,
  BookOpen,
  FolderKanban,
  CalendarDays,
  Newspaper,
  Library,
  MessageSquare,
  LogOut,
  Plus,
  Trash2,
  Mail,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { api } from "../services/api";
import { Empty, ErrorState, Loading } from "../components/ui";
import { AdminEditor } from "../components/AdminEditor";
import { useToast } from "../components/Toast";
const sections = [
  ["users", "Users", Users],
  ["researchers", "Researchers", FlaskConical],
  ["areas", "Research areas", Library],
  ["projects", "Projects", FolderKanban],
  ["publications", "Publications", BookOpen],
  ["events", "Events", CalendarDays],
  ["news", "News", Newspaper],
  ["resources", "Resources", Library],
  ["messages", "Messages", MessageSquare],
  ["researcher-applications", "Researcher applications", Users],
];
export function Admin() {
  const { user, loading, logout } = useAuth();
  const toast = useToast();
  const [active, setActive] = useState("dashboard"),
    [stats, setStats] = useState<any>(),
    [items, setItems] = useState<any[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [editing, setEditing] = useState<any | null>(null),
    [pendingDelete, setPendingDelete] = useState<any | null>(null);
  useEffect(() => {
    if (user?.role !== "ADMIN" || (active === "researcher-applications" || active === "catalog-options" || active === "mail-queue")) return;
    setBusy(true);
    setError("");
    api<any>(active === "dashboard" ? "/admin/stats" : `/admin/${active}`)
      .then((x) => (active === "dashboard" ? setStats(x) : setItems(x)))
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  }, [active, user]);
  if (loading) return <Loading />;
  if (user?.role !== "ADMIN") return <Navigate to="/login" />;
  async function remove(id: string) {
    try {
      await api(`/admin/${active}/${id}`, { method: "DELETE" });
      setItems((x) => x.filter((i) => i.id !== id));
      setPendingDelete(null);
      toast.success("Record deleted successfully.");
    } catch (e: any) {
      toast.error(e.message);
    }
  }
  return (
    <div className="admin-shell">
      <aside>
        <div className="brand light">
          <span>ZR</span>
          <div>
            Administration<small>Zey University</small>
          </div>
        </div>
        <nav>
          <button
            className={active === "dashboard" ? "active" : ""}
            onClick={() => setActive("dashboard")}
          >
            <LayoutDashboard />
            Overview
          </button>
          <button className={active === "mail-queue" ? "active" : ""} onClick={()=>setActive("mail-queue")}><Mail />Email delivery</button>
          <button className={active === "catalog-options" ? "active" : ""} onClick={()=>setActive("catalog-options")}><Library />Dropdown choices</button>
          {sections.map(([k, n, I]: any) => (
            <button
              key={k}
              className={active === k ? "active" : ""}
              onClick={() => setActive(k)}
            >
              <I />
              {n}
            </button>
          ))}
        </nav>
        <button className="admin-sign-out" onClick={logout} title="Sign out">
          <LogOut />
          Sign out
        </button>
      </aside>
      <main>
        <header>
          <div>
            <small>ADMINISTRATOR AREA</small>
            <h1>
              {active === "dashboard"
                ? "Overview"
                : active === "catalog-options" ? "Dropdown choices"
                : active === "mail-queue" ? "Email delivery"
                : String(
                    sections.find((x) => x[0] === active)?.[1] || "Management",
                  )}
            </h1>
          </div>
          {active !== "dashboard" &&
            active !== "messages" &&
            active !== "researcher-applications" && active !== "catalog-options" && active !== "mail-queue" && (
              <button className="button small" onClick={() => setEditing({})}>
                <Plus />
                Add record
              </button>
            )}
        </header>
        {active === "mail-queue" ? <MailQueue /> : active === "catalog-options" ? <CatalogManagement /> : active === "researcher-applications" ? (
          <ResearcherApplicationReview />
        ) : busy ? (
          <Loading />
        ) : error ? (
          <ErrorState text={error} />
        ) : active === "dashboard" ? (
          <>
            <div className="admin-stats">
              {stats &&
                Object.entries(stats).map(([k, v]: any) => (
                  <article key={k}>
                    <span>{k}</span>
                    <strong>{v}</strong>
                  </article>
                ))}
            </div>
            <section className="admin-welcome">
              <h2>Welcome, {user.firstName}.</h2>
              <p>
                Here is the current state of the platform. All figures are
                loaded directly from PostgreSQL.
              </p>
            </section>
          </>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Record</th>
                  <th>Details</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.length ? (
                  items.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <strong>
                          {x.title || x.name || `${x.firstName} ${x.lastName}`}
                        </strong>
                        <small>{x.email || x.slug}</small>
                        {(x.researcherNumber || x.projectNumber) && <small>{x.researcherNumber || x.projectNumber}</small>}
                      </td>
                      <td>
                        {x.position || x.type || x.role || x.subject || "—"}
                        {active === "publications" && (
                          <small>
                            {x.document
                              ? `PDF ${x.document.status}${x.document.pageCount ? ` · ${x.document.pageCount} pages` : ""}`
                              : "Metadata only"}
                          </small>
                        )}
                      </td>
                      <td>
                        <BadgeText x={x} />
                        {active === "users" && <small>{x.emailVerifiedAt ? "Email verified" : "Email verification pending"}</small>}
                        {active === "projects" && <><small>{x.reviewStatus}</small>{x.reviewStatus === "PENDING" && <ProjectReview id={x.id} onReviewed={saved=>setItems(old=>old.map(p=>p.id===saved.id?saved:p))} />}</>}
                      </td>
                      <td className="table-actions">
                        <button
                          className="table-edit"
                          onClick={() => setEditing(x)}
                        >
                          {active === "messages" ? "View" : "Edit"}
                        </button>
                        {active !== "users" && (
                          <button
                            className="danger-icon"
                            onClick={() => setPendingDelete(x)}
                            aria-label={`Delete ${x.title || x.name || "record"}`}
                          >
                            <Trash2 />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4}>
                      <Empty text="No records have been added yet." />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
      {editing && (
        <AdminEditor
          entity={active}
          item={editing.id ? editing : undefined}
          onClose={() => {
            setEditing(null);
            if (active === "publications")
              void api<any[]>("/admin/publications")
                .then(setItems)
                .catch((failure: Error) => setError(failure.message));
          }}
          onSaved={(saved) => {
            setItems((old) =>
              editing.id
                ? old.map((x) => (x.id === saved.id ? saved : x))
                : [saved, ...old],
            );
            setEditing(null);
            if (active === "publications")
              void api<any[]>("/admin/publications")
                .then(setItems)
                .catch((failure: Error) => setError(failure.message));
          }}
        />
      )}
      {pendingDelete && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="confirm-dialog">
            <h2>Delete this record?</h2>
            <p>
              This will delete “{pendingDelete.title || pendingDelete.name}” and
              its dependent relationships.
            </p>
            <div>
              <button
                className="button ghost"
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </button>
              <button
                className="button danger"
                onClick={() => remove(pendingDelete.id)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
function BadgeText({ x }: { x: any }) {
  return (
    <span className="status">
      {x.active === false || x.published === false
        ? "Inactive"
        : x.workflowStatus?.replaceAll("_", " ") || x.status || "Active"}
    </span>
  );
}

function ProjectReview({id,onReviewed}:{id:string;onReviewed:(item:any)=>void}) {
 const [note,setNote]=useState(""); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
 async function review(decision:string){setBusy(true);setError("");try{onReviewed(await api(`/admin/projects/${id}/review`,{method:"POST",body:JSON.stringify({decision,note})}));}catch(e){setError(e instanceof Error?e.message:"Review failed");}finally{setBusy(false);}}
 return <div><label>Review note<input value={note} onChange={e=>setNote(e.target.value)} minLength={5} maxLength={2000}/></label><button type="button" disabled={busy||note.trim().length<5} onClick={()=>void review("APPROVED")}>Approve</button><button type="button" disabled={busy||note.trim().length<5} onClick={()=>void review("REJECTED")}>Reject</button>{error&&<p role="alert">{error}</p>}</div>;
}
