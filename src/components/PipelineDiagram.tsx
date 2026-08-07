type Node = {
  label: string;
  detail: string;
};

const PipelineDiagram = ({
  nodes,
  variant = "light",
  title,
}: {
  nodes: Node[];
  variant?: "light" | "dark";
  title?: string;
}) => {
  const dark = variant === "dark";

  return (
    <div
      className={`relative border ${
        dark ? "border-panel-border bg-panel text-panel-foreground" : "border-border bg-card"
      }`}
    >
      <div
        className={`absolute inset-0 ${dark ? "grid-field-dark" : "grid-field"} opacity-40 pointer-events-none`}
        aria-hidden="true"
      />
      <div className="relative p-6 md:p-8">
        {title && (
          <p className={`label mb-6 ${dark ? "text-panel-muted" : ""}`}>{title}</p>
        )}
        <ol className="grid gap-px sm:grid-cols-2 lg:grid-cols-4">
          {nodes.map((n, i) => (
            <li
              key={n.label}
              className={`relative p-5 ${
                dark ? "bg-panel-elevated" : "bg-background"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="mono text-[11px] tracking-[0.16em] text-accent">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {i < nodes.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`mono text-xs ${dark ? "text-panel-muted" : "text-muted-foreground"}`}
                  >
                    →
                  </span>
                )}
              </div>
              <p className="font-display text-base mt-3 leading-snug">{n.label}</p>
              <p
                className={`text-xs mt-2 leading-relaxed ${
                  dark ? "text-panel-muted" : "text-muted-foreground"
                }`}
              >
                {n.detail}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};

export default PipelineDiagram;
