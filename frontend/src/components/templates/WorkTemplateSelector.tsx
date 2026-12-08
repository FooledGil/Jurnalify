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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-selector-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="template-selector-title" className="text-base font-semibold text-slate-900">
                Pilih Template Kegiatan
              </h2>
              <p className="text-xs text-slate-500">
                Template membantu mengisi unit kerja & panduan; tetap tuliskan pekerjaan aktualmu hari ini.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel template"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {creating ? (
            <div className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                {editing ? 'Edit Template Kegiatan' : 'Buat Template Pribadi Baru'}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="tpl-name" className="block text-xs font-medium text-slate-700">
                    Nama Template
                  </label>
                  <input
                    id="tpl-name"
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Contoh: Integrasi REST API"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-cat" className="block text-xs font-medium text-slate-700">
                    Kategori
                  </label>
                  <input
                    id="tpl-cat"
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="Pengembangan"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="tpl-unit" className="block text-xs font-medium text-slate-700">
                    Unit Kerja Default
                  </label>
                  <input
                    id="tpl-unit"
                    type="text"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="Contoh: Pengembangan Antarmuka Aplikasi"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="tpl-hint" className="block text-xs font-medium text-slate-700">
                    Panduan Pengisian (opsional)
                  </label>
                  <input
                    id="tpl-hint"
                    type="text"
                    value={formHint}
                    onChange={(e) => setFormHint(e.target.value)}
                    placeholder="Sebutkan fitur atau modul yang dikerjakan..."
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={formName.trim().length < 2 || saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                  className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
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
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari template kegiatan..."
                    aria-label="Cari template kegiatan"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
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
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-indigo-300 hover:bg-indigo-50/20"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {tpl.category}
                          </span>
                          {!tpl.isSystem && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEdit(tpl)}
                                aria-label={`Edit template ${tpl.name}`}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(tpl)}
                                aria-label={`Hapus template ${tpl.name}`}
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-slate-900">{tpl.name}</h4>
                        {tpl.defaultWorkUnit && (
                          <p className="mt-0.5 text-xs font-medium text-indigo-600">
                            Unit: {tpl.defaultWorkUnit}
                          </p>
                        )}
                        {tpl.promptHint && (
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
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
                        className="mt-3 w-full rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-600 hover:text-white"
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
