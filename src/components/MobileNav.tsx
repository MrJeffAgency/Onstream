type MobileNavProps = {
  onHome: () => void;
  onMovies: () => void;
  onTV: () => void;
  onSearch: () => void;
};

export default function MobileNav({
  onHome,
  onMovies,
  onTV,
  onSearch,
}: MobileNavProps) {
  return (
    <nav className="mobile-nav">
      <button type="button" onClick={onHome}>
        <span>⌂</span>
        <small>Home</small>
      </button>

      <button type="button" onClick={onMovies}>
        <span>🎬</span>
        <small>Movies</small>
      </button>

      <button type="button" onClick={onTV}>
        <span>📺</span>
        <small>TV Shows</small>
      </button>

      <button type="button" onClick={onSearch}>
        <span>⌕</span>
        <small>Search</small>
      </button>
    </nav>
  );
}