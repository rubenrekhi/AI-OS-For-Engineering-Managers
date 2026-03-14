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

  // Summary
  summary: {
    title: "Weekly Summary",
    generate: "Generate Summary",
  },
} as const;

export type Translations = typeof eng;
export default eng;
