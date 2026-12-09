function Header({
  handleProtectedClick,
  userEmail,
  handleAuthButton,
  isLoggedIn,
}) {
  return (
    <header className="navbar">
      <a href="/index" className="logo">
        MACRO<span>VERSE</span>
      </a>

      <nav className="nav-links">
        <a href="/index" className="active nav-btn">HOME</a>
        <a
          href="/my-meals"
          className="nav-btn protected-link"
          onClick={handleProtectedClick}
        >
          MY MEALS
        </a>
        <a href="/search-foods" className="nav-btn">ALL FOODS</a>
        <a href="/profile" onClick={handleProtectedClick} className="nav-btn">PROFILE</a>
      </nav>

      <div className="auth-group">
        {userEmail && (
          <span className="user-display">
            USER: {userEmail.toUpperCase()}
          </span>
        )}
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleAuthButton}
        >
          {isLoggedIn ? "LOGOUT" : "SIGN IN / SIGN UP"}
        </button>
      </div>
    </header>
  );
}

export default Header;
