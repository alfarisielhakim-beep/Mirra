interface SegmentedProps<T extends string> {
  label: string;
  options: readonly { id: T; label: string; title?: string }[];
  value: T;
  onChange: (id: T) => void;
  stretch?: boolean;
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  stretch,
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`${stretch ? "flex" : "inline-flex"} rounded-lg p-0.5 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800`}
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          title={option.title}
          onClick={() => onChange(option.id)}
          className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            stretch ? "flex-1" : ""
          } ${
            value === option.id
              ? "bg-indigo-500/15 dark:bg-indigo-500/25 text-indigo-600 dark:text-indigo-200"
              : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
