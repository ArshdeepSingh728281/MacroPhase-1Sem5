import {
  IndexImageFeatureCard,
  IndexSectionHeader,
} from "./indexPagePrimitives.jsx";

function IndexMacroBreakdownSection({ cards }) {
  return (
    <section className="section-padding">
      <IndexSectionHeader
        badge="MACRO MATRIX"
        title="PRECISION NUTRIENT TARGETING"
        description="Engineered macronutrient balances optimized for cellular repair, metabolic efficiency, and glycogen replenishment."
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

export default IndexMacroBreakdownSection;
