import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CheckCheck,
  Download,
  Eye,
  FileAudio,
  Loader2,
  Mic,
  Paperclip,
  Pause,
  Pencil,
  Play,
  Radio,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { VoiceNoteBubble } from './VoiceNoteBubble';
import type {
  AppSettings,
  ChatMessage,
  EventConversation,
  OutputLanguage,
} from '../types/quotation';
import {
  calculateBalanceDue,
  calculatePaidAmount,
  calculateTotal,
  formatChatDayDivider,
  formatChatTime,
  formatDuration,
  formatINR,
  formatINRPlain,
  getAvatarColor,
  getAvatarInitials,
  getBookingStatusMeta,
  hasAnyPrice,
  normalizeBooking,
} from '../lib/formatters';
import { SAMPLE_PROMPTS } from '../lib/malayalamParser';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechRecognitionResultLike };
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export interface SendMessagePayload {
  text: string;
  kind: 'text' | 'voice' | 'audio';
  audioBlob?: Blob;
  audioName?: string;
  audioDurationSec?: number;
}

interface WhatsAppChatPaneProps {
  conversation: EventConversation;
  settings: AppSettings;
  serverKeyConfigured: boolean;
  isSending: boolean;
  sessionAudioUrls: Record<string, string>;
  showBackButton?: boolean;
  onBack?: () => void;
  onRenameEvent: (newTitle: string) => void;
  onChangeEventDate: (isoDate: string) => void;
  onChangeMenuLanguage: (lang: OutputLanguage) => void;
  onSendMessage: (payload: SendMessagePayload) => Promise<void>;
  onUndoMessage: (messageId: string) => void;
  onOpenSheet: () => void;
  onOpenPayments: () => void;
  onExportPng: () => void;
  onOpenSettings: () => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
  canViewPayments?: boolean;
  canManageSettings?: boolean;
  canEditEventMeta?: boolean;
}

