interface SwitchProps {
  checked: boolean;
  label: string;
  onToggle: () => void;
}

export function Switch({ checked, label, onToggle }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer ${
        checked
          ? "bg-indigo-600 justify-end"
          : "bg-zinc-300 dark:bg-zinc-700 justify-start"
      }`}
    >
      <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
    </button>
  );
}
