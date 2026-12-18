import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, Menu, X } from "lucide-react";
import { authApi } from "@/api/auth.api";
import { FALLBACK_PUBLIC_CELLS, usePublicOverview } from "@/api/public.api";
import {
  clearAuthSession,
  getAuthToken,
  getStoredUser,
  type StoredUserSession,
  updateStoredUser,
} from "@/lib/auth-storage";
import { getRoleDestination } from "@/lib/role-redirect";

interface ContributionOpportunity {
  category: string;
  title: string;
  description: string;
}

interface ProcessStep {
  number: string;
  title: string;
  description: string;
}

const CONTRIBUTION_OPPORTUNITIES: ContributionOpportunity[] = [
  {
    category: "TEACH",
    title: "Workshops & guest lectures",
    description: "Share practical skills and examples from your work with MCA and MBA students.",
  },
  {
    category: "COACH",
    title: "Mock interviews",
    description:
      "Help students practise answering technical and HR questions and give them feedback.",
  },
  {
    category: "JUDGE",
    title: "Hackathon judging",
    description: "Review student projects and suggest practical ways to improve them.",
  },
  {
    category: "MENTOR",
    title: "Project mentoring",
    description:
      "Guide final-year student teams on system architecture, research and career readiness.",
  },
];

const PARTICIPATION_STEPS: ProcessStep[] = [
  {
    number: "01",
    title: "Share your expertise",
    description:
      "Alumni register with their IMCC enrollment details and add skills and availability to their profiles.",
  },
  {
    number: "02",
    title: "Receive matched invitations",
    description:
      "College staff invite alumni to cell activities that fit their technical skills and preferred formats.",
  },
  {
    number: "03",
    title: "Record contributions",
    description:
      "Staff record participation after each activity, and verified alumni view approved contributions in their portal.",
  },
];

const NAVIGATION_LINKS = [
  { href: "#ways-to-give-back", label: "Ways to give back" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#campus-cells", label: "Campus cells" },
];

const AlmaLinkMark: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <span className="inline-flex items-center gap-2.5">
    <span
      className={
        compact
          ? "h-9 w-9 rounded-[9px] bg-[#5D5FEF] inline-flex items-center justify-center shrink-0"
          : "h-11 w-11 rounded-[10px] bg-[#5D5FEF] inline-flex items-center justify-center shrink-0"
      }
      aria-hidden="true"
    >
      <svg
        width={compact ? 36 : 44}
        height={compact ? 36 : 44}
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M22 28L18 32C15 35 10 34 9 30C8 28 9 26 11 24L16 19C19 16 23 17 25 19"
          stroke="#C9CAFF"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M22 16L26 12C29 9.00001 34 10 35 14C36 16 35 18 33 20L28 25C25 28 21 27 19 25"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
    <span className="flex flex-col leading-none">
      <span
        className={
          compact
            ? "text-[9px] font-semibold tracking-[0.18em] text-[#A3ADC2] uppercase"
            : "text-[10px] font-semibold tracking-[0.18em] text-[#A3ADC2] uppercase"
        }
      >
        IMCC
      </span>
      <span
        className={
          compact
            ? "text-[18px] font-bold tracking-[-0.03em] text-white leading-[1.15]"
            : "text-[22px] font-bold tracking-[-0.03em] text-white leading-[1.15]"
        }
      >
        AlmaLink
      </span>
    </span>
  </span>
);

