"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";

type NavKey = "reservar" | "agenda";

type IndicatorStyle = Record<`--nav-indicator-${string}`, string | number>;

export function Topbar({ businessName }: { businessName: string }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement | null>(null);
  const reservarRef = useRef<HTMLAnchorElement | null>(null);
  const agendaRef = useRef<HTMLAnchorElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [previewKey, setPreviewKey] = useState<NavKey | null>(null);
  const [indicatorStyle, setIndicatorStyle] = useState<IndicatorStyle>({
    ["--nav-indicator-x"]: "0px",
    ["--nav-indicator-width"]: "0px",
    ["--nav-indicator-opacity"]: 0,
  });

  const activeKey: NavKey = pathname.startsWith("/admin") ? "agenda" : "reservar";
  const currentKey = previewKey ?? activeKey;

  useEffect(() => {
    setMounted(true);
  }, []);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const link = currentKey === "reservar" ? reservarRef.current : agendaRef.current;

    if (!nav || !link) {
      return;
    }

    const update = () => {
      const navRect = nav.getBoundingClientRect();
      const linkRect = link.getBoundingClientRect();

      setIndicatorStyle({
        ["--nav-indicator-x"]: `${linkRect.left - navRect.left}px`,
        ["--nav-indicator-width"]: `${linkRect.width}px`,
        ["--nav-indicator-opacity"]: 1,
      });
    };

    update();

    const observer = new ResizeObserver(update);
    observer.observe(nav);
    observer.observe(link);
    window.addEventListener("resize", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [currentKey]);

  return (
    <header className={`topbar${mounted ? " topbar--mounted" : ""}`}>
      <div className="topbar__inner">
        <div>
          <a
            className="topbar__brand"
            href="/#reservar"
            onFocus={() => setPreviewKey("reservar")}
            onBlur={() => setPreviewKey(null)}
          >
            <h1>{businessName}</h1>
          </a>
        </div>

        <nav
          ref={navRef}
          className="topbar__nav"
          style={indicatorStyle as CSSProperties}
          onPointerLeave={() => setPreviewKey(null)}
          onFocusCapture={(event) => {
            const key = (event.target as HTMLElement).dataset.navKey;

            if (key === "reservar" || key === "agenda") {
              setPreviewKey(key);
            }
          }}
          onBlurCapture={(event) => {
            const nextTarget = event.relatedTarget as Node | null;

            if (nextTarget && navRef.current?.contains(nextTarget)) {
              return;
            }

            setPreviewKey(null);
          }}
        >
          <a
            ref={reservarRef}
            href="/#reservar"
            data-nav-key="reservar"
            data-active={currentKey === "reservar"}
            aria-current={currentKey === "reservar" ? "location" : undefined}
            onPointerEnter={() => setPreviewKey("reservar")}
          >
            Reservar
          </a>
          <a
            ref={agendaRef}
            href="/admin"
            data-nav-key="agenda"
            data-active={currentKey === "agenda"}
            aria-current={currentKey === "agenda" ? "page" : undefined}
            onPointerEnter={() => setPreviewKey("agenda")}
          >
            Agenda
          </a>
        </nav>
      </div>
    </header>
  );
}
