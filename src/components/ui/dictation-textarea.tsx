"use client";

import * as React from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/field";
import { cn } from "@/lib/format";

/* Tipos mínimos de la Web Speech API (no vienen en lib.dom). */
interface SpeechAlt { transcript: string }
interface SpeechResult { isFinal: boolean; 0: SpeechAlt }
interface SpeechEvent { resultIndex: number; results: ArrayLike<SpeechResult> }
interface SpeechErrorEvent { error: string }
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const subscribe = () => () => {};
/** true solo en navegadores con Web Speech API (en el servidor y en la hidratación es false: el botón se monta después). */
function useSpeechSupported() {
  return React.useSyncExternalStore(subscribe, () => getCtor() !== null, () => false);
}

const ERRORS: Record<string, string> = {
  "not-allowed": "No tenemos permiso para usar el micrófono. Habilitalo en el candado de la barra de direcciones.",
  "service-not-allowed": "El navegador no permite el dictado en este momento.",
  "audio-capture": "No encontramos un micrófono disponible.",
  network: "El dictado necesita conexión a internet.",
};

/** Une el texto existente con lo dictado cuidando espacios y mayúscula inicial después de punto. */
export function appendDictation(base: string, spoken: string): string {
  const add = spoken.trim();
  if (!add) return base;
  if (!base.trim()) return add.charAt(0).toUpperCase() + add.slice(1);
  const sep = /\s$/.test(base) ? "" : " ";
  const afterStop = /[.!?]\s*$/.test(base);
  return base + sep + (afterStop ? add.charAt(0).toUpperCase() + add.slice(1) : add);
}

/**
 * Textarea con dictado por voz (es-AR). Controlado internamente: el `name` viaja en el FormData.
 * Se esconde el micrófono si el navegador no soporta SpeechRecognition.
 */
export function DictationTextarea({
  name,
  id,
  defaultValue = "",
  placeholder,
  rows,
  className,
  "aria-invalid": ariaInvalid,
  onValueChange,
}: {
  name: string;
  id?: string;
  defaultValue?: string;
  placeholder?: string;
  rows?: number;
  className?: string;
  "aria-invalid"?: boolean;
  onValueChange?: (v: string) => void;
}) {
  const supported = useSpeechSupported();
  const [value, setValue] = React.useState(defaultValue);
  const [listening, setListening] = React.useState(false);
  const [starting, setStarting] = React.useState(false);
  const [interim, setInterim] = React.useState("");
  const recRef = React.useRef<Recognition | null>(null);
  const valueRef = React.useRef(value);
  valueRef.current = value;

  const set = React.useCallback(
    (v: string) => {
      setValue(v);
      onValueChange?.(v);
    },
    [onValueChange],
  );

  React.useEffect(() => () => recRef.current?.abort(), []);

  const stop = React.useCallback(() => recRef.current?.stop(), []);

  const start = React.useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "es-AR";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let finals = "";
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finals += r[0].transcript;
        else partial += r[0].transcript;
      }
      if (finals) set(appendDictation(valueRef.current, finals));
      setInterim(partial.trim());
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      toast.error(ERRORS[e.error] ?? "No pudimos dictar. Probá de nuevo.");
    };
    rec.onend = () => {
      setListening(false);
      setStarting(false);
      setInterim("");
      recRef.current = null;
    };
    recRef.current = rec;
    setStarting(true);
    try {
      rec.start();
      setListening(true);
      setStarting(false);
    } catch {
      setStarting(false);
      toast.error("No pudimos iniciar el micrófono.");
    }
  }, [set]);

  return (
    <div>
      <div className="relative">
        <Textarea
          id={id}
          name={name}
          rows={rows}
          value={value}
          placeholder={placeholder}
          aria-invalid={ariaInvalid}
          onChange={(e) => set(e.target.value)}
          className={cn(supported && "pr-14", listening && "border-brand-700 ring-[3px] ring-brand/30", className)}
        />
        {supported && (
          <button
            type="button"
            onClick={listening ? stop : start}
            disabled={starting}
            aria-pressed={listening}
            aria-label={listening ? "Detener dictado" : "Dictar con la voz"}
            title={listening ? "Detener dictado" : "Dictar con la voz"}
            className={cn(
              "absolute right-2 top-2 grid size-10 place-items-center rounded-full transition-[background-color,color,transform] duration-150 active:scale-95",
              listening ? "bg-danger text-white" : "bg-sunken text-ink-2 hover:bg-line hover:text-ink",
            )}
          >
            {starting ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : listening ? <Square className="size-3.5 fill-current" aria-hidden /> : <Mic className="size-[18px]" aria-hidden />}
          </button>
        )}
      </div>
      <div aria-live="polite" className="min-h-0">
        {listening && (
          <p className="mt-1.5 flex items-start gap-2 text-[13px] text-ink-3">
            <span className="relative mt-1 flex size-2 shrink-0" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-danger opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-danger" />
            </span>
            <span>
              <span className="font-medium text-ink-2">Escuchando…</span> {interim ? <span className="italic">{interim}</span> : "Hablá con naturalidad; tocá el botón para frenar."}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
