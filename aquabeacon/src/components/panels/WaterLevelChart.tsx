import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { Info } from 'lucide-react';
import { fetchTimeseries } from '../../services/api';
import { getRiskColor } from '../ui/Badge';
import type { Zone } from '../../types';

export function WaterLevelChart({ zone }: { zone: Zone }) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchTimeseries(zone.id, 24)
      .then(res => {
        if (active) {
          const chartData = res.readings.map((pt: any) => ({
            time: format(new Date(pt.timestamp), 'HH:mm'),
            level: parseFloat(pt.level),
            rainfall: parseFloat(pt.rainfall || 0)
          }));
          setData(chartData);
          setLoading(false);
        }
      })
      .catch(err => {
        console.error(err);
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [zone.id, zone.lastUpdated]); // refetch when zone updates

  if (loading && data.length === 0) {
    return <div className="h-full flex items-center justify-center text-[var(--text-muted)] font-mono text-[12px] tracking-widest">LOADING TELEMETRY...</div>;
  }

  const riskColor = getRiskColor(zone.riskLevel);
  const minDomain = data.length ? Math.max(0, Math.min(...data.map(d => d.level)) - 0.5) : 0;
  const maxDomain = data.length ? Math.max(zone.floodThreshold + 0.5, Math.max(...data.map(d => d.level)) + 0.5) : zone.floodThreshold + 1;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Info size={14} style={{ color: 'var(--accent-blue)' }} />
          <span className="font-mono text-[10px] tracking-widest" style={{ color: 'var(--text-muted)' }}>
            24H SENSOR TELEMETRY
          </span>
        </div>
        <span className="font-mono text-[10px]" style={{ color: 'var(--text-secondary)' }}>
          {zone.sensorId}
        </span>
      </div>

      <div className="flex-1 w-full min-h-[240px] mb-6" style={{ minWidth: 1, minHeight: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorLevel" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={riskColor} stopOpacity={0.3}/>
                <stop offset="95%" stopColor={riskColor} stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis 
              dataKey="time" 
              tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontFamily: '"IBM Plex Mono", monospace' }}
              tickLine={false} axisLine={false} minTickGap={30}
            />
            <YAxis 
              domain={[minDomain, maxDomain]}
              tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontFamily: '"IBM Plex Mono", monospace' }}
              tickLine={false} axisLine={false} tickFormatter={(val) => val.toFixed(1)}
            />
            <Tooltip 
              contentStyle={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '4px' }}
              itemStyle={{ color: 'var(--text-primary)', fontFamily: '"IBM Plex Mono", monospace', fontSize: '12px' }}
              labelStyle={{ color: 'var(--text-secondary)', fontFamily: '"IBM Plex Mono", monospace', fontSize: '10px', marginBottom: '4px' }}
            />
            <ReferenceLine y={zone.warningThreshold} stroke="#F5A623" strokeDasharray="3 3" />
            <ReferenceLine y={zone.floodThreshold} stroke="#FF2D2D" strokeDasharray="3 3" />
            <Area type="monotone" dataKey="level" stroke={riskColor} strokeWidth={2} fillOpacity={1} fill="url(#colorLevel)" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-[#1A2540] p-4 rounded border border-[#1E3050]">
        <h4 className="font-mono text-[10px] tracking-widest mb-3" style={{ color: 'var(--text-muted)' }}>CURRENT METRICS</h4>
        <div className="grid grid-cols-2 gap-y-4">
          <div>
            <div className="font-mono text-[9px] mb-1" style={{ color: 'var(--text-muted)' }}>TREND (6H)</div>
            <div className="font-mono text-[13px] text-white">
              {zone.trendDelta > 0 ? '+' : ''}{zone.trendDelta.toFixed(3)} m/h
            </div>
          </div>
          <div>
            <div className="font-mono text-[9px] mb-1" style={{ color: 'var(--text-muted)' }}>LAST 24H PEAK</div>
            <div className="font-mono text-[13px] text-white">
              {data.length ? Math.max(...data.map(d => d.level)).toFixed(2) : '--'}m
            </div>
          </div>
          <div>
            <div className="font-mono text-[9px] mb-1" style={{ color: 'var(--text-muted)' }}>PEAK RAINFALL</div>
            <div className="font-mono text-[13px] text-white">
              {data.length ? Math.max(...data.map((d: any) => d.rainfall)).toFixed(1) : '--'} mm/h
            </div>
          </div>
          <div>
            <div className="font-mono text-[9px] mb-1" style={{ color: 'var(--text-muted)' }}>FORECAST SOURCE</div>
            <div className="font-mono text-[13px]" style={{ color: 'var(--accent-blue)' }}>
              Copernicus EFAS
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
