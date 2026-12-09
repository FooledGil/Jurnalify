import { Calendar, Edit2, FolderKanban, Trash2 } from 'lucide-react';
import type { ProjectItem, ProjectStatus } from '../../types/models';

const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; classes: string }> = {
  ACTIVE: {
    label: 'Aktif',
    classes: 'border-[#38D399]/30 bg-[#38D399]/10 text-[#38D399]'
  },
  COMPLETED: {
    label: 'Selesai',
    classes: 'border-[#6EA1FF]/30 bg-[#6EA1FF]/10 text-[#6EA1FF]'
  },
  ON_HOLD: {
    label: 'Ditunda',
    classes: 'border-amber-500/30 bg-amber-500/10 text-amber-300'
  },
  ARCHIVED: {
    label: 'Diarsipkan',
    classes: 'border-white/10 bg-[#1B1C20] text-zinc-400'
  }
};

interface ProjectCardProps {
  project: ProjectItem;
  canEdit: boolean;
  onEdit: (project: ProjectItem) => void;
  onDelete: (project: ProjectItem) => void;
}

export function ProjectCard({ project, canEdit, onEdit, onDelete }: ProjectCardProps) {
  const badge = PROJECT_STATUS_META[project.status];

  return (
    <article
      data-gsap-stagger
      className="minimal-surface flex flex-col justify-between p-5 transition-colors hover:border-white/20"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#1B1C20] text-[#6EA1FF]">
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </div>
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.classes}`}
            >
              {badge.label}
            </span>
          </div>

          {canEdit && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEdit(project)}
                aria-label={`Edit proyek ${project.name}`}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(project)}
                aria-label={`Hapus proyek ${project.name}`}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <h3 className="mt-3 text-base font-semibold text-white">{project.name}</h3>
        {project.workUnit && (
          <p className="mt-0.5 text-xs font-medium text-[#6EA1FF]">{project.workUnit}</p>
        )}
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          {project.description || 'Tidak ada deskripsi proyek.'}
        </p>
      </div>

      <div className="mt-4 space-y-2 border-t border-white/[0.06] pt-3">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Mulai: {project.formattedStartDate || project.startDate}
          </span>
          <span className="font-semibold tabular-nums text-zinc-200">
            {project._count?.activities ?? 0} aktivitas
          </span>
        </div>

        {project.latestActivity ? (
          <div className="bento-well p-2.5 text-xs">
            <p className="font-semibold text-zinc-200">
              Aktivitas Terbaru ({project.latestActivity.formattedDate})
            </p>
            <p className="mt-0.5 truncate text-zinc-400">{project.latestActivity.title}</p>
          </div>
        ) : (
          <p className="text-xs italic text-zinc-500">Belum ada aktivitas harian terhubung.</p>
        )}
      </div>
    </article>
  );
}
