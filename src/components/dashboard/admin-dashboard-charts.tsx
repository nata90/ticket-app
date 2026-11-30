'use client';

import * as React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface CategoryPoint {
  name: string;
  value: number;
  color: string;
}

export interface NamedCountPoint {
  name: string;
  count: number;
  color: string;
}

export interface TrendPoint {
  label: string;
  masuk: number;
  selesai: number;
}

interface AdminDashboardChartsProps {
  categoryData: CategoryPoint[];
  statusData: NamedCountPoint[];
  priorityData: NamedCountPoint[];
  trendData: TrendPoint[];
}

export function AdminDashboardCharts({
  categoryData,
  statusData,
  priorityData,
  trendData,
}: AdminDashboardChartsProps) {
  const totalCategory = categoryData.reduce((acc, c) => acc + c.value, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* 1. Tren Tiket Masuk vs Selesai */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Tren Tiket Masuk vs Selesai</CardTitle>
          <CardDescription>
            Perbandingan volume tiket yang dibuat dengan tiket yang diselesaikan pada periode
            terpilih.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[280px] w-full">
            {trendData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Belum ada data tren untuk periode ini.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradMasuk" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gradSelesai" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      borderRadius: '0.5rem',
                      color: 'var(--foreground)',
                    }}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="masuk"
                    name="Tiket Masuk"
                    stroke="#2563eb"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradMasuk)"
                  />
                  <Area
                    type="monotone"
                    dataKey="selesai"
                    name="Tiket Selesai"
                    stroke="#10b981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradSelesai)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. Perbandingan Aplikasi vs Hardware */}
      <Card>
        <CardHeader>
          <CardTitle>Volume Tiket: Aplikasi vs Hardware</CardTitle>
          <CardDescription>Proporsi laporan gangguan berdasarkan spesialisasi tim.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[250px] w-full">
            {totalCategory === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Belum ada tiket pada periode ini.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {categoryData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      borderRadius: '0.5rem',
                      color: 'var(--foreground)',
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. Distribusi Status & Prioritas */}
      <Card>
        <CardHeader>
          <CardTitle>Distribusi Status &amp; Prioritas</CardTitle>
          <CardDescription>Sebaran tiket berdasarkan status siklus hidup dan urgensi.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-[120px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    borderRadius: '0.5rem',
                    color: 'var(--foreground)',
                  }}
                />
                <Bar dataKey="count" name="Jumlah" radius={[4, 4, 0, 0]}>
                  {statusData.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="h-[115px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    borderRadius: '0.5rem',
                    color: 'var(--foreground)',
                  }}
                />
                <Bar dataKey="count" name="Prioritas" radius={[4, 4, 0, 0]}>
                  {priorityData.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
