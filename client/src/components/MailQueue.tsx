import { useEffect, useState } from "react";
import { api } from "../services/api";

interface MailMessage {
  id: string;
  to: string;
  subject: string;
  attempts: number;
  availableAt: string;
  sentAt: string | null;
  lastError: string | null;
  createdAt: string;
}
const endpoint = "/admin/mail-queue";
const messageOf = (failure: unknown) =>
  failure instanceof Error
    ? failure.message
    : "Unable to load the mail queue. Please try again.";
function deliveryStatus(message: MailMessage) {
  if (message.sentAt) return "Sent";
  if (message.attempts >= 8) return "Failed";
  return message.attempts > 0 ? "Retrying" : "Queued";
}
export function MailQueue() {
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    api<MailMessage[]>(endpoint)
      .then((items) => {
        if (active) {
          setMessages(items);
          setLoaded(true);
        }
      })
      .catch((failure) => {
        if (active) setError(messageOf(failure));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function refresh() {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      setMessages(await api<MailMessage[]>(endpoint));
      setLoaded(true);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setLoading(false);
    }
  }
  async function retry(id: string) {
    setBusy(id);
    setError("");
    setNotice("");
    try {
      await api(`${endpoint}/${encodeURIComponent(id)}/retry`, {
        method: "POST",
      });
      setMessages(await api<MailMessage[]>(endpoint));
      setNotice(
        "Email queued for retry. Delivery will be attempted by the mail service.",
      );
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="form-card" aria-label="Email delivery queue">
      <h2>Email delivery queue</h2>
      <p>
        The 100 most recent messages. Failed deliveries can be queued again
        after the email configuration has been corrected.
      </p>
      <button
        type="button"
        className="button secondary"
        disabled={loading || busy !== null}
        onClick={() => void refresh()}
      >
        Refresh queue
      </button>
      {loading && <p>Loading mail queue…</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {loaded && messages.length === 0 && <p>No queued mail messages.</p>}
      {messages.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Recipient</th>
                <th>Subject</th>
                <th>Status</th>
                <th>Attempts</th>
                <th>Details</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((message) => (
                <tr key={message.id}>
                  <td>{message.to}</td>
                  <td>{message.subject}</td>
                  <td>{deliveryStatus(message)}</td>
                  <td>{message.attempts}</td>
                  <td>
                    {message.lastError && <p>{message.lastError}</p>}
                    {message.sentAt ? (
                      <small>
                        Sent {new Date(message.sentAt).toLocaleString()}
                      </small>
                    ) : (
                      <small>
                        Available{" "}
                        {new Date(message.availableAt).toLocaleString()}
                      </small>
                    )}
                  </td>
                  <td>
                    {message.lastError && !message.sentAt && (
                      <button
                        type="button"
                        className="button small"
                        disabled={loading || busy !== null}
                        onClick={() => void retry(message.id)}
                      >
                        {busy === message.id ? "Queueing…" : "Retry delivery"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
