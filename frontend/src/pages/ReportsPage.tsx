import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { api } from '../api/client';
import { MinimalAreaTrendChart, RiskDistributionChart } from '../components/Charts';
import { Card, RiskBadge, SectionHeader, SourceBadge } from '../components/ui';

interface ReportsPageProps {
  eventId: number | undefined;
}

export function ReportsPage({ eventId }: ReportsPageProps) {
  const [days, setDays] = useState(7);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getReportsSummary(eventId, days)
      .then((res) => {
        if (active) setSummary(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventId, days]);

  const pdfUrl = eventId ? `/api/reports/export/pdf?event_id=${eventId}` : '/api/reports/export/pdf';
  const csvUrl = eventId ? `/api/reports/export/csv?event_id=${eventId}` : '/api/reports/export/csv';

  if (loading && !summary) {
    return <div className="h-48 rounded-2xl bg-[#EFECE6] animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Header & Download Actions */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#1F201D]">
            Safety Performance &amp; Historical Insights
          </h2>
          <p className="text-[12px] text-[#63625C] mt-0.5">
            {summary?.event?.name} · {summary?.event?.location}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12px] text-[#1F201D]"
          >
            <option value={1}>Last 24 Hours</option>
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
          </select>

          <a
            href={csvUrl}
            download="crowdsense_safety_report.csv"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E6E3DC] bg-[#FFFFFC] hover:bg-[#F2F0EB] text-[12px] font-medium text-[#1F201D] transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#5A7665]" /> Export CSV
          </a>
          <a
            href={pdfUrl}
            download="crowdsense_safety_report.pdf"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#5A7665] hover:bg-[#4B6556] text-[12px] font-medium text-white transition-colors"
          >
            <Download className="w-4 h-4" /> Download PDF Report
          </a>
        </div>
      </Card>

      {/* Executive Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-[11.5px] text-[#63625C]">Safety Performance Score</p>
          <p className="text-[24px] font-semibold font-mono-num text-[#4C6756] mt-1">
            {summary?.safety_score ?? 92} / 100
          </p>
          <p className="text-[11px] text-[#918F87]">Weighted by peak load &amp; open alerts</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11.5px] text-[#63625C]">Peak Crowd Density</p>
          <p className="text-[24px] font-semibold font-mono-num text-[#1F201D] mt-1">
            {summary?.peak_crowd_density_pct ?? 0}%
          </p>
          <p className="text-[11px] text-[#918F87]">Highest single-zone utilization</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11.5px] text-[#63625C]">Total Monitored Crowd</p>
          <p className="text-[24px] font-semibold font-mono-num text-[#1F201D] mt-1">
            {(summary?.total_crowd_count ?? 0).toLocaleString()}
          </p>
          <p className="text-[11px] text-[#918F87]">Current venue headcount</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11.5px] text-[#63625C]">Alerts Summary</p>
          <p className="text-[24px] font-semibold font-mono-num text-[#1F201D] mt-1">
            {summary?.alerts_summary?.total ?? 0}
          </p>
          <p className="text-[11px] text-[#918F87]">
            {summary?.alerts_summary?.resolved ?? 0} resolved · {summary?.alerts_summary?.active ?? 0} active
          </p>
        </Card>
      </div>

      {/* Historical Trend + Risk Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-5">
          <SectionHeader
            title="Historical Monitoring Trend"
            subtitle="Venue-wide average density % across recent sampling windows"
          />
          <MinimalAreaTrendChart
            data={(summary?.historical_points || []).map((pt: any) => ({
              time: pt.time,
              avg_density_pct: pt.avg_density_pct,
              crowd_count: pt.total_crowd,
            }))}
            valueKey="avg_density_pct"
            unit="%"
            accentColor="#64829E"
          />
        </Card>

        <Card className="lg:col-span-5 p-5">
          <SectionHeader
            title="Risk &amp; Alert Distribution"
            subtitle="Zone classification summary for post-event safety review"
          />
          <RiskDistributionChart distribution={summary?.risk_summary || {}} />
          <div className="mt-4 pt-3 border-t border-[#EFECE6] flex items-center justify-between text-[12px] text-[#63625C]">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Total Risk Events Logged
            </span>
            <span className="font-mono-num font-semibold text-[#1F201D]">
              {summary?.risk_events_count ?? 0}
            </span>
          </div>
        </Card>
      </div>

      {/* Zone-wise Report Table */}
      <Card className="p-5 overflow-hidden">
        <SectionHeader
          title="Zone-Wise Crowd Analysis Report"
          subtitle="Detailed occupancy comparison between current readings and recorded peak load"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E3DC] text-[11.5px] font-medium text-[#63625C]">
                <th className="py-2.5 pr-4">Zone</th>
                <th className="py-2.5 px-3">Capacity</th>
                <th className="py-2.5 px-3">Current Count</th>
                <th className="py-2.5 px-3">Peak Count</th>
                <th className="py-2.5 px-3">Current Density</th>
                <th className="py-2.5 px-3">Peak Density</th>
                <th className="py-2.5 px-3">Risk Level</th>
                <th className="py-2.5 pl-3">Data Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6] text-[12.5px]">
              {(summary?.zones || []).map((z: any) => (
                <tr key={z.id} className="hover:bg-[#FAF9F6]">
                  <td className="py-3 pr-4">
                    <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-[#F2F0EB] text-[#63625C] mr-2">
                      {z.code}
                    </span>
                    <span className="font-medium text-[#1F201D]">{z.name}</span>
                  </td>
                  <td className="py-3 px-3 font-mono-num">{z.max_capacity.toLocaleString()}</td>
                  <td className="py-3 px-3 font-mono-num">{z.current_count.toLocaleString()}</td>
                  <td className="py-3 px-3 font-mono-num font-medium">{z.peak_count.toLocaleString()}</td>
                  <td className="py-3 px-3 font-mono-num">{z.density_pct}%</td>
                  <td className="py-3 px-3 font-mono-num font-semibold">{z.peak_density_pct}%</td>
                  <td className="py-3 px-3">
                    <RiskBadge level={z.risk_level} />
                  </td>
                  <td className="py-3 pl-3">
                    <SourceBadge source={z.data_source} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
