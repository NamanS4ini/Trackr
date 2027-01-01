'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Habit, HabitEntry } from '@/lib/types';
import { parseISO } from 'date-fns';
import { calculateDailyScore, getToday } from '@/lib/utils-habit';
import { storage } from '@/lib/storage';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface YearHeatmapProps {
    habits: Habit[];
    entries: HabitEntry[];
}

interface DayData {
    date: string;
    score: number;
}

export function YearHeatmap({ habits, entries }: YearHeatmapProps) {
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth();

    const today = getToday();
    const [selectedYear, setSelectedYear] = useState(currentYear);
    const [hoveredDate, setHoveredDate] = useState<string | null>(null);
    const monthsContainerRef = useRef<HTMLDivElement | null>(null);

    const availableYears = useMemo(() => {
        const years = new Set([currentYear, ...storage.getArchivedYears()]);
        for (const entry of entries) {
            const year = Number(entry.date.slice(0, 4));
            if (year && year < currentYear) years.add(year);
        }
        return [...years].sort((a, b) => b - a);
    }, [entries, currentYear]);

    const { daysData, maxScore, stats } = useMemo(() => {
        const archive = selectedYear === currentYear ? null : storage.getYearData(selectedYear);
        const yearHabits = archive?.habits ?? habits;
        const yearEntries = archive?.entries ?? entries;
        const daysData = new Map<string, number>();
        let max = 0;
        let totalScore = 0;
        let activeDaysCount = 0;

        for (let month = 0; month < 12; month++) {
            const daysInMonth = new Date(selectedYear, month + 1, 0).getDate();

            for (let day = 1; day <= daysInMonth; day++) {
                const dateStr = `${selectedYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                if (dateStr > today) break;
                const score = calculateDailyScore(yearHabits, yearEntries, dateStr);
                daysData.set(dateStr, score);
                if (score > 0) {
                    totalScore += score;
                    activeDaysCount++;
                }
                max = Math.max(max, score);
            }
        }

        return {
            daysData,
            maxScore: max,
            stats: {
                totalDays: daysData.size,
                activeDays: activeDaysCount,
                totalScore,
                avgScore: daysData.size > 0 ? totalScore / daysData.size : 0,
            },
        };
    }, [selectedYear, habits, entries, currentYear, today]);

    // Generate weeks organized by month for horizontal display
    const monthsData = useMemo(() => {
        const months = [];

        for (let month = 0; month < 12; month++) {
            const daysInMonth = new Date(selectedYear, month + 1, 0).getDate();
            const monthDays: (DayData | null)[] = [];

            // Add empty cells for days before month starts
            const firstDay = new Date(selectedYear, month, 1).getDay();
            for (let i = 0; i < firstDay; i++) {
                monthDays.push(null);
            }

            // Add all days in month
            for (let day = 1; day <= daysInMonth; day++) {
                const dateStr = `${selectedYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const score = daysData.get(dateStr) ?? 0;
                monthDays.push({ date: dateStr, score });
            }

            // Split into weeks (7 days per week)
            const weeks = [];
            for (let i = 0; i < monthDays.length; i += 7) {
                weeks.push(monthDays.slice(i, i + 7));
            }

            const monthName = new Date(selectedYear, month).toLocaleDateString('en-US', { month: 'short' });
            months.push({ monthName, weeks, monthIndex: month });
        }

        return months;
    }, [selectedYear, daysData]);

    const getColorClass = (score: number): string => {
        if (score === 0) return 'bg-zinc-800';
        const intensity = Math.min(score / (maxScore || 1), 1);
        if (intensity < 0.2) return 'bg-[#23465a]';
        if (intensity < 0.4) return 'bg-[#2d6271]';
        if (intensity < 0.6) return 'bg-[#34898b]';
        if (intensity < 0.8) return 'bg-[#48b7a8]';
        return 'bg-chart-2';
    };

    const handlePrevYear = () => {
        const idx = availableYears.indexOf(selectedYear);
        if (idx < availableYears.length - 1) {
            setSelectedYear(availableYears[idx + 1]);
        }
    };

    const handleNextYear = () => {
        const idx = availableYears.indexOf(selectedYear);
        if (idx > 0) {
            setSelectedYear(availableYears[idx - 1]);
        }
    };

    useEffect(() => {
        const container = monthsContainerRef.current;
        if (!container) return;

        if (selectedYear !== currentYear) {
            container.scrollTo({ left: 0, behavior: 'auto' });
            return;
        }

        const shouldStartFromEnd = currentMonth >= 6;
        const targetScrollLeft = shouldStartFromEnd
            ? container.scrollWidth - container.clientWidth
            : 0;

        container.scrollTo({
            left: Math.max(0, targetScrollLeft),
            behavior: 'auto',
        });
    }, [selectedYear, currentYear, currentMonth, monthsData]);

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <CardTitle>Year heatmap · {selectedYear}</CardTitle>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handlePrevYear}
                            disabled={availableYears.indexOf(selectedYear) === availableYears.length - 1}
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
                            <SelectTrigger className="w-24">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {availableYears.map((year) => (
                                    <SelectItem key={year} value={year.toString()}>
                                        {year}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleNextYear}
                            disabled={availableYears.indexOf(selectedYear) === 0}
                        >
                            <ChevronRight className="w-4 h-4" />
                        </Button>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                {/* Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="p-2 bg-secondary/50 rounded text-center">
                        <div className="text-sm font-semibold">{stats.totalDays}</div>
                        <div className="text-xs text-muted-foreground">Total Days</div>
                    </div>
                    <div className="p-2 bg-secondary/50 rounded text-center">
                        <div className="text-sm font-semibold">{stats.activeDays}</div>
                        <div className="text-xs text-muted-foreground">Active Days</div>
                    </div>
                    <div className="p-2 bg-secondary/50 rounded text-center">
                        <div className="text-sm font-semibold">{stats.totalScore.toFixed(0)}</div>
                        <div className="text-xs text-muted-foreground">Total Score</div>
                    </div>
                    <div className="p-2 bg-secondary/50 rounded text-center">
                        <div className="text-sm font-semibold">{stats.avgScore.toFixed(1)}</div>
                        <div className="text-xs text-muted-foreground">Avg Score</div>
                    </div>
                </div>

                {/* Heatmap - Months in horizontal grid */}
                <div ref={monthsContainerRef} className="overflow-x-auto">
                    <div className="inline-flex gap-6 pb-4">
                        {monthsData.map((month) => (
                            <div key={month.monthIndex} className="shrink-0">
                                {/* Month label */}
                                <div className="text-center text-sm font-semibold mb-2 text-muted-foreground">
                                    {month.monthName}
                                </div>

                                {/* Day labels (Sun-Sat) - only once per month */}
                                <div className="flex gap-1 mb-1">
                                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                                        <div key={`${month.monthIndex}-day-${index}`} className="w-4 text-center text-xs text-muted-foreground font-medium">
                                            {day}
                                        </div>
                                    ))}
                                </div>

                                {/* Weeks */}
                                {month.weeks.map((week, weekIdx) => (
                                    <div key={`${month.monthIndex}-week-${weekIdx}`} className="flex gap-1 mb-1">
                                        {week.map((day, dayIdx) => {
                                            if (!day) {
                                                return <div key={`${month.monthIndex}-empty-${dayIdx}`} className="w-4 h-4" />;
                                            }
                                            const dateObj = parseISO(day.date);
                                            const dateFormatted = `${dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

                                            return (
                                                <div
                                                    key={day.date}
                                                    className={`w-4 h-4 rounded-[5px] transition-colors cursor-pointer hover:ring-1 hover:ring-foreground/50 ${getColorClass(day.score)}`}
                                                    onMouseEnter={() => setHoveredDate(day.date)}
                                                    onMouseLeave={() => setHoveredDate(null)}
                                                    title={`${dateFormatted}: ${day.score.toFixed(1)} pts`}
                                                />
                                            );
                                        })}
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Hover Info */}
                {hoveredDate && (
                    <div className="text-xs text-muted-foreground p-2 bg-secondary/30 rounded">
                        <strong>{hoveredDate}</strong>:{' '}
                        {daysData.get(hoveredDate)?.toFixed(1) || 0} points
                    </div>
                )}

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                    <span className="w-full font-medium sm:w-auto">Score intensity</span>
                    <div className="flex items-center gap-1">
                        <div className="w-3 h-3 bg-zinc-800 rounded" />
                        <span>No activity</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <div className="w-3 h-3 bg-[#23465a] rounded" />
                        <span>Low</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <div className="w-3 h-3 bg-[#48b7a8] rounded" />
                        <span>Medium</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <div className="w-3 h-3 bg-chart-2 rounded" />
                        <span>High</span>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
