"use client";

import { useState, useEffect, useCallback } from "react";
import {
  LayoutDashboard,
  FileText,
  SlidersHorizontal,
  HelpCircle,
  Search,
  MessageSquare,
  UserCircle,
  Cable,
  Database,
  ChevronRight,
  ChevronsUpDown,
  LogOut,
  Plus,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { t } from "@/lib/i18n";
import type { ChatSessionSummary } from "@/types/database";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";

const i = t();

const mainNav = [
  { labelKey: "dashboard" as const, href: "/dashboard", icon: LayoutDashboard },
];

const bottomNav = [
  { labelKey: "getHelp" as const, href: "/dashboard/help", icon: HelpCircle },
  { labelKey: "search" as const, href: "/dashboard/search", icon: Search },
];

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [showAllSessions, setShowAllSessions] = useState(false);

  const VISIBLE_COUNT = 4;
  const visibleSessions = showAllSessions
    ? sessions
    : sessions.slice(0, VISIBLE_COUNT);
  const hasMore = sessions.length > VISIBLE_COUNT;

  const fetchSessions = useCallback(() => {
    fetch("/api/chat/sessions")
      .then((res) => (res.ok ? res.json() : []))
      .then(setSessions)
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    const handler = () => fetchSessions();
    window.addEventListener("chat-session-created", handler);
    return () => window.removeEventListener("chat-session-created", handler);
  }, [fetchSessions]);

  const handleDelete = useCallback(
    async (e: React.MouseEvent, sessionId: string) => {
      e.preventDefault();
      e.stopPropagation();
      await fetch(`/api/chat/sessions/${sessionId}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (pathname === `/dashboard/chat/${sessionId}`) {
        router.push("/dashboard/chat");
      }
    },
    [pathname, router],
  );

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" tooltip={i.brand.name}>
              <Image
                src="/logo-white.svg"
                alt={i.brand.name}
                width={40}
                height={40}
                className="hidden size-10 dark:block"
              />
              <Image
                src="/logo-black.svg"
                alt={i.brand.name}
                width={40}
                height={40}
                className="block size-10 dark:hidden"
              />
              <span className="truncate text-lg font-bold tracking-wide">
                {i.brand.name}
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{i.nav.home}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNav.map((item) => {
                const label = i.nav[item.labelKey];
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={label}
                      render={<Link href={item.href} />}
                    >
                      <item.icon />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>{i.nav.agentsAndWorkflows}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <Collapsible open={sessionsOpen} onOpenChange={setSessionsOpen}>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname.startsWith("/dashboard/chat")}
                    tooltip={i.nav.sevvy}
                    render={<Link href="/dashboard/chat" />}
                  >
                    <MessageSquare />
                    <span>{i.nav.sevvy}</span>
                  </SidebarMenuButton>
                  {sessions.length > 0 && (
                    <CollapsibleTrigger render={<SidebarMenuAction />}>
                      <ChevronRight
                        className={`transition-transform ${sessionsOpen ? "rotate-90" : ""}`}
                      />
                    </CollapsibleTrigger>
                  )}
                  {sessions.length === 0 && (
                    <SidebarMenuAction
                      showOnHover
                      render={<Link href="/dashboard/chat" />}
                      title={i.chat.newChat}
                    >
                      <Plus />
                    </SidebarMenuAction>
                  )}
                  {sessions.length > 0 && (
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {visibleSessions.map((session) => (
                          <SidebarMenuSubItem
                            key={session.id}
                            className="group/session"
                          >
                            <SidebarMenuSubButton
                              isActive={
                                pathname === `/dashboard/chat/${session.id}`
                              }
                              render={
                                <Link href={`/dashboard/chat/${session.id}`} />
                              }
                            >
                              <span>{session.title || "Untitled"}</span>
                            </SidebarMenuSubButton>
                            <AlertDialog>
                              <AlertDialogTrigger
                                onClick={(e: React.MouseEvent) => e.stopPropagation()}
                                className="absolute top-1 right-1 hidden rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive group-hover/session:block"
                              >
                                <Trash2 className="size-3" />
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete chat?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently delete this chat session. This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={(e: React.MouseEvent) => handleDelete(e, session.id)}
                                  >
                                    {i.chat.deleteSession}
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </SidebarMenuSubItem>
                        ))}
                        {hasMore && (
                          <SidebarMenuSubItem>
                            <button
                              onClick={() =>
                                setShowAllSessions(!showAllSessions)
                              }
                              className="flex w-full items-center gap-1 px-2 py-1 text-xs text-muted-foreground/60 hover:text-muted-foreground"
                            >
                              <span>
                                {showAllSessions
                                  ? "Show less"
                                  : `Show ${sessions.length - VISIBLE_COUNT} more`}
                              </span>
                            </button>
                          </SidebarMenuSubItem>
                        )}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  )}
                </SidebarMenuItem>
              </Collapsible>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname.startsWith("/dashboard/summary")}
                  tooltip={i.nav.weeklyReports}
                  render={<Link href="/dashboard/summary" />}
                >
                  <FileText />
                  <span>{i.nav.weeklyReports}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>{i.settings.title}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname.startsWith("/dashboard/settings")}
                  tooltip={i.nav.preferences}
                  render={<Link href="/dashboard/settings" />}
                >
                  <SlidersHorizontal />
                  <span>{i.nav.preferences}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname.startsWith("/dashboard/profile")}
                  tooltip={i.nav.profile}
                  render={<Link href="/dashboard/profile" />}
                >
                  <UserCircle />
                  <span>{i.nav.profile}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname.startsWith(
                    "/dashboard/connected-accounts",
                  )}
                  tooltip={i.nav.connectedAccounts}
                  render={<Link href="/dashboard/connected-accounts" />}
                >
                  <Cable />
                  <span>{i.nav.connectedAccounts}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname.startsWith("/dashboard/data-scope")}
                  tooltip={i.nav.dataScope}
                  render={<Link href="/dashboard/data-scope" />}
                >
                  <Database />
                  <span>{i.nav.dataScope}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          {bottomNav.map((item) => {
            const label = i.nav[item.labelKey];
            const isActive = pathname.startsWith(item.href);
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  isActive={isActive}
                  tooltip={label}
                  render={<Link href={item.href} />}
                >
                  <item.icon />
                  <span>{label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
        <SidebarSeparator />
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<SidebarMenuButton size="lg" tooltip={i.user.name} />}
              >
                <Avatar className="size-8 rounded-lg">
                  <AvatarFallback className="rounded-lg">
                    {i.user.name.charAt(0)}
                    {i.user.name.split(" ").pop()?.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{i.user.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {i.user.email}
                  </span>
                </div>
                <ChevronsUpDown className="ml-auto size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="min-w-56"
                side={isCollapsed ? "right" : "top"}
                align="end"
                sideOffset={4}
              >
                <DropdownMenuItem>
                  <LogOut />
                  {i.nav.logOut}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
