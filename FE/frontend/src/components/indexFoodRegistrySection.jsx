function IndexFoodRegistrySection({ foodCount }) {
  return (
    <section className="section-padding">
      <div
        className="counter-banner reveal"
        style={{
          background:
            "linear-gradient(90deg, rgba(15, 23, 42, 0.94) 0%, rgba(15, 23, 42, 0.8) 100%), url('https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1400&q=80') center/cover no-repeat",
        }}
      >
        <div>
          <div className="counter-number">
            <span id="food-counter">{foodCount}</span>+
          </div>
          <p
            style={{
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              fontWeight: 700,
            }}
          >
            Verified Food Registry
          </p>
        </div>
        <div className="counter-text">
          <h3 className="animate-text">EXPANSIVE NUTRITION DATABASE</h3>
          <p className="animate-p">
            Access macro profiles covering whole foods, complex items, and
            sports nutrition essentials.
          </p>
        </div>
      </div>
    </section>
  );
}

export default IndexFoodRegistrySection;
