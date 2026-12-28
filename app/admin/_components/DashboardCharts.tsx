'use client';

import { useMemo, useState } from 'react';
import { RotateCcw, Target, ZoomIn, ZoomOut } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine,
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

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 4] as const;
const DEFAULT_ZOOM_INDEX = 3;

function computeNiceCeiling(rawMax: number): number {
    if (!Number.isFinite(rawMax) || rawMax <= 0) return 500;
    const padded = rawMax * 1.15;
    const magnitude = Math.pow(10, Math.floor(Math.log10(padded)));
    const normalized = padded / magnitude;
    let niceFactor = 1;
    if (normalized <= 1) niceFactor = 1;
    else if (normalized <= 2) niceFactor = 2;
    else if (normalized <= 2.5) niceFactor = 2.5;
    else if (normalized <= 5) niceFactor = 5;
    else niceFactor = 10;
    return Math.ceil(niceFactor * magnitude);
}

function formatAxisCurrency(value: number): string {
    if (value >= 1_000_000) return `RM ${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) {
        const k = value / 1_000;
        return `RM ${Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)}k`;
    }
    return `RM ${Math.round(value)}`;
}

export function DashboardCharts({
    monthlyData,
    targetGoal,
    currentRevenue,
    todayEarned,
    lastMonthRevenue,
}: DashboardChartsProps) {
    const [zoomIndex, setZoomIndex] = useState<number>(DEFAULT_ZOOM_INDEX);
    const [showTargetLine, setShowTargetLine] = useState(false);

    const safeTarget = targetGoal > 0 ? targetGoal : 1;
    const progress = Math.min((currentRevenue / safeTarget) * 100, 100);

    const dataPeak = useMemo(
        () => monthlyData.reduce((max, item) => Math.max(max, item.revenue), 0),
        [monthlyData]
    );

    const baseCeiling = useMemo(() => {
        const referenceMax = showTargetLine && targetGoal > 0 ? Math.max(dataPeak, targetGoal) : dataPeak;
        return computeNiceCeiling(referenceMax);
    }, [dataPeak, showTargetLine, targetGoal]);

    const zoomMultiplier = ZOOM_STEPS[zoomIndex];
    const yAxisMax = useMemo(
        () => Math.max(50, Math.round(baseCeiling * zoomMultiplier)),
        [baseCeiling, zoomMultiplier]
    );

    const canZoomIn = zoomIndex > 0;
    const canZoomOut = zoomIndex < ZOOM_STEPS.length - 1;
    const isCustomZoom = zoomIndex !== DEFAULT_ZOOM_INDEX;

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
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h2 className="text-xl font-serif font-semibold text-ink">Monthly revenue</h2>
                        <p className="text-xs text-ink-muted mt-0.5">
                            Paid and fulfilled orders for the current year (scale up to {formatAxisCurrency(yAxisMax)})
                        </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                        {targetGoal > 0 && (
                            <button
                                type="button"
                                onClick={() => setShowTargetLine((prev) => !prev)}
                                aria-pressed={showTargetLine}
                                title={showTargetLine ? 'Hide monthly target line' : 'Show monthly target line'}
                                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors ${
                                    showTargetLine
                                        ? 'bg-blush border-rose/35 text-rose'
                                        : 'bg-surface border-hairline text-ink-secondary hover:text-ink hover:bg-subtle'
                                }`}
                            >
                                <Target className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                                <span className="hidden sm:inline">Target</span>
                            </button>
                        )}
                        <div className="inline-flex items-center rounded-lg border border-hairline bg-canvas/60 p-0.5">
                            <button
                                type="button"
                                disabled={!canZoomIn}
                                onClick={() => setZoomIndex((idx) => Math.max(0, idx - 1))}
                                aria-label="Zoom in revenue scale"
                                title="Zoom in scale"
                                className="w-7 h-7 inline-flex items-center justify-center rounded-md text-ink-secondary hover:text-ink hover:bg-surface disabled:opacity-35 transition-colors"
                            >
                                <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                disabled={!canZoomOut}
                                onClick={() => setZoomIndex((idx) => Math.min(ZOOM_STEPS.length - 1, idx + 1))}
                                aria-label="Zoom out revenue scale"
                                title="Zoom out scale"
                                className="w-7 h-7 inline-flex items-center justify-center rounded-md text-ink-secondary hover:text-ink hover:bg-surface disabled:opacity-35 transition-colors"
                            >
                                <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                            </button>
                            {isCustomZoom && (
                                <button
                                    type="button"
                                    onClick={() => setZoomIndex(DEFAULT_ZOOM_INDEX)}
                                    aria-label="Reset revenue scale"
                                    title="Reset scale"
                                    className="w-7 h-7 inline-flex items-center justify-center rounded-md text-rose hover:bg-blush transition-colors"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                <div className="h-[290px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height={290} minWidth={0} initialDimension={{ width: 520, height: 290 }}>
                        <LineChart data={monthlyData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EDE8E3" />
                            <XAxis
                                dataKey="name"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: '#776B6D' }}
                                dy={8}
                            />
                            <YAxis
                                width={68}
                                domain={[0, yAxisMax]}
                                allowDataOverflow
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: '#776B6D' }}
                                tickFormatter={formatAxisCurrency}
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
                            {showTargetLine && targetGoal > 0 && (
                                <ReferenceLine
                                    y={targetGoal}
                                    stroke="#9A2C20"
                                    strokeDasharray="4 4"
                                    strokeOpacity={0.65}
                                />
                            )}
                            <Line
                                type="monotone"
                                dataKey="revenue"
                                stroke="#B31B54"
                                strokeWidth={2.5}
                                dot={{ r: 3, fill: '#B31B54', strokeWidth: 0 }}
                                isAnimationActive={false}
                                activeDot={{ r: 5.5, fill: '#B31B54', stroke: '#FFFFFF', strokeWidth: 2 }}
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
