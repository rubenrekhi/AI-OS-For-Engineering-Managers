"use client";

import { ExternalLink, ChevronDown } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { t } from "@/lib/i18n";

const i = t();

function SlackIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zm1.271 0a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zm0 1.271a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zm10.124 2.521a2.528 2.528 0 0 1 2.52-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.52V8.834zm-1.271 0a2.528 2.528 0 0 1-2.521 2.521 2.528 2.528 0 0 1-2.521-2.521V2.522A2.528 2.528 0 0 1 15.166 0a2.528 2.528 0 0 1 2.521 2.522v6.312zm-2.521 10.124a2.528 2.528 0 0 1 2.521 2.52A2.528 2.528 0 0 1 15.166 24a2.528 2.528 0 0 1-2.521-2.522v-2.52h2.521zm0-1.271a2.528 2.528 0 0 1-2.521-2.521 2.528 2.528 0 0 1 2.521-2.521h6.312A2.528 2.528 0 0 1 24 15.166a2.528 2.528 0 0 1-2.522 2.521h-6.312z" />
    </svg>
  );
}

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
    </svg>
  );
}

function LinearIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M2.886 10.56a10.27 10.27 0 0 0-.136 1.097L12.343 2.064c-.372.017-.74.06-1.098.136L2.886 10.56zm-1.073 3.47L12.03 3.812a8.332 8.332 0 0 0-1.594-.49L1.323 12.434c.1.55.262 1.084.49 1.594zm.49 1.93L12.962 5.302a8.38 8.38 0 0 0-1.075-.766L2.07 14.353c.2.394.427.773.681 1.133l-.449.474zm1.225 1.452 11.1-11.1a8.41 8.41 0 0 0-.859-.605L3.13 16.345c.178.218.345.43.564.633l-.167.434zm1.403 1.192L16.21 5.325a8.41 8.41 0 0 0-.605-.86L4.328 15.743a8.252 8.252 0 0 0 .604.862zm1.334 1.075 10.817-10.818a8.379 8.379 0 0 0-.766-1.075L5.498 17.604c.36.254.739.481 1.134.681l-.367-.606zm1.93.49L17.306 9.06a8.332 8.332 0 0 0-.49-1.594L7.602 16.681c.51.228 1.044.39 1.594.49zm3.133.645L21.073 11.07a10.27 10.27 0 0 0-.136-1.098L11.344 19.566c.356-.017.724-.06 1.098-.136l-.114-.817zm2.702-.629 7.257-7.258a8.332 8.332 0 0 0-.49-1.594l-8.362 8.362c.55-.1 1.084-.262 1.594-.49v.98z" />
    </svg>
  );
}

const integrations = [
  {
    name: i.connectedAccounts.slackName,
    description: i.connectedAccounts.slackDescription,
    icon: SlackIcon,
    connected: true,
  },
  {
    name: i.connectedAccounts.githubName,
    description: i.connectedAccounts.githubDescription,
    icon: GitHubIcon,
    connected: false,
  },
  {
    name: i.connectedAccounts.linearName,
    description: i.connectedAccounts.linearDescription,
    icon: LinearIcon,
    connected: false,
  },
];

export default function ConnectedAccountsPage() {
  return (
    <>
      <DashboardHeader title={i.settings.title} />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-2xl font-bold">{i.connectedAccounts.title}</h2>

          <h3 className="mt-8 mb-4 text-sm font-medium text-muted-foreground">
            {i.connectedAccounts.subtitle}
          </h3>
          <div className="space-y-3">
            {integrations.map((integration) => (
              <div
                key={integration.name}
                className="flex items-center justify-between rounded-lg border bg-card px-4 py-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted">
                    <integration.icon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{integration.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {integration.description}
                    </p>
                  </div>
                </div>
                <div className="ml-4 shrink-0">
                  {integration.connected ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <button className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-emerald-500 transition-colors hover:text-emerald-400" />
                        }
                      >
                        <span className="size-2 rounded-full bg-emerald-500" />
                        {i.connectedAccounts.connected}
                        <ChevronDown className="size-3.5" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem className="text-destructive focus:text-destructive">
                          {i.connectedAccounts.disconnect}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <Button variant="ghost" className="gap-1.5 text-sm">
                      {i.connectedAccounts.connect}
                      <ExternalLink className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-lg border border-destructive/30 bg-card">
            <div className="divide-y">
              <div className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{i.connectedAccounts.resetAll}</p>
                  <p className="text-sm text-muted-foreground">{i.connectedAccounts.resetAllDescription}</p>
                </div>
                <Button variant="outline" className="shrink-0 border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive">
                  {i.connectedAccounts.resetButton}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
