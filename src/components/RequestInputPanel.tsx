import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Calendar, FileText, Mic, Square, Upload } from 'lucide-react';
import {
  EXAMPLE_REQUEST,
  MAX_AUDIO_SECONDS,
  MAX_FILE_BYTES,
  MAX_TEXT_LENGTH,
  type RateLimitInfo,
  type SupportedLanguage,
  type TranscribeResponse,
} from '../types';
import { formatFileSize, formatTimer } from '../utils/briefFormatters';

type InputTab = 'text' | 'voice' | 'upload';

interface RequestInputPanelProps {
  consentAccepted: boolean;
  text: string;
  onTextChange: (value: string) => void;
  language: SupportedLanguage;
  onLanguageChange: (value: SupportedLanguage) => void;
  onAnalyze: () => void;
  onClear: () => void;
  onOpenDeadlineReply: () => void;
  isAnalyzing: boolean;
  analysisError: string;
  rateLimit: RateLimitInfo | null;
  onRateLimitUpdate: (info: RateLimitInfo) => void;
}

const ALLOWED_EXTENSIONS = new Set(['.txt', '.mp3', '.wav', '.m4a']);
const ALLOWED_AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.m4a']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  '',
]);

function pickSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

export function RequestInputPanel({
  consentAccepted,
  text,
  onTextChange,
  language,
  onLanguageChange,
  onAnalyze,
  onClear,
  onOpenDeadlineReply,
  isAnalyzing,
  analysisError,
  rateLimit,
  onRateLimitUpdate,
}: RequestInputPanelProps) {
  const [activeTab, setActiveTab] = useState<InputTab>('text');
  const [inputNotice, setInputNotice] = useState('');
  const [inputError, setInputError] = useState('');

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribingLabel, setTranscribingLabel] = useState('');

  // File upload state
  const [selectedFileInfo, setSelectedFileInfo] = useState<{ name: string; size: number } | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stopTriggeredRef = useRef(false);

  const charCount = text.length;
  const isTooLong = charCount > MAX_TEXT_LENGTH;
  const isEmpty = text.trim().length === 0;
  const busy = isAnalyzing || isTranscribing || isRecording;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore teardown errors.
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  function stopTracksAndTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }

  async function uploadAudioForTranscription(blob: Blob, filename: string, source: 'recording' | 'upload') {
    if (blob.size === 0) {
      setInputError('No audio was captured. Please try again or type your request.');
      return;
    }
    if (blob.size > MAX_FILE_BYTES) {
      setInputError('Audio exceeds the 5 MB limit. Please upload or record a shorter clip.');
      return;
    }

    setInputError('');
    setInputNotice('');
    setIsTranscribing(true);
    setTranscribingLabel(source === 'recording' ? 'Transcribing recording...' : 'Transcribing audio file...');

    try {
      const formData = new FormData();
      formData.append('audio', blob, filename);
      formData.append('consent', consentAccepted ? 'true' : 'false');
      formData.append('source', source);
      formData.append('language', language);

      const response = await fetch('/api/transcribe', {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | (Partial<TranscribeResponse> & { error?: string })
        | null;

      if (payload?.rateLimit) {
        onRateLimitUpdate(payload.rateLimit);
      }

      if (!response.ok) {
        setInputError(
          payload?.error ||
            'Audio transcription failed. Any existing text has been kept — please try again.'
        );
        return;
      }

      if (!payload?.transcript) {
        setInputError('No clear speech was found in that audio. Any existing text has been kept.');
        return;
      }

      onTextChange(payload.transcript);
      if (payload.warnings && payload.warnings.length > 0) {
        setInputNotice(payload.warnings.join(' '));
      } else {
        setInputNotice('Transcript ready below. Review and edit it before analysing.');
      }
    } catch {
      setInputError('Network error while transcribing audio. Please check your connection and try again.');
    } finally {
      setIsTranscribing(false);
      setTranscribingLabel('');
    }
  }

  async function startRecording() {
    if (!consentAccepted || busy) return;
    setInputError('');
    setInputNotice('');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setInputError(
        'Voice recording is not supported in this browser. Please upload an mp3, wav, or m4a file or paste your text.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = pickSupportedRecorderMime();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      stopTriggeredRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
        const ext = mimeType.includes('mp4') ? '.m4a' : mimeType.includes('ogg') ? '.ogg' : '.webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        stopTracksAndTimer();
        setIsRecording(false);
        setElapsedSec(0);
        void uploadAudioForTranscription(blob, `voice-note${ext}`, 'recording');
      };

      recorder.onerror = () => {
        stopTracksAndTimer();
        setIsRecording(false);
        setElapsedSec(0);
        setInputError('Recording stopped unexpectedly. Please try again or type your request.');
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setElapsedSec(0);

      let seconds = 0;
      timerRef.current = setInterval(() => {
        seconds += 1;
        setElapsedSec(seconds);
        if (seconds >= MAX_AUDIO_SECONDS && !stopTriggeredRef.current) {
          stopTriggeredRef.current = true;
          if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
          }
        }
      }, 1000);
    } catch (err) {
      stopTracksAndTimer();
      setIsRecording(false);
      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        setInputError(
          'Microphone access was denied. Allow microphone access in your browser settings, or paste/upload your request instead.'
        );
      } else if (err instanceof DOMException && err.name === 'NotFoundError') {
        setInputError('No microphone was found on this device. Please paste text or upload an audio file.');
      } else {
        setInputError('Could not start microphone recording. Please paste text or upload an audio file.');
      }
    }
  }

  function stopRecording() {
    if (!isRecording || stopTriggeredRef.current) return;
    stopTriggeredRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }

  async function processUploadedFile(file: File) {
    if (!consentAccepted || busy) return;
    setInputError('');
    setInputNotice('');
    setSelectedFileInfo(null);

    const lowerName = file.name.toLowerCase();
    const dotIdx = lowerName.lastIndexOf('.');
    const ext = dotIdx >= 0 ? lowerName.slice(dotIdx) : '';

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      setInputError('Unsupported file type. Please upload a .txt, .mp3, .wav, or .m4a file.');
      return;
    }

    if (file.size === 0) {
      setInputError('This file is empty. Please choose a file with content.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setInputError(
        `File is ${formatFileSize(file.size)}, which exceeds the 5 MB limit. Please upload a smaller file.`
      );
      return;
    }

    setSelectedFileInfo({ name: file.name, size: file.size });

    if (ext === '.txt') {
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        // Reject likely binary content (null bytes).
        if (bytes.includes(0)) {
          setInputError('This .txt file appears to contain binary data rather than plain text.');
          return;
        }
        const decoder = new TextDecoder('utf-8', { fatal: false });
        const content = decoder.decode(bytes).replace(/\r\n/g, '\n');
        if (!content.trim()) {
          setInputError('This .txt file contains no readable text.');
          return;
        }
        onTextChange(content);
        if (content.length > MAX_TEXT_LENGTH) {
          setInputNotice(
            `Extracted ${content.length.toLocaleString()} characters. Please trim to ${MAX_TEXT_LENGTH.toLocaleString()} characters before analysing.`
          );
        } else {
          setInputNotice('Text extracted below. Review and edit it before analysing.');
        }
      } catch {
        setInputError('Could not read this .txt file. Please paste the text directly.');
      }
      return;
    }

    if (ALLOWED_AUDIO_EXTENSIONS.has(ext)) {
      const baseMime = (file.type || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_AUDIO_MIMES.has(baseMime) && baseMime !== 'application/octet-stream') {
        setInputError('This file does not appear to be a valid mp3, wav, or m4a audio file.');
        return;
      }
      await uploadAudioForTranscription(file, file.name, 'upload');
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void processUploadedFile(file);
    }
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragActive(false);
    if (!consentAccepted || busy) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processUploadedFile(file);
    }
  }

  function handleTryExample() {
    setInputError('');
    setInputNotice('Example loaded. Review the text and click Analyse request.');
    setActiveTab('text');
    onTextChange(EXAMPLE_REQUEST);
  }

  const progressPct = Math.min(100, (elapsedSec / MAX_AUDIO_SECONDS) * 100);

  return (
    <section className="border border-navy bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4 sm:px-6">
        <h2 className="text-xl font-semibold text-navy">
          01. Client request
        </h2>
        <button
          type="button"
          onClick={handleTryExample}
          disabled={!consentAccepted || busy}
          className="border border-navy bg-surface px-3.5 py-2 text-sm font-medium text-navy transition-colors hover:bg-surface-muted disabled:border-rule disabled:text-slate-ink/60 whitespace-nowrap shrink-0 min-h-[40px]"
        >
          Try example
        </button>
      </div>

      {/* Input mode tabs */}
      <div
        role="tablist"
        aria-label="Choose how to enter the client request"
        className="grid grid-cols-3 border-b border-rule bg-surface-muted"
      >
        {(
          [
            { id: 'text', label: 'Paste text', icon: FileText },
            { id: 'voice', label: 'Record voice', icon: Mic },
            { id: 'upload', label: 'Upload file', icon: Upload },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={isRecording || isTranscribing}
              onClick={() => {
                setActiveTab(id);
                setInputError('');
              }}
              className={`flex min-h-[48px] items-center justify-center gap-2 border-r border-rule px-3 py-2.5 text-sm font-medium transition-colors last:border-r-0 whitespace-nowrap ${
                isActive
                  ? 'bg-surface text-navy border-b-2 border-b-teal -mb-px'
                  : 'bg-surface-muted text-slate-ink hover:bg-paper hover:text-navy'
              } disabled:opacity-60`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="p-5 sm:p-6">
        {!consentAccepted ? (
          <div className="mb-5 border border-unclear-rule bg-unclear-tint px-4 py-3 text-sm text-unclear-ink">
            Accept the consent notice above to continue.
          </div>
        ) : null}

        {/* Voice tab panel */}
        {activeTab === 'voice' ? (
          <div className="mb-6 border border-rule bg-paper p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-base font-semibold text-navy">
                Voice note (max 60s)
              </p>
              <p className="text-base font-semibold text-navy tabular-nums whitespace-nowrap shrink-0">
                {formatTimer(elapsedSec)} / {formatTimer(MAX_AUDIO_SECONDS)}
              </p>
            </div>

            <div className="mt-4 h-1.5 w-full bg-rule" aria-hidden="true">
              <div
                className="h-full bg-teal transition-[width] duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  disabled={!consentAccepted || busy}
                  className="inline-flex min-h-[44px] items-center gap-2 border border-navy bg-navy px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-hover disabled:border-rule disabled:bg-surface-muted disabled:text-slate-ink whitespace-nowrap shrink-0"
                >
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  <span>{isTranscribing ? transcribingLabel : 'Start recording'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex min-h-[44px] items-center gap-2 border border-missing-ink bg-missing-ink px-5 py-2 text-sm font-medium text-white transition-colors hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  <span>Stop and transcribe</span>
                </button>
              )}

              {isRecording ? (
                <span className="text-sm font-medium text-navy" role="status">
                  Recording in progress
                </span>
              ) : isTranscribing ? (
                <span className="text-sm font-medium text-teal" role="status">
                  {transcribingLabel}
                </span>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Upload tab panel */}
        {activeTab === 'upload' ? (
          <div className="mb-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (consentAccepted && !busy) setIsDragActive(true);
              }}
              onDragLeave={() => setIsDragActive(false)}
              onDrop={handleDrop}
              className={`border border-dashed p-6 text-center transition-colors ${
                isDragActive
                  ? 'border-teal bg-teal-tint'
                  : 'border-navy/40 bg-paper'
              }`}
            >
              <Upload className="mx-auto h-6 w-6 text-navy" aria-hidden="true" />
              <p className="mt-3 text-base font-medium text-navy">
                .txt, .mp3, .wav, or .m4a (max 5 MB)
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.mp3,.wav,.m4a,text/plain,audio/mpeg,audio/wav,audio/mp4,audio/x-m4a"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Choose a text or audio file"
                disabled={!consentAccepted || busy}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={!consentAccepted || busy}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 border border-navy bg-surface px-5 py-2 text-sm font-medium text-navy transition-colors hover:bg-surface-muted disabled:border-rule disabled:text-slate-ink/60 whitespace-nowrap shrink-0"
              >
                {isTranscribing ? transcribingLabel : 'Choose file'}
              </button>

              {selectedFileInfo ? (
                <p className="mt-3 text-sm text-slate-ink tabular-nums">
                  {selectedFileInfo.name} ({formatFileSize(selectedFileInfo.size)})
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Language selector + review textarea */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label
            htmlFor="request-review-textarea"
            className="block text-base font-semibold text-navy"
          >
            Review text
          </label>
          <div className="shrink-0">
            <label
              htmlFor="request-language-select"
              className="block text-sm font-medium text-slate-ink"
            >
              Language
            </label>
            <select
              id="request-language-select"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
              disabled={busy}
              className="mt-1 min-h-[40px] border border-rule bg-surface px-3 py-1.5 text-sm text-navy focus:border-navy"
            >
              <option value="auto">Auto-detect</option>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="mr">Marathi</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>
        </div>

        <textarea
          id="request-review-textarea"
          rows={8}
          value={text}
          disabled={!consentAccepted || isTranscribing}
          onChange={(e) => {
            onTextChange(e.target.value);
            if (inputError) setInputError('');
          }}
          placeholder="Paste a client email, chat message, or voice transcript in English, Hindi, Marathi, or Hinglish..."
          className={`mt-3 w-full border px-4 py-3 text-base leading-relaxed text-navy placeholder:text-slate-ink/70 disabled:bg-surface-muted disabled:text-slate-ink ${
            isTooLong ? 'border-missing-ink bg-missing-tint/40' : 'border-navy bg-surface'
          }`}
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span
            className={`tabular-nums font-medium ${
              isTooLong ? 'text-missing-ink' : 'text-slate-ink'
            }`}
          >
            {charCount.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()} characters
          </span>
          {isTooLong ? (
            <span role="alert" className="font-medium text-missing-ink">
              Too long by {(charCount - MAX_TEXT_LENGTH).toLocaleString()} characters. Trim to analyse.
            </span>
          ) : null}
        </div>

        {inputNotice ? (
          <p role="status" className="mt-4 border border-teal/40 bg-teal-tint px-4 py-2.5 text-sm text-teal">
            {inputNotice}
          </p>
        ) : null}

        {inputError ? (
          <p role="alert" className="mt-4 border border-missing-rule bg-missing-tint px-4 py-3 text-sm text-missing-ink">
            {inputError}
          </p>
        ) : null}

        {analysisError ? (
          <p role="alert" className="mt-4 border border-missing-rule bg-missing-tint px-4 py-3 text-sm text-missing-ink">
            {analysisError}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-rule pt-5">
          <button
            type="button"
            onClick={onAnalyze}
            disabled={!consentAccepted || isEmpty || isTooLong || busy}
            className="min-h-[48px] border border-teal bg-teal px-6 py-2.5 text-base font-medium text-white transition-colors hover:bg-teal-hover disabled:border-rule disabled:bg-surface-muted disabled:text-slate-ink whitespace-nowrap shrink-0"
          >
            {isAnalyzing ? 'Analysing...' : 'Analyse request'}
          </button>

          <button
            type="button"
            onClick={() => {
              setInputError('');
              setInputNotice('');
              setSelectedFileInfo(null);
              onClear();
            }}
            disabled={busy || (!text && !selectedFileInfo)}
            className="min-h-[48px] border border-rule bg-surface px-5 py-2.5 text-base font-medium text-navy transition-colors hover:bg-surface-muted disabled:text-slate-ink/50 whitespace-nowrap shrink-0"
          >
            Clear
          </button>

          <button
            type="button"
            onClick={onOpenDeadlineReply}
            className="inline-flex min-h-[48px] items-center gap-2 border border-navy bg-surface px-4 py-2.5 text-sm font-medium text-navy transition-colors hover:bg-surface-muted whitespace-nowrap shrink-0 sm:ml-auto"
          >
            <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Can&apos;t meet this date</span>
          </button>
        </div>

        {rateLimit ? (
          <p className="mt-3 text-sm text-slate-ink tabular-nums">
            {rateLimit.remaining} of {rateLimit.limit} AI calls left this hour.
          </p>
        ) : null}
      </div>
    </section>
  );
}
