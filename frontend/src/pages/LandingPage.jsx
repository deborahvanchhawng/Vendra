import { Link } from 'react-router-dom';
import {
  Sparkles,
  Bot,
  PackageCheck,
  ShoppingBag,
  Receipt,
  BarChart3,
  MessageSquare,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Layers,
  Zap,
  Store,
  Coffee,
  Shirt,
  Tag,
} from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="flex items-center">
              <span className="font-display font-extrabold text-xl tracking-tight text-slate-900">
                Vendra
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs font-semibold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">
                AutoCommerce
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#problem" className="hover:text-slate-900 transition">Problem</a>
            <a href="#how-it-works" className="hover:text-slate-900 transition">How It Works</a>
            <a href="#features" className="hover:text-slate-900 transition">Features</a>
            <a href="#models" className="hover:text-slate-900 transition">Operating Models</a>
            <a href="#businesses" className="hover:text-slate-900 transition">Who It's For</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to="/login"
              className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 px-2.5 sm:px-3 py-2 whitespace-nowrap"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl shadow-sm transition whitespace-nowrap"
            >
              Get Started <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50/70 via-white to-white pt-14 pb-20 lg:pt-20 lg:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-100 text-brand-700 text-xs font-semibold">
              <Zap className="w-3.5 h-3.5" />
              AI Inventory & DM Automation for Local Businesses
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-slate-900 leading-[1.1]">
              Your Business.{' '}
              <span className="text-brand-600">Your Inventory.</span>{' '}
              Your AI Assistant.
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
              Vendra powers local thrift shops, cafes, boutiques, and clothing stores with an
              AI DM sales assistant connected directly to live inventory, atomic order
              reservation, daily restocking tracking, and team packing workflows.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-semibold px-6 py-3.5 rounded-xl shadow-lg shadow-brand-600/20 transition"
              >
                Launch Your Store <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 font-semibold px-6 py-3.5 rounded-xl transition"
              >
                Explore Live Demo
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-3 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Zero Hallucinated Prices
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Overselling Prevention
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Instagram & FB Ready
              </span>
            </div>
          </div>

          {/* Interactive Preview Card */}
          <div className="lg:col-span-6">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl shadow-slate-200/70 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-pink-500 to-amber-500 text-white flex items-center justify-center font-bold text-xs">
                    IG
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Instagram DM Automation</p>
                    <p className="text-xs text-emerald-600 font-medium">Connected to Live MongoDB Stock</p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Real-Time Sync
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-start">
                  <div className="bg-slate-100 text-slate-800 rounded-2xl rounded-tl-sm px-4 py-2.5 max-w-[82%]">
                    Hey! Is the Oversized Linen Shirt available in Black size M? What is the price?
                  </div>
                </div>
                <div className="flex justify-end">
                  <div className="bg-brand-600 text-white rounded-2xl rounded-tr-sm px-4 py-3 max-w-[85%] space-y-1.5 shadow-sm">
                    <p className="font-medium">
                      Yes! <strong>Oversized Linen Shirt</strong> is <strong>In Stock</strong> (16 available) at <strong>₹1,299</strong>.
                    </p>
                    <p className="text-indigo-100 text-xs">
                      Colours: Black, Ivory, Sage · Sizes: S, M, L, XL. Would you like to place an order?
                    </p>
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="bg-slate-100 text-slate-800 rounded-2xl rounded-tl-sm px-4 py-2.5 max-w-[82%]">
                    Yes, 2 in Black size M! UPI payment, Bandra West Mumbai.
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Atomic Backend Reservation
                  </p>
                  <p className="text-xs font-semibold text-slate-900 mt-0.5">
                    Order VND-1041 Created · 2 Units Reserved · Packing Ready on Confirm
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
                  Pending Manager Confirm
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem Section */}
      <section id="problem" className="py-20 bg-slate-50 border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-600">The Problem</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 mt-2">
              Social DMs shouldn't cause burnout or missed sales
            </h2>
            <p className="text-slate-600 mt-3">
              Thriving Instagram and Facebook shops receive hundreds of repetitive questions every day—often late at night.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 mt-10">
            {[
              {
                title: 'Overwhelming Repetitive DMs',
                desc: 'Customers constantly ask "What is the price?", "Is size M available?", or "Do you have it in black?"—pulling owners away from running their shop.',
                icon: MessageSquare,
              },
              {
                title: 'Customer Ghosting & Burnout',
                desc: 'After spending 10 minutes replying manually, shoppers disappear without ordering—wasting valuable time and energy.',
                icon: Bot,
              },
              {
                title: 'Inventory Mismatches & Overselling',
                desc: 'Manual tracking leads to selling the same last item to two DM buyers simultaneously, causing cancellations and unhappy customers.',
                icon: ShieldCheck,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-lg text-slate-900">{card.title}</h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-600">End-to-End Flow</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 mt-2">
              From First DM to Dispatch Counter—Synchronized
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
            {[
              {
                step: '01',
                title: 'Customer Sends a DM',
                desc: 'AI checks your live inventory database for exact prices, sizes, colours, and available stock.',
              },
              {
                step: '02',
                title: 'Sales & Delivery Collection',
                desc: 'AI collects name, phone, delivery address, delivery option, and payment preference naturally.',
              },
              {
                step: '03',
                title: 'Atomic Stock Reservation',
                desc: 'Backend validates stock, reserves units immediately to prevent overselling, and notifies the manager.',
              },
              {
                step: '04',
                title: 'Confirm & Employee Packing',
                desc: 'Manager confirms order -> stock deducts permanently -> packing staff collects, packs, and stages for dispatch.',
              },
            ].map((s) => (
              <div key={s.step} className="relative bg-slate-50 rounded-2xl p-6 border border-slate-200/80">
                <span className="font-display text-3xl font-extrabold text-brand-600/30">{s.step}</span>
                <h3 className="font-bold text-slate-900 mt-2">{s.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-400">Platform Modules</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">
              Everything a modern local store needs in one dashboard
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-12">
            {[
              {
                icon: Bot,
                title: 'AI DM Sales Assistant',
                desc: 'Answers product inquiries using live database records only. Never hallucinates prices or stock.',
              },
              {
                icon: PackageCheck,
                title: 'Real-Time Stock Sync',
                desc: 'Tracks Total, Reserved, Available, and Sold stock with atomic overselling protection and low-stock alerts.',
              },
              {
                icon: ShoppingBag,
                title: 'Orders & Employee Tasks',
                desc: 'Full lifecycle from Pending to Delivered with packing instructions assigned straight to your floor staff.',
              },
              {
                icon: Receipt,
                title: 'Smart Daily Shopping Tracker',
                desc: 'Log wholesale market trips, purchase prices, and total expenditure—then restock inventory in one click.',
              },
              {
                icon: BarChart3,
                title: 'Revenue & Inventory Analytics',
                desc: 'Daily, weekly, and monthly revenue charts, best-selling vs slow-moving products, and spend trends.',
              },
              {
                icon: ShieldCheck,
                title: 'Strict AI/Backend Guardrails',
                desc: 'AI requests checks and orders; only authenticated backend logic modifies inventory or confirms payments.',
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="bg-slate-800/70 border border-slate-700/80 rounded-2xl p-6">
                  <div className="w-10 h-10 rounded-xl bg-brand-600/20 text-indigo-300 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-lg">{f.title}</h3>
                  <p className="text-sm text-slate-300 mt-2 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Operating Models */}
      <section id="models" className="py-20 bg-slate-50 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-600">Architecture</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 mt-2">
              Three Flexible Operating Models
            </h2>
            <p className="text-slate-600 mt-2">
              Designed to adapt to how your local business already sells—today and as you scale.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 mt-10">
            {[
              {
                badge: 'Model 1',
                title: 'In-Built Feature',
                desc: 'Integrates directly inside your existing Instagram or Facebook business page via Meta webhooks.',
              },
              {
                badge: 'Model 2',
                title: 'Independent App (Thread Assistant)',
                desc: 'Operates autonomously in the background, handling DM conversations, availability checks, and lead capture 24/7.',
              },
              {
                badge: 'Model 3',
                title: 'Small Business Management Website',
                desc: 'A complete back-office hub managing inventory, orders, employee packing, shopping logs, and sales analytics.',
              },
            ].map((m) => (
              <div key={m.badge} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 bg-brand-50 px-3 py-1 rounded-full">
                  <Layers className="w-3.5 h-3.5" /> {m.badge}
                </div>
                <h3 className="font-bold text-xl text-slate-900 mt-4">{m.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{m.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who Can Use It */}
      <section id="businesses" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-600">Built For Local Commerce</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 mt-2">
              Who thrives with Vendra?
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
            {[
              { icon: Tag, name: 'Thrift Shops', desc: 'Single-piece vintage drops with instant sold-out protection.' },
              { icon: Coffee, name: 'Local Cafes', desc: 'Daily cold brew, pastry boxes, and local pickup pre-orders.' },
              { icon: Store, name: 'Boutiques', desc: 'Curated seasonal edits with multi-colour & size tracking.' },
              { icon: Shirt, name: 'Clothing Stores', desc: 'High-volume Instagram DM inquiries turned into confirmed orders.' },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.name} className="p-6 rounded-2xl border border-slate-200 bg-white hover:border-brand-500/40 transition">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-brand-600 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-900">{b.name}</h3>
                  <p className="text-sm text-slate-600 mt-1.5">{b.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA + Footer */}
      <footer className="bg-slate-950 text-slate-300 pt-16 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-r from-brand-600 to-indigo-700 rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-12 text-white">
            <div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold">
                Ready to automate your DMs and inventory?
              </h3>
              <p className="text-indigo-100 mt-2 text-sm sm:text-base">
                Create your store account or jump straight into the live pre-seeded demo dashboard.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/register"
                className="bg-white text-brand-700 hover:bg-indigo-50 font-semibold px-5 py-3 rounded-xl text-sm transition"
              >
                Create Free Account
              </Link>
              <Link
                to="/login"
                className="bg-brand-900/50 hover:bg-brand-900 text-white border border-white/20 font-semibold px-5 py-3 rounded-xl text-sm transition"
              >
                Sign In to Demo
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800 pt-8 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-500" />
              <span className="font-semibold text-white">Vendra (AutoCommerce)</span> — Your Business. Your Inventory. Your AI Assistant.
            </div>
            <p>© {new Date().getFullYear()} Vendra AutoCommerce. Built for local commerce.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
