"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";

type Step =
  | { type: "user"; text: string }
  | { type: "thinking"; tools: string[] }
  | { type: "response"; content: React.ReactNode };

const conversation: Step[] = [
  { type: "user", text: "What's blocking the team this week?" },
  { type: "thinking", tools: ["Searching GitHub PRs...", "Querying Linear tickets...", "Scanning Slack channels..."] },
  {
    type: "response",
    content: (
      <div className="space-y-4">
        <p>I found <strong>3 active blockers</strong> across the team:</p>
        <div className="space-y-1.5">
          <div className="flex items-start gap-1.5">
            <span className="mt-0.5 shrink-0 rounded bg-red-500/10 px-1 py-0.5 text-[10px] font-semibold text-red-400">Stale PR</span>
            <span>#34: Auth token refresh — no review in 4 days</span>
          </div>
          <div className="flex items-start gap-1.5">
            <span className="mt-0.5 shrink-0 rounded bg-orange-400/10 px-1 py-0.5 text-[10px] font-semibold text-orange-400">Blocked</span>
            <span>ENG-142: Payment flow redesign blocked by ENG-138</span>
          </div>
          <div className="flex items-start gap-1.5">
            <span className="mt-0.5 shrink-0 rounded bg-red-500/10 px-1 py-0.5 text-[10px] font-semibold text-red-400">Blocked</span>
            <span>ENG-107: Notification service deployment blocked</span>
          </div>
        </div>
        <p>Want me to draft a Slack message to the reviewers?</p>
      </div>
    ),
  },
  { type: "user", text: "Yes, draft one for #engineering" },
  { type: "thinking", tools: ["Composing Slack message...", "Looking up reviewer assignments..."] },
  {
    type: "response",
    content: (
      <div className="space-y-4">
        <p>Here&apos;s a draft for <strong>#engineering</strong>:</p>
        <div className="rounded border border-border bg-card/50 px-3 py-2 leading-relaxed text-muted-foreground italic">
          Hey team — a few items need attention this week:<br />
          • PR #34 (Auth token refresh) has been waiting on review for 4 days<br />
          • ENG-142 is blocked by ENG-138 (payment flow redesign)<br />
          • ENG-107 (notification service) is marked blocked with no recent activity<br />
          Let me know if any of these need to be re-prioritized.
        </div>
        <p>Want me to send this now, or edit it first?</p>
      </div>
    ),
  },
  { type: "user", text: "How did the team do compared to last week?" },
  { type: "thinking", tools: ["Fetching this week's metrics...", "Comparing with previous sprint..."] },
  {
    type: "response",
    content: (
      <div className="space-y-4">
        <p>Strong week overall — here&apos;s the comparison:</p>
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Tickets completed</span>
            <span className="font-medium">46 <span className="text-emerald-400">+254%</span></span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">PRs merged</span>
            <span className="font-medium">48 <span className="text-emerald-400">+167%</span></span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Avg cycle time</span>
            <span className="font-medium">1.8d <span className="text-emerald-400">-22%</span></span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Active blockers</span>
            <span className="font-medium">4 <span className="text-red-400">+2</span></span>
          </div>
        </div>
        <p>Shipping velocity is way up, but the blocker count increased. Want me to dig into the new blockers?</p>
      </div>
    ),
  },
];

