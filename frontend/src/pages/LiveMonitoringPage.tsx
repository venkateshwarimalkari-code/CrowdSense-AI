import React, { useMemo, useState } from 'react';
import {
  Camera,
  Eye,
  Flame,
  Plus,
  RefreshCw,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  CameraItem,
  VideoJobItem,
  VideoSampleItem,
  ZoneItem,
} from '../types';
import { MinimalAreaTrendChart } from '../components/Charts';
import { Card, RiskBadge, SectionHeader, SourceBadge } from '../components/ui';

interface LiveMonitoringPageProps {
  eventId: number;
  cameras: CameraItem[];
  zones: ZoneItem[];
  samples: VideoSampleItem[];
  videoJobs: VideoJobItem[];
  onRefresh: () => Promise<void>;
}

function SimulatedFeedPreview({ count, motion, risk }: { count: number; motion: number; risk: string }) {
  const dotCount = Math.min(36, Math.max(6, Math.round(count / 45)));
  const color =
    risk === 'Critical'
      ? '#B34242'
      : risk === 'High'
      ? '#BE5D2C'
      : risk === 'Moderate'
      ? '#B57A28'
      : '#5A7665';

  // Deterministic aesthetic architectural crowd scatter
  const dots = useMemo(() => {
    return Array.from({ length: dotCount }).map((_, idx) => {
      const px = 12 + ((idx * 37 + 19) % 76);
      const py = 18 + ((idx * 53 + 11) % 64);
      return { px, py, r: 1.8 + (idx % 2) * 0.6 };
    });
  }, [dotCount]);

  return (
    <div className="relative w-full h-44 rounded-xl bg-[#F4F2EC] border border-[#E6E3DC] overflow-hidden">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
        <defs>
          <pattern id="simGrid" width="12.5" height="12.5" patternUnits="userSpaceOnUse">
            <path d="M 12.5 0 L 0 0 0 12.5" fill="none" stroke="#E5E1D8" strokeWidth="0.4" />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#simGrid)" />
        {dots.map((d, i) => (
          <g key={i}>
            <circle cx={d.px} cy={d.py} r={d.r * 2.2} fill={color} opacity="0.14" />
            <circle cx={d.px} cy={d.py} r={d.r} fill={color} opacity="0.72" />
          </g>
        ))}
      </svg>
      <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#FFFFFC]/90 border border-[#E6E3DC] text-[10px] font-medium text-[#63625C]">
        Simulated Spatial Feed
      </div>
      <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#FFFFFC]/90 border border-[#E6E3DC] text-[10px] font-mono-num text-[#63625C]">
        Flow {motion.toFixed(2)}
      </div>
    </div>
  );
}

