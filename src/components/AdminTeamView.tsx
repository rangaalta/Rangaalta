import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  formatAdminError,
  isValidImageSrc,
  uploadProductImage,
} from '../firebase/products';
import {
  deleteTeamMemberAdmin,
  fetchAllTeamMembersAdmin,
  importStarterTeamMemberAdmin,
  saveTeamMemberAdmin,
  STARTER_TEAM_MEMBERS,
  swapTeamMemberOrderAdmin,
  toggleTeamMemberActiveAdmin,
} from '../firebase/team';
import { AppRoute, FIELD_LIMITS, TeamMember } from '../types';
import { BrandImage } from './BrandImage';
import { TeamPortrait } from './MeetTeamSection';

interface AdminTeamViewProps {
  onNavigate: (next: AppRoute) => void;
}

interface TeamDraft {
  name: string;
  role: string;
  photoUrl: string;
  sortOrder: string;
  active: boolean;
}

function emptyDraft(nextSortOrder: number): TeamDraft {
  return {
    name: '',
    role: '',
    photoUrl: '',
    sortOrder: String(nextSortOrder),
    active: true,
  };
}

function memberToDraft(member: TeamMember): TeamDraft {
  return {
    name: member.name,
    role: member.role,
    photoUrl: member.photoUrl || '',
    sortOrder: String(member.sortOrder),
    active: member.active,
  };
}

