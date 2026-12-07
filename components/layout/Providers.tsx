"use client";
import { ThemeProvider } from "next-themes";
import { MotionConfig } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { I18nProvider } from "@/lib/i18n/client";
import { ensureAnonSession } from "@/lib/supabase/browser";
import { usePathname } from "next/navigation";
import type { Lang } from "@/lib/types";
import { Ic, P } from "@/components/ui/Icons";

/** How long a toast message stays on screen. */
const TOAST_MS = 2400;

type ToastCtx = (msg: string) => void;
const Toast = createContext<ToastCtx>(() => {});
export const useToast = () => useContext(Toast);

function ToastHost({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [key, setKey] = useState(0);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    if (t.current) clearTimeout(t.current);
    setMsg(m);
    setKey((k) => k + 1);
    t.current = setTimeout(() => setMsg(null), TOAST_MS);
  }, []);
  return (
    <Toast.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" className="sr-live">
        {msg && (
          <div className="toast" key={key}>
            <Ic d={P.check} />
            {msg}
          </div>
        )}
      </div>
    </Toast.Provider>
  );
}

function AnonSession() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith("/auth/")) return;
    ensureAnonSession().catch(() => {});
  }, [pathname]);
  return null;
}

export function Providers({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="light"
      enableSystem={false}
      storageKey="cb-theme-v2"
      themes={["light", "dark"]}
      disableTransitionOnChange
    >
      <MotionConfig reducedMotion="user">
        <I18nProvider initial={lang}>
          <ToastHost>
            <AnonSession />
            {children}
          </ToastHost>
        </I18nProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
