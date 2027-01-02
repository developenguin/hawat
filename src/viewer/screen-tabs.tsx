const names = { review: "Review", map: "Full map" } as const;

export type Screen = keyof typeof names;

export function ScreenTabs({ shown, onShow }: { shown: Screen; onShow: (screen: Screen) => void }) {
  return (
    <div className="screen-tabs" role="group" aria-label="View">
      {(["review", "map"] as const).map((screen) => (
        <button
          key={screen}
          type="button"
          aria-pressed={screen === shown}
          onClick={() => onShow(screen)}
        >
          {names[screen]}
        </button>
      ))}
    </div>
  );
}