export function AdminTeamView({ onNavigate }: AdminTeamViewProps) {
  const { user, authReady, isAdmin, signInWithGoogle, signingIn } = useAuth();

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [draft, setDraft] = useState<TeamDraft>(() => emptyDraft(0));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importingStarter, setImportingStarter] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadMembers = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const list = await fetchAllTeamMembersAdmin();
      setMembers(list);
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Unable to load team members.'),
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadMembers();
    }
  }, [authReady, isAdmin, loadMembers]);

  const counts = useMemo(() => {
    const active = members.filter((m) => m.active).length;
    const hidden = members.length - active;
    return { total: members.length, active, hidden };
  }, [members]);

  const existingIds = useMemo(() => new Set(members.map((m) => m.id)), [members]);

  const missingStarter = useMemo(
    () => STARTER_TEAM_MEMBERS.some((m) => !existingIds.has(m.id)),
    [existingIds]
  );

  const openCreate = () => {
    const nextOrder =
      members.length > 0 ? Math.min(1000, Math.max(...members.map((m) => m.sortOrder)) + 1) : 0;
    setEditingMember(null);
    setDraft(emptyDraft(nextOrder));
    setFeedback(null);
    setMode('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEdit = (member: TeamMember) => {
    setEditingMember(member);
    setDraft(memberToDraft(member));
    setFeedback(null);
    setMode('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setFeedback(null);
    try {
      const url = await uploadProductImage(file);
      setDraft((prev) => ({ ...prev, photoUrl: url }));
      setFeedback({ ok: true, text: 'Portrait photo uploaded.' });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Portrait photo upload failed.'),
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const photoUrl = draft.photoUrl.trim();
    if (photoUrl && !isValidImageSrc(photoUrl)) {
      setFeedback({
        ok: false,
        text: 'Upload a portrait photo or paste a valid https:// image link before saving.',
      });
      return;
    }

    setSaving(true);
    try {
      await saveTeamMemberAdmin(
        {
          name: draft.name,
          role: draft.role,
          photoUrl,
          sortOrder: Number(draft.sortOrder) || 0,
          active: draft.active,
        },
        editingMember
      );

      await loadMembers();
      setMode('list');
      setEditingMember(null);
      setFeedback({
        ok: true,
        text: editingMember
          ? `Updated team profile for "${draft.name.trim()}".`
          : `Added "${draft.name.trim()}" to Meet Our Team.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Unable to save team member.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleImportStarter = async () => {
    setImportingStarter(true);
    setFeedback(null);
    try {
      const count = await importStarterTeamMemberAdmin(existingIds);
      await loadMembers();
      setFeedback({
        ok: true,
        text:
          count > 0
            ? 'Imported Diya Das starter profile. Edit anytime to upload a portrait or adjust the role.'
            : 'The Diya Das starter profile is already in your database.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not import starter profile.'),
      });
    } finally {
      setImportingStarter(false);
    }
  };

  const handleToggleActive = async (member: TeamMember) => {
    setBusyId(member.id);
    setFeedback(null);
    try {
      await toggleTeamMemberActiveAdmin(member);
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, active: !m.active } : m))
      );
      setFeedback({
        ok: true,
        text: member.active
          ? `Hid "${member.name}" from the homepage.`
          : `"${member.name}" is now visible on the homepage.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not update member visibility.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= members.length) return;
    const current = members[index];
    const neighbor = members[targetIdx];

    const firstOrder = current.sortOrder === neighbor.sortOrder ? index : current.sortOrder;
    const secondOrder = current.sortOrder === neighbor.sortOrder ? targetIdx : neighbor.sortOrder;

    setBusyId(current.id);
    setFeedback(null);
    try {
      await swapTeamMemberOrderAdmin(
        { ...current, sortOrder: firstOrder },
        { ...neighbor, sortOrder: secondOrder }
      );
      await loadMembers();
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not reorder team members.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (member: TeamMember) => {
    setBusyId(member.id);
    setFeedback(null);
    try {
      await deleteTeamMemberAdmin(member.id);
      setConfirmDeleteId(null);
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      setFeedback({ ok: true, text: `Removed "${member.name}" from Meet Our Team.` });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not delete team member.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  if (!authReady) {
    return (
      <main className="max-w-4xl mx-auto px-6 py-24 text-center text-sm text-[#66594F]">
        Checking store access…
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-6 py-24 text-center space-y-5">
        <BrandImage
          src="/assets/aistudio/Ranga_Alta_Bengali_Bridal_Logo_dfa00654.png"
          alt="Ranga Alta"
          className="h-20 w-auto object-contain mx-auto"
          fallbackTitle="Ranga Alta"
        />
        <div className="space-y-2">
          <h1 className="font-display text-4xl font-semibold text-[#1F1916]">
            Manage Team
          </h1>
          <p className="text-sm text-[#66594F]">
            Sign in with your store manager Google account to update your studio team members.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={signingIn}
          className="px-7 py-3 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 rounded-sm cursor-pointer"
        >
          {signingIn ? 'Signing in…' : 'Sign in with Google'}
        </button>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-[#1F1916]">
          Admin Access Required
        </h1>
        <p className="text-sm text-[#66594F]">
          This page is reserved for the Ranga Alta studio owner. You are currently signed in as{' '}
          <span className="font-medium text-[#1F1916]">{user.email}</span>.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'shop' })}
          className="px-6 py-2.5 text-sm font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
        >
          Browse Shop
        </button>
      </main>
    );
  }

  const previewPhotoUrl =
    draft.photoUrl.trim() && isValidImageSrc(draft.photoUrl.trim())
      ? draft.photoUrl.trim()
      : undefined;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DDD0] pb-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#66594F]">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-products' })}
              className="inline-flex items-center gap-1 hover:text-[#8F1D21] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Manage Products
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-reviews' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Manage Reviews
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-slides' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Manage Slides
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'orders', tab: 'studio' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Studio Orders
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-analytics' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Analytics
            </button>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916]">
            {mode === 'edit'
              ? editingMember
                ? 'Edit Team Member'
                : 'Add Team Member'
              : 'Manage Team'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {mode === 'edit' ? (
            <button
              type="button"
              onClick={() => {
                setMode('list');
                setEditingMember(null);
                setFeedback(null);
              }}
              className="px-4 py-2 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
            >
              Back to Team
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void loadMembers()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] rounded-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Member
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`text-xs p-3.5 border flex items-start gap-2 ${
            feedback.ok
              ? 'bg-[#2D6A4F]/5 border-[#2D6A4F]/25 text-[#2D6A4F]'
              : 'bg-[#8F1D21]/5 border-[#8F1D21]/25 text-[#8F1D21]'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span className="leading-relaxed break-words">{feedback.text}</span>
        </div>
      )}

      {mode === 'list' ? (
        <div className="space-y-6">
          {/* Quick stats */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Total Members</p>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1916] tabular-nums mt-1">
                {counts.total}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Live on Homepage</p>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#8F1D21] tabular-nums mt-1">
                {counts.active}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Hidden</p>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#66594F] tabular-nums mt-1">
                {counts.hidden}
              </p>
            </div>
          </div>

          {/* Starter profile import banner */}
          {!loading && missingStarter && (
            <div className="bg-[#F4EFE6] border border-[#E6DDD0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-sm">
                <p className="font-semibold text-[#1F1916]">
                  Import Diya Das starter profile
                </p>
                <p className="text-xs text-[#66594F] mt-0.5 leading-relaxed">
                  Save the default founder profile to your database so you can upload a portrait,
                  update the role, or reorder it alongside new teammates.
                </p>
              </div>
              <button
                type="button"
                disabled={importingStarter}
                onClick={() => void handleImportStarter()}
                className="px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] disabled:opacity-60 rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                {importingStarter ? 'Importing…' : 'Import Starter Profile'}
              </button>
            </div>
          )}

          {/* Member cards */}
          {loading ? (
            <p className="text-sm text-[#66594F] py-8">Loading team members…</p>
          ) : members.length === 0 ? (
            <div className="bg-white border border-[#E6DDD0] p-10 text-center space-y-3">
              <p className="font-display text-2xl font-semibold text-[#1F1916]">
                Showing default founder card
              </p>
              <p className="text-sm text-[#66594F] max-w-md mx-auto leading-relaxed">
                Your homepage currently displays Diya Das with a monogram card. Import her starter
                profile above or add a new team member with a portrait photo.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-5 py-2.5 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
                >
                  Add First Team Member
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {members.map((member, idx) => {
                const busy = busyId === member.id;
                return (
                  <article
                    key={member.id}
                    className="bg-white border border-[#E6DDD0] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-5 items-start sm:items-center"
                  >
                    <div className="w-24 sm:w-28 shrink-0">
                      <TeamPortrait
                        name={member.name}
                        photoUrl={member.photoUrl}
                        initialSizeClass="text-4xl"
                      />
                    </div>

                    <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#66594F]">
                          <span className="tabular-nums font-medium text-[#1F1916]">
                            Member {idx + 1}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-medium ${
                              member.active ? 'text-[#2D6A4F]' : 'text-[#66594F]'
                            }`}
                          >
                            {member.active ? 'Visible' : 'Hidden'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">Order {member.sortOrder}</span>
                        </div>
                        <h2 className="font-display text-2xl font-semibold text-[#1F1916] leading-snug">
                          {member.name}
                        </h2>
                        <p className="text-xs sm:text-sm text-[#66594F]">{member.role}</p>
                      </div>

                      <div className="pt-3 border-t border-[#E6DDD0]/80 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleActive(member)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E6DDD0] bg-[#FAF7F2] text-[#1F1916] hover:border-[#8F1D21] disabled:opacity-50 rounded-sm cursor-pointer"
                          >
                            {member.active ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Hide
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Show
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={busy || idx === 0}
                            onClick={() => void handleMove(idx, -1)}
                            aria-label={`Move ${member.name} up`}
                            className="inline-flex items-center justify-center w-8 h-8 border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] disabled:opacity-35 rounded-sm cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy || idx === members.length - 1}
                            onClick={() => void handleMove(idx, 1)}
                            aria-label={`Move ${member.name} down`}
                            className="inline-flex items-center justify-center w-8 h-8 border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] disabled:opacity-35 rounded-sm cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEdit(member)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                        </div>

                        {confirmDeleteId === member.id ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-[11px] text-[#8F1D21]">Delete member?</span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDelete(member)}
                              className="px-3 py-1.5 text-xs font-medium bg-[#8F1D21] text-white rounded-sm cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 text-xs text-[#66594F] hover:text-[#1F1916] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeleteId(member.id)}
                            className="inline-flex items-center gap-1 text-xs text-[#66594F] hover:text-[#8F1D21] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Add / Edit Team Member Form */
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E6DDD0] p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#1F1916] border-b border-[#E6DDD0] pb-3">
              Member Details
            </h2>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-[#1F1916]">
                  Full Name *
                </label>
                <span className="text-[11px] text-[#66594F] tabular-nums">
                  {draft.name.length}/{FIELD_LIMITS.teamMemberName}
                </span>
              </div>
              <input
                required
                type="text"
                minLength={2}
                maxLength={FIELD_LIMITS.teamMemberName}
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Diya Das"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-[#1F1916]">
                  Role / Title *
                </label>
                <span className="text-[11px] text-[#66594F] tabular-nums">
                  {draft.role.length}/{FIELD_LIMITS.teamMemberRole}
                </span>
              </div>
              <input
                required
                type="text"
                minLength={2}
                maxLength={FIELD_LIMITS.teamMemberRole}
                value={draft.role}
                onChange={(e) => setDraft((prev) => ({ ...prev, role: e.target.value }))}
                placeholder="e.g. Founder & Lead Artist"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            <div className="max-w-xs">
              <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                Display Order (0 = first)
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={draft.sortOrder}
                onChange={(e) => setDraft((prev) => ({ ...prev, sortOrder: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm tabular-nums focus:border-[#8F1D21]"
              />
            </div>

            <div className="pt-2 border-t border-[#E6DDD0]/80 space-y-4">
              <h3 className="text-xs font-semibold text-[#1F1916]">
                Portrait Photo (optional)
              </h3>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadPhoto}
                className="hidden"
              />

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#D8CCBC] bg-[#FAF7F2] text-[#1F1916] hover:border-[#8F1D21] disabled:opacity-60 rounded-sm cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Uploading…' : 'Upload Portrait Photo'}
                </button>
                {draft.photoUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, photoUrl: '' }))}
                    className="text-xs text-[#66594F] hover:text-[#8F1D21] underline underline-offset-4 cursor-pointer"
                  >
                    Remove photo
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-[#66594F] mb-1">
                  Or paste an HTTPS image link
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.teamMemberPhotoUrl}
                  value={draft.photoUrl}
                  onChange={(e) => setDraft((prev) => ({ ...prev, photoUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
                <p className="text-[11px] text-[#66594F] mt-1">
                  Vertical 3:4 portraits look best. Leave blank to show a monogram card.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft((prev) => ({ ...prev, active: e.target.checked }))}
                className="accent-[#8F1D21]"
              />
              <span className="font-medium text-[#1F1916]">
                Show this member live on the homepage
              </span>
            </label>
          </div>

          {/* Right column: Exact minimal homepage card preview + save */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <div className="bg-white border border-[#E6DDD0] p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#1F1916] border-b border-[#E6DDD0] pb-3">
                Live Card Preview
              </h2>

              <div className="max-w-[240px] mx-auto text-center flex flex-col items-center">
                <TeamPortrait
                  name={draft.name || 'Team Member'}
                  photoUrl={previewPhotoUrl}
                />
                <div className="mt-4 space-y-0.5">
                  <p className="font-display text-xl font-semibold text-[#1F1916] leading-snug">
                    {draft.name.trim() || 'Member Name'}
                  </p>
                  <p className="text-xs text-[#66594F]">
                    {draft.role.trim() || 'Studio Role'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="submit"
                disabled={saving || uploading}
                className="w-full py-3 px-6 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 rounded-sm cursor-pointer"
              >
                {saving
                  ? 'Saving…'
                  : editingMember
                    ? 'Save Changes'
                    : 'Add to Team'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('list');
                  setEditingMember(null);
                  setFeedback(null);
                }}
                className="w-full py-2.5 px-6 text-xs font-medium border border-[#E6DDD0] bg-white text-[#66594F] hover:text-[#1F1916] rounded-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}
    </main>
  );
}
