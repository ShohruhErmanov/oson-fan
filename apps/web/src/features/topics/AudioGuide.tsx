import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Reads the explanation aloud with the browser's speech synthesis (as in the
 * original app: Uzbek voice first, then Turkish or Russian when available).
 * Word highlighting follows onboundary events. When Uzbek is unavailable,
 * the guide identifies the installed voice it uses.
 */
export function AudioGuide({ title, text, onWord }: { title: string; text: string; onWord: (charIndex: number | null) => void }) {
  const [speaking, setSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const current = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    synth.getVoices();
    return () => {
      current.current = null;
      synth.cancel();
    };
  }, [supported]);

  useEffect(() => {
    current.current = null;
    if (supported) window.speechSynthesis.cancel();
    setVoiceNote(null);
    setSpeaking(false);
    onWord(null);
  }, [text, supported, onWord]);

  if (!supported) return <p className="text-xs text-ink-500">Bu brauzer ovozli tushuntirishni qo‘llamaydi.</p>;

  const stop = () => {
    current.current = null;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    onWord(null);
  };

  const start = () => {
    const synth = window.speechSynthesis;
    current.current = null;
    synth.cancel();
    const prefix = `${title}. `;
    const u = new SpeechSynthesisUtterance(prefix + text);
    const voices = synth.getVoices();
    const forLanguage = (language: string) => voices.find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === language);
    const uz = forLanguage('uz');
    const voice = uz ?? forLanguage('tr') ?? forLanguage('ru') ?? voices.find((v) => v.default) ?? voices[0];
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    const fallbackNote = voice
      ? `O‘zbekcha ovoz topilmadi. ${voice.name} (${voice.lang}) ovozi ishlatilmoqda. Talaffuz farq qilishi mumkin.`
      : 'O‘zbekcha ovoz aniqlanmadi. Brauzerning standart ovozi sinab ko‘riladi.';
    setVoiceNote(uz ? null : fallbackNote);
    current.current = u;
    u.rate = 0.92;
    u.pitch = 1.05;
    u.onboundary = (e) => {
      if (current.current !== u) return;
      const i = e.charIndex - prefix.length;
      onWord(i >= 0 ? i : null);
    };
    u.onend = () => {
      if (current.current !== u) return;
      current.current = null;
      setSpeaking(false);
      onWord(null);
    };
    u.onerror = () => {
      if (current.current !== u) return;
      current.current = null;
      setVoiceNote('Ovozli tushuntirishni ijro etib bo‘lmadi. Qurilmaning ovoz sozlamalarini tekshiring.');
      setSpeaking(false);
      onWord(null);
    };
    setSpeaking(true);
    synth.speak(u);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div>
        <Button variant={speaking ? 'secondary' : 'subtle'} size="sm" onClick={speaking ? stop : start} aria-pressed={speaking}>
          {speaking ? <Square /> : <Volume2 />}
          {speaking ? 'To‘xtatish' : 'Ovozli tushuntirish'}
        </Button>
      </div>
      {voiceNote && <p role="status" className="text-xs text-ink-500">{voiceNote}</p>}
    </div>
  );
}

/** Splits text so the word containing `charIndex` can be highlighted. */
export function HighlightedText({ text, charIndex }: { text: string; charIndex: number | null }) {
  if (charIndex === null || charIndex < 0 || charIndex >= text.length) return <>{text}</>;
  const start = text.lastIndexOf(' ', charIndex) + 1;
  const endIdx = text.indexOf(' ', charIndex);
  const end = endIdx === -1 ? text.length : endIdx;
  return (
    <>
      {text.slice(0, start)}
      <mark className="rounded bg-yellow-200 px-0.5 text-ink-950">{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}
