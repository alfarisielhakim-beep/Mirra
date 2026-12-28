type SliderProps = React.InputHTMLAttributes<HTMLInputElement> & {
  min: number;
  max: number;
  value: number;
};

export function Slider({ className = "", ...props }: SliderProps) {
  const fill = ((props.value - props.min) / (props.max - props.min)) * 100;
  return (
    <input
      {...props}
      type="range"
      className={`slider ${className}`}
      style={{ "--fill": `${fill}%` } as React.CSSProperties}
    />
  );
}
