"use client";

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
  ChevronsUpDown,
  LogOut,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/lib/i18n";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
  SidebarMenuButton,
  SidebarMenuItem,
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
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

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
              <span className="truncate text-lg font-bold tracking-wide">{i.brand.name}</span>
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
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname.startsWith("/dashboard/chat")}
                  tooltip={i.nav.sevvy}
                  render={<Link href="/dashboard/chat" />}
                >
                  <MessageSquare />
                  <span>{i.nav.sevvy}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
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
                  isActive={pathname.startsWith("/dashboard/connected-accounts")}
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
                render={
                  <SidebarMenuButton size="lg" tooltip={i.user.name} />
                }
              >
                <Avatar className="size-8 rounded-lg">
                  <AvatarFallback className="rounded-lg">{i.user.name.charAt(0)}{i.user.name.split(" ").pop()?.charAt(0)}</AvatarFallback>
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
