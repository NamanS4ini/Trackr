'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Habit, HabitEntry, ChartFormat } from '@/lib/types';
import { getWeeklyScores, getDailyScores, getMonthlyScores } from '@/lib/utils-habit';

interface DashboardChartsProps {
  habits: Habit[];
  entries: HabitEntry[];
}

export function DashboardCharts({ habits, entries }: DashboardChartsProps) {
  const [timeRange, setTimeRange] = useState<ChartFormat>('weekly');

  useEffect(() => {
    const saved = localStorage.getItem('trackr-chart-format');
    if (saved === 'daily' || saved === 'weekly' || saved === 'monthly') {
      setTimeRange(saved);
    }
  }, []);

  const getChartData = () => {
    switch (timeRange) {
      case 'daily':
        return getDailyScores(habits, entries, 30);
      case 'weekly':
        return getWeeklyScores(habits, entries, 8);
      case 'monthly':
        return getMonthlyScores(habits, entries, 12);
      default:
        return getWeeklyScores(habits, entries, 8);
    }
  };

  const chartData = getChartData();
  const chartTitle = timeRange.charAt(0).toUpperCase() + timeRange.slice(1);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">Progress charts</h3>
        <Select value={timeRange} onValueChange={(v) => setTimeRange(v as ChartFormat)}>
          <SelectTrigger className="w-full sm:w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
            <SelectItem value="monthly">Monthly</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base sm:text-lg">{chartTitle} Progress</CardTitle>
          </CardHeader>
          <CardContent className="relative min-w-0 px-2 sm:px-6">
            <ResponsiveContainer width="100%" height={250} className="sm:h-75">
              <LineChart data={chartData} margin={{ right: 17, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#26354e" />
                <XAxis 
                  dataKey="date" 
                  stroke="#95a8c7"
                  style={{ fontSize: '11px' }}
                  angle={timeRange === 'daily' ? -45 : 0}
                  textAnchor={timeRange === 'daily' ? 'end' : 'middle'}
                  height={timeRange === 'daily' ? 60 : 30}
                />
                <YAxis width={35}
                  stroke="#95a8c7"
                  style={{ fontSize: '11px' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141f33',
                    border: '1px solid #26354e',
                    borderRadius: '6px',
                  }}
                  labelStyle={{ color: '#e4e4e7' }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  dot={{ fill: 'var(--chart-1)', r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base sm:text-lg">{chartTitle} Scores</CardTitle>
          </CardHeader>
          <CardContent className="relative min-w-0 px-2 sm:px-6">
            <ResponsiveContainer width="100%" height={250} className="sm:h-75">
              <BarChart data={chartData} margin={{ right: 17, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#26354e" />
                <XAxis 
                  dataKey="date" 
                  stroke="#95a8c7"
                  style={{ fontSize: '11px' }}
                  angle={timeRange === 'daily' ? -45 : 0}
                  textAnchor={timeRange === 'daily' ? 'end' : 'middle'}
                  height={timeRange === 'daily' ? 60 : 30}
                />
                <YAxis width={35}
                  stroke="#95a8c7"
                  style={{ fontSize: '11px' }}
                />
                <Tooltip cursor={{ fill: '#a6c1ff12' }}
                  contentStyle={{
                    backgroundColor: '#141f33',
                    border: '1px solid #26354e',
                    borderRadius: '6px',
                  }}
                  labelStyle={{ color: '#e4e4e7' }}
                />
                <Bar
                  dataKey="score"
                  fill="var(--chart-2)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
