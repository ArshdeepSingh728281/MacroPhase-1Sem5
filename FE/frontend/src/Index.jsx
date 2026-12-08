import React, { useEffect, useMemo, useState } from "react";

// MacroVerse homepage + authentication.
// Keep your existing css/style.css file: this component intentionally reuses
// the class names from the supplied HTML so its original design is retained.

const API_BASE = String(
  typeof window !== "undefined"
    ? window.MV_API_BASE || "https://macrophase-1sem5.onrender.com/api"
    : "https://macrophase-1sem5.onrender.com/api"
).replace(/\/+$/, "");

async function apiRequest(path, options = {}) {
  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem("mv_token")
      : null;

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) headers.Authorization = `Bearer ${token}`;

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const response = await fetch(`${API_BASE}${normalizedPath}`, {
    ...options,
    headers,
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    // Some server errors may return an empty response body.
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      window.localStorage.removeItem("mv_token");
      window.localStorage.removeItem("mv_user");
    }
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}

const MV_API = {
  get: (path) => apiRequest(path),
  post: (path, body) =>
    apiRequest(path, { method: "POST", body: JSON.stringify(body) }),
  put: (path, body) =>
    apiRequest(path, { method: "PUT", body: JSON.stringify(body) }),
  delete: (path) => apiRequest(path, { method: "DELETE" }),
};

const featureCards = [
  {
    number: "01",
    title: "Smart Combinator",
    description:
      "Scans nutrient combinations using a subset-sum solver to eliminate manual meal logging.",
    graphic: "combination",
  },
  {
    number: "02",
    title: "Dietary Filter",
    description:
      "Prioritizes items based on your selected food preferences and daily target ratios.",
    graphic: "filter",
  },
  {
    number: "03",
    title: "Tolerance Band",
    description:
      "Adjust precision from ±1% to ±15% to balance flexibility and strict target matching.",
    graphic: "slider",
  },
];

const macroCards = [
  {
    image:
      "https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=600&q=80",
    alt: "High Protein Foods",
    badge: "40% PROTEIN",
    badgeClass: "badge-protein",
    title: "MUSCLE REBUILDING",
    description:
      "Sourced from high-biological-value protein items to maximize lean muscle mass retention and recovery post-training.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80",
    alt: "Complex Carbohydrates",
    badge: "40% CARBS",
    badgeClass: "badge-carb",
    title: "GLYCOGEN FUEL",
    description:
      "Complex, low-glycemic carbs structured to maintain steady blood glucose levels during intensive training cycles.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=600&q=80",
    alt: "Healthy Essential Fats",
    badge: "20% HEALTHY FATS",
    badgeClass: "badge-fat",
    title: "HORMONAL SUPPORT",
    description:
      "Essential fatty acids from clean sources formulated for optimal endocrine function and joint health.",
  },
];

const bodyTypes = [
  {
    name: "ECTOMORPH",
    title: "HIGH CARB / BULK",
    description:
      "Higher carbohydrate ratios designed to sustain fast metabolisms and lean muscle building.",
    image:
      "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "MESOMORPH",
    title: "BALANCED SPLIT",
    description:
      "Equalized protein, carb, and fat distribution for optimal athletic performance and recovery.",
    image:
      "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=600&q=80",
    highlighted: true,
  },
  {
    name: "ENDOMORPH",
    title: "HIGH PROTEIN / CUT",
    description:
      "Elevated protein and controlled carbohydrates structured to optimize body recomposition.",
    image:
      "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=600&q=80",
  },
];

const workoutCards = [
  {
    image:
      "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=600&q=80",
    alt: "Strength & Weight Training",
    title: "HYPERTROPHY & STRENGTH",
    description:
      "Ensure precise nitrogen balance during resistance training blocks with protein-heavy meal outputs.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=600&q=80",
    alt: "Endurance & Cardio",
    title: "ENDURANCE & ENERGY",
    description:
      "Optimize stamina through timed carbohydrate loading built directly into your daily solver calculations.",
  },
];

