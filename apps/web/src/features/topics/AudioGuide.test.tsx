import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioGuide } from './AudioGuide';

afterEach(() => vi.unstubAllGlobals());

function voice(lang: string, name: string, isDefault = false): SpeechSynthesisVoice {
  return { lang, name, default: isDefault, localService: true, voiceURI: name };
}

function setup(voices: SpeechSynthesisVoice[]) {
  const speak = vi.fn();
  vi.stubGlobal('speechSynthesis', { getVoices: () => voices, cancel: vi.fn(), speak });
  vi.stubGlobal('SpeechSynthesisUtterance', class {
    constructor(public text: string) {}
  });
  render(<AudioGuide title="Hujayra" text="Mavzu matni" onWord={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ovozli tushuntirish' }));
  return speak;
}

describe('AudioGuide', () => {
  it('prefers an installed Uzbek voice', () => {
    const uzbek = voice('uz-UZ', 'O‘zbekcha');
    const speak = setup([voice('tr-TR', 'Türkçe', true), uzbek]);
    expect(speak).toHaveBeenCalledWith(expect.objectContaining({ voice: uzbek, lang: 'uz-UZ' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('uses an installed voice and names it when Uzbek, Turkish and Russian are unavailable', () => {
    const english = voice('en-GB', 'English', true);
    const speak = setup([english]);
    expect(speak).toHaveBeenCalledWith(expect.objectContaining({ voice: english, text: 'Hujayra. Mavzu matni' }));
    expect(screen.getByRole('status')).toHaveTextContent('English (en-GB)');
  });
});
