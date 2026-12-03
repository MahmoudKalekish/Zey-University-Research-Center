import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Container } from "../components/ui";
import { api } from "../services/api";
export function VerifyEmail() {
  const [params, setParams] = useSearchParams();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function verify() {
    setBusy(true); setError("");
    try {
      const result = await api<{message:string}>("/auth/verify-email", {method:"POST",body:JSON.stringify({token:params.get("token") || ""})});
      setMessage(result.message); setDone(true); setParams({}, {replace:true});
    } catch(e) { setError(e instanceof Error ? e.message : "Could not verify email."); }
    finally {setBusy(false);}
  }
  return <Container><section className="form-card" style={{margin:"3rem auto",maxWidth:600}}><h1>Verify your email</h1>{done ? <p role="status">{message}</p> : <><p>Confirm your email to activate sign-in for your Zey Uni account.</p><button className="button" disabled={busy || !params.get("token")} onClick={()=>void verify()}>{busy ? "Verifying…" : "Verify email"}</button></>}{error && <p className="form-error" role="alert">{error}</p>}<p><Link to="/login">Sign in or request a new verification email</Link></p></section></Container>;
}