const steps = [
  {
    number: "01",
    title: "Set Daily Targets",
    description:
      "Input your target total calories and desired protein, carb, and fat split in grams.",
  },
  {
    number: "02",
    title: "Run Solver Engine",
    description:
      "Our algorithm scans combinations to find exact meal sets matching your targets.",
  },
  {
    number: "03",
    title: "Save & Track",
    description:
      "Save your favorite meal configurations directly to LocalStorage for fast daily reference.",
  },
];

const prepCards = [
  {
    image:
      "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=80",
    alt: "Meal Prep Containers",
    title: "BATCH PREPARATION",
    description:
      "Scale generated meal sets into weekly prep schedules without losing nutrient accuracy.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=600&q=80",
    alt: "Portion Control",
    title: "PORTION ACCURACY",
    description:
      "Get exact weight outputs in grams for every ingredient to eliminate kitchen scale uncertainty.",
  },
];

function SectionHeader({ badge, title, description, orange = false }) {
  return (
    <div className="section-header reveal">
      <span className={`badge${orange ? " badge-orange" : ""}`}>{badge}</span>
      <h2 className="animate-text">{title}</h2>
      <p className="animate-p">{description}</p>
    </div>
  );
}

function Graphic({ type }) {
  if (type === "combination") {
    return (
      <div className="combinator-graphic">
        <div className="macro-node">PRO<span>40g</span></div>
        <div className="combine-plus">+</div>
        <div className="macro-node">CARB<span>50g</span></div>
        <div className="combine-equals">=</div>
        <div className="macro-node macro-result">MEAL<span>#104</span></div>
      </div>
    );
  }

  if (type === "filter") {
    return (
      <div className="filter-graphic">
        <div className="filter-tag-row">
          <span className="filter-tag tag-active">✓ HIGH PROTEIN</span>
          <span className="filter-tag tag-active">✓ VEGAN</span>
        </div>
        <div className="filter-tag-row">
          <span className="filter-tag tag-inactive">✕ KETO</span>
          <span className="filter-tag tag-active">✓ GLUTEN-FREE</span>
        </div>
      </div>
    );
  }

  return (
    <div className="slider-graphic">
      <div className="slider-track-wrap">
        <div className="slider-fill" />
        <div className="slider-handle" />
      </div>
      <div className="slider-labels">
        <span>±1% STRICT</span>
        <span className="active-val">±5% OPTIMAL</span>
        <span>±15% FLEX</span>
      </div>
    </div>
  );
}

function ImageFeatureCard({ item }) {
  return (
    <article
      className="glass-panel feature-card reveal"
      style={{ padding: 0, overflow: "hidden" }}
    >
      <img
        src={item.image}
        alt={item.alt}
        style={{ width: "100%", height: 180, objectFit: "cover" }}
        loading="lazy"
      />
      <div style={{ padding: "1.75rem" }}>
        {item.badge && (
          <span
            className={`badge ${item.badgeClass}`}
            style={{ marginBottom: "0.5rem" }}
          >
            {item.badge}
          </span>
        )}
        <h3>{item.title}</h3>
        <p>{item.description}</p>
      </div>
    </article>
  );
}

