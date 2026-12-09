import {
  IndexGraphic,
  IndexSectionHeader,
} from "./indexPagePrimitives.jsx";

function IndexAlgorithmicSection({ cards }) {
  return (
    <section className="section-padding">
      <IndexSectionHeader
        badge="ALGORITHMIC SUGGESTIONS"
        title="SUGGESTS YOUR CHOICES"
        description="The system evaluates your preferences and builds meal sets customized to your daily nutrition needs."
      />
      <div className="features-grid">
        {cards.map((item) => (
          <article
            className="glass-panel feature-card reveal"
            style={{ position: "relative", overflow: "hidden" }}
            key={item.number}
          >
            <div className="graphic-container">
              <IndexGraphic type={item.graphic} />
            </div>
            <div className="feature-icon">{item.number}</div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export default IndexAlgorithmicSection;
