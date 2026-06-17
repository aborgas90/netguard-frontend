"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Activity,
  Wifi,
  Download,
  Upload,
  MonitorSmartphone,
  Cpu,
  Clock,
  Zap,
  ShieldCheck,
  ShieldOff,
  Server,
  Ban,
  CheckCircle,
  XCircle,
  Laptop,
  Smartphone,
  Router,
  HardDrive,
  Globe,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

/* ─── Types (matching new Go backend) ─────────────────────── */

type Device = {
  ip: string;
  mac: string;
  hostname: string;
  vendor?: string;
  status: string;
  blocked: boolean;
  download: number;
  upload: number;
  limit: number | null;
  lastSeen: string;
  port?: string;
  duration?: string;
};

type NetworkStats = {
  downloadSpeed: number;
  uploadSpeed: number;
  connectedDevices: number;
  blockedDevices: number;
  status: string;
};

type Analytics = {
  todayUsage: string;
  peakHour: string;
};

type DashboardData = {
  networkStats: NetworkStats;
  devices: Device[];
  analytics: Analytics;
  insight: string;
  timestamp: string;
};

type ChartData = {
  time: string;
  download: number;
  upload: number;
};

type Toast = {
  id: number;
  message: string;
  type: "success" | "error" | "info";
};

const API_URL = "http://localhost:8080";
const WS_URL = "ws://localhost:8080/ws";

/* ─── Helper: Device Icon ─────────────────────────────────── */

function getDeviceIcon(hostname: string, ip: string) {
  const h = hostname.toLowerCase();
  if (h.includes("iphone") || h.includes("android") || h.includes("pixel") || h.includes("samsung") || h.includes("oppo") || h.includes("vivo") || h.includes("xiaomi"))
    return <Smartphone className="h-5 w-5 text-blue-400" />;
  if (h.includes("macbook") || h.includes("laptop") || h.includes("thinkpad") || h.includes("desktop"))
    return <Laptop className="h-5 w-5 text-purple-400" />;
  if (h.includes("tv") || h.includes("chromecast") || h.includes("roku"))
    return <HardDrive className="h-5 w-5 text-amber-400" />;
  if (ip.endsWith(".1"))
    return <Router className="h-5 w-5 text-green-400" />;
  return <Globe className="h-5 w-5 text-zinc-400" />;
}

function getDeviceLabel(hostname: string, ip: string): string {
  if (hostname && hostname !== "Unknown Device") return hostname;
  if (ip.endsWith(".1")) return "Router / Gateway";
  return ip;
}

/* ─── Main Component ──────────────────────────────────────── */

