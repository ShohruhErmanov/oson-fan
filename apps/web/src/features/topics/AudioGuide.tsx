import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Reads the explanation aloud with the browser's speech synthesis (as in the
 * original app: Uzbek voice -> Turkish -> Russian fallback). Unlike the original,
 * word highlighting follows the real speech position (onboundary) instead of a
 * fixed 380 ms timer, and the user is told when no Uzbek voice exists.
 */
export function AudioGuide({ title, text, onWord }: { title: string; text: string; onWord: (charIndex: number | null) => void }) {
  const [speaking, setSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const prefixLen = useRef(0);

  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    synth.getVoices();
    return () => synth.cancel();
  }, [supported]);

  useEffect(() => {
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
    onWord(null);
  }, [text, supported, onWord]);

  if (!supported) return null;

  const stop = () => {
    window.speechSynthesis.cancel();
    setSpeaking(false);
    onWord(null);
  };

  const start = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const prefix = `${title}. `;
    prefixLen.current = prefix.length;
    const u = new SpeechSynthesisUtterance(prefix + text);
    const voices = synth.getVoices();
    const uz = voices.find((v) => v.lang.toLowerCase().startsWith('uz'));
    const tr = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
    if (uz) {
      u.voice = uz;
      u.lang = 'uz-UZ';
      setVoiceNote(null);
    } else if (tr) {
      u.voice = tr;
      u.lang = 'tr-TR';
      setVoiceNote('Qurilmada o‘zbek ovozi topilmadi — turk tilidagi ovoz ishlatilmoqda, talaffuz noaniq bo‘lishi mumkin.');
    } else {
      u.lang = 'ru-RU';
      setVoiceNote('Qurilmada o‘zbek ovozi topilmadi — talaffuz noaniq bo‘lishi mumkin.');
    }
    u.rate = 0.92;
    u.pitch = 1.05;
    u.onboundary = (e) => {
      const i = e.charIndex - prefixLen.current;
      onWord(i >= 0 ? i : null);
    };
    u.onend = () => {
      setSpeaking(false);
      onWord(null);
    };
    u.onerror = () => {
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
      {voiceNote && speaking && <p className="text-xs text-ink-500">{voiceNote}</p>}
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
