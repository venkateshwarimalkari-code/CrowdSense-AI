import React, { useMemo, useState } from 'react';
import { Activity, ShieldAlert } from 'lucide-react';
import type { RiskDetectionItem } from '../types';
import { Card, EmptyState, RiskBadge, SectionHeader, SourceBadge, formatRelativeTime } from '../components/ui';

interface RiskDetectionPageProps {
  risks: RiskDetectionItem[];
}

export function RiskDetectionPage({ risks }: RiskDetectionPageProps) {
  const [levelFilter, setLevelFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');

  const filtered = useMemo(() => {
    return risks.filter((r) => {
      if (levelFilter !== 'All' && r.risk_level !== levelFilter) return false;
      if (sourceFilter !== 'All' && r.detection_source !== sourceFilter) return false;
      return true;
    });
  }, [risks, levelFilter, sourceFilter]);

  const patternLabel = (p: string) => {
    const map: Record<string, string> = {
      sudden_surge: 'Sudden Surge',
      bottleneck: 'Bottleneck',
      unusual_movement: 'Unusual Movement',
      rapid_accumulation: 'Rapid Accumulation',
      overcrowding: 'Overcrowding',
    };
    return map[p] || p.replace(/_/g, ' ');
  };

  return (
    <div className="space-y-6">
      {/* Classification Reference Legend */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            level: 'Low',
            desc: 'Normal crowd activity with steady flow and ample circulation space.',
          },
          {
            level: 'Moderate',
            desc: 'Increasing crowd density or mild convergence requiring proactive monitoring.',
          },
          {
            level: 'High',
            desc: 'Significant overcrowding or unusual movement requiring steward attention.',
          },
          {
            level: 'Critical',
            desc: 'Immediate potential safety concern requiring urgent human intervention.',
          },
        ].map((item) => (
          <Card key={item.level} className="p-4">
            <div className="flex items-center justify-between mb-1.5">
              <RiskBadge level={item.level} />
              <span className="font-mono-num text-[12px] font-semibold text-[#1F201D]">
                {risks.filter((r) => r.risk_level === item.level).length}
              </span>
            </div>
            <p className="text-[12px] text-[#63625C] leading-snug">{item.desc}</p>
          </Card>
        ))}
      </div>

      {/* Filters & Detection Feed */}
      <Card className="p-5">
        <SectionHeader
          title="Abnormal Movement & Risk Detections"
          subtitle="Real Farneback optical-flow anomalies (AI Vision) and clearly labeled simulated demonstration patterns"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="h-8 px-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12px] text-[#1F201D]"
              >
                <option value="All">All Risk Levels</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Moderate">Moderate</option>
                <option value="Low">Low</option>
              </select>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="h-8 px-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12px] text-[#1F201D]"
              >
                <option value="All">All Sources</option>
                <option value="ai_cv">AI Vision (CV)</option>
                <option value="simulated">Simulated Demo</option>
              </select>
            </div>
          }
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Activity className="w-5 h-5" />}
            title="No matching risk detections"
            description="Adjust your severity or source filter, or analyze a video in Live Monitoring to generate optical-flow anomaly checks."
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-2xl border border-[#EAE7E0] bg-[#FAF9F6] flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <RiskBadge level={r.risk_level} />
                    <SourceBadge source={r.detection_source} />
                    <span className="px-2 py-0.5 rounded-md bg-[#FFFFFC] border border-[#E6E3DC] text-[11px] font-medium text-[#63625C]">
                      {patternLabel(r.pattern_type)}
                    </span>
                    <span className="text-[11.5px] font-medium text-[#1F201D]">
                      {r.zone_code} · {r.zone_name}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#918F87]">
                    {formatRelativeTime(r.detected_at)} · Confidence {Math.round(r.confidence * 100)}%
                  </span>
                </div>

                <div>
                  <h4 className="text-[13.5px] font-semibold text-[#1F201D]">{r.title}</h4>
                  <p className="text-[12.5px] text-[#63625C] mt-1">{r.reason}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-[#E6E3DC]">
                  <div className="md:col-span-6 flex flex-wrap gap-2">
                    {Object.entries(r.supporting_metrics || {}).map(([k, v]) => (
                      <div
                        key={k}
                        className="px-2.5 py-1 rounded-lg bg-[#FFFFFC] border border-[#EAE7E0] text-[11px]"
                      >
                        <span className="text-[#918F87] mr-1">{k.replace(/_/g, ' ')}:</span>
                        <span className="font-mono-num font-medium text-[#1F201D]">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="md:col-span-6 flex items-start gap-2 bg-[#FFFFFC] border border-[#EAE7E0] rounded-xl px-3 py-2">
                    <ShieldAlert className="w-4 h-4 text-[#5A7665] shrink-0 mt-0.5" />
                    <p className="text-[12px] text-[#1F201D]">
                      <span className="font-medium">Recommended: </span>
                      {r.recommended_action}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
