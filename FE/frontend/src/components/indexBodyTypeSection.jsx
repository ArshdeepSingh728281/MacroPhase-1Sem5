import { IndexSectionHeader } from "./indexPagePrimitives.jsx";

function IndexBodyTypeSection({ bodyTypes }) {
  return (
    <section className="section-padding">
      <IndexSectionHeader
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
                item.highlighted
                  ? "rgba(255, 247, 237, 0.9)"
                  : "rgba(255, 255, 255, 0.85)"
              } 100%), url('${item.image}') center/cover no-repeat`,
            }}
          >
            <span
              className={`badge${item.highlighted ? " badge-orange" : ""}`}
            >
              {item.name}
            </span>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export default IndexBodyTypeSection;
