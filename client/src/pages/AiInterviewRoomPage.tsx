import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video, VideoOff, Mic, MicOff, PhoneOff, Volume2, VolumeX, Send,
  Sparkles, Clock, CheckCircle2, AlertTriangle, Trash2, ArrowRight,
  Brain, History, TrendingUp, ShieldCheck, Loader2, Play, FileText,
  Blocks, Network, Layers, Award, BookOpen, PenTool, Square, MessageSquare,
} from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ArchComponentDef } from '../types';
import { DiagramStudio } from '../components/canvas/DiagramStudio';
import { DynamicIcon } from '../components/IconMap';

type ViewMode = 'landing' | 'room' | 'report';
type RoomLayout = 'chat' | 'board' | 'split';

interface ProviderCap {
  kind: string;
  label: string;
  isExternalLlm: boolean;
  voiceNote: string;
}

const ACCENT_OPTIONS = [
  { code: 'en-IN', label: 'India (en-IN)', flag: 'IN', matchHints: ['india', 'indian', 'ravi', 'heera', 'neerja', 'prabhat', 'en-in', 'en_in'] },
  { code: 'en-US', label: 'United States (en-US)', flag: 'US', matchHints: ['us', 'united states', 'zira', 'david', 'mark', 'aria', 'en-us', 'en_us'] },
  { code: 'en-GB', label: 'United Kingdom (en-GB)', flag: 'UK', matchHints: ['uk', 'british', 'george', 'hazel', 'sonia', 'libby', 'en-gb', 'en_gb'] },
  { code: 'en-AU', label: 'Australia (en-AU)', flag: 'AU', matchHints: ['australia', 'australian', 'catherine', 'james', 'natasha', 'en-au', 'en_au'] },
  { code: 'en-CA', label: 'Canada (en-CA)', flag: 'CA', matchHints: ['canada', 'canadian', 'clara', 'liam', 'en-ca', 'en_ca'] },
];

const SPEED_OPTIONS = [0.9, 1.0, 1.15, 1.3, 1.5, 1.75];

const UML_BOARD_ITEMS = [
  { label: 'Class', umlKind: 'class', color: '#3B82F6', attrs: ['- id: string'], methods: ['+ execute(): void'] },
  { label: 'Interface', umlKind: 'interface', stereotype: '<<interface>>', color: '#8B5CF6', attrs: [], methods: ['+ handle(): boolean'] },
  { label: 'Abstract', umlKind: 'abstract', stereotype: '<<abstract>>', color: '#0EA5E9', attrs: ['# state: any'], methods: ['+ abstract run(): void'] },
  { label: 'Enum', umlKind: 'enum', stereotype: '<<enum>>', color: '#F59E0B', attrs: ['PENDING', 'ACTIVE', 'DONE'], methods: [] },
  { label: 'State', umlKind: 'state', color: '#10B981', attrs: [], methods: [] },
  { label: 'Lifeline', umlKind: 'lifeline', stereotype: '<<actor>>', color: '#A78BFA', attrs: [], methods: [] },
];

