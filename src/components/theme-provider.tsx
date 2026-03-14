"use client";

import { createContext, useContext, useState, useEffect } from "react";

const ACCENT_PRESETS = [
  { label: "Grey", value: "oklch(0.55 0 0)" },
  { label: "Blue", value: "oklch(0.55 0.2 260)" },
  { label: "Purple", value: "oklch(0.55 0.2 300)" },
  { label: "Green", value: "oklch(0.55 0.2 155)" },
  { label: "Red", value: "oklch(0.55 0.2 25)" },
  { label: "Orange", value: "oklch(0.55 0.2 55)" },
  { label: "Pink", value: "oklch(0.55 0.2 340)" },
] as const;

type ThemeMode = "light" | "dark" | "system";

interface ThemeContext {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  accentLabel: string;
  setAccent: (label: string) => void;
  setAccentCustom: (hex: string) => void;
  accentPresets: typeof ACCENT_PRESETS;
}

const ThemeContext = createContext<ThemeContext | null>(null);

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("dark");
  const [accentLabel, setAccentLabel] = useState("Grey");

  useEffect(() => {
    if (mode === "system") {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.classList.toggle("dark", prefersDark);
    } else {
      document.documentElement.classList.toggle("dark", mode === "dark");
    }
  }, [mode]);

  function setAccent(label: string) {
    const preset = ACCENT_PRESETS.find((p) => p.label === label);
    if (!preset) return;
    setAccentLabel(label);
    document.documentElement.style.setProperty("--accent-base", preset.value);
  }

  function setAccentCustom(hex: string) {
    setAccentLabel("Custom");
    document.documentElement.style.setProperty("--accent-base", hex);
  }

  return (
    <ThemeContext.Provider
      value={{ mode, setMode, accentLabel, setAccent, setAccentCustom, accentPresets: ACCENT_PRESETS }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
