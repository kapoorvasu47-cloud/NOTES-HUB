import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Mic,
  Pause,
  Play,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { AudioMarker, WorkspaceTheme } from '../types/notes';
import {
  addAudioMarker,
  formatDurationMs,
  nextPlaybackRate,
  type StoredAudioClipRecord,
} from '../utils/audioStorage';
import { createId } from '../utils/inkGeometry';
import {
  deleteAudioClipRecord,
  listAudioClipsForNotebook,
  saveAudioClipRecord,
} from '../utils/storage';

interface AudioRecorderBarProps {
  open: boolean;
  theme: WorkspaceTheme;
  notebookId: string;
  activePageId: string;
  activePageNumber: number;
  onJumpToPage: (pageId: string) => void;
  onClose: () => void;
}

export const AudioRecorderBar: React.FC<AudioRecorderBarProps> = ({
  open,
  theme,
  notebookId,
  activePageId,
  activePageNumber,
  onJumpToPage,
  onClose,
}) => {
  const isNavy = theme === 'navy';
  const [clips, setClips] = useState<StoredAudioClipRecord[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string>('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const [recordingMarkers, setRecordingMarkers] = useState<AudioMarker[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackMs, setPlaybackMs] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recordStartRef = useRef<number>(0);
  const timerIntervalRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const markersRef = useRef<AudioMarker[]>([]);
  markersRef.current = recordingMarkers;

  // Load saved audio notes when notebook changes or bar opens
  useEffect(() => {
    let active = true;
    listAudioClipsForNotebook(notebookId)
      .then((records) => {
        if (!active) return;
        setClips(records);
        setSelectedClipId((prev) =>
          records.some((r) => r.clip.id === prev) ? prev : records[0]?.clip.id ?? ''
        );
      })
      .catch((err) => {
        console.error('Failed to load audio clips:', err);
      });
    return () => {
      active = false;
    };
  }, [notebookId]);

  const activeRecord = useMemo(
    () => clips.find((r) => r.clip.id === selectedClipId) ?? clips[0] ?? null,
    [clips, selectedClipId]
  );

  // Manage audio element object URL cleanly
  useEffect(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setIsPlaying(false);
    setPlaybackMs(0);

    const el = audioElRef.current;
    if (!el || !activeRecord) return;
    const url = URL.createObjectURL(activeRecord.blob);
    objectUrlRef.current = url;
    el.src = url;
    el.playbackRate = playbackRate;

    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [activeRecord?.clip.id]);

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current !== null) {
        window.clearInterval(timerIntervalRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopRecording = () => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setMicError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError('Audio recording is not supported in this browser environment.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      setRecordingMarkers([
        {
          id: createId('mk'),
          pageId: activePageId,
          pageNumber: activePageNumber,
          timestampMs: 0,
          label: `p.${activePageNumber}`,
        },
      ]);
      recordStartRef.current = Date.now();
      setRecordingMs(0);

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const durationMs = Math.max(1000, Date.now() - recordStartRef.current);
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const clipRecord: StoredAudioClipRecord = {
          clip: {
            id: createId('aud'),
            notebookId,
            title: `Voice Note ${clips.length + 1}`,
            createdAt: Date.now(),
            durationMs,
            mimeType,
            markers: markersRef.current,
          },
          blob,
        };
        await saveAudioClipRecord(clipRecord);
        setClips((prev) => [clipRecord, ...prev]);
        setSelectedClipId(clipRecord.clip.id);
      };

      recorder.start(250);
      setIsRecording(true);
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingMs(Date.now() - recordStartRef.current);
      }, 200);
    } catch {
      setMicError('Microphone access was blocked or no microphone device was found.');
    }
  };

  const handleStampPageMarker = async () => {
    const newMarker: AudioMarker = {
      id: createId('mk'),
      pageId: activePageId,
      pageNumber: activePageNumber,
      timestampMs: isRecording ? recordingMs : playbackMs,
      label: `p.${activePageNumber}`,
    };

    if (isRecording) {
      setRecordingMarkers((prev) => addAudioMarker(prev, newMarker));
      return;
    }

    if (!activeRecord) return;
    const updatedRecord: StoredAudioClipRecord = {
      ...activeRecord,
      clip: {
        ...activeRecord.clip,
        markers: addAudioMarker(activeRecord.clip.markers, newMarker),
      },
    };
    await saveAudioClipRecord(updatedRecord);
    setClips((prev) =>
      prev.map((r) => (r.clip.id === updatedRecord.clip.id ? updatedRecord : r))
    );
  };

  const handleJumpMarker = (marker: AudioMarker) => {
    onJumpToPage(marker.pageId);
    const el = audioElRef.current;
    if (el && Number.isFinite(marker.timestampMs)) {
      el.currentTime = marker.timestampMs / 1000;
      setPlaybackMs(marker.timestampMs);
      if (el.paused) {
        void el.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    }
  };

  const handleTogglePlay = () => {
    const el = audioElRef.current;
    if (!el || !activeRecord) return;
    if (el.paused) {
      void el.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleDeleteClip = async (id: string) => {
    await deleteAudioClipRecord(id);
    setClips((prev) => {
      const next = prev.filter((r) => r.clip.id !== id);
      setSelectedClipId((curr) => (curr === id ? next[0]?.clip.id ?? '' : curr));
      return next;
    });
  };

  if (!open) return null;

  return (
    <div
      data-testid="audio-recorder-bar"
      className={`px-3 sm:px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2.5 text-xs select-none shrink-0 z-20 ${
        isNavy
          ? 'bg-[#12161F] text-slate-200 border-white/[0.08]'
          : 'bg-[#F8FAFC] text-slate-800 border-slate-200'
      }`}
    >
      <audio
        ref={audioElRef}
        onTimeUpdate={(e) => setPlaybackMs(e.currentTarget.currentTime * 1000)}
        onEnded={() => setIsPlaying(false)}
      />

      {/* Left: Record Control & Status */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-testid="audio-record-btn"
          onClick={() => (isRecording ? stopRecording() : void startRecording())}
          className={`h-7 px-2.5 rounded-md font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            isRecording
              ? 'bg-red-600 hover:bg-red-500 text-white'
              : isNavy
                ? 'bg-white/10 hover:bg-white/18 text-slate-100 border border-white/10'
                : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
              <span className="font-mono tabular-nums text-[11px] ml-0.5">
                {formatDurationMs(recordingMs)}
              </span>
            </>
          ) : (
            <>
              <Mic className="w-3.5 h-3.5 text-red-500" />
              <span>Record Audio Note</span>
            </>
          )}
        </button>

        {(isRecording || activeRecord) && (
          <button
            type="button"
            onClick={() => void handleStampPageMarker()}
            title={`Link current timestamp to Page ${activePageNumber}`}
            className={`h-7 px-2 rounded-md inline-flex items-center gap-1 font-medium whitespace-nowrap shrink-0 transition-colors ${
              isNavy
                ? 'bg-blue-500/20 hover:bg-blue-500/30 text-blue-200 border border-blue-400/25'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
            }`}
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Stamp p.{activePageNumber}</span>
          </button>
        )}

        {micError && (
          <span className="text-[11px] text-amber-500 font-medium">{micError}</span>
        )}
      </div>

      {/* Center / Right: Clip Playback + Synced Page Markers */}
      <div className="flex items-center gap-2 min-w-0 flex-1 justify-end overflow-x-auto no-scrollbar">
        {activeRecord ? (
          <>
            <select
              aria-label="Select voice note clip"
              value={activeRecord.clip.id}
              onChange={(e) => setSelectedClipId(e.target.value)}
              className={`h-7 px-2 rounded-md text-[11px] font-medium outline-none border ${
                isNavy
                  ? 'bg-[#1B2230] border-white/10 text-slate-100'
                  : 'bg-white border-slate-300 text-slate-800'
              }`}
            >
              {clips.map((c) => (
                <option key={c.clip.id} value={c.clip.id}>
                  {c.clip.title} ({formatDurationMs(c.clip.durationMs)})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
              className={`h-7 w-7 rounded-md inline-flex items-center justify-center shrink-0 ${
                isNavy ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>

            <span className="font-mono tabular-nums text-[11px] opacity-80 whitespace-nowrap shrink-0">
              {formatDurationMs(playbackMs)} / {formatDurationMs(activeRecord.clip.durationMs)}
            </span>

            <button
              type="button"
              onClick={() => setPlaybackRate((r) => nextPlaybackRate(r))}
              title="Cycle playback speed"
              className={`h-7 px-1.5 rounded-md font-mono tabular-nums text-[11px] font-semibold shrink-0 border ${
                isNavy
                  ? 'bg-white/8 hover:bg-white/14 border-white/10 text-slate-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
              }`}
            >
              {playbackRate}x
            </button>

            {activeRecord.clip.markers.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleJumpMarker(m)}
                title={`Jump to ${m.label} at ${formatDurationMs(m.timestampMs)}`}
                className={`h-6 px-1.5 rounded text-[10px] font-mono tabular-nums shrink-0 transition-colors ${
                  isNavy
                    ? 'bg-white/10 hover:bg-blue-500/30 text-blue-200'
                    : 'bg-slate-200/80 hover:bg-blue-100 text-slate-700'
                }`}
              >
                {m.label} · {formatDurationMs(m.timestampMs)}
              </button>
            ))}

            <button
              type="button"
              onClick={() => void handleDeleteClip(activeRecord.clip.id)}
              aria-label="Delete voice note"
              title="Delete voice note"
              className="h-7 w-7 rounded-md inline-flex items-center justify-center text-red-400 hover:bg-red-500/15 shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          !isRecording && (
            <span className="text-[11px] opacity-65 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5" />
              <span>Record voice lectures synced to notebook pages</span>
            </span>
          )
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close audio recorder bar"
          className={`h-7 w-7 rounded-md inline-flex items-center justify-center shrink-0 ${
            isNavy ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
          }`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
