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

export default function SettingsPage() {
  const { mode, setMode, accentLabel, setAccent, accentPresets } = useTheme();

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
              <Select value={mode} onValueChange={(v) => setMode(v as "light" | "dark" | "system")}>
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">{i.settings.light}</SelectItem>
                  <SelectItem value="dark">{i.settings.dark}</SelectItem>
                  <SelectItem value="system">{i.settings.systemPreference}</SelectItem>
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
        </div>
      </div>
    </>
  );
}
