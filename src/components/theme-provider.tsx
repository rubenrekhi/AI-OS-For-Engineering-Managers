"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";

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

function applyAccentToDom(labelOrHex: string) {
  const preset = ACCENT_PRESETS.find((p) => p.label === labelOrHex);
  const value = preset ? preset.value : labelOrHex;
  document.documentElement.style.setProperty("--accent-base", value);
}

function applyModeToDom(mode: ThemeMode) {
  if (mode === "system") {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", prefersDark);
  } else {
    document.documentElement.classList.toggle("dark", mode === "dark");
  }
}

async function savePreferences(theme_mode: ThemeMode, accent_color: string) {
  await fetch("/api/preferences", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ theme_mode, accent_color }),
  });
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("dark");
  const [accentLabel, setAccentLabel] = useState("Grey");

  // Load saved preferences on mount
  useEffect(() => {
    fetch("/api/preferences")
      .then((r) => r.json())
      .then((prefs) => {
        if (prefs.theme_mode) {
          setModeState(prefs.theme_mode);
          applyModeToDom(prefs.theme_mode);
        }
        if (prefs.accent_color) {
          setAccentLabel(prefs.accent_color);
          applyAccentToDom(prefs.accent_color);
        }
      })
      .catch(() => {
        // Fall back to defaults if the fetch fails
      });
  }, []);

  useEffect(() => {
    applyModeToDom(mode);
  }, [mode]);

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode);
    savePreferences(newMode, accentLabel);
  }, [accentLabel]);

  const setAccent = useCallback((label: string) => {
    const preset = ACCENT_PRESETS.find((p) => p.label === label);
    if (!preset) return;
    setAccentLabel(label);
    applyAccentToDom(label);
    savePreferences(mode, label);
  }, [mode]);

  const setAccentCustom = useCallback((hex: string) => {
    setAccentLabel("Custom");
    applyAccentToDom(hex);
    savePreferences(mode, hex);
  }, [mode]);

  return (
    <ThemeContext.Provider
      value={{ mode, setMode, accentLabel, setAccent, setAccentCustom, accentPresets: ACCENT_PRESETS }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
