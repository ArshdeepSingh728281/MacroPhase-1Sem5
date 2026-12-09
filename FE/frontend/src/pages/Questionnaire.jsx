import React, { useEffect, useMemo, useState } from "react";

const API_BASE = "https://macroverse-backend-41au.onrender.com/api";

async function apiRequest(path, options = {}) {
  const token = window.localStorage.getItem("mv_token");
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`, {
    ...options,
    headers,
  });

  let result = {};
  try {
    result = await response.json();
  } catch {
    // An empty response body is allowed.
  }

  if (!response.ok) {
    if (response.status === 401) {
      window.localStorage.removeItem("mv_token");
      window.localStorage.removeItem("mv_user");
    }
    throw new Error(result.message || `Request failed (${response.status})`);
  }
  return result;
}

const MV_API = {
  get: (path) => apiRequest(path),
  put: (path, body) =>
    apiRequest(path, { method: "PUT", body: JSON.stringify(body) }),
};

const QUESTIONS = [
  { key: "age", category: "Personal Information", title: "What is your age?", type: "slider", min: 14, max: 80, step: 1, initial: 25, unit: "years" },
  { key: "gender", category: "Personal Information", title: "What is your gender?", type: "radio", initial: "Male", options: ["Male", "Female", "Other"] },
  { key: "height", category: "Personal Information", title: "What is your height?", type: "slider", min: 120, max: 220, step: 1, initial: 175, unit: "cm" },
  { key: "weight", category: "Personal Information", title: "What is your current weight?", type: "slider", min: 40, max: 160, step: 1, initial: 70, unit: "kg" },
  { key: "activity_level", category: "Lifestyle & Activity", title: "How active are you on a normal day?", type: "radio", initial: "Sedentary", options: ["Sedentary (mostly sitting, little movement)", "Lightly active (walking, light exercise 1–3 days/wk)", "Moderately active (exercise 3–5 days/wk)", "Very active (hard training 6–7 days/wk)", "Extremely active (physical job + intense training)"], values: ["Sedentary", "Lightly active", "Moderately active", "Very active", "Extremely active"] },
  { key: "weight_change_target", category: "Goal Setting", title: "How much weight change do you want?", type: "slider", min: -25, max: 25, step: 0.5, initial: -5, unit: "kg", goalLabel: true },
  { key: "target_timeline", category: "Goal Setting", title: "What is your target timeline?", type: "radio", initial: "1–3 months", options: ["1 – 3 Months", "3 – 6 Months", "6+ Months", "No specific timeline"], values: ["1–3 months", "3–6 months", "6+ months", "No specific timeline"] },
  { key: "meals_per_day", category: "Diet & Nutrition", title: "How many meals do you prefer per day?", type: "radio", initial: "3", options: ["2 Meals", "3 Meals", "4 Meals", "5+ Meals"], values: ["2", "3", "4", "5+"] },
  { key: "diet_preference", category: "Diet & Nutrition", title: "What is your diet preference?", type: "radio", initial: "Vegetarian", options: ["Vegetarian", "Non-Vegetarian", "Vegan", "Eggetarian"] },
  { key: "allergies", category: "Diet & Nutrition", title: "Any dietary restrictions or allergies?", type: "radio", initial: "None", options: ["None", "Lactose Intolerant", "Gluten Free", "Nut Allergy"] },
  { key: "daily_steps", category: "Personal Adjustment", title: "How many steps do you walk per day?", type: "radio", initial: "3000–7000", options: ["< 3,000 steps", "3,000 – 7,000 steps", "7,000 – 10,000 steps", "10,000+ steps"], values: ["<3000", "3000–7000", "7000–10000", "10000+"] },
  { key: "weight_trend", category: "Personal Adjustment", title: "Current weight trend:", type: "radio", initial: "Stable", options: ["Increasing", "Stable", "Decreasing"] },
];

function calculateNutritionByDays(data, days) {
  const weight = Number(data.weight) || 70;
  const height = Number(data.height) || 170;
  const age = Number(data.age) || 25;
  const gender = String(data.gender || "male").toLowerCase();
  const activityMap = {
    sedentary: 1.2,
    "lightly active": 1.375,
    light: 1.375,
    "moderately active": 1.55,
    moderate: 1.55,
    "very active": 1.725,
    very: 1.725,
    "extremely active": 1.9,
    "extra active": 1.9,
  };
  const activity = activityMap[String(data.activity_level || "moderately active").toLowerCase()] || 1.55;
  const bmr = 10 * weight + 6.25 * height - 5 * age + (gender.includes("female") ? -161 : 5);
  const maintenance = bmr * activity;
  const change = Number(data.weight_change_target) || 0;
  const adjustment = change === 0
    ? 0
    : Math.min(500, Math.max(150, Math.abs(change) * 7700 / Math.max(Number(days) || 30, 1)));
  const calories = Math.max(1200, Math.round(maintenance + (change > 0 ? adjustment : change < 0 ? -adjustment : 0)));
  const protein = Math.round(Math.max(1.2 * weight, 0.25 * calories / 4));
  const fat = Math.round(Math.max(0.6 * weight, 0.25 * calories / 9));
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  const fiber = Math.round(calories / 1000 * 14);
  return { calories, protein_g: protein, carbohydrates_g: carbs, fat_g: fat, fiber_g: fiber };
}

function calculateGoalTimeline(data) {
  const change = Math.abs(Number(data.weight_change_target) || 0);
  if (!change) return { daysToGoal: 0 };
  return { daysToGoal: Math.min(365, Math.max(15, Math.round(change / 0.4 * 7))) };
}

function Questionnaire() {
  const [formData, setFormData] = useState(() =>
    Object.fromEntries(QUESTIONS.map((question) => [question.key, question.initial]))
  );
  const [currentStep, setCurrentStep] = useState(0);
  const [showPopup, setShowPopup] = useState(false);
  const [days, setDays] = useState(77);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      const token = window.localStorage.getItem("mv_token");
      if (!token) {
        window.location.replace("/");
        return;
      }

      try {
        const response = await MV_API.get("/profile");
        const savedProfile = response.profile || {};
        if (savedProfile.onboarding_completed === true || savedProfile.onboarding_completed === "true") {
          // window.location.replace("/my-meals");
          return;
        }
        if (!cancelled) {
          setFormData((previous) => ({ ...previous, ...savedProfile }));
        }
      } catch (loadError) {
        if (/authentication|token|account|401/i.test(loadError.message)) {
          window.location.replace("/");
          return;
        }
        if (!cancelled) setError(`Could not load saved profile: ${loadError.message}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProfile();
    return () => { cancelled = true; };
  }, []);

  const progress = ((currentStep + 1) / QUESTIONS.length) * 100;
  const currentQuestion = QUESTIONS[currentStep];

  const updateValue = (key, value) => {
    setFormData((previous) => ({ ...previous, [key]: value }));
  };

  const goalChange = Number(formData.weight_change_target) || 0;
  const goalLabel = goalChange > 0
    ? "Weight / Muscle Gain Target"
    : goalChange < 0
      ? "Fat Loss Target"
      : "Maintain Current Weight";

  const macros = useMemo(() => calculateNutritionByDays(formData, days), [formData, days]);
  const targetWeight = (Number(formData.weight || 70) + goalChange).toFixed(1);

  const buildProfile = () => {
    const primaryGoal = goalChange < 0
      ? "Lose fat"
      : goalChange > 0
        ? "Gain weight"
        : "Maintain weight";

    return {
      ...formData,
      primary_goal: primaryGoal,
      onboarding_completed: true,
      calculated_targets: macros,
      goal_timeline: {
        targetWeightKg: Number(targetWeight),
        bodyWeightChangeKg: Math.abs(goalChange),
        daysToGoal: goalChange === 0 ? 0 : days,
      },
    };
  };

  const saveProfile = async () => {
    const payload = buildProfile();
    const result = await MV_API.put("/profile", payload);
    return { ...payload, ...(result.profile || {}) };
  };

  const handleNext = async () => {
    setError("");
    if (currentStep < QUESTIONS.length - 1) {
      setCurrentStep((step) => step + 1);
      return;
    }

    if (saving) return;
    setSaving(true);
    try {
      const timeline = calculateGoalTimeline(formData);
      const defaultDays = Number(timeline.daysToGoal) || 30;
      setDays(defaultDays);
      // Save the completed questionnaire before displaying the confirmation summary.
      const payload = {
        ...formData,
        primary_goal: goalChange < 0 ? "Lose fat" : goalChange > 0 ? "Gain weight" : "Maintain weight",
        onboarding_completed: true,
        calculated_targets: calculateNutritionByDays(formData, defaultDays),
        goal_timeline: {
          targetWeightKg: Number(targetWeight),
          bodyWeightChangeKg: Math.abs(goalChange),
          daysToGoal: goalChange === 0 ? 0 : defaultDays,
        },
      };
      await MV_API.put("/profile", payload);
      setFormData(payload);
      setShowPopup(true);
    } catch (saveError) {
      setError(`We couldn't save your questionnaire. Please try again. ${saveError.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await saveProfile();
      window.location.href = "/my-meals";
    } catch (saveError) {
      setError(`Your profile is not saved yet. Please try again. ${saveError.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <>
        <style>{`:root {
      --bg-space: #F8FAFC;
      --card-bg: #FFFFFF;
      --border-color: rgba(15, 23, 42, 0.12);
      --navy-main: #0F172A;
      --orange-accent: #E85D04;
      --orange-glow: rgba(232, 93, 4, 0.25);
      --text-main: #0F172A;
      --text-muted: #64748B;
      --input-bg: #F1F5F9;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }

    body {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      background-color: var(--bg-space);
      background-image: 
        radial-gradient(circle at 50% 0%, rgba(232, 93, 4, 0.08) 0%, transparent 50%),
        radial-gradient(circle at 85% 90%, rgba(15, 23, 42, 0.05) 0%, transparent 45%),
        linear-gradient(to right, rgba(15, 23, 42, 0.03) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(15, 23, 42, 0.03) 1px, transparent 1px);
      background-size: 100% 100%, 100% 100%, 36px 36px, 36px 36px;
      color: var(--text-main);
      padding: 1.5rem;
      overflow-x: hidden;
    }

    .brand-header {
      text-align: center;
      margin-bottom: 2rem;
    }

    .brand-logo {
      font-size: 2.25rem;
      font-weight: 900;
      letter-spacing: -0.04em;
      color: var(--navy-main);
      text-decoration: none;
      text-transform: uppercase;
      display: inline-block;
      margin-bottom: 0.75rem;
    }

    .brand-logo span {
      color: var(--orange-accent);
    }

    .brand-subtitle {
      color: var(--navy-main);
      font-size: 0.85rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      background: rgba(232, 93, 4, 0.1);
      padding: 0.55rem 1.25rem;
      border-radius: 9999px;
      border: 1px solid rgba(232, 93, 4, 0.3);
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      box-shadow: 0 4px 15px rgba(232, 93, 4, 0.12);
    }

    .quest-card {
      width: 100%;
      max-width: 620px;
      padding: 2.5rem;
      border-radius: 20px;
      background: var(--card-bg);
      border: 2px solid var(--border-color);
      box-shadow: 0 20px 40px -15px rgba(15, 23, 42, 0.08),
                  0 0 30px rgba(232, 93, 4, 0.05);
      position: relative;
    }

    .progress-meta {
      display: flex;
      justify-content: space-between;
      margin-bottom: 0.6rem;
      font-size: 0.75rem;
      font-weight: 800;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.1em;
    }

    .progress-meta span:last-child {
      color: var(--orange-accent);
    }

    .progress-container {
      width: 100%;
      height: 8px;
      background: var(--input-bg);
      border-radius: 9999px;
      overflow: hidden;
      margin-bottom: 2.5rem;
    }

    .progress-bar {
      height: 100%;
      width: 0%;
      background: var(--orange-accent);
      box-shadow: 0 0 10px var(--orange-glow);
      transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .question-step {
      display: none;
      animation: fadeInSlide 0.35s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    .question-step.active {
      display: block;
    }

    .step-category {
      font-size: 0.75rem;
      font-weight: 900;
      color: var(--orange-accent);
      text-transform: uppercase;
      letter-spacing: 0.12em;
      margin-bottom: 0.5rem;
    }

    .step-title {
      font-size: 1.35rem;
      font-weight: 800;
      line-height: 1.35;
      color: var(--navy-main);
      margin-bottom: 1.75rem;
      letter-spacing: -0.02em;
    }

    .slider-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.25rem;
      padding: 0.5rem 0;
    }

    .slider-value-display {
      font-size: 3rem;
      font-weight: 900;
      color: var(--navy-main);
      letter-spacing: -0.03em;
    }

    .slider-value-display span {
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--orange-accent);
    }

    .slider-sublabel {
      font-size: 0.85rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--text-muted);
    }

    input[type="range"] {
      -webkit-appearance: none;
      width: 100%;
      height: 8px;
      border-radius: 9999px;
      background-color: #0f172a24;
      outline: none;
    }

    input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: var(--orange-accent);
      border: 3px solid #FFFFFF;
      cursor: pointer;
      box-shadow: 0 0 12px var(--orange-glow);
      transition: all 0.2s ease;
    }

    input[type="range"]::-webkit-slider-thumb:hover {
      transform: scale(1.15);
      box-shadow: 0 0 18px var(--orange-accent);
    }

    .radio-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 0.75rem;
      max-height: 320px;
      overflow-y: auto;
      padding-right: 4px;
    }

    .radio-card {
      position: relative;
      display: flex;
      align-items: center;
      padding: 1rem 1.25rem;
      border-radius: 12px;
      background: var(--navy-main);
      border: 2px solid transparent;
      cursor: pointer;
      user-select: none;
      transition: all 0.2s ease;
    }

    .radio-card:hover {
      border-color: rgba(232, 93, 4, 0.5);
      transform: translateY(-2px);
    }

    .radio-card input[type="radio"] {
      appearance: none;
      -webkit-appearance: none;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.4);
      outline: none;
      margin-right: 1rem;
      transition: all 0.2s ease;
      flex-shrink: 0;
      pointer-events: none;
    }

    .radio-card input[type="radio"]:checked {
      border-color: var(--orange-accent);
      background: var(--orange-accent);
      box-shadow: 0 0 10px var(--orange-glow);
    }

    .radio-card label {
      font-size: 0.95rem;
      font-weight: 700;
      color: rgba(255, 255, 255, 0.8);
      cursor: pointer;
      width: 100%;
      pointer-events: none;
      transition: color 0.2s ease;
    }

    .radio-card input[type="radio"]:checked + label {
      color: #FFFFFF;
    }

    .radio-card.selected {
      background: var(--navy-main);
      border-color: var(--orange-accent);
      box-shadow: 0 0 15px var(--orange-glow);
    }

    .nav-buttons {
      display: flex;
      justify-content: space-between;
      margin-top: 2.5rem;
      gap: 1rem;
    }

    .btn-quest {
      padding: 0.9rem 2rem;
      font-size: 0.85rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      border-radius: 8px;
      cursor: pointer;
      border: none;
      transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .btn-prev {
      background: transparent;
      color: var(--navy-main);
      border: 2px solid var(--navy-main);
    }

    .btn-prev:hover {
      background: var(--navy-main);
      color: #FFFFFF;
    }

    .btn-next {
      background: var(--orange-accent);
      color: #FFFFFF;
      box-shadow: 0 4px 15px var(--orange-glow);
      margin-left: auto;
    }

    .btn-next:hover {
      box-shadow: 0 6px 20px rgba(232, 93, 4, 0.4);
      transform: translateY(-2px);
    }

    /* POPUP MODAL STYLING */
    .popup-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(5px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      opacity: 0;
      visibility: hidden;
      transition: all 0.25s ease;
    }

    .popup-overlay.active {
      opacity: 1;
      visibility: visible;
    }

    .popup-box {
      background: var(--card-bg);
      border: 2px solid var(--border-color);
      border-radius: 20px;
      padding: 2rem;
      width: 90%;
      max-width: 500px;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.3);
      transform: scale(0.95);
      transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .popup-overlay.active .popup-box {
      transform: scale(1);
    }

    .popup-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      background: rgba(232, 93, 4, 0.1);
      color: var(--orange-accent);
      border-radius: 50%;
      font-size: 1.35rem;
      font-weight: 900;
      margin-bottom: 0.5rem;
      border: 2px solid var(--orange-accent);
      box-shadow: 0 0 15px var(--orange-glow);
    }

    .popup-title {
      font-size: 1.25rem;
      font-weight: 900;
      color: var(--navy-main);
      margin-bottom: 0.25rem;
      letter-spacing: -0.02em;
    }

    .popup-timeline-banner {
      background: var(--navy-main);
      color: #FFFFFF;
      padding: 0.85rem 1rem;
      border-radius: 10px;
      font-size: 0.88rem;
      font-weight: 600;
      line-height: 1.4;
      margin: 0.85rem 0;
      border-left: 4px solid var(--orange-accent);
    }

    .popup-timeline-banner span {
      color: var(--orange-accent);
      font-weight: 900;
    }

    /* DAYS SLIDER IN POPUP */
    .popup-slider-box {
      background: var(--input-bg);
      padding: 1rem;
      border-radius: 12px;
      margin-bottom: 1.25rem;
      border: 1px solid var(--border-color);
    }

    .popup-slider-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.5rem;
      font-size: 0.78rem;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--navy-main);
    }

    .popup-slider-header span:last-child {
      color: var(--orange-accent);
      font-size: 0.95rem;
    }

    .macro-summary-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.65rem;
      margin-bottom: 1.5rem;
    }

    .macro-tile {
      background: var(--input-bg);
      border-radius: 10px;
      padding: 0.75rem;
      text-align: center;
      border: 1px solid var(--border-color);
    }

    .macro-tile.calories-tile {
      grid-column: span 2;
      background: rgba(232, 93, 4, 0.08);
      border-color: rgba(232, 93, 4, 0.3);
    }

    .macro-tile .label {
      font-size: 0.68rem;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--text-muted);
      margin-bottom: 0.2rem;
    }

    .macro-tile .val {
      font-size: 1.25rem;
      font-weight: 900;
      color: var(--navy-main);
    }

    .macro-tile.calories-tile .val {
      color: var(--orange-accent);
      font-size: 1.6rem;
    }

    .popup-actions {
      display: flex;
      gap: 0.75rem;
    }

    .btn-popup {
      flex: 1;
      padding: 0.85rem;
      font-size: 0.8rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .btn-popup-secondary {
      background: transparent;
      color: var(--navy-main);
      border: 2px solid var(--navy-main);
    }

    .btn-popup-secondary:hover {
      background: var(--navy-main);
      color: #FFFFFF;
    }

    .btn-popup-primary {
      background: var(--orange-accent);
      color: #FFFFFF;
      border: none;
      box-shadow: 0 4px 15px var(--orange-glow);
    }

    .btn-popup-primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(232, 93, 4, 0.4);
    }

    @keyframes fadeInSlide {
      from { opacity: 0; transform: translateY(12px); }
      to { opacity: 1; transform: translateY(0); }
    }
.questionnaire-loading {
  color: #0F172A;
  font-weight: 800;
  padding: 3rem;
  text-align: center;
}
.questionnaire-error {
  color: #b42318;
  font-size: 0.85rem;
  font-weight: 700;
  line-height: 1.5;
  margin-top: 1rem;
}
.radio-card {
  width: 100%;
  text-align: left;
}
.radio-card span {
  color: rgba(255, 255, 255, 0.8);
  font-size: 0.95rem;
  font-weight: 700;
}
.radio-card.selected span {
  color: #fff;
}
`}</style>
        <div className="questionnaire-loading">Loading your profile…</div>
      </>
    );
  }

  return (
    <>
      <style>{`:root {
      --bg-space: #F8FAFC;
      --card-bg: #FFFFFF;
      --border-color: rgba(15, 23, 42, 0.12);
      --navy-main: #0F172A;
      --orange-accent: #E85D04;
      --orange-glow: rgba(232, 93, 4, 0.25);
      --text-main: #0F172A;
      --text-muted: #64748B;
      --input-bg: #F1F5F9;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }

    body {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      background-color: var(--bg-space);
      background-image: 
        radial-gradient(circle at 50% 0%, rgba(232, 93, 4, 0.08) 0%, transparent 50%),
        radial-gradient(circle at 85% 90%, rgba(15, 23, 42, 0.05) 0%, transparent 45%),
        linear-gradient(to right, rgba(15, 23, 42, 0.03) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(15, 23, 42, 0.03) 1px, transparent 1px);
      background-size: 100% 100%, 100% 100%, 36px 36px, 36px 36px;
      color: var(--text-main);
      padding: 1.5rem;
      overflow-x: hidden;
    }

    .brand-header {
      text-align: center;
      margin-bottom: 2rem;
    }

    .brand-logo {
      font-size: 2.25rem;
      font-weight: 900;
      letter-spacing: -0.04em;
      color: var(--navy-main);
      text-decoration: none;
      text-transform: uppercase;
      display: inline-block;
      margin-bottom: 0.75rem;
    }

    .brand-logo span {
      color: var(--orange-accent);
    }

    .brand-subtitle {
      color: var(--navy-main);
      font-size: 0.85rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      background: rgba(232, 93, 4, 0.1);
      padding: 0.55rem 1.25rem;
      border-radius: 9999px;
      border: 1px solid rgba(232, 93, 4, 0.3);
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      box-shadow: 0 4px 15px rgba(232, 93, 4, 0.12);
    }

    .quest-card {
      width: 100%;
      max-width: 620px;
      padding: 2.5rem;
      border-radius: 20px;
      background: var(--card-bg);
      border: 2px solid var(--border-color);
      box-shadow: 0 20px 40px -15px rgba(15, 23, 42, 0.08),
                  0 0 30px rgba(232, 93, 4, 0.05);
      position: relative;
    }

    .progress-meta {
      display: flex;
      justify-content: space-between;
      margin-bottom: 0.6rem;
      font-size: 0.75rem;
      font-weight: 800;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.1em;
    }

    .progress-meta span:last-child {
      color: var(--orange-accent);
    }

    .progress-container {
      width: 100%;
      height: 8px;
      background: var(--input-bg);
      border-radius: 9999px;
      overflow: hidden;
      margin-bottom: 2.5rem;
    }

    .progress-bar {
      height: 100%;
      width: 0%;
      background: var(--orange-accent);
      box-shadow: 0 0 10px var(--orange-glow);
      transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .question-step {
      display: none;
      animation: fadeInSlide 0.35s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    .question-step.active {
      display: block;
    }

    .step-category {
      font-size: 0.75rem;
      font-weight: 900;
      color: var(--orange-accent);
      text-transform: uppercase;
      letter-spacing: 0.12em;
      margin-bottom: 0.5rem;
    }

    .step-title {
      font-size: 1.35rem;
      font-weight: 800;
      line-height: 1.35;
      color: var(--navy-main);
      margin-bottom: 1.75rem;
      letter-spacing: -0.02em;
    }

    .slider-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.25rem;
      padding: 0.5rem 0;
    }

    .slider-value-display {
      font-size: 3rem;
      font-weight: 900;
      color: var(--navy-main);
      letter-spacing: -0.03em;
    }

    .slider-value-display span {
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--orange-accent);
    }

    .slider-sublabel {
      font-size: 0.85rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--text-muted);
    }

    input[type="range"] {
      -webkit-appearance: none;
      width: 100%;
      height: 8px;
      border-radius: 9999px;
      background-color: #0f172a24;
      outline: none;
    }

    input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: var(--orange-accent);
      border: 3px solid #FFFFFF;
      cursor: pointer;
      box-shadow: 0 0 12px var(--orange-glow);
      transition: all 0.2s ease;
    }

    input[type="range"]::-webkit-slider-thumb:hover {
      transform: scale(1.15);
      box-shadow: 0 0 18px var(--orange-accent);
    }

    .radio-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 0.75rem;
      max-height: 320px;
      overflow-y: auto;
      padding-right: 4px;
    }

    .radio-card {
      position: relative;
      display: flex;
      align-items: center;
      padding: 1rem 1.25rem;
      border-radius: 12px;
      background: var(--navy-main);
      border: 2px solid transparent;
      cursor: pointer;
      user-select: none;
      transition: all 0.2s ease;
    }

    .radio-card:hover {
      border-color: rgba(232, 93, 4, 0.5);
      transform: translateY(-2px);
    }

    .radio-card input[type="radio"] {
      appearance: none;
      -webkit-appearance: none;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.4);
      outline: none;
      margin-right: 1rem;
      transition: all 0.2s ease;
      flex-shrink: 0;
      pointer-events: none;
    }

    .radio-card input[type="radio"]:checked {
      border-color: var(--orange-accent);
      background: var(--orange-accent);
      box-shadow: 0 0 10px var(--orange-glow);
    }

    .radio-card label {
      font-size: 0.95rem;
      font-weight: 700;
      color: rgba(255, 255, 255, 0.8);
      cursor: pointer;
      width: 100%;
      pointer-events: none;
      transition: color 0.2s ease;
    }

    .radio-card input[type="radio"]:checked + label {
      color: #FFFFFF;
    }

    .radio-card.selected {
      background: var(--navy-main);
      border-color: var(--orange-accent);
      box-shadow: 0 0 15px var(--orange-glow);
    }

    .nav-buttons {
      display: flex;
      justify-content: space-between;
      margin-top: 2.5rem;
      gap: 1rem;
    }

    .btn-quest {
      padding: 0.9rem 2rem;
      font-size: 0.85rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      border-radius: 8px;
      cursor: pointer;
      border: none;
      transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .btn-prev {
      background: transparent;
      color: var(--navy-main);
      border: 2px solid var(--navy-main);
    }

    .btn-prev:hover {
      background: var(--navy-main);
      color: #FFFFFF;
    }

    .btn-next {
      background: var(--orange-accent);
      color: #FFFFFF;
      box-shadow: 0 4px 15px var(--orange-glow);
      margin-left: auto;
    }

    .btn-next:hover {
      box-shadow: 0 6px 20px rgba(232, 93, 4, 0.4);
      transform: translateY(-2px);
    }

    /* POPUP MODAL STYLING */
    .popup-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(5px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      opacity: 0;
      visibility: hidden;
      transition: all 0.25s ease;
    }

    .popup-overlay.active {
      opacity: 1;
      visibility: visible;
    }

    .popup-box {
      background: var(--card-bg);
      border: 2px solid var(--border-color);
      border-radius: 20px;
      padding: 2rem;
      width: 90%;
      max-width: 500px;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.3);
      transform: scale(0.95);
      transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .popup-overlay.active .popup-box {
      transform: scale(1);
    }

    .popup-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      background: rgba(232, 93, 4, 0.1);
      color: var(--orange-accent);
      border-radius: 50%;
      font-size: 1.35rem;
      font-weight: 900;
      margin-bottom: 0.5rem;
      border: 2px solid var(--orange-accent);
      box-shadow: 0 0 15px var(--orange-glow);
    }

    .popup-title {
      font-size: 1.25rem;
      font-weight: 900;
      color: var(--navy-main);
      margin-bottom: 0.25rem;
      letter-spacing: -0.02em;
    }

    .popup-timeline-banner {
      background: var(--navy-main);
      color: #FFFFFF;
      padding: 0.85rem 1rem;
      border-radius: 10px;
      font-size: 0.88rem;
      font-weight: 600;
      line-height: 1.4;
      margin: 0.85rem 0;
      border-left: 4px solid var(--orange-accent);
    }

    .popup-timeline-banner span {
      color: var(--orange-accent);
      font-weight: 900;
    }

    /* DAYS SLIDER IN POPUP */
    .popup-slider-box {
      background: var(--input-bg);
      padding: 1rem;
      border-radius: 12px;
      margin-bottom: 1.25rem;
      border: 1px solid var(--border-color);
    }

    .popup-slider-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.5rem;
      font-size: 0.78rem;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--navy-main);
    }

    .popup-slider-header span:last-child {
      color: var(--orange-accent);
      font-size: 0.95rem;
    }

    .macro-summary-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.65rem;
      margin-bottom: 1.5rem;
    }

    .macro-tile {
      background: var(--input-bg);
      border-radius: 10px;
      padding: 0.75rem;
      text-align: center;
      border: 1px solid var(--border-color);
    }

    .macro-tile.calories-tile {
      grid-column: span 2;
      background: rgba(232, 93, 4, 0.08);
      border-color: rgba(232, 93, 4, 0.3);
    }

    .macro-tile .label {
      font-size: 0.68rem;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--text-muted);
      margin-bottom: 0.2rem;
    }

    .macro-tile .val {
      font-size: 1.25rem;
      font-weight: 900;
      color: var(--navy-main);
    }

    .macro-tile.calories-tile .val {
      color: var(--orange-accent);
      font-size: 1.6rem;
    }

    .popup-actions {
      display: flex;
      gap: 0.75rem;
    }

    .btn-popup {
      flex: 1;
      padding: 0.85rem;
      font-size: 0.8rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .btn-popup-secondary {
      background: transparent;
      color: var(--navy-main);
      border: 2px solid var(--navy-main);
    }

    .btn-popup-secondary:hover {
      background: var(--navy-main);
      color: #FFFFFF;
    }

    .btn-popup-primary {
      background: var(--orange-accent);
      color: #FFFFFF;
      border: none;
      box-shadow: 0 4px 15px var(--orange-glow);
    }

    .btn-popup-primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(232, 93, 4, 0.4);
    }

    @keyframes fadeInSlide {
      from { opacity: 0; transform: translateY(12px); }
      to { opacity: 1; transform: translateY(0); }
    }
.questionnaire-loading {
  color: #0F172A;
  font-weight: 800;
  padding: 3rem;
  text-align: center;
}
.questionnaire-error {
  color: #b42318;
  font-size: 0.85rem;
  font-weight: 700;
  line-height: 1.5;
  margin-top: 1rem;
}
.radio-card {
  width: 100%;
  text-align: left;
}
.radio-card span {
  color: rgba(255, 255, 255, 0.8);
  font-size: 0.95rem;
  font-weight: 700;
}
.radio-card.selected span {
  color: #fff;
}
`}</style>
      <div className="brand-header">
        <a href="/" className="brand-logo">MACRO<span>VERSE</span></a>
        <div>
          <span className="brand-subtitle">⚡ It will take only 2 mins to start your goal</span>
        </div>
      </div>

      <main className="quest-card">
        <div className="progress-meta">
          <span>Question {currentStep + 1} of {QUESTIONS.length}</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="progress-container">
          <div className="progress-bar" style={{ width: `${progress}%` }} />
        </div>

        <form onSubmit={(event) => event.preventDefault()}>
          <section className="question-step active" key={currentQuestion.key}>
            <div className="step-category">{currentQuestion.category}</div>
            <h1 className="step-title">{currentQuestion.title}</h1>

            {currentQuestion.type === "slider" ? (
              <div className="slider-container">
                <div className="slider-value-display">
                  <span>
                    {currentQuestion.key === "weight_change_target" && goalChange > 0
                      ? `+${formData[currentQuestion.key]}`
                      : formData[currentQuestion.key]}
                  </span>{" "}
                  <span>{currentQuestion.unit}</span>
                </div>
                {currentQuestion.goalLabel && (
                  <div className="slider-sublabel">{goalLabel}</div>
                )}
                <input
                  type="range"
                  min={currentQuestion.min}
                  max={currentQuestion.max}
                  step={currentQuestion.step}
                  value={formData[currentQuestion.key]}
                  onChange={(event) => updateValue(currentQuestion.key, Number(event.target.value))}
                  aria-label={currentQuestion.title}
                />
              </div>
            ) : (
              <div className="radio-grid">
                {currentQuestion.options.map((option, index) => {
                  const value = currentQuestion.values?.[index] ?? option;
                  const selected = String(formData[currentQuestion.key]) === String(value);
                  return (
                    <label
                      className={`radio-card${selected ? " selected" : ""}`}
                      key={value}
                    >
                      <input
                        type="radio"
                        name={currentQuestion.key}
                        value={value}
                        checked={selected}
                        onChange={() => updateValue(currentQuestion.key, value)}
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          {error && <p className="questionnaire-error" role="alert">{error}</p>}

          <div className="nav-buttons">
            <button
              type="button"
              className="btn-quest btn-prev"
              style={{ visibility: currentStep === 0 ? "hidden" : "visible" }}
              onClick={() => setCurrentStep((step) => Math.max(0, step - 1))}
              disabled={saving}
            >
              BACK
            </button>
            <button
              type="button"
              className="btn-quest btn-next"
              onClick={handleNext}
              disabled={saving}
            >
              {saving ? "SAVING PROFILE…" : currentStep === QUESTIONS.length - 1 ? "INITIALIZE PROFILE" : "NEXT"}
            </button>
          </div>
        </form>
      </main>

      <div className={`popup-overlay${showPopup ? " active" : ""}`} aria-hidden={!showPopup}>
        <div className="popup-box" role="dialog" aria-modal="true" aria-labelledby="popup-title">
          <div className="popup-badge">✓</div>
          <h2 className="popup-title" id="popup-title">TARGETS CALIBRATED</h2>

          <div className="popup-timeline-banner">
            {goalChange === 0 ? (
              <>Follow these targets <span>every day</span> to maintain your weight.</>
            ) : (
              <>To reach <span>{targetWeight}kg</span>, follow these targets every day for <span>{days} days</span>.</>
            )}
          </div>

          {goalChange !== 0 && (
            <div className="popup-slider-box">
              <div className="popup-slider-header">
                <span>Adjust Duration Timeline</span>
                <span>{days} Days</span>
              </div>
              <input
                type="range"
                min={15}
                max={365}
                step={1}
                value={days}
                onChange={(event) => setDays(Number(event.target.value))}
                aria-label="Adjust duration timeline"
              />
            </div>
          )}

          <div className="macro-summary-grid">
            <div className="macro-tile calories-tile">
              <div className="label">Daily Calories</div>
              <div className="val">{macros.calories} kcal</div>
            </div>
            <div className="macro-tile">
              <div className="label">Protein</div>
              <div className="val">{macros.protein_g}g</div>
            </div>
            <div className="macro-tile">
              <div className="label">Carbs</div>
              <div className="val">{macros.carbohydrates_g}g</div>
            </div>
            <div className="macro-tile">
              <div className="label">Fats</div>
              <div className="val">{macros.fat_g}g</div>
            </div>
            <div className="macro-tile">
              <div className="label">Fiber</div>
              <div className="val">{macros.fiber_g}g</div>
            </div>
          </div>

          {error && <p className="questionnaire-error" role="alert">{error}</p>}
          <div className="popup-actions">
            <button
              type="button"
              className="btn-popup btn-popup-secondary"
              onClick={() => setShowPopup(false)}
              disabled={saving}
            >
              CHANGE GOAL
            </button>
            <button
              type="button"
              className="btn-popup btn-popup-primary"
              onClick={handleConfirm}
              disabled={saving}
            >
              {saving ? "SAVING…" : "CONTINUE TO MEALS"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default Questionnaire;
