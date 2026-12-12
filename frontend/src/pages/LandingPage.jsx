import { Link } from 'react-router-dom';
import ThemedBackground from '../components/common/ThemedBackground';
import {
  Bot,
  PackageCheck,
  ShoppingBag,
  Receipt,
  BarChart3,
  ArrowRight,
  ShieldCheck,
  Layers,
  Store,
  Coffee,
  Shirt,
  Tag,
  MessageSquare,
  Truck,
  Sparkles,
} from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F5F2EB] text-[#171614]">
      {/* Top Announcement Strip (NORA style) */}
      <div className="bg-[#6B6257] text-[#F5F2EB] text-[10px] sm:text-[11px] uppercase tracking-[0.14em] py-2 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span className="hidden sm:inline">AUTOCOMMERCE PLATFORM FOR LOCAL SHOPS</span>
          <span className="mx-auto sm:mx-0 font-medium">
            YOUR BUSINESS · YOUR INVENTORY · YOUR AI ASSISTANT
          </span>
          <span className="hidden md:inline">IG & FB DM AUTOMATION · 24/7</span>
        </div>
      </div>

      {/* Minimal Editorial Navbar */}
      <header className="sticky top-0 z-30 bg-[#F5F2EB]/95 backdrop-blur-md border-b border-[#DFD8CA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <nav className="hidden md:flex items-center gap-7 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#3B3630]">
            <a href="#businesses" className="hover:text-[#171614] transition">Catalog</a>
            <a href="#how-it-works" className="hover:text-[#171614] transition">Workflow</a>
            <a href="#modules" className="hover:text-[#171614] transition">Modules</a>
            <a href="#models" className="hover:text-[#171614] transition">Models</a>
          </nav>

          <Link to="/" className="flex items-center gap-2 shrink-0 md:hidden">
            <span className="font-display font-bold text-2xl tracking-[0.08em] uppercase text-[#171614]">
              VENDRA
            </span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-5 ml-auto shrink-0">
            <Link
              to="/login"
              className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#171614] hover:text-[#6E675D] whitespace-nowrap px-2 py-2"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] px-4 py-2.5 transition whitespace-nowrap"
            >
              Get Started <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Monumental Editorial Hero */}
      <section className="relative min-h-[600px] pt-4 pb-16 sm:pt-6 sm:pb-20 border-b border-[#DFD8CA] overflow-hidden">
        <ThemedBackground
          variant="light"
          className="absolute inset-0 z-0 opacity-70"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Oversized Masthead */}
          <div className="text-center select-none overflow-hidden pb-4 sm:pb-6">
            <h1 className="font-display font-semibold uppercase text-[64px] sm:text-[118px] lg:text-[168px] leading-[0.86] tracking-[0.04em] text-[#171614]">
              VENDRA
            </h1>
          </div>

          <div className="grid lg:grid-cols-12 gap-10 items-center pt-2">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E675D]">
                AUTOCOMMERCE · LOCAL RETAIL AI
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#171614] leading-[1.05]">
                Warmth in every reply, precision in every stock count.
              </h2>
              <p className="text-sm sm:text-base text-[#544E46] leading-relaxed max-w-md">
                Built for thrift shops, cafes, boutiques, and clothing stores. Turn endless
                Instagram and Facebook DMs into verified orders with real-time stock reservation,
                Razorpay links, and daily restocking logs.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.15em] px-6 py-3.5 transition"
                >
                  Launch Store
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 bg-transparent hover:bg-[#ECE7DC] text-[#171614] border border-[#171614] text-xs font-semibold uppercase tracking-[0.15em] px-6 py-3.5 transition"
                >
                  Live Demo
                </Link>
              </div>
            </div>

            {/* Framed Editorial DM-to-Stock Showcase */}
            <div className="lg:col-span-7">
              <div className="bg-gradient-to-br from-[#DFD5C5] via-[#CBBFA9] to-[#A89882] p-5 sm:p-8 border border-[#C9C0B0]">
                <div className="bg-[#FAF8F4] border border-[#DFD8CA] p-5 sm:p-6 shadow-xl space-y-4">
                  <div className="flex items-center justify-between border-b border-[#ECE7DC] pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-[#171614] text-[#F5F2EB] flex items-center justify-center text-[11px] font-semibold tracking-wider">
                        DM
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#171614]">
                          Instagram & Messenger Live Sync
                        </p>
                        <p className="text-[11px] text-[#6E675D]">
                          Grounded strictly in MongoDB inventory
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] px-2.5 py-1 bg-[#ECE7DC] text-[#171614] border border-[#C9C0B0]">
                      Real-Time
                    </span>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="flex justify-start">
                      <div className="bg-[#ECE7DC] text-[#171614] px-4 py-2.5 max-w-[82%] text-xs sm:text-sm">
                        Hi! Is the Oversized Linen Shirt available in Ivory size M? What is the price?
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <div className="bg-[#171614] text-[#F5F2EB] px-4 py-3 max-w-[85%] space-y-1 text-xs sm:text-sm">
                        <p>
                          Yes — <strong>Oversized Linen Shirt</strong> is <strong>In Stock</strong>{' '}
                          (16 available) at <strong>₹1,299</strong>.
                        </p>
                        <p className="text-[#C9C0B0] text-xs">
                          Colours: Black, Ivory, Sage · Sizes: S, M, L, XL. Shall I reserve one for you?
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#F5F2EB] border border-[#DFD8CA] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#3B3630]">
                      Order VND-1041 · Atomic Stock Reserved · Razorpay Link Ready
                    </span>
                    <span className="uppercase tracking-[0.12em] text-[10px] font-semibold text-[#6E675D]">
                      Pending Confirm
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dark Editorial 4-Card Strip (Who It's For - matching NORA's dark band) */}
      <section id="businesses" className="relative bg-[#161513] text-[#F5F2EB] py-14 sm:py-16 overflow-hidden">
        <ThemedBackground
          variant="dark"
          className="absolute inset-0 z-0 opacity-60"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Tag,
                title: 'THRIFT SHOPS',
                desc: 'One-of-one drops with instant reservation & zero overselling.',
                tone: 'from-[#3D352C] to-[#241F1A]',
              },
              {
                icon: Coffee,
                title: 'LOCAL CAFES',
                desc: 'Cold brew bottles, pastry boxes, and local pickup pre-orders.',
                tone: 'from-[#4A3B2C] to-[#261E16]',
              },
              {
                icon: Store,
                title: 'BOUTIQUES',
                desc: 'Curated collections with multi-colour, size, and photo sharing.',
                tone: 'from-[#3A3732] to-[#201E1B]',
              },
              {
                icon: Shirt,
                title: 'CLOTHING STORES',
                desc: 'Turn late-night Instagram & Facebook DMs into confirmed sales.',
                tone: 'from-[#35322E] to-[#1D1B18]',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to="/register"
                  className="group flex items-center gap-4 border border-[#2F2C27] bg-[#1D1B18] hover:border-[#6E675D] p-3.5 transition"
                >
                  <div
                    className={`w-20 h-20 shrink-0 bg-gradient-to-br ${item.tone} flex items-center justify-center border border-[#3B3630]`}
                  >
                    <Icon className="w-6 h-6 text-[#DFD8CA]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-[#F5F2EB]">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-[#A89F91] mt-1 line-clamp-2">{item.desc}</p>
                    <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[#DFD8CA] mt-2 group-hover:translate-x-1 transition-transform">
                      Explore <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Split 50/50 Editorial Section (Problem & Workflow) */}
      <section id="how-it-works" className="bg-[#FAF8F4] border-b border-[#DFD8CA]">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12">
          <div className="lg:col-span-5 px-6 sm:px-10 lg:px-12 py-16 lg:py-20 flex flex-col justify-center space-y-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E675D]">
              END-TO-END WORKFLOW
            </p>
            <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#171614] leading-[1.06]">
              From late-night DM to dispatch counter.
            </h2>
            <p className="text-sm text-[#544E46] leading-relaxed">
              Stop answering &ldquo;What is the price?&rdquo; or &ldquo;Is size M available?&rdquo;
              at midnight and losing sales to customer ghosting. Vendra checks live stock, sends
              product photos, collects delivery & payment details, reserves stock atomically, and
              assigns packing tasks to your staff.
            </p>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-[11px] font-semibold uppercase tracking-[0.16em] px-6 py-3.5 transition"
              >
                Explore Live Dashboard
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#E7DFD1] p-8 sm:p-12 flex items-center justify-center">
            <div className="w-full max-w-xl grid sm:grid-cols-2 gap-4">
              {[
                {
                  step: '01',
                  title: 'Customer Sends DM',
                  desc: 'AI reads live inventory prices, sizes, colours, and owner-uploaded photos.',
                },
                {
                  step: '02',
                  title: 'Checkout & Payment',
                  desc: 'Collects address & phone, creates Razorpay links, and verifies real payment status.',
                },
                {
                  step: '03',
                  title: 'Atomic Stock Reserve',
                  desc: 'Available = Total − Reserved. Concurrent orders never oversell your last piece.',
                },
                {
                  step: '04',
                  title: 'Confirm & Staff Pack',
                  desc: 'Manager confirms → stock deducts once → employee collects & stages for dispatch.',
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="bg-[#FAF8F4] border border-[#DFD8CA] p-5 space-y-2 shadow-sm"
                >
                  <span className="font-display text-2xl font-bold text-[#8F877B]">{s.step}</span>
                  <h3 className="font-sans text-xs font-bold uppercase tracking-[0.12em] text-[#171614]">
                    {s.title}
                  </h3>
                  <p className="text-xs text-[#544E46] leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Hairline Value Strip (matching NORA's 4-icon strip) */}
      <section className="py-12 bg-[#F5F2EB] border-b border-[#DFD8CA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            {
              icon: Truck,
              title: 'REAL-TIME STOCK SYNC',
              desc: 'Total, Reserved, Available & Sold stay exact across every order.',
            },
            {
              icon: MessageSquare,
              title: 'ZERO HALLUCINATION AI',
              desc: 'Never invents prices, sizes, photos, or false payment confirmations.',
            },
            {
              icon: ShieldCheck,
              title: 'VERIFIED PAYMENTS',
              desc: 'Razorpay links, HMAC webhooks & UPI UTR manager verification.',
            },
            {
              icon: Sparkles,
              title: 'STAFF PACKING TASKS',
              desc: 'Manager confirms → packing instructions go straight to floor staff.',
            },
          ].map((v) => {
            const Icon = v.icon;
            return (
              <div key={v.title} className="flex items-start gap-3.5">
                <Icon className="w-6 h-6 text-[#3B3630] stroke-[1.5] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[#171614]">
                    {v.title}
                  </h3>
                  <p className="text-xs text-[#6E675D] mt-1 leading-relaxed">{v.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5-Column Showcase Row ("CORE MODULES" matching NORA's "BESTSELLERS" 5-card grid) */}
      <section id="modules" className="py-16 bg-[#FAF8F4] border-b border-[#DFD8CA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E675D]">
                PLATFORM ARCHITECTURE
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#171614] mt-1">
                Core Modules
              </h2>
            </div>
            <Link
              to="/login"
              className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#171614] border-b border-[#171614] pb-0.5 hover:text-[#6E675D]"
            >
              Open Workspace
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
            {[
              {
                icon: Bot,
                title: 'AI DM Assistant',
                sub: 'IG & FB automation',
                tag: 'Live Grounding',
              },
              {
                icon: PackageCheck,
                title: 'Inventory Sync',
                sub: 'Atomic reservations',
                tag: 'Zero Oversell',
              },
              {
                icon: ShoppingBag,
                title: 'Orders & Packing',
                sub: 'Manager + Staff roles',
                tag: 'Razorpay Ready',
              },
              {
                icon: Receipt,
                title: 'Shopping Tracker',
                sub: 'Daily market restocks',
                tag: '1-Click Sync',
              },
              {
                icon: BarChart3,
                title: 'Sales Analytics',
                sub: 'Revenue vs Spend',
                tag: 'Daily / Monthly',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link key={card.title} to="/login" className="group block">
                  <div className="aspect-square bg-[#ECE7DC] border border-[#DFD8CA] group-hover:border-[#171614] transition flex flex-col items-center justify-center p-6 relative">
                    <span className="absolute top-3 right-3 text-[9px] uppercase tracking-[0.14em] font-semibold text-[#6E675D]">
                      {card.tag}
                    </span>
                    <div className="w-14 h-14 bg-[#FAF8F4] border border-[#DFD8CA] flex items-center justify-center text-[#171614] group-hover:bg-[#171614] group-hover:text-[#F5F2EB] transition">
                      <Icon className="w-6 h-6 stroke-[1.5]" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-xs font-semibold text-[#171614]">{card.title}</p>
                    <p className="text-[11px] text-[#6E675D] mt-0.5">{card.sub}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3 Operating Models Editorial Band */}
      <section id="models" className="py-16 bg-[#F5F2EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-xl mb-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E675D]">
              OPERATING MODELS
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#171614] mt-1">
              Three flexible ways to run your shop
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                badge: 'Model 01',
                title: 'In-Built Feature',
                desc: 'Connects straight to your existing Instagram & Facebook Business pages via signed Meta webhooks.',
              },
              {
                badge: 'Model 02',
                title: 'Independent AI Thread',
                desc: 'Runs autonomously in the background as a standalone AI microservice answering customer DMs 24/7.',
              },
              {
                badge: 'Model 03',
                title: 'Business Management Hub',
                desc: 'Full store back-office managing inventory, orders, transactions, employee tasks, restocking, and analytics.',
              },
            ].map((m) => (
              <div key={m.badge} className="bg-[#FAF8F4] border border-[#DFD8CA] p-7 space-y-3">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E675D]">
                  <Layers className="w-3.5 h-3.5" /> {m.badge}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#171614]">{m.title}</h3>
                <p className="text-xs sm:text-sm text-[#544E46] leading-relaxed">{m.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Dark Footer */}
      <footer className="bg-[#161513] text-[#C9C0B0] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-10 border-b border-[#2E2B27]">
            <div>
              <span className="font-display text-4xl font-semibold tracking-[0.06em] uppercase text-[#F5F2EB]">
                VENDRA
              </span>
              <p className="text-xs uppercase tracking-[0.16em] text-[#8F877B] mt-1">
                Your Business. Your Inventory. Your AI Assistant.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/register"
                className="bg-[#F5F2EB] text-[#171614] hover:bg-[#ECE7DC] text-[11px] font-semibold uppercase tracking-[0.14em] px-5 py-3 transition"
              >
                Create Store Account
              </Link>
              <Link
                to="/login"
                className="border border-[#544E46] text-[#F5F2EB] hover:border-[#F5F2EB] text-[11px] font-semibold uppercase tracking-[0.14em] px-5 py-3 transition"
              >
                Sign In to Demo
              </Link>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#8F877B]">
            <span>Vendra AutoCommerce — AI Inventory & DM Automation</span>
            <span>© {new Date().getFullYear()} Vendra. Built for local commerce.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
