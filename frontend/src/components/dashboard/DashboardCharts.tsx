import { useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileDown,
  Loader2,
  TrendingUp
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EvaluatedDayStatus, RecentActivityCardItem } from '../../types/models';

interface ActivityRhythmChartCardProps {
  totalActivities: number;
  journalsThisMonth: number;
  attendancePercentage: number;
  days: EvaluatedDayStatus[];
}

export function ActivityRhythmChartCard({
  totalActivities,
  journalsThisMonth,
  attendancePercentage,
  days
}: ActivityRhythmChartCardProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'filled'>('all');

  const workdays = days.filter((d) => d.isWithinPklPeriod && (d.isWorkday || d.activityCount > 0));
  const sourceDays = filterMode === 'filled' ? workdays.filter((d) => d.activityCount > 0) : workdays;
  const visibleBars = sourceDays.slice(-12);
  const maxActivities = Math.max(2, ...visibleBars.map((d) => d.activityCount));

  return (
    <section
      data-gsap-stagger
      className="minimal-surface flex flex-col justify-between p-5 sm:p-6"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-zinc-400">Aktivitas & Ritme Jurnal</h2>
          <div className="inline-flex rounded-full border border-white/[0.07] bg-[#101114] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`rounded-full px-3 py-1 font-medium transition ${
                filterMode === 'all'
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Semua Hari
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('filled')}
              className={`rounded-full px-3 py-1 font-medium transition ${
                filterMode === 'filled'
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Terisi
            </button>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <p className="text-3xl font-semibold tabular-nums tracking-tight text-white">
            {totalActivities} <span className="text-lg font-medium text-zinc-400">Aktivitas</span>
          </p>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#38D399]/15 px-2.5 py-0.5 text-xs font-semibold text-[#38D399]">
            <TrendingUp className="h-3 w-3" aria-hidden="true" />
            {attendancePercentage}% hadir
          </span>
          <span className="text-xs text-zinc-500">
            • {journalsThisMonth} hari jurnal tercatat bulan ini
          </span>
        </div>
      </div>

      {/* Tactile Hatched Bento Bar Chart */}
      <div className="mt-6">
        {visibleBars.length === 0 ? (
          <div className="bento-well flex h-44 items-center justify-center px-4 text-center text-xs text-zinc-500">
            Mulai isi jurnal PKL pada hari kerja aktif untuk melihat grafik ritme kegiatan harianmu.
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-12 sm:gap-2.5">
            {visibleBars.map((day) => {
              const isCompleted =
                day.journalStatus === 'COMPLETED' || day.journalStatus === 'APPROVED';
              const isDraft =
                day.journalStatus === 'DRAFT' ||
                day.journalStatus === 'AI_GENERATED' ||
                day.journalStatus === 'REVIEW_REQUIRED';
              const pctHeight = day.activityCount
                ? Math.max(30, Math.round((day.activityCount / maxActivities) * 100))
                : day.isToday
                  ? 42
                  : 26;
              const dateNum = day.date.slice(8, 10);

              return (
                <Link
                  key={day.date}
                  to={`/jurnal?date=${day.date}`}
                  title={`${day.formattedDate}: ${day.activityCount} aktivitas (${day.scheduleLabel})`}
                  className="group flex flex-col items-center gap-2 focus-visible:outline-none"
                >
                  <div className="relative flex h-40 w-full items-end">
                    <div
                      style={{ height: `${pctHeight}%` }}
                      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-t-[10px] rounded-b-[4px] border transition-all duration-200 ${
                        isCompleted
                          ? 'border-[#6EA1FF]/60 bg-gradient-to-b from-[#6EA1FF] to-[#4A7CE0] shadow-[0_6px_22px_rgba(110,161,255,0.22)]'
                          : isDraft
                            ? 'obsidian-hatch border-amber-400/35 group-hover:border-amber-400/60'
                            : day.isToday
                              ? 'obsidian-hatch border-white/25 group-hover:border-white/45'
                              : 'obsidian-hatch border-white/[0.06] group-hover:border-white/20'
                      }`}
                    >
                      <span
                        className={`h-[3px] w-full ${
                          isCompleted
                            ? 'bg-white/75'
                            : isDraft
                              ? 'bg-amber-400/90'
                              : day.isToday
                                ? 'bg-[#6EA1FF]'
                                : 'bg-zinc-500/70'
                        }`}
                      />
                      {isCompleted && day.activityCount > 0 && (
                        <span className="mx-auto mt-1.5 rounded-full bg-white/95 px-1.5 py-0.5 text-[9px] font-bold text-zinc-950">
                          +{day.activityCount}
                        </span>
                      )}
                      {day.activityCount > 0 && (
                        <span className="pb-1.5 text-center text-[10px] font-semibold tabular-nums text-white/90">
                          {day.activityCount}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] tabular-nums ${
                      day.isToday
                        ? 'font-semibold text-[#6EA1FF]'
                        : 'text-zinc-500 group-hover:text-zinc-300'
                    }`}
                  >
                    {dateNum}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

interface MiniCalendarAttendanceCardProps {
  monthLabel: string;
  todayLocal: string;
  days: EvaluatedDayStatus[];
  attendancePercentage: number;
  journalsThisMonth: number;
}

export function MiniCalendarAttendanceCard({
  monthLabel,
  todayLocal,
  days,
  attendancePercentage,
  journalsThisMonth
}: MiniCalendarAttendanceCardProps) {
  const firstDay = days[0];
  const leadingBlankCount = firstDay ? Math.max(0, firstDay.isoWeekday - 1) : 0;

  return (
    <section
      data-tour="dash-absen-card"
      data-gsap-stagger
      className="minimal-surface flex flex-col justify-between p-5"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/kalender"
            aria-label="Buka kalender bulan"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-[#1B1C20] text-zinc-400 transition hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Link>
          <p className="text-sm font-medium text-zinc-100">{monthLabel}</p>
          <Link
            to="/kalender"
            aria-label="Lihat kalender lengkap"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-[#1B1C20] text-zinc-400 transition hover:text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          {['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-7 gap-1.5">
          {Array.from({ length: leadingBlankCount }).map((_, idx) => (
            <div key={`blank-${idx}`} className="h-7 rounded-lg obsidian-hatch opacity-40" />
          ))}

          {days.slice(0, 35).map((day) => {
            const num = Number(day.date.slice(8, 10));
            const isToday = day.date === todayLocal || day.isToday;
            const isCompleted =
              day.journalStatus === 'COMPLETED' || day.journalStatus === 'APPROVED';
            const isInactive = !day.isWithinPklPeriod || !day.isWorkday;

            return (
              <Link
                key={day.date}
                to={`/jurnal?date=${day.date}`}
                title={`${day.formattedDate} — ${day.scheduleLabel}`}
                className={`relative flex h-7 items-center justify-center rounded-lg text-[11px] tabular-nums transition ${
                  isToday
                    ? 'bg-[#6EA1FF] font-semibold text-white shadow-[0_0_14px_rgba(110,161,255,0.4)]'
                    : isInactive
                      ? 'obsidian-hatch text-zinc-600 hover:text-zinc-400'
                      : 'bg-[#1D1F25] text-zinc-300 hover:bg-[#262932] hover:text-white'
                }`}
              >
                <span>{num}</span>
                {isCompleted && !isToday && (
                  <span
                    className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#38D399]"
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="bento-well mt-4 flex items-center justify-between gap-3 p-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#1B1C20] text-[#38D399]">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xl font-semibold tabular-nums tracking-tight text-white">
                {attendancePercentage}%
              </p>
              <span className="text-[11px] font-semibold text-[#38D399]">
                ▲ {journalsThisMonth} Selesai
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">Kehadiran PKL bulan ini</p>
          </div>
        </div>

        <Link
          to="/kehadiran"
          data-tour="dash-absen-link"
          className="rounded-full border border-white/10 bg-[#1B1C20] px-3 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-white/20 hover:bg-[#25272D]"
        >
          Absen
        </Link>
      </div>
    </section>
  );
}

interface StatusDonutCardProps {
  journalsThisMonth: number;
  pendingJournals: number;
  totalActivitiesRecorded: number;
  profilePercentage: number;
}

export function StatusDonutCard({
  journalsThisMonth,
  pendingJournals,
  totalActivitiesRecorded,
  profilePercentage
}: StatusDonutCardProps) {
  const completedCount = Math.max(0, journalsThisMonth);
  const pendingCount = Math.max(0, pendingJournals);
  const totalParts = Math.max(1, completedCount + pendingCount + Math.round(profilePercentage / 25));

  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  const doneRatio = completedCount / totalParts;
  const pendingRatio = pendingCount / totalParts;
  const profileRatio = Math.max(0.12, 1 - doneRatio - pendingRatio);

  const doneLen = Math.max(10, doneRatio * circumference);
  const pendingLen = Math.max(pendingCount > 0 ? 12 : 0, pendingRatio * circumference);
  const profileLen = Math.max(14, profileRatio * circumference);

  const items = [
    { label: 'Jurnal Tercatat', value: `${journalsThisMonth} hari`, dot: 'bg-[#38D399]' },
    { label: 'Belum Selesai', value: `${pendingJournals} hari`, dot: 'bg-amber-400' },
    { label: 'Total Aktivitas', value: `${totalActivitiesRecorded}`, dot: 'bg-[#6EA1FF]' },
    { label: 'Profil PKL', value: `${profilePercentage}%`, dot: 'bg-zinc-400' }
  ];

  return (
    <section
      data-gsap-stagger
      className="minimal-surface flex flex-col justify-between p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-zinc-100">Ringkasan Status</h2>
        <span className="rounded-full border border-white/10 bg-[#101114] px-2.5 py-0.5 text-[11px] text-zinc-400">
          Bulan Ini
        </span>
      </div>

      <div className="my-4 flex items-center justify-between gap-4">
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg viewBox="0 0 112 112" className="h-28 w-28 -rotate-90" aria-hidden="true">
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="#202229"
              strokeWidth="12"
            />
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="#38D399"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${doneLen} ${circumference}`}
              strokeDashoffset="0"
            />
            {pendingCount > 0 && (
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${pendingLen} ${circumference}`}
                strokeDashoffset={-(doneLen + 6)}
              />
            )}
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="#6EA1FF"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0, profileLen - 14)} ${circumference}`}
              strokeDashoffset={-(doneLen + pendingLen + 12)}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-semibold tabular-nums text-white">
              {totalActivitiesRecorded}
            </span>
            <span className="text-[10px] text-zinc-500">Aktivitas</span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          {items.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-1.5 truncate text-zinc-400">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.dot}`} />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="shrink-0 font-medium tabular-nums text-zinc-200">
                {item.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="bento-well px-3 py-2 text-[11px] leading-relaxed text-zinc-400">
        {pendingJournals > 0
          ? `Terdapat ${pendingJournals} jurnal berstatus draf atau tertunda yang siap dilengkapi.`
          : 'Seluruh hari kerja berjalan sudah terisi bersih dan siap ekspor DOCX.'}
      </p>
    </section>
  );
}

interface DocumentScoreAndRecentCardProps {
  profilePercentage: number;
  isProfileComplete: boolean;
  recentItems: RecentActivityCardItem[];
  onDownloadMonthDocx: () => void;
  isDownloading: boolean;
}

export function DocumentScoreAndRecentCard({
  profilePercentage,
  isProfileComplete,
  recentItems,
  onDownloadMonthDocx,
  isDownloading
}: DocumentScoreAndRecentCardProps) {
  const totalTicks = 22;
  const activeTicks = Math.round((profilePercentage / 100) * totalTicks);

  return (
    <section
      data-tour="download-docx-card"
      data-gsap-stagger
      className="minimal-surface flex flex-col justify-between p-5"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-zinc-100">Kelengkapan & Ekspor</h2>
          <Link
            to="/profil"
            data-tour="dash-profil-card"
            className="text-[11px] font-medium text-[#6EA1FF] hover:text-blue-300"
          >
            {isProfileComplete ? 'Form-1 Lengkap ✓' : 'Lengkapi Form-1'}
          </Link>
        </div>

        {/* Outcrowd-style vertical segmented tick meter */}
        <div className="bento-well mt-3 flex items-center justify-between gap-3 px-3 py-2.5">
          <span className="shrink-0 text-[11px] text-zinc-400">Skor Profil</span>
          <div className="flex flex-1 items-center justify-center gap-[3px]" aria-hidden="true">
            {Array.from({ length: totalTicks }).map((_, idx) => (
              <span
                key={idx}
                className={`h-3.5 w-[3px] rounded-full transition-colors ${
                  idx < activeTicks
                    ? isProfileComplete
                      ? 'bg-[#38D399]'
                      : 'bg-amber-400'
                    : 'bg-white/[0.08]'
                }`}
              />
            ))}
          </div>
          <span className="shrink-0 text-xs font-semibold tabular-nums text-white">
            {profilePercentage}%
          </span>
        </div>

        {/* Compact recent journal rows */}
        <div className="mt-3.5 space-y-2">
          {recentItems.slice(0, 3).map((item) => {
            const dotClass =
              item.status === 'COMPLETED' || item.status === 'APPROVED'
                ? 'bg-[#38D399]'
                : item.status === 'EMPTY'
                  ? 'bg-rose-400'
                  : 'bg-amber-400';

            return (
              <Link
                key={item.id}
                to={`/jurnal?date=${item.date}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-transparent px-2 py-1.5 text-xs transition hover:border-white/[0.06] hover:bg-[#1B1C20]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-zinc-200">{item.title}</p>
                  <p className="text-[10px] text-zinc-500">{item.formattedDate}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-[#101114] px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                  <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                  {item.status === 'COMPLETED'
                    ? 'Selesai'
                    : item.status === 'APPROVED'
                      ? 'Disetujui'
                      : 'Draf'}
                </span>
              </Link>
            );
          })}

          {recentItems.length === 0 && (
            <p className="py-3 text-center text-xs text-zinc-500">
              Belum ada catatan jurnal terbaru.
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 pt-2">
        <button
          type="button"
          disabled={isDownloading}
          onClick={onDownloadMonthDocx}
          className="minimal-btn-primary flex-1 py-2 text-xs"
        >
          {isDownloading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <FileDown className="h-3.5 w-3.5 text-zinc-900" aria-hidden="true" />
          )}
          <span>Download DOCX Bulan Ini</span>
        </button>

        <Link
          to="/jurnal?tab=riwayat"
          title="Lihat seluruh riwayat"
          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#1B1C20] px-3 py-2 text-[11px] font-medium text-zinc-300 transition hover:bg-[#23252A] hover:text-white"
        >
          <span>Semua</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
