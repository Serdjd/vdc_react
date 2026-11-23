"use client";

export default function Tabs({
  tabs,
  activeIndex,
  setActiveIndex,
}: {
  tabs: Array<Tab>;
  activeIndex: number;
  setActiveIndex: React.Dispatch<React.SetStateAction<number>>;
}) {
  const tabsWidth = 100 / (tabs.length > 3 ? 3 : tabs.length);

  return (
    <div className="relative flex flex-col mx-8 mt-4 border-b-[0.5] border-b-yellow/40">
      <div className={`flex justify-center`}>
        {tabs.map((tab, index) => (
          <Tab
            key={tab.label}
            tab={tab}
            handleClick={() => setActiveIndex(index)}
            isActive={activeIndex === index}
          />
        ))}
      </div>
      <span
        className={`absolute bottom-0 h-0.5 bg-yellow transition-transform duration-300 ease-out`}
        style={{
          transform: `translateX(${activeIndex * 100}%)`,
          width: `${tabsWidth}%`,
        }}
      />
    </div>
  );
}

function Tab({
  tab,
  handleClick,
  isActive,
}: {
  tab: Tab;
  handleClick: () => void;
  isActive: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      className={`flex flex-col items-center basis-sm cursor-pointer bg-transparent ${isActive ? "text-white" : "text-gray-500"}`}
      onClick={handleClick}
    >
      <span>{tab.label}</span>
    </button>
  );
}

interface Tab {
  label: string;
  icon?: string;
}
