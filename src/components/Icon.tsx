const PATHS: Record<string, string> = {
  home: "M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6",
  bell: "M6 9a6 6 0 1112 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 004 0",
  chart: "M4 20V10M10 20V4M16 20v-8M22 20H2",
  pulse: "M3 12h4l3-8 4 16 3-8h4",
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
  check: "M9 12l2 2 4-4M12 3a9 9 0 100 18 9 9 0 000-18",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  tool: "M14 6a4 4 0 00-5 5L3 17l4 4 6-6a4 4 0 005-5l-3 3-3-3 3-3",
  server: "M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  menu: "M4 7h16M4 12h16M4 17h16",
  chevron: "M9 6l6 6-6 6",
  arrowLeft: "M15 6l-6 6 6 6",
  warn: "M12 4l9 16H3l9-16M12 10v4M12 17h.01",
  info: "M12 3a9 9 0 100 18 9 9 0 000-18M12 11v5M12 8h.01",
  inbox: "M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8M4 20c1-4 4-6 8-6s7 2 8 6",
  cash: "M3 7h18v10H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5M6 10v4M18 10v4",
  star: "M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6 7.100 19.2 8 13.700 4 9.800 9.500 9z",
  cap: "M2 9l10-5 10 5-10 5-10-5M6 11v5c2 2 10 2 12 0v-5",
  form: "M6 3h9l4 4v14H6zM9 12h6M9 16h6M9 8h3",
  task: "M5 4h14v16H5zM9 9l2 2 4-4M9 16h6",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
};

export function Icon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <svg className={`ico ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name] ?? PATHS.info} />
    </svg>
  );
}
