import { IndexSectionHeader } from "./indexPagePrimitives.jsx";

function IndexHowItWorksSection({ steps }) {
  return (
    <section className="section-padding">
      <IndexSectionHeader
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
  );
}

export default IndexHowItWorksSection;
