import React from 'react';
import { Gauge } from 'lucide-react';
import { SimulatorPanel } from '../components/SimulatorPanel';

export function SimulatorPage() {
  return (
    <div className="space-y-2 pb-8">
      <div className="px-5 lg:px-6 pt-5 lg:pt-6 max-w-7xl mx-auto">
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <Gauge className="w-6 h-6 text-amber-400" /> System Design Simulator
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure traffic, cache efficiency, server capacity, and run chaos experiments to observe bottlenecks in real time.
        </p>
      </div>
      <SimulatorPanel />
    </div>
  );
}
