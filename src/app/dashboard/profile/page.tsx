"use client";

import { Pencil } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

const i = t();

function ProfileRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <>
      <DashboardHeader title={i.settings.title} />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-2xl font-bold">{i.profile.title}</h2>

          <h3 className="mt-8 mb-4 text-sm font-medium text-muted-foreground">
            {i.profile.subtitle}
          </h3>
          <div className="divide-y rounded-lg border bg-card">
            <ProfileRow label={i.profile.profilePicture}>
              <Avatar className="size-9 rounded-full">
                <AvatarFallback className="rounded-full text-sm">{i.user.name.charAt(0)}{i.user.name.split(" ").pop()?.charAt(0)}</AvatarFallback>
              </Avatar>
            </ProfileRow>

            <ProfileRow label={i.profile.email}>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{i.user.email}</span>
                <Button variant="ghost" size="icon-xs">
                  <Pencil className="size-3.5" />
                </Button>
              </div>
            </ProfileRow>

            <ProfileRow label={i.profile.fullName}>
              <Input
                defaultValue={i.user.name}
                className="h-8 w-48 text-sm"
              />
            </ProfileRow>

            <ProfileRow
              label={i.profile.username}
              description={i.profile.usernameDescription}
            >
              <Input
                defaultValue={i.user.username}
                className="h-8 w-48 text-sm"
              />
            </ProfileRow>
          </div>

          <div className="mt-8 rounded-lg border border-destructive/30 bg-card">
            <div className="divide-y">
              <ProfileRow
                label={i.profile.deleteAccount}
                description={i.profile.deleteAccountDescription}
              >
                <Button variant="outline" className="border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive">
                  {i.profile.deleteAccountButton}
                </Button>
              </ProfileRow>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
