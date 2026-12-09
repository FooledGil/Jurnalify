import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Layers, Plus, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getApiErrorMessage } from '../../lib/apiClient';
import { templatesService } from '../../services/templates.service';
import type { WorkTemplateItem } from '../../types/models';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { LoadingState } from '../common/LoadingState';

interface WorkTemplateSelectorProps {
  open: boolean;
  onClose: () => void;
  onSelect: (template: WorkTemplateItem) => void;
}

export function WorkTemplateSelector({ open, onClose, onSelect }: WorkTemplateSelectorProps) {
  const { activeStudentId } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<WorkTemplateItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<WorkTemplateItem | null>(null);

  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Pengembangan');
  const [formUnit, setFormUnit] = useState('');
  const [formHint, setFormHint] = useState('');

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['templates', activeStudentId],
    queryFn: () => templatesService.list(activeStudentId),
    enabled: open
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        return templatesService.update(editing.id, {
          name: formName,
          category: formCategory,
          defaultWorkUnit: formUnit || null,
          promptHint: formHint || null
        });
      }
      return templatesService.create(
        {
          name: formName,
          category: formCategory,
          defaultWorkUnit: formUnit || null,
          promptHint: formHint || null
        },
        activeStudentId
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['templates'] });
      toast.success(editing ? 'Template diperbarui' : 'Template baru ditambahkan');
      resetForm();
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => templatesService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['templates'] });
      toast.success('Template dihapus');
      setDeleting(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const resetForm = () => {
    setCreating(false);
    setEditing(null);
    setFormName('');
    setFormCategory('Pengembangan');
    setFormUnit('');
    setFormHint('');
  };

  const startEdit = (tpl: WorkTemplateItem) => {
    setEditing(tpl);
    setCreating(true);
    setFormName(tpl.name);
    setFormCategory(tpl.category);
    setFormUnit(tpl.defaultWorkUnit || '');
    setFormHint(tpl.promptHint || '');
  };

  if (!open) return null;

  const filtered = templates.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-selector-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-[22px] border border-white/10 bg-[#151619] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#1B1C20] text-[#6EA1FF]">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="template-selector-title" className="text-base font-semibold text-white">
                Pilih Template Kegiatan
              </h2>
              <p className="text-xs text-zinc-400">
                Template membantu mengisi unit kerja & panduan; tetap tuliskan pekerjaan aktualmu hari ini.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel template"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {creating ? (
            <div className="bento-well space-y-4 p-4">
              <h3 className="text-sm font-semibold text-white">
                {editing ? 'Edit Template Kegiatan' : 'Buat Template Pribadi Baru'}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="tpl-name" className="block text-xs font-medium text-zinc-300">
                    Nama Template
                  </label>
                  <input
                    id="tpl-name"
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Contoh: Integrasi REST API"
                    className="minimal-input mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-cat" className="block text-xs font-medium text-zinc-300">
                    Kategori
                  </label>
                  <input
                    id="tpl-cat"
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="Pengembangan"
                    className="minimal-input mt-1"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="tpl-unit" className="block text-xs font-medium text-zinc-300">
                    Unit Kerja Default
                  </label>
                  <input
                    id="tpl-unit"
                    type="text"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="Contoh: Pengembangan Antarmuka Aplikasi"
                    className="minimal-input mt-1"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="tpl-hint" className="block text-xs font-medium text-zinc-300">
                    Panduan Pengisian (opsional)
                  </label>
                  <input
                    id="tpl-hint"
                    type="text"
                    value={formHint}
                    onChange={(e) => setFormHint(e.target.value)}
                    placeholder="Sebutkan fitur atau modul yang dikerjakan..."
                    className="minimal-input mt-1"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="minimal-btn-secondary px-3.5 py-2 text-xs"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={formName.trim().length < 2 || saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                  className="minimal-btn-primary px-3.5 py-2 text-xs"
                >
                  {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Template'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari template kegiatan..."
                    aria-label="Cari template kegiatan"
                    className="minimal-input py-2 pl-9 pr-3"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="minimal-btn-primary px-3.5 py-2 text-xs"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Template Baru
                </button>
              </div>

              {isLoading ? (
                <LoadingState compact message="Memuat daftar template..." />
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {filtered.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="bento-well flex flex-col justify-between p-3.5 transition hover:border-white/15"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex rounded-full border border-white/10 bg-[#1B1C20] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                            {tpl.category}
                          </span>
                          {!tpl.isSystem && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEdit(tpl)}
                                aria-label={`Edit template ${tpl.name}`}
                                className="rounded p-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(tpl)}
                                aria-label={`Hapus template ${tpl.name}`}
                                className="rounded p-1 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-zinc-100">{tpl.name}</h4>
                        {tpl.defaultWorkUnit && (
                          <p className="mt-0.5 text-xs font-medium text-[#6EA1FF]">
                            Unit: {tpl.defaultWorkUnit}
                          </p>
                        )}
                        {tpl.promptHint && (
                          <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                            {tpl.promptHint}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(tpl);
                          onClose();
                        }}
                        className="mt-3 w-full rounded-full border border-white/10 bg-[#1B1C20] px-3 py-1.5 text-xs font-semibold text-zinc-100 transition hover:bg-white hover:text-zinc-950"
                      >
                        Gunakan Template Ini
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus Template Kegiatan?"
        description={`Template "${deleting?.name}" akan dihapus dari daftar template milikmu.`}
        confirmLabel="Ya, Hapus"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
}
