import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ResponsiveContainer, ComposedChart, Area, Line, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';
import { CloudRain, Cloud, Sun } from 'lucide-react';
import { fetchForecast } from '../../services/api';
import type { Zone } from '../../types';

export function ForecastChart({ zone }: { zone: Zone }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchForecast(zone.id)
      .then(res => {
        if (active) {
          setData(res);
          setLoading(false);
        }
      })
      .catch(err => {
        console.error(err);
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [zone.id]);

  if (loading) {
    return <div className="h-full flex items-center justify-center text-[var(--text-muted)] font-mono text-[12px] tracking-widest">LOADING FORECAST DATA...</div>;
  }

  if (!data || !data.points) {
    return <div className="h-full flex items-center justify-center text-[var(--text-muted)] font-mono text-[12px] tracking-widest">FORECAST UNAVAILABLE</div>;
  }

  const chartData = data.points.map((p: any) => ({
    time: format(new Date(p.timestamp), 'dd/MM HH:mm'),
    level: p.predictedLevel,
    rainfall: p.rainfallMm,
    isHistorical: new Date(p.timestamp).getTime() < Date.now()
  }));

  const maxLevel = Math.max(...chartData.map((d: any) => d.level), zone.floodThreshold) + 0.5;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CloudRain size={14} style={{ color: 'var(--accent-teal)' }} />
          <span className="font-mono text-[10px] tracking-widest" style={{ color: 'var(--text-muted)' }}>
            72-HOUR FORECAST
          </span>
        </div>
        <span className="font-mono text-[10px]" style={{ color: 'var(--text-secondary)' }}>
          {data.source === 'EFAS' ? 'COPERNICUS EFAS' : 'SYNTHETIC MODEL'}
        </span>
      </div>

      <div className="flex gap-2 mb-4">
        {[0, 1, 2].map((day) => (
          <div key={day} className="flex-1 p-2 rounded border flex flex-col items-center" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
            <span className="font-mono text-[9px] mb-1" style={{ color: 'var(--text-muted)' }}>
              {day === 0 ? 'TODAY' : `+${day * 24}H`}
            </span>
            {day === 0 ? <CloudRain size={16} color="var(--accent-blue)" /> : <Cloud size={16} color="var(--text-muted)" />}
            <span className="font-mono text-[10px] mt-1" style={{ color: 'var(--text-primary)' }}>{day === 0 ? '12mm' : '0mm'}</span>
          </div>
        ))}
      </div>

      <div className="flex-1 w-full" style={{ minHeight: '300px', minWidth: 1 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis 
              dataKey="time" 
              tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontFamily: '"IBM Plex Mono", monospace' }}
              tickLine={false} axisLine={false} minTickGap={40}
            />
            <YAxis 
              yAxisId="left" domain={[0, maxLevel]}
              tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontFamily: '"IBM Plex Mono", monospace' }}
              tickLine={false} axisLine={false}
              tickFormatter={(val) => val.toFixed(1)}
            />
            <YAxis 
              yAxisId="right" orientation="right" domain={[0, 'dataMax + 20']} hide
            />
            <Tooltip 
              contentStyle={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '4px' }}
              itemStyle={{ color: 'var(--text-primary)', fontFamily: '"IBM Plex Mono", monospace', fontSize: '12px' }}
              labelStyle={{ color: 'var(--text-secondary)', fontFamily: '"IBM Plex Mono", monospace', fontSize: '10px' }}
            />
            <Legend wrapperStyle={{ fontSize: '10px', fontFamily: '"IBM Plex Mono", monospace', color: 'var(--text-secondary)' }} />
            <ReferenceLine yAxisId="left" y={zone.warningThreshold} stroke="#F5A623" strokeDasharray="3 3" />
            <ReferenceLine yAxisId="left" y={zone.floodThreshold} stroke="#FF2D2D" strokeDasharray="3 3" />
            <Bar yAxisId="right" dataKey="rainfall" name="Rainfall (mm)" fill="rgba(26, 127, 212, 0.5)" />
            <Line yAxisId="left" type="monotone" dataKey="level" name="Level (m)" stroke="var(--accent-teal)" strokeWidth={2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      
      <div className="mt-4 p-3 rounded border flex justify-between items-center" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <span className="font-mono text-[10px] text-[var(--text-muted)] tracking-widest">FLOOD PROBABILITY</span>
        <span className="font-mono text-[14px] text-[var(--risk-critical)] font-bold">
          {Math.round(data.thresholdBreachProbability * 100)}%
        </span>
      </div>
    </div>
  );
}
