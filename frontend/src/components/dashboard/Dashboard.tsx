import { useEffect, useState } from "react";
import { useEventsStore } from "../../hooks/useEventsStore";
import { useRoutesStore } from "../../hooks/useRoutesStore";
import { useMarkersStore } from "../../hooks/useMarkersStore";
import { useSelectionStore } from "../../hooks/useSelectionStore";
import { nearestCity, ROUTE_COLORS, KIND_COLORS } from "../globe/geo";
import { LiveEvent } from "../../lib/api/live-data";
import { AgentChatBox } from "./AgentChatBox";
import {
  Activity,
  AlertTriangle,
  Bell,
  Brain,
  Building2,
  ChevronRight,
  Circle,
  Clock,
  Cloud,
  FileText,
  Flame,
  Layers,
  type LucideIcon,
  MapPin,
  Radar,
  Satellite,
  Search,
  Send,
  Settings,
  Shield,
  Sparkles,
  ThermometerSun,
  Truck,
  Users,
  Waves,
  X,
  Zap,
} from "lucide-react";

/* ---------- shared ---------- */

const glass =
  "rounded-2xl border border-white/[0.06] bg-white/[0.03] backdrop-blur-xl shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset]";

function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/* ---------- top nav ---------- */

function TopNav() {
  const now = useNow();
  const time = now
    ? now.toLocaleTimeString("en-US", { hour12: false }) + " UTC"
    : "—— : —— : ——";
  return (
    <header className="pointer-events-auto absolute inset-x-0 top-0 z-30 flex items-center justify-between px-6 py-4">
      <div className="flex items-center gap-3">
        <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400/30 to-emerald-400/20 ring-1 ring-white/10">
          <Sparkles className="h-4 w-4 text-sky-300" />
        </div>
        <div className="leading-tight">
          <div className="text-[13px] font-medium tracking-tight text-white/90">Sentinel</div>
          <div className="text-[10px] tracking-[0.18em] text-white/40">DISASTER · AI OS</div>
        </div>
      </div>



      <div className="flex items-center gap-4 text-[11px] text-white/60">
        <div className="hidden md:flex items-center gap-2">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
          </span>
          AI Online
        </div>
        <div className="hidden sm:block tabular-nums tracking-wider">{time}</div>
        <button className="rounded-md p-1.5 text-white/60 hover:bg-white/5 hover:text-white">
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}

/* ---------- left: live events ---------- */

function LiveEvents({
  events,
  lastUpdated,
  onSelect,
}: {
  events: LiveEvent[];
  lastUpdated: Date | null;
  onSelect: (id: string) => void;
}) {
  const [active, setActive] = useState(events[0]?.id || "");

  useEffect(() => {
    if (events.length > 0 && !active) {
      setActive(events[0].id);
    }
  }, [events]);

  return (
    <aside className={`pointer-events-auto absolute left-6 top-24 z-20 w-[300px] ${glass} p-4 max-h-[calc(100vh-180px)] overflow-y-auto`}>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[10px] tracking-[0.22em] text-white/40">
          <Activity className="h-3 w-3" /> LIVE EVENTS
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-[10px] text-white/40">{events.length} active</span>
          {lastUpdated && (
            <span className="text-[9px] text-white/25">
              synced {lastUpdated.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false })}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {events.map((e) => {
          const open = e.id === active;
          return (
            <button
              key={e.id}
              onClick={() => {
                setActive(e.id);
                onSelect(e.id);
              }}
              className={`w-full rounded-xl border text-left transition-all duration-300 ${open
                  ? "border-white/10 bg-white/[0.04]"
                  : "border-white/[0.04] bg-transparent hover:bg-white/[0.02]"
                }`}
            >
              <div className="flex items-center gap-3 px-3 py-2.5">
                <span className={`h-2 w-2 shrink-0 rounded-full ${e.dot} ${e.color}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[13px] font-medium text-white/90">{e.title}</span>
                    <span className={`shrink-0 text-[10px] ${e.color}`}>{e.severity}</span>
                  </div>
                  <div className="truncate text-[11px] text-white/40">{e.location}</div>
                </div>
              </div>
              <div
                className={`grid grid-cols-3 gap-2 overflow-hidden px-3 transition-all duration-300 ${open ? "max-h-28 pb-3 opacity-100" : "max-h-0 opacity-0"
                  }`}
              >
                <Metric
                  label={e.hazardType === "wildfire" ? "Area" : e.hazardType === "storm" ? "Wind" : "Magnitude"}
                  value={e.magnitude !== "—" ? `${e.magnitude} ${e.magnitudeUnit}`.trim() : "—"}
                />
                <Metric label="Detected" value={e.detected} />
                <Metric label="Source" value={e.source === "USGS" ? "USGS" : "EONET"} />
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/[0.03] px-2 py-1.5">
      <div className="text-[9px] tracking-wider text-white/35">{label}</div>
      <div className="text-[12px] tabular-nums text-white/90">{value}</div>
    </div>
  );
}

/* ---------- right: AI panel ---------- */

const aiSteps = [
  "Satellite imagery",
  "Historical disasters",
  "Weather forecast",
  "Road conditions",
  "Citizen reports",
];

const aiFeed = [
  "Scanning satellite imagery…",
  "Comparing 2001 Bhuj earthquake patterns…",
  "Predicting aftershock probabilities…",
  "Checking hospital availability within 50km…",
  "Finding safest evacuation route…",
  "Cross-referencing weather forecast…",
];

function AIPanel() {
  const [done, setDone] = useState<number>(0);
  const [feed, setFeed] = useState(0);

  useEffect(() => {
    if (done >= aiSteps.length) return;
    const t = setTimeout(() => setDone((d) => d + 1), 700);
    return () => clearTimeout(t);
  }, [done]);

  useEffect(() => {
    const id = setInterval(() => setFeed((f) => (f + 1) % aiFeed.length), 2400);
    return () => clearInterval(id);
  }, []);

  const complete = done >= aiSteps.length;

  return (
    <aside className={`pointer-events-auto absolute right-6 top-24 z-20 w-[300px] ${glass} p-4`}>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[10px] tracking-[0.22em] text-white/40">
          <Brain className="h-3 w-3" /> AI REASONING
        </div>
        <span className="flex items-center gap-1 text-[10px] text-emerald-300/80">
          <Circle className="h-1.5 w-1.5 fill-current" />
          {complete ? "Complete" : "Live"}
        </span>
      </div>

      <div className="mb-4 text-[13px] leading-relaxed text-white/80">
        {complete ? "Safest evacuation generated." : "Analyzing event signals…"}
      </div>

      <div className="space-y-2">
        {aiSteps.map((s, i) => {
          const isDone = i < done;
          const isActive = i === done && !complete;
          return (
            <div key={s} className="flex items-center gap-3 text-[12px]">
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full border transition-all ${isDone
                    ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                    : isActive
                      ? "border-sky-400/40 bg-sky-400/10 text-sky-300"
                      : "border-white/10 text-white/30"
                  }`}
              >
                {isDone ? "✓" : isActive ? <Circle className="h-1.5 w-1.5 animate-pulse fill-current" /> : ""}
              </span>
              <span className={isDone ? "text-white/80" : isActive ? "text-white/70" : "text-white/35"}>
                {s}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/5 pt-4">
        <div>
          <div className="text-[9px] tracking-wider text-white/35">CONFIDENCE</div>
          <div className="text-[15px] text-emerald-300 tabular-nums">94%</div>
        </div>
        <div>
          <div className="text-[9px] tracking-wider text-white/35">ETA</div>
          <div className="text-[15px] text-white/85 tabular-nums">
            {complete ? "0s" : `${Math.max(1, aiSteps.length - done)}s`}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-white/5 bg-black/20 px-3 py-2 text-[11px] text-white/55">
        <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-sky-300/80" />
        <span className="leading-relaxed">{aiFeed[feed]}</span>
      </div>
    </aside>
  );
}

/* ---------- globe layer toggles ---------- */

const layers: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "weather", label: "Weather", icon: Cloud },
  { id: "heat", label: "Heatmap", icon: ThermometerSun },
  { id: "sat", label: "Satellite", icon: Satellite },
  { id: "routes", label: "Routes", icon: Radar },
];

function LayerToggles() {
  const [on, setOn] = useState<Record<string, boolean>>({ routes: true });
  return (
    <div className={`pointer-events-auto absolute left-1/2 top-24 z-20 -translate-x-1/2 ${glass} flex items-center gap-1 p-1`}>
      {layers.map((l) => {
        const active = !!on[l.id];
        const Icon = l.icon;
        return (
          <button
            key={l.id}
            onClick={() => setOn((p) => ({ ...p, [l.id]: !p[l.id] }))}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] transition-colors ${active ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/[0.04] hover:text-white/80"
              }`}
          >
            <Icon className="h-3 w-3" />
            {l.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- AI memory floating chip ---------- */

function MemoryChip({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className={`pointer-events-auto absolute left-6 bottom-40 z-20 ${glass} group flex items-center gap-3 px-3 py-2 text-left hover:bg-white/[0.05]`}
    >
      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300 ring-1 ring-violet-300/20">
        <Brain className="h-3.5 w-3.5" />
      </div>
      <div className="leading-tight">
        <div className="text-[11px] text-white/85">Historical memory loaded</div>
        <div className="text-[10px] text-white/40">4 references · click to compare</div>
      </div>
      <ChevronRight className="h-3.5 w-3.5 text-white/30 transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

/* ---------- floating disaster card ---------- */

function getMagnitudeLabel(event: LiveEvent): string {
  if (event.magnitude === "—" || !event.magnitude) return "—";
  const unit = event.magnitudeUnit || "";
  return unit ? `${event.magnitude} ${unit}` : event.magnitude;
}

function getHazardRows(event: LiveEvent) {
  const base = [
    { icon: Building2, label: "Nearest shelter", value: "Calculating..." },
    { icon: Clock, label: "Evacuation time", value: "Calculating..." },
    { icon: Radar, label: "Route", value: "Pending AI analysis" },
    { icon: Shield, label: "Hospital capacity", value: "Checking..." },
    { icon: Users, label: "Population", value: event.affected },
  ];

  if (event.hazardType === "earthquake") {
    return [
      { icon: Zap, label: "Magnitude", value: getMagnitudeLabel(event) },
      { icon: Layers, label: "Depth", value: "—" },
      { icon: Waves, label: "Tsunami risk", value: event.severity === "Critical" ? "High" : "Low" },
      ...base,
    ];
  }
  if (event.hazardType === "wildfire") {
    return [
      { icon: Flame, label: "Area burned", value: getMagnitudeLabel(event) },
      { icon: ThermometerSun, label: "Risk level", value: event.severity },
      { icon: Waves, label: "Spread direction", value: "Monitoring" },
      ...base,
    ];
  }
  if (event.hazardType === "storm") {
    return [
      { icon: Zap, label: "Wind speed", value: getMagnitudeLabel(event) },
      { icon: Waves, label: "Storm surge", value: event.severity === "Critical" ? "Extreme" : "Moderate" },
      { icon: Cloud, label: "Category", value: event.severity },
      ...base,
    ];
  }
  if (event.hazardType === "volcano") {
    return [
      { icon: Zap, label: "Alert level", value: event.severity },
      { icon: Layers, label: "Ash plume", value: "Monitoring" },
      { icon: Waves, label: "Lava flow", value: "Tracking" },
      ...base,
    ];
  }
  return [
    { icon: Zap, label: "Intensity", value: getMagnitudeLabel(event) },
    { icon: Waves, label: "Risk", value: event.severity },
    ...base,
  ];
}

function DisasterCard({ event, onClose }: { event: LiveEvent; onClose: () => void }) {
  const rows = getHazardRows(event);
  return (
    <div className={`pointer-events-auto absolute right-6 bottom-40 z-20 w-[300px] ${glass} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
      <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-2 w-2 shrink-0 rounded-full ${event.dot}`} />
          <span className="truncate text-[13px] font-medium text-white/90">{event.title}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="rounded border border-white/10 px-1.5 py-0.5 text-[9px] text-white/35 uppercase tracking-wider">
            {event.source ?? "Live"}
          </span>
          <button onClick={onClose} className="rounded p-1 text-white/40 hover:bg-white/5 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="px-4 py-1.5 text-[10px] text-white/40 truncate border-b border-white/[0.04]">{event.location}</div>
      <div className="grid grid-cols-2 gap-px bg-white/[0.04] p-px">
        {rows.slice(0, 8).map((r) => (
          <div key={r.label} className="bg-[#0a0d14]/80 px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[9px] tracking-wider text-white/35">
              <r.icon className="h-2.5 w-2.5" />
              {r.label.toUpperCase()}
            </div>
            <div className="mt-0.5 text-[12px] text-white/90 tabular-nums">{r.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- bottom: timeline + actions ---------- */

const timeline = [
  { label: "Earthquake", icon: AlertTriangle },
  { label: "AI Analysis", icon: Brain },
  { label: "Routes", icon: Radar },
  { label: "Alerts", icon: Bell },
  { label: "Rescue", icon: Truck },
  { label: "Complete", icon: Shield },
];

function Timeline() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % (timeline.length + 1)), 1800);
    return () => clearInterval(id);
  }, []);
  return (
    <div className={`pointer-events-auto absolute left-1/2 bottom-24 z-20 -translate-x-1/2 ${glass} px-4 py-3`}>
      <div className="flex items-center gap-1">
        {timeline.map((t, i) => {
          const reached = i < step;
          const active = i === step - 1;
          return (
            <div key={t.label} className="flex items-center">
              <div
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] transition-all duration-500 ${reached
                    ? "bg-emerald-400/10 text-emerald-200"
                    : "text-white/30"
                  } ${active ? "ring-1 ring-emerald-300/40" : ""}`}
              >
                <t.icon className="h-3 w-3" />
                <span className="tracking-wide">{t.label}</span>
              </div>
              {i < timeline.length - 1 && (
                <div
                  className={`mx-1 h-px w-6 transition-colors duration-500 ${reached ? "bg-emerald-300/40" : "bg-white/10"
                    }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const actions = [
  { label: "Send Emergency Alert", icon: Bell, accent: "text-rose-300" },
  { label: "View Shelters", icon: Building2, accent: "text-emerald-300" },
  { label: "Deploy Resources", icon: Truck, accent: "text-sky-300" },
  { label: "Generate Report", icon: FileText, accent: "text-white/70" },
];

function ActionBar() {
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-6 z-20 flex justify-center px-6">
      <div className={`flex w-full max-w-3xl items-center gap-2 ${glass} p-1.5`}>
        {actions.map((a) => (
          <button
            key={a.label}
            className="group flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[12px] text-white/75 transition-all hover:bg-white/[0.05] hover:text-white"
          >
            <a.icon className={`h-3.5 w-3.5 ${a.accent}`} />
            <span className="hidden sm:inline">{a.label}</span>
          </button>
        ))}
        <button className="ml-1 flex items-center gap-1.5 rounded-xl bg-emerald-400/15 px-4 py-2.5 text-[12px] text-emerald-200 ring-1 ring-emerald-300/30 hover:bg-emerald-400/25">
          <Send className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Dispatch</span>
        </button>
      </div>
    </div>
  );
}

/* ---------- memory modal ---------- */

function MemoryModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in">
      <div className={`w-full max-w-lg ${glass} p-6`}>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-violet-300" />
            <span className="text-sm text-white/90">Historical Memory</span>
          </div>
          <button onClick={onClose} className="rounded p-1 text-white/40 hover:bg-white/5 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2">
          {[
            { y: "2001", t: "Bhuj Earthquake", s: "7.7 Mw · 20K casualties · pattern match 71%" },
            { y: "2021", t: "Cyclone Tauktae", s: "Cat 4 · evac model reused" },
            { y: "2018", t: "Kerala Floods", s: "Aftershock-flood correlation" },
            { y: "2015", t: "Nepal Earthquake", s: "Aftershock data: 47 events" },
          ].map((m) => (
            <div key={m.t} className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5">
              <div className="w-12 text-[11px] tabular-nums text-white/40">{m.y}</div>
              <div className="flex-1">
                <div className="text-[13px] text-white/90">{m.t}</div>
                <div className="text-[11px] text-white/45">{m.s}</div>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-white/30" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- InfoTooltip ---------- */

const HAZARD_EMOJI: Record<string, string> = {
  earthquake: "🌍",
  wildfire:   "🔥",
  storm:      "🌪️",
  volcano:    "🌋",
  flood:      "🌊",
  other:      "⚠️",
};

const ROUTE_EMOJI: Record<string, string> = {
  rescue:     "🟢",
  evacuation: "🔴",
  supply:     "🔵",
  airsupport: "⚪",
};

const KIND_LABEL: Record<string, string> = {
  critical: "Critical Zone",
  warning:  "Warning Zone",
  highrisk: "High-Risk Zone",
  safe:     "Safe Hub",
};

function InfoTooltip() {
  const { selected, clear } = useSelectionStore();
  const { events } = useEventsStore();
  const { routes } = useRoutesStore();
  const { markers } = useMarkersStore();

  if (!selected) return null;

  /* ── resolve selected item data ── */
  let content: React.ReactNode = null;
  let accentColor = "#38bdf8";
  let titleText = "";

  if (selected.type === "event") {
    const ev = events.find((e) => e.id === selected.id);
    if (!ev) return null;

    const emoji = HAZARD_EMOJI[ev.hazardType] ?? "⚠️";
    const HCOLORS: Record<string, string> = {
      earthquake: "#ff3344", wildfire: "#ff7a20", storm: "#a78bfa",
      volcano: "#ef4444", flood: "#38bdf8", other: "#94a3b8",
    };
    accentColor = HCOLORS[ev.hazardType] ?? "#94a3b8";
    titleText = `${emoji} ${ev.title}`;

    // Find routes that pass near this event (within ~12°)
    const nearbyRoutes = routes.filter((r) => {
      const fd = Math.sqrt((ev.coords[0] - r.from[0]) ** 2 + (ev.coords[1] - r.from[1]) ** 2);
      const td = Math.sqrt((ev.coords[0] - r.to[0])   ** 2 + (ev.coords[1] - r.to[1])   ** 2);
      return fd < 20 || td < 20;
    });

    content = (
      <>
        {/* Location + coords */}
        <div className="text-[13px] font-semibold text-white/95 leading-snug">{ev.location}</div>
        <div className="text-[10px] text-white/35 mt-0.5">
          {ev.coords[0].toFixed(2)}°N · {ev.coords[1].toFixed(2)}°E
        </div>

        {/* Stats row */}
        <div className="mt-2.5 flex flex-wrap gap-2">
          <StatChip label="Severity" value={ev.severity} accent={accentColor} />
          {ev.magnitude !== "—" && (
            <StatChip label="Magnitude" value={`${ev.magnitude}${ev.magnitudeUnit ? " " + ev.magnitudeUnit : ""}`} />
          )}
          <StatChip label="Type" value={ev.hazardType.charAt(0).toUpperCase() + ev.hazardType.slice(1)} />
          <StatChip label="Detected" value={ev.detected} />
          <StatChip label="Source" value={ev.source} />
        </div>

        {/* Nearby routes */}
        {nearbyRoutes.length > 0 && (
          <div className="mt-2.5">
            <div className="mb-1 text-[9px] tracking-[0.18em] text-white/30">NEARBY ROUTES</div>
            <div className="flex flex-wrap gap-1.5">
              {nearbyRoutes.map((r) => {
                const fName = r.fromName ?? nearestCity(r.from[0], r.from[1]);
                const tName = r.toName   ?? nearestCity(r.to[0],   r.to[1]);
                const isFrom = Math.sqrt((ev.coords[0] - r.from[0]) ** 2 + (ev.coords[1] - r.from[1]) ** 2) < 20;
                return (
                  <div key={r.id} className="flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[9px] text-white/55">
                    <span>{ROUTE_EMOJI[r.kind]}</span>
                    <span className="font-medium text-white/70" style={{ color: ROUTE_COLORS[r.kind] }}>
                      {r.kind.charAt(0).toUpperCase() + r.kind.slice(1)}
                    </span>
                    <span>{isFrom ? `→ ${tName}` : `from ${fName}`}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </>
    );
  } else if (selected.type === "route") {
    const rt = routes.find((r) => r.id === selected.id);
    if (!rt) return null;

    const fName = rt.fromName ?? nearestCity(rt.from[0], rt.from[1]);
    const tName = rt.toName   ?? nearestCity(rt.to[0],   rt.to[1]);
    accentColor = ROUTE_COLORS[rt.kind];
    titleText = `${ROUTE_EMOJI[rt.kind]} ${rt.kind.charAt(0).toUpperCase() + rt.kind.slice(1)} Route`;

    content = (
      <>
        {/* Route path */}
        <div className="flex items-center gap-2 text-[13px] font-semibold text-white/95">
          <span>{fName}</span>
          <svg width="32" height="10" viewBox="0 0 32 10" fill="none">
            <path d="M0 5h28M24 1l4 4-4 4" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{tName}</span>
        </div>
        {/* Coords */}
        <div className="mt-1 text-[10px] text-white/30">
          Origin: {rt.from[0].toFixed(1)}°N, {rt.from[1].toFixed(1)}°E
          &nbsp;→&nbsp;
          Dest: {rt.to[0].toFixed(1)}°N, {rt.to[1].toFixed(1)}°E
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          <StatChip label="Type" value={rt.kind.toUpperCase()} accent={accentColor} />
          <StatChip label="Status" value="Active" />
          <StatChip label="ID" value={rt.id} />
        </div>

        {/* Events near endpoints */}
        {(() => {
          const nearEvts = events.filter((e) => {
            const fd = Math.sqrt((e.coords[0] - rt.from[0]) ** 2 + (e.coords[1] - rt.from[1]) ** 2);
            const td = Math.sqrt((e.coords[0] - rt.to[0])   ** 2 + (e.coords[1] - rt.to[1])   ** 2);
            return fd < 20 || td < 20;
          }).slice(0, 3);
          if (!nearEvts.length) return null;
          return (
            <div className="mt-2.5">
              <div className="mb-1 text-[9px] tracking-[0.18em] text-white/30">NEARBY EVENTS</div>
              <div className="flex flex-wrap gap-1.5">
                {nearEvts.map((e) => (
                  <div key={e.id} className="flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[9px] text-white/55">
                    <span>{HAZARD_EMOJI[e.hazardType]}</span>
                    <span>{e.title}</span>
                    <span className="text-white/30">·</span>
                    <span className="truncate max-w-[100px]">{e.location.split(",")[0]}</span>
                    {e.magnitude !== "—" && <span className="text-white/40">M{e.magnitude}</span>}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </>
    );
  } else if (selected.type === "geoMarker") {
    const mk = markers.find((m) => m.id === selected.id);
    if (!mk) return null;

    accentColor = KIND_COLORS[mk.kind] ?? "#94a3b8";
    titleText = `📍 ${mk.name}`;

    const nearRoutes = routes.filter((r) => {
      const fd = Math.sqrt((mk.lat - r.from[0]) ** 2 + (mk.lng - r.from[1]) ** 2);
      const td = Math.sqrt((mk.lat - r.to[0])   ** 2 + (mk.lng - r.to[1])   ** 2);
      return fd < 12 || td < 12;
    });

    content = (
      <>
        <div className="text-[13px] font-semibold text-white/95">{mk.name}</div>
        <div className="mt-0.5 text-[10px] text-white/35">{mk.lat.toFixed(2)}°N · {mk.lng.toFixed(2)}°E</div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <StatChip label="Status" value={KIND_LABEL[mk.kind] ?? mk.kind} accent={accentColor} />
          <StatChip label="ID" value={mk.id} />
        </div>
        {nearRoutes.length > 0 && (
          <div className="mt-2.5">
            <div className="mb-1 text-[9px] tracking-[0.18em] text-white/30">CONNECTED ROUTES</div>
            <div className="flex flex-wrap gap-1.5">
              {nearRoutes.map((r) => {
                const fName = r.fromName ?? nearestCity(r.from[0], r.from[1]);
                const tName = r.toName   ?? nearestCity(r.to[0],   r.to[1]);
                return (
                  <div key={r.id} className="flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[9px] text-white/55">
                    <span>{ROUTE_EMOJI[r.kind]}</span>
                    <span style={{ color: ROUTE_COLORS[r.kind] }} className="font-medium">{r.kind}</span>
                    <span>{fName} → {tName}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div
      className="pointer-events-auto absolute left-1/2 z-30 w-[420px] max-w-[calc(100vw-340px)] -translate-x-1/2 animate-in fade-in slide-in-from-top-2 duration-200"
      style={{ top: "5.5rem" }}
    >
      <div
        className="relative rounded-2xl border border-white/[0.07] bg-[rgba(6,9,18,0.88)] px-4 py-3 backdrop-blur-2xl"
        style={{ boxShadow: `0 0 0 1px ${accentColor}22, 0 8px 32px rgba(0,0,0,0.5), 0 0 24px ${accentColor}18` }}
      >
        {/* Accent top bar */}
        <div
          className="absolute inset-x-0 top-0 h-[2px] rounded-t-2xl"
          style={{ background: `linear-gradient(90deg, transparent, ${accentColor}aa, transparent)` }}
        />

        {/* Header */}
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: accentColor, boxShadow: `0 0 6px ${accentColor}` }}
            />
            <span className="text-[11px] font-semibold tracking-wide" style={{ color: accentColor }}>
              {titleText}
            </span>
          </div>
          <button
            onClick={clear}
            className="rounded p-0.5 text-white/30 transition-colors hover:bg-white/[0.06] hover:text-white/70"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Dynamic content */}
        <div className="text-white/80">{content}</div>

        {/* Footer hint */}
        <div className="mt-2 text-[9px] text-white/20">Click same item again to dismiss</div>
      </div>
    </div>
  );
}

function StatChip({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="flex flex-col rounded-lg border border-white/[0.05] bg-white/[0.03] px-2 py-1">
      <span className="text-[8px] tracking-widest text-white/30">{label.toUpperCase()}</span>
      <span
        className="text-[11px] font-medium tabular-nums"
        style={accent ? { color: accent } : { color: "rgba(255,255,255,0.85)" }}
      >
        {value}
      </span>
    </div>
  );
}

/* ---------- main ---------- */

export function Dashboard() {
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(true);
  const [memOpen, setMemOpen] = useState(false);

  const { events, loading, lastUpdated } = useEventsStore();

  useEffect(() => {
    if (events.length > 0 && !activeEventId) {
      setActiveEventId(events[0].id);
    }
  }, [events, activeEventId]);

  const activeEvent = events.find(e => e.id === activeEventId) || events[0];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 text-white">
      {/* subtle vignette + grain */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(0,0,0,0.7)_100%)]" />

      <TopNav />
      {loading ? (
        <div className={`pointer-events-auto absolute left-6 top-24 z-20 w-[300px] ${glass} p-5 flex items-center gap-3`}>
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400/60" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-sky-400" />
          </span>
          <span className="text-[12px] text-white/60">Initializing live feeds…</span>
        </div>
      ) : (
        <LiveEvents events={events} lastUpdated={lastUpdated} onSelect={(id) => { setActiveEventId(id); setCardOpen(true); }} />
      )}

      <AIPanel />
      <MemoryChip onOpen={() => setMemOpen(true)} />
      {cardOpen && activeEvent && <DisasterCard event={activeEvent} onClose={() => setCardOpen(false)} />}
      <InfoTooltip />
      <Timeline />
      <ActionBar />
      {memOpen && <MemoryModal onClose={() => setMemOpen(false)} />}

      {/* coord readout — subtle */}
      <div className="pointer-events-none absolute left-1/2 bottom-[88px] z-10 -translate-x-1/2 text-[10px] tracking-[0.3em] text-white/25 uppercase">
        {activeEvent ? `${activeEvent.coords[0].toFixed(2)}°N · ${activeEvent.coords[1].toFixed(2)}°E · SECTOR 07-A` : 'AWAITING COORDS...'}
      </div>

      {/* unused icons silenced */}
      <span className="hidden">
        <Flame />
        <MapPin />
      </span>

      {/* AI Agent Chatbox */}
      <AgentChatBox />
    </div>
  );
}
