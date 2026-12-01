import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp, Search } from 'lucide-react';

export interface SearchCategoryDemandItem {
  category: string;
  search_count: number;
  unique_terms: number;
}

export interface CategorySupplyItem {
  category: string;
  count: number;
  avg_price: number;
}

export interface TopSearchTermItem {
  search_term: string;
  category: string;
  count: number;
}

interface ChartDatum {
  category: string;
  searches: number;
  listings: number;
  uniqueTerms: number;
  sharePct: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
}

function DemandTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;

  return (
    <div className="bg-white rounded-lg border border-[#E3EAE3] shadow-md px-3.5 py-2.5 text-xs space-y-1.5">
      <p className="font-display font-semibold text-[#17251D]">{row.category}</p>
      <div className="space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#66756B]">Consumer Searches</span>
          <span className="font-semibold text-[#123B2A]">
            {row.searches} ({row.sharePct}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#66756B]">Active Listings</span>
          <span className="font-semibold text-[#075B42]">{row.listings}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#66756B]">Distinct Keywords</span>
          <span className="text-[#17251D]">{row.uniqueTerms}</span>
        </div>
      </div>
    </div>
  );
}

interface CategorySearchBarChartProps {
  demand: SearchCategoryDemandItem[];
  supply: CategorySupplyItem[];
  topTerms?: TopSearchTermItem[];
  title?: string;
  subtitle?: string;
}

export default function CategorySearchBarChart({
  demand,
  supply,
  topTerms = [],
  title = 'Most Searched Crop Categories by Consumers',
  subtitle = 'Recharts comparison of consumer search demand vs. active farmer listings for production planning.',
}: CategorySearchBarChartProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const totalSearches = useMemo(
    () => demand.reduce((sum, item) => sum + item.search_count, 0),
    [demand]
  );

  const chartData: ChartDatum[] = useMemo(() => {
    const supplyMap = new Map(supply.map((s) => [s.category, s.count]));
    return demand.map((item) => ({
      category: item.category,
      searches: item.search_count,
      listings: supplyMap.get(item.category) ?? 0,
      uniqueTerms: item.unique_terms,
      sharePct: totalSearches > 0 ? Math.round((item.search_count / totalSearches) * 100) : 0,
    }));
  }, [demand, supply, totalSearches]);

  const visibleTerms = selectedCategory
    ? topTerms.filter((t) => t.category === selectedCategory)
    : topTerms;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Recharts Bar Chart Panel */}
      <div className="lg:col-span-7 min-w-0 bg-white rounded-xl border border-[#E3EAE3] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#075B42]">
              <TrendingUp className="w-4 h-4" />
              <span>Market Demand Analytics</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#17251D] mt-1">{title}</h3>
            <p className="text-xs text-[#66756B] mt-0.5">{subtitle}</p>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <p className="font-mono tabular-nums text-2xl font-bold text-[#123B2A]">
              {totalSearches.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-[#66756B]">Total Consumer Searches</p>
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="h-72 flex items-center justify-center rounded-lg border border-dashed border-[#E3EAE3] bg-[#FAF9F4]">
            <p className="text-sm text-[#66756B]">
              No consumer search activity recorded yet.
            </p>
          </div>
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={280}>
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE3" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: '#17251D', fontSize: 11 }}
                  axisLine={{ stroke: '#E3EAE3' }}
                  tickLine={false}
                  interval={0}
                  tickFormatter={(val: string) =>
                    val.length > 14 ? `${val.slice(0, 12)}…` : val
                  }
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#66756B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<DemandTooltip />} cursor={{ fill: '#E8F0E8', opacity: 0.45 }} />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                  iconType="square"
                />
                <Bar
                  dataKey="searches"
                  name="Consumer Searches"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={40}
                  onClick={(_barData, index) => {
                    const cat = chartData[index]?.category;
                    if (cat) {
                      setSelectedCategory((curr) => (curr === cat ? null : cat));
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.category}
                      fill={
                        selectedCategory && selectedCategory !== entry.category
                          ? '#9CAEA3'
                          : '#123B2A'
                      }
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="listings"
                  name="Active Farm Listings"
                  fill="#D5A84B"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Top Consumer Search Terms Panel */}
      <div className="lg:col-span-5 bg-white rounded-xl border border-[#E3EAE3] p-6 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#17251D] flex items-center gap-2">
                <Search className="w-4 h-4 text-[#075B42]" />
                <span>
                  {selectedCategory
                    ? `Top Searches: ${selectedCategory}`
                    : 'Top Consumer Search Terms'}
                </span>
              </h3>
              <p className="text-xs text-[#66756B] mt-0.5">
                {selectedCategory
                  ? 'Click the category bar again to reset filter'
                  : 'Click any bar on the chart to inspect category demand'}
              </p>
            </div>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="text-xs font-semibold text-[#075B42] hover:underline shrink-0"
              >
                Show All
              </button>
            )}
          </div>

          {visibleTerms.length === 0 ? (
            <p className="text-sm text-[#66756B] py-8 text-center">
              No search keywords logged for this category yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E3EAE3] text-xs font-semibold text-[#66756B]">
                    <th className="py-2.5 pr-3">Search Keyword</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 pl-3 text-right">Searches</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE3]">
                  {visibleTerms.map((term) => (
                    <tr key={`${term.category}-${term.search_term}`}>
                      <td className="py-2.5 pr-3 font-medium text-[#17251D] capitalize">
                        {term.search_term}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#66756B]">{term.category}</td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold text-[#123B2A]">
                        {term.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[#E3EAE3] text-xs text-[#66756B] leading-relaxed">
          Categories where consumer search bars strongly exceed active farm listings signal high
          unmet demand for upcoming crop cycles.
        </div>
      </div>
    </div>
  );
}
