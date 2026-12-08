import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { PageContainer } from '../components/common/PageContainer';
import { ProfileForm, ProfileFormValues } from '../components/profile/ProfileForm';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getApiErrorMessage } from '../lib/apiClient';
import { profileService } from '../services/profile.service';

export function ProfilePage() {
  const { activeStudentId, refreshUser } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ['profile', activeStudentId],
    queryFn: () => profileService.getProfile(activeStudentId)
  });

  const updateMutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      profileService.updateProfile(
        {
          ...values,
          gender: values.gender ? (values.gender as 'L' | 'P') : null,
          nisn: values.nisn || null,
          className: values.className || null,
          expertiseProgram: values.expertiseProgram || null,
          birthPlaceDate: values.birthPlaceDate || null,
          bloodType: values.bloodType || null,
          schoolName: values.schoolName || null,
          schoolAddress: values.schoolAddress || null,
          studentPhone: values.studentPhone || null,
          parentName: values.parentName || null,
          parentAddress: values.parentAddress || null,
          parentPhone: values.parentPhone || null,
          companyName: values.companyName || null,
          businessField: values.businessField || null,
          companyAddress: values.companyAddress || null,
          companyPhone: values.companyPhone || null,
          companyLeaderName: values.companyLeaderName || null,
          instructorName: values.instructorName || null,
          teacherName: values.teacherName || null,
          city: values.city || null,
          pklStartDate: values.pklStartDate || null,
          pklEndDate: values.pklEndDate || null,
          startTime: values.startTime || null,
          endTime: values.endTime || null
        },
        activeStudentId
      ),
    onSuccess: async () => {
      await refreshUser();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['calendar'] });
      toast.success('Profil PKL dan jadwal hari kerja berhasil disimpan.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <PageContainer
      title="Profil & Jadwal PKL"
      description="Lengkapi biodata peserta, informasi sekolah, dunia kerja, dan jadwal hari kerja PKL."
    >
      {profileQuery.isLoading ? (
        <LoadingState message="Memuat profil PKL..." />
      ) : profileQuery.isError || !profileQuery.data ? (
        <ErrorState
          message={getApiErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : (
        <ProfileForm
          profile={profileQuery.data.profile}
          completeness={profileQuery.data.completeness}
          isSaving={updateMutation.isPending}
          onSave={(vals) => updateMutation.mutate(vals)}
        />
      )}
    </PageContainer>
  );
}