export default function NetGuardDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [history, setHistory] = useState<ChartData[]>([]);
  const [connected, setConnected] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingIPs, setLoadingIPs] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<"dashboard" | "devices">("dashboard");

  /* ─── Toast system ────────────────────────────────────── */

  const addToast = useCallback((message: string, type: Toast["type"] = "info") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  /* ─── WebSocket connection ────────────────────────────── */

  useEffect(() => {
    let ws: WebSocket;
    let reconnectTimeout: ReturnType<typeof setTimeout>;

    const connect = () => {
      ws = new WebSocket(WS_URL);

      ws.onopen = () => {
        setConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const parsedData: DashboardData = JSON.parse(event.data);
          setData(parsedData);

          setHistory((prev) => {
            const now = new Date();
            const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;
            const newEntry = {
              time: timeStr,
              download: parsedData.networkStats.downloadSpeed,
              upload: parsedData.networkStats.uploadSpeed,
            };
            const newHistory = [...prev, newEntry];
            return newHistory.length > 30 ? newHistory.slice(-30) : newHistory;
          });
        } catch (err) {
          console.error("Failed to parse websocket message", err);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        reconnectTimeout = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      ws?.close();
      clearTimeout(reconnectTimeout);
    };
  }, []);

  /* ─── API calls: Block / Unblock ──────────────────────── */

  const blockDevice = async (ip: string, hostname: string) => {
    setLoadingIPs((prev) => new Set(prev).add(ip));
    try {
      const res = await fetch(`${API_URL}/api/devices/block`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip, name: hostname }),
      });
      const result = await res.json();
      if (result.success) {
        addToast(`Blocked ${getDeviceLabel(hostname, ip)}`, "success");
      } else {
        addToast(result.message || "Failed to block device", "error");
      }
    } catch {
      addToast("Network error — is the backend running?", "error");
    } finally {
      setLoadingIPs((prev) => {
        const next = new Set(prev);
        next.delete(ip);
        return next;
      });
    }
  };

  const unblockDevice = async (ip: string, hostname: string) => {
    setLoadingIPs((prev) => new Set(prev).add(ip));
    try {
      const res = await fetch(`${API_URL}/api/devices/unblock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip }),
      });
      const result = await res.json();
      if (result.success) {
        addToast(`Unblocked ${getDeviceLabel(hostname, ip)}`, "success");
      } else {
        addToast(result.message || "Failed to unblock device", "error");
      }
    } catch {
      addToast("Network error — is the backend running?", "error");
    } finally {
      setLoadingIPs((prev) => {
        const next = new Set(prev);
        next.delete(ip);
        return next;
      });
    }
  };

  const rawFilteredDevices = data?.devices.filter((d) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      d.ip.includes(q) ||
      d.mac.toLowerCase().includes(q) ||
      d.hostname.toLowerCase().includes(q)
    );
  }) ?? [];

  const onlineDevices = rawFilteredDevices.filter((d) => d.status === "Online" && !d.blocked);
  const offlineDevices = rawFilteredDevices.filter((d) => d.status === "Offline" && !d.blocked);
  const blockedDevices = rawFilteredDevices.filter((d) => d.blocked);

  const filteredDevices = [
    ...onlineDevices,
    ...offlineDevices,
    ...blockedDevices
  ];

  /* ─── Loading state ───────────────────────────────────── */

  if (!data) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#09090b] text-cyan-400">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <ShieldCheck className="h-16 w-16 glow-text" />
            <div className="absolute inset-0 animate-ping">
              <ShieldCheck className="h-16 w-16 text-cyan-400/20" />
            </div>
          </div>
          <h1 className="text-2xl font-bold tracking-widest glow-text">
            NETGUARD
          </h1>
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 animate-spin text-zinc-500" />
            <p className="text-zinc-500 text-sm">
              Connecting to backend on :8080...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#09090b] text-zinc-100 overflow-hidden font-sans">

      {/* ─── TOAST NOTIFICATIONS ─────────────────────────── */}
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast-enter flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-md text-sm font-medium shadow-2xl
              ${toast.type === "success" ? "bg-green-500/10 border-green-500/30 text-green-400" : ""}
              ${toast.type === "error" ? "bg-red-500/10 border-red-500/30 text-red-400" : ""}
              ${toast.type === "info" ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-400" : ""}
            `}
          >
            {toast.type === "success" && <CheckCircle className="h-4 w-4 shrink-0" />}
            {toast.type === "error" && <XCircle className="h-4 w-4 shrink-0" />}
            {toast.type === "info" && <Activity className="h-4 w-4 shrink-0" />}
            {toast.message}
          </div>
        ))}
      </div>

      {/* ─── SIDEBAR ─────────────────────────────────────── */}
      <div className="w-64 border-r border-[#27272a] bg-[#0c0c0e] flex-col hidden md:flex">
        <div className="p-6 flex items-center gap-3 border-b border-[#27272a]">
          <div className="p-2 bg-cyan-500/10 rounded-lg animate-pulse-glow">
            <ShieldCheck className="h-6 w-6 text-cyan-400" />
          </div>
          <div>
            <h1 className="font-bold text-lg text-white tracking-wide glow-text">
              NETGUARD
            </h1>
            <p className="text-xs text-zinc-500 uppercase tracking-widest">
              Network Control
            </p>
          </div>
        </div>

        <div className="flex-1 py-6 px-4 space-y-1">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all cursor-pointer text-left ${
              activeTab === "dashboard"
                ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                : "text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent"
            }`}
          >
            <Activity className="h-5 w-5" />
            <span className="font-medium">Dashboard</span>
          </button>
          <button
            onClick={() => setActiveTab("devices")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all cursor-pointer text-left ${
              activeTab === "devices"
                ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                : "text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent"
            }`}
          >
            <MonitorSmartphone className="h-5 w-5" />
            <span className="font-medium">Devices</span>
            {data.networkStats.connectedDevices > 0 && (
              <span className="ml-auto text-xs bg-cyan-500/20 text-cyan-400 px-2 py-0.5 rounded-full">
                {data.networkStats.connectedDevices}
              </span>
            )}
          </button>
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer border border-transparent">
            <Server className="h-5 w-5" />
            <span className="font-medium">Network</span>
          </div>
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer border border-transparent">
            <Zap className="h-5 w-5" />
            <span className="font-medium">Firewall</span>
            {data.networkStats.blockedDevices > 0 && (
              <span className="ml-auto text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full">
                {data.networkStats.blockedDevices}
              </span>
            )}
          </div>
        </div>

        <div className="p-4 mt-auto space-y-3">
          {/* Blocked count badge */}
          {data.networkStats.blockedDevices > 0 && (
            <div className="p-3 rounded-xl bg-red-500/5 border border-red-500/20 flex items-center gap-3">
              <ShieldOff className="h-4 w-4 text-red-400" />
              <div>
                <p className="text-xs font-medium text-red-400">
                  {data.networkStats.blockedDevices} device{data.networkStats.blockedDevices > 1 ? "s" : ""} blocked
                </p>
              </div>
            </div>
          )}
          <div className="p-4 rounded-xl bg-[#18181b] border border-[#27272a] flex items-center gap-3">
            <div
              className={`h-3 w-3 rounded-full ${
                connected
                  ? "bg-green-500 shadow-[0_0_8px_#22c55e]"
                  : "bg-red-500 shadow-[0_0_8px_#ef4444]"
              }`}
            />
            <div>
              <p className="text-sm font-medium">
                {connected ? "Connected" : "Disconnected"}
              </p>
              <p className="text-xs text-zinc-500">
                {connected ? "Backend Online" : "Reconnecting..."}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── MAIN CONTENT ────────────────────────────────── */}
      <div className="flex-1 flex flex-col h-screen overflow-y-auto">
        {/* HEADER */}
        <header className="h-16 border-b border-[#27272a] flex items-center justify-between px-8 bg-[#09090b]/80 backdrop-blur-md sticky top-0 z-10">
          <div>
            <h2 className="text-xl font-bold text-white">
              {activeTab === "dashboard" ? "Network Overview" : "Device Management"}
            </h2>
            <p className="text-xs text-zinc-400">
              {activeTab === "dashboard"
                ? "Real-time bandwidth and device monitoring"
                : "Block, unblock, and manage connected devices"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium border ${
                data.networkStats.status === "Excellent"
                  ? "bg-green-500/10 border-green-500/20 text-green-400"
                  : data.networkStats.status === "Good"
                  ? "bg-cyan-500/10 border-cyan-500/20 text-cyan-400"
                  : "bg-amber-500/10 border-amber-500/20 text-amber-400"
              }`}
            >
              <Wifi className="h-4 w-4" />
              <span>{data.networkStats.status}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-8 space-y-6">

          {/* ═══════════ DASHBOARD TAB ═══════════ */}
          {activeTab === "dashboard" && (
            <>
              {/* STAT CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  label="Download"
                  value={`${data.networkStats.downloadSpeed.toFixed(1)}`}
                  unit="Mbps"
                  icon={<Download className="h-5 w-5 text-cyan-400" />}
                  color="cyan"
                  delay={0}
                />
                <StatCard
                  label="Upload"
                  value={`${data.networkStats.uploadSpeed.toFixed(1)}`}
                  unit="Mbps"
                  icon={<Upload className="h-5 w-5 text-blue-400" />}
                  color="blue"
                  delay={1}
                />
                <StatCard
                  label="Devices"
                  value={`${data.networkStats.connectedDevices}`}
                  unit="connected"
                  icon={<MonitorSmartphone className="h-5 w-5 text-purple-400" />}
                  color="purple"
                  delay={2}
                />
                <StatCard
                  label="Blocked"
                  value={`${data.networkStats.blockedDevices}`}
                  unit="devices"
                  icon={<Ban className="h-5 w-5 text-red-400" />}
                  color="red"
                  delay={3}
                />
              </div>

              {/* CHART + INSIGHTS */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Chart */}
                <div className="lg:col-span-2 bg-[#18181b] p-6 rounded-2xl border border-[#27272a] flex flex-col relative overflow-hidden">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="text-lg font-bold text-white">
                        Real-time Traffic
                      </h3>
                      <p className="text-sm text-zinc-400">
                        Live bandwidth (Mbps)
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#22d3ee]" />
                        <span className="text-xs text-zinc-400">Download</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-[0_0_6px_#3b82f6]" />
                        <span className="text-xs text-zinc-400">Upload</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 min-h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={history}
                        margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#27272a"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="time"
                          stroke="#52525b"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          minTickGap={30}
                        />
                        <YAxis
                          stroke="#52525b"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(v) => `${v}`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#18181b",
                            borderColor: "#27272a",
                            borderRadius: "12px",
                            fontSize: "13px",
                          }}
                          itemStyle={{ color: "#fff" }}
                          formatter={(value: unknown) => [
                            `${Number(value || 0).toFixed(2)} Mbps`,
                          ]}
                        />
                        <Line
                          type="monotone"
                          dataKey="download"
                          stroke="#22d3ee"
                          strokeWidth={2.5}
                          dot={false}
                          activeDot={{
                            r: 5,
                            fill: "#22d3ee",
                            stroke: "#000",
                            strokeWidth: 2,
                          }}
                          animationDuration={300}
                        />
                        <Line
                          type="monotone"
                          dataKey="upload"
                          stroke="#3b82f6"
                          strokeWidth={2.5}
                          dot={false}
                          activeDot={{
                            r: 5,
                            fill: "#3b82f6",
                            stroke: "#000",
                            strokeWidth: 2,
                          }}
                          animationDuration={300}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Insights + Analytics */}
                <div className="space-y-4">
                  <div className="bg-gradient-to-br from-cyan-900/30 to-[#18181b] p-5 rounded-2xl border border-cyan-500/20 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-3 opacity-[0.07]">
                      <Cpu className="h-20 w-20 text-cyan-400" />
                    </div>
                    <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
                      <Zap className="h-4 w-4 text-cyan-400" />
                      Network Insight
                    </h3>
                    <div className="p-3 bg-black/40 rounded-xl border border-cyan-500/10 backdrop-blur-sm mt-3">
                      <p className="text-cyan-100 text-sm leading-relaxed">
                        &ldquo;{data.insight}&rdquo;
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#18181b] p-5 rounded-2xl border border-[#27272a]">
                    <h3 className="text-base font-bold text-white mb-3 flex items-center gap-2">
                      <Clock className="h-4 w-4 text-zinc-400" />
                      Analytics
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center p-3 bg-[#0c0c0e] rounded-xl border border-[#27272a]">
                        <span className="text-zinc-400 text-sm">
                          Session Usage
                        </span>
                        <span className="text-white font-bold text-sm">
                          {data.analytics.todayUsage}
                        </span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-[#0c0c0e] rounded-xl border border-[#27272a]">
                        <span className="text-zinc-400 text-sm">
                          Peak Hours
                        </span>
                        <span className="text-white font-bold text-sm">
                          {data.analytics.peakHour}
                        </span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-[#0c0c0e] rounded-xl border border-[#27272a]">
                        <span className="text-zinc-400 text-sm">
                          Online Now
                        </span>
                        <span className="text-green-400 font-bold text-sm">
                          {data.networkStats.connectedDevices} devices
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* QUICK DEVICE LIST */}
              <DeviceTable
                devices={filteredDevices.slice(0, 5)}
                loadingIPs={loadingIPs}
                onBlock={blockDevice}
                onUnblock={unblockDevice}
                compact
              />
            </>
          )}

          {/* ═══════════ DEVICES TAB ═══════════ */}
          {activeTab === "devices" && (
            <>
              {/* Search bar */}
              <div className="flex items-center gap-3">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Search by IP, MAC, or hostname..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-[#18181b] border border-[#27272a] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-cyan-500/50 transition-colors"
                  />
                </div>
                <div className="text-sm text-zinc-400 whitespace-nowrap">
                  {filteredDevices.length} device{filteredDevices.length !== 1 ? "s" : ""}
                </div>
              </div>

              {/* Online Devices */}
              {onlineDevices.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-400 shadow-[0_0_6px_#22c55e]" />
                    Online ({onlineDevices.length})
                  </h3>
                  <DeviceTable
                    devices={onlineDevices}
                    loadingIPs={loadingIPs}
                    onBlock={blockDevice}
                    onUnblock={unblockDevice}
                  />
                </div>
              )}

              {/* Offline Devices */}
              {offlineDevices.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-3 mt-6 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-zinc-500 shadow-[0_0_6px_#71717a]" />
                    Offline ({offlineDevices.length})
                  </h3>
                  <DeviceTable
                    devices={offlineDevices}
                    loadingIPs={loadingIPs}
                    onBlock={blockDevice}
                    onUnblock={unblockDevice}
                  />
                </div>
              )}

              {/* Blocked Devices */}
              {blockedDevices.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-red-400 uppercase tracking-wider mb-3 mt-6 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-red-400 shadow-[0_0_6px_#ef4444]" />
                    Blocked ({blockedDevices.length})
                  </h3>
                  <DeviceTable
                    devices={blockedDevices}
                    loadingIPs={loadingIPs}
                    onBlock={blockDevice}
                    onUnblock={unblockDevice}
                  />
                </div>
              )}

              {filteredDevices.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
                  <MonitorSmartphone className="h-12 w-12 mb-4 opacity-30" />
                  <p className="text-lg font-medium">No devices found</p>
                  <p className="text-sm">
                    {searchQuery
                      ? "Try a different search query"
                      : "Waiting for device discovery..."}
                  </p>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

/* ─── StatCard Component ──────────────────────────────────── */

function StatCard({
  label,
  value,
  unit,
  icon,
  color,
  delay,
}: {
  label: string;
  value: string;
  unit: string;
  icon: React.ReactNode;
  color: "cyan" | "blue" | "purple" | "red" | "amber" | "green";
  delay: number;
}) {
  const colorMap = {
    cyan: "hover:border-cyan-500/30 bg-cyan-500/5 group-hover:bg-cyan-500/10",
    blue: "hover:border-blue-500/30 bg-blue-500/5 group-hover:bg-blue-500/10",
    purple:
      "hover:border-purple-500/30 bg-purple-500/5 group-hover:bg-purple-500/10",
    red: "hover:border-red-500/30 bg-red-500/5 group-hover:bg-red-500/10",
    amber:
      "hover:border-amber-500/30 bg-amber-500/5 group-hover:bg-amber-500/10",
    green:
      "hover:border-green-500/30 bg-green-500/5 group-hover:bg-green-500/10",
  };

  const iconBgMap = {
    cyan: "bg-cyan-500/10",
    blue: "bg-blue-500/10",
    purple: "bg-purple-500/10",
    red: "bg-red-500/10",
    amber: "bg-amber-500/10",
    green: "bg-green-500/10",
  };

  return (
    <div
      className={`animate-slide-up bg-[#18181b] p-5 rounded-2xl border border-[#27272a] ${colorMap[color].split(" ")[0]} transition-all group relative overflow-hidden`}
      style={{ animationDelay: `${delay * 80}ms` }}
    >
      <div
        className={`absolute top-0 right-0 w-28 h-28 ${colorMap[color].split(" ")[1]} rounded-full -mr-14 -mt-14 blur-2xl ${colorMap[color].split(" ")[2]} transition-all`}
      />
      <div className="flex justify-between items-start relative">
        <div>
          <p className="text-zinc-400 text-xs font-medium mb-1">{label}</p>
          <h3 className="text-2xl font-bold text-white tracking-tight">
            {value}{" "}
            <span className="text-sm text-zinc-500 font-normal">{unit}</span>
          </h3>
        </div>
        <div className={`p-2.5 ${iconBgMap[color]} rounded-xl`}>{icon}</div>
      </div>
    </div>
  );
}

