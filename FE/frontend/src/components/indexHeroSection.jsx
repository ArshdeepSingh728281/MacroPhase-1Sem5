function IndexHeroSection({ handleProtectedClick }) {
  return (
    <section
      className="hero-card glass-panel reveal"
      style={{
        background:
          "linear-gradient(90deg, rgba(255, 255, 255, 0.95) 40%, rgba(255, 255, 255, 0.75) 100%), url('https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1400&q=80') center/cover no-repeat",
      }}
    >
      <span className="badge badge-orange">REVERSE MACRO ENGINE</span>
      <h1 className="animate-text">
        HIT YOUR MACROS. <br />
        <span className="highlight">NO GUESSWORK.</span>
      </h1>
      <p className="animate-p">
        Set your target calories and protein/carb/fat split. MacroVerse
        calculates real food combinations that land precisely within your
        tolerance band.
      </p>
      <div className="hero-actions">
        <a
          href="my-meals.html"
          className="btn btn-primary btn-lg protected-link"
          onClick={handleProtectedClick}
        >
          ADD A MEAL PLANNER
        </a>
        <a href="search-foods.html" className="btn btn-secondary btn-lg">
          SEARCH FOODS
        </a>
      </div>
    </section>
  );
}

export default IndexHeroSection;
