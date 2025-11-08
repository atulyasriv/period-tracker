// src/SerenSync.jsx
import React, { useEffect, useState, useMemo } from "react";
import {
  Droplets,
  Calendar as CalIcon,
  Pin,
  Volume2,
  VolumeX,
  Flower2,
} from "lucide-react";

/**
 * SerenSync.jsx
 * - Water tracker with upward animated waves (click Add to fill)
 * - Calendar: click a period start date -> predicts next period and phases
 * - Mood + Yoga + Journal + persistence via localStorage
 * - Lightweight, self-contained UI (Tailwind classes)
 */

export default function SerenSync() {
  // UI state
  const [activeTab, setActiveTab] = useState("home");
  const [showIntro, setShowIntro] = useState(true);
  const [ambientSound, setAmbientSound] = useState(false);

  // persisted data
  const [waterCount, setWaterCount] = useState(() =>
    Number(localStorage.getItem("seren_waterCount") || 0)
  );

  const [periodDates, setPeriodDates] = useState(() => {
    try {
      const raw = localStorage.getItem("seren_periodDates");
      return raw ? JSON.parse(raw).map((t) => new Date(t)) : [];
    } catch {
      return [];
    }
  });

  const [journalEntries, setJournalEntries] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("seren_journal") || "[]");
    } catch {
      return [];
    }
  });

  const [pinnedYoga, setPinnedYoga] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("seren_pinnedYoga") || "[]");
    } catch {
      return [];
    }
  });

  // quick UI helpers
  const [moodReply, setMoodReply] = useState(null);
  const [currentJournal, setCurrentJournal] = useState("");

  // persist effects
  useEffect(
    () => localStorage.setItem("seren_waterCount", String(waterCount)),
    [waterCount]
  );
  useEffect(
    () =>
      localStorage.setItem(
        "seren_periodDates",
        JSON.stringify(periodDates.map((d) => d.getTime()))
      ),
    [periodDates]
  );
  useEffect(
    () => localStorage.setItem("seren_journal", JSON.stringify(journalEntries)),
    [journalEntries]
  );
  useEffect(
    () => localStorage.setItem("seren_pinnedYoga", JSON.stringify(pinnedYoga)),
    [pinnedYoga]
  );

  // ambient audio
  useEffect(() => {
    let audio;
    if (ambientSound) {
      audio = new Audio(
        "https://cdn.pixabay.com/download/audio/2022/03/15/audio_b8150903e5.mp3"
      );
      audio.loop = true;
      audio.volume = 0.12;
      audio.play().catch(() => {});
    }
    return () => {
      if (audio) audio.pause();
    };
  }, [ambientSound]);

  // intro
  useEffect(() => {
    const t = setTimeout(() => setShowIntro(false), 1600);
    return () => clearTimeout(t);
  }, []);

  // sample yoga sessions
  const yogaSessions = [
    {
      id: 1,
      title: "Morning Balance Flow",
      duration: "12m",
      url: "https://www.youtube.com/watch?v=GLy2rYHwUqY",
    },
    {
      id: 2,
      title: "Evening Stress Release",
      duration: "20m",
      url: "https://www.youtube.com/watch?v=wr6rgKIbhPo",
    },
    {
      id: 3,
      title: "Gentle Cramp Relief",
      duration: "10m",
      url: "https://www.youtube.com/watch?v=7vD0Rf_q5u4",
    },
    {
      id: 4,
      title: "Energy Morning Stretch",
      duration: "8m",
      url: "https://www.youtube.com/watch?v=VaoV1PrYft4",
    },
    {
      id: 5,
      title: "Deep Sleep Meditation",
      duration: "22m",
      url: "https://www.youtube.com/watch?v=inpok4MKVLM",
    },
  ];

  /* -------------------------
     Calendar helpers & predictions
     ------------------------- */
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const getDaysInMonth = (date) => {
    const y = date.getFullYear();
    const m = date.getMonth();
    const first = new Date(y, m, 1);
    const last = new Date(y, m + 1, 0);
    return {
      daysInMonth: last.getDate(),
      startingDayOfWeek: first.getDay(),
      year: y,
      month: m,
    };
  };

  const sameDay = (a, b) =>
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear();

  const togglePeriodDate = (day) => {
    const dt = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      day
    );
    const exists = periodDates.some((d) => sameDay(d, dt));
    if (exists) {
      setPeriodDates((prev) => prev.filter((d) => !sameDay(d, dt)));
    } else {
      setPeriodDates((prev) => {
        const next = [...prev, dt].sort((a, b) => a - b);
        // ensure unique dates
        return next.filter((v, i, arr) => i === 0 || !sameDay(v, arr[i - 1]));
      });
    }
  };

  // compute average cycle if we have >= 2 period starts
  const inferredCycleLength = useMemo(() => {
    if (periodDates.length < 2) return 28;
    const sorted = [...periodDates].sort((a, b) => a - b);
    const diffs = [];
    for (let i = 1; i < sorted.length; i++) {
      diffs.push(
        Math.round((sorted[i] - sorted[i - 1]) / (1000 * 60 * 60 * 24))
      );
    }
    if (!diffs.length) return 28;
    const avg = Math.round(diffs.reduce((s, x) => s + x, 0) / diffs.length);
    // clamp to 28-35 as asked
    return Math.max(28, Math.min(35, avg));
  }, [periodDates]);

  // menstrual length inference: if user marked consecutive days, detect length, else default to 5 but allow 2-7
  const inferredMenstrualLength = useMemo(() => {
    if (!periodDates.length) return 5;
    // find runs of consecutive days
    const sorted = [...periodDates].sort((a, b) => a - b);
    // assume the last run length as menstrual days
    let run = 1;
    for (let i = sorted.length - 1; i > 0; i--) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      const diff = Math.round((cur - prev) / (1000 * 60 * 60 * 24));
      if (diff === 1) run++;
      else break;
    }
    return Math.max(2, Math.min(7, run));
  }, [periodDates]);

  const calculateCycleInfo = () => {
    if (!periodDates.length) return null;
    const sorted = [...periodDates].sort((a, b) => a - b);
    const last = sorted[sorted.length - 1];
    const lastStart = new Date(
      last.getFullYear(),
      last.getMonth(),
      last.getDate()
    );

    const avgCycle = inferredCycleLength; // 28-35
    const menstrualDays = inferredMenstrualLength; // 2-7
    const ovOffset = 14; // ovulation offset from period start

    const nextPeriod = new Date(lastStart);
    nextPeriod.setDate(nextPeriod.getDate() + avgCycle);

    const ovulation = new Date(lastStart);
    ovulation.setDate(ovulation.getDate() + ovOffset);

    const menstrualStart = new Date(lastStart);
    const menstrualEnd = new Date(lastStart);
    menstrualEnd.setDate(menstrualEnd.getDate() + menstrualDays - 1);

    const follicularStart = new Date(menstrualEnd);
    follicularStart.setDate(follicularStart.getDate() + 1);
    const follicularEnd = new Date(ovulation);
    follicularEnd.setDate(follicularEnd.getDate() - 1);

    const lutealStart = new Date(ovulation);
    lutealStart.setDate(lutealStart.getDate() + 1);
    const lutealEnd = new Date(nextPeriod);
    lutealEnd.setDate(lutealEnd.getDate() - 1);

    return {
      lastPeriod: lastStart,
      nextPeriod,
      ovulation,
      ranges: {
        menstrual: { start: menstrualStart, end: menstrualEnd },
        follicular: { start: follicularStart, end: follicularEnd },
        ovulation: { start: ovulation, end: ovulation },
        luteal: { start: lutealStart, end: lutealEnd },
      },
    };
  };

  const cycleInfo = useMemo(calculateCycleInfo, [
    periodDates,
    inferredCycleLength,
    inferredMenstrualLength,
  ]);

  const dateInRange = (date, range) => {
    if (!range || !range.start || !range.end) return false;
    const d = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    ).getTime();
    const s = new Date(
      range.start.getFullYear(),
      range.start.getMonth(),
      range.start.getDate()
    ).getTime();
    const e = new Date(
      range.end.getFullYear(),
      range.end.getMonth(),
      range.end.getDate()
    ).getTime();
    return d >= s && d <= e;
  };

  /* -------------------------
     Mood + Journal + Yoga
     ------------------------- */
  const moods = [
    {
      id: "happy",
      emoji: "😊",
      reply: "Lovely to see you smiling — spread that glow! ✨",
    },
    {
      id: "sad",
      emoji: "😢",
      reply: "It's okay to be gentle with yourself today. 🌧️ Rest if you can.",
    },
    {
      id: "anxious",
      emoji: "😰",
      reply: "Let's breathe. Try a 3-minute breathing break. 🌬️",
    },
    {
      id: "calm",
      emoji: "🕊️",
      reply: "You're centered — keep the calm going. 🌿",
    },
    {
      id: "energetic",
      emoji: "⚡",
      reply: "Energy up! Great time for movement or a small win. 💪",
    },
    {
      id: "tired",
      emoji: "😴",
      reply: "Be kind — short nap or warm tea might help. ☕",
    },
    {
      id: "focused",
      emoji: "🎯",
      reply: "You're in the zone — flow state engaged. 🚀",
    },
    {
      id: "craving",
      emoji: "🍫",
      reply: "Cravings are real — try a healthy swap or small treat. 🍓",
    },
  ];
  const handleMood = (m) => {
    setMoodReply(m.reply);
    setTimeout(() => setMoodReply(null), 4000);
  };

  // Journal
  const saveJournal = () => {
    if (!currentJournal.trim()) return;
    const e = {
      id: Date.now(),
      text: currentJournal.trim(),
      date: new Date().toISOString(),
    };
    setJournalEntries((p) => [e, ...p]);
    setCurrentJournal("");
  };
  const deleteJournal = (id) =>
    setJournalEntries((p) => p.filter((x) => x.id !== id));

  // Yoga interactions (pin/open)
  const startYoga = (s) => {
    window.open(s.url, "_blank", "noopener");
  };
  const togglePin = (id) =>
    setPinnedYoga((p) =>
      p.includes(id) ? p.filter((x) => x !== id) : [...p, id]
    );

  /* -------------------------
     Water circle fill logic
     ------------------------- */
  const addWater = () =>
    setWaterCount((c) => {
      const next = Math.min(8, c + 1);
      // if reaches full, show small celebratory reply
      if (next >= 8) {
        setTimeout(() => {
          // small UI effect (could be toast)
        }, 220);
      }
      return next;
    });
  const resetWater = () => setWaterCount(0);

  /* -------------------------
     Calendar grid data
     ------------------------- */
  const { daysInMonth, startingDayOfWeek, year, month } =
    getDaysInMonth(currentMonth);

  /* -------------
     UI: Intro
     ------------- */
  if (showIntro) {
    return (
      <div className="h-screen w-screen bg-gradient-to-b from-black via-[#1b0b0f] to-[#180814] flex items-center justify-center">
        <div className="text-center animate-pulse">
          <div className="mx-auto w-28 h-28 rounded-full bg-gradient-to-br from-pink-500 to-violet-600 flex items-center justify-center shadow-2xl">
            <Flower2 className="text-white" size={36} />
          </div>
          <h1 className="mt-6 text-4xl font-extrabold text-white tracking-tight">
            SerenSync
          </h1>
        </div>
      </div>
    );
  }

  /* -------------
     RENDER
     ------------- */
  return (
    <div className="min-h-screen bg-[#0e0b0e] text-gray-100">
      {/* Top bar */}
      <div className="sticky top-0 z-40 bg-gradient-to-b from-[#13060a]/80 to-transparent border-b border-white/6">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-pink-500 to-violet-600 flex items-center justify-center shadow-xl">
              <Flower2 className="text-white" size={16} />
            </div>
            <div className="text-lg font-semibold">SerenSync</div>
            <div className="ml-4 text-sm text-gray-400 hidden sm:block italic">
              Your cycle, your wellness — soft & sure
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1 bg-[#111010] rounded-full text-sm text-gray-300">
              {/* yoga count removed as requested */}
            </div>
            <div className="px-3 py-1 bg-[#111010] rounded-full text-sm text-gray-300">
              {periodDates.length} period days
            </div>
            <button
              onClick={() => setAmbientSound((s) => !s)}
              className="p-2 rounded-full bg-[#111010] text-gray-300"
            >
              {ambientSound ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          </div>
        </div>
      </div>

      {/* main content */}
      <div className="max-w-6xl mx-auto px-6 pt-8">
        {/* header / tabs */}
        <div className="bg-[linear-gradient(180deg,rgba(255,255,255,0.02),rgba(255,255,255,0.00))] border border-white/6 rounded-2xl p-6 shadow-2xl mb-6">
          <h2 className="text-3xl font-extrabold text-white">Hi beautiful</h2>
          <p className="text-gray-400 mt-1">
            Track your cycle to get personalized suggestions.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            {[
              "home",
              "water",
              "yoga",
              "quotes",
              "calendar",
              "mood",
              "journal",
            ].map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className={`px-4 py-2 rounded-full text-sm transition ${
                  activeTab === t
                    ? "bg-gradient-to-r from-pink-400 to-violet-500 text-black font-semibold shadow-lg"
                    : "bg-[#120b0d] text-gray-300"
                }`}
              >
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* CONTENT */}
        {/* HOME (small overview) */}
        {activeTab === "home" && (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="rounded-xl p-6 bg-[#10070a]/60 border border-white/6 shadow-lg">
              <h3 className="font-semibold text-white">Hydration</h3>
              <p className="text-gray-400 mt-2">
                Open the Water tab to track your glasses. Smooth circular UI
                there.
              </p>
            </div>
            <div className="rounded-xl p-6 bg-[#10070a]/60 border border-white/6 shadow-lg">
              <h3 className="font-semibold text-white">Yoga Fingers</h3>
              <p className="text-gray-400 mt-2">
                Open Yoga for curated flows; pin favorites.
              </p>
            </div>
            <div className="rounded-xl p-6 bg-[#10070a]/60 border border-white/6 shadow-lg">
              <h3 className="font-semibold text-white">Cycle Overview</h3>
              <p className="text-gray-400 mt-2">
                {cycleInfo ? (
                  <>
                    Next:{" "}
                    <span className="text-pink-300 font-medium">
                      {cycleInfo.nextPeriod.toLocaleDateString()}
                    </span>
                    <br />
                    Ovulation:{" "}
                    <span className="text-amber-300">
                      {cycleInfo.ovulation.toLocaleDateString()}
                    </span>
                  </>
                ) : (
                  "Mark a period day in Calendar to enable predictions"
                )}
              </p>
            </div>
          </div>
        )}

        {/* WATER */}
        {activeTab === "water" && (
          <div className="rounded-2xl p-8 bg-[linear-gradient(180deg,#0f0910,transparent)] border border-white/6 shadow-2xl flex gap-8 items-center">
            <div className="w-64 h-64 relative flex items-center justify-center">
              {/* circle with SVG waves */}
              <div className="relative w-64 h-64 rounded-full overflow-hidden border-2 border-pink-500 shadow-2xl bg-[#0a0810]">
                <svg
                  className="absolute inset-0 w-full h-full"
                  viewBox="0 0 200 200"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <clipPath id="waveClip">
                      <circle cx="100" cy="100" r="98" />
                    </clipPath>
                    <linearGradient id="gradA" x1="0" x2="0" y1="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#3b82f6"
                        stopOpacity="0.95"
                      />
                      <stop
                        offset="100%"
                        stopColor="#0ea5e9"
                        stopOpacity="0.95"
                      />
                    </linearGradient>
                    <linearGradient id="gradB" x1="0" x2="0" y1="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#60a5fa"
                        stopOpacity="0.85"
                      />
                      <stop
                        offset="100%"
                        stopColor="#3b82f6"
                        stopOpacity="0.95"
                      />
                    </linearGradient>
                  </defs>

                  <g clipPath="url(#waveClip)">
                    <path
                      className="wave1-path transition-all duration-700 ease-out"
                      d={`M0 ${200 - (waterCount / 8) * 180} 
          Q40 ${190 - (waterCount / 8) * 180}, 80 ${
                        200 - (waterCount / 8) * 180
                      } 
          T160 ${200 - (waterCount / 8) * 180} T240 ${
                        200 - (waterCount / 8) * 180
                      }
          V200 H0 Z`}
                      fill="url(#gradA)"
                    >
                      <animateTransform
                        attributeName="transform"
                        type="translate"
                        from="0 0"
                        to="-40 0"
                        dur="5s"
                        repeatCount="indefinite"
                      />
                    </path>

                    <path
                      className="wave2-path transition-all duration-700 ease-out"
                      d={`M0 ${205 - (waterCount / 8) * 180} 
          Q40 ${215 - (waterCount / 8) * 180}, 80 ${
                        205 - (waterCount / 8) * 180
                      } 
          T160 ${205 - (waterCount / 8) * 180} T240 ${
                        205 - (waterCount / 8) * 180
                      }
          V200 H0 Z`}
                      fill="url(#gradB)"
                      opacity="0.85"
                    >
                      <animateTransform
                        attributeName="transform"
                        type="translate"
                        from="0 0"
                        to="-60 0"
                        dur="7s"
                        repeatCount="indefinite"
                      />
                    </path>
                  </g>
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-white pointer-events-none">
                  <div className="text-4xl font-bold drop-shadow-lg">
                    {waterCount}/8
                  </div>
                  <div className="text-sm text-gray-300 mt-1">glasses</div>
                </div>
              </div>
            </div>

            <div className="flex-1">
              <h3 className="text-2xl font-semibold">Daily Hydration</h3>
              <p className="text-gray-400 mt-2">
                Glow starts with hydration, tap add to sip your way to balance💧
              </p>

              <div className="mt-6 flex gap-3">
                <button
                  onClick={addWater}
                  className="px-6 py-3 rounded-full bg-gradient-to-r from-pink-400 to-violet-500 text-black font-semibold hover:scale-105 transition"
                >
                  + Add glass
                </button>
                <button
                  onClick={resetWater}
                  className="px-6 py-3 rounded-full bg-[#12060a] text-gray-300 border border-white/6 hover:bg-[#1a0a12]"
                >
                  Reset
                </button>
              </div>

              {waterCount >= 8 && (
                <div className="mt-6 p-4 border border-pink-600 rounded-lg bg-[#0b0710]/60">
                  <div className="text-pink-300 font-semibold">
                    All done! Your skin and soul say thank you🌷
                  </div>
                  <div className="text-gray-400 text-sm mt-1">
                    Great job keeping a consistent habit.
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* YOGA */}
        {activeTab === "yoga" && (
          <div className="grid md:grid-cols-3 gap-4">
            {yogaSessions.map((s) => {
              const pinned = pinnedYoga.includes(s.id);
              return (
                <div
                  key={s.id}
                  className="p-4 rounded-xl border border-white/6 bg-[#0c0610]/60 shadow-lg"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="text-white font-semibold">{s.title}</div>
                      <div className="text-sm text-gray-400">{s.duration}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => togglePin(s.id)}
                        className={`p-2 rounded-full ${
                          pinned
                            ? "bg-pink-500 text-black"
                            : "bg-[#080408] text-gray-300"
                        }`}
                        title="Pin"
                      >
                        <Pin size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex gap-3">
                    <button
                      onClick={() => startYoga(s)}
                      className="px-4 py-2 rounded-full bg-gradient-to-r from-pink-500 to-violet-600 text-black font-medium"
                    >
                      ▶ Start
                    </button>
                    <a
                      className="px-4 py-2 rounded-full border border-white/6 text-sm text-gray-300"
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Preview
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* QUOTES */}
        {activeTab === "quotes" && (
          <div className="grid md:grid-cols-2 gap-4">
            {[
              "Menstruation is not a curse, it is a gift that allows us to connect with our bodies and the earth in a profound way.- Period Power",
              "Dear hormones, we’re learning to dance, not battle🌷",
              "Strong. Soft. Balanced. That’s my kind of power🌸.",
              "Rest. Nourish. Hydrate. Repeat 💧💗",
              "Nothing else in the world makes a man like that more afraid than five girls on their periods.- Anna-Marie McLemore",
              "If only people didn't build this air of mystery around menstruating women, you would have caught a few of us smack dab in the middle of our excuses.-Binati Sheth",
              "I bleed twelve weeks a year, so I know a thing or two about bloodstains.- Amanda Lovelace",
            ].map((q, i) => (
              <div
                key={i}
                className="p-6 rounded-xl bg-[#0c0610]/50 border border-white/6"
              >
                <div className="text-lg text-gray-200">“{q}”</div>
              </div>
            ))}
          </div>
        )}

        {/* CALENDAR */}
        {activeTab === "calendar" && (
          <div className="rounded-2xl p-6 bg-[#0b0710]/60 border border-white/6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xl font-semibold">Cycle Calendar</h3>
                <div className="text-sm text-gray-400">
                  Click dates to mark / unmark your period days (mark the day
                  your period started)
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    setCurrentMonth(
                      new Date(
                        currentMonth.getFullYear(),
                        currentMonth.getMonth() - 1
                      )
                    )
                  }
                  className="px-3 py-2 bg-[#0b0710] rounded"
                >
                  Prev
                </button>
                <button
                  onClick={() => setCurrentMonth(new Date())}
                  className="px-3 py-2 bg-[#0b0710] rounded"
                >
                  Today
                </button>
                <button
                  onClick={() =>
                    setCurrentMonth(
                      new Date(
                        currentMonth.getFullYear(),
                        currentMonth.getMonth() + 1
                      )
                    )
                  }
                  className="px-3 py-2 bg-[#0b0710] rounded"
                >
                  Next
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 mb-3 text-sm text-gray-400">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="text-center">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {[...Array(startingDayOfWeek)].map((_, i) => (
                <div key={"e" + i} className="h-12"></div>
              ))}
              {[...Array(daysInMonth)].map((_, i) => {
                const day = i + 1;
                const date = new Date(year, month, day);
                const isMarked = periodDates.some((d) => sameDay(d, date));
                let phase = null,
                  colorClass = "";
                if (cycleInfo) {
                  if (dateInRange(date, cycleInfo.ranges.menstrual)) {
                    phase = "Menstrual";
                    colorClass = "bg-pink-600 text-black";
                  } else if (dateInRange(date, cycleInfo.ranges.follicular)) {
                    phase = "Follicular";
                    colorClass = "bg-green-600 text-black";
                  } else if (dateInRange(date, cycleInfo.ranges.ovulation)) {
                    phase = "Ovulation";
                    colorClass = "bg-yellow-400 text-black";
                  } else if (dateInRange(date, cycleInfo.ranges.luteal)) {
                    phase = "Luteal";
                    colorClass = "bg-purple-600 text-black";
                  }
                }
                return (
                  <button
                    key={day}
                    onClick={() => togglePeriodDate(day)}
                    className={`relative h-12 rounded-lg transition ${
                      isMarked
                        ? "ring-2 ring-pink-500 bg-pink-500 text-black"
                        : "bg-[#0b0710] text-gray-300"
                    }`}
                    title={phase || "Mark period day"}
                  >
                    <div className="absolute top-2 left-2 text-xs">{day}</div>
                    {phase && (
                      <div
                        className={`absolute bottom-2 right-2 px-2 text-xs rounded-full ${colorClass}`}
                      >
                        {phase[0]}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 grid sm:grid-cols-2 gap-4">
              {cycleInfo ? (
                <>
                  <div className="p-4 bg-[#0b0710] rounded">
                    <div className="text-xs text-gray-400">
                      Next Expected Period
                    </div>
                    <div className="text-pink-300 font-semibold">
                      {cycleInfo.nextPeriod.toLocaleDateString()}
                    </div>
                  </div>
                  <div className="p-4 bg-[#0b0710] rounded">
                    <div className="text-xs text-gray-400">Ovulation</div>
                    <div className="text-amber-300 font-semibold">
                      {cycleInfo.ovulation.toLocaleDateString()}
                    </div>
                  </div>

                  <div className="sm:col-span-2 p-4 bg-[#0b0710] rounded">
                    <div className="text-xs text-gray-300 mb-2">Phases</div>
                    <div className="flex gap-3 flex-wrap">
                      {Object.entries(cycleInfo.ranges).map(([k, rg]) => (
                        <div
                          key={k}
                          className="px-3 py-2 rounded border border-white/6 bg-[#0b0710] text-gray-300"
                        >
                          <div className="text-sm font-medium capitalize">
                            {k}
                          </div>
                          <div className="text-xs text-gray-400">
                            {rg.start.toLocaleDateString()} —{" "}
                            {rg.end.toLocaleDateString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-4 bg-[#0b0710] rounded">
                  Mark at least one period date to see predictions & phases.
                </div>
              )}
            </div>
          </div>
        )}

        {/* MOOD */}
        {activeTab === "mood" && (
          <div className="rounded-2xl p-6 bg-[#0b0710] border border-white/6">
            <h3 className="text-xl font-semibold">How are you feeling?</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-4">
              {moods.map((m) => (
                <button
                  key={m.id}
                  onClick={() => handleMood(m)}
                  className="p-4 rounded-xl bg-[#12050a] text-white flex flex-col items-center gap-2 hover:scale-105 transition"
                >
                  <div className="text-2xl">{m.emoji}</div>
                  <div className="text-xs text-gray-300">{m.id}</div>
                </button>
              ))}
            </div>

            {moodReply && (
              <div className="mt-4 p-3 bg-[#12050a] rounded text-sm text-gray-200">
                {moodReply}
              </div>
            )}
          </div>
        )}

        {/* JOURNAL */}
        {activeTab === "journal" && (
          <div className="rounded-2xl p-6 bg-[#0b0710] border border-white/6">
            <h3 className="text-xl font-semibold">Journal</h3>
            <textarea
              value={currentJournal}
              onChange={(e) => setCurrentJournal(e.target.value)}
              className="w-full mt-3 p-3 bg-[#0a0610] border border-white/6 rounded h-36 text-gray-200"
              placeholder="Write something..."
            ></textarea>
            <div className="flex gap-3 mt-3">
              <button
                onClick={saveJournal}
                className="px-4 py-2 bg-gradient-to-r from-pink-500 to-violet-600 text-black rounded-full"
              >
                Save Entry
              </button>
              <button
                onClick={() => setCurrentJournal("")}
                className="px-4 py-2 bg-[#0b0710] border border-white/6 rounded-full"
              >
                Clear
              </button>
            </div>

            <div className="mt-6">
              <h4 className="text-sm text-gray-300 mb-2">Saved entries</h4>
              <div className="flex flex-col gap-3">
                {journalEntries.length === 0 && (
                  <div className="text-gray-500">No entries yet.</div>
                )}
                {journalEntries.map((e) => (
                  <div
                    key={e.id}
                    className="p-3 bg-[#0a0610] rounded flex justify-between items-start"
                  >
                    <div>
                      <div className="text-xs text-gray-400">
                        {new Date(e.date).toLocaleString()}
                      </div>
                      <div className="mt-1 text-gray-200">{e.text}</div>
                    </div>
                    <div>
                      <button
                        onClick={() => deleteJournal(e.id)}
                        className="text-xs text-red-400"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