export const HomePage: React.FC = () => {
  const [activeUser, setActiveUser] = useState<StoredUserSession | null>(() =>
    getAuthToken() ? getStoredUser() : null
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showScrollCue, setShowScrollCue] = useState(false);
  const mobileButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobilePopoverRef = useRef<HTMLDivElement | null>(null);
  const topSentinelRef = useRef<HTMLDivElement | null>(null);
  const scrollCueRef = useRef<HTMLAnchorElement | null>(null);
  const waysSectionHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const supportsNativePopover =
    typeof HTMLElement !== "undefined" &&
    Object.prototype.hasOwnProperty.call(HTMLElement.prototype, "popover");

  const { data: publicOverview } = usePublicOverview();
  const activeCells =
    publicOverview?.cells && publicOverview.cells.length > 0
      ? publicOverview.cells
      : FALLBACK_PUBLIC_CELLS;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "AlmaLink — IMCC Alumni Network | MES IMCC Pune";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      clearAuthSession();
      setActiveUser(null);
      return;
    }

    let cancelled = false;
    authApi
      .getActiveSession()
      .then(({ user, alumniVerificationStatus }) => {
        if (cancelled) return;
        const merged: StoredUserSession = {
          ...getStoredUser(),
          ...user,
          alumniVerificationStatus,
        };
        updateStoredUser(() => merged);
        setActiveUser(merged);
      })
      .catch(() => {
        if (!cancelled) {
          clearAuthSession();
          setActiveUser(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const buttonEl = mobileButtonRef.current;
    const popoverEl = mobilePopoverRef.current;
    if (!buttonEl || !popoverEl) return;

    if (supportsNativePopover) {
      buttonEl.setAttribute("popovertarget", "homepage-mobile-nav");
      buttonEl.setAttribute("popovertargetaction", "toggle");
      popoverEl.setAttribute("popover", "auto");
    } else {
      buttonEl.removeAttribute("popovertarget");
      buttonEl.removeAttribute("popovertargetaction");
      popoverEl.removeAttribute("popover");
    }

    const handleToggle = (event: Event) => {
      const toggleEvent = event as Event & { newState?: string };
      if (toggleEvent.newState) {
        setMobileMenuOpen(toggleEvent.newState === "open");
      }
    };

    const mediaQuery = window.matchMedia("(min-width: 768px)");
    const handleBreakpointChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        const popoverTarget = popoverEl as HTMLDivElement & { hidePopover?: () => void };
        if (supportsNativePopover && popoverTarget.hidePopover) {
          try {
            popoverTarget.hidePopover();
          } catch {}
        }
        setMobileMenuOpen(false);
      }
    };

    popoverEl.addEventListener("toggle", handleToggle);
    mediaQuery.addEventListener("change", handleBreakpointChange);
    return () => {
      popoverEl.removeEventListener("toggle", handleToggle);
      mediaQuery.removeEventListener("change", handleBreakpointChange);
    };
  }, [supportsNativePopover]);

  const closeMobileMenu = () => {
    const popoverEl = mobilePopoverRef.current as
      | (HTMLDivElement & {
          hidePopover?: () => void;
        })
      | null;
    if (supportsNativePopover && popoverEl?.hidePopover) {
      try {
        popoverEl.hidePopover();
      } catch {
        setMobileMenuOpen(false);
      }
    } else {
      setMobileMenuOpen(false);
    }
  };

  useEffect(() => {
    const sentinelEl = topSentinelRef.current;
    if (!sentinelEl) return;

    let isNearTop = true;

    const updateCueVisibility = () => {
      const canScrollDown = document.documentElement.scrollHeight - window.innerHeight > 80;
      const nextVisible = isNearTop && canScrollDown;
      if (!nextVisible && document.activeElement === scrollCueRef.current) {
        waysSectionHeadingRef.current?.focus({ preventScroll: true });
      }
      setShowScrollCue(nextVisible);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isNearTop = entry.isIntersecting;
        updateCueVisibility();
      },
      { rootMargin: "96px 0px 0px 0px", threshold: 0 }
    );

    observer.observe(sentinelEl);
    window.addEventListener("resize", updateCueVisibility);
    updateCueVisibility();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateCueVisibility);
    };
  }, []);

  const handleMobileMenuClick = () => {
    if (!supportsNativePopover) {
      setMobileMenuOpen((prev) => !prev);
    }
  };

  const handleSignOut = async () => {
    await authApi.logout();
    setActiveUser(null);
  };

  const isAuthenticated = Boolean(activeUser?.role);
  const workspaceDestination = isAuthenticated
    ? getRoleDestination(activeUser, activeUser?.alumniVerificationStatus ?? null)
    : null;

  const stats = publicOverview?.stats;
  const hasLiveStats = Boolean(
    stats && (stats.verifiedAlumniCount > 0 || stats.publishedActivitiesCount > 0)
  );

  return (
    <div className="min-h-dvh flex flex-col bg-white text-[#202435]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-[#5148D8] px-4 py-2.5 text-sm font-semibold text-white shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Skip to main content
      </a>

      {/* ================================================================ */}
      {/* SITE HEADER (Compact Single-Row Nav)                             */}
      {/* ================================================================ */}
      <header className="sticky top-0 z-40 bg-[#161D2C]/95 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1440px] mx-auto h-16 px-5 sm:px-8 lg:px-16 xl:px-24 flex items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="IMCC AlmaLink home"
            className="rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9D98FF] shrink-0"
          >
            <AlmaLinkMark compact />
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-2.5 sm:gap-3">
            <ul className="hidden md:flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/[0.08] p-1">
              {NAVIGATION_LINKS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="inline-flex items-center min-h-[32px] rounded-full px-3.5 py-1 text-[13px] font-medium text-[#CCD0E1] hover:text-white hover:bg-white/[0.08] transition-colors whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>

            {workspaceDestination ? (
              <Link
                to={workspaceDestination.path}
                state={workspaceDestination.state}
                className="min-h-[36px] inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-[13px] sm:text-sm font-semibold text-white whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF] shrink-0"
              >
                <span className="sm:hidden">Workspace</span>
                <span className="hidden sm:inline">{workspaceDestination.label}</span>
                <span aria-hidden="true" className="text-base leading-none">
                  →
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#CCD0E1] hover:text-white hover:bg-white/[0.06] whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
                >
                  Register
                </Link>
                <Link
                  to="/login"
                  className="min-h-[36px] inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-[13px] sm:text-sm font-semibold text-white whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF] shrink-0"
                >
                  <span>Sign in</span>
                  <span aria-hidden="true" className="text-base leading-none">
                    →
                  </span>
                </Link>
              </div>
            )}

            <button
              ref={mobileButtonRef}
              type="button"
              onClick={handleMobileMenuClick}
              aria-controls="homepage-mobile-nav"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close section navigation" : "Open section navigation"}
              className="md:hidden homepage-menu-trigger min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-[#CCD0E1] hover:text-white hover:bg-white/[0.1] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
            >
              {mobileMenuOpen ? (
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <Menu className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </button>

            <div
              id="homepage-mobile-nav"
              ref={mobilePopoverRef}
              hidden={!supportsNativePopover && !mobileMenuOpen}
              className="homepage-mobile-popover md:hidden rounded-xl bg-[#1D263B] border border-[#39445D] p-3 shadow-2xl text-white"
            >
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A3ADC2]">
                MES IMCC Pune
              </p>
              <ul className="space-y-1">
                {NAVIGATION_LINKS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      onClick={closeMobileMenu}
                      className="min-h-[44px] flex items-center rounded-lg px-2.5 py-2 text-sm font-medium text-[#CCD0E1] hover:bg-white/10 hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
                {!workspaceDestination && (
                  <li className="pt-1 mt-1 border-t border-[#30394E]">
                    <Link
                      to="/register"
                      onClick={closeMobileMenu}
                      className="min-h-[44px] flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-semibold text-[#C4C3FF] hover:bg-white/10 hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
                    >
                      <span>Register as an alumnus</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          </nav>
        </div>
      </header>

      {/* ================================================================ */}
      {/* MAIN CONTENT                                                     */}
      {/* ================================================================ */}
      <main className="flex-1 relative">
        <div
          ref={topSentinelRef}
          aria-hidden="true"
          className="absolute top-0 left-0 h-px w-full pointer-events-none"
        />
        {/* -------------------------------------------------------------- */}
        {/* BAND 1: CAMPUS WELCOME HERO (Figma 3509:62)                    */}
        {/* -------------------------------------------------------------- */}
        <section className="bg-[#161D2C] text-white">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-16 xl:px-24 pt-12 pb-14 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-[72px]">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] xl:grid-cols-[minmax(0,1fr)_618px] items-center gap-10 lg:gap-12 xl:gap-[68px]">
              {/* Left Column: Welcome Message & Actions */}
              <div className="space-y-7">
                <div className="space-y-3.5">
                  <div className="inline-flex items-center gap-2.5">
                    <span className="w-7 h-[2px] bg-[#9D98FF] shrink-0" aria-hidden="true" />
                    <span className="text-xs font-semibold tracking-[0.133em] text-[#C4C3FF] uppercase">
                      THE IMCC ALUMNI NETWORK
                    </span>
                  </div>

                  <h1
                    id="main-content"
                    tabIndex={-1}
                    className="text-[clamp(2.375rem,1.55rem+3.2vw,4.3125rem)] font-bold leading-[1.06] tracking-[-0.05em] [text-wrap:balance] focus:outline-none"
                  >
                    <span className="block text-white">Stay connected.</span>
                    <span className="block text-[#C4C3FF]">Give back.</span>
                  </h1>

                  <p className="text-[clamp(1rem,0.95rem+0.35vw,1.125rem)] font-normal leading-[1.61] text-[#CCD0E1] max-w-[52ch] [text-wrap:pretty]">
                    AlmaLink brings IMCC alumni and college staff together to share expertise,
                    organise campus activities and recognise alumni contributions.
                  </p>
                </div>

                {/* Primary & Secondary CTAs */}
                <div className="flex flex-wrap items-center gap-3">
                  {workspaceDestination ? (
                    <>
                      <Link
                        to={workspaceDestination.path}
                        state={workspaceDestination.state}
                        className="min-h-[44px] inline-flex items-center justify-center gap-3 rounded-lg bg-[#5148D8] hover:bg-[#463BC3] px-[22px] py-[15px] text-[15px] font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
                      >
                        <span>{workspaceDestination.label}</span>
                        <span aria-hidden="true" className="text-[17px] leading-none">
                          →
                        </span>
                      </Link>
                      <a
                        href="#campus-cells"
                        className="min-h-[44px] inline-flex items-center justify-center gap-3 rounded-lg border border-[#667088] hover:border-[#9D98FF] hover:bg-white/5 px-[22px] py-[15px] text-[15px] font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
                      >
                        <span>Explore campus cells</span>
                        <span aria-hidden="true" className="text-[17px] leading-none">
                          →
                        </span>
                      </a>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/login"
                        className="min-h-[44px] inline-flex items-center justify-center gap-3 rounded-lg bg-[#5148D8] hover:bg-[#463BC3] px-[22px] py-[15px] text-[15px] font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
                      >
                        <span>Sign in to AlmaLink</span>
                        <span aria-hidden="true" className="text-[17px] leading-none">
                          →
                        </span>
                      </Link>
                      <Link
                        to="/register"
                        className="min-h-[44px] inline-flex items-center justify-center gap-3 rounded-lg border border-[#667088] hover:border-[#9D98FF] hover:bg-white/5 px-[22px] py-[15px] text-[15px] font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
                      >
                        <span>Register as an alumnus</span>
                        <span aria-hidden="true" className="text-[17px] leading-none">
                          →
                        </span>
                      </Link>
                    </>
                  )}
                </div>

                {/* Contextual Footer Line */}
                {isAuthenticated ? (
                  <p className="text-xs sm:text-[13px] text-[#A3ADC2]">
                    Signed in as{" "}
                    <span className="font-semibold text-white">
                      {activeUser?.fullName || activeUser?.email}
                    </span>
                    {" · "}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="font-semibold text-[#C4C3FF] hover:text-white underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF] rounded"
                    >
                      Sign out
                    </button>
                  </p>
                ) : (
                  <p className="text-xs sm:text-[13px] text-[#A3ADC2]">
                    MCA &amp; MBA alumni · Verified against IMCC records · Pune, Since 1983
                  </p>
                )}
              </div>

              {/* Right Column: Campus Photograph & Caption */}
              <figure className="bg-[#20293C] rounded-2xl overflow-hidden border border-[#2D384F] shadow-xl">
                <img
                  src="/campus-life-hero.jpg"
                  alt="Students walking across the brick courtyard of the IMCC campus in Pune"
                  width={1200}
                  height={896}
                  fetchPriority="high"
                  decoding="async"
                  className="w-full aspect-[1200/896] object-cover block"
                />
                <figcaption className="px-[18px] py-[13px] flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-white">Campus life at IMCC</span>
                  <span className="text-[#CCD0E1]">Pune, Maharashtra</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* BAND 2: WAYS TO GIVE BACK (Figma 3509:63)                      */}
        {/* -------------------------------------------------------------- */}
        <section id="ways-to-give-back" className="bg-[#F7F7FC]">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-16 xl:px-24 py-14 lg:py-[62px]">
            <div className="flex flex-col lg:flex-row lg:items-center gap-8 lg:gap-12 xl:gap-[72px]">
              {/* Left Intro Column */}
              <div className="lg:w-[380px] xl:w-[430px] shrink-0 space-y-3">
                <p className="text-xs font-semibold tracking-[0.12em] text-[#463BC3] uppercase">
                  WAYS TO GIVE BACK
                </p>
                <h2
                  ref={waysSectionHeadingRef}
                  tabIndex={-1}
                  className="text-[clamp(1.75rem,1.3rem+1.8vw,2.5625rem)] font-bold leading-[1.17] tracking-[-0.03em] text-[#202435] [text-wrap:balance] focus:outline-none"
                >
                  Bring your expertise back to campus.
                </h2>
                <p className="text-base font-normal leading-[1.5] text-[#545D73] [text-wrap:pretty]">
                  IMCC alumni can help students put what they learn into practice and prepare for
                  their first roles.
                </p>
              </div>

              {/* Right Structured List Card */}
              <div className="flex-1 bg-white border border-[#DFE2EE] rounded-[14px] divide-y divide-[#DFE2EE]">
                {CONTRIBUTION_OPPORTUNITIES.map((item) => (
                  <div
                    key={item.category}
                    className="px-5 py-5 sm:px-6 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5"
                  >
                    <span className="sm:w-[82px] shrink-0 text-xs font-semibold tracking-[0.1em] text-[#463BC3] uppercase">
                      {item.category}
                    </span>
                    <div className="space-y-1">
                      <h3 className="text-[19px] font-bold leading-[1.32] text-[#202435]">
                        {item.title}
                      </h3>
                      <p className="text-[15px] leading-[1.53] text-[#545D73] [text-wrap:pretty]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* BAND 3: HOW IT WORKS (Figma 3509:64)                           */}
        {/* -------------------------------------------------------------- */}
        <section id="how-it-works" className="bg-white">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-16 xl:px-24 py-14 lg:py-[58px] space-y-7">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-[0.12em] text-[#463BC3] uppercase">
                HOW IT WORKS
              </p>
              <h2 className="text-[clamp(1.625rem,1.25rem+1.5vw,2.25rem)] font-bold leading-[1.22] tracking-[-0.028em] text-[#202435] [text-wrap:balance]">
                From invitation to recognition
              </h2>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-[30px]">
              {PARTICIPATION_STEPS.map((step) => (
                <li key={step.number} className="border-t border-[#DFE2EE] pt-4 space-y-2">
                  <span className="block text-[13px] font-semibold tracking-[0.07em] text-[#463BC3]">
                    {step.number}
                  </span>
                  <h3 className="text-[19px] font-bold leading-[1.37] text-[#202435]">
                    {step.title}
                  </h3>
                  <p className="text-[15px] leading-[1.53] text-[#545D73] [text-wrap:pretty]">
                    {step.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* BAND 4: CAMPUS CELLS & PORTAL ACCESS (Project-Aligned Section) */}
        {/* -------------------------------------------------------------- */}
        <section id="campus-cells" className="bg-[#F7F7FC] border-t border-[#DFE2EE]">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-16 xl:px-24 py-14 lg:py-[62px] space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-2 max-w-[62ch]">
                <p className="text-xs font-semibold tracking-[0.12em] text-[#463BC3] uppercase">
                  CAMPUS CELLS &amp; PORTALS
                </p>
                <h2 className="text-[clamp(1.625rem,1.25rem+1.5vw,2.25rem)] font-bold leading-[1.22] tracking-[-0.028em] text-[#202435] [text-wrap:balance]">
                  Organised around IMCC&apos;s campus cells
                </h2>
                <p className="text-[15px] leading-[1.53] text-[#545D73] [text-wrap:pretty]">
                  Each cell coordinates guest sessions, hackathons, placements and mentoring within
                  its own faculty workspace while keeping alumni contact details private.
                </p>
              </div>

              {hasLiveStats && stats && (
                <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#545D73]">
                  <div className="flex items-baseline gap-1.5">
                    <dt className="sr-only">Active cells</dt>
                    <dd className="font-bold text-[#202435]">{stats.activeCellsCount}</dd>
                    <dd>active cells</dd>
                  </div>
                  {stats.verifiedAlumniCount > 0 && (
                    <div className="flex items-baseline gap-1.5">
                      <dt className="sr-only">Verified alumni</dt>
                      <dd className="font-bold text-[#202435]">{stats.verifiedAlumniCount}</dd>
                      <dd>verified alumni</dd>
                    </div>
                  )}
                  {stats.publishedActivitiesCount > 0 && (
                    <div className="flex items-baseline gap-1.5">
                      <dt className="sr-only">Campus activities</dt>
                      <dd className="font-bold text-[#202435]">{stats.publishedActivitiesCount}</dd>
                      <dd>campus activities</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>

            {/* Active Campus Cells Grid */}
            <div className="bg-white border border-[#DFE2EE] rounded-[14px] divide-y divide-[#DFE2EE]">
              {activeCells.map((cell) => (
                <div
                  key={cell.code}
                  className="px-5 py-4 sm:px-6 sm:py-4.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-5"
                >
                  <span className="sm:w-[82px] shrink-0 font-mono text-xs font-semibold tracking-[0.08em] text-[#463BC3] uppercase">
                    {cell.code}
                  </span>
                  <div className="flex-1 flex flex-col lg:flex-row lg:items-baseline lg:justify-between gap-1 lg:gap-6">
                    <h3 className="text-[17px] font-bold leading-[1.35] text-[#202435] shrink-0">
                      {cell.name}
                    </h3>
                    {cell.description && (
                      <p className="text-sm leading-[1.5] text-[#545D73] lg:text-right [text-wrap:pretty]">
                        {cell.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Unified Shared Gateway Callout */}
            <div className="bg-white border border-[#DFE2EE] rounded-[14px] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-[68ch]">
                <p className="text-xs font-semibold tracking-[0.1em] text-[#463BC3] uppercase">
                  SHARED PORTAL ACCESS
                </p>
                <h3 className="text-xl font-bold leading-[1.3] text-[#202435]">
                  One sign-in for alumni, coordinators and college staff
                </h3>
                <p className="text-[15px] leading-[1.55] text-[#545D73] [text-wrap:pretty]">
                  Your role automatically opens your workspace. New MCA and MBA graduates register
                  with their enrollment details for record verification, while staff accounts are
                  activated through invitation emails. Alumni profiles and contribution records
                  remain strictly private from other alumni.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {workspaceDestination ? (
                  <Link
                    to={workspaceDestination.path}
                    state={workspaceDestination.state}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#5148D8] hover:bg-[#463BC3] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#463BC3]"
                  >
                    <span>{workspaceDestination.label}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#5148D8] hover:bg-[#463BC3] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#463BC3]"
                    >
                      <span>Sign in to AlmaLink</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                    <Link
                      to="/register"
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-[#DFE2EE] hover:border-[#463BC3] px-4 py-2.5 text-sm font-semibold text-[#202435] whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#463BC3]"
                    >
                      <span>Register as an alumnus</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ================================================================ */}
      {/* FLOATING SCROLL-DOWN INDICATOR                                   */}
      {/* ================================================================ */}
      <div
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-30 transition-all duration-300 ${
          showScrollCue
            ? "opacity-100 translate-y-0 visible"
            : "opacity-0 translate-y-3 invisible pointer-events-none"
        }`}
        aria-hidden={!showScrollCue}
      >
        <a
          ref={scrollCueRef}
          href="#ways-to-give-back"
          tabIndex={showScrollCue ? undefined : -1}
          aria-label="Scroll down to ways to give back"
          className="scroll-cue-float h-11 w-11 rounded-full bg-[#161D2C]/90 backdrop-blur-md border border-white/25 ring-1 ring-slate-900/15 hover:border-[#9D98FF] hover:bg-[#1E273B] text-[#C4C3FF] hover:text-white shadow-[0_8px_24px_rgba(15,23,42,0.35)] inline-flex items-center justify-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
        >
          <ArrowDown className="h-4.5 w-4.5" aria-hidden="true" />
        </a>
      </div>

      {/* ================================================================ */}
      {/* SITE FOOTER (Figma 3509:65)                                      */}
      {/* ================================================================ */}
      <footer className="bg-[#161D2C] text-white">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-16 xl:px-24 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <Link
              to="/"
              aria-label="IMCC AlmaLink home"
              className="rounded-lg w-fit focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9D98FF]"
            >
              <AlmaLinkMark />
            </Link>
            <div className="text-[13px] leading-[1.46] space-y-0.5">
              <p className="font-semibold text-white">
                MES Institute of Management &amp; Career Courses
              </p>
              <p className="text-[#CCD0E1]">Pune, Maharashtra</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[13px] text-[#CCD0E1]">Need help?</span>
            <a
              href="mailto:alumni@imcc.mespune.in"
              className="min-h-[44px] inline-flex items-center rounded-lg border border-[#39445D] hover:border-[#667088] hover:bg-white/5 px-[13px] py-2.5 text-[13px] font-semibold text-[#DDDBFF] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D98FF]"
            >
              alumni@imcc.mespune.in
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
