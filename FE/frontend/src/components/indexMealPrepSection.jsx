import {
  IndexImageFeatureCard,
  IndexSectionHeader,
} from "./indexPagePrimitives.jsx";

function IndexMealPrepSection({ cards }) {
  return (
    <section className="section-padding">
      <IndexSectionHeader
        badge="MEAL ARCHITECTURE"
        title="PREPARATION & BATCH TRACKING"
        description="Streamline cooking schedules with meal configurations built for real-world prep containers."
        orange
      />
      <div className="features-grid">
        {cards.map((item) => (
          <IndexImageFeatureCard item={item} key={item.title} />
        ))}
      </div>
    </section>
  );
}

export default IndexMealPrepSection;
