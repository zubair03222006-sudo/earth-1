import { useState, useRef, useEffect, useCallback } from "react";
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquare,
  Navigation,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { useEventsStore } from "../../hooks/useEventsStore";
import { useRoutesStore } from "../../hooks/useRoutesStore";
import { useMarkersStore } from "../../hooks/useMarkersStore";
import { HazardType } from "../../lib/api/live-data";
import type { RouteKind, MarkerKind } from "../../components/globe/geo";

/* ─── constants ─────────────────────────────────────────────────────────────── */

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY || "";
const GROQ_MODEL = "llama-3.3-70b-versatile";
const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

const glass =
  "rounded-2xl border border-white/[0.06] bg-white/[0.03] backdrop-blur-xl shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset]";

/* ─── message types ─────────────────────────────────────────────────────────── */

interface ChatMessage {
  id: string;
  role: "user" | "agent";
  text: string;
  timestamp: Date;
  actions?: string[];
}

type GroqMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: GroqToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

interface GroqToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

/* ─── tool definitions ─────────────────────────────────────────────────────── */

const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "add_disaster_event",
      description:
        "Add a disaster event marker on the 3D globe. Use for earthquakes, wildfires, storms, volcanoes, floods, or other hazards at any location worldwide.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Short event title e.g. 'Earthquake', 'Wildfire'" },
          location: { type: "string", description: "Human-readable location name" },
          lat: { type: "number", description: "Latitude in decimal degrees (-90 to 90)" },
          lng: { type: "number", description: "Longitude in decimal degrees (-180 to 180)" },
          hazardType: {
            type: "string",
            enum: ["earthquake", "wildfire", "storm", "volcano", "flood", "other"],
          },
          severity: {
            type: "string",
            enum: ["Critical", "High", "Warning", "Info"],
          },
          magnitude: { type: "string", description: "Magnitude value as string, e.g. '7.2'" },
          magnitudeUnit: { type: "string", description: "Unit e.g. 'Mw', 'acres', 'kts'" },
        },
        required: ["title", "location", "lat", "lng", "hazardType", "severity"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remove_disaster_event",
      description:
        "Remove a disaster event marker from the globe by its ID or by matching location/type keywords.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "Exact event ID to remove" },
          location_hint: {
            type: "string",
            description: "Location or name hint to find and remove a matching event",
          },
          hazard_hint: {
            type: "string",
            description: "Hazard type hint (earthquake, wildfire, etc.)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_supply_route",
      description:
        "Draw an animated arc/route on the globe between two coordinates. Use for supply corridors, rescue paths, evacuation routes, or air support lines.",
      parameters: {
        type: "object",
        properties: {
          from_lat: { type: "number" },
          from_lng: { type: "number" },
          to_lat: { type: "number" },
          to_lng: { type: "number" },
          from_name: { type: "string", description: "Origin location name" },
          to_name: { type: "string", description: "Destination location name" },
          kind: {
            type: "string",
            enum: ["rescue", "evacuation", "supply", "airsupport"],
            description: "Type of route — affects color on globe",
          },
        },
        required: ["from_lat", "from_lng", "to_lat", "to_lng", "kind"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remove_supply_route",
      description: "Remove a supply route arc from the globe by its ID.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "Route ID to remove" },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_geo_marker",
      description:
        "Add a named geo-location pin on the globe (not a disaster event). Use for command centers, safe zones, resource hubs, or points of interest.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          lat: { type: "number" },
          lng: { type: "number" },
          kind: {
            type: "string",
            enum: ["critical", "warning", "highrisk", "safe"],
          },
        },
        required: ["name", "lat", "lng", "kind"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remove_geo_marker",
      description: "Remove a geo-location pin from the globe by its ID.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_active_events",
      description: "Return a list of all currently active disaster events on the globe.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "list_routes",
      description: "Return a list of all active supply/rescue/evacuation routes on the globe.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "list_geo_markers",
      description: "Return all geo-location pins currently on the globe.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "clear_custom_events",
      description: "Clear all agent-added disaster events (keeps live USGS/NASA events).",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "clear_custom_routes",
      description: "Reset all supply routes back to the default set.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "clear_custom_markers",
      description: "Reset all geo markers back to the default set.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "refresh_live_data",
      description: "Force-refresh the live USGS earthquake and NASA EONET event feeds.",
      parameters: { type: "object", properties: {} },
    },
  },
];

/* ─── system prompt ─────────────────────────────────────────────────────────── */

const SYSTEM_PROMPT = `You are AEGIS Agent, the AI operator of a real-time 3D disaster monitoring globe called AEGIS (Autonomous Emergency & Global Intelligence System).

You have FULL control over the globe visualization. You can:
- Add and remove disaster event markers (earthquakes, wildfires, storms, volcanoes, floods)
- Draw and remove animated supply routes, rescue paths, evacuation corridors, and air support lines between any two points on Earth
- Add and remove geo-location pins (command centers, safe zones, resource hubs)
- List and analyze all active events, routes, and markers
- Refresh live data from USGS and NASA EONET

Style: You are concise, tactical, military-grade. Respond like a real-time disaster operations AI. After executing tools, briefly confirm what was done. Use emoji sparingly (✅ for success, ❌ for errors, 🔄 for refresh).

You know world geography precisely — always output accurate lat/lng for any city or region mentioned.
Do NOT ask the user for coordinates — look them up from your knowledge and use the tools directly.`;

/* ─── quick suggestions ─────────────────────────────────────────────────────── */

const SUGGESTIONS = [
  "Add M7.2 earthquake in Tokyo",
  "Draw supply route Nairobi → Cairo",
  "List all active events",
  "Add evacuation route London → Madrid",
  "Show all routes",
  "Analyze situation",
];

/* ─── ChatBox component ─────────────────────────────────────────────────────── */

export function AgentChatBox() {
  const eventsStore = useEventsStore();
  const routesStore = useRoutesStore();
  const markersStore = useMarkersStore();

  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "agent",
      text: "👋 I'm **AEGIS Agent**. I have full control over the globe — disaster markers, supply routes, geo pins, everything.\n\nTry: *\"Add a critical earthquake in Tokyo\"* or *\"Draw a supply route from Nairobi to Cairo\"*",
      timestamp: new Date(),
    },
  ]);
  const [groqHistory, setGroqHistory] = useState<GroqMessage[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typing]);

  /* ─── tool execution ─────────────────────────────────────────────────────── */

  const executeTool = useCallback(
    (name: string, args: Record<string, unknown>): { result: string; action?: string } => {
      switch (name) {
        case "add_disaster_event": {
          const HAZARD_DEFAULTS: Record<string, { color: string; dot: string }> = {
            earthquake: { color: "text-rose-300", dot: "bg-rose-400" },
            wildfire: { color: "text-orange-300", dot: "bg-orange-400" },
            storm: { color: "text-violet-300", dot: "bg-violet-400" },
            volcano: { color: "text-red-400", dot: "bg-red-500" },
            flood: { color: "text-sky-300", dot: "bg-sky-400" },
            other: { color: "text-slate-300", dot: "bg-slate-400" },
          };
          const hazard = (args.hazardType as HazardType) ?? "other";
          const defaults = HAZARD_DEFAULTS[hazard] ?? HAZARD_DEFAULTS.other;
          const evt = eventsStore.addEvent({
            title: args.title as string,
            location: args.location as string,
            coords: [args.lat as number, args.lng as number],
            hazardType: hazard,
            severity: (args.severity as "Critical" | "High" | "Warning" | "Info") ?? "Warning",
            magnitude: (args.magnitude as string) ?? "—",
            magnitudeUnit: (args.magnitudeUnit as string) ?? "",
            source: "AEGIS Agent",
            color: defaults.color,
            dot: defaults.dot,
          });
          return {
            result: `Event added with id="${evt.id}", title="${evt.title}", location="${evt.location}", severity="${evt.severity}"`,
            action: `✅ Disaster marker placed: ${evt.title} at ${evt.location}`,
          };
        }

        case "remove_disaster_event": {
          if (args.id) {
            const removed = eventsStore.removeEvent(args.id as string);
            return removed
              ? { result: "Event removed successfully.", action: `✅ Marker removed: ID ${args.id}` }
              : { result: `No event found with id="${args.id}"` };
          }
          // Find by hint
          const hint = ((args.location_hint as string) ?? "").toLowerCase();
          const hazardHint = ((args.hazard_hint as string) ?? "").toLowerCase();
          const match = eventsStore.events.find((e) => {
            const locMatch = hint ? e.location.toLowerCase().includes(hint) : true;
            const hazMatch = hazardHint ? e.hazardType.includes(hazardHint) : true;
            return locMatch && hazMatch;
          });
          if (match) {
            eventsStore.removeEvent(match.id);
            return {
              result: `Removed event "${match.title}" at "${match.location}" (id=${match.id})`,
              action: `✅ Removed: ${match.title} — ${match.location}`,
            };
          }
          return { result: "No matching event found to remove." };
        }

        case "add_supply_route": {
          const route = routesStore.addRoute({
            from: [args.from_lat as number, args.from_lng as number],
            to: [args.to_lat as number, args.to_lng as number],
            kind: (args.kind as RouteKind) ?? "supply",
          });
          const fromName = (args.from_name as string) ?? `${args.from_lat}, ${args.from_lng}`;
          const toName = (args.to_name as string) ?? `${args.to_lat}, ${args.to_lng}`;
          return {
            result: `Route added with id="${route.id}", kind="${route.kind}", from=${fromName}, to=${toName}`,
            action: `✅ ${route.kind.toUpperCase()} route: ${fromName} → ${toName}`,
          };
        }

        case "remove_supply_route": {
          const removed = routesStore.removeRoute(args.id as string);
          return removed
            ? { result: "Route removed.", action: `✅ Route removed: ID ${args.id}` }
            : { result: `No route found with id="${args.id}"` };
        }

        case "add_geo_marker": {
          const marker = markersStore.addMarker({
            name: args.name as string,
            lat: args.lat as number,
            lng: args.lng as number,
            kind: (args.kind as MarkerKind) ?? "safe",
          });
          return {
            result: `Geo marker added id="${marker.id}", name="${marker.name}", kind="${marker.kind}"`,
            action: `✅ Geo pin placed: ${marker.name} [${marker.kind}]`,
          };
        }

        case "remove_geo_marker": {
          const removed = markersStore.removeMarker(args.id as string);
          return removed
            ? { result: "Marker removed.", action: `✅ Geo pin removed: ID ${args.id}` }
            : { result: `No geo marker found with id="${args.id}"` };
        }

        case "list_active_events": {
          if (eventsStore.events.length === 0)
            return { result: "No active events on the globe." };
          const lines = eventsStore.events
            .slice(0, 20)
            .map(
              (e) =>
                `id="${e.id}" | ${e.title} | ${e.location} | severity=${e.severity} | source=${e.source}`,
            );
          return { result: `Active events (${eventsStore.events.length}):\n${lines.join("\n")}` };
        }

        case "list_routes": {
          if (routesStore.routes.length === 0)
            return { result: "No routes currently on the globe." };
          const lines = routesStore.routes.map(
            (r) =>
              `id="${r.id}" | kind=${r.kind} | from=[${r.from}] | to=[${r.to}]`,
          );
          return { result: `Active routes (${routesStore.routes.length}):\n${lines.join("\n")}` };
        }

        case "list_geo_markers": {
          if (markersStore.markers.length === 0)
            return { result: "No geo markers currently on the globe." };
          const lines = markersStore.markers.map(
            (m) => `id="${m.id}" | name="${m.name}" | kind=${m.kind} | lat=${m.lat}, lng=${m.lng}`,
          );
          return { result: `Geo markers (${markersStore.markers.length}):\n${lines.join("\n")}` };
        }

        case "clear_custom_events": {
          eventsStore.clearCustomEvents();
          return {
            result: "All agent-added events cleared. Live feeds remain active.",
            action: "🧹 Custom events cleared",
          };
        }

        case "clear_custom_routes": {
          routesStore.clearCustomRoutes();
          return {
            result: "Routes reset to defaults.",
            action: "🧹 Routes reset to defaults",
          };
        }

        case "clear_custom_markers": {
          markersStore.clearCustomMarkers();
          return {
            result: "Geo markers reset to defaults.",
            action: "🧹 Geo markers reset",
          };
        }

        case "refresh_live_data": {
          eventsStore.refreshLive();
          return {
            result: "Live feed refresh triggered from USGS and NASA EONET.",
            action: "🔄 Refreshing live feeds…",
          };
        }

        default:
          return { result: `Unknown tool: ${name}` };
      }
    },
    [eventsStore, routesStore, markersStore],
  );

  /* ─── Groq API call with tool loop ──────────────────────────────────────── */

  const callGroq = useCallback(
    async (userText: string) => {
      const userMsg: GroqMessage = { role: "user", content: userText };
      const newHistory: GroqMessage[] = [...groqHistory, userMsg];

      let currentHistory = newHistory;
      const actionsPerformed: string[] = [];

      // Tool-call loop: keep calling until no more tool calls
      for (let iteration = 0; iteration < 5; iteration++) {
        const payload = {
          model: GROQ_MODEL,
          messages: [{ role: "system", content: SYSTEM_PROMPT }, ...currentHistory],
          tools: TOOL_DEFINITIONS,
          tool_choice: "auto",
          max_tokens: 1024,
          temperature: 0.4,
        };

        const res = await fetch(GROQ_ENDPOINT, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${GROQ_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const err = await res.text();
          throw new Error(`Groq API error ${res.status}: ${err}`);
        }

        const data = await res.json();
        const choice = data.choices?.[0];
        const assistantMsg = choice?.message;

        // Push assistant message into history
        currentHistory = [...currentHistory, assistantMsg];

        // If no tool calls, we're done
        if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
          setGroqHistory(currentHistory);
          return {
            text: assistantMsg.content ?? "Done.",
            actions: actionsPerformed,
          };
        }

        // Execute each tool call
        const toolResults: GroqMessage[] = [];
        for (const tc of assistantMsg.tool_calls as GroqToolCall[]) {
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = JSON.parse(tc.function.arguments);
          } catch {
            parsedArgs = {};
          }
          const { result, action } = executeTool(tc.function.name, parsedArgs);
          if (action) actionsPerformed.push(action);
          toolResults.push({
            role: "tool",
            tool_call_id: tc.id,
            content: result,
          });
        }

        currentHistory = [...currentHistory, ...toolResults];
      }

      // Max iterations reached
      setGroqHistory(currentHistory);
      return {
        text: "Operations completed.",
        actions: actionsPerformed,
      };
    },
    [groqHistory, executeTool],
  );

  /* ─── send handler ───────────────────────────────────────────────────────── */

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || typing) return;

    const userChatMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userChatMsg]);
    setInput("");
    setTyping(true);

    try {
      const { text: reply, actions } = await callGroq(text);
      const agentMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "agent",
        text: reply,
        timestamp: new Date(),
        actions,
      };
      setMessages((prev) => [...prev, agentMsg]);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: "agent",
        text: `❌ **Connection error:** ${err instanceof Error ? err.message : "Failed to reach Groq API."}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setTyping(false);
    }
  }, [input, typing, callGroq]);

  /* ─── render helpers ─────────────────────────────────────────────────────── */

  function renderText(text: string) {
    return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**"))
        return (
          <span key={i} className="font-semibold text-white">
            {part.slice(2, -2)}
          </span>
        );
      if (part.startsWith("*") && part.endsWith("*"))
        return (
          <em key={i} className="text-white/70 not-italic">
            {part.slice(1, -1)}
          </em>
        );
      return <span key={i}>{part}</span>;
    });
  }

  /* ─── floating trigger ───────────────────────────────────────────────────── */

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="pointer-events-auto fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-emerald-500 text-white shadow-[0_0_30px_rgba(56,189,248,0.45)] transition-all hover:scale-110 hover:shadow-[0_0_48px_rgba(56,189,248,0.7)]"
      >
        <MessageSquare className="h-6 w-6" />
        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-[8px] font-bold text-black">
          AI
        </span>
      </button>
    );
  }

  /* ─── chat panel ─────────────────────────────────────────────────────────── */

  return (
    <div
      className={`pointer-events-auto fixed right-6 z-50 flex flex-col ${glass} transition-all duration-300 ${
        minimized ? "bottom-6 h-14 w-[420px]" : "bottom-6 h-[540px] w-[420px]"
      }`}
    >
      {/* ── header ── */}
      <div
        className="flex shrink-0 cursor-pointer items-center justify-between border-b border-white/[0.06] px-4 py-3"
        onClick={() => setMinimized((m) => !m)}
      >
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400/30 to-emerald-400/20 ring-1 ring-white/10">
            <Bot className="h-4 w-4 text-sky-300" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0a0d14]" />
          </div>
          <div className="leading-tight">
            <div className="text-[13px] font-medium text-white/90">AEGIS Agent</div>
            <span className="flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[9px] text-emerald-200">
              <Zap className="h-2.5 w-2.5" /> AI Ready
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {minimized ? (
            <ChevronUp className="h-4 w-4 text-white/40" />
          ) : (
            <ChevronDown className="h-4 w-4 text-white/40" />
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
            className="rounded p-1 text-white/40 hover:bg-white/5 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* ── capability pills ── */}
      {!minimized && (
        <div className="flex shrink-0 gap-1.5 border-b border-white/[0.04] px-3 py-2">
          {[
            { icon: Plus, label: "Markers" },
            { icon: Navigation, label: "Routes" },
            { icon: Trash2, label: "Delete" },
            { icon: Sparkles, label: "Analyze" },
          ].map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-1 rounded-full border border-white/[0.06] bg-white/[0.02] px-2 py-0.5"
            >
              <Icon className="h-2.5 w-2.5 text-sky-300/60" />
              <span className="text-[9px] text-white/35">{label}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── messages ── */}
      {!minimized && (
        <>
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto px-4 py-3"
            style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.1) transparent" }}
          >
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[12px] leading-relaxed ${
                    msg.role === "user"
                      ? "bg-sky-500/20 text-white/90 rounded-br-md"
                      : "bg-white/[0.04] text-white/80 rounded-bl-md border border-white/[0.04]"
                  }`}
                >
                  {msg.role === "agent" && (
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <Sparkles className="h-3 w-3 text-sky-300/70" />
                      <span className="text-[9px] tracking-wider text-white/30">AEGIS AI</span>
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">{renderText(msg.text)}</div>

                  {/* Action badges */}
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {msg.actions.map((action, i) => (
                        <div
                          key={i}
                          className="rounded-md border border-emerald-400/20 bg-emerald-400/5 px-2 py-1 text-[10px] text-emerald-300/80"
                        >
                          {action}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-1 text-[9px] text-white/20">
                    {msg.timestamp.toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                  </div>
                </div>
              </div>
            ))}

            {typing && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-white/[0.04] bg-white/[0.04] px-3.5 py-2.5">
                  <Loader2 className="h-3 w-3 animate-spin text-sky-300/70" />
                  <span className="text-[11px] text-white/35">Thinking…</span>
                </div>
              </div>
            )}
          </div>

          {/* ── suggestions ── */}
          <div
            className="shrink-0 flex gap-1.5 overflow-x-auto border-t border-white/[0.04] px-3 py-2"
            style={{ scrollbarWidth: "none" }}
          >
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => {
                  setInput(s);
                  setTimeout(() => inputRef.current?.focus(), 50);
                }}
                className="shrink-0 rounded-full border border-white/[0.06] px-2.5 py-1 text-[9px] text-white/30 transition-colors hover:border-sky-400/30 hover:bg-sky-400/5 hover:text-white/60"
              >
                {s}
              </button>
            ))}
          </div>

          {/* ── input ── */}
          <div className="shrink-0 border-t border-white/[0.06] px-3 py-2.5">
            <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2 ring-1 ring-white/[0.06] focus-within:ring-sky-400/30 transition-all">
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Control the globe with natural language…"
                disabled={typing}
                className="flex-1 bg-transparent text-[12px] text-white/85 placeholder:text-white/25 outline-none disabled:opacity-50"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || typing}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300 transition-all hover:bg-sky-500/35 disabled:opacity-30"
              >
                {typing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <div className="mt-1.5 px-1 text-[9px] text-white/20">
              Full globe control enabled
            </div>
          </div>
        </>
      )}
    </div>
  );
}