export function WhatsAppChatPane({
  conversation,
  settings,
  serverKeyConfigured,
  isSending,
  sessionAudioUrls,
  showBackButton = false,
  onBack,
  onRenameEvent,
  onChangeEventDate,
  onChangeMenuLanguage,
  onSendMessage,
  onUndoMessage,
  onOpenSheet,
  onOpenPayments,
  onExportPng,
  onOpenSettings,
  onToast,
  canViewPayments = true,
  canManageSettings = true,
  canEditEventMeta = true,
}: WhatsAppChatPaneProps) {
  const [composerText, setComposerText] = useState('');
  const [speechLang, setSpeechLang] = useState<'ml-IN' | 'en-IN'>('ml-IN');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(conversation.title);

  // Live Web Speech recording state (WhatsApp-style bar)
  const [isDictating, setIsDictating] = useState(false);
  const [dictateSec, setDictateSec] = useState(0);
  const [dictateInterim, setDictateInterim] = useState('');
  const [voiceError, setVoiceError] = useState<string>('');
  const dictationFinalRef = useRef('');
  const interimRef = useRef('');
  const cancelledDictationRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // MediaRecorder clip recording state (for real WhatsApp-style voice notes via Gemini AI)
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [isClipPaused, setIsClipPaused] = useState(false);
  const [clipSec, setClipSec] = useState(0);
  const clipAccumMsRef = useRef(0);
  const clipResumeMsRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const clipCancelRef = useRef(false);

  // Attached file state
  const [attachedAudio, setAttachedAudio] = useState<{
    blob: Blob;
    name: string;
    url: string;
  } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const aiAvailable = serverKeyConfigured || Boolean(settings.geminiApiKey.trim());
  const total = calculateTotal(
    conversation.quotation.items,
    conversation.quotation.totalAmountOverride
  );
  const showTotal = hasAnyPrice(
    conversation.quotation.items,
    conversation.quotation.totalAmountOverride
  );
  const booking = normalizeBooking(conversation.booking);
  const statusMeta = getBookingStatusMeta(booking.status);
  const paidAmount = calculatePaidAmount(booking);
  const balanceDue = calculateBalanceDue(total, booking);

  useEffect(() => {
    setTitleDraft(conversation.title);
    setEditingTitle(false);
  }, [conversation.id, conversation.title]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation.id, conversation.messages.length, isSending]);

  useEffect(() => {
    if (!isDictating) return;
    const t = window.setInterval(() => setDictateSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [isDictating]);

  useEffect(() => {
    if (!isRecordingClip || isClipPaused) return;
    const t = window.setInterval(() => {
      const elapsed = clipAccumMsRef.current + (Date.now() - clipResumeMsRef.current);
      setClipSec(Math.floor(elapsed / 1000));
    }, 500);
    return () => window.clearInterval(t);
  }, [isRecordingClip, isClipPaused]);

  useEffect(() => {
    return () => {
      if (attachedAudio?.url) URL.revokeObjectURL(attachedAudio.url);
    };
  }, [attachedAudio]);

  const describeSpeechError = (errorCode: string, lang: 'ml-IN' | 'en-IN'): string => {
    switch (errorCode) {
      case 'not-allowed':
      case 'service-not-allowed':
        return 'Microphone permission is blocked. Allow microphone access in browser settings and try again.';
      case 'audio-capture':
        return 'No microphone was detected on this device. Connect/enable a mic or attach an audio file.';
      case 'network':
        return 'Browser live speech service is unreachable here (common in built-in preview panes or offline). Open this link in Google Chrome/Edge for free live mic, or add a Gemini API key to record/upload voice clips.';
      case 'language-not-supported':
        return `Speech recognition language (${lang}) is not supported in this browser. Try Google Chrome/Edge or Gemini AI voice notes.`;
      case 'no-speech':
        return 'No speech was detected. Please speak closer to the microphone and try again.';
      case 'aborted':
        return '';
      default:
        return `Voice dictation stopped (${errorCode}). Open in Google Chrome/Edge or use Gemini AI audio upload.`;
    }
  };

  const stopDictationInternal = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsDictating(false);
  };

  const startLiveDictation = () => {
    setVoiceError('');
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      if (aiAvailable) {
        startClipRecording();
      } else {
        const msg =
          'Live Malayalam & English mic requires Google Chrome or Edge. You can also add a Gemini API key in Settings to record/upload voice notes.';
        setVoiceError(msg);
        onToast(msg, 'info');
      }
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = speechLang;
      rec.continuous = true;
      rec.interimResults = true;
      cancelledDictationRef.current = false;
      dictationFinalRef.current = composerText.trim() ? `${composerText.trim()} ` : '';
      interimRef.current = '';
      let chunkAccum = '';
      let sawError = false;

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            chunkAccum += `${piece} `;
          } else {
            interim += piece;
          }
        }
        const merged = `${dictationFinalRef.current}${chunkAccum}`.trim();
        interimRef.current = interim.trim();
        setComposerText(merged);
        setDictateInterim(interimRef.current);
      };

      rec.onerror = (ev) => {
        if (cancelledDictationRef.current || ev.error === 'aborted') return;
        sawError = true;
        const msg = describeSpeechError(ev.error, speechLang);
        if (msg) {
          setVoiceError(msg);
          onToast(
            msg,
            ev.error === 'no-speech' ? 'info' : 'error'
          );
        }
        stopDictationInternal();
        setDictateInterim('');
        interimRef.current = '';
      };

      rec.onend = () => {
        // Fold any trailing interim speech into composerText so spoken words are never dropped on auto-stop
        if (!cancelledDictationRef.current && interimRef.current) {
          setComposerText((prev) => `${prev} ${interimRef.current}`.trim());
        }
        interimRef.current = '';
        setDictateInterim('');
        setIsDictating(false);
        recognitionRef.current = null;
        if (!cancelledDictationRef.current && !sawError && !dictationFinalRef.current.trim() && !chunkAccum.trim()) {
          // Silent early termination without error event (seen in some embedded Chromium WebViews)
          const msg =
            'Voice service ended immediately in this browser view. Open this link in Google Chrome or Edge for live Malayalam & English mic, or add a Gemini API key in Settings to record/upload voice notes.';
          setVoiceError(msg);
          onToast('Live mic ended early — open in Chrome/Edge or add Gemini key.', 'info');
        }
      };

      recognitionRef.current = rec;
      setDictateSec(0);
      setDictateInterim('');
      setIsDictating(true);
      rec.start();
    } catch (err) {
      const msg = err instanceof Error ? `Could not start microphone: ${err.message}` : 'Could not start microphone.';
      setVoiceError(msg);
      onToast(msg, 'error');
      setIsDictating(false);
    }
  };

  const cancelDictation = () => {
    cancelledDictationRef.current = true;
    stopDictationInternal();
    interimRef.current = '';
    setDictateInterim('');
    setComposerText('');
  };

  const finishAndSendDictation = async () => {
    const captured = `${composerText} ${interimRef.current || dictateInterim}`.trim();
    cancelledDictationRef.current = true;
    stopDictationInternal();
    interimRef.current = '';
    setDictateInterim('');
    setComposerText('');
    if (!captured) {
      onToast('No speech captured — try speaking again.', 'info');
      return;
    }
    await onSendMessage({
      text: captured,
      kind: 'voice',
      audioDurationSec: dictateSec || 1,
    });
  };

  const startClipRecording = async () => {
    setVoiceError('');
    if (!aiAvailable) {
      onToast(
        canManageSettings
          ? 'Add a free Gemini API key in Settings to record AI audio clips.'
          : 'Voice clip AI is not configured yet. Ask Owner/Admin to set up Gemini AI.',
        'info'
      );
      if (canManageSettings) onOpenSettings();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      const msg = 'Audio recording is not supported in this browser.';
      setVoiceError(msg);
      onToast(msg, 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const mr = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      recordedChunksRef.current = [];
      clipCancelRef.current = false;
      clipAccumMsRef.current = 0;
      clipResumeMsRef.current = Date.now();
      setIsClipPaused(false);

      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const totalMs =
          clipAccumMsRef.current +
          (clipResumeMsRef.current > 0 ? Date.now() - clipResumeMsRef.current : 0);
        const duration = Math.max(1, Math.round(totalMs / 1000));
        setIsRecordingClip(false);
        setIsClipPaused(false);
        if (clipCancelRef.current) return;
        const rawType = (mr.mimeType || 'audio/webm').split(';')[0];
        const ext = rawType.includes('mp4')
          ? 'm4a'
          : rawType.includes('ogg')
            ? 'ogg'
            : 'webm';
        const blob = new Blob(recordedChunksRef.current, { type: rawType });
        if (blob.size > 0) {
          const name = `voice-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.${ext}`;
          await onSendMessage({
            text: composerText.trim(),
            kind: 'audio',
            audioBlob: blob,
            audioName: name,
            audioDurationSec: duration,
          });
          setComposerText('');
        }
      };
      mr.onerror = () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsRecordingClip(false);
        setIsClipPaused(false);
        const msg = 'Recording error occurred. Please check your microphone and try again.';
        setVoiceError(msg);
        onToast(msg, 'error');
      };
      mediaRecorderRef.current = mr;
      setClipSec(0);
      setIsRecordingClip(true);
      // Use default no-timeslice start() for best compatibility on iPhone Safari MP4 & Android Chrome WebM
      mr.start();
    } catch (err) {
      const errName = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
      const msg =
        errName === 'NotAllowedError' || errName === 'PermissionDeniedError'
          ? 'Microphone permission blocked. Open Site Settings (lock icon in address bar), allow Microphone, and try again.'
          : errName === 'NotFoundError' || errName === 'DevicesNotFoundError'
            ? 'No microphone found on this device. Connect/enable a mic or attach a WhatsApp audio file using 📎.'
            : errName === 'NotReadableError' || errName === 'TrackStartError'
              ? 'Microphone is busy in another app (like a call or WhatsApp). Close that app and try again.'
              : 'Could not access microphone. Open this link in Chrome/Safari over HTTPS and allow mic access.';
      setVoiceError(msg);
      onToast(msg, 'error');
    }
  };

  const togglePauseClip = () => {
    const mr = mediaRecorderRef.current;
    if (!mr) return;
    if (mr.state === 'recording') {
      mr.pause();
      clipAccumMsRef.current += Date.now() - clipResumeMsRef.current;
      clipResumeMsRef.current = 0;
      setIsClipPaused(true);
    } else if (mr.state === 'paused') {
      mr.resume();
      clipResumeMsRef.current = Date.now();
      setIsClipPaused(false);
    }
  };

  const stopClipRecording = (cancel: boolean) => {
    clipCancelRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      setIsRecordingClip(false);
      setIsClipPaused(false);
    }
  };

  const handleMicButtonClick = () => {
    // When Gemini AI key is ready, record a REAL playable WhatsApp voice note
    // (works across iPhone Safari, Android Chrome, Edge, Firefox & handles Malayalam dialects + Manglish!)
    if (aiAvailable) {
      startClipRecording();
    } else {
      startLiveDictation();
    }
  };

  const handleAudioFile = (file: File | undefined) => {
    if (!file) return;
    if (
      !file.type.startsWith('audio/') &&
      !/\.(ogg|opus|mp3|wav|m4a|webm|aac|flac|mp4|3gp|amr)$/i.test(file.name)
    ) {
      onToast('Please pick a WhatsApp voice/audio file (.ogg, .opus, .m4a, .mp3, .wav, .webm).', 'error');
      return;
    }
    if (file.size > 18 * 1024 * 1024) {
      onToast('Audio file too large (max 18 MB).', 'error');
      return;
    }
    if (attachedAudio?.url) URL.revokeObjectURL(attachedAudio.url);
    setAttachedAudio({ blob: file, name: file.name, url: URL.createObjectURL(file) });
  };

  const handleSend = async () => {
    if (isSending) return;
    const text = composerText.trim();
    if (!text && !attachedAudio) return;

    if (attachedAudio) {
      const audioToSend = attachedAudio;
      setAttachedAudio(null);
      setComposerText('');
      await onSendMessage({
        text,
        kind: 'audio',
        audioBlob: audioToSend.blob,
        audioName: audioToSend.name,
      });
      return;
    }

    setComposerText('');
    await onSendMessage({ text, kind: 'text' });
  };

  const commitTitle = () => {
    setEditingTitle(false);
    const cleaned = titleDraft.trim();
    if (cleaned && cleaned !== conversation.title) {
      onRenameEvent(cleaned);
    } else {
      setTitleDraft(conversation.title);
    }
  };

  const renderMessageBubble = (msg: ChatMessage) => {
    if (msg.kind === 'system') {
      return (
        <div key={msg.id} className="my-2 flex justify-center">
          <div className="max-w-[88%] rounded-xl border border-[#DFCDAE] bg-[#FFF8E7]/95 px-3.5 py-2 text-center text-[11.5px] leading-relaxed text-[#5C452F] shadow-sm">
            {msg.text}
          </div>
        </div>
      );
    }

    if (msg.role === 'user') {
      const sessionUrl = sessionAudioUrls[msg.id];
      const showVoiceBubble = msg.kind === 'voice' || msg.kind === 'audio' || msg.hasAudioClip;
      return (
        <div key={msg.id} className="flex justify-end">
          <div className="wa-bubble-out relative max-w-[86%] rounded-2xl rounded-tr-sm px-3 py-2 text-[#111B21]">
            {showVoiceBubble && (
              <VoiceNoteBubble
                messageId={msg.id}
                sessionUrl={sessionUrl}
                hasStoredClip={msg.hasAudioClip}
                durationHintSec={msg.audioDurationSec}
                label={
                  msg.audioName
                    ? msg.audioName
                    : msg.kind === 'voice'
                      ? `Malayalam Voice${msg.audioDurationSec ? ` · ${formatDuration(msg.audioDurationSec)}` : ''}`
                      : undefined
                }
              />
            )}

            {msg.text && (
              <p className="font-ml-text whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[#14201A]">
                {msg.text}
              </p>
            )}

            <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#567461]">
              <span>{formatChatTime(msg.timestamp)}</span>
              <CheckCheck className="h-3.5 w-3.5 text-[#2E8FC7]" />
            </div>
          </div>
        </div>
      );
    }

    // BOT reply bubble (Quotation Update Card)
    const c = msg.changes;
    const hasMetaChanges = Boolean(
      c?.clientName || c?.event || c?.eventDate || c?.venue || c?.guestCount
    );
    const hasListChanges = Boolean(
      c?.clearedMenu ||
        c?.addedItems?.length ||
        c?.updatedItems?.length ||
        c?.removedItems?.length ||
        c?.termsAdded?.length
    );

    return (
      <div key={msg.id} className="flex justify-start">
        <div
          className={`wa-bubble-in relative max-w-[90%] rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-[#1E1A18] ${
            msg.undone ? 'opacity-65' : ''
          }`}
        >
          <div className="mb-1 flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold text-[#3D0D0D]">
              Food Court Assistant
              {msg.undone && <span className="ml-1.5 text-[#9B723E]">(Undone)</span>}
            </span>
            {msg.engine && (
              <span className="rounded bg-[#F4ECDF] px-1.5 py-[1px] text-[9.5px] font-semibold text-[#7B5A3A]">
                {msg.engine === 'local' ? 'Local ML' : 'Gemini AI'}
              </span>
            )}
          </div>

          <p className="font-ml-text text-[12.5px] font-semibold text-[#1B1F1D]">{msg.text}</p>

          {c && (hasMetaChanges || hasListChanges) && (
            <div className="mt-2 space-y-1.5 rounded-xl border border-[#ECE4D6] bg-[#FAF7F1] p-2.5 text-[11.5px]">
              {hasMetaChanges && (
                <div className="flex flex-wrap gap-1.5">
                  {c.clientName && (
                    <span className="font-ml-text rounded-md bg-white px-2 py-0.5 ring-1 ring-[#E2D6C5]">
                      Client: <strong>{c.clientName}</strong>
                    </span>
                  )}
                  {c.event && (
                    <span className="font-ml-text rounded-md bg-white px-2 py-0.5 ring-1 ring-[#E2D6C5]">
                      Event: <strong>{c.event}</strong>
                    </span>
                  )}
                  {c.eventDate && (
                    <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-[#E2D6C5]">
                      Date: <strong>{c.eventDate}</strong>
                    </span>
                  )}
                  {c.venue && (
                    <span className="font-ml-text rounded-md bg-white px-2 py-0.5 ring-1 ring-[#E2D6C5]">
                      Venue: <strong>{c.venue}</strong>
                    </span>
                  )}
                  {c.guestCount && (
                    <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-[#E2D6C5]">
                      Guests: <strong>{c.guestCount}</strong>
                    </span>
                  )}
                </div>
              )}

              {c.clearedMenu && (
                <div className="text-[11px] font-medium text-[#8E2A2A]">Cleared previous menu items</div>
              )}

              {c.addedItems && c.addedItems.length > 0 && (
                <ul className="space-y-0.5">
                  {c.addedItems.slice(0, 10).map((it, idx) => (
                    <li key={idx} className="font-ml-text flex items-baseline justify-between gap-2">
                      <span className="text-[#166534]">
                        + {it.name}
                        {it.qty && it.rate ? (
                          <span className="ml-1 text-[10px] text-[#5C7A65]">
                            ({it.qty}×₹{formatINRPlain(it.rate)})
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-[#221614]">
                        {it.price !== null ? formatINR(it.price) : ''}
                      </span>
                    </li>
                  ))}
                  {c.addedItems.length > 10 && (
                    <li className="pt-0.5 text-[10.5px] font-medium text-[#7B5A3A]">
                      …and {c.addedItems.length - 10} more items on the Quotation Sheet
                    </li>
                  )}
                </ul>
              )}

              {c.updatedItems && c.updatedItems.length > 0 && (
                <ul className="space-y-0.5">
                  {c.updatedItems.map((it, idx) => (
                    <li key={idx} className="font-ml-text flex items-baseline justify-between gap-2">
                      <span className="text-[#8A5A13]">↻ {it.name}</span>
                      <span className="shrink-0 text-[11px] tabular-nums">
                        <span className="text-[#998672] line-through">
                          {it.oldPrice !== null ? `₹${formatINRPlain(it.oldPrice)}` : '-'}
                        </span>{' '}
                        → <strong className="text-[#3D0D0D]">{it.newPrice !== null ? `₹${formatINRPlain(it.newPrice)}` : '-'}</strong>
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {c.removedItems && c.removedItems.length > 0 && (
                <div className="font-ml-text text-[11px] text-[#8E2A2A]">
                  − Removed: {c.removedItems.join(', ')}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#E6DAC7] pt-1.5 text-[12px] font-bold text-[#3D0D0D]">
                <span>Total ({c.itemCount} items)</span>
                <span className="tabular-nums">{c.totalAfter > 0 ? formatINR(c.totalAfter) : '-'}</span>
              </div>
            </div>
          )}

          {/* Quick action buttons inside bot reply */}
          {c && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenSheet}
                className="inline-flex items-center gap-1 rounded-full border border-[#DFCDAE] bg-[#FBF6EC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#3D0D0D] hover:bg-[#EFE3CE]"
              >
                <Eye className="h-3 w-3" />
                View Sheet
              </button>
              <button
                type="button"
                onClick={onExportPng}
                className="inline-flex items-center gap-1 rounded-full border border-[#DFCDAE] bg-[#FBF6EC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#3D0D0D] hover:bg-[#EFE3CE]"
              >
                <Download className="h-3 w-3" />
                PNG
              </button>
              {msg.undoSnapshot && !msg.undone && (
                <button
                  type="button"
                  onClick={() => onUndoMessage(msg.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E5C9C9] bg-[#FEF3F3] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#8E2A2A] hover:bg-[#FDE2E2]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Undo
                </button>
              )}
            </div>
          )}

          <div className="mt-1 text-right text-[10px] text-[#7D7165]">
            {formatChatTime(msg.timestamp)}
          </div>
        </div>
      </div>
    );
  };

  // Group messages by day divider
  let lastDay = '';

  return (
    <div
      className={`flex h-full flex-col ${isDragOver ? 'ring-2 ring-inset ring-[#1E7A50]' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        handleAudioFile(e.dataTransfer.files[0]);
      }}
    >
      {/* CHAT HEADER (Event Name, Event Date picker, Language, AI status) */}
      <div className="border-b border-[#E0D4C1] bg-[#F7F2E9] px-2.5 py-2 sm:px-3">
        <div className="flex items-center gap-2">
          {showBackButton && (
            <button
              type="button"
              onClick={onBack}
              className="shrink-0 rounded-lg p-1 text-[#3D0D0D] hover:bg-[#EAE0CE] lg:hidden"
              aria-label="Back to event chats"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div
            className="font-ml-text flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#FCF7EE]"
            style={{ backgroundColor: getAvatarColor(conversation.id + conversation.title) }}
          >
            {getAvatarInitials(conversation.title)}
          </div>

          <div className="min-w-0 flex-1">
            {editingTitle && canEditEventMeta ? (
              <input
                autoFocus
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTitle();
                  if (e.key === 'Escape') {
                    setTitleDraft(conversation.title);
                    setEditingTitle(false);
                  }
                }}
                className="font-ml-text w-full max-w-[260px] rounded border border-[#1E7A50] bg-white px-2 py-0.5 text-[13.5px] font-bold text-[#221614] outline-none"
              />
            ) : canEditEventMeta ? (
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                title="Click to rename this event"
                className="group flex max-w-full items-center gap-1.5 text-left"
              >
                <span className="font-ml-text truncate text-[13.5px] font-bold text-[#221614] sm:text-[14px]">
                  {conversation.title}
                </span>
                <Pencil className="h-3 w-3 shrink-0 text-[#8C7055] opacity-60 transition group-hover:opacity-100" />
              </button>
            ) : (
              <div className="font-ml-text truncate text-[13.5px] font-bold text-[#221614] sm:text-[14px]">
                {conversation.title}
              </div>
            )}

            {/* Single compact metadata line on mobile & desktop */}
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5C4A3A]">
              <label
                className={`inline-flex shrink-0 items-center gap-1 rounded bg-white/85 px-1.5 py-[1px] ring-1 ring-[#DDD0BC] ${
                  canEditEventMeta ? 'cursor-pointer hover:ring-[#1E7A50]' : ''
                }`}
                title={canEditEventMeta ? 'Change event date' : 'Event date'}
              >
                <CalendarDays className="h-3 w-3 shrink-0 text-[#1E7A50]" />
                <input
                  type="date"
                  disabled={!canEditEventMeta}
                  value={conversation.eventDate}
                  onChange={(e) => onChangeEventDate(e.target.value)}
                  className="w-[96px] bg-transparent text-[10.5px] font-semibold text-[#2B1B17] focus:outline-none disabled:opacity-90 sm:w-auto"
                />
              </label>
              {canViewPayments ? (
                <button
                  type="button"
                  onClick={onOpenPayments}
                  title="Update booking status, advance paid, balance due & receipt"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-[1px] text-[10px] font-bold transition hover:brightness-95"
                  style={{
                    backgroundColor: statusMeta.badgeBg,
                    color: statusMeta.badgeText,
                    border: `1px solid ${statusMeta.badgeBorder}`,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: statusMeta.dotColor }}
                  />
                  {statusMeta.shortLabel}
                </button>
              ) : (
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-[1px] text-[10px] font-bold"
                  style={{
                    backgroundColor: statusMeta.badgeBg,
                    color: statusMeta.badgeText,
                    border: `1px solid ${statusMeta.badgeBorder}`,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: statusMeta.dotColor }}
                  />
                  {statusMeta.shortLabel}
                </span>
              )}
              <span className="shrink-0 font-bold tabular-nums text-[#3D0D0D]">
                {showTotal ? formatINR(total) : '₹ 0'}
              </span>
              {canViewPayments && paidAmount > 0 && (
                <button
                  type="button"
                  onClick={onOpenPayments}
                  title="Open payment tracker & receipts"
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-[1px] text-[10px] font-bold tabular-nums transition hover:brightness-95 ${
                    total > 0 && balanceDue === 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  <Wallet className="h-2.5 w-2.5" />
                  {total > 0 && balanceDue === 0 ? 'Paid ✓' : `Due ₹${formatINRPlain(balanceDue)}`}
                </button>
              )}
            </div>
          </div>

          {/* Right Controls: Output language + AI indicator */}
          <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
            <select
              value={settings.outputLanguage}
              aria-label="Menu output language"
              onChange={(e) => onChangeMenuLanguage(e.target.value as OutputLanguage)}
              className="rounded-lg border border-[#D4BD98] bg-white px-2 py-1 text-[11px] font-semibold text-[#3D0D0D] focus:border-[#1E7A50] focus:outline-none"
            >
              <option value="en">EN Menu</option>
              <option value="ml">മലയാളം</option>
              <option value="both">EN + ML</option>
            </select>
            {canManageSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title={aiAvailable ? 'Gemini AI active' : 'Add Gemini API key for WhatsApp audio notes'}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition ${
                  aiAvailable
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-[#D4BD98] bg-white text-[#5C452F] hover:bg-[#EFE5D4]'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>{aiAvailable ? 'AI' : 'Key'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* CHAT THREAD BODY */}
      <div className="wa-chat-bg flex-1 space-y-2.5 overflow-y-auto px-3 py-3 sm:px-4">
        {conversation.messages.map((msg) => {
          const day = formatChatDayDivider(msg.timestamp);
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={msg.id} className="space-y-2.5">
              {showDay && (
                <div className="my-1 flex justify-center">
                  <span className="rounded-lg bg-white/90 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#5E5245] shadow-sm">
                    {day}
                  </span>
                </div>
              )}
              {renderMessageBubble(msg)}
            </div>
          );
        })}

        {/* Quick starter chips for a fresh event chat */}
        {conversation.quotation.items.length === 0 && (
          <div className="mx-auto my-3 max-w-[92%] rounded-2xl border border-[#DFCDAE] bg-white/85 p-3 shadow-sm">
            <div className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#7B5A3A]">
              Try Malayalam, English, or Mixed (ML + EN):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  disabled={isSending}
                  onClick={() => onSendMessage({ text: sample.text, kind: 'text' })}
                  className="font-ml-text rounded-full border border-[#BBDAC1] bg-[#EDF9EE] px-2.5 py-1 text-[11.5px] font-medium text-[#145534] transition hover:bg-[#D9FDD3]"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Thinking indicator bubble */}
        {isSending && (
          <div className="flex justify-start">
            <div className="wa-bubble-in inline-flex items-center gap-2 rounded-2xl rounded-tl-sm px-3.5 py-2 text-xs font-medium text-[#5A4230]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1E7A50]" />
              Updating quotation...
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* ATTACHED AUDIO PREVIEW */}
      {attachedAudio && (
        <div className="flex items-center gap-2 border-t border-[#DED2C0] bg-[#FAF4E8] px-3 py-2">
          <div className="min-w-0 flex-1">
            <VoiceNoteBubble
              messageId="attached-preview"
              sessionUrl={attachedAudio.url}
              label={attachedAudio.name}
              compact
            />
          </div>
          <button
            type="button"
            onClick={() => {
              URL.revokeObjectURL(attachedAudio.url);
              setAttachedAudio(null);
            }}
            aria-label="Remove attached audio"
            className="rounded-lg p-1 text-[#7B5A3A] hover:bg-[#EAE0CE]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* INLINE VOICE ERROR / DIAGNOSTIC BANNER */}
      {voiceError && (
        <div
          role="alert"
          className="flex items-start gap-2 border-t border-[#E6C5B0] bg-[#FFF5ED] px-3 py-2 text-[11.5px] leading-snug text-[#7C2D12]"
        >
          <span className="flex-1">{voiceError}</span>
          {canManageSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="shrink-0 rounded-md bg-[#3D0D0D] px-2 py-0.5 text-[10.5px] font-semibold text-[#FCF7EE] hover:bg-[#541515]"
            >
              AI Settings
            </button>
          )}
          <button
            type="button"
            onClick={() => setVoiceError('')}
            aria-label="Dismiss voice notice"
            className="shrink-0 rounded p-0.5 text-[#7C2D12] hover:bg-[#F5E0D0]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* LIVE INTERIM TRANSCRIPT PREVIEW (while dictating) */}
      {(isDictating || isRecordingClip) && (dictateInterim || composerText) && (
        <div className="font-ml-text border-t border-[#C9E3CD] bg-[#EEF9EF] px-3.5 py-1.5 text-xs text-[#154A2F]">
          <span className="font-medium">{composerText}</span>{' '}
          <span className="italic opacity-75">{dictateInterim}</span>
        </div>
      )}

      {/* WHATSAPP-STYLE COMPOSER BAR */}
      <div className="border-t border-[#DFD4C4] bg-[#F0EAE0] px-2.5 pb-2 pt-1.5">
        {/* Compact mobile strip: Voice language toggle + Menu output language (frees full composer width!) */}
        {!isDictating && !isRecordingClip && (
          <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5 sm:hidden">
            <div
              className="inline-flex shrink-0 overflow-hidden rounded-full border border-[#D9CCB8] bg-white p-[1px]"
              role="group"
              aria-label="Voice dictation language"
            >
              <button
                type="button"
                onClick={() => setSpeechLang('ml-IN')}
                title="Dictate in Malayalam (ml-IN)"
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                  speechLang === 'ml-IN'
                    ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                    : 'text-[#6B5644] hover:text-[#3D0D0D]'
                }`}
              >
                മലയാളം
              </button>
              <button
                type="button"
                onClick={() => setSpeechLang('en-IN')}
                title="Dictate in English (en-IN)"
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                  speechLang === 'en-IN'
                    ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                    : 'text-[#6B5644] hover:text-[#3D0D0D]'
                }`}
              >
                EN
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={settings.outputLanguage}
                aria-label="Menu output language"
                onChange={(e) => onChangeMenuLanguage(e.target.value as OutputLanguage)}
                className="rounded-full border border-[#D9CCB8] bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-[#3D0D0D] focus:border-[#1E7A50] focus:outline-none"
              >
                <option value="en">EN Menu</option>
                <option value="ml">മലയാളം</option>
                <option value="both">EN + ML</option>
              </select>
              {canManageSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="AI settings"
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    aiAvailable
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-[#D9CCB8] bg-white text-[#5C452F]'
                  }`}
                >
                  <SlidersHorizontal className="h-2.5 w-2.5" />
                  {aiAvailable ? 'AI' : 'Key'}
                </button>
              )}
            </div>
          </div>
        )}

        {isDictating ? (
          <div className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 shadow-sm ring-1 ring-[#BBDAC1]">
            <button
              type="button"
              onClick={cancelDictation}
              className="rounded-full p-1.5 text-[#A02626] hover:bg-[#FDECEC]"
              aria-label="Cancel voice recording"
              title="Cancel"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <div className="flex flex-1 items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#C62828]" />
              <span className="text-xs font-bold tabular-nums text-[#2B1B17]">
                {formatDuration(dictateSec)}
              </span>
              <div className="flex h-4 items-end gap-0.5">
                {[0, 0.14, 0.28, 0.08, 0.22, 0.35, 0.18].map((d, i) => (
                  <span
                    key={i}
                    className="wave-bar h-full w-1 rounded-full bg-[#1E7A50]"
                    style={{ animationDelay: `${d}s` }}
                  />
                ))}
              </div>
              <span className="truncate text-[11px] font-medium text-[#5C4A3A]">
                {speechLang === 'ml-IN' ? 'Listening (മലയാളം)...' : 'Listening (EN)...'}
              </span>
            </div>
            <button
              type="button"
              onClick={finishAndSendDictation}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1E7A50] text-white shadow-sm hover:bg-[#176340]"
              aria-label="Send voice message"
              title="Send Voice"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        ) : isRecordingClip ? (
          <div className="flex items-center gap-2 rounded-full bg-white px-2.5 py-1.5 shadow-sm ring-1 ring-[#BBDAC1]">
            <button
              type="button"
              onClick={() => stopClipRecording(true)}
              className="rounded-full p-1.5 text-[#A02626] hover:bg-[#FDECEC]"
              aria-label="Delete voice note"
              title="Delete voice note"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  isClipPaused ? 'bg-amber-500' : 'animate-pulse bg-[#C62828]'
                }`}
              />
              <span className="shrink-0 text-xs font-bold tabular-nums text-[#2B1B17]">
                {formatDuration(clipSec)}
              </span>
              {!isClipPaused ? (
                <div className="flex h-4 items-end gap-0.5">
                  {[0, 0.14, 0.28, 0.08, 0.22, 0.35, 0.18].map((d, i) => (
                    <span
                      key={i}
                      className="wave-bar h-full w-1 rounded-full bg-[#1E7A50]"
                      style={{ animationDelay: `${d}s` }}
                    />
                  ))}
                </div>
              ) : (
                <span className="truncate text-[11px] font-semibold text-amber-700">Paused</span>
              )}
            </div>
            <button
              type="button"
              onClick={togglePauseClip}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D4BD98] bg-[#FAF4EA] text-[#3D0D0D] hover:bg-[#EFE2CE]"
              aria-label={isClipPaused ? 'Resume recording' : 'Pause recording'}
              title={isClipPaused ? 'Resume' : 'Pause'}
            >
              {isClipPaused ? (
                <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
              ) : (
                <Pause className="h-3.5 w-3.5 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => stopClipRecording(false)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1E7A50] text-white shadow-sm hover:bg-[#176340]"
              aria-label="Send voice message"
              title="Send Voice Message"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-end gap-1.5">
            {/* Attach WhatsApp audio */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach WhatsApp voice note (.ogg, .opus, .m4a, .mp3, .wav, .3gp, .amr)"
              aria-label="Attach voice note"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#54656F] transition hover:bg-[#E2DBD0]"
            >
              <Paperclip className="h-5 w-5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.ogg,.opus,.m4a,.mp3,.wav,.webm,.aac,.3gp,.amr"
              className="hidden"
              onChange={(e) => {
                handleAudioFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {/* Optional Quick Live Dictation shortcut when Gemini voice note mode is active */}
            {aiAvailable && Boolean(getSpeechRecognitionCtor()) && (
              <button
                type="button"
                onClick={startLiveDictation}
                title="Live text dictation (free Chrome/Edge)"
                aria-label="Live text dictation"
                className="flex h-10 w-9 shrink-0 items-center justify-center rounded-full text-[#7B5A3A] transition hover:bg-[#E2DBD0]"
              >
                <Radio className="h-4 w-4" />
              </button>
            )}

            {/* Pill text box — full width on mobile, with inline ML/EN switcher on desktop */}
            <div className="flex min-w-0 flex-1 items-end gap-1 rounded-3xl bg-white py-2 pl-3.5 pr-2 shadow-sm sm:py-1.5 sm:pr-1.5">
              <textarea
                ref={textareaRef}
                rows={1}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  attachedAudio
                    ? 'Add hint or tap Send...'
                    : speechLang === 'ml-IN'
                      ? 'മലയാളം / EN ടൈപ്പ് ചെയ്യൂ...'
                      : 'Speak or type menu & price...'
                }
                className="font-ml-text max-h-24 min-h-[24px] flex-1 resize-none overflow-y-auto bg-transparent text-[13px] leading-[22px] text-[#111B21] placeholder:truncate placeholder:text-[#8696A0] focus:outline-none"
              />
              <div
                className="hidden shrink-0 overflow-hidden rounded-full border border-[#DFD4C4] bg-[#F5EFE5] p-[1px] sm:inline-flex"
                role="group"
                aria-label="Voice dictation language"
              >
                <button
                  type="button"
                  onClick={() => setSpeechLang('ml-IN')}
                  title="Dictate in Malayalam (ml-IN)"
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                    speechLang === 'ml-IN'
                      ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                      : 'text-[#6B5644] hover:text-[#3D0D0D]'
                  }`}
                >
                  മലയാളം
                </button>
                <button
                  type="button"
                  onClick={() => setSpeechLang('en-IN')}
                  title="Dictate in English (en-IN)"
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                    speechLang === 'en-IN'
                      ? 'bg-[#3D0D0D] text-[#FCF7EE]'
                      : 'text-[#6B5644] hover:text-[#3D0D0D]'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            {/* Dynamic WhatsApp Send / Mic button */}
            {composerText.trim() || attachedAudio ? (
              <button
                type="button"
                disabled={isSending}
                onClick={handleSend}
                aria-label="Send message"
                title="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1E7A50] text-white shadow-md transition hover:bg-[#176340] active:scale-95 disabled:opacity-60"
              >
                {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            ) : (
              <button
                type="button"
                disabled={isSending}
                onClick={handleMicButtonClick}
                aria-label={
                  aiAvailable
                    ? 'Record WhatsApp voice message'
                    : speechLang === 'ml-IN'
                      ? 'Record Malayalam voice message'
                      : 'Record English voice message'
                }
                title={
                  aiAvailable
                    ? 'Record WhatsApp voice message (AI transcription)'
                    : speechLang === 'ml-IN'
                      ? 'Speak in Malayalam'
                      : 'Speak in English (India)'
                }
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1E7A50] text-white shadow-md transition hover:bg-[#176340] active:scale-95 disabled:opacity-60"
              >
                <Mic className="h-5 w-5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
