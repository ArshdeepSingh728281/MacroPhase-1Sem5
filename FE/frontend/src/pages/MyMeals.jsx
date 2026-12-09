import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE = String(
  window.MV_API_BASE || "https://macroverse-backend-41au.onrender.com/api"
).replace(/\/+$/, "");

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

  let data = {};
  try {
    data = await response.json();
  } catch {
    // Some API errors may return an empty response body.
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

const emptyTargets = {
  calories: 2000,
  protein_g: 150,
  carbohydrates_g: 200,
  fat_g: 60,
  fiber_g: 30,
  dailyDelta: 0,
};

const defaultPlanner = () => ({
  weeklyAdherence: [false, false, false, false, false, false, false],
  meals: [
    { id: "m1", name: "Breakfast", foods: [] },
    { id: "m2", name: "Lunch", foods: [] },
    { id: "m3", name: "Dinner", foods: [] },
  ],
});

const n = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const foodMacros = (food = {}) => {
  const m = food.macronutrients || {};
  return {
    calories: n(m.calories ?? food.calories),
    protein_g: n(m.protein_g ?? food.protein_g),
    carbohydrates_g: n(m.carbohydrates_g ?? m.carbs_g ?? food.carbs_g),
    fat_g: n(m.fat_g ?? food.fat_g),
    fiber_g: n(m.fiber_g ?? food.fiber_g),
  };
};

const getEnergyMetrics = (user = {}) => {
  const weight = n(user.weight, 70);
  const height = n(user.height, 175);
  const age = n(user.age, 25);
  const gender = String(user.gender || "male").toLowerCase();
  const activity = user.activity_level || "Moderately active";
  const bmr =
    10 * weight +
    6.25 * height -
    5 * age +
    (gender === "male" ? 5 : -161);
  const multipliers = {
    Sedentary: 1.2,
    "Lightly active": 1.375,
    "Moderately active": 1.55,
    "Very active": 1.725,
    "Extremely active": 1.9,
  };
  return { bmr, tdee: bmr * (multipliers[activity] || 1.55), weight };
};

const calculateNutrition = (profile) => {
  const { tdee, weight } = getEnergyMetrics(profile);
  const change = n(profile.weight_change_target);
  const dailyDelta = change < 0 ? 500 : change > 0 ? 300 : 0;
  const calories = Math.max(
    String(profile.gender || "").toLowerCase() === "female" ? 1200 : 1500,
    Math.round(tdee + (change < 0 ? -dailyDelta : change > 0 ? dailyDelta : 0))
  );
  const protein_g = Math.round(Math.max(weight * 1.2, (calories * 0.25) / 4));
  const fat_g = Math.round(Math.max(weight * 0.6, (calories * 0.25) / 9));
  const fiber_g = Math.round((calories / 1000) * 14);
  const carbohydrates_g = Math.max(
    0,
    Math.round((calories - protein_g * 4 - fat_g * 9) / 4)
  );
  return { calories, protein_g, carbohydrates_g, fat_g, fiber_g, dailyDelta };
};

const calculateGoalTimeline = (profile) => {
  const weight = n(profile.weight, 70);
  const change = n(profile.weight_change_target);
  if (!change) {
    return {
      targetWeightKg: weight,
      bodyWeightChangeKg: 0,
      daysToGoal: 0,
      goalDirection: "maintain",
    };
  }
  const days = Math.round((Math.abs(change) * 7700) / (change < 0 ? 500 : 300));
  return {
    targetWeightKg: Number((weight + change).toFixed(1)),
    bodyWeightChangeKg: Math.abs(change),
    daysToGoal: days,
    goalDirection: change < 0 ? "lose" : "gain",
  };
};

function MacroBars({ values, targets }) {
  const rows = [
    ["Calories", "calories", "kcal"],
    ["Protein", "protein_g", "g"],
    ["Carbs", "carbohydrates_g", "g"],
    ["Fat", "fat_g", "g"],
    ["Fiber", "fiber_g", "g"],
  ];
  return (
    <div className="macro-bars-grid">
      {rows.map(([label, key, unit]) => {
        const value = n(values?.[key]);
        const target = Math.max(1, n(targets?.[key], 1));
        const pct = Math.min(100, Math.round((value / target) * 100));
        return (
          <div className="bar-item" key={key}>
            <div className="bar-label">
              <span>{label}</span>
              <span>{Math.round(value * 10) / 10}{unit} ({pct}%)</span>
            </div>
            <div className="progress-track">
              <div
                className={`progress-fill ${key === "calories" ? "calories-fill" : ""}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function MyMeals() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => window.localStorage.getItem("mv_user") || "");
  const [profile, setProfile] = useState(null);
  const [foods, setFoods] = useState([]);
  const [planner, setPlanner] = useState(defaultPlanner);
  const [targets, setTargets] = useState(emptyTargets);
  const [error, setError] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [finderMealId, setFinderMealId] = useState(null);
  const [finderQuery, setFinderQuery] = useState("");
  const [warningFood, setWarningFood] = useState(null);
  const [draggedMealId, setDraggedMealId] = useState(null);
  const [editingMealId, setEditingMealId] = useState(null);
  const saveTimer = useRef(null);
  const latestSnapshot = useRef(null);

  const token = window.localStorage.getItem("mv_token");

  const consumed = useMemo(() => {
    const totals = { calories: 0, protein_g: 0, carbohydrates_g: 0, fat_g: 0, fiber_g: 0 };
    const ids = new Set();
    planner.meals.forEach((meal) => {
      (meal.foods || []).forEach((entry) => {
        const food = entry.food || entry;
        const qty = n(entry.quantity, 1);
        const macros = foodMacros(food);
        Object.keys(totals).forEach((key) => {
          totals[key] += macros[key] * qty;
        });
        if (food.food_id) ids.add(food.food_id);
      });
    });
    return { totals, ids };
  }, [planner]);

  const goalTimeline = useMemo(
    () => profile?.goal_timeline || calculateGoalTimeline(profile || {}),
    [profile]
  );

  const persist = useCallback(async (snapshot) => {
    if (!snapshot || !window.localStorage.getItem("mv_token")) return;
    setSaveStatus("Saving changes…");
    try {
      await apiRequest("/profile", {
        method: "PUT",
        body: JSON.stringify(snapshot),
      });
      setSaveStatus("All changes saved to your account.");
    } catch (err) {
      setSaveStatus("Could not sync changes. Click to retry.");
      console.error(err);
    }
  }, []);

  const queueSave = useCallback((nextProfile, nextPlanner) => {
    const snapshot = {
      ...nextProfile,
      mealPlannerParent: nextPlanner,
    };
    latestSnapshot.current = snapshot;
    setSaveStatus("Unsaved changes…");
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      persist(latestSnapshot.current);
    }, 450);
  }, [persist]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!token) {
        navigate("/", { replace: true });
        return;
      }
      try {
        const [profileResult, foodResult] = await Promise.all([
          apiRequest("/profile"),
          apiRequest("/foods?limit=5000"),
        ]);
        if (!active) return;
        const loadedProfile = profileResult.profile || {};
        const complete =
          loadedProfile.onboarding_completed === true ||
          loadedProfile.onboarding_completed === "true";
        if (!complete) {
          navigate("/questionaire", { replace: true });
          return;
        }

        const loadedTargets =
          loadedProfile.calculated_targets &&
          Object.keys(loadedProfile.calculated_targets).length
            ? { ...emptyTargets, ...loadedProfile.calculated_targets }
            : calculateNutrition(loadedProfile);
        const loadedPlanner = loadedProfile.mealPlannerParent || defaultPlanner();
        setProfile({
          ...loadedProfile,
          calculated_targets: loadedTargets,
          goal_timeline:
            loadedProfile.goal_timeline || calculateGoalTimeline(loadedProfile),
        });
        setTargets(loadedTargets);
        setPlanner({
          weeklyAdherence: Array.isArray(loadedPlanner.weeklyAdherence)
            ? loadedPlanner.weeklyAdherence
            : defaultPlanner().weeklyAdherence,
          meals: Array.isArray(loadedPlanner.meals) && loadedPlanner.meals.length
            ? loadedPlanner.meals.map((meal, index) => ({
                ...meal,
                id: meal.id || `meal-${index + 1}`,
                foods: Array.isArray(meal.foods) ? meal.foods : [],
              }))
            : defaultPlanner().meals,
        });
        setFoods(Array.isArray(foodResult.items) ? foodResult.items : []);
        setEmail(window.localStorage.getItem("mv_user") || "");
      } catch (err) {
        if (!window.localStorage.getItem("mv_token")) {
          navigate("/", { replace: true });
          return;
        }
        if (active) setError(err.message || "Unable to load your meal planner.");
      }
    };
    load();
    return () => {
      active = false;
      window.clearTimeout(saveTimer.current);
    };
  }, [navigate, token]);

  useEffect(() => {
    if (!profile) return;
    const nextProfile = { ...profile, calculated_targets: targets };
    setProfile(nextProfile);
    queueSave(nextProfile, planner);
    // This effect is intentionally tied to target edits only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targets]);

  useEffect(() => {
    if (!profile) return;
    queueSave(profile, planner);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planner]);

  const setTarget = (key, value) => {
    const updated = { ...targets, [key]: Number(value) };
    if (key === "calories" && profile) {
      const { tdee } = getEnergyMetrics(profile);
      const change = n(profile.weight_change_target);
      updated.dailyDelta = Math.round(change < 0 ? tdee - updated.calories : updated.calories - tdee);
    }
    setTargets(updated);
  };

  const updatePlanner = (updater) => {
    setPlanner((current) => (typeof updater === "function" ? updater(current) : updater));
  };

  const addMeal = () => {
    updatePlanner((current) => ({
      ...current,
      meals: [
        ...current.meals,
        { id: `meal-${Date.now()}`, name: `Meal ${current.meals.length + 1}`, foods: [] },
      ],
    }));
  };

  const removeMeal = (mealId) => {
    if (planner.meals.length <= 1) {
      window.alert("You must keep at least one meal slot.");
      return;
    }
    updatePlanner((current) => ({
      ...current,
      meals: current.meals.filter((meal) => meal.id !== mealId),
    }));
  };

  const renameMeal = (mealId, name) => {
    updatePlanner((current) => ({
      ...current,
      meals: current.meals.map((meal) =>
        meal.id === mealId ? { ...meal, name: name.trim() || meal.name } : meal
      ),
    }));
  };

  const changeQuantity = (mealId, foodIndex, delta) => {
    updatePlanner((current) => ({
      ...current,
      meals: current.meals.map((meal) => {
        if (meal.id !== mealId) return meal;
        const nextFoods = [...meal.foods];
        const entry = nextFoods[foodIndex];
        const quantity = Math.round((n(entry.quantity, 1) + delta) * 10) / 10;
        if (quantity <= 0) nextFoods.splice(foodIndex, 1);
        else nextFoods[foodIndex] = { ...entry, quantity };
        return { ...meal, foods: nextFoods };
      }),
    }));
  };

  const removeFood = (mealId, foodIndex) => {
    updatePlanner((current) => ({
      ...current,
      meals: current.meals.map((meal) =>
        meal.id === mealId
          ? { ...meal, foods: meal.foods.filter((_, index) => index !== foodIndex) }
          : meal
      ),
    }));
  };

  const toggleDay = (index) => {
    updatePlanner((current) => ({
      ...current,
      weeklyAdherence: current.weeklyAdherence.map((value, i) =>
        i === index ? !value : value
      ),
    }));
  };

  const reorderMeal = (targetId) => {
    if (!draggedMealId || draggedMealId === targetId) return;
    updatePlanner((current) => {
      const list = [...current.meals];
      const from = list.findIndex((meal) => meal.id === draggedMealId);
      const to = list.findIndex((meal) => meal.id === targetId);
      if (from < 0 || to < 0) return current;
      const [item] = list.splice(from, 1);
      list.splice(to, 0, item);
      return { ...current, meals: list };
    });
    setDraggedMealId(null);
  };

  const remaining = useMemo(() => ({
    calories: Math.max(0, n(targets.calories) - consumed.totals.calories),
    protein_g: Math.max(0, n(targets.protein_g) - consumed.totals.protein_g),
    carbohydrates_g: Math.max(0, n(targets.carbohydrates_g) - consumed.totals.carbohydrates_g),
    fat_g: Math.max(0, n(targets.fat_g) - consumed.totals.fat_g),
    fiber_g: Math.max(0, n(targets.fiber_g) - consumed.totals.fiber_g),
  }), [targets, consumed]);

  const isVegetarian = useMemo(() => {
    const diet = String(profile?.diet_preference || "").toLowerCase();
    return diet.includes("veg") && !diet.includes("non");
  }, [profile]);

  const scoreFood = (food, mealName = "General") => {
    if (consumed.ids.has(food.food_id)) return -999;
    if (isVegetarian && !["Vegetarian", "Vegan"].includes(food.type)) return -999;
    const m = foodMacros(food);
    const scoreMacro = (value, rem, weight) => rem <= 0 ? -(value * 0.02 * weight) : Math.min(1, value / Math.max(1, rem)) * weight;
    let score =
      scoreMacro(m.protein_g, remaining.protein_g, 3) +
      scoreMacro(m.fiber_g, remaining.fiber_g, 1.5) +
      scoreMacro(m.carbohydrates_g, remaining.carbohydrates_g, 1) +
      scoreMacro(m.fat_g, remaining.fat_g, 1);
    const calorieRatio = m.calories / Math.max(10, remaining.calories);
    if (calorieRatio > 0.5) score -= (calorieRatio - 0.5) * 3;
    const name = mealName.toLowerCase();
    const category = String(food.category || "").toLowerCase();
    if (name.includes("breakfast") && (category.includes("breakfast") || food.taste === "sweet")) score += 0.5;
    if ((name.includes("lunch") || name.includes("dinner")) && /lunch|dinner|salad|curry|rice|roti|meal/.test(category)) score += 0.3;
    return score;
  };

  const currentMeal = planner.meals.find((meal) => meal.id === finderMealId);
  const filteredFoods = useMemo(() => {
    const query = finderQuery.trim().toLowerCase();
    const candidates = foods.filter((food) => {
      if (!query) return true;
      return (
        String(food.name || "").toLowerCase().includes(query) ||
        String(food.category || "").toLowerCase().includes(query)
      );
    });
    return candidates
      .map((food) => ({ food, score: scoreFood(food, currentMeal?.name || "General") }))
      .filter((entry) => entry.score > -999)
      .sort((a, b) => b.score - a.score)
      .slice(0, 15)
      .map((entry) => entry.food);
  }, [foods, finderQuery, finderMealId, planner, remaining, isVegetarian, consumed]);

  const addFood = (food, force = false) => {
    if (!currentMeal) return;
    const projected = consumed.totals.calories + foodMacros(food).calories;
    if (projected > n(targets.calories) && !force) {
      setWarningFood(food);
      return;
    }
    updatePlanner((current) => ({
      ...current,
      meals: current.meals.map((meal) =>
        meal.id === finderMealId
          ? { ...meal, foods: [...meal.foods, { food, quantity: 1 }] }
          : meal
      ),
    }));
    setWarningFood(null);
    setFinderMealId(null);
    setFinderQuery("");
  };

  const logout = () => {
    window.localStorage.removeItem("mv_token");
    window.localStorage.removeItem("mv_user");
    setEmail("");
    navigate("/", { replace: true });
  };

  const saveNow = () => {
    window.clearTimeout(saveTimer.current);
    if (profile) persist({ ...profile, calculated_targets: targets, mealPlannerParent: planner });
  };

  const adherenceCount = planner.weeklyAdherence.filter(Boolean).length;
  const targetRows = [
    ["Daily Calories", "calories", "kcal", 1000, 4000, 10],
    ["Protein", "protein_g", "g", 40, 300, 1],
    ["Carbohydrates", "carbohydrates_g", "g", 20, 500, 1],
    ["Fat", "fat_g", "g", 15, 150, 1],
    ["Fiber", "fiber_g", "g", 10, 60, 1],
    ["Daily Deficit/Surplus (Delta)", "dailyDelta", "kcal", -1000, 1000, 50],
  ];

  if (!token) return null;

  return (
    <>
      <style>{String.raw`:root {
      --bg-light: #FFFFFF;
      --card-bg: #FFFFFF;
      --navy-main: #0F172A;
      --navy-muted: #1E293B;
      --orange-accent: #E85D04;
      --orange-glow: rgba(232, 93, 4, 0.15);
      --border-color: rgba(15, 23, 42, 0.12);
      --text-muted: #64748B;
      --input-bg: #F8FAFC;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }

    body {
      background-color: var(--bg-light);
      color: var(--navy-main);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }

    .hidden { display: none !important; }
/* 
    .navbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem 2.5rem;
      background: var(--navy-main);
      color: #FFFFFF;
    }

    .logo {
      font-size: 1.75rem;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: -0.03em;
      color: #FFFFFF;
      text-decoration: none;
      border:0px;
      box-shadow:0px;
      background:transparent;
    }

    .logo span { color: var(--orange-accent); }

    .nav-links {
      display: flex;
      gap: 1.5rem;
    }

    .nav-btn {
      color: #94A3B8;
      text-decoration: none;
      font-weight: 800;
      font-size: 0.85rem;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      transition: color 0.2s;
    }

    .nav-btn:hover, .nav-btn.active {
      color: #FFFFFF;
    } */

    .auth-group {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .user-display {
      font-size: 0.85rem;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--orange-accent);
    }

    /* .btn-primary {
      background: var(--orange-accent);
      color: #FFFFFF;
      border: none;
      padding: 0.6rem 1.1rem;
      border-radius: 8px;
      font-weight: 900;
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      cursor: pointer;
      transition: all 0.2s;
      box-shadow: 0 4px 12px var(--orange-glow);
    } */

    .btn-primary:hover {
      background: #c94d00;
    }

    .container {
      max-width: 1440px;
      margin: 0 auto;
      padding: 2.5rem 2rem;
      width: 100%;
      flex: 1;
    }

    .page-header {
      margin-bottom: 2rem;
    }

    .page-header h1 {
      font-size: 2.25rem;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: -0.03em;
      color: var(--navy-main);
    }

    .page-header p {
      color: var(--text-muted);
      font-weight: 600;
      font-size: 0.95rem;
      margin-top: 0.25rem;
    }

    .planner-layout {
      display: grid;
      grid-template-columns: 380px 1fr;
      gap: 2rem;
      align-items: start;
    }

    .target-panel {
      background: var(--card-bg);
      border: 2px solid var(--border-color);
      border-radius: 16px;
      padding: 1.75rem;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);
    }

    .panel-title {
      font-size: 1rem;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--navy-main);
      border-bottom: 2px solid var(--border-color);
      padding-bottom: 0.75rem;
      margin-bottom: 1.5rem;
    }

    .meta-badges {
      display: flex;
      gap: 0.5rem;
      margin-bottom: 1.5rem;
      flex-wrap: wrap;
    }

    .badge {
      background: var(--input-bg);
      border: 1px solid var(--border-color);
      padding: 0.4rem 0.75rem;
      border-radius: 6px;
      font-size: 0.75rem;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--navy-main);
    }

    .badge-orange {
      background: rgba(232, 93, 4, 0.1);
      border-color: rgba(232, 93, 4, 0.3);
      color: var(--orange-accent);
    }

    .slider-group {
      margin-bottom: 1.25rem;
    }

    .slider-header {
      display: flex;
      justify-content: space-between;
      font-size: 0.8rem;
      font-weight: 800;
      text-transform: uppercase;
      margin-bottom: 0.4rem;
    }

    .slider-header span:last-child {
      color: var(--orange-accent);
      font-size: 0.95rem;
    }

    input[type="range"] {
      -webkit-appearance: none;
      width: 100%;
      height: 6px;
      background: #E2E8F0;
      border-radius: 9999px;
      outline: none;
    }

    input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--orange-accent);
      cursor: pointer;
      border: 2px solid #FFFFFF;
      box-shadow: 0 0 8px var(--orange-glow);
    }

    .goal-summary-card {
      background: var(--navy-main);
      color: #FFFFFF;
      padding: 1.25rem;
      border-radius: 12px;
      margin-top: 1.5rem;
      border-left: 4px solid var(--orange-accent);
    }

    .goal-summary-card h4 {
      font-size: 0.8rem;
      font-weight: 900;
      text-transform: uppercase;
      color: var(--orange-accent);
      margin-bottom: 0.5rem;
    }

    .goal-summary-card p {
      font-size: 0.85rem;
      font-weight: 600;
      line-height: 1.4;
    }

    .parent-planner {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .overall-progress-card {
      background: var(--card-bg);
      border: 2px solid var(--border-color);
      border-radius: 16px;
      padding: 1.75rem;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);
      transition: border-color 0.3s, box-shadow 0.3s;
    }

    .overall-progress-card.limit-exceeded-card {
      border-color: #EF4444;
      box-shadow: 0 0 20px rgba(239, 68, 68, 0.25);
    }

    .card-top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
    }

    .week-tracker {
      display: flex;
      gap: 0.5rem;
      margin-top: 1.25rem;
      padding-top: 1.25rem;
      border-top: 2px dashed var(--border-color);
    }

    .day-box {
      flex: 1;
      text-align: center;
      padding: 0.6rem 0.25rem;
      border: 2px solid var(--border-color);
      border-radius: 8px;
      cursor: pointer;
      background: var(--input-bg);
      user-select: none;
      transition: all 0.2s;
    }

    .day-box .day-name {
      font-size: 0.7rem;
      font-weight: 900;
      text-transform: uppercase;
      display: block;
      color: var(--text-muted);
    }

    .day-box .day-check {
      font-size: 1rem;
      font-weight: 900;
      margin-top: 0.2rem;
      color: transparent;
    }

    .day-box.completed {
      background: var(--navy-main);
      border-color: var(--navy-main);
    }

    .day-box.completed .day-name { color: rgba(255, 255, 255, 0.7); }
    .day-box.completed .day-check { color: var(--orange-accent); }

    .weekly-target-badge {
      display: inline-block;
      margin-top: 1rem;
      font-size: 0.8rem;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--orange-accent);
      background: rgba(232, 93, 4, 0.08);
      padding: 0.5rem 1rem;
      border-radius: 9999px;
      border: 1px solid rgba(232, 93, 4, 0.2);
    }

    .macro-bars-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
      gap: 0.75rem;
      margin-top: 0.75rem;
    }

    .bar-item {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .bar-label {
      display: flex;
      justify-content: space-between;
      font-size: 0.68rem;
      font-weight: 800;
      text-transform: uppercase;
    }

    .progress-track {
      width: 100%;
      height: 8px;
      background: #E2E8F0;
      border-radius: 9999px;
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      background: var(--navy-main);
      border-radius: 9999px;
      transition: width 0.3s ease, background-color 0.3s ease;
    }

    .progress-fill.calories-fill { background: var(--orange-accent); }

    @keyframes blink-red-bg {
      0%, 100% { background-color: var(--orange-accent); }
      50% { background-color: #EF4444; }
    }

    @keyframes blink-red-text {
      0%, 100% { color: var(--navy-main); }
      50% { color: #EF4444; }
    }

    .limit-exceeded-bar {
      animation: blink-red-bg 1s infinite !important;
    }

    .limit-exceeded-text {
      animation: blink-red-text 1s infinite !important;
      font-weight: 900 !important;
    }

    .meals-header-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 1rem;
    }

    .btn-add-meal {
      background: var(--orange-accent);
      color: #FFFFFF;
      border: none;
      padding: 0.65rem 1.25rem;
      border-radius: 8px;
      font-weight: 900;
      font-size: 0.8rem;
      text-transform: uppercase;
      cursor: pointer;
      box-shadow: 0 4px 12px var(--orange-glow);
    }

    .meal-card {
      background: var(--card-bg);
      border: 2px solid var(--border-color);
      border-radius: 16px;
      padding: 1.5rem;
      margin-top: 1rem;
      box-shadow: 0 8px 25px rgba(15, 23, 42, 0.04);
      position: relative;
      transition: border-color 0.2s, background-color 0.2s, opacity 0.2s;
    }

    .meal-card[draggable="true"] {
      cursor: grab;
    }

    .meal-card[draggable="true"]:active {
      cursor: grabbing;
    }

    .meal-card.dragging {
      opacity: 0.4;
    }

    .meal-card.drag-over {
      border-color: var(--orange-accent);
      background-color: rgba(232, 93, 4, 0.03);
      box-shadow: 0 8px 25px var(--orange-glow);
    }

    .meal-card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid var(--border-color);
      padding-bottom: 1rem;
      margin-bottom: 1rem;
    }

    .meal-title-container {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .meal-drag-handle {
      color: var(--text-muted);
      font-size: 1.25rem;
      cursor: grab;
      user-select: none;
      transition: color 0.2s;
      line-height: 1;
      padding: 0.1rem 0.25rem;
      border-radius: 4px;
    }

    .meal-drag-handle:hover {
      color: var(--orange-accent);
      background: rgba(232, 93, 4, 0.08);
    }

    .meal-title {
      font-size: 1.1rem;
      font-weight: 900;
      text-transform: uppercase;
      color: var(--navy-main);
      cursor: pointer;
      padding: 0.15rem 0.35rem;
      border: 1px solid transparent;
      border-radius: 4px;
      transition: all 0.2s;
    }

    .meal-title:hover {
      background: var(--input-bg);
      border-color: var(--border-color);
    }

    .btn-rename-meal {
      background: transparent;
      border: none;
      color: var(--text-muted);
      cursor: pointer;
      font-size: 0.8rem;
      padding: 0.2rem 0.4rem;
      border-radius: 4px;
      transition: all 0.2s;
    }

    .btn-rename-meal:hover {
      color: var(--orange-accent);
      background: rgba(232, 93, 4, 0.1);
    }

    .meal-name-input {
      font-size: 1.1rem;
      font-weight: 900;
      text-transform: uppercase;
      color: var(--navy-main);
      border: 2px solid var(--orange-accent);
      border-radius: 6px;
      padding: 0.2rem 0.5rem;
      background: #FFF;
      outline: none;
      min-width: 140px;
    }

    .food-item-row {
      display: flex;
      flex-direction: column;
      padding: 0.85rem;
      background: var(--input-bg);
      border-radius: 10px;
      margin-bottom: 0.65rem;
      border: 1px solid var(--border-color);
      gap: 0.75rem;
    }

    .food-info-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .food-info-left {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .food-img-thumb {
      width: 44px;
      height: 44px;
      border-radius: 8px;
      object-fit: cover;
    }

    .food-name-tags strong {
      display: block;
      font-size: 0.85rem;
      font-weight: 800;
      text-transform: uppercase;
    }

    .food-tags-inline {
      display: flex;
      gap: 0.35rem;
      margin-top: 0.2rem;
    }

    .food-tag-tiny {
      font-size: 0.65rem;
      font-weight: 800;
      background: rgba(15, 23, 42, 0.08);
      padding: 0.15rem 0.4rem;
      border-radius: 4px;
      text-transform: uppercase;
    }

    .food-qty-controls {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: #FFFFFF;
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      border: 1px solid var(--border-color);
    }

    .qty-btn {
      background: var(--input-bg);
      border: none;
      width: 26px;
      height: 26px;
      border-radius: 4px;
      font-weight: 900;
      font-size: 1.1rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--navy-main);
      transition: background 0.2s;
    }

    .qty-btn:hover { background: var(--border-color); }

    .qty-display { 
      font-weight: 800; 
      font-size: 0.9rem; 
      min-width: 28px; 
      text-align: center; 
    }

    .btn-remove-food {
      background: transparent;
      border: none;
      color: #EF4444;
      font-weight: 900;
      cursor: pointer;
      padding: 0.3rem 0.5rem;
      font-size: 1.1rem;
    }

    .btn-open-search {
      width: 100%;
      padding: 0.85rem;
      background: #FFFFFF;
      border: 2px dashed var(--orange-accent);
      color: var(--orange-accent);
      border-radius: 10px;
      font-weight: 900;
      text-transform: uppercase;
      font-size: 0.8rem;
      cursor: pointer;
      margin-top: 1rem;
      transition: all 0.2s;
    }

    .btn-open-search:hover {
      background: rgba(232, 93, 4, 0.05);
    }

    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.75);
      backdrop-filter: blur(4px);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1000;
      padding: 1.5rem;
    }

    .modal-overlay.hidden { display: none; }

    .finder-modal {
      background: #FFFFFF;
      border-radius: 20px;
      width: 100%;
      max-width: 900px;
      height: 85vh;
      max-height: 85vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
    }

    .finder-header {
      padding: 1.25rem 1.5rem;
      background: var(--navy-main);
      color: #FFFFFF;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-shrink: 0;
    }

    .finder-header h3 {
      font-size: 1.1rem;
      font-weight: 900;
      text-transform: uppercase;
    }

    .close-modal-btn {
      background: transparent;
      border: none;
      color: #FFFFFF;
      font-size: 1.75rem;
      cursor: pointer;
    }

    .finder-search-bar {
      padding: 1rem 1.5rem;
      background: var(--input-bg);
      border-bottom: 2px solid var(--border-color);
      flex-shrink: 0;
    }

    .finder-search-bar input {
      width: 100%;
      padding: 0.8rem 1.25rem;
      border-radius: 10px;
      border: 2px solid var(--border-color);
      font-size: 0.9rem;
      font-weight: 700;
      outline: none;
    }

    .finder-search-bar input:focus {
      border-color: var(--orange-accent);
    }

    .finder-body {
      padding: 1.5rem;
      overflow-y: auto;
      flex: 1 1 auto;
      min-height: 0;
    }

    .section-label-heading {
      font-size: 0.8rem;
      font-weight: 900;
      text-transform: uppercase;
      color: var(--orange-accent);
      letter-spacing: 0.08em;
      margin-bottom: 1rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .section-label-heading::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--border-color);
    }

    .food-cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 1rem;
      margin-bottom: 2rem;
    }

    .food-card-item {
      background: #FFFFFF;
      border: 2px solid var(--border-color);
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      transition: all 0.2s;
    }

    .food-card-item:hover {
      border-color: var(--orange-accent);
    }

    .food-card-img {
      width: 100%;
      height: 110px;
      object-fit: cover;
    }

    .food-card-content {
      padding: 0.85rem;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 0.5rem;
    }

    .food-card-name {
      font-size: 0.9rem;
      font-weight: 900;
      text-transform: uppercase;
    }

    .btn-add-to-meal {
      width: 100%;
      padding: 0.6rem;
      background: var(--navy-main);
      color: #FFFFFF;
      border: none;
      border-radius: 6px;
      font-weight: 800;
      font-size: 0.75rem;
      text-transform: uppercase;
      cursor: pointer;
      margin-top: 0.5rem;
    }

    .btn-add-to-meal:hover {
      background: var(--orange-accent);
    }

    .auth-modal-box {
      background: #FFFFFF;
      border-radius: 20px;
      width: 100%;
      max-width: 500px;
      overflow: hidden;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
      border: 2px solid var(--border-color);
    }

    .auth-modal-header {
      padding: 1.5rem;
      background: var(--navy-main);
      color: #FFFFFF;
      display: flex;
      justify-content: space-between;
      align-items: center;
      position: relative;
    }

    .auth-modal-header h3 {
      font-size: 1.15rem;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: -0.02em;
    }

    .auth-modal-header h3 span {
      color: var(--orange-accent);
    }

    .auth-modal-body {
      padding: 1.75rem 1.5rem;
    }

    .auth-subtitle {
      font-size: 0.85rem;
      color: var(--text-muted);
      font-weight: 600;
      margin-bottom: 1.5rem;
      line-height: 1.5;
    }

    .auth-field {
      margin-bottom: 1rem;
    }

    .auth-field label {
      display: block;
      font-size: 0.75rem;
      font-weight: 900;
      text-transform: uppercase;
      color: var(--navy-main);
      margin-bottom: 0.35rem;
      letter-spacing: 0.05em;
    }

    .auth-field input {
      width: 100%;
      padding: 0.75rem 1rem;
      border: 2px solid var(--border-color);
      border-radius: 10px;
      font-size: 0.9rem;
      font-weight: 700;
      background: var(--input-bg);
      outline: none;
      transition: border-color 0.2s;
    }

    .auth-field input:focus {
      border-color: var(--orange-accent);
    }

    .auth-submit {
      width: 100%;
      margin-top: 0.75rem;
      padding: 0.85rem;
      background: var(--orange-accent);
      color: #FFFFFF;
      border: none;
      border-radius: 10px;
      font-weight: 900;
      font-size: 0.9rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      cursor: pointer;
      box-shadow: 0 4px 12px var(--orange-glow);
      transition: background 0.2s;
    }

    .auth-submit:hover {
      background: #c94d00;
    }

    .auth-hint {
      font-size: 0.7rem;
      text-align: center;
      color: var(--text-muted);
      margin-top: 1rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .footer {
      background: var(--navy-main);
      color: #94A3B8;
      text-align: center;
      padding: 1.5rem;
      font-size: 0.8rem;
      font-weight: 800;
      letter-spacing: 0.05em;
      margin-top: 3rem;
    }

    .reorder-hint {
      font-size: 0.7rem;
      color: var(--text-muted);
      font-weight: 700;
      margin-top: 0.5rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      opacity: 0.7;
    }

    @media (max-width: 900px) {
      .planner-layout {
        grid-template-columns: 1fr;
      }
      .navbar {
        flex-direction: column;
        gap: 1rem;
        padding: 1.25rem 1rem;
      }
    }`}</style>
      <header className="navbar">
        <button className="logo" onClick={() => navigate("/")}>MACRO<span>VERSE</span></button>
        <nav className="nav-links">
          <button className="nav-btn" onClick={() => navigate("/")}>HOME</button>
          <button className="nav-btn active">MY MEALS</button>
          <button className="nav-btn" onClick={() => navigate("/search-foods")}>ALL FOODS</button>
          <button className="nav-btn" onClick={() => navigate("/profile")}>PROFILE</button>
        </nav>
        <div className="auth-group">
          <span className={`user-display ${email ? "" : "hidden"}`}>USER: {email.toUpperCase()}</span>
          <button className="btn btn-primary" onClick={logout}>LOGOUT</button>
        </div>
      </header>

      <main className="container">
        {!profile ? (
          error ? (
            <div role="alert" style={{ padding: "1.5rem", border: "1px solid #E2E8F0", borderRadius: "12px", background: "#FFFFFF" }}>
              <h2 style={{ color: "#0F172A", marginBottom: "0.5rem" }}>Unable to load My Meals</h2>
              <p style={{ color: "#64748B", marginBottom: "1rem" }}>{error}</p>
              <button onClick={() => window.location.reload()}>TRY AGAIN</button>
            </div>
          ) : (
            <div aria-label="Loading meal planner" aria-busy="true">
              <div style={{ marginBottom: "2rem" }}>
                <div style={{ width: "min(440px, 75%)", height: "34px", borderRadius: "7px", background: "#E2E8F0", marginBottom: "12px" }} />
                <div style={{ width: "min(680px, 95%)", height: "14px", borderRadius: "7px", background: "#F1F5F9" }} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 380px) minmax(0, 1fr)", gap: "2rem", alignItems: "start" }}>
                <section style={{ padding: "1.75rem", border: "2px solid #E2E8F0", borderRadius: "16px", background: "#FFFFFF" }}>
                  <div style={{ height: "18px", width: "55%", borderRadius: "6px", background: "#E2E8F0", marginBottom: "1.5rem" }} />
                  {[1, 2, 3, 4, 5, 6].map((item) => (
                    <div key={item} style={{ marginBottom: "1.35rem" }}>
                      <div style={{ height: "11px", width: `${38 + (item % 3) * 12}%`, borderRadius: "6px", background: "#E2E8F0", marginBottom: "9px" }} />
                      <div style={{ height: "7px", width: "100%", borderRadius: "999px", background: "#F1F5F9" }} />
                    </div>
                  ))}
                  <div style={{ height: "88px", borderRadius: "12px", background: "#F1F5F9", marginTop: "1.5rem" }} />
                </section>
                <section style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  <div style={{ padding: "1.75rem", border: "2px solid #E2E8F0", borderRadius: "16px", background: "#FFFFFF" }}>
                    <div style={{ height: "18px", width: "42%", borderRadius: "6px", background: "#E2E8F0", marginBottom: "1.5rem" }} />
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "12px", marginBottom: "1.5rem" }}>
                      {[1, 2, 3, 4, 5].map((item) => <div key={item} style={{ height: "42px", borderRadius: "6px", background: "#F1F5F9" }} />)}
                    </div>
                    <div style={{ height: "58px", borderRadius: "8px", background: "#F1F5F9" }} />
                  </div>
                  {[1, 2].map((item) => (
                    <div key={item} style={{ padding: "1.5rem", border: "2px solid #E2E8F0", borderRadius: "16px", background: "#FFFFFF" }}>
                      <div style={{ height: "18px", width: "38%", borderRadius: "6px", background: "#E2E8F0", marginBottom: "1.25rem" }} />
                      <div style={{ height: "76px", borderRadius: "8px", background: "#F1F5F9", marginBottom: "1rem" }} />
                      <div style={{ height: "34px", width: "145px", borderRadius: "8px", background: "#F1F5F9" }} />
                    </div>
                  ))}
                </section>
              </div>
            </div>
          )
        ) : (
          <>
        <div className="page-header">
          <h1>MEAL PLANNER &amp; TARGET ENGINE</h1>
          <p>Fine-tune individual targets, structure daily meals, and track 7-day adherence. Drag meals to reorder and click titles to rename.</p>
        </div>

        <div className="planner-layout">
          <aside className="target-panel">
            <h2 className="panel-title">Calculated Targets</h2>
            <div className="meta-badges">
              <span className="badge">{profile.gender || "Male"}</span>
              <span className="badge badge-orange">{profile.diet_preference || "Vegetarian"}</span>
              <span className="badge">{profile.daily_steps || "3000–7000"} Steps</span>
            </div>

            {targetRows.map(([label, key, unit, min, max, step]) => (
              <div className="slider-group" key={key}>
                <div className="slider-header">
                  <span>{label}</span>
                  <span>{Math.round(n(targets[key]))} {unit}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={Math.min(max, Math.max(min, n(targets[key])))}
                  onChange={(event) => setTarget(key, event.target.value)}
                />
              </div>
            ))}

            <div className="goal-summary-card">
              <h4>Calculated Goal Timeline</h4>
              <p>
                {goalTimeline.goalDirection === "maintain"
                  ? `Maintaining at ${n(profile.weight, 70)} kg`
                  : `Target: ${goalTimeline.targetWeightKg} kg (Change: ${goalTimeline.bodyWeightChangeKg} kg) in ${goalTimeline.daysToGoal} Days`}
              </p>
            </div>
            <p
              
              role="status"
              onClick={saveNow}
              title="Click to retry saving"
            >
              {saveStatus}
            </p>
          </aside>

          <section className="parent-planner">
            <div className={`overall-progress-card ${Object.keys(consumed.totals).some((key) => consumed.totals[key] > n(targets[key])) ? "limit-exceeded-card" : ""}`}>
              <div className="card-top-bar">
                <div>
                  <h2>Daily Plan Completion</h2>
                  <span >{planner.meals.length} Daily Meal Slots Configured</span>
                </div>
              </div>
              <div className="macro-bars-grid">
                {[
                  ["Calories", "calories", ""],
                  ["Protein", "protein_g", "g"],
                  ["Carbs", "carbohydrates_g", "g"],
                  ["Fat", "fat_g", "g"],
                  ["Fiber", "fiber_g", "g"],
                ].map(([label, key, unit]) => {
                  const current = consumed.totals[key];
                  const target = n(targets[key], 1);
                  const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));
                  const exceeded = current > target;
                  return (
                    <div className="bar-item" key={key}>
                      <div className="bar-label">
                        <span>{label}</span>
                        <span className={exceeded ? "limit-exceeded-text" : ""}>{Math.round(current * 10) / 10} / {target}{unit}</span>
                      </div>
                      <div className="progress-track">
                        <div className={`progress-fill ${key === "calories" ? "calories-fill" : ""} ${exceeded ? "limit-exceeded-bar" : ""}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="week-tracker">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => (
                  <button
                    type="button"
                    key={day}
                    className={`day-box ${planner.weeklyAdherence[index] ? "completed" : ""}`}
                    onClick={() => toggleDay(index)}
                  >
                    <span className="day-name">{day}</span>
                    <span className="day-check">✓</span>
                  </button>
                ))}
              </div>
              <div className="weekly-target-badge">
                Weekly Adherence: {adherenceCount} / 7 Days Followed ({Math.round((adherenceCount / 7) * 100)}%)
              </div>
            </div>

            <section >
              <div className="meals-header-actions">
                <h3>Structured Daily Meals</h3>
                <button className="btn-add-meal" onClick={addMeal}>+ Add Meal Slot</button>
              </div>
              <div className="reorder-hint">↕ Drag meals by the handle to reorder · Click title to rename</div>

              <div id="meals-container">
                {planner.meals.map((meal) => (
                  <article
                    key={meal.id}
                    className={`meal-card ${draggedMealId === meal.id ? "dragging" : ""}`}
                    draggable
                    onDragStart={() => setDraggedMealId(meal.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => reorderMeal(meal.id)}
                    onDragEnd={() => setDraggedMealId(null)}
                  >
                    <div className="meal-card-header">
                      <div className="meal-title-container">
                        <span className="meal-drag-handle" title="Drag to reorder">⠿</span>
                        {editingMealId === meal.id ? (
                          <input
                            className="meal-name-input"
                            aria-label="Meal name"
                            autoFocus
                            value={meal.name}
                            onChange={(event) => renameMeal(meal.id, event.target.value)}
                            onBlur={() => setEditingMealId(null)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") setEditingMealId(null);
                              if (event.key === "Escape") setEditingMealId(null);
                            }}
                          />
                        ) : (
                          <span className="meal-title" onClick={() => setEditingMealId(meal.id)} title="Click to rename">
                            {meal.name}
                          </span>
                        )}
                        <button className="btn-rename-meal" title="Rename meal" onClick={() => setEditingMealId(meal.id)}>✏️</button>
                      </div>
                      <button className="btn-rename-meal" onClick={() => removeMeal(meal.id)}>DELETE MEAL SLOT</button>
                    </div>

                    <div className="meal-foods-list">
                      {meal.foods.length === 0 ? (
                        <p >No items added to this meal slot yet.</p>
                      ) : meal.foods.map((entry, foodIndex) => {
                        const food = entry.food || entry;
                        const quantity = n(entry.quantity, 1);
                        const macros = foodMacros(food);
                        const scaled = Object.fromEntries(
                          Object.entries(macros).map(([key, value]) => [key, value * quantity])
                        );
                        return (
                          <div className="food-item-row" key={`${food.food_id || food.name}-${foodIndex}`}>
                            <div className="food-info-top">
                              <div className="food-info-left">
                                {food.image_url ? (
                                  <img src={food.image_url} className="food-img-thumb" alt={food.name || "Food"} onError={(event) => { event.currentTarget.style.display = "none"; }} />
                                ) : <div className="food-img-thumb " />}
                                <div className="food-name-tags">
                                  <strong>{food.name || "Food item"}</strong>
                                  <div className="food-tags-inline">
                                    <span className="food-tag-tiny">{food.type || "Food"}</span>
                                    <span className="food-tag-tiny">{food.serving_size?.amount ?? 1}{food.serving_size?.unit || " serving"}</span>
                                  </div>
                                </div>
                              </div>
                              <div >
                                <div className="food-qty-controls">
                                  <button className="qty-btn" onClick={() => changeQuantity(meal.id, foodIndex, -0.5)}>−</button>
                                  <span className="qty-display">{quantity}</span>
                                  <button className="qty-btn" onClick={() => changeQuantity(meal.id, foodIndex, 0.5)}>+</button>
                                </div>
                                <button className="btn-remove-food" onClick={() => removeFood(meal.id, foodIndex)}>✕</button>
                              </div>
                            </div>
                            <MacroBars values={scaled} targets={targets} />
                          </div>
                        );
                      })}
                    </div>
                    <button className="btn-open-search" onClick={() => { setFinderMealId(meal.id); setFinderQuery(""); }}>
                      + ADD FOOD ITEM
                    </button>
                  </article>
                ))}
              </div>
            </section>
          </section>
        </div>
          </>
        )}
      </main>

      <footer className="footer">MACROVERSE © 2026 | PRECISION REVERSE MACRO CALCULATOR</footer>

      {finderMealId && (
        <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setFinderMealId(null); }}>
          <div className="finder-modal">
            <div className="finder-header">
              <h3>ADD FOOD TO {currentMeal?.name || "MEAL"}</h3>
              <button className="close-modal-btn" onClick={() => setFinderMealId(null)}>×</button>
            </div>
            <div className="finder-search-bar">
              <input
                value={finderQuery}
                onChange={(event) => setFinderQuery(event.target.value)}
                placeholder="Search foods… (e.g. Paneer, Oats, Salad)"
                autoFocus
              />
            </div>
            <div className="finder-body">
              <h4 className="section-label-heading">{finderQuery ? "Search Results" : "Smart Recommendations (Top 15)"}</h4>
              <div className="food-cards-grid">
                {filteredFoods.length === 0 ? (
                  <p >No matching foods found that fit your remaining macros.</p>
                ) : filteredFoods.map((food) => {
                  const macros = foodMacros(food);
                  return (
                    <article className="food-card-item" key={food.food_id || food.name}>
                      {food.image_url ? <img src={food.image_url} className="food-card-img" alt={food.name} onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <div className="food-card-img " />}
                      <div className="food-card-content">
                        <div>
                          <div className="food-card-name">{food.name}</div>
                          <div className="food-tags-inline">
                            <span className="food-tag-tiny">{food.type || "Food"}</span>
                            <span className="food-tag-tiny">{food.serving_size?.amount ?? 1}{food.serving_size?.unit || " serving"}</span>
                          </div>
                          <p >{Math.round(macros.calories)} kcal · {macros.protein_g}g protein · {macros.fiber_g}g fiber</p>
                        </div>
                        <button className="btn-add-to-meal" onClick={() => addFood(food)}>+ ADD TO MEAL</button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {warningFood && (
        <div className="modal-overlay">
          <div className="auth-modal-box">
            <div className="auth-modal-header ">
              <h3>⚠ CALORIE LIMIT EXCEEDED</h3>
              <button className="close-modal-btn" onClick={() => setWarningFood(null)}>×</button>
            </div>
            <div className="auth-modal-body">
              <p className="auth-subtitle">
                Adding <strong>{warningFood.name}</strong> will bring your daily total to{" "}
                <strong>{Math.round(consumed.totals.calories + foodMacros(warningFood).calories)} kcal</strong>,
                exceeding your limit of <strong>{targets.calories} kcal</strong>.
              </p>
              <div >
                <button className="auth-submit " onClick={() => setWarningFood(null)}>CANCEL</button>
                <button className="auth-submit" onClick={() => addFood(warningFood, true)}>ADD ANYWAY</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
