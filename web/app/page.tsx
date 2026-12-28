import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, CalendarCheck, Gift, Link2, ShieldCheck, Smartphone, UserPlus, Wallet } from 'lucide-react';

import { AndroidDownload } from '@/components/AndroidDownload';
import { SiteFooter, SiteHeader } from '@/components/site/SiteHeader';
import { publicConfig, rewardText, slotsText } from '@/lib/api/public';
import { cn } from '@/lib/cn';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd, percentOf } from '@/lib/money';
import { TIER_FILL, TIER_TEXT } from '@/lib/theme';

/**
 * Public landing page. Prices and rewards come from the settings (admin-editable), so this page
 * always shows the real numbers. Rules: CLAUDE.md §4.
 */
export default async function LandingPage() {
  const { catalog, settings } = await publicConfig();
  const invite = formatUsd(settings.inviteReward);
  // Each package has its own link reward % and slots (§4.5.2).
  const percent = rewardText(catalog);
  const slots = slotsText(catalog);

  const steps = [
    { icon: Wallet, title: 'Top up your wallet', body: 'Send money by Zaad, EVC Plus, eDahab, Sahal or bank transfer. Our team confirms it, usually within 30 minutes.' },
    { icon: Gift, title: 'Buy a package', body: `Pay from your wallet with a member’s code. Every package gives you your own link with ${slots}.` },
    { icon: UserPlus, title: 'Share and earn', body: `Earn ${invite} for every friend who joins and buys, ${percent} of the price for every sale on your package link, and a small reward every day.` },
  ];

  const ways = [
    { icon: UserPlus, tone: 'bg-blue/15 text-blue', title: `${invite} per friend`, body: 'Your personal invite code and link have no limit. You earn once each friend buys their first package.' },
    { icon: Link2, tone: 'bg-success/15 text-success', title: `${percent} per package sale`, body: `When someone buys the same package through your package link, you get ${percent} of its price, for ${slots} per link.` },
    { icon: CalendarCheck, tone: 'bg-gold/15 text-gold', title: 'Daily reward', body: 'Own at least one package and claim a small reward every day of the week.' },
  ];

  const faq = [
    { q: 'How do I pay for a package?', a: 'Packages are paid only from your RoomPay wallet. Top up first with mobile money or a bank transfer, then buy.' },
    { q: 'Why do I need a member code to buy?', a: 'Every purchase goes through a member: type the code of the person who invited you, or open their package link. They earn a reward from your purchase.' },
    { q: 'How do I get my money out?', a: 'Withdraw to your Zaad, EVC Plus, eDahab or Sahal number. You confirm with your 4-digit PIN; requests are sent within 24 hours.' },
    { q: 'Can I use the website and the app?', a: 'Yes. It is the same account: log in with the same email and password on the website or in the RoomPay app.' },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <div className="relative overflow-hidden">
        <div className="aurora pointer-events-none absolute inset-0" aria-hidden />
        <SiteHeader />
        <section className="relative mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 pb-20 pt-10 text-center sm:px-6 sm:pt-16">
          <Image src="/brand/ronpay-logo.png" alt="" width={120} height={120} priority />
          <p className="text-[11px] font-bold tracking-[3px] text-ink/70">INVITE · EARN · GROW</p>
          <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">Invite friends. Earn together.</h1>
          <p className="max-w-xl text-base leading-7 text-ink/85 sm:text-lg">
            Share your invite link and earn {invite} every time a friend joins and buys a package. Plus {percent} of every sale on your package links.
          </p>
          <div className="flex w-full max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <Link href="/sign-up" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-[15px] font-bold text-white hover:brightness-110">
              Create account <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/log-in" className="inline-flex min-h-12 items-center justify-center rounded-2xl border-2 border-primary px-6 text-[15px] font-bold text-ink hover:bg-primary/10">
              Log in
            </Link>
          </div>
          <AndroidDownload url={settings.androidAppUrl} className="w-full max-w-sm sm:max-w-none" />
        </section>
      </div>

      <main className="flex flex-col gap-20 pb-20">
        <section aria-labelledby="how" className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <h2 id="how" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            How it works
          </h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-3xl border border-border bg-surface p-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-primary/20 text-sm font-bold text-blue">{i + 1}</span>
                  <s.icon className="size-5 text-blue" aria-hidden />
                </div>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="packages" className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <h2 id="packages" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Packages
          </h2>
          <p className="mt-2 text-sm text-muted">Own as many as you like. Each one comes with its own link and {slots}.</p>
          <ul className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {catalog.map((p) => {
              const perSale = percentOf(p.price, p.rewardPercent);
              return (
                <li key={p.tier} className="flex flex-col items-center gap-2 rounded-3xl border border-border bg-surface p-5 text-center">
                  <svg viewBox="0 0 100 100" className={cn('size-12', TIER_FILL[p.tier])} aria-hidden>
                    <polygon points="50,3 92,27 92,73 50,97 8,73 8,27" fillOpacity={0.15} />
                    <polygon points="50,30 67,40 67,60 50,70 33,60 33,40" />
                  </svg>
                  <p className={cn('text-sm font-bold', TIER_TEXT[p.tier])}>{TIER_NAMES[p.tier]}</p>
                  <p className="text-2xl font-extrabold">{formatUsd(p.price, { whole: true })}</p>
                  <p className="text-xs text-muted">Earn {formatUsd(perSale)} per sale</p>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="earn" className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <h2 id="earn" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Three ways to earn
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {ways.map((w) => (
              <div key={w.title} className="rounded-3xl border border-border bg-surface p-6">
                <span className={cn('inline-flex size-11 items-center justify-center rounded-xl', w.tone)}>
                  <w.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-lg font-bold">{w.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{w.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="safe" className="mx-auto grid w-full max-w-6xl gap-4 px-4 sm:px-6 md:grid-cols-2">
          <div className="rounded-3xl border border-border bg-surface p-6">
            <ShieldCheck className="size-6 text-success" aria-hidden />
            <h2 id="safe" className="mt-3 text-lg font-bold">
              Your money, protected
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Every deposit is checked by our team before it reaches your wallet. Withdrawals need your 4-digit PIN and a confirmed email.
            </p>
          </div>
          <div className="rounded-3xl border border-border bg-surface p-6">
            <Smartphone className="size-6 text-blue" aria-hidden />
            <h2 className="mt-3 text-lg font-bold">Mobile money and banks</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Top up with Zaad, EVC Plus, eDahab, Sahal or a bank transfer. Withdraw to your own mobile money number.</p>
          </div>
        </section>

        <section aria-labelledby="faq" className="mx-auto w-full max-w-3xl px-4 sm:px-6">
          <h2 id="faq" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Questions
          </h2>
          <div className="mt-6 flex flex-col gap-3">
            {faq.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-border bg-surface px-5 py-4">
                <summary className="cursor-pointer list-none text-[15px] font-bold marker:hidden">
                  <span className="flex items-center justify-between gap-3">
                    {f.q}
                    <span className="text-muted transition group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </span>
                </summary>
                <p className="mt-2 text-sm leading-6 text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-center gap-4 rounded-3xl bg-gradient-to-br from-primary to-violet p-8 text-center sm:p-12">
            <h2 className="text-2xl font-extrabold text-white sm:text-3xl">Ready to start?</h2>
            <p className="max-w-md text-sm text-white/85">It takes a minute. You only need your email.</p>
            <Link href="/sign-up" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-white px-6 text-[15px] font-bold text-bg hover:bg-white/90">
              Create account
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
