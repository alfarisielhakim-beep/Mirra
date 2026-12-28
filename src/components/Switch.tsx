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
      className={`group w-9 h-5 rounded-full p-0.5 flex items-center shrink-0 ${
        checked ? "bg-indigo-600" : "bg-zinc-300 dark:bg-zinc-700"
      }`}
    >
      <span
        className={`switch-thumb h-4 w-4 group-active:w-5 rounded-full bg-white shadow-xs ${
          checked ? "translate-x-4 group-active:translate-x-3" : ""
        }`}
      />
    </button>
  );
}
