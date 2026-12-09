import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE = String(
  window.MV_API_BASE || "https://macroverse-backend-41au.onrender.com/api"
).replace(/\/+$/, "");

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem("mv_token");
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`, {
    ...options,
    headers,
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    // Some responses may not contain JSON.
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      localStorage.removeItem("mv_token");
      localStorage.removeItem("mv_user");
    }
    throw new Error(data.message || `Request failed (${response.status})`);
  }
  return data;
}

const INITIAL_PROFILE = {
  age: "",
  gender: "Male",
  height: "",
  weight: "",
  activity_level: "Sedentary",
  exercise_type: "Weight training",
  daily_steps: "<3000",
  goal_magnitude: "Lose/Gain 2–5 kg",
  target_timeline: "1–3 months",
  diet_preference: "Vegetarian",
  meals_per_day: "3",
  allergies: "None",
  weight_trend: "Stable",
};

const FIELD_SECTIONS = [
  {
    title: "Personal Metrics",
    fields: [
      { key: "age", label: "Age (years)", type: "number", min: 14, max: 80, required: true },
      { key: "gender", label: "Gender", options: ["Male", "Female", "Other"] },
      { key: "height", label: "Height (cm)", type: "number", min: 120, max: 220, required: true },
      { key: "weight", label: "Weight (kg)", type: "number", min: 1, max: 500, step: "0.1", required: true },
    ],
  },
  {
    title: "Activity & Lifestyle",
    fields: [
      { key: "activity_level", label: "Daily Activity", options: ["Sedentary", "Lightly active", "Moderately active", "Very active", "Extremely active"] },
      { key: "exercise_type", label: "Primary Exercise Type", options: ["Weight training", "Cardio", "Sports", "Mixed", "None"], display: ["Weight Training", "Cardio", "Sports", "Mixed Hybrid", "None"] },
      { key: "daily_steps", label: "Daily Steps Target", options: ["<3000", "3000–7000", "7000–10000", "10000+"], display: ["< 3,000 steps", "3,000 – 7,000 steps", "7,000 – 10,000 steps", "10,000+ steps"] },
    ],
  },
  {
    title: "Goals & Targets",
    fields: [
      { key: "goal_magnitude", label: "Weight Goal Target", options: ["Lose/Gain 2–5 kg", "Lose/Gain 5–10 kg", "Lose/Gain 10+ kg", "Not sure"], display: ["2 – 5 kg", "5 – 10 kg", "10+ kg", "Not sure / Maintain"] },
      { key: "target_timeline", label: "Timeline", options: ["1–3 months", "3–6 months", "6+ months", "No specific timeline"], display: ["1 – 3 Months", "3 – 6 Months", "6+ Months", "No specific timeline"] },
    ],
  },
  {
    title: "Nutrition & Preferences",
    fields: [
      { key: "diet_preference", label: "Diet Type", options: ["Vegetarian", "Non-vegetarian", "Vegan", "Eggetarian"], display: ["Vegetarian", "Non-Vegetarian", "Vegan", "Eggetarian"] },
      { key: "meals_per_day", label: "Meals Per Day", options: ["2", "3", "4", "5+"], display: ["2 Meals", "3 Meals", "4 Meals", "5+ Meals"] },
      { key: "allergies", label: "Allergies / Restrictions", options: ["None", "Lactose Intolerant", "Gluten Free", "Nut Allergy"] },
      { key: "weight_trend", label: "Current Weight Trend", options: ["Increasing", "Stable", "Decreasing"] },
    ],
  },
];

function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(INITIAL_PROFILE);
  const [email, setEmail] = useState(() => localStorage.getItem("mv_user") || "");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ message: "", type: "" });
  const [authOpen, setAuthOpen] = useState(false);
  const [authUser, setAuthUser] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [hasToken, setHasToken] = useState(() => Boolean(localStorage.getItem("mv_token")));

  useEffect(() => {
    if (!localStorage.getItem("mv_token")) {
      navigate("/", { replace: true });
      return;
    }

    let active = true;
    (async () => {
      try {
        const response = await apiRequest("/profile");
        if (!active) return;
        const loadedProfile = response.profile || {};
        setProfile((previous) => ({ ...previous, ...loadedProfile }));
        const storedEmail = localStorage.getItem("mv_user") || "";
        setEmail(storedEmail);
      } catch (error) {
        if (!active) return;
        if (!localStorage.getItem("mv_token")) {
          navigate("/", { replace: true });
          return;
        }
        setStatus({ message: error.message || "Unable to load your profile.", type: "error" });
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => { active = false; };
  }, [navigate]);

  const updateField = (key, value) => {
    setProfile((previous) => ({ ...previous, [key]: value }));
    if (status.message) setStatus({ message: "", type: "" });
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setStatus({ message: "", type: "" });

    const payload = {};
    Object.keys(INITIAL_PROFILE).forEach((key) => {
      payload[key] = profile[key] ?? "";
    });

    try {
      await apiRequest("/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setStatus({ message: "Profile updated successfully!", type: "success" });
    } catch (error) {
      if (!localStorage.getItem("mv_token")) {
        navigate("/", { replace: true });
        return;
      }
      setStatus({ message: error.message || "Unable to update your profile.", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("mv_token");
    localStorage.removeItem("mv_user");
    setHasToken(false);
    navigate("/", { replace: true });
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    if (!authUser.trim() || !authPass) return;
    setAuthBusy(true);
    setAuthError("");

    try {
      let result;
      try {
        result = await apiRequest("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: authUser.trim(), password: authPass }),
        });
      } catch (error) {
        if (!/Invalid email or password|Account|not found/i.test(error.message)) throw error;
        result = await apiRequest("/auth/signup", {
          method: "POST",
          body: JSON.stringify({ email: authUser.trim(), password: authPass }),
        });
      }

      if (!result.token) throw new Error("The server did not return an access token.");
      localStorage.setItem("mv_token", result.token);
      localStorage.setItem("mv_user", result.user?.email || authUser.trim());
      setHasToken(true);
      setEmail(result.user?.email || authUser.trim());
      setAuthOpen(false);
      setAuthPass("");

      const onboardingComplete = result.user?.profile?.onboarding_completed === true
        || result.user?.profile?.onboarding_completed === "true";
      navigate(onboardingComplete ? "/my-meals" : "/questionaire");
    } catch (error) {
      setAuthError(error.message || "Unable to sign in.");
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <>
      <style>{String.raw`
        /* =====================================================
           PROFILE PAGE
           ===================================================== */
        :root {
          --profile-ink: #0f172a;
          --profile-muted: #64748b;
          --profile-orange: #e85d04;
          --profile-orange-dark: #d94f00;
          --profile-border: #e2e8f0;
          --profile-surface: #ffffff;
          --profile-input: #f8fafc;
        }
        body { font-family: "Inter", sans-serif; color: var(--profile-ink); }
        .profile-page {
          width: 100%; min-height: 70vh; padding: 3rem 1.25rem 4rem;
          background-color: #fffaf6;
          background-image:
            linear-gradient(rgba(232, 93, 4, 0.045) 1px, transparent 1px),
            linear-gradient(90deg, rgba(232, 93, 4, 0.045) 1px, transparent 1px);
          background-size: 40px 40px;
        }
        .profile-wrapper {
          width: 100%; max-width: 850px; margin: 0 auto; padding: 2.5rem;
          background: var(--profile-surface); border: 1px solid rgba(15, 23, 42, 0.1);
          border-radius: 20px; box-shadow: 0 20px 45px -20px rgba(15, 23, 42, 0.18);
          box-sizing: border-box;
        }
        .user-header-box {
          display: flex; align-items: center; gap: 1.25rem; padding-bottom: 1.75rem;
          margin-bottom: 1.5rem; border-bottom: 1px solid var(--profile-border);
        }
        .user-avatar {
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
          width: 72px; height: 72px; border: 3px solid var(--profile-orange);
          border-radius: 50%; background: var(--profile-ink); color: #fff;
          font-size: 1.65rem; font-weight: 900; text-transform: uppercase;
          box-shadow: 0 0 0 5px rgba(232, 93, 4, 0.09);
        }
        .user-details { min-width: 0; }
        .user-details h2 {
          margin: 0 0 0.35rem; color: var(--profile-ink); font-size: 1.5rem;
          font-weight: 900; overflow-wrap: anywhere;
        }
        .user-details p {
          margin: 0; color: var(--profile-muted); font-size: 0.95rem;
          font-weight: 500; overflow-wrap: anywhere;
        }
        .profile-form { width: 100%; }
        .section-title {
          margin: 1.8rem 0 1rem; color: var(--profile-orange); font-size: 0.78rem;
          font-weight: 900; letter-spacing: 0.12em; line-height: 1.5; text-transform: uppercase;
        }
        .section-title:first-child { margin-top: 0; }
        .form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.15rem 1.25rem; }
        .field-group { display: flex; flex-direction: column; gap: 0.5rem; min-width: 0; }
        .field-group label { color: var(--profile-ink); font-size: 0.82rem; font-weight: 700; line-height: 1.4; }
        .field-group input, .field-group select {
          display: block; width: 100%; min-width: 0; min-height: 46px; padding: 0.75rem 0.9rem;
          border: 1px solid #dbe3ed; border-radius: 10px; outline: none;
          background: var(--profile-input); color: var(--profile-ink); font-family: inherit;
          font-size: 0.9rem; font-weight: 500; box-sizing: border-box;
          transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
        }
        .field-group input:focus, .field-group select:focus {
          border-color: var(--profile-orange); background: #fff;
          box-shadow: 0 0 0 3px rgba(232, 93, 4, 0.12);
        }
        .field-group input:disabled, .field-group select:disabled { cursor: not-allowed; opacity: 0.65; }
        .action-bar {
          display: flex; align-items: center; justify-content: space-between; gap: 1rem;
          flex-wrap: wrap; margin-top: 2rem; padding-top: 1.5rem;
          border-top: 1px solid var(--profile-border);
        }
        .profile-actions-right { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-left: auto; }
        .btn-logout {
          min-height: 44px; padding: 0.75rem 1.15rem; border: 1px solid var(--profile-ink);
          border-radius: 9px; background: #fff; color: var(--profile-ink); font-family: inherit;
          font-size: 0.78rem; font-weight: 800; letter-spacing: 0.04em; cursor: pointer;
          transition: all 0.2s ease;
        }
        .btn-logout:hover { background: var(--profile-ink); color: #fff; }
        .profile-save-btn {
          min-height: 46px; padding: 0.8rem 1.5rem; border: 1px solid var(--profile-orange);
          border-radius: 9px; background: var(--profile-orange); color: #fff; font-family: inherit;
          font-size: 0.82rem; font-weight: 800; letter-spacing: 0.04em; cursor: pointer;
          transition: background 0.2s ease, transform 0.2s ease;
        }
        .profile-save-btn:hover { background: var(--profile-orange-dark); transform: translateY(-1px); }
        .profile-save-btn:disabled { cursor: wait; opacity: 0.65; transform: none; }
        .profile-status {
          display: none; width: 100%; margin-top: 1rem; padding: 0.8rem 1rem;
          border-radius: 9px; font-size: 0.88rem; line-height: 1.5; box-sizing: border-box;
        }
        .profile-status.is-visible { display: block; }
        .profile-status.is-success { border: 1px solid #bbf7d0; background: #f0fdf4; color: #166534; }
        .profile-status.is-error { border: 1px solid #fecaca; background: #fef2f2; color: #b91c1c; }
        .profile-status.is-info { border: 1px solid #bfdbfe; background: #eff6ff; color: #1d4ed8; }
        .profile-loading { padding: 1rem 0; color: var(--profile-muted); font-size: 0.9rem; }
        @media (max-width: 640px) {
          .profile-page { padding: 1.5rem 0.85rem 2.5rem; }
          .profile-wrapper { padding: 1.25rem; border-radius: 15px; }
          .user-header-box { gap: 1rem; padding-bottom: 1.25rem; }
          .user-avatar { width: 58px; height: 58px; font-size: 1.3rem; }
          .user-details h2 { font-size: 1.2rem; }
          .user-details p { font-size: 0.85rem; }
          .form-grid { grid-template-columns: minmax(0, 1fr); gap: 1rem; }
          .section-title { margin-top: 1.5rem; }
          .action-bar { align-items: stretch; flex-direction: column; }
          .profile-actions-right { width: 100%; margin-left: 0; }
          .profile-actions-right .profile-save-btn { flex: 1; }
          .btn-logout { width: 100%; }
        }
      `}</style>

      <header className="navbar">
        <a href="/" className="logo" onClick={(event) => { event.preventDefault(); navigate("/"); }}>
          MACRO<span>VERSE</span>
        </a>
        <nav className="nav-links">
          <a href="/" className="nav-btn" onClick={(event) => { event.preventDefault(); navigate("/"); }}>HOME</a>
          <a href="/my-meals" className="nav-btn protected-link" onClick={(event) => { event.preventDefault(); hasToken ? navigate("/my-meals") : setAuthOpen(true); }}>MY MEALS</a>
          <a href="/search-foods" className="nav-btn" onClick={(event) => { event.preventDefault(); navigate("/search-foods"); }}>ALL FOODS</a>
          <a href="/profile" className="nav-btn active" onClick={(event) => event.preventDefault()}>PROFILE</a>
        </nav>
        <div className="auth-group">
          {email && <span id="user-display" className="user-display">USER: {email.toUpperCase()}</span>}
          <button type="button" id="auth-btn" className="btn btn-primary" onClick={hasToken ? logout : () => setAuthOpen(true)}>
            {hasToken ? "LOGOUT" : "SIGN IN / SIGN UP"}
          </button>
        </div>
      </header>

      <main className="profile-page">
        <section className="profile-wrapper" aria-labelledby="user-display-name">
          <div className="user-header-box">
            <div className="user-avatar" id="avatar-icon" aria-hidden="true">{(email[0] || "U").toUpperCase()}</div>
            <div className="user-details">
              <h2 id="user-display-name">{email.split("@")[0] || "User Account"}</h2>
              <p id="user-display-email">{email || "email@domain.com"}</p>
            </div>
          </div>

          {loading ? (
            <div className="profile-loading">Loading your profile…</div>
          ) : (
            <form id="profile-edit-form" className="profile-form" onSubmit={handleSave}>
              {FIELD_SECTIONS.map((section) => (
                <React.Fragment key={section.title}>
                  <div className="section-title">{section.title}</div>
                  <div className="form-grid">
                    {section.fields.map((field) => (
                      <div className="field-group" key={field.key}>
                        <label htmlFor={`p-${field.key}`}>{field.label}</label>
                        {field.options ? (
                          <select
                            id={`p-${field.key}`}
                            value={profile[field.key] ?? ""}
                            onChange={(event) => updateField(field.key, event.target.value)}
                          >
                            {field.options.map((option, index) => (
                              <option key={option} value={option}>{field.display?.[index] || option}</option>
                            ))}
                          </select>
                        ) : (
                          <input
                            id={`p-${field.key}`}
                            type={field.type || "text"}
                            min={field.min}
                            max={field.max}
                            step={field.step}
                            required={field.required}
                            value={profile[field.key] ?? ""}
                            onChange={(event) => updateField(field.key, event.target.value)}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </React.Fragment>
              ))}

              <div
                id="profile-status"
                className={`profile-status${status.message ? " is-visible" : ""}${status.type ? ` is-${status.type}` : ""}`}
                role="status"
                aria-live="polite"
              >
                {status.message}
              </div>

              <div className="action-bar">
                <button type="button" id="profile-logout-btn" className="btn-logout" onClick={logout}>LOGOUT</button>
                <div className="profile-actions-right">
                  <button type="submit" id="profile-save-btn" className="profile-save-btn" disabled={saving}>
                    {saving ? "SAVING…" : "SAVE CHANGES"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>
      </main>

      <footer className="footer">
        MACROVERSE &copy; 2026 | PRECISION REVERSE MACRO CALCULATOR
      </footer>

      {authOpen && (
        <div id="auth-modal" className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthOpen(false); }}>
          <div className="modal-content glass-panel" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
            <button type="button" id="close-modal" className="modal-close" aria-label="Close sign-in dialog" onClick={() => setAuthOpen(false)}>&times;</button>
            <div className="modal-header">
              <h3 id="auth-modal-title">ACCOUNT ACCESS</h3>
              <p>Sign in to unlock the Meal Planner engine.</p>
            </div>
            <form id="auth-form" onSubmit={handleLogin}>
              <div className="form-group">
                <label htmlFor="auth-user">USERNAME / EMAIL</label>
                <input type="text" id="auth-user" placeholder="operator@macroverse.io" autoComplete="username" required value={authUser} onChange={(event) => setAuthUser(event.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="auth-pass">PASSWORD</label>
                <input type="password" id="auth-pass" placeholder="Enter your password" autoComplete="current-password" required value={authPass} onChange={(event) => setAuthPass(event.target.value)} />
              </div>
              {authError && <p className="auth-error" role="alert">{authError}</p>}
              <button type="submit" className="btn btn-primary btn-full" disabled={authBusy}>
                {authBusy ? "PLEASE WAIT…" : "SIGN IN / SIGN UP"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default Profile;
