import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ProgressBar } from './ui';

export function Donut({ data, format, height = 220, center }) {
  return (
    <div style={{ position: 'relative', width: '100%', height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none" animationDuration={900}>
            {data.map((d) => <Cell key={d.name} fill={d.color} />)}
          </Pie>
          <Tooltip formatter={(v) => format(v)} />
        </PieChart>
      </ResponsiveContainer>
      {center && (
        <div className="ring-center" style={{ pointerEvents: 'none' }}>
          {center}
        </div>
      )}
    </div>
  );
}

export function LegendList({ data, format }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="legend-list">
      {data.map((d) => (
        <div key={d.name} className="legend-row">
          <span className="row" style={{ gap: 8 }}>
            <span className="dot" style={{ background: d.color }} /> {d.name}
            <span className="muted small">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </span>
          <span className="money">{format(d.value)}</span>
          <ProgressBar value={d.value} max={total} color={d.color} thin />
        </div>
      ))}
    </div>
  );
}
