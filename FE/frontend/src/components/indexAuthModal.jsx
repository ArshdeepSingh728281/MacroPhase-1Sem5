function IndexAuthModal({
  isOpen,
  onClose,
  isSubmitting,
  email,
  setEmail,
  password,
  setPassword,
  authError,
  onSubmit,
}) {
  if (!isOpen) return null;

  return (
    <div
      id="auth-modal"
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal-content glass-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
      >
        <button
          type="button"
          className="modal-close"
          aria-label="Close sign in dialog"
          onClick={onClose}
          disabled={isSubmitting}
        >
          &times;
        </button>
        <div className="modal-header">
          <h3 id="auth-title">ACCOUNT ACCESS</h3>
          <p>Sign in to unlock the Meal Planner engine.</p>
        </div>

        <form id="auth-form" onSubmit={onSubmit}>
          <div className="form-group">
            <label htmlFor="auth-user">USERNAME / EMAIL</label>
            <input
              type="text"
              id="auth-user"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="USER@macroverse.io"
              autoComplete="username"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="auth-pass">PASSWORD</label>
            <input
              type="password"
              id="auth-pass"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>

          {authError && (
            <p className="auth-error" role="alert">
              {authError}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? "PLEASE WAIT..." : "SIGN IN / SIGN UP"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default IndexAuthModal;
