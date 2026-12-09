export function IndexSectionHeader({
  badge,
  title,
  description,
  orange = false,
}) {
  return (
    <div className="section-header reveal">
      <span className={`badge${orange ? " badge-orange" : ""}`}>{badge}</span>
      <h2 className="animate-text">{title}</h2>
      <p className="animate-p">{description}</p>
    </div>
  );
}

export function IndexGraphic({ type }) {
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

export function IndexImageFeatureCard({ item }) {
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
