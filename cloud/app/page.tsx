export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6F0] text-[#2F3A33] relative overflow-x-hidden">
      {/* Soft ambient pastel blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 -left-28 h-96 w-96 rounded-full bg-[#E5EFE7]/75 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-36 -right-28 h-96 w-96 rounded-full bg-[#F9DFD1]/60 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-1/3 h-80 w-80 rounded-full bg-[#FBF0CE]/55 blur-3xl"
      />

      {/* Top Navigation */}
      <header className="relative z-10 mx-auto w-full max-w-6xl px-6 py-6 sm:px-10">
        <nav
          aria-label="Primary"
          className="flex items-center justify-between rounded-full border border-[#E3DDD2] bg-[#FFFDF9]/85 px-5 py-3 shadow-xs backdrop-blur-md"
        >
          <a href="#" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DCE8DF] text-[#4C6B55] shadow-inner transition-transform group-hover:scale-105">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path
                  d="M12 20V11M12 11C12 7.5 15 5 18.5 5C18.5 8.5 16 11 12 11ZM12 13C12 10 9.5 8 6.5 8C6.5 11 9 13 12 13Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-[#2F3A33]">
              Deskling
            </span>
          </a>

          <div className="hidden items-center gap-7 text-sm font-medium text-[#55665B] md:flex">
            <a
              href="#features"
              className="transition-colors hover:text-[#2F3A33]"
            >
              Wellness Pillars
            </a>
            <a
              href="#rituals"
              className="transition-colors hover:text-[#2F3A33]"
            >
              Daily Rhythm
            </a>
            <a
              href="#companion"
              className="transition-colors hover:text-[#2F3A33]"
            >
              Meet Deskling
            </a>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full bg-[#E5EFE7] px-3.5 py-1.5 text-xs font-semibold text-[#47644F]">
            <span className="h-2 w-2 rounded-full bg-[#5F7E68]" />
            Cosy Preview
          </span>
        </nav>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-6 pt-8 pb-16 sm:px-10 lg:pt-14 lg:pb-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE6DE] bg-[#FFFDF9] px-4 py-1.5 text-xs font-semibold tracking-wide text-[#5F7E68] shadow-2xs">
                <span>🌿</span>
                <span>Mindful Desktop Wellness &amp; Focus</span>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-[#2F3A33] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.12]">
                Say hello to{" "}
                <span className="inline-block rounded-2xl bg-[#DCE8DF]/80 px-3 py-0.5 text-[#496852]">
                  Deskling
                </span>
              </h1>

              <p className="text-xl font-semibold text-[#4E6956] sm:text-2xl">
                Your little companion for healthier workdays.
              </p>

              <p className="max-w-xl text-base leading-relaxed text-[#58685D] sm:text-lg">
                Workdays shouldn&apos;t leave you drained. Deskling quietly
                keeps you company right on your screen—sharing gentle stretch
                reminders, hydration nudges, eye-rest pauses, and warm
                encouragement while respecting your deep focus.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#features"
                  className="inline-flex items-center justify-center rounded-full bg-[#5F7E68] px-7 py-3.5 text-sm font-semibold text-[#FFFDF9] shadow-sm transition-all hover:bg-[#4F6C57] hover:shadow-md"
                >
                  Explore Cosy Features
                </a>
                <a
                  href="#rituals"
                  className="inline-flex items-center justify-center rounded-full border border-[#D8D1C5] bg-[#FFFDF9] px-7 py-3.5 text-sm font-semibold text-[#3E4D43] transition-colors hover:bg-[#F3ECE1]"
                >
                  How It Works
                </a>
              </div>

              {/* Pastel quick highlights */}
              <div className="grid grid-cols-3 gap-3 pt-4 max-w-lg">
                <div className="rounded-2xl border border-[#E6E0D5] bg-[#FFFDF9]/90 p-3.5 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6D8574]">
                    20-20-20
                  </p>
                  <p className="mt-1 text-xs text-[#5A695E]">Gentle eye care</p>
                </div>
                <div className="rounded-2xl border border-[#E6E0D5] bg-[#FFFDF9]/90 p-3.5 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#9A745D]">
                    Calm Flow
                  </p>
                  <p className="mt-1 text-xs text-[#5A695E]">Zero harsh alarms</p>
                </div>
                <div className="rounded-2xl border border-[#E6E0D5] bg-[#FFFDF9]/90 p-3.5 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#7A6E8A]">
                    Cosy Buddy
                  </p>
                  <p className="mt-1 text-xs text-[#5A695E]">Roams beside you</p>
                </div>
              </div>
            </div>

            {/* Right Cosy Deskling Illustration Card */}
            <div id="companion" className="lg:col-span-5">
              <div className="relative mx-auto max-w-md rounded-[2rem] border border-[#E5DEC9] bg-[#FFFDF9] p-6 shadow-lg sm:p-8">
                {/* Window top bar */}
                <div className="mb-5 flex items-center justify-between border-b border-[#F1EBE0] pb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#F5C6CB]" />
                    <span className="h-3 w-3 rounded-full bg-[#F7E3AF]" />
                    <span className="h-3 w-3 rounded-full bg-[#C7DEC9]" />
                  </div>
                  <span className="rounded-full bg-[#F4EDE2] px-3 py-1 text-xs font-medium text-[#66756A]">
                    Afternoon Focus • 24m left
                  </span>
                </div>

                {/* Desk Scene Canvas */}
                <div className="relative flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-[#EEF4EE] via-[#FAF6F0] to-[#F3ECE1] px-6 py-10">
                  {/* Speech Bubble */}
                  <div className="mb-5 rounded-2xl border border-[#DCE8DF] bg-[#FFFDF9] px-4 py-2.5 text-center text-sm font-medium text-[#425448] shadow-xs">
                    &ldquo;Unclench your shoulders &amp; take a warm sip! 🍵&rdquo;
                  </div>

                  {/* Cute SVG Deskling Mascot + Tea Mug */}
                  <div className="flex items-end justify-center gap-5">
                    <svg
                      viewBox="0 0 160 150"
                      className="h-36 w-36 animate-gentle-float drop-shadow-xs"
                      role="img"
                      aria-label="Deskling sage green sprout companion smiling warmly"
                    >
                      {/* Soft ground shadow */}
                      <ellipse
                        cx="80"
                        cy="138"
                        rx="46"
                        ry="8"
                        fill="#D8E2D9"
                      />
                      {/* Sprout stem & pastel leaves */}
                      <path
                        d="M80 38 V22"
                        stroke="#5F7E68"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M80 25 C80 12, 98 10, 102 21 C96 29, 85 28, 80 25 Z"
                        fill="#8FB397"
                        stroke="#5F7E68"
                        strokeWidth="3"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M80 27 C80 16, 63 14, 60 24 C65 31, 75 30, 80 27 Z"
                        fill="#A8C7AE"
                        stroke="#5F7E68"
                        strokeWidth="3"
                        strokeLinejoin="round"
                      />
                      {/* Little feet */}
                      <ellipse cx="62" cy="130" rx="11" ry="7" fill="#6F8F78" />
                      <ellipse cx="98" cy="130" rx="11" ry="7" fill="#6F8F78" />
                      {/* Round cosy sage body */}
                      <rect
                        x="32"
                        y="38"
                        width="96"
                        height="90"
                        rx="46"
                        fill="#9BB8A2"
                        stroke="#5F7E68"
                        strokeWidth="3.5"
                      />
                      {/* Cream tummy patch */}
                      <ellipse
                        cx="80"
                        cy="98"
                        rx="30"
                        ry="22"
                        fill="#FAF6F0"
                      />
                      {/* Happy curved eyes */}
                      <path
                        d="M58 74 Q64 67 70 74"
                        fill="none"
                        stroke="#2F3A33"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M90 74 Q96 67 102 74"
                        fill="none"
                        stroke="#2F3A33"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                      {/* Soft pastel blush cheeks */}
                      <ellipse
                        cx="52"
                        cy="83"
                        rx="8"
                        ry="5"
                        fill="#F4B8B8"
                        opacity="0.8"
                      />
                      <ellipse
                        cx="108"
                        cy="83"
                        rx="8"
                        ry="5"
                        fill="#F4B8B8"
                        opacity="0.8"
                      />
                      {/* Gentle smile */}
                      <path
                        d="M73 83 Q80 90 87 83"
                        fill="none"
                        stroke="#2F3A33"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                    </svg>

                    {/* Cosy Ceramic Mug */}
                    <svg
                      viewBox="0 0 64 72"
                      className="h-16 w-16"
                      aria-hidden="true"
                    >
                      <path
                        d="M22 18 Q20 11 24 6 M32 16 Q30 9 34 4"
                        fill="none"
                        stroke="#B8AE9E"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        className="animate-steam"
                      />
                      <rect
                        x="10"
                        y="24"
                        width="34"
                        height="36"
                        rx="9"
                        fill="#F9DFD1"
                        stroke="#8C7365"
                        strokeWidth="2.8"
                      />
                      <path
                        d="M44 31 H49 C54 31 54 49 49 49 H44"
                        fill="none"
                        stroke="#8C7365"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>

                {/* Status pills beneath scene */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-[#E5EFE7] px-3.5 py-1.5 font-semibold text-[#496852]">
                    Mood: Peaceful &amp; Attentive
                  </span>
                  <span className="rounded-full bg-[#FBF0CE] px-3.5 py-1.5 font-semibold text-[#7A6533]">
                    Hydration: 4 / 6 cups
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pastel Wellness Pillars */}
        <section
          id="features"
          className="mx-auto max-w-6xl px-6 py-16 sm:px-10"
        >
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-[#5F7E68]">
              Designed for Calm Productivity
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#2F3A33] sm:text-4xl">
              Small, kind habits built into your desk
            </h2>
            <p className="mt-3 text-base text-[#5C6B61]">
              Instead of noisy pop-ups or rigid schedules, Deskling blends into
              your workspace with soft pastel cues that care for your energy.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {/* Card 1: Sage */}
            <article className="rounded-3xl border border-[#DCE6DE] bg-[#E5EFE7]/65 p-7 transition-transform hover:-translate-y-1">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFDF9] text-2xl shadow-2xs">
                🌱
              </div>
              <h3 className="text-xl font-bold text-[#2F3A33]">
                Gentle Micro-Breaks
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4E5E53]">
                Timely invitations to rest your eyes, roll your shoulders, and
                step away for water—delivered softly when you finish a thought.
              </p>
            </article>

            {/* Card 2: Soft Buttercream */}
            <article className="rounded-3xl border border-[#EDE2BF] bg-[#FBF0CE]/65 p-7 transition-transform hover:-translate-y-1">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFDF9] text-2xl shadow-2xs">
                ☀️
              </div>
              <h3 className="text-xl font-bold text-[#2F3A33]">
                Cosy Focus Sessions
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#5C5338]">
                Start a quiet focus block and let Deskling study or build right
                beside you, celebrating small wins without breaking momentum.
              </p>
            </article>

            {/* Card 3: Soft Peach & Lavender */}
            <article className="rounded-3xl border border-[#EED3C5] bg-[#F9DFD1]/60 p-7 transition-transform hover:-translate-y-1">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFDF9] text-2xl shadow-2xs">
                💌
              </div>
              <h3 className="text-xl font-bold text-[#2F3A33]">
                Warm Check-Ins
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#614D44]">
                Thoughtful reflections that adapt to long afternoons, helping
                you wind down at the end of the day feeling balanced.
              </p>
            </article>
          </div>
        </section>

        {/* Daily Rhythm Section */}
        <section
          id="rituals"
          className="mx-auto max-w-6xl px-6 pt-6 pb-20 sm:px-10"
        >
          <div className="rounded-[2.25rem] border border-[#E5DEC9] bg-[#FFFDF9] p-8 shadow-xs sm:p-12">
            <div className="flex flex-col justify-between gap-6 border-b border-[#EFE8DC] pb-8 md:flex-row md:items-end">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#5F7E68]">
                  A Healthier Workday Rhythm
                </span>
                <h2 className="mt-2 text-2xl font-bold text-[#2F3A33] sm:text-3xl">
                  From first coffee to evening sign-off
                </h2>
              </div>
              <p className="max-w-md text-sm text-[#5C6B61]">
                Deskling pairs a roaming desktop friend with cloud-powered
                wellness intelligence to keep every hour sustainable.
              </p>
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-3">
              <div className="rounded-2xl bg-[#FAF6F0] p-6">
                <span className="inline-block rounded-full bg-[#DCE8DF] px-3 py-1 text-xs font-bold text-[#47644F]">
                  Morning
                </span>
                <h3 className="mt-3 text-lg font-bold text-[#2F3A33]">
                  Settle In Calmly
                </h3>
                <p className="mt-1.5 text-sm text-[#5C6B61]">
                  Pick one meaningful priority for the morning while Deskling
                  sets a gentle pace for your session.
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF6F0] p-6">
                <span className="inline-block rounded-full bg-[#EAE4F2] px-3 py-1 text-xs font-bold text-[#5C516E]">
                  Midday
                </span>
                <h3 className="mt-3 text-lg font-bold text-[#2F3A33]">
                  Breathe &amp; Recharge
                </h3>
                <p className="mt-1.5 text-sm text-[#5C6B61]">
                  Friendly posture, water, and daylight reminders keep afternoon
                  fatigue away before it builds up.
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF6F0] p-6">
                <span className="inline-block rounded-full bg-[#F5DFE4] px-3 py-1 text-xs font-bold text-[#754B55]">
                  Evening
                </span>
                <h3 className="mt-3 text-lg font-bold text-[#2F3A33]">
                  Wrap Up Proudly
                </h3>
                <p className="mt-1.5 text-sm text-[#5C6B61]">
                  Celebrate what you completed today and close your laptop with
                  a clear, rested mind.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Cosy Footer */}
      <footer className="relative z-10 border-t border-[#E6DFD3] bg-[#F4EDE2]/80">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-[#5C6B61] sm:flex-row sm:px-10">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <span className="font-bold text-[#2F3A33]">Deskling</span>
            <span>Your little companion for healthier workdays.</span>
          </div>

          <div className="flex items-center gap-5 text-xs font-medium">
            <span>Built for JustBuildLah</span>
            <a
              href="/api/health"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D4DFD7] bg-[#FFFDF9] px-3 py-1 text-[#4A6853] transition-colors hover:bg-[#E5EFE7]"
            >
              <span className="h-2 w-2 rounded-full bg-[#5F7E68]" />
              Service Status
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
