import { useCallback, useEffect, useRef, useState } from 'react';

export function useJapaneseAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingKey(null);
  }, []);

  const speakFallback = useCallback((text: string, key: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setPlayingKey(null);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ja-JP';
      utter.rate = 0.92;
      const voices = window.speechSynthesis.getVoices();
      const jaVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
      if (jaVoice) utter.voice = jaVoice;
      utter.onend = () => setPlayingKey(null);
      utter.onerror = () => setPlayingKey(null);
      setPlayingKey(key);
      window.speechSynthesis.speak(utter);
    } catch {
      setPlayingKey(null);
    }
  }, []);

  const play = useCallback(
    (key: string, audioUrl: string | null | undefined, fallbackText: string) => {
      if (playingKey === key) {
        stop();
        return;
      }
      stop();

      if (audioUrl) {
        if (!audioRef.current) {
          audioRef.current = new Audio();
        }
        const el = audioRef.current;
        el.src = audioUrl;
        el.onended = () => setPlayingKey(null);
        el.onerror = () => speakFallback(fallbackText, key);
        setPlayingKey(key);
        el.play().catch(() => speakFallback(fallbackText, key));
      } else if (fallbackText) {
        speakFallback(fallbackText, key);
      }
    },
    [playingKey, speakFallback, stop]
  );

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return { playingKey, play, stop };
}
