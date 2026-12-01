interface BarDatum {
  label: string;
  value: number;
  secondary?: string;
}

interface AnalyticsChartProps {
  title: string;
  subtitle?: string;
  data: BarDatum[];
  emptyMessage?: string;
}

export default function AnalyticsChart({
  title,
  subtitle,
  data,
  emptyMessage = 'No analytics records available yet.',
}: AnalyticsChartProps) {
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="bg-white rounded-xl border border-[#E3EAE3] p-6">
      <div className="flex items-baseline justify-between gap-4 mb-5">
        <div>
          <h3 className="font-display text-base font-semibold text-[#17251D]">{title}</h3>
          {subtitle && <p className="text-xs text-[#66756B] mt-0.5">{subtitle}</p>}
        </div>
      </div>

      {data.length === 0 ? (
        <p className="text-sm text-[#66756B] py-8 text-center">{emptyMessage}</p>
      ) : (
        <div className="space-y-4">
          {data.map((item) => {
            const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
            return (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#17251D] truncate pr-3">{item.label}</span>
                  <span className="font-mono tabular-nums text-[#66756B] shrink-0">
                    {item.value}
                    {item.secondary ? ` · ${item.secondary}` : ''}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded bg-[#E8F0E8] overflow-hidden">
                  <div
                    className="h-full rounded bg-[#123B2A] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
