interface PlayerProps {
  id: number;
  type: "movie" | "tv";
  title?: string;
  season?: number;
  episode?: number;
  onClose: () => void;
}

export default function Player({
  id,
  type,
  title,
  season = 1,
  episode = 1,
  onClose,
}: PlayerProps) {
  const src =
    type === "movie"
      ? `https://vidsrc.to/embed/movie/${id}`
      : `https://vidsrc.to/embed/tv/${id}/${season}/${episode}`;

  return (
    <div className="player-overlay">
      <div className="player-box">
        <div className="player-top">
          <h2>{title || "Now Playing"}</h2>

          <button
            className="close-player"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="video-container">
          <iframe
            src={src}
            title={title || "Onstream Player"}
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
}