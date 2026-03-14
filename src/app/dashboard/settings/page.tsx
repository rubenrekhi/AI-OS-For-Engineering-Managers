"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard-header";
import { useTheme } from "@/components/theme-provider";
import { t } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

const i = t();

const COLOR_GRID = [
  "#ef4444", "#f97316", "#f59e0b", "#eab308", "#84cc16",
  "#22c55e", "#10b981", "#14b8a6", "#06b6d4", "#0ea5e9",
  "#3b82f6", "#6366f1", "#8b5cf6", "#a855f7", "#d946ef",
  "#ec4899", "#f43f5e", "#78716c", "#64748b", "#6b7280",
];

function SettingsRow({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function CustomColorPicker() {
  const { accentLabel, setAccentCustom } = useTheme();
  const [hex, setHex] = useState("");
  const isCustom = accentLabel === "Custom";

  function applyHex() {
    const cleaned = hex.startsWith("#") ? hex : `#${hex}`;
    if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
      setAccentCustom(cleaned);
    }
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            title={i.settings.customColor}
            className="relative flex size-7 items-center justify-center rounded-full border border-dashed border-muted-foreground/40 transition-transform hover:scale-110"
            style={isCustom ? { borderStyle: "solid", borderColor: "var(--primary)" } : undefined}
          />
        }
      >
        <Plus className="size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3" align="end">
        <div className="grid grid-cols-5 gap-1.5">
          {COLOR_GRID.map((color) => (
            <button
              key={color}
              onClick={() => setAccentCustom(color)}
              className="size-8 rounded-md transition-transform hover:scale-110"
              style={{ background: color }}
            />
          ))}
        </div>
        <div className="mt-3 flex gap-1.5">
          <Input
            placeholder={i.settings.hexPlaceholder}
            value={hex}
            onChange={(e) => setHex(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyHex()}
            className="h-8 font-mono text-xs"
          />
          <Button size="sm" onClick={applyHex}>
            {i.settings.apply}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

const modeToLabel: Record<string, string> = {
  light: i.settings.light,
  dark: i.settings.dark,
  system: i.settings.systemPreference,
};

const labelToMode: Record<string, "light" | "dark" | "system"> = {
  [i.settings.light]: "light",
  [i.settings.dark]: "dark",
  [i.settings.systemPreference]: "system",
};

export default function SettingsPage() {
  const { mode, setMode, accentLabel, setAccent, accentPresets } = useTheme();
  const [autoRefresh, setAutoRefresh] = useState(true);

  return (
    <>
      <DashboardHeader title={i.settings.title} />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-2xl font-bold">{i.settings.preferences}</h2>

          <h3 className="mt-8 mb-4 text-sm font-medium text-muted-foreground">
            {i.settings.interfaceAndTheme}
          </h3>
          <div className="divide-y rounded-lg border bg-card">
            <SettingsRow
              label={i.settings.interfaceTheme}
              description={i.settings.interfaceThemeDescription}
            >
              <Select value={modeToLabel[mode]} onValueChange={(v) => v && setMode(labelToMode[v])}>
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={i.settings.light}>{i.settings.light}</SelectItem>
                  <SelectItem value={i.settings.dark}>{i.settings.dark}</SelectItem>
                  <SelectItem value={i.settings.systemPreference}>{i.settings.systemPreference}</SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>
            <SettingsRow
              label={i.settings.accentColor}
              description={i.settings.accentColorDescription}
            >
              <div className="flex items-center gap-1.5">
                {accentPresets.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => setAccent(preset.label)}
                    title={preset.label}
                    className="relative flex size-7 items-center justify-center rounded-full transition-transform hover:scale-110"
                    style={{ background: preset.value }}
                  >
                    {accentLabel === preset.label && (
                      <svg
                        className="size-3.5 text-white"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={3}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    )}
                  </button>
                ))}
                <CustomColorPicker />
              </div>
            </SettingsRow>
          </div>

          <h3 className="mt-8 mb-1 text-sm font-medium text-muted-foreground">
            {i.settings.platformBehavior}
          </h3>
          <div className="mt-3 divide-y rounded-lg border bg-card">
            <SettingsRow
              label={i.settings.autoRefresh}
              description={i.settings.autoRefreshDescription}
            >
              <Switch checked={autoRefresh} onCheckedChange={setAutoRefresh} />
            </SettingsRow>
            <SettingsRow
              label={i.settings.syncInterval}
              description={i.settings.syncIntervalDescription}
            >
              <Select defaultValue={i.settings.every15Min}>
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={i.settings.every5Min}>{i.settings.every5Min}</SelectItem>
                  <SelectItem value={i.settings.every15Min}>{i.settings.every15Min}</SelectItem>
                  <SelectItem value={i.settings.every30Min}>{i.settings.every30Min}</SelectItem>
                  <SelectItem value={i.settings.every1Hour}>{i.settings.every1Hour}</SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>
            <SettingsRow
              label={i.settings.dateFormat}
              description={i.settings.dateFormatDescription}
            >
              <Select defaultValue={i.settings.dateMmm}>
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={i.settings.dateMmm}>{i.settings.dateMmm}</SelectItem>
                  <SelectItem value={i.settings.dateDmm}>{i.settings.dateDmm}</SelectItem>
                  <SelectItem value={i.settings.dateIso}>{i.settings.dateIso}</SelectItem>
                  <SelectItem value={i.settings.dateSlash}>{i.settings.dateSlash}</SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>
            <SettingsRow
              label={i.settings.timezone}
              description={i.settings.timezoneDescription}
            >
              <Select defaultValue={i.settings.tzNewYork}>
                <SelectTrigger className="w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={i.settings.tzNewYork}>{i.settings.tzNewYork}</SelectItem>
                  <SelectItem value={i.settings.tzChicago}>{i.settings.tzChicago}</SelectItem>
                  <SelectItem value={i.settings.tzDenver}>{i.settings.tzDenver}</SelectItem>
                  <SelectItem value={i.settings.tzLosAngeles}>{i.settings.tzLosAngeles}</SelectItem>
                  <SelectItem value={i.settings.tzUtc}>{i.settings.tzUtc}</SelectItem>
                  <SelectItem value={i.settings.tzLondon}>{i.settings.tzLondon}</SelectItem>
                  <SelectItem value={i.settings.tzBerlin}>{i.settings.tzBerlin}</SelectItem>
                  <SelectItem value={i.settings.tzTokyo}>{i.settings.tzTokyo}</SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>
          </div>
        </div>
      </div>
    </>
  );
}
