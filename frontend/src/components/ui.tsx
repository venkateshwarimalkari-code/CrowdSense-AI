import React from 'react';
import type { DataSourceType, RiskLevel } from '../types';

export function RiskBadge({ level }: { level: RiskLevel | string }) {
  const styles: Record<string, string> = {
    Low: 'bg-[#EBF1ED] text-[#4C6756] border-[#D4E2D9]',
    Normal: 'bg-[#EBF1ED] text-[#4C6756] border-[#D4E2D9]',
    Moderate: 'bg-[#FBF5E8] text-[#9A651C] border-[#EDDDBB]',
    Guarded: 'bg-[#FBF5E8] text-[#9A651C] border-[#EDDDBB]',
    High: 'bg-[#FCF0EA] text-[#A84D20] border-[#F0CEBE]',
    Elevated: 'bg-[#FCF0EA] text-[#A84D20] border-[#F0CEBE]',
    Critical: 'bg-[#FBECEC] text-[#9E3535] border-[#ECC8C8]',
  };
  const dotColors: Record<string, string> = {
    Low: 'bg-[#5A7665]',
    Normal: 'bg-[#5A7665]',
    Moderate: 'bg-[#B57A28]',
    Guarded: 'bg-[#B57A28]',
    High: 'bg-[#BE5D2C]',
    Elevated: 'bg-[#BE5D2C]',
    Critical: 'bg-[#B34242]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
        styles[level] || 'bg-[#F2F0EB] text-[#63625C] border-[#E6E3DC]'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColors[level] || 'bg-[#918F87]'}`} />
      {level}
    </span>
  );
}

export function SourceBadge({ source }: { source: DataSourceType | string }) {
  const isAI = source === 'ai_cv' || source === 'uploaded_video' || source === 'sample_video';
  const isManual = source === 'manual';

  if (isAI) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#E8F1F0] text-[#3F6B69] border border-[#CDE0DE]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#4A7876]" />
        {source === 'uploaded_video'
          ? 'AI Vision (Uploaded)'
          : source === 'sample_video'
          ? 'AI Vision (Sample CV)'
          : 'AI Vision'}
      </span>
    );
  }
  if (isManual) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#ECF1F6] text-[#516D88] border border-[#D4E0EC]">
        Manual Config
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#F2F0EB] text-[#63625C] border border-[#E6E3DC]">
      Simulated Demo
    </span>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-[#FFFFFC] border border-[#E6E3DC] rounded-2xl shadow-[0_1px_2px_rgba(31,32,29,0.03)] ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div>
        <h3 className="text-[14px] font-semibold text-[#1F201D] tracking-tight">{title}</h3>
        {subtitle && <p className="text-[12px] text-[#63625C] mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-[#E6E3DC] rounded-2xl bg-[#FAF9F5]">
      <div className="w-10 h-10 rounded-full bg-[#F2F0EB] text-[#63625C] flex items-center justify-center mb-3">
        {icon}
      </div>
      <p className="text-[14px] font-medium text-[#1F201D]">{title}</p>
      <p className="text-[12.5px] text-[#63625C] max-w-sm mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function formatRelativeTime(iso: string): string {
  if (!iso) return 'Just now';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}
