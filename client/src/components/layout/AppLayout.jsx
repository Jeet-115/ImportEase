import { MotionConfig, motion } from "framer-motion";
import { FiBook, FiDatabase, FiHome, FiLogOut } from "react-icons/fi";
import { useEffect, useState } from "react";
import { Toaster } from "react-hot-toast";
import { NavLink, Outlet, useLocation, useMatch } from "react-router-dom";
import GoToPalette from "../GoToPalette.jsx";
import ShortcutHelp from "../ShortcutHelp.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useActionKeys } from "../../hooks/useActionKeys.js";
import { useGlobalKeys } from "../../hooks/useGlobalKeys.js";
import { useHotkey } from "../../hooks/useHotkey.js";
import { fetchCompanyMasterById } from "../../services/companymasterservices";
import { getPlanRestrictionMessage } from "../../utils/planAccess.js";
import logo from "/logo.png";

const AppLayout = () => {
  const { user, logout, isPlanRestricted } = useAuth();
  const location = useLocation();
  const companyMatch = useMatch("/company/:companyId/*");
  const companyId = companyMatch?.params?.companyId;
  useGlobalKeys();
  useActionKeys();

  const [palette, setPalette] = useState(null); // null | "goto" | "client"
  const [helpOpen, setHelpOpen] = useState(false);
  useHotkey("alt+g", () => setPalette("goto"));
  useHotkey("f3", () => setPalette(companyId ? "client" : "goto"));
  useHotkey("f1", () => setHelpOpen(true));

  // Show which client is open in the top bar.
  const [clientName, setClientName] = useState({ id: null, name: "" });
  useEffect(() => {
    if (!companyId) return undefined;
    let cancelled = false;
    fetchCompanyMasterById(companyId)
      .then(({ data }) => {
        if (!cancelled) setClientName({ id: companyId, name: data?.companyName || "" });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [companyId]);
  const activeClient = clientName.id === companyId ? clientName.name : "";

  const isHome = location.pathname === "/";
  const isHub = Boolean(companyId) && location.pathname === `/company/${companyId}`;
  const keyHints = [
    ...(isHome
      ? [["Type", "Search clients"], ["↑ ↓", "Move"], ["Enter", "Open"]]
      : []),
    ...(isHub ? [["Letter", "Open task"], ["↑ ↓", "Move"], ["Enter", "Open"]] : []),
    ...(location.pathname === "/data" ? [["E", "Export"], ["I", "Import file"]] : []),
    ...(isHome ? [] : [["Esc", "Back"]]),
    ["Ctrl+H", "Clients"],
    ["Alt+G", "Go To", () => setPalette("goto")],
    ...(companyId ? [["F3", "Change client", () => setPalette("client")]] : []),
    ["F1", "All shortcuts", () => setHelpOpen(true)],
  ];

  const planLabel = user?.isMaster
    ? "Master"
    : isPlanRestricted
      ? user?.planStatus === "expired"
        ? "Expired"
        : "Inactive"
      : "Active";

  const planClass = user?.isMaster
    ? "ie-plan-badge ie-plan-badge--master"
    : isPlanRestricted
      ? "ie-plan-badge ie-plan-badge--warn"
      : "ie-plan-badge ie-plan-badge--active";

  return (
    <MotionConfig reducedMotion="user">
    <div className="ie-app-bg flex min-h-screen flex-col">
      <header className="ie-topbar sticky top-0 z-30">
        <div className="ie-topbar-inner">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={logo}
              alt=""
              className="h-9 w-9 shrink-0 rounded-lg shadow-sm ring-1 ring-white/15"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-white">
                ImportEase
              </p>
              <p className="truncate text-xs font-medium text-teal-300/90">
                {companyId
                  ? activeClient || "Client workspace active"
                  : "Select a client to begin"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className={planClass}>{planLabel}</span>
            <div className="hidden max-w-[180px] truncate text-right sm:block">
              <p className="truncate text-xs font-medium text-slate-200">
                {user?.email}
              </p>
              {isPlanRestricted && !user?.isMaster ? (
                <p className="truncate text-xs text-amber-300/90">
                  {getPlanRestrictionMessage(user?.planStatus)}
                </p>
              ) : (
                <p className="text-xs text-slate-500">Signed in</p>
              )}
            </div>
            <button
              type="button"
              onClick={logout}
              className="ie-topbar-btn"
              title="Sign out"
            >
              <FiLogOut />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        <nav className="ie-subnav" aria-label="Main navigation">
          <div className="ie-subnav-group">
            <span className="ie-subnav-label">Navigate</span>
            <div className="ie-subnav-pills">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  ["ie-nav-pill", isActive ? "ie-nav-pill--active" : ""]
                    .filter(Boolean)
                    .join(" ")
                }
              >
                <FiHome size={14} aria-hidden />
                Clients
              </NavLink>
              <NavLink
                to="/ledger-names"
                className={({ isActive }) =>
                  ["ie-nav-pill", isActive ? "ie-nav-pill--active" : ""]
                    .filter(Boolean)
                    .join(" ")
                }
              >
                <FiBook size={14} aria-hidden />
                Ledger names
              </NavLink>
              <NavLink
                to="/data"
                className={({ isActive }) =>
                  ["ie-nav-pill", isActive ? "ie-nav-pill--active" : ""]
                    .filter(Boolean)
                    .join(" ")
                }
              >
                <FiDatabase size={14} aria-hidden />
                Backup and move data
              </NavLink>
              {companyId ? (
                <NavLink
                  to={`/company/${companyId}`}
                  className={({ isActive }) =>
                    [
                      "ie-nav-pill",
                      isActive && location.pathname === `/company/${companyId}`
                        ? "ie-nav-pill--active"
                        : location.pathname.startsWith(`/company/${companyId}`)
                          ? "ie-nav-pill--active"
                          : "",
                    ]
                      .filter(Boolean)
                      .join(" ")
                  }
                >
                  {activeClient ? `${activeClient} — tasks` : "Client features"}
                </NavLink>
              ) : null}
            </div>
          </div>
        </nav>
      </header>

      <motion.main
        key={location.pathname}
        className="relative z-10 flex-1 px-4 pb-14 pt-6 sm:px-6 sm:pt-8"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.12 }}
      >
        <div className="mx-auto w-full max-w-7xl">
          <Outlet />
        </div>
      </motion.main>

      <footer
        className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 bg-white/95 px-4 py-1.5 text-xs text-slate-600"
        aria-label="Keyboard shortcuts"
      >
        {keyHints.map(([key, label, onClick]) =>
          onClick ? (
            <button
              key={key + label}
              type="button"
              onClick={onClick}
              className="inline-flex items-center gap-1.5 rounded px-1 hover:bg-slate-100"
            >
              <kbd className="ie-kbd">{key}</kbd>
              {label}
            </button>
          ) : (
            <span key={key + label} className="inline-flex items-center gap-1.5">
              <kbd className="ie-kbd">{key}</kbd>
              {label}
            </span>
          ),
        )}
      </footer>

      {palette ? (
        <GoToPalette
          mode={palette}
          companyId={companyId}
          onClose={() => setPalette(null)}
        />
      ) : null}
      <ShortcutHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      {/* Inline status boxes already announce to screen readers; toasts stay silent. */}
      <Toaster
        position="bottom-right"
        containerStyle={{ bottom: 48 }}
        toastOptions={{
          duration: 5000,
          style: { fontSize: "0.875rem" },
          ariaProps: { role: "status", "aria-live": "off" },
        }}
      />
    </div>
    </MotionConfig>
  );
};

export default AppLayout;
