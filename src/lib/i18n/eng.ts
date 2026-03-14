const eng = {
  // Brand
  brand: {
    name: "SEVINO",
    agentName: "Sevvy",
  },

  // Navigation
  nav: {
    home: "Home",
    dashboard: "Dashboard",
    weeklyReports: "Weekly Reports",
    settings: "Settings",
    getHelp: "Get Help",
    search: "Search",
    logOut: "Log out",
  },

  // User (mock)
  user: {
    name: "Sarah Chen",
    email: "sarah@acmecorp.io",
  },

  // Chat
  chat: {
    emptyState: "Ask anything about your team's work, blockers, or priorities...",
    inputPlaceholder: "Ask, search, or make anything...",
  },

  // Settings
  settings: {
    title: "Settings",
    preferences: "Preferences",
    interfaceAndTheme: "Interface and theme",
    interfaceTheme: "Interface theme",
    interfaceThemeDescription: "Select your interface color scheme",
    light: "Light",
    dark: "Dark",
    systemPreference: "System preference",
    accentColor: "Accent color",
    accentColorDescription: "Choose the accent color used across the interface",
    customColor: "Custom color",
    hexPlaceholder: "#hex",
    apply: "Apply",
  },

  // Color presets
  colors: {
    grey: "Grey",
    blue: "Blue",
    purple: "Purple",
    green: "Green",
    red: "Red",
    orange: "Orange",
    pink: "Pink",
  },

  // Dashboard
  dashboard: {
    subtitle: "Platform Team · Week of Mar 10–14, 2026",
    syncNow: "Sync now",
    ticketsCompleted: "Tickets Completed",
    prsMerged: "PRs Merged",
    activeBlockers: "Active Blockers",
    stalePrs: "Stale PRs >48h",
    vsLastWeek: "vs last week",
    noChange: "no change",
    blockersTitle: "Blockers & Attention Needed",
    viewAll: "View all",
    deliveryPulse: "Delivery Pulse",
    deliveryPulseWeek: "Week of Mar 10–14, 2026",
    shippedThisWeek: "Shipped this week",
    inProgress: "In progress",
    blockedAtRisk: "Blocked / at risk",
    upcomingNextSprint: "Upcoming (next sprint)",
    generateWeeklyReport: "Generate Weekly Report",
    teamActivity: "Team Activity",
    engineer: "Engineer",
    openTickets: "Open Tickets",
    openPRs: "Open PRs",
    lastActivity: "Last Activity",
    status: "Status",
    active: "Active",
    idle: "Idle",
    allMembers: "All Members",
    highLoad: "High Load",
    blocked: "Blocked",
    recentlyActive: "Recently Active",
    searchEngineers: "Search engineers...",
    rowsPerPage: "Rows per page",
    page: "Page",
    of: "of",
    engineers: "engineers",
  },

  // Summary
  summary: {
    title: "Weekly Summary",
    generate: "Generate Summary",
  },
} as const;

export type Translations = typeof eng;
export default eng;
