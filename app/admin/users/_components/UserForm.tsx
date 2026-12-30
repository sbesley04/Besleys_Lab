"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { field, input, primaryButton, ghostButton, errorText } from "../../_components/formStyles";
import styles from "../../_components/accountArea.module.css";

// Create-account form (admin only). Posts to /api/users; on success returns to
// the user list.
export default function UserForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "EDITOR" | "USER">("EDITOR");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, name, password, role }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not create the account.");
        return;
      }
      router.push("/admin/users");
      router.refresh();
    } catch {
      setError("Network error — the account was not created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form} aria-busy={saving}>
      <label style={field}>
        Email
        <input
          style={input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="off"
          required
        />
      </label>

      <label style={field}>
        Username
        <input
          style={input}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="off"
          placeholder="3–20 chars: letters, numbers, _"
          minLength={3}
          maxLength={20}
          pattern="[A-Za-z0-9][A-Za-z0-9_]{2,19}"
          required
        />
      </label>

      <label style={field}>
        <span>Name <span style={{ fontWeight: 400 }}>(optional)</span></span>
        <input style={input} value={name} onChange={(e) => setName(e.target.value)} />
      </label>

      <label style={field}>
        <span>Password <span style={{ fontWeight: 400 }}>(at least 8 characters)</span></span>
        <input
          style={input}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>

      <label style={field}>
        Role
        <select
          style={input}
          value={role}
          onChange={(e) => setRole(e.target.value as "ADMIN" | "EDITOR" | "USER")}
        >
          <option value="ADMIN">Admin — full access, manage accounts</option>
          <option value="EDITOR">Editor — manage content, not accounts</option>
          <option value="USER">User — signed-in visitor, no admin access</option>
        </select>
      </label>

      {error && (
        <p role="alert" style={{ ...errorText, fontSize: "0.9rem", margin: 0 }}>
          {error}
        </p>
      )}

      <div className={styles.formActions}>
        <button type="submit" style={primaryButton} disabled={saving}>
          {saving ? "Creating…" : "Create account"}
        </button>
        <button type="button" style={ghostButton} disabled={saving} onClick={() => router.push("/admin/users")}>
          Cancel
        </button>
      </div>
    </form>
  );
}
