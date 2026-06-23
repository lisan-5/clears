import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ArrowDown, Check, Lock, Mail, Twitter, Linkedin, Coffee, MessageSquare, Share2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { supabase as _supabase } from "@/integrations/supabase/client";
// Database types regenerate on a delay — cast for newly added tables.
const supabase = _supabase as unknown as {
  from: (table: string) => {
    insert: (values: Record<string, unknown>) => Promise<{ error: { code?: string; message: string } | null }>;
  };
};
import dailyBrief from "@/assets/daily-brief.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Clears — Your AI chief of staff for email" },
      {
        name: "description",
        content:
          "Clears reads your entire Gmail inbox and tells you what actually matters — who's waiting on a reply, what you forgot to follow up on, deadlines, and what's just noise. Join the waitlist.",
      },
      { property: "og:title", content: "Clears — Your AI chief of staff for email" },
      {
        property: "og:description",
        content:
          "Calm clarity for a chaotic inbox. A daily brief of what actually matters. Join the founding members.",
      },
    ],
  }),
  component: Landing,
});

// ---------- Reveal-on-scroll helper ----------
function Reveal({ children, delay = 0, as: As = "div", className = "" }: { children: React.ReactNode; delay?: number; as?: any; className?: string }) {
  const ref = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return (
    <As
      ref={ref as any}
      style={{ transitionDelay: `${delay}ms` }}
      className={`${className} transition-all duration-700 ease-out ${shown ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}
    >
      {children}
    </As>
  );
}

// ---------- Scroll progress bar ----------
function ScrollProgress() {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      const p = max > 0 ? h.scrollTop / max : 0;
      if (ref.current) ref.current.style.transform = `scaleX(${p})`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  return <div ref={ref} className="scroll-progress" aria-hidden />;
}

// ---------- Rotating word (kinetic headline) ----------
function RotatingWord({ words, interval = 2200 }: { words: string[]; interval?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);
  return (
    <span className="relative inline-block align-baseline overflow-hidden" style={{ height: "1em", lineHeight: 1 }}>
      <span className="invisible whitespace-nowrap italic">{words.reduce((a, b) => (a.length >= b.length ? a : b))}</span>
      {words.map((w, idx) => (
        <span
          key={w}
          aria-hidden={idx !== i}
          className="absolute inset-0 italic text-primary transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: idx === i ? "translateY(0)" : idx === (i - 1 + words.length) % words.length ? "translateY(-110%)" : "translateY(110%)",
            opacity: idx === i ? 1 : 0,
          }}
        >
          {w}
        </span>
      ))}
    </span>
  );
}

// ---------- Marquee strip ----------
function Marquee({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden border-y border-border bg-background py-5 select-none">
      <div className="marquee-track gap-12 font-mono text-sm text-muted-foreground">
        {row.map((s, i) => (
          <span key={i} className="flex items-center gap-12">
            <span className="opacity-70">{s}</span>
            <span aria-hidden className="h-1 w-1 rounded-full bg-primary/60" />
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------- Live Triage ----------
type Verdict = "reply" | "deadline" | "important" | "waiting" | "trash" | "spam";
type DemoEmail = { from: string; subject: string; preview: string; verdict: Verdict };

const DEMO_EMAILS: DemoEmail[] = [
  { from: "Samira Haddad", subject: "Partnership proposal — final version", preview: "Hi Alex, attaching the v3 we discussed. Quick yes or no would unblock us…", verdict: "reply" },
  { from: "Stripe", subject: "Invoice #2204 is overdue", preview: "Your last invoice has been outstanding for 14 days. Auto-charge failed.", verdict: "deadline" },
  { from: "Mom 💛", subject: "are we still on for sunday?", preview: "small dinner, nothing fancy. let me know by friday so I can plan!", verdict: "important" },
  { from: "Notion", subject: "Your workspace renews in 3 days", preview: "Pro plan renews on the 26th. Cancel or change plan from your settings.", verdict: "deadline" },
  { from: "Jordan Lee", subject: "Re: Project update — pinging again", preview: "Hey, didn't hear back on this. Are we still good for Thursday demo?", verdict: "reply" },
  { from: "shop@megaglow", subject: "🔥 60% OFF — last chance lash serum!!!", preview: "Tonight only! Don't miss your exclusive savings…", verdict: "spam" },
  { from: "Casey Mille", subject: "Feedback on Q2 plan (waiting since May 14)", preview: "Just a gentle nudge — would love your thoughts when you have a sec.", verdict: "waiting" },
  { from: "newsletter@grindset", subject: "10 founder habits you're missing", preview: "Open this to find out the morning routine of 9-figure CEOs…", verdict: "trash" },
  { from: "Boss", subject: "thoughts on the deck?", preview: "saw the draft, mostly great. couple of comments on slide 4 — see attached.", verdict: "important" },
  { from: "support@randomtool", subject: "Confirm your subscription", preview: "Hi! Please verify your email address by clicking the link below…", verdict: "trash" },
];

const VERDICT_META: Record<Verdict, { label: string; bg: string; fg: string; sym: string; out: "left" | "right" }> = {
  reply:     { label: "Needs reply",  bg: "bg-primary",                      fg: "text-primary-foreground", sym: "↩", out: "right" },
  deadline:  { label: "Deadline",     bg: "bg-foreground",                   fg: "text-background",         sym: "⏱", out: "right" },
  important: { label: "Important",    bg: "bg-amber-500",                    fg: "text-amber-50",           sym: "★", out: "right" },
  waiting:   { label: "Waiting on",   bg: "bg-card border border-foreground",fg: "text-foreground",         sym: "⏳", out: "right" },
  trash:     { label: "Trash",        bg: "bg-muted",                        fg: "text-muted-foreground",   sym: "🗑", out: "left" },
  spam:      { label: "Spam",         bg: "bg-destructive",                  fg: "text-destructive-foreground", sym: "✕", out: "left" },
};

function LiveTriage() {
  const [feed, setFeed] = useState<{ key: number; email: DemoEmail; status: "incoming" | "stamped" | "leaving" }[]>(() =>
    DEMO_EMAILS.slice(0, 4).map((e, i) => ({ key: i, email: e, status: "incoming" })),
  );
  const counter = useRef(4);
  const stats = useRef({ reply: 3, deadline: 2, trash: 18, spam: 7 });
  const [, force] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setFeed((cur) => {
        if (cur.length === 0) return cur;
        // Stamp the top item
        const top = cur[0];
        return [{ ...top, status: "stamped" }, ...cur.slice(1)];
      });

      setTimeout(() => {
        setFeed((cur) => {
          if (cur.length === 0) return cur;
          return [{ ...cur[0], status: "leaving" }, ...cur.slice(1)];
        });
      }, 700);

      setTimeout(() => {
        setFeed((cur) => {
          const next = cur.slice(1);
          const nextEmail = DEMO_EMAILS[counter.current % DEMO_EMAILS.length];
          counter.current += 1;
          // bump stats
          const s = stats.current;
          if (cur[0]) {
            const v = cur[0].email.verdict;
            if (v === "reply") s.reply += 1;
            else if (v === "deadline") s.deadline += 1;
            else if (v === "trash") s.trash += 1;
            else if (v === "spam") s.spam += 1;
          }
          force((n) => n + 1);
          return [...next, { key: counter.current, email: nextEmail, status: "incoming" }];
        });
      }, 1400);
    }, 2400);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="relative border-y border-border bg-card/30 overflow-hidden">
      {/* drifting decorative snippets */}
      <DriftingSnippets />

      <div className="container-edit py-20 md:py-28 grid grid-cols-12 gap-8 relative">
        <div className="col-span-12 md:col-span-4">
          <span className="section-number">Live · demo</span>
          <h2 className="mt-6 font-display text-3xl md:text-5xl leading-[1.05] tracking-tight">
            Watch it sort your inbox in <span className="shimmer-text italic">real time.</span>
          </h2>
          <p className="mt-6 text-muted-foreground leading-relaxed max-w-md">
            Every email gets a verdict — reply now, deadline soon, waiting on someone,
            or straight to trash. No rules to write. No folders to maintain.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 max-w-sm">
            <StatChip label="Needs reply"  value={stats.current.reply}    tone="primary" />
            <StatChip label="Deadlines"    value={stats.current.deadline} tone="ink" />
            <StatChip label="Trashed"      value={stats.current.trash}    tone="muted" />
            <StatChip label="Spam blocked" value={stats.current.spam}     tone="danger" />
          </div>
        </div>

        <div className="col-span-12 md:col-span-7 md:col-start-6">
          <div className="relative h-[480px] rounded-xl border border-border bg-background p-4 md:p-6 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.35)] overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-destructive/60" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-primary/70" />
              </div>
              <span className="font-mono-label">inbox · triaging</span>
              <div className="relative h-2 w-2">
                <span className="absolute inset-0 rounded-full bg-primary" />
                <span className="absolute inset-0 rounded-full bg-primary animate-ping" />
              </div>
            </div>
            <div className="space-y-3">
              {feed.map((item, idx) => (
                <EmailRow key={item.key} item={item} index={idx} />
              ))}
            </div>
            {/* fade at bottom */}
            <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
          </div>
        </div>
      </div>
    </section>
  );
}

function StatChip({ label, value, tone }: { label: string; value: number; tone: "primary" | "ink" | "muted" | "danger" }) {
  const toneClass = {
    primary: "border-primary/40 text-primary",
    ink: "border-foreground/30 text-foreground",
    muted: "border-border text-muted-foreground",
    danger: "border-destructive/40 text-destructive",
  }[tone];
  return (
    <div className={`flex items-baseline justify-between rounded-md border ${toneClass} px-3 py-2 bg-background/60`}>
      <span className="font-mono-label !text-current">{label}</span>
      <span className="font-display text-2xl tabular-nums">{value}</span>
    </div>
  );
}

function EmailRow({ item, index }: { item: { key: number; email: DemoEmail; status: "incoming" | "stamped" | "leaving" }; index: number }) {
  const meta = VERDICT_META[item.email.verdict];
  const leaving = item.status === "leaving";
  const stamped = item.status === "stamped" || leaving;
  const outAnim = meta.out === "left" ? "animate-[slideOutLeft_0.6s_cubic-bezier(0.22,1,0.36,1)_forwards]" : "animate-[slideOutRight_0.6s_cubic-bezier(0.22,1,0.36,1)_forwards]";
  const willTrash = item.email.verdict === "trash" || item.email.verdict === "spam";
  return (
    <div
      className={`relative rounded-lg border border-border bg-background px-4 py-3 transition-all duration-500 ${
        leaving ? outAnim : ""
      } ${index === 0 ? "shadow-sm" : "opacity-95"}`}
      style={{ animation: !leaving ? "slideUpIn 0.5s cubic-bezier(0.22,1,0.36,1) both" : undefined }}
    >
      <div className="flex items-start gap-3">
        <div className={`mt-1 h-2 w-2 rounded-full shrink-0 ${stamped ? "bg-primary" : "bg-muted-foreground/40"}`} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-sm truncate">{item.email.from}</span>
            <span className="font-mono-label shrink-0">just now</span>
          </div>
          <div className={`mt-0.5 text-sm truncate ${willTrash && stamped ? "text-muted-foreground line-through decoration-foreground/60" : "text-foreground"}`}>
            {item.email.subject}
          </div>
          <div className="text-xs text-muted-foreground truncate mt-0.5">{item.email.preview}</div>
        </div>
        {stamped && (
          <div className={`stamp-in shrink-0 ${meta.bg} ${meta.fg} text-[10px] font-mono uppercase tracking-widest px-2 py-1 rounded-md flex items-center gap-1 shadow-sm`}>
            <span aria-hidden>{meta.sym}</span>
            {meta.label}
          </div>
        )}
      </div>
    </div>
  );
}

function DriftingSnippets() {
  const snippets = [
    { top: "8%", left: "62%", text: "RE: invoice #2204", delay: "-2s" },
    { top: "70%", left: "8%", text: "calendar invite · friday", delay: "-6s" },
    { top: "20%", left: "5%", text: "🗑 unsubscribed × 14", delay: "-4s" },
    { top: "78%", left: "70%", text: "★ boss · slide 4 review", delay: "-9s" },
  ];
  return (
    <div aria-hidden className="absolute inset-0 pointer-events-none hidden md:block">
      {snippets.map((s) => (
        <div
          key={s.text}
          className="absolute drift-x font-mono text-[11px] text-muted-foreground/70 border border-border bg-background/70 backdrop-blur-sm rounded px-2 py-1"
          style={{ top: s.top, left: s.left, animationDelay: s.delay }}
        >
          {s.text}
        </div>
      ))}
    </div>
  );
}

// ---------- Page ----------
function Landing() {
  return (
    <main className="min-h-screen text-foreground overflow-x-hidden">
      <ScrollProgress />
      <Nav />
      <Hero />
      <Marquee
        items={[
          "Re: contract review — 6 days ago",
          "Invoice #2204 unpaid",
          "Mom: are we still on for sunday?",
          "Quick question from Jordan",
          "Renewal: Notion · in 3 days",
          "Samira waiting on your reply",
          "Boss: thoughts on the deck?",
          "Slack export ready",
        ]}
      />
      <LiveTriage />
      <Problem />
      <HowItWorks />
      <Features />
      <WhyDifferent />
      <Privacy />
      <Pricing />
      <Waitlist />
      <Contact />
      <Support />
      <FinalCTA />
      <Footer />
    </main>
  );
}

// ---------- Nav ----------
function Nav() {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-[color-mix(in_oklab,var(--paper)_82%,transparent)] border-b border-border">
      <div className="container-edit flex items-center justify-between h-16">
        <a href="#top" className="flex items-center gap-2">
          <span className="font-display text-2xl leading-none">Clears</span>
          <span className="font-mono-label">beta</span>
        </a>
        <nav className="hidden md:flex items-center gap-8 text-sm">
          <a href="#how" className="hover:opacity-70 transition">How it works</a>
          <a href="#pricing" className="hover:opacity-70 transition">Pricing</a>
          <a href="#contact" className="hover:opacity-70 transition">Contact</a>
          <a href="#support" className="hover:opacity-70 transition">Support</a>
        </nav>
        <a href="#waitlist" className="btn-ink btn-ink-hover text-sm py-2 px-4">
          Join waitlist
        </a>
      </div>
    </header>
  );
}

// ---------- Hero ----------
function Hero() {
  const mockRef = useRef<HTMLDivElement | null>(null);

  // Mouse-tilt parallax on the mockup
  useEffect(() => {
    const el = mockRef.current;
    if (!el) return;
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.transform = `perspective(900px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-2px)`;
      });
    };
    const onLeave = () => {
      el.style.transform = "perspective(900px) rotateX(0) rotateY(0)";
    };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Scroll parallax on the floating brief card
  const floatRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const onScroll = () => {
      if (!floatRef.current) return;
      const y = window.scrollY;
      floatRef.current.style.setProperty("--py", `${y * 0.08}px`);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <section id="top" className="relative container-edit pt-16 md:pt-28 pb-24 md:pb-36">
      {/* animated blob */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-20 md:-right-10 h-[520px] w-[520px] blob-bg opacity-60"
        style={{
          background:
            "radial-gradient(closest-side, color-mix(in oklab, var(--color-primary) 22%, transparent), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/3 -left-32 h-[360px] w-[360px] blob-bg opacity-40"
        style={{
          animationDelay: "-6s",
          background:
            "radial-gradient(closest-side, color-mix(in oklab, var(--color-primary) 14%, transparent), transparent 70%)",
        }}
      />

      <div className="relative grid grid-cols-12 gap-y-12 md:gap-x-8">
        <div className="col-span-12 md:col-span-7 md:col-start-1">
          <Reveal>
            <div className="flex items-center gap-3 mb-8">
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary ping-soft" />
              <span className="font-mono-label">00 — Pre-launch</span>
              <span className="h-px w-12 bg-border" />
              <span className="font-mono-label">For Gmail</span>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="font-display text-[clamp(2.75rem,7vw,5.5rem)] leading-[0.95] tracking-tight">
              Your AI{" "}
              <span className="inline-block align-baseline">
                <RotatingWord words={["chief of staff", "second brain", "morning brief", "inbox concierge"]} />
              </span>
              <br />
              for email.
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-8 max-w-xl text-lg md:text-xl leading-relaxed text-muted-foreground">
              Clears reads your entire inbox and tells you what actually matters —
              who's waiting on a reply, what you forgot to follow up on, and what's just noise.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div className="mt-10 flex flex-wrap items-center gap-5">
              <a href="#waitlist" className="btn-ink btn-ink-hover breathe-soft">
                Join the waitlist <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#how"
                className="group inline-flex items-center gap-2 text-sm hover:opacity-70 transition underline underline-offset-4 decoration-border"
              >
                See how it works{" "}
                <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
              </a>
            </div>
          </Reveal>
          <Reveal delay={320}>
            <p className="mt-10 flex items-center gap-2 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" />
              Read-only access. We never store your emails or train on your data.
            </p>
          </Reveal>
        </div>

        <Reveal delay={300} className="col-span-12 md:col-span-5 md:mt-12">
          <div
            ref={floatRef}
            className="relative float-slow"
            style={{ transform: "translateY(var(--py, 0))" }}
          >
            <div className="absolute -inset-6 bg-[color-mix(in_oklab,var(--primary)_10%,transparent)] rounded-2xl rotate-2" aria-hidden />
            <div
              ref={mockRef}
              className="relative transition-transform duration-300 ease-out will-change-transform"
              style={{ transformStyle: "preserve-3d" }}
            >
              <img
                src={dailyBrief}
                alt="Stylized mockup of the Clears Daily Brief showing labeled buckets: Needs your reply, Waiting on them, Deadlines."
                width={1280}
                height={1280}
                className="relative rounded-xl border border-border shadow-[0_30px_80px_-30px_rgba(0,0,0,0.35)]"
              />
              <div
                className="absolute -top-3 -right-3 bg-foreground text-background rounded-full px-3 py-1 text-[10px] font-mono uppercase tracking-widest shadow-lg"
                style={{ transform: "translateZ(40px)" }}
              >
                Live brief
              </div>
              <div
                className="absolute -bottom-4 -left-4 bg-background border border-border rounded-md px-3 py-2 font-mono-label shadow-sm flex items-center gap-2"
                style={{ transform: "translateZ(30px)" }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-primary caret-blink" />
                07:30 · today
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ---------- Problem ----------
function Problem() {
  return (
    <section className="border-y border-border bg-card/40">
      <div className="container-edit py-24 md:py-32 grid grid-cols-12 gap-8">
        <div className="col-span-12 md:col-span-3">
          <span className="section-number">01 / Problem</span>
        </div>
        <Reveal className="col-span-12 md:col-span-8">
          <h2 className="font-display text-4xl md:text-6xl leading-[1.05] tracking-tight">
            Important things <span className="italic shimmer-text">hide</span> in the noise.
          </h2>
          <p className="mt-8 text-lg md:text-xl leading-relaxed text-muted-foreground max-w-2xl">
            A client's reply slips three pages down. Your boss's question gets buried under
            a calendar invite. The invoice you meant to chase quietly turns into a problem.
            Gmail's filters don't know what matters to <em>you</em>.
          </p>
          <p className="mt-6 text-lg md:text-xl leading-relaxed max-w-2xl">
            Clears does.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

// ---------- How it works ----------
function HowItWorks() {
  const steps = [
    { n: "01", t: "Connect Gmail", d: "Secure, read-only, revoke any time. Setup takes under a minute." },
    { n: "02", t: "AI reads & triages", d: "Understands context across threads, learns your VIPs, ignores the rest." },
    { n: "03", t: "Get your Daily Brief", d: "Every morning, only what needs you. Nothing else." },
  ];
  return (
    <section id="how" className="container-edit py-24 md:py-36">
      <div className="grid grid-cols-12 gap-8 mb-16">
        <div className="col-span-12 md:col-span-3">
          <span className="section-number">02 / How it works</span>
        </div>
        <Reveal className="col-span-12 md:col-span-8">
          <h2 className="font-display text-4xl md:text-6xl leading-[1.05] tracking-tight">
            Three steps. Then your mornings change.
          </h2>
        </Reveal>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-border border border-border rounded-lg overflow-hidden">
        {steps.map((s, i) => (
          <Reveal
            key={s.n}
            delay={i * 100}
            className="group relative bg-background p-8 md:p-10 min-h-[260px] flex flex-col tilt-card tilt-card-hover overflow-hidden"
          >
            <span className="font-display text-[6.5rem] md:text-[8rem] text-primary/10 absolute -top-4 -right-2 leading-none transition-transform duration-700 group-hover:-translate-y-2 group-hover:translate-x-2">
              {s.n}
            </span>
            <span className="relative font-display text-6xl md:text-7xl text-primary leading-none">{s.n}</span>
            <h3 className="relative mt-8 font-display text-2xl md:text-3xl">{s.t}</h3>
            <p className="relative mt-3 text-muted-foreground leading-relaxed">{s.d}</p>
            <span className="relative mt-auto pt-6 inline-flex items-center gap-2 text-xs font-mono text-muted-foreground">
              <span className="h-px w-6 bg-foreground transition-all duration-500 group-hover:w-12" />
              step {s.n}
            </span>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

// ---------- Features ----------
function Features() {
  const features = [
    { icon: "✅", t: "Needs your reply", d: "People waiting on you, ranked by urgency and relationship." },
    { icon: "⏳", t: "You're waiting on them", d: "Sent emails with no reply, plus one-click follow-up nudges." },
    { icon: "📅", t: "Deadlines & commitments", d: "Dates, renewals, and invoices auto-extracted from threads." },
    { icon: "⭐", t: "Important but unread", d: "The signal under the noise — surfaced before it disappears." },
    { icon: "🗑️", t: "Spam & junk cleanup", d: "One-click unsubscribe for senders you never open anyway." },
    { icon: "💬", t: "Ask your inbox", d: "\"Did I ever reply to the landlord?\" Coming soon.", soon: true },
  ];
  return (
    <section className="border-t border-border bg-card/40">
      <div className="container-edit py-24 md:py-36">
        <div className="grid grid-cols-12 gap-8 mb-16">
          <div className="col-span-12 md:col-span-3">
            <span className="section-number">03 / Features</span>
          </div>
          <Reveal className="col-span-12 md:col-span-8">
            <h2 className="font-display text-4xl md:text-6xl leading-[1.05] tracking-tight">
              Six buckets. <span className="italic shimmer-text">One</span> brief.
            </h2>
          </Reveal>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border border border-border rounded-lg overflow-hidden">
          {features.map((f, i) => (
            <Reveal
              key={f.t}
              delay={i * 60}
              className="relative bg-background p-8 min-h-[220px] flex flex-col group tilt-card tilt-card-hover overflow-hidden"
            >
              <span
                aria-hidden
                className="absolute -bottom-12 -right-6 text-[8rem] leading-none opacity-[0.05] transition-all duration-700 group-hover:opacity-10 group-hover:-translate-y-2 group-hover:-rotate-6"
              >
                {f.icon}
              </span>
              <div className="relative flex items-start justify-between">
                <span className="text-2xl transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6" aria-hidden>
                  {f.icon}
                </span>
                {f.soon && <span className="font-mono-label">Soon</span>}
              </div>
              <h3 className="relative mt-6 font-display text-2xl">{f.t}</h3>
              <p className="relative mt-2 text-muted-foreground leading-relaxed">{f.d}</p>
              <span className="relative mt-auto pt-6 h-px w-8 bg-foreground transition-all duration-500 group-hover:w-20" />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- Why different ----------
function WhyDifferent() {
  return (
    <section className="container-edit py-24 md:py-36">
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 md:col-span-3">
          <span className="section-number">04 / Difference</span>
        </div>
        <Reveal className="col-span-12 md:col-span-9">
          <h2 className="font-display text-4xl md:text-6xl leading-[1.02] tracking-tight max-w-4xl">
            Other tools help you write faster.<br />
            Clears tells you what you're <em className="italic text-primary">forgetting.</em>
          </h2>
          <p className="mt-10 text-lg md:text-xl leading-relaxed text-muted-foreground max-w-2xl">
            Most email AI is a faster keyboard. Clears is memory and judgment —
            a quiet second brain that knows your commitments, your VIPs, and what
            slipped through last week. It's less about replying quickly, and more
            about never dropping the thing that actually mattered.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

// ---------- Privacy ----------
function Privacy() {
  const points = [
    { t: "Read-only access", d: "Clears can read your inbox. It can't send, delete, or move anything." },
    { t: "Never trained on", d: "Your email is not used to train models. Not ours. Not anyone else's." },
    { t: "Disconnect & delete", d: "Revoke access in one click. Your data is purged within 24 hours." },
    { t: "Encrypted & minimal", d: "We store metadata, not message bodies. Everything at rest is encrypted." },
  ];
  return (
    <section className="border-y border-border bg-card/40">
      <div className="container-edit py-24 md:py-36">
        <div className="grid grid-cols-12 gap-8 mb-16">
          <div className="col-span-12 md:col-span-3">
            <span className="section-number">05 / Privacy</span>
          </div>
          <Reveal className="col-span-12 md:col-span-9">
            <h2 className="font-display text-4xl md:text-6xl leading-[1.05] tracking-tight">
              Your email is yours. <em className="italic text-primary">Full stop.</em>
            </h2>
          </Reveal>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10 max-w-5xl">
          {points.map((p, i) => (
            <Reveal key={p.t} delay={i * 80} className="flex gap-5">
              <div className="mt-1 h-8 w-8 rounded-full border border-foreground flex items-center justify-center shrink-0">
                <Check className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-2xl">{p.t}</h3>
                <p className="mt-2 text-muted-foreground leading-relaxed">{p.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- Pricing ----------
function Pricing() {
  const tiers = [
    {
      name: "Free",
      price: "$0",
      cadence: "forever",
      features: ["Daily Brief", "Last 7 days scanned", "3 basic buckets", "In-app only", "Community support"],
      featured: false,
    },
    {
      name: "Pro",
      price: "$9",
      cadence: "/month · $90/yr",
      features: [
        "Daily Brief",
        "Last 90 days scanned",
        "All 6 buckets",
        "Follow-up nudges",
        "Ask-your-inbox chat",
        "One-click unsubscribe",
        "Brief via in-app + email",
        "1 account",
        "Priority support",
      ],
      featured: true,
    },
    {
      name: "Power",
      price: "$19",
      cadence: "/month · $190/yr",
      features: [
        "Everything in Pro",
        "Full inbox scan",
        "Unlimited chat",
        "Brief via app + email + Slack",
        "Up to 3 accounts",
        "Priority + early features",
      ],
      featured: false,
    },
  ];
  return (
    <section id="pricing" className="container-edit py-24 md:py-36">
      <div className="grid grid-cols-12 gap-8 mb-12">
        <div className="col-span-12 md:col-span-3">
          <span className="section-number">06 / Pricing</span>
        </div>
        <Reveal className="col-span-12 md:col-span-9">
          <h2 className="font-display text-4xl md:text-6xl leading-[1.05] tracking-tight">
            Simple, honest, <em className="italic text-primary">founding-member pricing.</em>
          </h2>
        </Reveal>
      </div>

      <Reveal className="mb-10 inline-flex items-center gap-3 border border-foreground rounded-full px-4 py-2 text-sm">
        <Sparkles className="h-4 w-4 text-primary" />
        First 100 founding members lock in this price <span className="italic">forever.</span>
      </Reveal>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {tiers.map((t, i) => (
          <Reveal
            key={t.name}
            delay={i * 80}
            className={`relative flex flex-col p-8 md:p-10 rounded-xl border ${
              t.featured ? "border-foreground bg-foreground text-background" : "border-border bg-background"
            }`}
          >
            {t.featured && (
              <span className={`absolute -top-3 left-8 font-mono-label !text-background bg-primary px-3 py-1 rounded-full`}>
                Most popular
              </span>
            )}
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-3xl">{t.name}</h3>
              <span className={`font-mono-label ${t.featured ? "!text-background/60" : ""}`}>Founding</span>
            </div>
            <div className="mt-6 flex items-baseline gap-2">
              <span className="font-display text-6xl">{t.price}</span>
              <span className={`text-sm ${t.featured ? "text-background/70" : "text-muted-foreground"}`}>{t.cadence}</span>
            </div>
            <ul className="mt-8 space-y-3 flex-1">
              {t.features.map((f) => (
                <li key={f} className="flex items-start gap-3 text-sm leading-relaxed">
                  <Check className={`h-4 w-4 mt-1 shrink-0 ${t.featured ? "text-background" : "text-primary"}`} />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <a
              href="#waitlist"
              className={`mt-10 inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-medium border transition ${
                t.featured
                  ? "bg-background text-foreground border-background hover:opacity-90"
                  : "border-foreground hover:bg-foreground hover:text-background"
              }`}
            >
              Join waitlist <ArrowRight className="h-4 w-4" />
            </a>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

// ---------- Waitlist ----------
const waitlistSchema = z.object({
  email: z.string().trim().email("Please enter a valid email").max(255),
  name: z.string().trim().max(80).optional().or(z.literal("")),
  frustration: z.string().max(60).optional().or(z.literal("")),
});

function Waitlist() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = waitlistSchema.safeParse({
      email: fd.get("email"),
      name: fd.get("name"),
      frustration: fd.get("frustration"),
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check the form.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("waitlist").insert({
      email: parsed.data.email,
      name: parsed.data.name || null,
      frustration: parsed.data.frustration || null,
    });
    setLoading(false);
    if (error) {
      if (error.code === "23505") {
        toast.success("You're already on the list — see you soon.");
        setSubmitted(true);
        return;
      }
      toast.error("Couldn't save your spot. Try again in a moment.");
      return;
    }
    toast.success("You're on the list!");
    setSubmitted(true);
  }

  return (
    <section id="waitlist" className="border-y border-border bg-card/40">
      <div className="container-edit py-24 md:py-36 grid grid-cols-12 gap-8">
        <div className="col-span-12 md:col-span-4">
          <span className="section-number">07 / Waitlist</span>
          <h2 className="mt-6 font-display text-4xl md:text-6xl leading-[1.02] tracking-tight">
            Be first <em className="italic text-primary">in line.</em>
          </h2>
          <p className="mt-6 text-muted-foreground leading-relaxed max-w-md">
            We're onboarding founding members in small batches so we can read every
            piece of feedback and ship the right thing. Reserve your spot below.
          </p>
        </div>
        <div className="col-span-12 md:col-span-7 md:col-start-6">
          {submitted ? (
            <Reveal className="border border-border rounded-xl p-10 bg-background">
              <span className="font-mono-label">Confirmed</span>
              <h3 className="mt-4 font-display text-4xl">You're on the list! 🎉</h3>
              <p className="mt-4 text-muted-foreground leading-relaxed max-w-md">
                We'll email you the moment your batch opens. In the meantime, the
                single best way to help is to send Clears to one friend with a messy inbox.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  onClick={() => {
                    const url = typeof window !== "undefined" ? window.location.href : "";
                    if (navigator.share) {
                      navigator.share({ title: "Clears", url }).catch(() => {});
                    } else {
                      navigator.clipboard.writeText(url);
                      toast.success("Link copied — thanks for sharing.");
                    }
                  }}
                  className="btn-ink btn-ink-hover"
                >
                  <Share2 className="h-4 w-4" /> Share Clears
                </button>
                <a href="#support" className="btn-outline">Other ways to help</a>
              </div>
            </Reveal>
          ) : (
            <form onSubmit={onSubmit} className="border border-border rounded-xl p-8 md:p-10 bg-background space-y-6">
              <div>
                <label htmlFor="email" className="font-mono-label">Email *</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  placeholder="you@gmail.com"
                  className="mt-2 w-full bg-transparent border-0 border-b border-input focus:border-foreground outline-none py-2 text-lg"
                />
              </div>
              <div>
                <label htmlFor="name" className="font-mono-label">Name (optional)</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Alex"
                  className="mt-2 w-full bg-transparent border-0 border-b border-input focus:border-foreground outline-none py-2 text-lg"
                />
              </div>
              <div>
                <label htmlFor="frustration" className="font-mono-label">What's your biggest email frustration?</label>
                <select
                  id="frustration"
                  name="frustration"
                  defaultValue=""
                  className="mt-2 w-full bg-transparent border-0 border-b border-input focus:border-foreground outline-none py-2 text-lg appearance-none cursor-pointer"
                >
                  <option value="" disabled>Pick one…</option>
                  <option>Missing important emails</option>
                  <option>Forgetting to follow up</option>
                  <option>Too much spam</option>
                  <option>Inbox overwhelm</option>
                  <option>Other</option>
                </select>
              </div>
              <button type="submit" disabled={loading} className="btn-ink btn-ink-hover w-full justify-center disabled:opacity-60">
                {loading ? "Reserving…" : <>Reserve my spot <ArrowRight className="h-4 w-4" /></>}
              </button>
              <p className="text-xs text-muted-foreground">
                No spam. We'll only email when your batch opens.
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------- Contact ----------
const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().email("Please enter a valid email").max(255),
  message: z.string().trim().min(5, "Add a quick note").max(2000),
});

function Contact() {
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = contactSchema.safeParse({
      name: fd.get("name"),
      email: fd.get("email"),
      message: fd.get("message"),
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check the form.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("contact_messages").insert(parsed.data);
    setLoading(false);
    if (error) {
      toast.error("Couldn't send. Try again in a moment.");
      return;
    }
    toast.success("Sent — you'll hear back personally.");
    (e.target as HTMLFormElement).reset();
  }

  return (
    <section id="contact" className="container-edit py-24 md:py-36 grid grid-cols-12 gap-8">
      <div className="col-span-12 md:col-span-4">
        <span className="section-number">08 / Contact</span>
        <h2 className="mt-6 font-display text-4xl md:text-5xl leading-[1.05] tracking-tight">
          Questions? Talk to <em className="italic text-primary">the person</em> building it.
        </h2>
        <p className="mt-6 text-muted-foreground leading-relaxed max-w-md">
          Clears is built independently by one developer. Every message lands in
          my inbox and I read every one — usually the same day.
        </p>
        <ul className="mt-8 space-y-3 text-sm">
          <li className="flex items-center gap-3"><Mail className="h-4 w-4" /> <a className="hover:underline" href="mailto:you@clears.app">you@clears.app</a></li>
          <li className="flex items-center gap-3"><Twitter className="h-4 w-4" /> <a className="hover:underline" href="https://twitter.com/yourhandle" target="_blank" rel="noreferrer">@yourhandle</a></li>
          <li className="flex items-center gap-3"><Linkedin className="h-4 w-4" /> <a className="hover:underline" href="#">LinkedIn</a></li>
        </ul>
      </div>
      <form onSubmit={onSubmit} className="col-span-12 md:col-span-7 md:col-start-6 border border-border rounded-xl p-8 md:p-10 bg-background space-y-6">
        <div>
          <label htmlFor="c-name" className="font-mono-label">Name</label>
          <input id="c-name" name="name" required maxLength={80} className="mt-2 w-full bg-transparent border-0 border-b border-input focus:border-foreground outline-none py-2 text-lg" />
        </div>
        <div>
          <label htmlFor="c-email" className="font-mono-label">Email</label>
          <input id="c-email" name="email" type="email" required maxLength={255} className="mt-2 w-full bg-transparent border-0 border-b border-input focus:border-foreground outline-none py-2 text-lg" />
        </div>
        <div>
          <label htmlFor="c-message" className="font-mono-label">Message</label>
          <textarea id="c-message" name="message" required maxLength={2000} rows={5} className="mt-2 w-full bg-transparent border border-input focus:border-foreground outline-none p-3 text-base rounded-md resize-none" />
        </div>
        <button type="submit" disabled={loading} className="btn-ink btn-ink-hover disabled:opacity-60">
          {loading ? "Sending…" : <>Send message <ArrowRight className="h-4 w-4" /></>}
        </button>
      </form>
    </section>
  );
}

// ---------- Support ----------
function Support() {
  const items = [
    { icon: <Mail className="h-5 w-5" />, t: "Join the waitlist", d: "The biggest signal we can act on.", href: "#waitlist", cta: "Join" },
    { icon: <Share2 className="h-5 w-5" />, t: "Share Clears", d: "Send it to one friend with a loud inbox.", href: "#waitlist", cta: "Share" },
    { icon: <Coffee className="h-5 w-5" />, t: "Buy me a coffee", d: "Fuel the late nights. Genuinely.", href: "https://buymeacoffee.com/yourhandle", cta: "Tip" },
    { icon: <MessageSquare className="h-5 w-5" />, t: "Give feedback", d: "Tell me what's missing or what's broken.", href: "#contact", cta: "Write" },
  ];
  return (
    <section id="support" className="border-t border-border bg-card/40">
      <div className="container-edit py-24 md:py-36">
        <div className="grid grid-cols-12 gap-8 mb-16">
          <div className="col-span-12 md:col-span-3">
            <span className="section-number">09 / Support</span>
          </div>
          <Reveal className="col-span-12 md:col-span-9">
            <h2 className="font-display text-4xl md:text-6xl leading-[1.05] tracking-tight">
              Help bring Clears <em className="italic text-primary">to life.</em>
            </h2>
          </Reveal>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((i, idx) => (
            <Reveal key={i.t} delay={idx * 60} className="bg-background border border-border rounded-xl p-6 flex flex-col">
              <div className="h-10 w-10 rounded-full border border-foreground flex items-center justify-center">
                {i.icon}
              </div>
              <h3 className="mt-6 font-display text-2xl">{i.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed flex-1">{i.d}</p>
              <a href={i.href} className="mt-6 inline-flex items-center gap-2 text-sm underline underline-offset-4 decoration-border hover:opacity-70">
                {i.cta} <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- Final CTA ----------
function FinalCTA() {
  return (
    <section className="container-edit py-32 md:py-48 text-center">
      <Reveal>
        <span className="section-number">10 / Last word</span>
        <h2 className="mt-8 font-display text-5xl md:text-8xl leading-[0.95] tracking-tight max-w-5xl mx-auto">
          Stop guessing what's <span className="italic shimmer-text">in your inbox.</span>
        </h2>
        <div className="mt-12">
          <a href="#waitlist" className="btn-ink btn-ink-hover">
            Join the waitlist <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </Reveal>
    </section>
  );
}

// ---------- Footer ----------
function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="container-edit py-14 grid grid-cols-12 gap-8">
        <div className="col-span-12 md:col-span-4">
          <span className="font-display text-3xl">Clears</span>
          <p className="mt-3 text-sm text-muted-foreground max-w-xs">
            A quiet second brain for your inbox. Built with care.
          </p>
        </div>
        <nav className="col-span-6 md:col-span-4 flex flex-col gap-2 text-sm">
          <a href="#how" className="hover:opacity-70">How it works</a>
          <a href="#pricing" className="hover:opacity-70">Pricing</a>
          <a href="#waitlist" className="hover:opacity-70">Waitlist</a>
          <a href="#contact" className="hover:opacity-70">Contact</a>
          <a href="#support" className="hover:opacity-70">Support</a>
        </nav>
        <div className="col-span-6 md:col-span-4 flex flex-col gap-2 text-sm md:items-end">
          <a href="#" className="hover:opacity-70">Privacy Policy</a>
          <a href="#" className="hover:opacity-70">Terms</a>
          <span className="font-mono-label mt-4">Built independently · 2026</span>
        </div>
      </div>
    </footer>
  );
}
