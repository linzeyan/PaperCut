type Props = {
  instruction: string;
  error: string;
  isReplaying: boolean;
};

function SpinnerIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="7" cy="7" r="5" strokeDasharray="10 6" />
    </svg>
  );
}

export default function StatusBar({ instruction, error, isReplaying }: Props): JSX.Element {
  return (
    <div className="statusBar">
      <span className="statusInstruction">
        {isReplaying && <SpinnerIcon />}
        {instruction}
      </span>
      {error ? <span className="statusError">{error}</span> : null}
    </div>
  );
}
