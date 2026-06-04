import { useState, useEffect, useRef, useCallback } from "react";
import { GAME_DURATION } from "./constants.ts";
import { getGameKey } from "./keyboardLayout.ts";
import { calculateCharacterWpm, smoothWpm, WPM_WARMUP_MS } from "./wpm.ts";
import { makeGroups } from "./words.ts";
import { type Phase, type FloatingChar, type Language } from "./types.ts";

export function useGameState(difficulty: string, language: Language) {
  const [phase, setPhase] = useState<Phase>("countdown");
  const [countdown, setCountdown] = useState(3);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);

  const [wordGroups, setWordGroups] = useState<string[][]>(() =>
    makeGroups(difficulty, language),
  );
  const [groupIdx, setGroupIdx] = useState(0);
  const [groupWordIdx, setGroupWordIdx] = useState(0);

  const [inputValue, setInputValue] = useState("");
  const [wordsCompleted, setWordsCompleted] = useState(0);
  const [totalTyped, setTotalTyped] = useState(0);
  const [correctTyped, setCorrectTyped] = useState(0);
  const [wpm, setWpm] = useState(0);
  const [wpmReady, setWpmReady] = useState(false);
  const [justSucceeded, setJustSucceeded] = useState(false);
  const [wrongChar, setWrongChar] = useState<string | null>(null);
  const [floatingChars, setFloatingChars] = useState<FloatingChar[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const firstCorrectTypedAtRef = useRef<number | null>(null);
  const correctTypedRef = useRef(0);
  const smoothedWpmRef = useRef(0);

  const currentGroup = wordGroups[groupIdx % wordGroups.length];
  const currentWord = currentGroup[groupWordIdx];
  const accuracy =
    totalTyped > 0 ? Math.round((correctTyped / totalTyped) * 100) : 100;
  const timerPct = (timeLeft / GAME_DURATION) * 100;
  const timerColor =
    timeLeft < 10 ? "#ef4444" : timeLeft < 30 ? "#f97316" : "#8b5cf6";
  const wrongKeyPressed = wrongChar !== null;
  const nextChar = currentWord[inputValue.length] ?? "";

  // Countdown tick
  useEffect(() => {
    if (phase !== "countdown") return;
    const ms = countdown === 0 ? 700 : 1000;
    const t = setTimeout(() => {
      if (countdown > 0) setCountdown((c) => c - 1);
      else setPhase("playing");
    }, ms);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // Focus input when game starts
  useEffect(() => {
    if (phase === "playing") inputRef.current?.focus();
  }, [phase]);

  const updateWpm = useCallback(
    (nextCorrectTyped: number, now = performance.now()) => {
      const firstCorrectTypedAt = firstCorrectTypedAtRef.current;

      if (firstCorrectTypedAt === null) {
        setWpm(0);
        setWpmReady(false);
        return;
      }

      const elapsedMs = now - firstCorrectTypedAt;

      if (elapsedMs < WPM_WARMUP_MS) {
        setWpmReady(false);
        return;
      }

      const rawWpm = calculateCharacterWpm(nextCorrectTyped, elapsedMs);
      const nextWpm = smoothWpm(smoothedWpmRef.current, rawWpm);

      smoothedWpmRef.current = nextWpm;
      setWpm(Math.round(nextWpm));
      setWpmReady(true);
    },
    [],
  );

  useEffect(() => {
    if (phase !== "playing") return;

    let frameId: number | null = null;
    const focusInput = () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        inputRef.current?.focus();
        frameId = null;
      });
    };

    document.addEventListener("pointerdown", focusInput, true);
    window.addEventListener("focus", focusInput);

    return () => {
      document.removeEventListener("pointerdown", focusInput, true);
      window.removeEventListener("focus", focusInput);
      if (frameId !== null) cancelAnimationFrame(frameId);
    };
  }, [phase]);

  // Game timer
  useEffect(() => {
    if (phase !== "playing") return;
    const iv = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setPhase("finished");
          return 0;
        }
        return t - 1;
      });
      updateWpm(correctTypedRef.current);
    }, 1000);
    return () => clearInterval(iv);
  }, [phase, updateWpm]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (phase !== "playing") return;
      if (e.key.length !== 1) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      e.preventDefault();

      const nextExpected = currentWord[inputValue.length];
      const typedKey = getGameKey(e.key, e.code, language);
      setTotalTyped((t) => t + 1);

      if (typedKey === nextExpected) {
        const now = performance.now();
        const nextCorrectTyped = correctTypedRef.current + 1;

        if (firstCorrectTypedAtRef.current === null) {
          firstCorrectTypedAtRef.current = now;
        }

        correctTypedRef.current = nextCorrectTyped;
        setCorrectTyped(nextCorrectTyped);
        updateWpm(nextCorrectTyped, now);

        const newVal = inputValue + typedKey;
        setInputValue(newVal);

        if (newVal === currentWord) {
          setWordsCompleted((w) => w + 1);
          setJustSucceeded(true);
          setTimeout(() => setJustSucceeded(false), 200);

          if (groupWordIdx < currentGroup.length - 1) {
            setGroupWordIdx((i) => i + 1);
            setInputValue("");
          } else {
            setGroupIdx((i) => i + 1);
            setGroupWordIdx(0);
            setInputValue("");
          }
        }
      } else {
        const id = Date.now() + Math.random();
        const x = Math.floor(Math.random() * 100 - 50);
        setFloatingChars((prev) => [...prev, { id, char: typedKey, x }]);
        setTimeout(
          () => setFloatingChars((prev) => prev.filter((c) => c.id !== id)),
          750,
        );
        setWrongChar(typedKey);
        setTimeout(() => setWrongChar(null), 400);
      }
    },
    [
      phase,
      currentWord,
      currentGroup,
      groupWordIdx,
      inputValue,
      language,
      updateWpm,
    ],
  );

  const handleRestart = useCallback(() => {
    setPhase("countdown");
    setCountdown(3);
    setTimeLeft(GAME_DURATION);
    setWordGroups(makeGroups(difficulty, language));
    setGroupIdx(0);
    setGroupWordIdx(0);
    setInputValue("");
    setWordsCompleted(0);
    setTotalTyped(0);
    setCorrectTyped(0);
    setWpm(0);
    setWpmReady(false);
    setJustSucceeded(false);
    setWrongChar(null);
    setFloatingChars([]);
    firstCorrectTypedAtRef.current = null;
    correctTypedRef.current = 0;
    smoothedWpmRef.current = 0;
  }, [difficulty, language]);

  useEffect(() => {
    handleRestart();
  }, [handleRestart]);

  return {
    phase,
    countdown,
    timeLeft,
    groupIdx,
    groupWordIdx,
    inputValue,
    wordsCompleted,
    justSucceeded,
    wrongChar,
    floatingChars,
    currentGroup,
    currentWord,
    wpm,
    wpmReady,
    accuracy,
    timerPct,
    timerColor,
    wrongKeyPressed,
    nextChar,
    inputRef,
    handleKeyDown,
    handleRestart,
  };
}