/* ─── DeviceTable Component ───────────────────────────────── */

function DeviceTable({
  devices,
  loadingIPs,
  onBlock,
  onUnblock,
  compact,
}: {
  devices: Device[];
  loadingIPs: Set<string>;
  onBlock: (ip: string, hostname: string) => void;
  onUnblock: (ip: string, hostname: string) => void;
  compact?: boolean;
}) {
  return (
    <div className="bg-[#18181b] rounded-2xl border border-[#27272a] overflow-hidden">
      {compact && (
        <div className="p-4 border-b border-[#27272a] flex justify-between items-center">
          <div>
            <h3 className="text-base font-bold text-white">
              Connected Devices
            </h3>
            <p className="text-xs text-zinc-400">
              Real devices on your network
            </p>
          </div>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#0c0c0e] border-b border-[#27272a]">
              <th className="py-3 px-5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                Device
              </th>
              <th className="py-3 px-5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                IP / MAC
              </th>
              {!compact && (
                <>
                  <th className="py-3 px-5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    Port
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    Duration
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    Usage
                  </th>
                </>
              )}
              <th className="py-3 px-5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                Status
              </th>
              <th className="py-3 px-5 text-xs font-semibold text-zinc-400 uppercase tracking-wider text-right">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#27272a]">
            {devices.map((device, i) => {
              const isGateway = device.ip.endsWith(".1");
              const isLoading = loadingIPs.has(device.ip);

              return (
                <tr
                  key={`${device.ip}-${device.mac}`}
                  className="hover:bg-white/[0.02] transition-colors animate-fade-in"
                  style={{ animationDelay: `${i * 50}ms` }}
                >
                  <td className="py-3 px-5">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-[#27272a] rounded-lg">
                        {getDeviceIcon(device.hostname, device.ip)}
                      </div>
                      <div>
                        <p className="font-medium text-white text-sm">
                          {getDeviceLabel(device.hostname, device.ip)}
                        </p>
                        {device.hostname !== "Unknown Device" && (
                          <p className="text-xs text-zinc-500 font-mono">
                            {device.mac}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-5">
                    <p className="text-sm text-zinc-300 font-mono">
                      {device.ip}
                    </p>
                    {device.hostname === "Unknown Device" && (
                      <p className="text-xs text-zinc-500 font-mono">
                        {device.mac}
                      </p>
                    )}
                  </td>
                  {!compact && (
                    <>
                      <td className="py-3 px-5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-cyan-950/40 text-cyan-400 border border-cyan-500/20">
                          {device.port || "--"}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-xs text-zinc-400 font-medium">
                        {device.duration || "--"}
                      </td>
                      <td className="py-3 px-5">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1.5 text-xs text-cyan-400">
                            <Download className="h-3 w-3" />
                            {device.download.toFixed(1)} Mbps
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-blue-400">
                            <Upload className="h-3 w-3" />
                            {device.upload.toFixed(1)} Mbps
                          </div>
                        </div>
                      </td>
                    </>
                  )}
                  <td className="py-3 px-5">
                    {device.blocked ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                        <Ban className="h-3 w-3" />
                        Blocked
                      </span>
                    ) : device.status === "Online" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                        <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
                        Online
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-500/10 text-zinc-400 border border-zinc-500/20">
                        <div className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
                        Offline
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-5 text-right">
                    {isGateway ? (
                      <span className="text-xs text-zinc-500 italic">
                        Gateway
                      </span>
                    ) : device.blocked ? (
                      <button
                        onClick={() =>
                          onUnblock(device.ip, device.hostname)
                        }
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20 hover:bg-green-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {isLoading ? (
                          <RefreshCw className="h-3 w-3 animate-spin" />
                        ) : (
                          <CheckCircle className="h-3 w-3" />
                        )}
                        Unblock
                      </button>
                    ) : (
                      <button
                        onClick={() =>
                          onBlock(device.ip, device.hostname)
                        }
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {isLoading ? (
                          <RefreshCw className="h-3 w-3 animate-spin" />
                        ) : (
                          <Ban className="h-3 w-3" />
                        )}
                        Block
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
