import React, { useEffect, useMemo, useState } from "react";
import Footer from "../components/footer.jsx";
import Header from "../components/header.jsx";
import IndexAlgorithmicSection from "../components/indexAlgorithmicSection.jsx";
import IndexAuthModal from "../components/indexAuthModal.jsx";
import IndexBodyTypeSection from "../components/indexBodyTypeSection.jsx";
import IndexCallToActionSection from "../components/indexCallToActionSection.jsx";
import IndexFoodRegistrySection from "../components/indexFoodRegistrySection.jsx";
import IndexHeroSection from "../components/indexHeroSection.jsx";
import IndexHowItWorksSection from "../components/indexHowItWorksSection.jsx";
import IndexMacroBreakdownSection from "../components/indexMacroBreakdownSection.jsx";
import IndexMealPrepSection from "../components/indexMealPrepSection.jsx";
import IndexWorkoutSection from "../components/indexWorkoutSection.jsx";

// MacroVerse homepage + authentication.
// Keep your existing css/style.css file: this component intentionally reuses
// the class names from the supplied HTML so its original design is retained.

const API_BASE = String(
  typeof window !== "undefined"
    ? window.MV_API_BASE || "https://macroverse-backend-41au.onrender.com/api"
    : "https://macroverse-backend-41au.onrender.com/api"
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
        window.MV_API_BASE || "https://macroverse-backend-41au.onrender.com/api";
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
      <Header
        handleProtectedClick={handleProtectedClick}
        userEmail={userEmail}
        handleAuthButton={handleAuthButton}
        isLoggedIn={isLoggedIn}
      />

      <main className="container">
        <IndexHeroSection handleProtectedClick={handleProtectedClick} />
        <IndexAlgorithmicSection cards={featureCards} />
        <IndexFoodRegistrySection foodCount={foodCount} />
        <IndexMacroBreakdownSection cards={macroCards} />
        <IndexBodyTypeSection bodyTypes={bodyTypes} />
        <IndexWorkoutSection cards={workoutCards} />
        <IndexHowItWorksSection steps={steps} />
        <IndexMealPrepSection cards={prepCards} />
        <IndexCallToActionSection
          handleProtectedClick={handleProtectedClick}
        />
      </main>

      <Footer />

      <IndexAuthModal
        isOpen={isAuthOpen}
        onClose={closeAuth}
        isSubmitting={isSubmitting}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        authError={authError}
        onSubmit={handleAuthSubmit}
      />
    </>
  );
}

export default Index;
