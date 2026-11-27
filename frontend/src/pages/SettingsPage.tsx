import React, { useEffect, useState } from 'react';
import { Check, Play, Save } from 'lucide-react';
import { api } from '../api/client';
import type { SettingsData } from '../types';
import { Card, SectionHeader } from '../components/ui';

interface SettingsPageProps {
  settings: SettingsData | null;
  onRefresh: () => Promise<void>;
}

export function SettingsPage({ settings, onRefresh }: SettingsPageProps) {
  const [form, setForm] = useState<SettingsData>({
    moderate_threshold: 60,
    high_threshold: 80,
    critical_threshold: 92,
    simulation_enabled: true,
    simulation_interval_sec: 4,
    ai_confidence_threshold: 0.45,
    operator_name: 'Elena Vance',
    operator_role: 'Senior Safety Director',
    organization: 'Metropolitan Event Safety Authority',
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.updateSettings(form);
      await onRefresh();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err: any) {
      setError(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleManualTick = async () => {
    await api.triggerTick();
    await onRefresh();
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <Card className="p-5 space-y-4">
        <SectionHeader
          title="Risk &amp; Alert Thresholds"
          subtitle="Configure occupancy percentages that trigger automatic density classifications and safety alerts"
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[12px] font-medium text-[#63625C] mb-1">
              Moderate Risk (%)
            </label>
            <input
              type="number"
              min={10}
              max={90}
              value={form.moderate_threshold}
              onChange={(e) => setForm({ ...form, moderate_threshold: Number(e.target.value) })}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] font-mono-num text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#63625C] mb-1">
              High Risk (%)
            </label>
            <input
              type="number"
              min={20}
              max={98}
              value={form.high_threshold}
              onChange={(e) => setForm({ ...form, high_threshold: Number(e.target.value) })}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] font-mono-num text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#63625C] mb-1">
              Critical Risk (%)
            </label>
            <input
              type="number"
              min={30}
              max={100}
              value={form.critical_threshold}
              onChange={(e) => setForm({ ...form, critical_threshold: Number(e.target.value) })}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] font-mono-num text-[13px]"
            />
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <SectionHeader
          title="AI Engine &amp; Demonstration Telemetry"
          subtitle="Control OpenCV detection sensitivity and background simulation behavior"
          action={
            <button
              type="button"
              onClick={handleManualTick}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E6E3DC] bg-[#FFFFFC] hover:bg-[#F2F0EB] text-[12px] font-medium text-[#1F201D]"
            >
              <Play className="w-3.5 h-3.5 text-[#5A7665]" /> Step Demo Tick
            </button>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE7E0]">
            <div>
              <p className="text-[13px] font-medium text-[#1F201D]">Demonstration Simulation Loop</p>
              <p className="text-[11.5px] text-[#63625C]">
                Continuously updates simulated zones when no physical CCTV feed is bound
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.simulation_enabled}
              onChange={(e) => setForm({ ...form, simulation_enabled: e.target.checked })}
              className="w-4 h-4 accent-[#5A7665]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#63625C] mb-1">
              Simulation Refresh Interval (seconds)
            </label>
            <input
              type="number"
              min={2}
              max={60}
              value={form.simulation_interval_sec}
              onChange={(e) => setForm({ ...form, simulation_interval_sec: Number(e.target.value) })}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] font-mono-num text-[13px]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#63625C] mb-1">
              OpenCV HOG Confidence Threshold ({form.ai_confidence_threshold})
            </label>
            <input
              type="range"
              min={0.15}
              max={0.9}
              step={0.05}
              value={form.ai_confidence_threshold}
              onChange={(e) => setForm({ ...form, ai_confidence_threshold: Number(e.target.value) })}
              className="w-full accent-[#5A7665]"
            />
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <SectionHeader
          title="Operator &amp; Organization Profile"
          subtitle="Displayed in alert acknowledgements and generated PDF safety reports"
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[12px] font-medium text-[#63625C] mb-1">Operator Name</label>
            <input
              value={form.operator_name}
              onChange={(e) => setForm({ ...form, operator_name: e.target.value })}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#63625C] mb-1">Role Title</label>
            <input
              value={form.operator_role}
              onChange={(e) => setForm({ ...form, operator_role: e.target.value })}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#63625C] mb-1">Organization</label>
            <input
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
              className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
            />
          </div>
        </div>
      </Card>

      {error && (
        <p className="text-[12.5px] text-[#9E3535] bg-[#FBECEC] border border-[#ECC8C8] px-4 py-2.5 rounded-xl">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#5A7665] hover:bg-[#4B6556] text-white text-[13px] font-medium transition-colors disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Configuration'}
        </button>
        {savedNotice && (
          <span className="inline-flex items-center gap-1 text-[12.5px] text-[#4C6756] font-medium">
            <Check className="w-4 h-4" /> Settings persisted to database
          </span>
        )}
      </div>
    </form>
  );
}