function ThinkingIndicator({ tools, toolIndex }: { tools: string[]; toolIndex: number }) {
  return (
    <div className="max-w-[85%] space-y-2 rounded-lg rounded-bl-sm border border-border/50 bg-muted/50 px-3 py-2.5 text-sm">
      <div className="flex items-center gap-2 text-xs font-medium text-primary">
        <Loader2 className="size-3 animate-spin" />
        Sevvy is thinking...
      </div>
      <div className="space-y-1">
        {tools.slice(0, toolIndex + 1).map((tool, i) => (
          <div key={i} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className={`size-1 rounded-full ${i < toolIndex ? "bg-emerald-400" : "bg-primary animate-pulse"}`} />
            <span className="font-mono">{tool}</span>
            {i < toolIndex && <span className="text-emerald-400">✓</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SevvyPreview() {
  const [visibleSteps, setVisibleSteps] = useState<number>(0);
  const [toolIndex, setToolIndex] = useState(0);
  const [started, setStarted] = useState(false);
  const [inputText, setInputText] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started) {
          setStarted(true);
        }
      },
      { threshold: 0.3 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [started]);

  useEffect(() => {
    if (!started) return;

    let step = 0;
    let toolStep = 0;
    const timers: NodeJS.Timeout[] = [];

    function advance() {
      if (step >= conversation.length) return;

      const current = conversation[step];

      if (current.type === "user") {
        const text = current.text;
        let charIdx = 0;
        setInputText("");
        const typeTimer = setInterval(() => {
          charIdx++;
          setInputText(text.slice(0, charIdx));
          if (charIdx >= text.length) {
            clearInterval(typeTimer);
            timers.push(setTimeout(() => {
              setInputText("");
              setVisibleSteps(step + 1);
              scrollToBottom();
              step++;
              timers.push(setTimeout(advance, 600));
            }, 400));
          }
        }, 30);
        timers.push(typeTimer as unknown as NodeJS.Timeout);
      } else if (current.type === "thinking") {
        const tools = current.tools;
        toolStep = 0;
        setToolIndex(0);
        setVisibleSteps(step + 1);
        scrollToBottom();

        function advanceTool() {
          if (toolStep < tools.length - 1) {
            toolStep++;
            setToolIndex(toolStep);
            scrollToBottom();
            timers.push(setTimeout(advanceTool, 800));
          } else {
            timers.push(setTimeout(() => {
              step++;
              setVisibleSteps(step + 1);
              scrollToBottom();
              step++;
              timers.push(setTimeout(advance, 1200));
            }, 600));
          }
        }
        timers.push(setTimeout(advanceTool, 800));
      } else {
        step++;
        timers.push(setTimeout(advance, 1200));
      }
    }

    timers.push(setTimeout(advance, 500));

    return () => timers.forEach(clearTimeout);
  }, [started]);

  function scrollToBottom() {
    requestAnimationFrame(() => {
      if (containerRef.current) {
        containerRef.current.scrollTop = containerRef.current.scrollHeight;
      }
    });
  }

  const rendered: React.ReactNode[] = [];
  let i = 0;
  while (i < visibleSteps && i < conversation.length) {
    const step = conversation[i];
    if (step.type === "user") {
      rendered.push(
        <div key={i} className="animate-fade-in-up ml-auto max-w-[75%] rounded-lg rounded-br-sm bg-orange-500/15 px-3 py-2 text-sm">
          {step.text}
        </div>
      );
      i++;
    } else if (step.type === "thinking") {
      if (i + 1 < visibleSteps && conversation[i + 1]?.type === "response") {
        i++;
      } else {
        rendered.push(
          <div key={i} className="animate-fade-in-up">
            <ThinkingIndicator tools={step.tools} toolIndex={toolIndex} />
          </div>
        );
        i++;
      }
    } else if (step.type === "response") {
      rendered.push(
        <div key={i} className="animate-fade-in-up max-w-[85%] space-y-2 rounded-lg rounded-bl-sm bg-muted px-3 py-2.5 text-sm">
          {step.content}
        </div>
      );
      i++;
    }
  }

  return (
    <div ref={sectionRef} className="overflow-hidden rounded-xl border border-border/50 bg-[hsl(0_0%_8%)]">
      <div className="flex items-center justify-between border-b border-border/50 px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">Sevvy</span>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">AI</span>
        </div>
        <button className="rounded border border-border px-2.5 py-1 text-xs text-muted-foreground">+ New Chat</button>
      </div>

      <div ref={containerRef} className="h-[380px] space-y-3 overflow-y-auto px-5 py-4 scroll-smooth">
        {rendered}
      </div>

      <div className="border-t border-border/50 px-5 py-3">
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
          <span className="flex-1 text-sm text-muted-foreground">
            {inputText || <span className="text-muted-foreground/40">Ask Sevvy anything about your team...</span>}
            {inputText && <span className="ml-0.5 inline-block h-4 w-[2px] animate-pulse bg-foreground align-middle" />}
          </span>
          <div className="flex size-6 items-center justify-center rounded bg-primary text-primary-foreground">
            <Send className="size-3" />
          </div>
        </div>
      </div>
    </div>
  );
}
