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

    const COLORS = ['#C2185B', '#f4f4f5'];

    const comparisonText =
        lastMonthRevenue === 0 && currentRevenue === 0
            ? 'No completed revenue recorded for this month or last month yet.'
            : lastMonthRevenue === 0
              ? 'First revenue recorded compared to last month.'
              : currentRevenue >= lastMonthRevenue
                ? `Month-to-date revenue is ahead of last month (${formatCurrency(lastMonthRevenue)}).`
                : `Month-to-date revenue is below last month (${formatCurrency(lastMonthRevenue)}).`;

    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-2xl border border-neutral-200 bg-white shadow-sm p-6 flex flex-col">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-xl font-serif font-bold text-sai-charcoal">Monthly Revenue</h2>
                        <p className="text-xs text-neutral-500 mt-0.5">Paid and fulfilled orders for the current year</p>
                    </div>
                </div>

                <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={monthlyData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                            <XAxis
                                dataKey="name"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: '#6b7280' }}
                                dy={10}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: '#6b7280' }}
                                tickFormatter={(value: number) => `RM ${value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}`}
                                dx={-6}
                            />
                            <Tooltip
                                formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Revenue']}
                                contentStyle={{
                                    borderRadius: '8px',
                                    border: '1px solid #e5e7eb',
                                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.08)',
                                }}
                            />
                            <Line
                                type="monotone"
                                dataKey="revenue"
                                stroke="#C2185B"
                                strokeWidth={3}
                                dot={false}
                                activeDot={{ r: 6, fill: '#C2185B', stroke: '#fff', strokeWidth: 2 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="lg:col-span-1 rounded-2xl border border-neutral-200 bg-white shadow-sm p-6 flex flex-col">
                <h2 className="text-lg font-serif font-bold text-sai-charcoal">Monthly Target</h2>
                <p className="text-xs text-neutral-500 mt-0.5 mb-4">Configured in Settings</p>

                <div className="relative h-[190px] w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={donutData}
                                cx="50%"
                                cy="82%"
                                startAngle={180}
                                endAngle={0}
                                innerRadius={76}
                                outerRadius={96}
                                cornerRadius={4}
                                paddingAngle={0}
                                dataKey="value"
                                stroke="none"
                            >
                                {donutData.map((entry, index) => (
                                    <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute top-[68%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                        <span className="text-3xl font-serif font-bold text-sai-charcoal tracking-tight">
                            {progress.toFixed(1)}%
                        </span>
                        <span className="block text-[11px] font-semibold text-neutral-500 mt-0.5">Achieved</span>
                    </div>
                </div>

                <p className="text-xs text-neutral-600 text-center leading-relaxed mt-2 mb-6 px-2">
                    {comparisonText}
                </p>

                <div className="grid grid-cols-3 gap-2 border-t border-neutral-100 pt-5 mt-auto text-center">
                    <div>
                        <p className="text-[11px] font-semibold text-neutral-500 mb-1">Target</p>
                        <p className="text-sm font-bold text-sai-charcoal">
                            {targetGoal >= 1000 ? `RM ${(targetGoal / 1000).toFixed(1)}k` : formatCurrency(targetGoal)}
                        </p>
                    </div>
                    <div>
                        <p className="text-[11px] font-semibold text-neutral-500 mb-1">Month</p>
                        <p className="text-sm font-bold text-sai-charcoal">
                            {currentRevenue >= 1000 ? `RM ${(currentRevenue / 1000).toFixed(1)}k` : formatCurrency(currentRevenue)}
                        </p>
                    </div>
                    <div>
                        <p className="text-[11px] font-semibold text-neutral-500 mb-1">Today</p>
                        <p className="text-sm font-bold text-sai-charcoal">
                            {todayEarned >= 1000 ? `RM ${(todayEarned / 1000).toFixed(1)}k` : formatCurrency(todayEarned)}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