export function AiInterviewRoomPage() {
  const { user, openAuthModal, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [view, setView] = useState<ViewMode>('landing');
  const [roomLayout, setRoomLayout] = useState<RoomLayout>('split');
  const [overview, setOverview] = useState<any>(null);
  const [provider, setProvider] = useState<ProviderCap | null>(null);
  const [components, setComponents] = useState<ArchComponentDef[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Configuration state
  const [interviewType, setInterviewType] = useState<'LLD' | 'HLD' | 'MIXED'>('HLD');
  const [difficulty, setDifficulty] = useState<'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'>('INTERMEDIATE');
  const [durationMins, setDurationMins] = useState<15 | 30 | 45 | 60>(30);
  const [experienceLevel, setExperienceLevel] = useState<'BEGINNER' | 'STUDENT' | 'EXPERIENCED'>('STUDENT');
  const [problemSlug, setProblemSlug] = useState('');

  // Country-wise Accent & Voice Speed state (defaults to Indian English at brisk 1.15x!)
  const [voiceAccent, setVoiceAccent] = useState('en-IN');
  const [voiceRate, setVoiceRate] = useState(1.15);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');

  // Active session, live whiteboard & report state
  const [session, setSession] = useState<any>(null);
  const [practices, setPractices] = useState<any[]>([]);
  const [boardNodes, setBoardNodes] = useState<any[]>([]);
  const [boardEdges, setBoardEdges] = useState<any[]>([]);
  const [boardResetKey, setBoardResetKey] = useState('init:0');
  const [boardCompFilter, setBoardCompFilter] = useState('');
  const [draft, setDraft] = useState('');
  const [interimText, setInterimText] = useState('');
  const [sending, setSending] = useState(false);
  const [ending, setEnding] = useState(false);
  const [elapsedSecs, setElapsedSecs] = useState(0);

  // Camera / Microphone / Voice (STRICTLY opt-in, never auto-started or recorded!)
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const shouldListenRef = useRef(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [mediaNotice, setMediaNotice] = useState('Camera and microphone stay OFF until you enable them. Local preview only — never recorded.');
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Load installed browser TTS voices (Chrome loads them asynchronously via voiceschanged!)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const syncVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      setAvailableVoices(list);
    };
    syncVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, []);

  const pickBestVoice = useCallback(
    (accentCode: string, explicitURI?: string): SpeechSynthesisVoice | null => {
      if (availableVoices.length === 0) return null;
      if (explicitURI) {
        const found = availableVoices.find((v) => v.voiceURI === explicitURI);
        if (found) return found;
      }
      const norm = accentCode.toLowerCase();
      const exact = availableVoices.find((v) => v.lang.toLowerCase() === norm || v.lang.toLowerCase().replace('_', '-') === norm);
      if (exact) return exact;
      const preset = ACCENT_OPTIONS.find((a) => a.code === accentCode);
      if (preset) {
        const hinted = availableVoices.find((v) =>
          preset.matchHints.some((h) => `${v.name} ${v.lang}`.toLowerCase().includes(h))
        );
        if (hinted) return hinted;
      }
      return availableVoices.find((v) => v.lang.toLowerCase().startsWith('en')) || availableVoices[0];
    },
    [availableVoices]
  );

  const matchingVoicesForAccent = useMemo(() => {
    const preset = ACCENT_OPTIONS.find((a) => a.code === voiceAccent);
    const matches = availableVoices.filter(
      (v) =>
        v.lang.toLowerCase().replace('_', '-') === voiceAccent.toLowerCase() ||
        preset?.matchHints.some((h) => `${v.name} ${v.lang}`.toLowerCase().includes(h))
    );
    return matches.length ? matches : availableVoices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  }, [availableVoices, voiceAccent]);

  const hasNativeAccentVoice = useMemo(() => {
    const preset = ACCENT_OPTIONS.find((a) => a.code === voiceAccent);
    return availableVoices.some(
      (v) =>
        v.lang.toLowerCase().replace('_', '-') === voiceAccent.toLowerCase() ||
        preset?.matchHints.some((h) => `${v.name} ${v.lang}`.toLowerCase().includes(h))
    );
  }, [availableVoices, voiceAccent]);

  const loadOverview = useCallback(async () => {
    if (!user) return;
    try {
      const [ov, compRes] = await Promise.all([
        api('/interview-room/overview'),
        api<{ components: ArchComponentDef[] }>('/components'),
      ]);
      setOverview(ov);
      setProvider(ov.provider);
      setComponents(compRes.components || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load interview overview.');
    }
  }, [user]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const stopSpeechRecognition = useCallback(() => {
    shouldListenRef.current = false;
    setMicOn(false);
    setIsListening(false);
    setInterimText('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
  }, []);

  const stopTts = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsAiSpeaking(false);
  }, []);

  const stopAllMedia = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    stopSpeechRecognition();
    stopTts();
    setCameraOn(false);
  }, [stopSpeechRecognition, stopTts]);

  useEffect(() => () => stopAllMedia(), [stopAllMedia]);

  // Countdown timer during live room
  useEffect(() => {
    if (view !== 'room' || !session || session.status !== 'ACTIVE') return;
    const t = setInterval(() => setElapsedSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [view, session]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.messages?.length]);

  const speakText = useCallback(
    (raw: string, force = false) => {
      if ((!ttsEnabled && !force) || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const clean = raw.replace(/\*\*/g, '').replace(/#+\s*/g, '').replace(/`/g, '');
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = voiceAccent;
      utter.rate = voiceRate;
      const chosen = pickBestVoice(voiceAccent, selectedVoiceURI);
      if (chosen) utter.voice = chosen;
      utter.onstart = () => setIsAiSpeaking(true);
      utter.onend = () => setIsAiSpeaking(false);
      utter.onerror = () => setIsAiSpeaking(false);
      // Chrome quirk: short async yield prevents cancel+speak dropping audio
      setTimeout(() => {
        try {
          window.speechSynthesis.speak(utter);
        } catch {
          setIsAiSpeaking(false);
        }
      }, 40);
    },
    [ttsEnabled, voiceAccent, voiceRate, pickBestVoice, selectedVoiceURI]
  );

  const toggleCamera = async () => {
    setError('');
    if (cameraOn) {
      streamRef.current?.getVideoTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCameraOn(false);
      setMediaNotice('Camera turned off.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaNotice('Camera API unavailable in this browser. Continuing in text + whiteboard mode.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 20);
      setMediaNotice('Camera active (local preview only — never recorded or uploaded).');
    } catch (err: any) {
      setCameraOn(false);
      setMediaNotice(`Camera blocked or unavailable (${err?.name || 'permission'}). Text & whiteboard mode work fully!`);
    }
  };

  // Fixed & resilient Unmute / Mic Speech-to-Text engine
  const startSpeechInstance = useCallback(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return false;

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = voiceAccent; // Matches selected country accent (e.g. en-IN)!

    rec.onstart = () => {
      setIsListening(true);
      setMicOn(true);
      setMediaNotice(`Listening (${voiceAccent}) — speak naturally, your words appear live below!`);
    };

    rec.onresult = (event: any) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res?.[0]?.transcript || '';
        if (res.isFinal) finalChunk += text + ' ';
        else interimChunk += text;
      }
      if (finalChunk.trim()) {
        setDraft((prev) => `${prev ? prev.trimEnd() + ' ' : ''}${finalChunk.trim()}`);
      }
      setInterimText(interimChunk);
    };

    rec.onerror = (event: any) => {
      const code = event?.error || 'error';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        shouldListenRef.current = false;
        setMicOn(false);
        setIsListening(false);
        setMediaNotice('Microphone permission blocked by browser. Click the lock/mic icon in the address bar to allow, or type below.');
      } else if (code === 'audio-capture') {
        shouldListenRef.current = false;
        setMicOn(false);
        setIsListening(false);
        setMediaNotice('No working microphone found. You can type your answer below anytime.');
      } else if (code === 'network') {
        shouldListenRef.current = false;
        setMicOn(false);
        setIsListening(false);
        setMediaNotice('Speech service network error (some browsers block STT without internet/HTTPS). Type fallback is ready below!');
      } else if (code !== 'no-speech' && code !== 'aborted') {
        setMediaNotice(`Mic status: ${code}. You can retry Unmute or type below.`);
      }
    };

    rec.onend = () => {
      setInterimText('');
      // Auto-restart if user has NOT clicked Mute (prevents silent cutoff after pauses!)
      if (shouldListenRef.current) {
        try {
          setTimeout(() => {
            if (shouldListenRef.current) {
              try {
                rec.start();
              } catch {
                setIsListening(false);
                setMicOn(false);
                shouldListenRef.current = false;
              }
            }
          }, 150);
        } catch {
          setIsListening(false);
          setMicOn(false);
          shouldListenRef.current = false;
        }
      } else {
        setIsListening(false);
        setMicOn(false);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      return true;
    } catch {
      return false;
    }
  }, [voiceAccent]);

  const toggleMic = async () => {
    setError('');
    if (micOn || shouldListenRef.current) {
      stopSpeechRecognition();
      setMediaNotice('Microphone muted.');
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMediaNotice('Speech-to-Text (Web Speech API) is not supported in this browser. Open in Chrome/Edge for voice mic, or type below!');
      return;
    }

    // Request mic permission cleanly via SpeechRecognition directly (avoids double-stream lock bug!)
    shouldListenRef.current = true;
    const ok = startSpeechInstance();
    if (!ok) {
      shouldListenRef.current = false;
      setMicOn(false);
      setIsListening(false);
      setMediaNotice('Could not start microphone recognition. Check browser mic permission or type below.');
    }
  };

  // Restart STT cleanly if accent changes while unmuted
  useEffect(() => {
    if (shouldListenRef.current && micOn) {
      stopSpeechRecognition();
      shouldListenRef.current = true;
      setTimeout(() => startSpeechInstance(), 120);
    }
  }, [voiceAccent]); // eslint-disable-line react-hooks/exhaustive-deps

  const startRoom = async (overrideType?: 'LLD' | 'HLD' | 'MIXED') => {
    if (!user) {
      openAuthModal();
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api('/interview-room/start', {
        method: 'POST',
        body: JSON.stringify({
          interviewType: overrideType || interviewType,
          difficulty,
          durationMins,
          experienceLevel,
          problemSlug: problemSlug || undefined,
          voiceConsent: false,
        }),
      });
      setSession(res.session);
      setProvider(res.provider);
      if (Array.isArray(res.components)) setComponents(res.components);
      setBoardNodes(res.session.attachedNodes || []);
      setBoardEdges(res.session.attachedEdges || []);
      setBoardResetKey(`${res.session.id}:0`);
      setPractices([]);
      setElapsedSecs(0);
      setDraft('');
      setInterimText('');
      setView('room');
      const opening = res.session.messages[0]?.content;
      if (opening) speakText(opening);
    } catch (e: any) {
      setError(e.message || 'Could not start interview room.');
    } finally {
      setLoading(false);
    }
  };

  const sendReply = async () => {
    const combined = `${draft}${interimText ? ' ' + interimText : ''}`.trim();
    if (!session || !combined || sending) return;
    setSending(true);
    setError('');
    const inputMode = micOn || isListening ? 'voice' : 'text';
    setDraft('');
    setInterimText('');
    try {
      const res = await api(`/interview-room/${session.id}/message`, {
        method: 'POST',
        body: JSON.stringify({
          content: combined,
          durationSecs: elapsedSecs,
          inputMode,
          nodes: boardNodes,
          edges: boardEdges,
          voiceAccent,
          voiceRate,
        }),
      });
      setSession(res.session);
      const lastAi = res.session.messages[res.session.messages.length - 1];
      if (lastAi?.role === 'interviewer') speakText(lastAi.content);
    } catch (e: any) {
      setError(e.message || 'Failed to send response.');
      setDraft(combined);
    } finally {
      setSending(false);
    }
  };

  const endInterview = async () => {
    if (!session || ending) return;
    setEnding(true);
    stopAllMedia();
    try {
      const res = await api(`/interview-room/${session.id}/end`, {
        method: 'POST',
        body: JSON.stringify({
          durationSecs: elapsedSecs,
          nodes: boardNodes,
          edges: boardEdges,
        }),
      });
      setSession(res.session);
      setPractices(res.practices || []);
      setView('report');
      await refreshUser();
      await loadOverview();
    } catch (e: any) {
      setError(e.message || 'Could not finalize report.');
    } finally {
      setEnding(false);
    }
  };

  const openPastReport = async (sessionId: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await api(`/interview-room/${sessionId}`);
      setSession(res.session);
      if (Array.isArray(res.components)) setComponents(res.components);
      setPractices(res.practices || []);
      setElapsedSecs(res.session.durationSecs || 0);
      setBoardNodes(res.session.attachedNodes || []);
      setBoardEdges(res.session.attachedEdges || []);
      setBoardResetKey(`${res.session.id}:resume`);
      setView(res.session.status === 'ACTIVE' ? 'room' : 'report');
    } catch (e: any) {
      setError(e.message || 'Failed to load session.');
    } finally {
      setLoading(false);
    }
  };

  const deleteSession = async (sessionId: string) => {
    setError('');
    try {
      await api(`/interview-room/${sessionId}`, { method: 'DELETE' });
      if (session?.id === sessionId) {
        stopAllMedia();
        setSession(null);
        setView('landing');
      }
      await loadOverview();
    } catch (e: any) {
      setError(e.message || 'Failed to delete transcript.');
    }
  };

  const formatTimer = (secs: number) => {
    const remaining = Math.max(0, (session?.plannedMins || 30) * 60 - secs);
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Whiteboard palette for LIVE design inside the interview room
  const boardIsLld = session?.interviewType === 'LLD';
  const liveBoardPalette = (
    <div className="p-2.5 space-y-2.5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
        {boardIsLld ? 'UML Blocks' : 'Architecture Palette'}
      </div>
      {boardIsLld ? (
        <div className="space-y-1.5">
          {UML_BOARD_ITEMS.map((item) => (
            <div
              key={item.label}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(
                  'application/designforge-node',
                  JSON.stringify({
                    type: 'umlNode',
                    data: {
                      label: item.label,
                      umlKind: item.umlKind,
                      stereotype: item.stereotype,
                      color: item.color,
                      attributes: item.attrs,
                      methods: item.methods,
                      constructors: item.umlKind === 'class' ? [`${item.label}()`] : [],
                    },
                  })
                );
              }}
              className="flex items-center gap-2 p-2 rounded-lg bg-[#070B14] border border-[#1E2942] hover:border-violet-400/60 cursor-grab text-xs text-slate-200"
            >
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: item.color }} />
              {item.label}
            </div>
          ))}
        </div>
      ) : (
        <>
          <input
            value={boardCompFilter}
            onChange={(e) => setBoardCompFilter(e.target.value)}
            placeholder="Search server, redis, db..."
            className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 text-[11px] text-white placeholder-slate-500"
          />
          <div className="space-y-1">
            {components
              .filter((c) => !boardCompFilter || `${c.label} ${c.category}`.toLowerCase().includes(boardCompFilter.toLowerCase()))
              .slice(0, 40)
              .map((comp) => (
                <div
                  key={comp.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      'application/designforge-node',
                      JSON.stringify({
                        type: 'archNode',
                        data: {
                          label: comp.label,
                          componentType: comp.type,
                          category: comp.category,
                          icon: comp.icon,
                          color: comp.color,
                          subtitle: comp.category,
                          config: { ...comp.defaultProps },
                        },
                      })
                    );
                  }}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#070B14] border border-[#1E2942] hover:border-blue-500/50 cursor-grab text-[11px] text-slate-200"
                >
                  <span className="w-4 h-4 rounded flex items-center justify-center shrink-0" style={{ backgroundColor: `${comp.color}20`, color: comp.color }}>
                    <DynamicIcon name={comp.icon} className="w-3 h-3" />
                  </span>
                  <span className="truncate">{comp.label}</span>
                </div>
              ))}
          </div>
        </>
      )}
    </div>
  );

  // ==================== SIGN-IN GATE ====================
  if (!user) {
    return (
      <div className="p-6 lg:p-10 max-w-3xl mx-auto">
        <div className="rounded-2xl border border-[#1E2942] bg-gradient-to-br from-[#0F1B35] to-[#171231] p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center mx-auto">
            <Video className="w-7 h-7 text-violet-300" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">AI System Design Interview Room</h1>
          <p className="text-sm text-slate-300 max-w-xl mx-auto">
            Free for students. Live webcam/mic with Indian, US, UK, Australian &amp; Canadian accents, adjustable AI voice speed, live interactive whiteboard (HLD &amp; UML), mistake detection, and detailed reports.
          </p>
          <button
            onClick={openAuthModal}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-sm font-bold text-white cursor-pointer"
          >
            Sign In to Start Your Mock Interview
          </button>
        </div>
      </div>
    );
  }

  // ==================== LIVE VIDEO INTERVIEW ROOM + LIVE DESIGN BOARD ====================
  if (view === 'room' && session) {
    const lastInterviewerMsg = [...session.messages].reverse().find((m: any) => m.role === 'interviewer');
    const candidateTurns = session.messages.filter((m: any) => m.role === 'candidate').length;

    return (
      <div className="flex flex-col h-[calc(100vh-56px)] bg-[#070B14] overflow-hidden">
        {/* Top bar with Layout Switch (Interview / Split + Board / Full Board) */}
        <div className="h-12 shrink-0 px-3 lg:px-4 flex items-center justify-between gap-2 border-b border-[#1E2942] bg-[#0B1120]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="text-xs font-bold text-white truncate max-w-[180px] sm:max-w-xs">
              {session.problemTitle} · {session.interviewType}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#070B14] border border-[#1E2942] p-0.5">
            {[
              { id: 'chat', label: 'Interview', icon: MessageSquare },
              { id: 'split', label: 'Split + Board', icon: Layers },
              { id: 'board', label: 'Live Board', icon: PenTool },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setRoomLayout(t.id as RoomLayout)}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                  roomLayout === t.id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <t.icon className="w-3 h-3" /> <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="hidden xl:inline text-slate-400 font-mono">{candidateTurns}/{session.maxTurns}</span>
            <span className="hidden md:inline px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-[10px] font-mono text-blue-300">
              {boardNodes.length}N · {boardEdges.length}E
            </span>
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {formatTimer(elapsedSecs)}
            </span>
          </div>
        </div>

        {/* Main Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Interview Panel (Cam + AI Voice Controls + Transcript) */}
          {roomLayout !== 'board' && (
            <div className={`${roomLayout === 'split' ? 'w-[420px] xl:w-[460px] shrink-0 border-r border-[#1E2942]' : 'flex-1'} flex flex-col min-h-0 overflow-hidden bg-[#0A0F1D]`}>
              {/* Compact webcam + AI controls header */}
              <div className="shrink-0 p-3 border-b border-[#1E2942] space-y-2.5 bg-[#0B1120]">
                <div className="grid grid-cols-12 gap-2.5 items-center">
                  {/* Student cam preview */}
                  <div className="col-span-5 relative aspect-video rounded-xl overflow-hidden border border-[#1E2942] bg-[#070B14] flex items-center justify-center">
                    <video ref={videoRef} muted playsInline className={`w-full h-full object-cover ${cameraOn ? 'block' : 'hidden'}`} />
                    {!cameraOn && (
                      <div className="text-center">
                        <div className="w-8 h-8 rounded-full bg-blue-600/30 border border-blue-500/30 flex items-center justify-center mx-auto text-xs font-bold text-blue-200">
                          {user.displayName.charAt(0).toUpperCase()}
                        </div>
                        <div className="text-[9px] text-slate-500 mt-1">Cam Off</div>
                      </div>
                    )}
                    {isListening && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />}
                  </div>

                  {/* AI Avatar + Current Spoken Question */}
                  <div className="col-span-7 flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center shrink-0 ${isAiSpeaking ? 'ring-2 ring-violet-300 animate-pulse' : ''}`}>
                        <Sparkles className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-white truncate">AI Interviewer</div>
                        <div className="text-[9.5px] text-slate-400 truncate">Stage {session.stageIndex + 1}/{session.stageList.length}: {session.stageName}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        onClick={() => {
                          if (isAiSpeaking) stopTts();
                          else if (lastInterviewerMsg) speakText(lastInterviewerMsg.content, true);
                        }}
                        className="px-2 py-0.5 rounded bg-violet-600/25 border border-violet-500/40 text-[10px] font-semibold text-violet-200 flex items-center gap-1 cursor-pointer"
                      >
                        {isAiSpeaking ? <Square className="w-2.5 h-2.5" /> : <Volume2 className="w-3 h-3" />}
                        {isAiSpeaking ? 'Stop' : 'Speak'}
                      </button>
                      <button
                        onClick={() => {
                          const next = !ttsEnabled;
                          setTtsEnabled(next);
                          if (!next) stopTts();
                        }}
                        className="px-2 py-0.5 rounded bg-[#131C31] border border-[#1E2942] text-[10px] text-slate-300 flex items-center gap-1 cursor-pointer"
                      >
                        {ttsEnabled ? <Volume2 className="w-3 h-3 text-emerald-400" /> : <VolumeX className="w-3 h-3 text-slate-500" />}
                        {ttsEnabled ? 'Auto TTS' : 'Muted'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Accent & Voice Speed Controls RIGHT inside the room */}
                <div className="grid grid-cols-12 gap-1.5 text-[10.5px]">
                  <select
                    value={voiceAccent}
                    onChange={(e) => { setVoiceAccent(e.target.value); setSelectedVoiceURI(''); }}
                    title="Interviewer Country Accent"
                    className="col-span-6 rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1 text-white"
                  >
                    {ACCENT_OPTIONS.map((a) => (
                      <option key={a.code} value={a.code}>{a.label}</option>
                    ))}
                  </select>
                  <select
                    value={String(voiceRate)}
                    onChange={(e) => setVoiceRate(Number(e.target.value))}
                    title="AI Voice Speed"
                    className="col-span-4 rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1 text-white font-mono"
                  >
                    {SPEED_OPTIONS.map((r) => (
                      <option key={r} value={String(r)}>{r}x Speed</option>
                    ))}
                  </select>
                  <button
                    onClick={() => speakText(`Hello! I am your ${ACCENT_OPTIONS.find((a) => a.code === voiceAccent)?.label || 'system design'} interviewer. Let's walk through ${session.problemTitle}.`, true)}
                    title="Test voice accent & speed"
                    className="col-span-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/40 text-blue-200 font-semibold cursor-pointer"
                  >
                    Test
                  </button>
                </div>

                {!hasNativeAccentVoice && availableVoices.length > 0 && (
                  <div className="text-[10px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2 py-1">
                    No native <strong>{voiceAccent}</strong> TTS voice pack found in this browser/OS — using closest English voice at {voiceRate}x. Mic STT still uses <strong>{voiceAccent}</strong>!
                  </div>
                )}

                <div className="text-[10px] text-slate-400 bg-[#070B14] border border-[#1E2942] rounded-lg px-2.5 py-1.5 leading-snug">
                  <strong className="text-emerald-300">Mic/Cam:</strong> {mediaNotice}
                </div>
              </div>

              {/* Conversation Transcript */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                {session.messages.map((m: any) => (
                  <div key={m.id} className={`flex flex-col ${m.role === 'candidate' ? 'items-end' : 'items-start'}`}>
                    <div className="text-[9.5px] text-slate-500 mb-0.5 flex items-center gap-1.5">
                      <span>{m.role === 'candidate' ? 'You' : 'AI Interviewer'}</span>
                      <span>· {m.stageName}</span>
                      {m.inputMode === 'voice' && <span className="px-1 rounded bg-emerald-500/15 text-emerald-300">voice</span>}
                    </div>
                    <div
                      className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line ${
                        m.role === 'candidate'
                          ? 'bg-blue-600 text-white rounded-tr-sm'
                          : 'bg-[#070B14] border border-[#1E2942] text-slate-200 rounded-tl-sm'
                      }`}
                    >
                      {m.content.replace(/\*\*/g, '')}
                    </div>
                  </div>
                ))}
                <div ref={transcriptEndRef} />
              </div>

              {error && <div className="mx-3 mb-2 px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{error}</div>}

              {/* Live Transcript Preview + Composer */}
              <div className="shrink-0 p-2.5 border-t border-[#1E2942] bg-[#0B1120] space-y-1.5">
                {interimText && (
                  <div className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-200 italic truncate">
                    Live mic: {interimText}
                  </div>
                )}
                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendReply();
                      }
                    }}
                    placeholder={isListening ? 'Speaking... words appear here. Hit Enter to send!' : 'Type or unmute mic to answer... (Enter to send)'}
                    className="flex-1 rounded-xl bg-[#070B14] border border-[#1E2942] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none resize-none"
                  />
                  <button
                    onClick={sendReply}
                    disabled={sending || (!draft.trim() && !interimText.trim())}
                    className="px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* LIVE INTERACTIVE DESIGN WHITEBOARD */}
          {roomLayout !== 'chat' && (
            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[#070B14]">
              <DiagramStudio
                mode={boardIsLld ? 'LLD' : 'HLD'}
                diagramType={boardIsLld ? 'CLASS' : 'ARCHITECTURE'}
                title={`${session.problemTitle} — Live Board`}
                initialNodes={boardNodes}
                initialEdges={boardEdges}
                resetKey={boardResetKey}
                hideMiniMap={roomLayout === 'split'}
                palette={liveBoardPalette}
                onChange={(nds, eds) => {
                  setBoardNodes(nds);
                  setBoardEdges(eds);
                }}
              />
            </div>
          )}
        </div>

        {/* Bottom Control Bar */}
        <div className="h-14 shrink-0 px-3 lg:px-4 border-t border-[#1E2942] bg-[#080D1A] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={toggleMic}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                micOn ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-2 ring-emerald-400/40' : 'bg-[#131C31] hover:bg-[#1D2A4A] text-slate-200 border border-[#1E2942]'
              }`}
            >
              {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              {micOn ? 'Mute Mic' : 'Unmute Mic'}
            </button>
            <button
              onClick={toggleCamera}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                cameraOn ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-[#131C31] hover:bg-[#1D2A4A] text-slate-200 border border-[#1E2942]'
              }`}
            >
              {cameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
              {cameraOn ? 'Camera Off' : 'Camera On'}
            </button>
            <span className="hidden lg:inline-flex items-center gap-1 text-[10px] text-emerald-300/80 ml-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Local only · Never recorded
            </span>
          </div>

          <button
            onClick={endInterview}
            disabled={ending}
            className="px-4 sm:px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {ending ? <Loader2 className="w-4 h-4 animate-spin" /> : <PhoneOff className="w-4 h-4" />}
            End Interview &amp; Get Report
          </button>
        </div>
      </div>
    );
  }

  // ==================== AUTOMATIC REPORT VIEW ====================
  if (view === 'report' && session?.evaluation) {
    const ev = session.evaluation;
    const primaryPractice = practices[0];
    const dimEntries = [
      { label: 'Requirement Understanding', val: ev.dimensions.requirementUnderstanding },
      { label: 'Technical Knowledge', val: ev.dimensions.technicalKnowledge },
      { label: 'Architecture Quality', val: ev.dimensions.architectureQuality },
      { label: 'Problem Solving', val: ev.dimensions.problemSolving },
      { label: 'Communication Clarity', val: ev.dimensions.communicationClarity },
      { label: 'Design Decision Quality', val: ev.dimensions.designDecisionQuality },
      { label: 'Scalability Understanding', val: ev.dimensions.scalabilityUnderstanding },
    ];

    return (
      <div className="p-5 lg:p-7 max-w-[1200px] mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button onClick={() => setView('landing')} className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer mb-1">← Back to AI Interview Room</button>
            <h1 className="text-2xl font-extrabold text-white">{session.problemTitle} — Interview Report</h1>
            <p className="text-xs text-slate-400 mt-0.5">{session.interviewType} · {session.difficulty} · {Math.max(1, Math.round((session.durationSecs || 60) / 60))} min · {session.provider}</p>
          </div>
          <div className="flex items-center gap-2">
            {primaryPractice && (
              <button
                onClick={() => navigate(primaryPractice.targetRoute)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-xs font-extrabold text-white flex items-center gap-2 shadow-lg shadow-violet-600/25 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> PRACTICE MY WEAK AREAS <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => deleteSession(session.id)}
              title="Delete transcript & session"
              className="p-2.5 rounded-xl bg-[#0D1322] border border-[#1E2942] text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 flex flex-col items-center justify-center text-center border-b lg:border-b-0 lg:border-r border-[#1E2942] pb-5 lg:pb-0">
            <div className={`w-28 h-28 rounded-3xl border-4 flex flex-col items-center justify-center ${ev.overallScore >= 75 ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300' : ev.overallScore >= 55 ? 'border-amber-500 bg-amber-500/10 text-amber-300' : 'border-rose-500 bg-rose-500/10 text-rose-300'}`}>
              <span className="text-4xl font-extrabold font-mono">{ev.overallScore}</span>
              <span className="text-[10px] uppercase tracking-wider opacity-80">/ 100</span>
            </div>
            <p className="text-xs text-slate-300 mt-3">{ev.summary}</p>
            <p className="text-[10px] text-slate-500 mt-2">{ev.disclaimer}</p>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {dimEntries.map((d) => (
              <div key={d.label} className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942]">
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-200">{d.label}</span>
                  <span className="font-mono text-blue-300">{d.val}</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1E2942] overflow-hidden">
                  <div className={`h-full rounded-full ${d.val >= 75 ? 'bg-emerald-500' : d.val >= 55 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${d.val}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-violet-500/30 bg-violet-500/5 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Award className="w-4 h-4 text-violet-400" /> Personalized Weak-Area Practice Plan</h2>
            <span className="text-[11px] text-violet-300">Routes straight into existing DesignForge Labs</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {practices.map((pr: any) => (
              <div key={pr.id} className="p-4 rounded-xl bg-[#0D1322] border border-[#1E2942] flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-[10px] font-bold">{pr.labType}</span>
                    <span className={`text-[10px] font-semibold ${pr.status === 'COMPLETED' ? 'text-emerald-400' : 'text-amber-300'}`}>{pr.status}</span>
                  </div>
                  <div className="text-xs font-bold text-white">{pr.title}</div>
                  <p className="text-[11px] text-slate-400 mt-1">{pr.description}</p>
                </div>
                <button
                  onClick={() => navigate(pr.targetRoute)}
                  className="w-full py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600 border border-blue-500/40 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  Open {pr.labType} Practice Lab <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-5 space-y-2">
            <div className="font-bold text-emerald-300 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> Strengths</div>
            {ev.strengths.map((s: string, i: number) => <div key={i} className="text-slate-200">• {s}</div>)}
          </div>
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-5 space-y-2">
            <div className="font-bold text-amber-300 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Areas to Strengthen</div>
            {ev.weaknesses.map((w: string, i: number) => <div key={i} className="text-slate-200">• {w}</div>)}
            {ev.incorrectAssumptions?.length > 0 && (
              <div className="pt-2 border-t border-amber-500/20 space-y-1">
                <div className="font-bold text-rose-300">Incorrect Assumptions</div>
                {ev.incorrectAssumptions.map((a: string, i: number) => <div key={i} className="text-rose-200">• {a}</div>)}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">Detected Mistakes &amp; Guided Corrections ({session.mistakes?.length || 0})</h2>
          {(session.mistakes || []).length === 0 ? (
            <p className="text-xs text-slate-400">No specific technical mistakes flagged during this session. Try an Advanced interview next!</p>
          ) : (
            <div className="space-y-3">
              {session.mistakes.map((m: any) => (
                <div key={m.id} className="p-4 rounded-xl bg-[#070B14] border border-[#1E2942] text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-white">{m.topic} · <span className="text-slate-400 font-normal">{m.stageName}</span></span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      m.category === 'FACTUAL_ERROR' ? 'bg-rose-500/15 text-rose-300' :
                      m.category === 'TRADEOFF_NEEDED' ? 'bg-amber-500/15 text-amber-300' :
                      m.category === 'ALTERNATIVE_VALID' ? 'bg-blue-500/15 text-blue-300' :
                      'bg-violet-500/15 text-violet-300'
                    }`}>
                      {m.category.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                    <div className="p-2.5 rounded-lg bg-[#0D1322] border border-[#1E2942]">
                      <div className="text-slate-400 font-semibold">1. What you said</div>
                      <div className="text-slate-200 mt-0.5">&ldquo;{m.userSaid}&rdquo;</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#0D1322] border border-[#1E2942]">
                      <div className="text-amber-300 font-semibold">2. Why incomplete / incorrect</div>
                      <div className="text-slate-200 mt-0.5">{m.whyIncorrect}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#0D1322] border border-[#1E2942]">
                      <div className="text-emerald-300 font-semibold">3. Correct concept</div>
                      <div className="text-slate-200 mt-0.5">{m.correctConcept}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#0D1322] border border-[#1E2942]">
                      <div className="text-blue-300 font-semibold">4. Simple explanation</div>
                      <div className="text-slate-200 mt-0.5">{m.simpleExplanation}</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-violet-300"><strong>5. Recommended Exercise:</strong> {m.recommendedExercise}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== LANDING & CONFIGURATION VIEW ====================
  return (
    <div className="p-5 lg:p-7 max-w-[1400px] mx-auto space-y-6">
      <div className="rounded-2xl border border-[#1E2942] bg-gradient-to-br from-[#0F1B35] via-[#0D1322] to-[#1A1238] p-6 lg:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 text-[11px] font-semibold">
            <Video className="w-3.5 h-3.5" /> Free Student Access · AI Interview Room + Live Board
          </div>
          {provider && (
            <div className="px-2.5 py-1 rounded-full bg-[#070B14] border border-[#1E2942] text-[11px] text-slate-300 font-mono">
              {provider.label}
            </div>
          )}
        </div>

        <h1 className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight">Real-Time System Design Mock Interviews</h1>
        <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
          Sketch your architecture/UML **live** right inside the interview room, choose your interviewer&apos;s **country accent** (India, US, UK, AU, CA) and **speaking speed**, get silent mistake detection, detailed reports, and direct weak-area practice.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <button onClick={() => startRoom('LLD')} disabled={loading} className="p-4 rounded-xl bg-[#070B14]/80 hover:bg-violet-600/15 border border-[#1E2942] hover:border-violet-500/50 text-left transition cursor-pointer">
            <Blocks className="w-5 h-5 text-violet-400 mb-2" />
            <div className="text-sm font-bold text-white">Quick LLD Interview</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Live UML board + SOLID + Patterns</div>
          </button>
          <button onClick={() => startRoom('HLD')} disabled={loading} className="p-4 rounded-xl bg-[#070B14]/80 hover:bg-blue-600/15 border border-[#1E2942] hover:border-blue-500/50 text-left transition cursor-pointer">
            <Network className="w-5 h-5 text-blue-400 mb-2" />
            <div className="text-sm font-bold text-white">Quick HLD Interview</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Live Architecture board + Scale + DB</div>
          </button>
          <button onClick={() => startRoom('MIXED')} disabled={loading} className="p-4 rounded-xl bg-[#070B14]/80 hover:bg-emerald-600/15 border border-[#1E2942] hover:border-emerald-500/50 text-left transition cursor-pointer">
            <Layers className="w-5 h-5 text-emerald-400 mb-2" />
            <div className="text-sm font-bold text-white">Mixed System Design</div>
            <div className="text-[11px] text-slate-400 mt-0.5">End-to-end architecture + class design</div>
          </button>
        </div>
      </div>

      {/* Configurator + KPI Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-4 text-xs">
          <h2 className="text-sm font-bold text-white flex items-center gap-2"><Play className="w-4 h-4 text-blue-400" /> Configure Mock Interview &amp; Voice</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Interview Type</label>
              <div className="grid grid-cols-3 gap-1">
                {(['LLD', 'HLD', 'MIXED'] as const).map((t) => (
                  <button key={t} onClick={() => setInterviewType(t)} className={`py-2 rounded-lg font-semibold cursor-pointer ${interviewType === t ? 'bg-blue-600 text-white' : 'bg-[#070B14] border border-[#1E2942] text-slate-400'}`}>{t}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Difficulty</label>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as any)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white">
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Duration</label>
              <div className="grid grid-cols-4 gap-1">
                {([15, 30, 45, 60] as const).map((m) => (
                  <button key={m} onClick={() => setDurationMins(m)} className={`py-2 rounded-lg font-mono font-semibold cursor-pointer ${durationMins === m ? 'bg-violet-600 text-white' : 'bg-[#070B14] border border-[#1E2942] text-slate-400'}`}>{m}m</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Experience Level</label>
              <select value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value as any)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white">
                <option value="BEGINNER">Beginner</option>
                <option value="STUDENT">Student</option>
                <option value="EXPERIENCED">Experienced Developer</option>
              </select>
            </div>

            {/* Country Accent & Speed Pre-Room Picker */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Interviewer Accent (Country)</label>
              <select
                value={voiceAccent}
                onChange={(e) => { setVoiceAccent(e.target.value); setSelectedVoiceURI(''); }}
                className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white"
              >
                {ACCENT_OPTIONS.map((a) => (
                  <option key={a.code} value={a.code}>{a.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">AI Speaking Speed</label>
              <div className="flex gap-1.5">
                <select value={String(voiceRate)} onChange={(e) => setVoiceRate(Number(e.target.value))} className="flex-1 rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white font-mono">
                  {SPEED_OPTIONS.map((r) => (
                    <option key={r} value={String(r)}>{r}x {r === 1.15 ? '(Default)' : r >= 1.5 ? '(Fast)' : ''}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => speakText(`Hi! Welcome to DesignForge. Today we will practice a ${interviewType} system design interview together.`, true)}
                  className="px-3 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 border border-violet-500/40 text-violet-200 font-semibold cursor-pointer"
                >
                  Test
                </button>
              </div>
            </div>
          </div>

          {matchingVoicesForAccent.length > 0 && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Installed Browser Voice ({voiceAccent})</label>
              <select
                value={selectedVoiceURI}
                onChange={(e) => setSelectedVoiceURI(e.target.value)}
                className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white"
              >
                <option value="">Auto-pick best {voiceAccent} voice</option>
                {matchingVoicesForAccent.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Specific Problem (Optional — auto-picks if empty)</label>
            <select value={problemSlug} onChange={(e) => setProblemSlug(e.target.value)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white">
              <option value="">Auto-select matching problem</option>
              {(overview?.problems || [])
                .filter((p: any) => interviewType === 'MIXED' || p.category === interviewType)
                .map((p: any) => (
                  <option key={p.id} value={p.slug}>[{p.category}] {p.title} ({p.difficulty})</option>
                ))}
            </select>
          </div>

          <div className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942] text-[11px] text-slate-400 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Camera &amp; microphone start <strong>only when you click them</strong> inside the room (never recorded). If a browser doesn&apos;t support SpeechRecognition, full text fallback works immediately.
              {provider && !provider.isExternalLlm && <span className="block text-amber-300/90 mt-1">{provider.voiceNote}</span>}
            </span>
          </div>

          {error && <div className="text-rose-400 text-xs">{error}</div>}

          <button
            onClick={() => startRoom()}
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
            Start Interview + Live Board
          </button>
        </div>

        {/* Previous Performance & Progress */}
        <div className="lg:col-span-5 rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2"><TrendingUp className="w-4 h-4 text-emerald-400" /> Preparation Progress</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Interviews Done', value: overview?.progress?.totalInterviews || 0 },
              { label: 'Avg Score', value: `${overview?.progress?.avgScore || 0}/100` },
              { label: 'Best Score', value: `${overview?.progress?.bestScore || 0}/100` },
              { label: 'Weak Areas Practiced', value: overview?.progress?.practicesCompleted || 0 },
            ].map((k) => (
              <div key={k.label} className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942]">
                <div className="text-[10px] text-slate-400 uppercase">{k.label}</div>
                <div className="text-lg font-extrabold font-mono text-white mt-0.5">{k.value}</div>
              </div>
            ))}
          </div>

          <div className="h-44">
            {(overview?.performanceTrend || []).length === 0 ? (
              <div className="h-full rounded-xl bg-[#070B14] border border-[#1E2942] flex items-center justify-center text-xs text-slate-500 px-4 text-center">
                Complete your first mock interview to chart performance over time.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={overview.performanceTrend}>
                  <CartesianGrid stroke="#1E2942" strokeDasharray="3 3" />
                  <XAxis dataKey="attempt" stroke="#64748B" fontSize={10} />
                  <YAxis domain={[0, 100]} stroke="#64748B" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#0B1120', borderColor: '#1E2942', fontSize: 11 }} />
                  <Line type="monotone" dataKey="score" stroke="#8B5CF6" strokeWidth={2.5} dot={{ r: 4, fill: '#38BDF8' }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Personalized Skill Memory + Recommended Practice */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2"><Brain className="w-4 h-4 text-violet-400" /> Personalized Learning Memory</h2>
          {(overview?.skillProfiles || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-4">Your adaptive skill profile builds automatically as you finish interviews and practice weak topics.</p>
          ) : (
            <div className="space-y-2.5">
              {overview.skillProfiles.map((sp: any) => (
                <div key={sp.id} className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942] text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{sp.topic}</span>
                    <span className={`text-[10px] font-bold uppercase ${sp.trend === 'improving' ? 'text-emerald-400' : sp.trend === 'needs_focus' ? 'text-amber-300' : 'text-slate-400'}`}>
                      {sp.trend.replace('_', ' ')} · {sp.masteryScore}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1E2942] overflow-hidden">
                    <div className={`h-full rounded-full ${sp.masteryScore >= 75 ? 'bg-emerald-500' : sp.masteryScore >= 50 ? 'bg-blue-500' : 'bg-amber-500'}`} style={{ width: `${sp.masteryScore}%` }} />
                  </div>
                  <div className="text-[10px] text-slate-500">Practice completed: {sp.practiceCompletedCount} · Prior mistakes: {sp.mistakeCount}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2"><BookOpen className="w-4 h-4 text-blue-400" /> Recommended Practice</h2>
          {(overview?.recommendedPractices || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-4">After each interview, targeted LLD/HLD practice tasks appear here automatically.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {overview.recommendedPractices.map((pr: any) => (
                <div key={pr.id} className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942] flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate flex items-center gap-1.5">
                      {pr.status === 'COMPLETED' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      {pr.title}
                    </div>
                    <div className="text-[10.5px] text-slate-400 truncate mt-0.5">{pr.description}</div>
                  </div>
                  <button
                    onClick={() => navigate(pr.targetRoute)}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600 border border-blue-500/40 text-xs font-semibold text-white cursor-pointer"
                  >
                    Open Lab
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Interview History */}
      <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><History className="w-4 h-4 text-sky-400" /> Interview History</h2>
        {(overview?.recentSessions || []).length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No AI Interview Room sessions yet. Start one above!</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B1120] text-slate-400 uppercase text-[10px] border-b border-[#1E2942]">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Problem &amp; Type</th>
                  <th className="px-3 py-2.5">Difficulty</th>
                  <th className="px-3 py-2.5">Duration</th>
                  <th className="px-3 py-2.5">Score</th>
                  <th className="px-3 py-2.5">Weak Areas</th>
                  <th className="px-3 py-2.5">Practice</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2942]">
                {overview.recentSessions.map((s: any) => (
                  <tr key={s.id} className="hover:bg-[#131C31]/40">
                    <td className="px-3 py-2.5 text-slate-400">{new Date(s.createdAt).toLocaleDateString()}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-white">{s.problemTitle}</div>
                      <div className="text-[10px] text-blue-300">{s.interviewType}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">{s.difficulty}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-400">{Math.max(1, Math.round((s.durationSecs || 60) / 60))}m</td>
                    <td className="px-3 py-2.5 font-mono font-bold text-emerald-300">{s.score !== undefined ? `${s.score}/100` : s.status}</td>
                    <td className="px-3 py-2.5 text-amber-300/90 max-w-[180px] truncate">{(s.weakAreas || []).join(', ') || '—'}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-300">{s.practicesDone}/{s.practicesTotal}</td>
                    <td className="px-3 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => openPastReport(s.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#131C31] hover:bg-blue-600 border border-[#1E2942] text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileText className="w-3 h-3" /> {s.status === 'ACTIVE' ? 'Resume' : 'Report'}
                      </button>
                      <button
                        onClick={() => deleteSession(s.id)}
                        title="Delete transcript"
                        className="p-1.5 rounded-lg bg-[#131C31] hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