export function LiveMonitoringPage({
  eventId,
  cameras,
  zones,
  samples,
  videoJobs,
  onRefresh,
}: LiveMonitoringPageProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<number>(zones[0]?.id ?? 0);
  const [selectedCameraId, setSelectedCameraId] = useState<number>(cameras[0]?.id ?? 0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [latestJob, setLatestJob] = useState<VideoJobItem | null>(videoJobs[0] ?? null);
  const [viewModeMap, setViewModeMap] = useState<Record<number, 'annotated' | 'heatmap'>>({});
  const [zoneFilter, setZoneFilter] = useState<string>('All');
  const [showAddCamera, setShowAddCamera] = useState(false);

  const [newCamName, setNewCamName] = useState('');
  const [newCamCode, setNewCamCode] = useState('');
  const [newCamLocation, setNewCamLocation] = useState('');
  const [newCamZoneId, setNewCamZoneId] = useState<number>(zones[0]?.id ?? 0);

  const activeJob = latestJob || videoJobs[0] || null;

  const filteredCameras = useMemo(() => {
    if (zoneFilter === 'All') return cameras;
    return cameras.filter((c) => String(c.zone_id) === zoneFilter);
  }, [cameras, zoneFilter]);

  const handleAnalyzeUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setAnalysisError('Please choose a video file (.mp4, .avi, .mov) to analyze.');
      return;
    }
    setAnalysisError('');
    setAnalyzing(true);
    try {
      const fd = new FormData();
      fd.append('event_id', String(eventId));
      if (selectedZoneId) fd.append('zone_id', String(selectedZoneId));
      if (selectedCameraId) fd.append('camera_id', String(selectedCameraId));
      fd.append('file', selectedFile);
      const job = await api.analyzeVideo(fd);
      setLatestJob(job);
      setSelectedFile(null);
      await onRefresh();
    } catch (err: any) {
      setAnalysisError(err.message || 'Video analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyzeSample = async (sampleFilename: string) => {
    setAnalysisError('');
    setAnalyzing(true);
    try {
      const fd = new FormData();
      fd.append('event_id', String(eventId));
      if (selectedZoneId) fd.append('zone_id', String(selectedZoneId));
      if (selectedCameraId) fd.append('camera_id', String(selectedCameraId));
      fd.append('sample_filename', sampleFilename);
      const job = await api.analyzeVideo(fd);
      setLatestJob(job);
      await onRefresh();
    } catch (err: any) {
      setAnalysisError(err.message || 'Sample analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCreateCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCamName.trim() || !newCamCode.trim()) return;
    await api.createCamera({
      event_id: eventId,
      zone_id: newCamZoneId || zones[0]?.id || null,
      name: newCamName.trim(),
      code: newCamCode.trim().toUpperCase(),
      location_label: newCamLocation.trim() || 'Perimeter Mount',
    });
    setNewCamName('');
    setNewCamCode('');
    setNewCamLocation('');
    setShowAddCamera(false);
    await onRefresh();
  };

  const handleResetCam = async (camId: number) => {
    await api.resetCameraSimulation(camId);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Real CV Video Upload & Sample Analyzer */}
      <Card className="p-5">
        <SectionHeader
          title="AI Video Analysis & Demonstration Engine"
          subtitle="Run real OpenCV people detection (HOG + MOG2) and Farneback optical flow on uploaded footage or local sample clips"
          action={<SourceBadge source="ai_cv" />}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAnalyzeUpload} className="lg:col-span-5 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[#63625C] mb-1">
                  Target Zone
                </label>
                <select
                  value={selectedZoneId || zones[0]?.id || ''}
                  onChange={(e) => setSelectedZoneId(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12.5px] text-[#1F201D]"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.code} · {z.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#63625C] mb-1">
                  Bind to Camera
                </label>
                <select
                  value={selectedCameraId || cameras[0]?.id || ''}
                  onChange={(e) => setSelectedCameraId(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12.5px] text-[#1F201D]"
                >
                  {cameras.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex flex-col items-center justify-center p-4 rounded-2xl border border-dashed border-[#D3CFC4] bg-[#FAF9F5] hover:bg-[#F3F1EA] cursor-pointer transition-colors">
              <Upload className="w-5 h-5 text-[#5A7665] mb-1.5" />
              <span className="text-[12.5px] font-medium text-[#1F201D]">
                {selectedFile ? selectedFile.name : 'Select CCTV or crowd video (.mp4, .avi, .mov)'}
              </span>
              <span className="text-[11px] text-[#918F87] mt-0.5">
                Processed locally via OpenCV HOG + Optical Flow
              </span>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>

            {analysisError && (
              <p className="text-[12px] text-[#9E3535] bg-[#FBECEC] border border-[#ECC8C8] px-3 py-2 rounded-xl">
                {analysisError}
              </p>
            )}

            <button
              type="submit"
              disabled={analyzing || !selectedFile}
              className="w-full h-9 rounded-xl bg-[#5A7665] text-white text-[12.5px] font-medium hover:bg-[#4B6556] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <Video className="w-4 h-4" />
              {analyzing ? 'Running Computer Vision Analysis...' : 'Analyze Uploaded Video'}
            </button>

            {/* Built-in Sample Footage quick triggers */}
            <div className="pt-2 border-t border-[#EFECE6]">
              <p className="text-[11.5px] font-medium text-[#63625C] mb-2">
                Or test immediately with built-in sample footage:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {samples.map((s) => (
                  <button
                    key={s.filename}
                    type="button"
                    disabled={analyzing}
                    onClick={() => handleAnalyzeSample(s.filename)}
                    className="px-3 py-2 rounded-xl border border-[#E6E3DC] bg-[#FFFFFC] hover:bg-[#F4F2ED] text-left transition-colors disabled:opacity-50"
                  >
                    <p className="text-[12px] font-medium text-[#1F201D] truncate">{s.filename}</p>
                    <p className="text-[10.5px] text-[#63625C] truncate">{s.label}</p>
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Analysis Result Showcase */}
          <div className="lg:col-span-7">
            {activeJob ? (
              <div className="p-4 rounded-2xl border border-[#E6E3DC] bg-[#FAF9F6] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-[#1F201D]">
                        Latest CV Inspection: {activeJob.filename}
                      </span>
                      <SourceBadge source={activeJob.source_kind} />
                    </div>
                    <p className="text-[11px] text-[#63625C] mt-0.5">
                      Engine: {activeJob.engine_name} · {activeJob.processed_frames} sampled frames · Zone: {activeJob.zone_name}
                    </p>
                  </div>
                  <RiskBadge level={activeJob.risk_classification} />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-[#FFFFFC] border border-[#EAE7E0]">
                    <p className="text-[10.5px] text-[#918F87]">Peak Count</p>
                    <p className="text-[16px] font-semibold font-mono-num text-[#1F201D]">
                      {activeJob.peak_people_count}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FFFFFC] border border-[#EAE7E0]">
                    <p className="text-[10.5px] text-[#918F87]">Avg Count</p>
                    <p className="text-[16px] font-semibold font-mono-num text-[#1F201D]">
                      {activeJob.avg_people_count}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FFFFFC] border border-[#EAE7E0]">
                    <p className="text-[10.5px] text-[#918F87]">Peak Density</p>
                    <p className="text-[16px] font-semibold font-mono-num text-[#1F201D]">
                      {activeJob.peak_density_pct}%
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FFFFFC] border border-[#EAE7E0]">
                    <p className="text-[10.5px] text-[#918F87]">Motion Anomaly</p>
                    <p className="text-[16px] font-semibold font-mono-num text-[#1F201D]">
                      {activeJob.motion_anomaly_score}/100
                    </p>
                  </div>
                </div>

                {/* Annotated vs Heatmap Previews */}
                {(activeJob.annotated_preview_url || activeJob.heatmap_preview_url) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeJob.annotated_preview_url && (
                      <div>
                        <p className="text-[11px] font-medium text-[#63625C] mb-1">
                          People Detections &amp; Optical Flow
                        </p>
                        <img
                          src={activeJob.annotated_preview_url}
                          alt="Annotated people detections"
                          className="w-full h-36 object-cover rounded-xl border border-[#E6E3DC]"
                        />
                      </div>
                    )}
                    {activeJob.heatmap_preview_url && (
                      <div>
                        <p className="text-[11px] font-medium text-[#63625C] mb-1">
                          Spatial Crowd Density Heatmap
                        </p>
                        <img
                          src={activeJob.heatmap_preview_url}
                          alt="Crowd density heatmap"
                          className="w-full h-36 object-cover rounded-xl border border-[#E6E3DC]"
                        />
                      </div>
                    )}
                  </div>
                )}

                {activeJob.summary?.frame_timeline && activeJob.summary.frame_timeline.length > 1 && (
                  <div className="bg-[#FFFFFC] border border-[#EAE7E0] rounded-xl p-3">
                    <p className="text-[11px] font-medium text-[#63625C] mb-1">
                      Frame-by-Frame People Count Timeline
                    </p>
                    <MinimalAreaTrendChart
                      data={activeJob.summary.frame_timeline.map((pt) => ({
                        time: `${pt.timestamp_sec}s`,
                        people_count: pt.people_count,
                      }))}
                      height={140}
                      valueKey="people_count"
                      unit=" pax"
                      accentColor="#4A7876"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center p-6 rounded-2xl border border-dashed border-[#E6E3DC] bg-[#FAF9F6]">
                <Video className="w-7 h-7 text-[#918F87] mb-2" />
                <p className="text-[13.5px] font-medium text-[#1F201D]">No video analyzed in this session yet</p>
                <p className="text-[12px] text-[#63625C] max-w-sm mt-1">
                  Upload a crowd video or select one of the built-in sample clips on the left to inspect real OpenCV detections and heatmaps.
                </p>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Camera Feeds Grid */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1F201D]">
              Monitored Camera Feeds ({filteredCameras.length})
            </h2>
            <p className="text-[12px] text-[#63625C]">
              Each card clearly labels whether metrics stem from simulated demonstration telemetry or real CV video analysis.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="h-9 px-3 rounded-xl bg-[#FFFFFC] border border-[#E6E3DC] text-[12px] text-[#1F201D]"
            >
              <option value="All">All Zones</option>
              {zones.map((z) => (
                <option key={z.id} value={String(z.id)}>
                  {z.code} · {z.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowAddCamera(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#FFFFFC] border border-[#E6E3DC] text-[12px] font-medium text-[#1F201D] hover:bg-[#F2F0EB] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add Camera
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCameras.map((cam) => {
            const isCV = cam.source_type === 'uploaded_video' || cam.source_type === 'sample_video';
            const mode = viewModeMap[cam.id] || 'annotated';
            const previewImg = mode === 'heatmap' ? cam.heatmap_url || cam.preview_url : cam.preview_url;

            return (
              <Card key={cam.id} className="p-4 flex flex-col justify-between gap-3.5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#F2F0EB] text-[#63625C]">
                          {cam.code}
                        </span>
                        <span className="text-[13.5px] font-semibold text-[#1F201D] truncate">
                          {cam.name}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#63625C] mt-0.5 truncate">
                        {cam.zone_code} · {cam.zone_name} · {cam.location_label}
                      </p>
                    </div>
                    <RiskBadge level={cam.zone_risk_level} />
                  </div>

                  {isCV && previewImg ? (
                    <div className="relative h-44 rounded-xl overflow-hidden border border-[#E6E3DC] bg-[#F2F0EB]">
                      <img src={previewImg} alt={cam.name} className="w-full h-full object-cover" />
                      <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-[#FFFFFC]/95 border border-[#E6E3DC] rounded-lg p-0.5">
                        <button
                          onClick={() => setViewModeMap((m) => ({ ...m, [cam.id]: 'annotated' }))}
                          className={`px-2 py-0.5 rounded text-[10.5px] font-medium flex items-center gap-1 ${
                            mode === 'annotated' ? 'bg-[#5A7665] text-white' : 'text-[#63625C]'
                          }`}
                        >
                          <Eye className="w-3 h-3" /> Boxes
                        </button>
                        <button
                          onClick={() => setViewModeMap((m) => ({ ...m, [cam.id]: 'heatmap' }))}
                          className={`px-2 py-0.5 rounded text-[10.5px] font-medium flex items-center gap-1 ${
                            mode === 'heatmap' ? 'bg-[#BE5D2C] text-white' : 'text-[#63625C]'
                          }`}
                        >
                          <Flame className="w-3 h-3" /> Heatmap
                        </button>
                      </div>
                    </div>
                  ) : (
                    <SimulatedFeedPreview
                      count={cam.current_count}
                      motion={cam.zone_motion_index}
                      risk={cam.zone_risk_level}
                    />
                  )}
                </div>

                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-3 gap-2 text-center bg-[#FAF9F6] border border-[#EAE7E0] rounded-xl py-2 px-2">
                    <div>
                      <p className="text-[10px] text-[#918F87]">Count</p>
                      <p className="text-[13px] font-semibold font-mono-num text-[#1F201D]">
                        {cam.current_count.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#918F87]">Density</p>
                      <p className="text-[13px] font-semibold font-mono-num text-[#1F201D]">
                        {cam.zone_density_pct}%
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#918F87]">Status</p>
                      <p className="text-[12px] font-medium capitalize text-[#4C6756]">{cam.status}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <SourceBadge source={cam.source_type} />
                    {isCV ? (
                      <button
                        onClick={() => handleResetCam(cam.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#63625C] hover:text-[#1F201D]"
                      >
                        <RefreshCw className="w-3 h-3" /> Return to Demo
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setSelectedCameraId(cam.id);
                          if (cam.zone_id) setSelectedZoneId(cam.zone_id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5A7665] hover:underline"
                      >
                        <Camera className="w-3 h-3" /> Analyze Footage
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Add Camera Modal */}
      {showAddCamera && (
        <div className="fixed inset-0 z-50 bg-[#1F201D]/25 backdrop-blur-[1px] flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[15px] font-semibold text-[#1F201D]">Register Monitoring Camera</h3>
              <button onClick={() => setShowAddCamera(false)} className="text-[#918F87] hover:text-[#1F201D]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCamera} className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-medium text-[#63625C] mb-1">Camera Code</label>
                <input
                  required
                  value={newCamCode}
                  onChange={(e) => setNewCamCode(e.target.value)}
                  placeholder="CAM-07"
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#63625C] mb-1">Camera Name</label>
                <input
                  required
                  value={newCamName}
                  onChange={(e) => setNewCamName(e.target.value)}
                  placeholder="South Plaza Archway"
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#63625C] mb-1">Assigned Zone</label>
                <select
                  value={newCamZoneId || zones[0]?.id || ''}
                  onChange={(e) => setNewCamZoneId(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.code} · {z.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#63625C] mb-1">Mount Location</label>
                <input
                  value={newCamLocation}
                  onChange={(e) => setNewCamLocation(e.target.value)}
                  placeholder="Overhead truss #4"
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCamera(false)}
                  className="px-4 h-9 rounded-xl border border-[#E6E3DC] text-[12.5px] text-[#63625C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 h-9 rounded-xl bg-[#5A7665] text-white text-[12.5px] font-medium hover:bg-[#4B6556]"
                >
                  Add Camera
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
