'use client';

import { formatCurrency } from '@/lib/utils';
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
} from 'recharts';

interface DashboardChartsProps {
    monthlyData: { name: string; revenue: number }[];
    targetGoal: number;
    currentRevenue: number;
    todayEarned: number;
    lastMonthRevenue: number;
}

export function DashboardCharts({
    monthlyData,
    targetGoal,
    currentRevenue,
    todayEarned,
    lastMonthRevenue,
}: DashboardChartsProps) {
    const safeTarget = targetGoal > 0 ? targetGoal : 1;
    const progress = Math.min((currentRevenue / safeTarget) * 100, 100);

    const donutData = [
        { name: 'Achieved', value: progress },
        { name: 'Remaining', value: Math.max(0, 100 - progress) },
    ];

    const COLORS = ['#B31B54', '#EDE8E3'];

    const comparisonText =
        lastMonthRevenue === 0 && currentRevenue === 0
            ? 'No completed revenue recorded for this month or last month yet.'
            : lastMonthRevenue === 0
              ? 'First revenue recorded compared to last month.'
              : currentRevenue >= lastMonthRevenue
                ? `Month-to-date revenue is ahead of last month (${formatCurrency(lastMonthRevenue)}).`
                : `Month-to-date revenue is below last month (${formatCurrency(lastMonthRevenue)}).`;

    return (
        <div className="grid gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2 min-w-0 rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-5 sm:p-6 flex flex-col">
                <div className="mb-5">
                    <h2 className="text-xl font-serif font-semibold text-ink">Monthly revenue</h2>
                    <p className="text-xs text-ink-muted mt-0.5">Paid and fulfilled orders for the current year</p>
                </div>

                <div className="h-[290px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height={290} minWidth={0} initialDimension={{ width: 520, height: 290 }}>
                        <LineChart data={monthlyData} margin={{ top: 6, right: 16, left: 4, bottom: 4 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EDE8E3" />
                            <XAxis
                                dataKey="name"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: '#776B6D' }}
                                dy={8}
                            />
                            <YAxis
                                width={64}
                                domain={[0, (dataMax: number) => Math.max(dataMax, 100)]}
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: '#776B6D' }}
                                tickFormatter={(value: number) => `RM ${value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value}`}
                                dx={-4}
                            />
                            <Tooltip
                                formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Revenue']}
                                contentStyle={{
                                    backgroundColor: '#FFFFFF',
                                    borderRadius: '10px',
                                    border: '1px solid rgba(35, 26, 27, 0.12)',
                                    boxShadow: '0 8px 24px -12px rgba(35, 26, 27, 0.15)',
                                    fontSize: '12px',
                                }}
                            />
                            <Line
                                type="monotone"
                                dataKey="revenue"
                                stroke="#B31B54"
                                strokeWidth={2.5}
                                dot={false}
                                isAnimationActive={false}
                                activeDot={{ r: 5, fill: '#B31B54', stroke: '#FFFFFF', strokeWidth: 2 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="lg:col-span-1 min-w-0 rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-5 sm:p-6 flex flex-col">
                <h2 className="text-xl font-serif font-semibold text-ink">Monthly target</h2>
                <p className="text-xs text-ink-muted mt-0.5 mb-4">Configured in settings</p>

                <div className="relative h-[180px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height={180} minWidth={0} initialDimension={{ width: 260, height: 180 }}>
                        <PieChart>
                            <Pie
                                data={donutData}
                                cx="50%"
                                cy="82%"
                                startAngle={180}
                                endAngle={0}
                                innerRadius={72}
                                outerRadius={90}
                                cornerRadius={4}
                                paddingAngle={0}
                                dataKey="value"
                                stroke="none"
                                isAnimationActive={false}
                            >
                                {donutData.map((entry, index) => (
                                    <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute top-[68%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                        <span className="text-2xl font-sans font-semibold text-ink tabular-nums">
                            {progress.toFixed(1)}%
                        </span>
                        <span className="block text-[11px] font-medium text-ink-muted mt-0.5">Achieved</span>
                    </div>
                </div>

                <p className="text-xs text-ink-secondary text-center leading-relaxed mt-2 mb-5 px-2">
                    {comparisonText}
                </p>

                <div className="grid grid-cols-3 gap-2 border-t border-hairline pt-4 mt-auto text-center">
                    <div>
                        <p className="text-[11px] font-medium text-ink-muted mb-1">Target</p>
                        <p className="text-sm font-semibold text-ink tabular-nums">
                            {targetGoal >= 1000 ? `RM ${(targetGoal / 1000).toFixed(1)}k` : formatCurrency(targetGoal)}
                        </p>
                    </div>
                    <div>
                        <p className="text-[11px] font-medium text-ink-muted mb-1">Month</p>
                        <p className="text-sm font-semibold text-ink tabular-nums">
                            {currentRevenue >= 1000 ? `RM ${(currentRevenue / 1000).toFixed(1)}k` : formatCurrency(currentRevenue)}
                        </p>
                    </div>
                    <div>
                        <p className="text-[11px] font-medium text-ink-muted mb-1">Today</p>
                        <p className="text-sm font-semibold text-ink tabular-nums">
                            {todayEarned >= 1000 ? `RM ${(todayEarned / 1000).toFixed(1)}k` : formatCurrency(todayEarned)}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
