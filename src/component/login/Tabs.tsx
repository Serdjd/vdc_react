"use client";

export default function Tabs({
  tabs,
  activeIndex,
  setActiveIndex,
}: {
  tabs: Array<{ label: string; icon?: string }>;
  activeIndicatorColor?: string;
  activeIndex: number;
  setActiveIndex: React.Dispatch<React.SetStateAction<number>>;
}) {
  const tabW = 100 / (tabs.length > 3 ? 3 : tabs.length);

  return (
    <div className="relative flex flex-col border-b border-border">
      <div className="flex">
        {tabs.map((tab, index) => (
          <button
            key={index}
            type="button"
            onClick={() => setActiveIndex(index)}
            className={`flex-1 pb-3 text-sm font-medium transition-colors cursor-pointer ${
              activeIndex === index
                ? "text-primary"
                : "text-muted hover:text-primary/70"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <span
        className="absolute bottom-0 h-0.5 bg-yellow rounded-full transition-transform duration-300 ease-out"
        style={{
          transform: `translateX(${activeIndex * 100}%)`,
          width: `${tabW}%`,
        }}
      />
    </div>
  );
}
