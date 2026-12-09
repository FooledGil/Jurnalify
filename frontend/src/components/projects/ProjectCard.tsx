import { Calendar, Edit2, FolderKanban, Trash2 } from 'lucide-react';
import type { ProjectItem, ProjectStatus } from '../../types/models';

const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; classes: string }> = {
  ACTIVE: { label: 'Aktif', classes: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  COMPLETED: { label: 'Selesai', classes: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  ON_HOLD: { label: 'Ditunda', classes: 'bg-amber-50 text-amber-800 border-amber-200' },
  ARCHIVED: { label: 'Diarsipkan', classes: 'bg-slate-100 text-slate-700 border-slate-200' }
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
      className="minimal-surface flex flex-col justify-between p-5 transition-colors hover:border-zinc-300"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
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
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(project)}
                aria-label={`Hapus proyek ${project.name}`}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <h3 className="mt-3 text-base font-bold text-slate-900">{project.name}</h3>
        {project.workUnit && (
          <p className="mt-0.5 text-xs font-medium text-indigo-600">{project.workUnit}</p>
        )}
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {project.description || 'Tidak ada deskripsi proyek.'}
        </p>
      </div>

      <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Mulai: {project.formattedStartDate || project.startDate}
          </span>
          <span className="font-semibold text-slate-700">
            {project._count?.activities ?? 0} aktivitas
          </span>
        </div>

        {project.latestActivity ? (
          <div className="rounded-xl bg-slate-50 p-2.5 text-xs">
            <p className="font-semibold text-slate-700">
              Aktivitas Terbaru ({project.latestActivity.formattedDate})
            </p>
            <p className="mt-0.5 truncate text-slate-600">{project.latestActivity.title}</p>
          </div>
        ) : (
          <p className="text-xs italic text-slate-400">Belum ada aktivitas harian terhubung.</p>
        )}
      </div>
    </article>
  );
}
