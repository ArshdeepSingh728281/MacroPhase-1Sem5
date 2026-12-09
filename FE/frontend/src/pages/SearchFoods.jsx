import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE = String(
  window.MV_API_BASE || "https://macroverse-backend-41au.onrender.com/api"
).replace(/\/+$/, "");
const PAGE_SIZE = 24;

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
    // An empty response body is valid for some server errors.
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

const FILTER_FIELDS = [
  ["type", "type-filter"],
  ["category", "category-filter"],
  ["meal", "meal-filter"],
  ["tag", "tag-filter"],
  ["taste", "taste-filter"],
  ["minProtein", "protein-filter"],
  ["maxCalories", "calorie-filter"],
];

const FILTER_DEFINITIONS = [
  ["type-filter", "types", "All Types"],
  ["category-filter", "categories", "All Categories"],
  ["meal-filter", "meals", "All Meal Types"],
  ["tag-filter", "tags", "All Diet Tags"],
  ["taste-filter", "tastes", "All Tastes"],
];

function SearchFoods() {
  const navigate = useNavigate();
  const [foods, setFoods] = useState([]);
  const [filters, setFilters] = useState({
    q: "",
    type: "",
    category: "",
    meal: "",
    tag: "",
    taste: "",
    minProtein: "",
    maxCalories: "",
  });
  const [sort, setSort] = useState("Name (A-Z)");
  const [filterOptions, setFilterOptions] = useState({
    types: [], categories: [], meals: [], tags: [], tastes: [],
  });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authUser, setAuthUser] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem("mv_user") || "");
  const [hasToken, setHasToken] = useState(() => Boolean(localStorage.getItem("mv_token")));
  const debounceRef = useRef(null);
  const latestRequest = useRef(0);

  const loadFoods = useCallback(async (nextPage = 1, currentFilters = filters, currentSort = sort) => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError("");

    const params = new URLSearchParams({
      page: String(Math.max(1, Number(nextPage) || 1)),
      limit: String(PAGE_SIZE),
    });
    if (currentFilters.q.trim()) params.set("q", currentFilters.q.trim());
    FILTER_FIELDS.forEach(([parameter]) => {
      const value = currentFilters[parameter];
      if (String(value ?? "").trim()) params.set(parameter, String(value).trim());
    });
    params.set("sort", /Calories/i.test(currentSort)
      ? "calories"
      : /Protein/i.test(currentSort)
        ? "protein"
        : "name");

    try {
      const response = await apiRequest(`/foods?${params.toString()}`);
      if (requestId !== latestRequest.current) return;
      setFoods(Array.isArray(response.items) ? response.items : []);
      setPage(Number(response.page) || Math.max(1, Number(nextPage) || 1));
      setPages(Math.max(1, Number(response.pages) || 1));
      setTotal(Number(response.total) || 0);

      const incoming = response.filters || {};
      setFilterOptions((previous) => {
        const result = { ...previous };
        Object.keys(result).forEach((key) => {
          if (Array.isArray(incoming[key])) {
            result[key] = [...new Set(incoming[key]
              .flatMap((value) => Array.isArray(value) ? value : [value])
              .filter((value) => value !== null && value !== undefined && String(value).trim())
              .map(String))].sort((a, b) => a.localeCompare(b));
          }
        });
        return result;
      });
    } catch (err) {
      if (requestId !== latestRequest.current) return;
      setError(err.message || "Unable to load the food database.");
      setFoods([]);
      setTotal(0);
      setPages(1);
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [filters, sort]);

  useEffect(() => {
    loadFoods(1, filters, sort);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // Initial load only. Filter changes are handled by explicit controls below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateFilter = (key, value) => {
    setFilters((previous) => ({ ...previous, [key]: value }));
  };

  const applyFilters = () => loadFoods(1, filters, sort);

  const resetFilters = () => {
    const cleared = {
      q: "", type: "", category: "", meal: "", tag: "", taste: "",
      minProtein: "", maxCalories: "",
    };
    setFilters(cleared);
    setSort("Name (A-Z)");
    loadFoods(1, cleared, "Name (A-Z)");
  };

  const handleSearchChange = (value) => {
    updateFilter("q", value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const next = { ...filters, q: value };
    debounceRef.current = setTimeout(() => loadFoods(1, next, sort), 300);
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
      } catch (err) {
        if (!/Invalid email or password|Account|not found/i.test(err.message)) throw err;
        result = await apiRequest("/auth/signup", {
          method: "POST",
          body: JSON.stringify({ email: authUser.trim(), password: authPass }),
        });
      }

      if (!result.token) throw new Error("The server did not return an access token.");
      localStorage.setItem("mv_token", result.token);
      localStorage.setItem("mv_user", result.user?.email || authUser.trim());
      setHasToken(true);
      setUserEmail(result.user?.email || authUser.trim());
      setAuthOpen(false);
      setAuthPass("");

      const profile = result.user?.profile || {};
      const onboardingComplete = profile.onboarding_completed === true
        || profile.onboarding_completed === "true";
      navigate(onboardingComplete ? "/my-meals" : "/questionaire");
    } catch (err) {
      setAuthError(err.message || "Unable to sign in.");
    } finally {
      setAuthBusy(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("mv_token");
    localStorage.removeItem("mv_user");
    setHasToken(false);
    setUserEmail("");
    navigate("/");
  };

  const displayedRange = useMemo(() => {
    if (!total) return "Showing 0 of 0 foods";
    const first = (page - 1) * PAGE_SIZE + 1;
    const last = Math.min(page * PAGE_SIZE, total);
    return `Showing ${first}–${last} of ${total} foods`;
  }, [page, total]);

  return (
    <>
      <style>{String.raw`
        .food-search-header { margin-bottom: 2rem; }
        .food-search-header h1 { font-size: 2.5rem; font-weight: 900; letter-spacing: -0.04em; text-transform: uppercase; }
        .food-search-header p { margin-top: 0.5rem; color: var(--text-muted); font-weight: 600; }
        .search-box-wrapper { margin-bottom: 2.5rem; }
        .glass-input { width: 100%; padding: 1rem 1.2rem; border-radius: var(--radius); border: 1px solid var(--border-color); background: rgba(255,255,255,0.85); font-size: 1rem; font-weight: 700; color: var(--navy); outline: none; transition: all .2s ease; }
        .glass-input:focus { border-color: var(--orange); box-shadow: 0 0 15px rgba(232,93,4,0.15); }
        .grid-list { display: grid; grid-template-columns: repeat(auto-fit,minmax(280px,1fr)); gap: 1.5rem; }
        .food-card { overflow: hidden; padding: 0; }
        .food-card-img { width: 100%; height: 180px; object-fit: cover; border-bottom: 1px solid var(--border-color); display: block; }
        .food-card-body { padding: 1.25rem; }
        .food-card-title { font-size: 1.2rem; font-weight: 900; text-transform: uppercase; margin-bottom: .5rem; }
        .food-card-meta { font-size: .8rem; color: var(--text-muted); font-weight: 700; margin-bottom: 1rem; }
        .tag-group { display: flex; flex-wrap: wrap; gap: .4rem; margin-bottom: 1rem; }
        .tag { background: #E2E8F0; color: var(--navy); padding: .3rem .6rem; font-size: .7rem; font-weight: 800; border-radius: 4px; text-transform: uppercase; }
        .tag-orange { background: var(--orange); color: white; }
        .macro-stats { display: flex; justify-content: space-between; flex-wrap: wrap; gap: .5rem; font-size: .8rem; font-weight: 900; }
        .empty-state { text-align: center; padding: 3rem; font-weight: 800; color: var(--text-muted); }
        .food-layout { display: grid; grid-template-columns: minmax(230px, 280px) minmax(0, 1fr); gap: 2rem; align-items: start; }
        .food-sidebar { padding: 1.5rem; }
        .food-sidebar h3 { margin: 0 0 1.5rem; font-weight: 900; }
        .food-sidebar label { display: block; margin: 1rem 0 .45rem; font-size: .82rem; font-weight: 800; }
        .food-sidebar .btn { margin-top: 1rem; }
        .food-header { display: flex; align-items: end; justify-content: space-between; gap: 1.5rem; margin-bottom: 1.25rem; }
        .food-header h1 { font-size: 2rem; font-weight: 900; letter-spacing: -.04em; margin: 0; }
        .food-header p { color: var(--text-muted); font-weight: 600; margin: .5rem 0 0; }
        .food-header select { max-width: 220px; }
        .food-count { color: var(--text-muted); font-weight: 800; margin-bottom: 1rem; }
        .food-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(240px,1fr)); gap: 1.5rem; }
        .food-image-placeholder { background: linear-gradient(135deg,#e2e8f0,#f8fafc); }
        .pagination { display: flex; align-items: center; justify-content: center; gap: 1rem; margin: 2rem 0; font-weight: 800; }
        .pagination button { border: 1px solid var(--border-color); border-radius: var(--radius); padding: .7rem 1rem; background: white; color: var(--navy); font-weight: 800; cursor: pointer; }
        .pagination button:disabled { opacity: .45; cursor: not-allowed; }
        .modal-overlay { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(10,20,35,.65); }
        .modal-content { position: relative; width: min(100%, 440px); padding: 2rem; }
        .modal-close { position: absolute; top: .75rem; right: .9rem; border: 0; background: transparent; font-size: 2rem; cursor: pointer; color: var(--navy); }
        .modal-header { margin-bottom: 1.5rem; }
        .modal-header h3 { font-weight: 900; margin: 0 0 .5rem; }
        .modal-header p { color: var(--text-muted); margin: 0; }
        .form-group { margin-bottom: 1rem; }
        .form-group label { display: block; margin-bottom: .45rem; font-size: .8rem; font-weight: 900; }
        .form-group input { width: 100%; padding: .9rem 1rem; border: 1px solid var(--border-color); border-radius: var(--radius); font: inherit; }
        .auth-error { color: #b42318; font-size: .85rem; font-weight: 700; margin: .5rem 0 1rem; }
        .hidden { display: none !important; }
        @media (max-width: 800px) {
          .food-layout { grid-template-columns: 1fr; }
          .food-header { align-items: stretch; flex-direction: column; }
          .food-header select { max-width: none; }
        }
      `}</style>

      <header className="navbar">
        <a href="/" className="logo" onClick={(event) => { event.preventDefault(); navigate("/"); }}>
          MACRO<span>VERSE</span>
        </a>
        <nav className="nav-links">
          <a href="/" className="nav-btn" onClick={(event) => { event.preventDefault(); navigate("/"); }}>HOME</a>
          <a href="/my-meals" className="nav-btn protected-link" onClick={(event) => { event.preventDefault(); hasToken ? navigate("/my-meals") : setAuthOpen(true); }}>MY MEALS</a>
          <a href="/search-foods" className="nav-btn active protected-link" onClick={(event) => event.preventDefault()}>ALL FOODS</a>
          <a href="/profile" className="nav-btn" onClick={(event) => { event.preventDefault(); navigate("/profile"); }}>PROFILE</a>
        </nav>
        <div className="auth-group">
          {userEmail && <span className="user-display">USER: {userEmail.toUpperCase()}</span>}
          <button type="button" id="auth-btn" className="btn btn-primary" onClick={hasToken ? logout : () => setAuthOpen(true)}>
            {hasToken ? "LOGOUT" : "SIGN IN / SIGN UP"}
          </button>
        </div>
      </header>

      <main className="container food-page">
        <div className="food-layout">
          <aside className="food-sidebar glass-panel">
            <h3>SEARCH &amp; FILTER</h3>

            <label htmlFor="food-search-input">Search Foods</label>
            <input id="food-search-input" className="glass-input" placeholder="Search (Paneer, Chicken, Oats...)" value={filters.q} onChange={(event) => handleSearchChange(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") applyFilters(); }} />

            <label htmlFor="type-filter">Food Type</label>
            <select id="type-filter" className="glass-input" value={filters.type} onChange={(event) => updateFilter("type", event.target.value)}>
              <option value="">All Types</option>
              {filterOptions.types.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>

            <label htmlFor="category-filter">Category</label>
            <select id="category-filter" className="glass-input" value={filters.category} onChange={(event) => updateFilter("category", event.target.value)}>
              <option value="">All Categories</option>
              {filterOptions.categories.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>

            <label htmlFor="meal-filter">Meal Type</label>
            <select id="meal-filter" className="glass-input" value={filters.meal} onChange={(event) => updateFilter("meal", event.target.value)}>
              <option value="">All Meal Types</option>
              {filterOptions.meals.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>

            <label htmlFor="tag-filter">Diet Tags</label>
            <select id="tag-filter" className="glass-input" value={filters.tag} onChange={(event) => updateFilter("tag", event.target.value)}>
              <option value="">All Diet Tags</option>
              {filterOptions.tags.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>

            <label htmlFor="taste-filter">Taste</label>
            <select id="taste-filter" className="glass-input" value={filters.taste} onChange={(event) => updateFilter("taste", event.target.value)}>
              <option value="">All Tastes</option>
              {filterOptions.tastes.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>

            <label htmlFor="protein-filter">Minimum Protein (g)</label>
            <input id="protein-filter" type="number" min="0" className="glass-input" placeholder="e.g. 20" value={filters.minProtein} onChange={(event) => updateFilter("minProtein", event.target.value)} />

            <label htmlFor="calorie-filter">Maximum Calories</label>
            <input id="calorie-filter" type="number" min="0" className="glass-input" placeholder="e.g. 500" value={filters.maxCalories} onChange={(event) => updateFilter("maxCalories", event.target.value)} />

            <button type="button" className="btn btn-primary btn-full" id="apply-filter" onClick={applyFilters}>APPLY FILTERS</button>
            <button type="button" className="btn btn-secondary btn-full" id="reset-filter" onClick={resetFilters}>RESET FILTERS</button>
          </aside>

          <section className="food-content">
            <div className="food-header">
              <div className="food-search-header">
                <h1>FOOD DATABASE SEARCH</h1>
                <p>Browse 600+ nutrition profiles with calories and macro breakdown.</p>
              </div>
              <select id="sort-foods" className="glass-input" value={sort} onChange={(event) => { setSort(event.target.value); loadFoods(1, filters, event.target.value); }}>
                <option>Name (A-Z)</option>
                <option>Calories Low-High</option>
                <option>Protein High-Low</option>
              </select>
            </div>

            <div className="food-count"><span id="food-count">{displayedRange}</span></div>

            <div id="food-db-grid" className="food-grid">
              {loading ? (
                <p className="empty-state">Loading foods…</p>
              ) : error ? (
                <p className="empty-state">{error}. Check your MongoDB connection and make sure data.json has been imported.</p>
              ) : total === 0 ? (
                <p className="empty-state">The food database is empty. Put your complete data.json beside package.json, then restart the server or run npm run import-foods.</p>
              ) : foods.length === 0 ? (
                <p className="empty-state">No foods match these filters. Try changing your search.</p>
              ) : foods.map((food) => {
                const macros = food.macronutrients || {};
                const tags = Array.isArray(food.diet_tags) ? food.diet_tags : food.diet_tags ? [food.diet_tags] : [];
                const image = food.image_url || food.image || "";
                const calories = Number(macros.calories ?? food.calories ?? 0);
                const protein = Number(macros.protein_g ?? food.protein_g ?? 0);
                const carbs = Number(macros.carbohydrates_g ?? macros.carbs_g ?? food.carbs_g ?? 0);
                const fat = Number(macros.fat_g ?? food.fat_g ?? 0);
                return (
                  <article className="food-card glass-panel" key={food._id || food.id || food.name}>
                    {image ? <img className="food-card-img" loading="lazy" src={image} alt={food.name || "Food"} onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <div className="food-card-img food-image-placeholder" aria-hidden="true" />}
                    <div className="food-card-body">
                      <h3 className="food-card-title">{food.name || "Unnamed food"}</h3>
                      <p className="food-card-meta">{food.category || "Food"}{food.type ? ` · ${food.type}` : ""}</p>
                      {tags.length > 0 && <div className="tag-group">{tags.map((tag, index) => <span className="tag" key={`${tag}-${index}`}>{tag}</span>)}</div>}
                      <div className="macro-stats">
                        <span>{calories} kcal</span>
                        <span>Protein {protein}g</span>
                        <span>Carbs {carbs}g</span>
                        <span>Fat {fat}g</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div id="pagination" className="pagination">
              {!loading && !error && total > 0 && (
                <>
                  <button type="button" id="foods-prev" disabled={page <= 1} onClick={() => loadFoods(page - 1)}>PREVIOUS</button>
                  <span>Page {page} of {pages}</span>
                  <button type="button" id="foods-next" disabled={page >= pages} onClick={() => loadFoods(page + 1)}>NEXT</button>
                </>
              )}
            </div>
          </section>
        </div>
      </main>

      <footer className="footer">MACROVERSE &copy; 2026 | PRECISION REVERSE MACRO CALCULATOR</footer>

      {authOpen && (
        <div id="auth-modal" className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setAuthOpen(false); setAuthError(""); } }}>
          <div className="modal-content glass-panel" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
            <button type="button" id="close-modal" className="modal-close" aria-label="Close" onClick={() => { setAuthOpen(false); setAuthError(""); }}>&times;</button>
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
                <input type="password" id="auth-pass" placeholder="••••••••" autoComplete="current-password" required value={authPass} onChange={(event) => setAuthPass(event.target.value)} />
              </div>
              {authError && <p className="auth-error" role="alert">{authError}</p>}
              <button type="submit" className="btn btn-primary btn-full" disabled={authBusy}>{authBusy ? "PLEASE WAIT…" : "SIGN IN / SIGN UP"}</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default SearchFoods;
