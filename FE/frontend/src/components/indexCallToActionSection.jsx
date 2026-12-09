function IndexCallToActionSection({ handleProtectedClick }) {
  return (
    <section className="section-padding">
      <div
        className="glass-panel download-banner reveal"
        style={{
          background:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(255, 247, 237, 0.96) 100%), url('https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&w=1400&q=80') center/cover no-repeat",
        }}
      >
        <h2 className="animate-text">USE THIS &amp; YOUR MEALS ARE SORTED</h2>
        <p className="animate-p">
          Save MacroVerse to your home screen or desktop. Seamless local storage
          tracking without cloud latency.
        </p>
        <div className="app-buttons">
          <a
            href="my-meals.html"
            className="btn btn-primary btn-lg protected-link"
            onClick={handleProtectedClick}
          >
            ADD A MEAL PLANNER NOW
          </a>
        </div>
      </div>
    </section>
  );
}

export default IndexCallToActionSection;
