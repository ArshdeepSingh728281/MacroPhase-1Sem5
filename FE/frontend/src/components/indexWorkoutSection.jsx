import {
  IndexImageFeatureCard,
  IndexSectionHeader,
} from "./indexPagePrimitives.jsx";

function IndexWorkoutSection({ cards }) {
  return (
    <section className="section-padding">
      <IndexSectionHeader
        badge="ATHLETIC SYNERGY"
        title="FUEL FOR HIGH PERFORMANCE"
        description="Aligning macro timing with training volume for strength, hypertrophy, and athletic endurance."
      />
      <div className="features-grid">
        {cards.map((item) => (
          <IndexImageFeatureCard item={item} key={item.title} />
        ))}
      </div>
    </section>
  );
}

export default IndexWorkoutSection;
