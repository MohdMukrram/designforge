import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { AlertTriangle, CheckCircle2, Flame, Zap, ServerCrash, Database, Layers } from 'lucide-react';
import { api } from '../lib/api';
import { SimulationResult } from '../types';

const SCENARIOS = [
  { id: 'normal', label: 'Normal Load', icon: CheckCircle2, color: 'text-emerald-300' },
  { id: 'traffic_10x', label: '10x Traffic Spike', icon: Zap, color: 'text-amber-300' },
  { id: 'server_failure', label: '1 Server Fails', icon: ServerCrash, color: 'text-orange-300' },
  { id: 'db_unavailable', label: 'DB Unavailable', icon: Database, color: 'text-rose-300' },
  { id: 'cache_disabled', label: 'Cache Disabled', icon: Flame, color: 'text-rose-300' },
  { id: 'queue_overloaded', label: 'Queue Overload', icon: Layers, color: 'text-violet-300' },
] as const;

export function SimulatorPanel({ compact = false, defaultRps = 1200 }: { compact?: boolean; defaultRps?: number }) {
  const [params, setParams] = useState({
    dailyActiveUsers: 250000,
    requestsPerSecond: defaultRps,
    readWriteRatio: 85,
    avgPayloadSizeKb: 14,
    databaseSizeGb: 600,
    trafficGrowthPct: 35,
    cacheHitRatio: 82,
    numServers: 5,
    serverCapacityRps: 450,
    networkBandwidthMbps: 1000,
    scenario: 'normal' as (typeof SCENARIOS)[number]['id'],
  });

  const [result, setResult] = useState<SimulationResult | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      api<SimulationResult>('/simulate', {
        method: 'POST',
        body: JSON.stringify(params),
      })
        .then(setResult)
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [params]);

  const setNum = (k: keyof typeof params, v: string) => setParams((p) => ({ ...p, [k]: Number(v) }));

  return (
    <div className={`${compact ? 'p-3 space-y-3' : 'p-5 lg:p-6 space-y-5 max-w-7xl mx-auto'} text-xs`}>
      {/* Disclaimer banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-blue-500/10 border border-blue-500/25 text-blue-200 text-[11px]">
        <span>
          <strong>Educational Simulation Estimate:</strong> Simplified queuing & capacity model for learning — not a production performance guarantee.
        </span>
      </div>

      {/* Scenario Buttons */}
      <div className="flex flex-wrap gap-2">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            onClick={() => setParams((p) => ({ ...p, scenario: s.id }))}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
              params.scenario === s.id
                ? 'bg-blue-600/20 border-blue-500 text-white shadow-sm'
                : 'bg-[#0D1322] border-[#1E2942] text-slate-300 hover:border-slate-500'
            }`}
          >
            <s.icon className={`w-3.5 h-3.5 ${s.color}`} /> {s.label}
          </button>
        ))}
      </div>

      {/* Config Sliders Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 bg-[#0D1322] border border-[#1E2942] rounded-xl p-3.5">
        {[
          { key: 'dailyActiveUsers', label: 'Daily Active Users', min: 1000, max: 10000000, step: 10000 },
          { key: 'requestsPerSecond', label: 'Base RPS', min: 10, max: 50000, step: 100 },
          { key: 'readWriteRatio', label: 'Read Ratio (%)', min: 10, max: 99, step: 1 },
          { key: 'avgPayloadSizeKb', label: 'Avg Payload (KB)', min: 1, max: 256, step: 1 },
          { key: 'databaseSizeGb', label: 'DB Size (GB)', min: 10, max: 20000, step: 50 },
          { key: 'trafficGrowthPct', label: 'Growth (%/yr)', min: 0, max: 200, step: 5 },
          { key: 'cacheHitRatio', label: 'Cache Hit (%)', min: 0, max: 99, step: 1 },
          { key: 'numServers', label: 'App Servers', min: 1, max: 50, step: 1 },
          { key: 'serverCapacityRps', label: 'Cap / Server (RPS)', min: 50, max: 5000, step: 50 },
          { key: 'networkBandwidthMbps', label: 'Bandwidth (Mbps)', min: 50, max: 20000, step: 50 },
        ].map((f) => (
          <div key={f.key} className="space-y-1">
            <div className="flex justify-between text-[10.5px]">
              <span className="text-slate-400 truncate">{f.label}</span>
              <span className="font-mono text-blue-300 font-semibold">{Number((params as any)[f.key]).toLocaleString()}</span>
            </div>
            <input
              type="range"
              min={f.min}
              max={f.max}
              step={f.step}
              value={Number((params as any)[f.key])}
              onChange={(e) => setNum(f.key as keyof typeof params, e.target.value)}
              className="w-full accent-blue-500 cursor-pointer"
            />
          </div>
        ))}
      </div>

      {/* KPI Metrics */}
      {result && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Active RPS', value: result.metrics.requestsPerSecond.toLocaleString(), sub: `${(result.metrics.dailyRequestVolume / 1e6).toFixed(1)}M / day`, tone: 'text-blue-300' },
              { label: 'Throughput', value: `${result.metrics.throughputRps.toLocaleString()}/s`, sub: `DB: ${result.metrics.effectiveDbRps.toLocaleString()} RPS`, tone: 'text-emerald-300' },
              { label: 'p99 Latency', value: `${result.metrics.p99LatencyMs} ms`, sub: `p50: ${result.metrics.p50LatencyMs} ms`, tone: result.metrics.p99LatencyMs > 250 ? 'text-rose-400' : 'text-cyan-300' },
              { label: 'Server Util', value: `${result.metrics.serverUtilPct}%`, sub: `Rec: ${result.metrics.recommendedServers} nodes`, tone: result.metrics.serverUtilPct > 85 ? 'text-rose-400' : 'text-amber-300' },
              { label: 'Bandwidth', value: `${result.metrics.bandwidthMbps} Mbps`, sub: `${result.metrics.bandwidthUtilPct}% cap`, tone: 'text-violet-300' },
              { label: 'Est. Cache / Storage', value: `${result.metrics.approxCacheGb} GB`, sub: `+${result.metrics.dailyWriteStorageGb} GB/d`, tone: 'text-indigo-300' },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-[#0D1322] border border-[#1E2942] p-3">
                <div className="text-[10px] text-slate-400 uppercase tracking-wide">{k.label}</div>
                <div className={`text-base font-bold font-mono mt-0.5 ${k.tone}`}>{k.value}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{k.sub}</div>
              </div>
            ))}
          </div>

          {/* Bottleneck Alerts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {result.bottlenecks.map((b, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 p-2.5 rounded-xl border text-[11px] ${
                  b.severity === 'critical'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    : b.severity === 'warning'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                }`}
              >
                {b.severity === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
                <div><strong>{b.area}:</strong> {b.detail}</div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-2' : 'lg:grid-cols-2'} gap-4`}>
            <div className="rounded-xl bg-[#0D1322] border border-[#1E2942] p-3.5">
              <div className="text-xs font-semibold text-white mb-2">Traffic vs Throughput (RPS)</div>
              <div className={compact ? 'h-44' : 'h-56'}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={result.timeSeries}>
                    <CartesianGrid stroke="#1E2942" strokeDasharray="3 3" />
                    <XAxis dataKey="time" stroke="#64748B" fontSize={10} />
                    <YAxis stroke="#64748B" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B1120', borderColor: '#1E2942', fontSize: 11 }} />
                    <Area type="monotone" dataKey="trafficRps" name="Incoming RPS" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.18} />
                    <Area type="monotone" dataKey="throughputRps" name="Served RPS" stroke="#10B981" fill="#10B981" fillOpacity={0.15} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#0D1322] border border-[#1E2942] p-3.5">
              <div className="text-xs font-semibold text-white mb-2">Latency Curve (ms)</div>
              <div className={compact ? 'h-44' : 'h-56'}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={result.timeSeries}>
                    <CartesianGrid stroke="#1E2942" strokeDasharray="3 3" />
                    <XAxis dataKey="time" stroke="#64748B" fontSize={10} />
                    <YAxis stroke="#64748B" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B1120', borderColor: '#1E2942', fontSize: 11 }} />
                    <Line type="monotone" dataKey="latencyMs" name="Latency (ms)" stroke="#F59E0B" strokeWidth={2.2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#0D1322] border border-[#1E2942] p-3.5">
              <div className="text-xs font-semibold text-white mb-2">Server Utilization vs Cache Hit (%)</div>
              <div className={compact ? 'h-44' : 'h-56'}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={result.timeSeries}>
                    <CartesianGrid stroke="#1E2942" strokeDasharray="3 3" />
                    <XAxis dataKey="time" stroke="#64748B" fontSize={10} />
                    <YAxis stroke="#64748B" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B1120', borderColor: '#1E2942', fontSize: 11 }} />
                    <Line type="monotone" dataKey="utilizationPct" name="Server Util %" stroke="#F43F5C" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="cacheHitPct" name="Cache Hit %" stroke="#8B5CF6" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#0D1322] border border-[#1E2942] p-3.5">
              <div className="text-xs font-semibold text-white mb-2">Projected Storage Growth (12 Months, GB)</div>
              <div className={compact ? 'h-44' : 'h-56'}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.storageGrowth}>
                    <CartesianGrid stroke="#1E2942" strokeDasharray="3 3" />
                    <XAxis dataKey="month" stroke="#64748B" fontSize={10} />
                    <YAxis stroke="#64748B" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B1120', borderColor: '#1E2942', fontSize: 11 }} />
                    <Bar dataKey="storageGb" name="Total DB (GB)" fill="#6366F1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="cacheGb" name="Hot Cache (GB)" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