function Index() {
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");
  const [userEmail, setUserEmail] = useState(() =>
    typeof window !== "undefined" ? window.localStorage.getItem("mv_user") || "" : ""
  );
  const [foodCount, setFoodCount] = useState(0);

  const isLoggedIn = useMemo(
    () =>
      typeof window !== "undefined" &&
      Boolean(window.localStorage.getItem("mv_token")),
    [userEmail]
  );

  useEffect(() => {
    // Keep compatibility with the original global API configuration.
    if (typeof window !== "undefined") {
      window.MV_API_BASE =
        window.MV_API_BASE || "https://macrophase-1sem5.onrender.com/api";
      window.MV_API = MV_API;
      window.MV_AUTH = {
        show: () => setIsAuthOpen(true),
        hide: () => setIsAuthOpen(false),
        require: () => {
          if (!window.localStorage.getItem("mv_token")) {
            setIsAuthOpen(true);
            return false;
          }
          return true;
        },
        logout: () => {
          window.localStorage.removeItem("mv_token");
          window.localStorage.removeItem("mv_user");
          setUserEmail("");
          window.location.href = "/index";
        },
      };
    }

    // Reveal elements as they enter the viewport, without requiring GSAP.
    const revealElements = document.querySelectorAll(".reveal");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    revealElements.forEach((element) => observer.observe(element));

    // Animate the food registry counter when its banner becomes visible.
    let counterFrame;
    const counterElement = document.getElementById("food-counter");
    const counterBanner = document.querySelector(".counter-banner");
    let counterStarted = false;

    const counterObserver = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting) || counterStarted) {
          return;
        }
        counterStarted = true;
        const start = performance.now();
        const duration = 1800;

        const tick = (now) => {
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          const value = Math.floor(500 * eased);
          setFoodCount(value);
          if (progress < 1) counterFrame = requestAnimationFrame(tick);
        };

        counterFrame = requestAnimationFrame(tick);
      },
      { threshold: 0.2 }
    );

    if (counterBanner) counterObserver.observe(counterBanner);

    return () => {
      observer.disconnect();
      counterObserver.disconnect();
      if (counterFrame) cancelAnimationFrame(counterFrame);
    };
  }, []);

  const openAuth = () => {
    setAuthError("");
    setIsAuthOpen(true);
  };

  const closeAuth = () => {
    if (!isSubmitting) setIsAuthOpen(false);
  };

  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    const normalizedEmail = email.trim();

    if (!normalizedEmail || !password) return;

    setIsSubmitting(true);
    setAuthError("");

    try {
      let result;

      try {
        result = await MV_API.post("/auth/login", {
          email: normalizedEmail,
          password,
        });
      } catch (error) {
        const accountNotFound =
          /Invalid email or password|Account|not found/i.test(error.message);

        if (!accountNotFound) throw error;

        result = await MV_API.post("/auth/signup", {
          email: normalizedEmail,
          password,
        });
      }

      // Persist the access token immediately after a successful API response.
      // Do not make token storage depend on profile data being present.
      const accessToken =
        typeof result?.token === "string" ? result.token.trim() : "";
      const authenticatedEmail =
        result?.user?.email || normalizedEmail;

      if (!accessToken) {
        throw new Error(
          "Login succeeded but the API response did not contain a valid token."
        );
      }

      try {
        window.localStorage.setItem("mv_token", accessToken);
        window.localStorage.setItem("mv_user", authenticatedEmail);

        // Verify the write so storage failures are surfaced instead of silently
        // redirecting the user into a page that appears logged out.
        const storedToken = window.localStorage.getItem("mv_token");
        if (storedToken !== accessToken) {
          throw new Error("Token could not be verified in browser storage.");
        }
      } catch (storageError) {
        throw new Error(
          `Unable to save your login session in this browser: ${storageError.message}`
        );
      }

      setUserEmail(authenticatedEmail);
      setIsAuthOpen(false);
      setPassword("");

      // A newly-created account can return an empty profile object: { }.
      // Such users must complete onboarding before entering the meal planner.
      const profile = result.user?.profile;
      const profileIsEmpty =
        !profile ||
        typeof profile !== "object" ||
        Array.isArray(profile) ||
        Object.keys(profile).length === 0;

      const onboardingComplete =
        !profileIsEmpty &&
        (profile.onboarding_completed === true ||
          profile.onboarding_completed === "true");

      // Use the requested React route for users with no profile/onboarding data.
      window.location.href = profileIsEmpty || !onboardingComplete
        ? "/questionare"
        : "/my-meals";
    } catch (error) {
      setAuthError(error.message || "Unable to sign in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProtectedClick = (event) => {
    if (!window.localStorage.getItem("mv_token")) {
      event.preventDefault();
      openAuth();
    }
  };

  const handleAuthButton = () => {
    if (isLoggedIn) {
      window.MV_AUTH.logout();
    } else {
      openAuth();
    }
  };

  return (
    <>
      <header className="navbar">
        <a href="/index" className="logo">
          MACRO<span>VERSE</span>
        </a>

        <nav className="nav-links">
          <a href="/index" className="active nav-btn">HOME</a>
          <a
            href="/my-meals"
            className="nav-btn protected-link"
            onClick={handleProtectedClick}
          >
            MY MEALS
          </a>
          <a href="/search-foods" className="nav-btn">ALL FOODS</a>
          <a href="/profile" onClick={handleProtectedClick} className="nav-btn">PROFILE</a>
        </nav>

        <div className="auth-group">
          {userEmail && (
            <span className="user-display">
              USER: {userEmail.toUpperCase()}
            </span>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleAuthButton}
          >
            {isLoggedIn ? "LOGOUT" : "SIGN IN / SIGN UP"}
          </button>
        </div>
      </header>

      <main className="container">
        {/* SECTION 1: HERO */}
        <section
          className="hero-card glass-panel reveal"
          style={{
            background:
              "linear-gradient(90deg, rgba(255, 255, 255, 0.95) 40%, rgba(255, 255, 255, 0.75) 100%), url('https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1400&q=80') center/cover no-repeat",
          }}
        >
          <span className="badge badge-orange">REVERSE MACRO ENGINE</span>
          <h1 className="animate-text">
            HIT YOUR MACROS. <br />
            <span className="highlight">NO GUESSWORK.</span>
          </h1>
          <p className="animate-p">
            Set your target calories and protein/carb/fat split. MacroVerse
            calculates real food combinations that land precisely within your
            tolerance band.
          </p>
          <div className="hero-actions">
            <a
              href="my-meals.html"
              className="btn btn-primary btn-lg protected-link"
              onClick={handleProtectedClick}
            >
              ADD A MEAL PLANNER
            </a>
            <a href="search-foods.html" className="btn btn-secondary btn-lg">
              SEARCH FOODS
            </a>
          </div>
        </section>

        {/* SECTION 2: ALGORITHMIC SUGGESTIONS */}
        <section className="section-padding">
          <SectionHeader
            badge="ALGORITHMIC SUGGESTIONS"
            title="SUGGESTS YOUR CHOICES"
            description="The system evaluates your preferences and builds meal sets customized to your daily nutrition needs."
          />
          <div className="features-grid">
            {featureCards.map((item) => (
              <article
                className="glass-panel feature-card reveal"
                style={{ position: "relative", overflow: "hidden" }}
                key={item.number}
              >
                <div className="graphic-container">
                  <Graphic type={item.graphic} />
                </div>
                <div className="feature-icon">{item.number}</div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 3: FOOD DATABASE */}
        <section className="section-padding">
          <div
            className="counter-banner reveal"
            style={{
              background:
                "linear-gradient(90deg, rgba(15, 23, 42, 0.94) 0%, rgba(15, 23, 42, 0.8) 100%), url('https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1400&q=80') center/cover no-repeat",
            }}
          >
            <div>
              <div className="counter-number">
                <span id="food-counter">{foodCount}</span>+
              </div>
              <p style={{ textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 700 }}>
                Verified Food Registry
              </p>
            </div>
            <div className="counter-text">
              <h3 className="animate-text">EXPANSIVE NUTRITION DATABASE</h3>
              <p className="animate-p">
                Access macro profiles covering whole foods, complex items, and
                sports nutrition essentials.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 4: MACRO BREAKDOWN */}
        <section className="section-padding">
          <SectionHeader
            badge="MACRO MATRIX"
            title="PRECISION NUTRIENT TARGETING"
            description="Engineered macronutrient balances optimized for cellular repair, metabolic efficiency, and glycogen replenishment."
            orange
          />
          <div className="features-grid">
            {macroCards.map((item) => (
              <ImageFeatureCard item={item} key={item.title} />
            ))}
          </div>
        </section>

        {/* SECTION 5: BODY TYPE ADAPTATION */}
        <section className="section-padding">
          <SectionHeader
            badge="TARGETING"
            title="ACCORDING TO YOUR BODY TYPE"
            description="Tailored macro splits engineered specifically for your body composition targets."
          />
          <div className="bodytype-grid">
            {bodyTypes.map((item) => (
              <article
                key={item.name}
                className={`glass-panel bodytype-card reveal${item.highlighted ? " highlight-card" : ""}`}
                style={{
                  background: `linear-gradient(180deg, rgba(255, 255, 255, 0.95) 0%, ${
                    item.highlighted ? "rgba(255, 247, 237, 0.9)" : "rgba(255, 255, 255, 0.85)"
                  } 100%), url('${item.image}') center/cover no-repeat`,
                }}
              >
                <span className={`badge${item.highlighted ? " badge-orange" : ""}`}>
                  {item.name}
                </span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 6: WORKOUT & PERFORMANCE */}
        <section className="section-padding">
          <SectionHeader
            badge="ATHLETIC SYNERGY"
            title="FUEL FOR HIGH PERFORMANCE"
            description="Aligning macro timing with training volume for strength, hypertrophy, and athletic endurance."
          />
          <div className="features-grid">
            {workoutCards.map((item) => (
              <ImageFeatureCard item={item} key={item.title} />
            ))}
          </div>
        </section>

        {/* SECTION 7: HOW IT WORKS */}
        <section className="section-padding">
          <SectionHeader
            badge="WORKFLOW"
            title="HOW IT WORKS"
            description="Three straightforward steps to hit your daily macro targets."
          />
          <div className="steps-grid">
            {steps.map((item) => (
              <article className="glass-panel step-card reveal" key={item.number}>
                <div className="step-num">{item.number}</div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 8: MEAL PREP */}
        <section className="section-padding">
          <SectionHeader
            badge="MEAL ARCHITECTURE"
            title="PREPARATION & BATCH TRACKING"
            description="Streamline cooking schedules with meal configurations built for real-world prep containers."
            orange
          />
          <div className="features-grid">
            {prepCards.map((item) => (
              <ImageFeatureCard item={item} key={item.title} />
            ))}
          </div>
        </section>

        {/* SECTION 9: CALL TO ACTION */}
        <section className="section-padding">
          <div
            className="glass-panel download-banner reveal"
            style={{
              background:
                "linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(255, 247, 237, 0.96) 100%), url('https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&w=1400&q=80') center/cover no-repeat",
            }}
          >
            <h2 className="animate-text">USE THIS &amp; YOUR MEALS ARE SORTED</h2>
            <p className="animate-p">
              Save MacroVerse to your home screen or desktop. Seamless local
              storage tracking without cloud latency.
            </p>
            <div className="app-buttons">
              <a
                href="my-meals.html"
                className="btn btn-primary btn-lg protected-link"
                onClick={handleProtectedClick}
              >
                ADD A MEAL PLANNER NOW
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        MACROVERSE &copy; 2026 | PRECISION REVERSE MACRO CALCULATOR
      </footer>

      {/* AUTH MODAL */}
      {isAuthOpen && (
        <div
          id="auth-modal"
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAuth();
          }}
        >
          <div
            className="modal-content glass-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Close sign in dialog"
              onClick={closeAuth}
              disabled={isSubmitting}
            >
              &times;
            </button>
            <div className="modal-header">
              <h3 id="auth-title">ACCOUNT ACCESS</h3>
              <p>Sign in to unlock the Meal Planner engine.</p>
            </div>

            <form id="auth-form" onSubmit={handleAuthSubmit}>
              <div className="form-group">
                <label htmlFor="auth-user">USERNAME / EMAIL</label>
                <input
                  type="text"
                  id="auth-user"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="USER@macroverse.io"
                  autoComplete="username"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="auth-pass">PASSWORD</label>
                <input
                  type="password"
                  id="auth-pass"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                />
              </div>

              {authError && (
                <p className="auth-error" role="alert">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? "PLEASE WAIT..." : "SIGN IN / SIGN UP"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default Index;
