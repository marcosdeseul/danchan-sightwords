export function WorldTabs({
  phraseWorldActive,
  phraseWorldAvailable,
  phraseWorldComplete,
  onSwitch,
}: {
  phraseWorldActive: boolean;
  phraseWorldAvailable: boolean;
  phraseWorldComplete: boolean;
  onSwitch: (world: "words" | "phrases") => void;
}) {
  return (
    <nav className="world-tabs" aria-label="Learning worlds">
      <button
        type="button"
        className={!phraseWorldActive ? "is-active" : ""}
        onClick={() => onSwitch("words")}
      >
        <span aria-hidden="true">⭐</span>
        <span><strong>Word Academy</strong><small>Stages 1-5</small></span>
      </button>
      <button
        type="button"
        className={phraseWorldActive ? "is-active" : ""}
        disabled={!phraseWorldAvailable}
        onClick={() => onSwitch("phrases")}
      >
        <span aria-hidden="true">🌲</span>
        <span><strong>Phrase Forest</strong><small>{phraseWorldAvailable ? "Stages 6-15" : "Complete 1,000 words"}</small></span>
      </button>
      {phraseWorldComplete && (
        <button type="button" className="sentence-city-preview" disabled>
          <span aria-hidden="true">🏙️</span>
          <span><strong>Sentence City</strong><small>Stage 16 coming next</small></span>
        </button>
      )}
    </nav>
  );
}
