import React from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { NavSection } from '../types';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeAlertsCount: number;
  operatorName: string;
  operatorRole: string;
  onOpenAccount: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'monitoring', label: 'Live Monitoring', icon: Camera },
  { id: 'analytics', label: 'Crowd Analytics', icon: BarChart3 },
  { id: 'risk', label: 'Risk Detection', icon: Activity },
  { id: 'alerts', label: 'Alerts & Notifications', icon: Bell },
  { id: 'events', label: 'Event Management', icon: CalendarDays },
  { id: 'reports', label: 'Reports & Insights', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  onSelect,
  collapsed,
  onToggleCollapse,
  activeAlertsCount,
  operatorName,
  operatorRole,
  onOpenAccount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const initials = operatorName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-[#1F201D]/20 backdrop-blur-[1px] z-30 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-[#FFFFFC] border-r border-[#E6E3DC] flex flex-col justify-between transition-all duration-200 ${
          collapsed ? 'w-[74px]' : 'w-[248px]'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Top brand + toggle */}
        <div>
          <div className="h-[60px] px-4 flex items-center justify-between border-b border-[#EFECE6]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#EBF1ED] border border-[#D4E2D9] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-[#4C6756]" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#1F201D] leading-none tracking-tight">
                    CrowdSense AI
                  </p>
                  <p className="text-[10.5px] text-[#918F87] mt-1 leading-none">
                    Safety Intelligence
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:flex w-7 h-7 items-center justify-center rounded-lg text-[#63625C] hover:bg-[#F2F0EB] hover:text-[#1F201D] transition-colors"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation links */}
          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelect(item.id);
                    onCloseMobile();
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-[#EBF1ED] text-[#2F4638]'
                      : 'text-[#63625C] hover:bg-[#F4F2ED] hover:text-[#1F201D]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-[17px] h-[17px] shrink-0 ${
                        isActive ? 'text-[#4C6756]' : 'text-[#7C7A73]'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </div>
                  {item.id === 'alerts' && activeAlertsCount > 0 && (
                    <span
                      className={`font-mono-num text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full ${
                        collapsed
                          ? 'absolute right-2.5 top-1.5 bg-[#BE5D2C] text-white text-[9px] px-1'
                          : 'bg-[#FCF0EA] text-[#A84D20] border border-[#F0CEBE]'
                      }`}
                    >
                      {activeAlertsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom operator profile */}
        <div className="p-3 border-t border-[#EFECE6]">
          <button
            onClick={onOpenAccount}
            className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#F4F2ED] transition-colors text-left"
          >
            <div className="w-8 h-8 rounded-full bg-[#ECF1F6] border border-[#D4E0EC] text-[#45607A] flex items-center justify-center text-[11.5px] font-semibold shrink-0">
              {initials || <UserCheck className="w-4 h-4" />}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-medium text-[#1F201D] truncate">{operatorName}</p>
                <p className="text-[11px] text-[#918F87] truncate">{operatorRole}</p>
              </div>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
