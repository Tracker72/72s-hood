// 72's HOOD — Configuration & Role Constants
// Update this file to change navigation labels, main roles, or permission keys.

window.HOOD_CONFIG = {
  appName: "72's HOOD",
  tagline: "MORE THAN A HOOD... IT'S OUR FAMILY",
  sidebarTagline: "FRIENDS • BOND • FOREVER",
  storageKey: "hood72_modular_v2",

  // Main 3 roles — ONLY assignable by Owner
  mainRoles: [
    { id: "owner", label: "Owner", colorClass: "role-owner", hex: "#ff2a3c", rank: 100 },
    { id: "cofounder", label: "Co-founder", colorClass: "role-cofounder", hex: "#00e5ff", rank: 90 },
    { id: "og72", label: "OG 72", colorClass: "role-og72", hex: "#3b82f6", rank: 80 }
  ],

  // Granular permissions for custom Yellow roles
  permissions: [
    { key: "addUsers", label: "Add New Users" },
    { key: "banUsers", label: "Ban / Unban Users" },
    { key: "postUpdates", label: "Post Important Updates" },
    { key: "privateAccess", label: "Private Zone Access" },
    { key: "specialAccess", label: "72's Special Zone Access" }
  ],

  navItems: [
    { id: "home", label: "Home", icon: "home", color: "text-cyan-300" },
    { id: "general-chat", label: "General Chat", icon: "message-square", color: "text-cyan-400" },
    { id: "general-call", label: "General Audio Call", icon: "phone", color: "text-sky-400" },
    { id: "private-chat", label: "Private Chat", icon: "lock", color: "text-red-500" },
    { id: "private-call", label: "Private Video & Screen", icon: "video", color: "text-red-400" },
    { id: "special-zone", label: "72's Special Zone", icon: "star", color: "text-yellow-400", special: true },
    { id: "updates", label: "Important Updates", icon: "megaphone", color: "text-amber-400" },
    { id: "members", label: "Members", icon: "users", color: "text-cyan-400" },
    { id: "control-panel", label: "Control Panel", icon: "shield", color: "text-red-400" },
    { id: "settings", label: "Settings", icon: "settings", color: "text-sky-400" },
    { id: "about", label: "About Us", icon: "info", color: "text-cyan-300" }
  ]
};
