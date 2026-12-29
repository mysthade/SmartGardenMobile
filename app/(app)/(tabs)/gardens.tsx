import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, CheckCircle2, Lock, Map, Plus, Settings, Trees } from 'lucide-react-native';

import { QueryErrorCard } from '@/src/components/QueryErrorCard';
import {
  GardenChipsSkeleton,
  ZonesListSkeleton,
  isQueryWaiting,
} from '@/src/components/skeleton';
import { api } from '@/src/lib/api';
import { fetchAllPlantTypes } from '@/src/lib/plant-types-query';
import { fetchAllPlants } from '@/src/lib/plants-query';
import type { GardenDto, PaginatedResponse, PlantDto, ZoneDto, ZoneType } from '@smart-garden/types';
import { ENTITY_LIMITS, validateZoneDimensions } from '@smart-garden/validation';
import { formatApiError } from '@/src/lib/api-errors';
import { translate, useI18n } from '@/src/i18n';
import { useResponsiveLayout } from '@/src/hooks/use-responsive';
import { useManualRefresh } from '@/src/hooks/use-manual-refresh';
import { useTheme } from '@/src/theme/theme-context';
import { BotanicalBackdrop, CircleIconButton, GlassCard } from '@/src/components/ui/BotanicalChrome';
import {
  STATUS_MAP,
  ZONE_TYPE_LABEL,
  genKey,
  groupPlantsByZone,
} from '@/src/features/gardens/lib/gardens-helpers';
import { GardenChips } from '@/src/features/gardens/components/GardenChips';
import { ZoneCard } from '@/src/features/gardens/components/ZoneCard';
import { AddGardenModal } from '@/src/features/gardens/components/modals/AddGardenModal';
import { AddZoneModal } from '@/src/features/gardens/components/modals/AddZoneModal';
import { AddPlantModal } from '@/src/features/gardens/components/modals/AddPlantModal';
import { ZoneDetailModal } from '@/src/features/gardens/components/modals/ZoneDetailModal';
import { HarvestModal } from '@/src/features/gardens/components/modals/HarvestModal';
import { CareModal } from '@/src/features/gardens/components/modals/CareModal';
import { RenamePlantModal } from '@/src/features/gardens/components/modals/RenamePlantModal';

export { STATUS_MAP, ZONE_TYPE_LABEL };

function upsertPaginatedItem<T extends { id: string }>(
  old: PaginatedResponse<T> | undefined,
  item: T,
  limit = 50,
): PaginatedResponse<T> {
  if (!old || !Array.isArray(old.data)) {
    return {
      data: [item],
      meta: { nextCursor: null, hasMore: false, limit },
    };
  }
  const withoutDup = old.data.filter((existing) => existing.id !== item.id);
  return {
    ...old,
    data: [item, ...withoutDup],
  };
}

function confirmAction(title: string, message: string, onConfirm: () => void) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (window.confirm(`${title}\n${message}`)) {
      onConfirm();
    }
  } else {
    Alert.alert(title, message, [
      { text: translate('common.cancel'), style: 'cancel' },
      { text: translate('common.delete'), style: 'destructive', onPress: onConfirm },
    ]);
  }
}

export default function GardensScreen() {
  const { theme } = useTheme();
  const isDark = theme.name === 'dark';
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { isCompact, horizontalPadding, contentContainerStyle } = useResponsiveLayout();
  const queryClient = useQueryClient();

  const [selectedGardenId, setSelectedGardenId] = useState<string | null>(null);
  const { gardenId: routeGardenId } = useLocalSearchParams<{ gardenId?: string }>();

  useEffect(() => {
    if (routeGardenId) {
      setSelectedGardenId(routeGardenId);
    }
  }, [routeGardenId]);
  const [expandedZones, setExpandedZones] = useState<Record<string, boolean>>({});
  const [highlightedPlantId, setHighlightedPlantId] = useState<string | null>(null);

  // Modals state
  const [addGardenOpen, setAddGardenOpen] = useState(false);
  const [addZoneOpen, setAddZoneOpen] = useState(false);
  const [addPlantZoneId, setAddPlantZoneId] = useState<string | null>(null);
  const [detailZone, setDetailZone] = useState<ZoneDto | null>(null);
  const [harvestPlant, setHarvestPlant] = useState<{ id: string; name: string } | null>(null);
  const [carePlant, setCarePlant] = useState<{ id: string; name: string } | null>(null);
  const [renamePlant, setRenamePlant] = useState<{ id: string; name: string; version: number } | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Form inputs state
  const [gardenName, setGardenName] = useState('');
  const [gardenLocation, setGardenLocation] = useState('');
  const [gardenArea, setGardenArea] = useState('');

  const [zoneName, setZoneName] = useState('');
  const [zoneType, setZoneType] = useState('BED');
  const [zoneWidth, setZoneWidth] = useState('');
  const [zoneHeight, setZoneHeight] = useState('');
  const [zoneError, setZoneError] = useState<string | null>(null);

  const [plantTypeId, setPlantTypeId] = useState('');
  const [plantName, setPlantName] = useState('');
  const [plantVariety, setPlantVariety] = useState('');
  const [plantQuantity, setPlantQuantity] = useState('1');
  const [plantStatus, setPlantStatus] = useState('GROWING');

  const [harvestQty, setHarvestQty] = useState('');
  const [harvestUnit, setHarvestUnit] = useState<'GRAM' | 'PIECE' | 'LITER'>('PIECE');
  const [harvestNotes, setHarvestNotes] = useState('');

  const [careType, setCareType] = useState('WATERING');
  const [careNotes, setCareNotes] = useState('');

  // Queries
  const gardensQuery = useQuery({
    queryKey: ['gardens', 'list'],
    queryFn: () => api.listGardens({ limit: 50 }),
    staleTime: 60_000,
  });

  const gardens = useMemo(() => gardensQuery.data?.data ?? [], [gardensQuery.data?.data]);
  const activeGardenId = useMemo(() => {
    if (selectedGardenId && gardens.some((g) => g.id === selectedGardenId)) {
      return selectedGardenId;
    }
    return gardens[0]?.id;
  }, [selectedGardenId, gardens]);
  const activeGarden = useMemo(
    () => gardens.find((g) => g.id === activeGardenId) ?? null,
    [gardens, activeGardenId],
  );

  const zonesQuery = useQuery({
    queryKey: ['zones', activeGardenId],
    queryFn: () => (activeGardenId ? api.listZones(activeGardenId, { limit: 50 }) : null),
    enabled: Boolean(activeGardenId),
    staleTime: 60_000,
  });

  const plantsQuery = useQuery({
    queryKey: ['plants', 'all'],
    queryFn: () => fetchAllPlants(),
    staleTime: 30_000,
  });

  const plantTypesQuery = useQuery({
    queryKey: ['plant-types'],
    queryFn: () => fetchAllPlantTypes(),
    staleTime: 10 * 60_000,
  });

  const zones = zonesQuery.data?.data ?? [];
  const allPlants = plantsQuery.data?.data ?? [];
  const plantTypes = plantTypesQuery.data?.data ?? [];
  const gardensWaiting = isQueryWaiting(gardensQuery);
  const zonesWaiting = isQueryWaiting(zonesQuery);

  // Group plants by zoneId
  const plantsByZone = useMemo(() => groupPlantsByZone(allPlants), [allPlants]);
  const detailPlants = detailZone ? (plantsByZone[detailZone.id] ?? []) : [];

  const { refreshing, onRefresh } = useManualRefresh(() =>
    Promise.all([
      gardensQuery.refetch(),
      activeGardenId ? zonesQuery.refetch() : Promise.resolve(),
      plantsQuery.refetch(),
      queryClient.invalidateQueries({ queryKey: ['bed-layout'] }),
    ]),
  );

  // Mutations
  const createGardenMutation = useMutation({
    mutationFn: () => {
      const parsedArea = gardenArea.trim()
        ? Number(gardenArea.trim().replace(',', '.'))
        : undefined;
      if (
        parsedArea !== undefined &&
        (!Number.isFinite(parsedArea) ||
          parsedArea < ENTITY_LIMITS.minGardenAreaSqM ||
          parsedArea > ENTITY_LIMITS.maxGardenAreaSqM)
      ) {
        throw new Error(
          t('gardens.modal.addGarden.areaInvalid', {
            min: ENTITY_LIMITS.minGardenAreaSqM,
            max: ENTITY_LIMITS.maxGardenAreaSqM.toLocaleString('uk-UA'),
          }),
        );
      }
      return api.createGarden({
        name: gardenName.trim(),
        locationName: gardenLocation.trim() || undefined,
        area: parsedArea,
      });
    },
    onSuccess: (newGarden) => {
      queryClient.setQueryData<PaginatedResponse<GardenDto>>(['gardens', 'list'], (old) =>
        upsertPaginatedItem(old, newGarden, 50),
      );
      queryClient.setQueryData<PaginatedResponse<ZoneDto>>(['zones', newGarden.id], {
        data: [],
        meta: { nextCursor: null, hasMore: false, limit: 50 },
      });
      setSelectedGardenId(newGarden.id);
      setAddGardenOpen(false);
      setGardenName('');
      setGardenLocation('');
      setGardenArea('');
      void queryClient.invalidateQueries({ queryKey: ['gardens'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      Alert.alert(t('common.error'), formatApiError(err, t('gardens.screen.createGardenErr')));
    },
  });

  const deleteGardenMutation = useMutation({
    mutationFn: (gardenId: string) => api.deleteGarden(gardenId),
    onMutate: async (gardenId: string) => {
      await queryClient.cancelQueries({ queryKey: ['gardens', 'list'] });
      const previousGardens = queryClient.getQueryData<PaginatedResponse<GardenDto>>(['gardens', 'list']);
      queryClient.setQueryData<PaginatedResponse<GardenDto>>(['gardens', 'list'], (old) => {
        if (!old || !old.data) return old;
        return {
          ...old,
          data: old.data.filter((g) => g.id !== gardenId),
        };
      });
      if (selectedGardenId === gardenId) {
        setSelectedGardenId(null);
      }
      return { previousGardens };
    },
    onError: (err, _gardenId, context) => {
      if (context?.previousGardens) {
        queryClient.setQueryData(['gardens', 'list'], context.previousGardens);
      }
      Alert.alert(t('common.error'), formatApiError(err, t('gardens.screen.deleteGardenErr')));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['gardens'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const createZoneMutation = useMutation({
    mutationFn: () => {
      if (!activeGardenId) {
        throw new Error(t('gardens.screen.selectGardenFirst'));
      }
      const parsedWidth = zoneWidth.trim()
        ? Number(zoneWidth.trim().replace(',', '.'))
        : undefined;
      const parsedHeight = zoneHeight.trim()
        ? Number(zoneHeight.trim().replace(',', '.'))
        : undefined;
      if (
        (parsedWidth !== undefined && !Number.isFinite(parsedWidth)) ||
        (parsedHeight !== undefined && !Number.isFinite(parsedHeight))
      ) {
        throw new Error(t('gardens.modal.addZone.invalidNumber'));
      }
      if (parsedWidth !== undefined && parsedHeight !== undefined) {
        const check = validateZoneDimensions(zoneType as ZoneType, parsedWidth, parsedHeight);
        if (!check.ok) {
          throw new Error(check.message);
        }
      }
      return api.createZone(activeGardenId, {
        name: zoneName.trim(),
        type: zoneType,
        width: parsedWidth,
        height: parsedHeight,
      });
    },
    onSuccess: (newZone) => {
      const targetGardenId = newZone.gardenId || activeGardenId;
      if (targetGardenId) {
        queryClient.setQueryData<PaginatedResponse<ZoneDto>>(['zones', targetGardenId], (old) =>
          upsertPaginatedItem(old, newZone, 50),
        );
        void queryClient.invalidateQueries({ queryKey: ['zones', targetGardenId] });
      }
      setAddZoneOpen(false);
      setZoneError(null);
      setZoneName('');
      setZoneWidth('');
      setZoneHeight('');
      void queryClient.invalidateQueries({ queryKey: ['gardens'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      setZoneError(formatApiError(error, t('gardens.screen.createZoneErr')));
    },
  });

  const deleteZoneMutation = useMutation({
    mutationFn: (zoneId: string) => api.deleteZone(zoneId),
    onMutate: async (zoneId: string) => {
      await queryClient.cancelQueries({ queryKey: ['zones', activeGardenId] });
      const previousZones = queryClient.getQueryData(['zones', activeGardenId]);
      queryClient.setQueryData(['zones', activeGardenId], (old: typeof zonesQuery.data) => {
        if (!old || !old.data) return old;
        return {
          ...old,
          data: old.data.filter((z) => z.id !== zoneId),
        };
      });
      return { previousZones };
    },
    onError: (err, _zoneId, context) => {
      if (context?.previousZones) {
        queryClient.setQueryData(['zones', activeGardenId], context.previousZones);
      }
      Alert.alert(t('common.error'), formatApiError(err, t('gardens.screen.deleteZoneErr')));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['zones', activeGardenId] });
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const createPlantMutation = useMutation({
    mutationFn: () =>
      api.createPlant(
        addPlantZoneId!,
        {
          plantTypeId: plantTypeId || undefined,
          name: plantName.trim(),
          variety: plantVariety.trim() || undefined,
          quantity: Number(plantQuantity) || 1,
          status: plantStatus,
        },
        genKey('plant'),
      ),
    onSuccess: (newPlant) => {
      queryClient.setQueryData<PaginatedResponse<PlantDto>>(['plants', 'all'], (old) =>
        upsertPaginatedItem(old, newPlant, 100),
      );
      setAddPlantZoneId(null);
      setPlantName('');
      setPlantVariety('');
      setPlantTypeId('');
      setPlantQuantity('1');
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      void queryClient.invalidateQueries({ queryKey: ['bed-layout'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      Alert.alert(t('common.error'), formatApiError(err, t('gardens.screen.createPlantErr')));
    },
  });

  const renamePlantMutation = useMutation({
    mutationFn: () =>
      api.updatePlant(renamePlant!.id, {
        name: renameValue.trim(),
        version: renamePlant!.version,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData<PaginatedResponse<PlantDto>>(['plants', 'all'], (old) => {
        if (!old || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)),
        };
      });
      setRenamePlant(null);
      setRenameValue('');
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      void queryClient.invalidateQueries({ queryKey: ['bed-layout'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      Alert.alert(t('common.error'), formatApiError(err, t('gardens.screen.renamePlantErr')));
    },
  });

  const deletePlantMutation = useMutation({
    mutationFn: (plantId: string) => api.deletePlant(plantId),
    onMutate: async (plantId: string) => {
      await queryClient.cancelQueries({ queryKey: ['plants', 'all'] });
      const previousPlants = queryClient.getQueryData(['plants', 'all']);
      queryClient.setQueryData(['plants', 'all'], (old: typeof plantsQuery.data) => {
        if (!old || !old.data) return old;
        return {
          ...old,
          data: old.data.filter((p) => p.id !== plantId),
        };
      });
      return { previousPlants };
    },
    onError: (err, _plantId, context) => {
      if (context?.previousPlants) {
        queryClient.setQueryData(['plants', 'all'], context.previousPlants);
      }
      Alert.alert(t('common.error'), formatApiError(err, t('gardens.screen.deletePlantErr')));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      void queryClient.invalidateQueries({ queryKey: ['bed-layout'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const createHarvestMutation = useMutation({
    mutationFn: () =>
      api.createHarvest(
        harvestPlant!.id,
        {
          quantity: harvestQty.trim() || '1',
          unit: harvestUnit,
          harvestedAt: new Date().toISOString(),
          quality: 'EXCELLENT',
          notes: harvestNotes.trim() || undefined,
        },
        genKey('harvest'),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['harvests'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setHarvestPlant(null);
      setHarvestQty('');
      setHarvestNotes('');
    },
    onError: (err) => {
      Alert.alert(t('common.error'), formatApiError(err, t('gardens.screen.createHarvestErr')));
    },
  });

  const createCareMutation = useMutation({
    mutationFn: () =>
      api.createCareActivity(
        carePlant!.id,
        {
          type: careType,
          performedAt: new Date().toISOString(),
          notes: careNotes.trim() || undefined,
        },
        genKey('care'),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      setCarePlant(null);
      setCareNotes('');
    },
    onError: (err) => {
      Alert.alert(t('common.error'), formatApiError(err, t('gardens.screen.createCareErr')));
    },
  });

  const toggleZone = useCallback((zoneId: string) => {
    setExpandedZones((prev) => {
      const current = prev[zoneId] !== false; // default true
      return {
        ...prev,
        [zoneId]: !current,
      };
    });
  }, []);

  const isZoneExpanded = useCallback(
    (zoneId: string) => {
      return expandedZones[zoneId] !== false; // default true
    },
    [expandedZones],
  );

  const openAddGardenModal = useCallback(() => {
    if (gardens.length >= ENTITY_LIMITS.maxGardensPerUser) {
      Alert.alert(
        t('gardens.screen.limitTitle'),
        t('gardens.screen.maxGardensMsg', { max: ENTITY_LIMITS.maxGardensPerUser }),
      );
      return;
    }
    setAddGardenOpen(true);
  }, [gardens.length, t]);

  const openAddZoneModal = useCallback(() => {
    if (zones.length >= ENTITY_LIMITS.maxZonesPerGarden) {
      Alert.alert(
        t('gardens.screen.limitTitle'),
        t('gardens.screen.maxZonesMsg', { max: ENTITY_LIMITS.maxZonesPerGarden }),
      );
      return;
    }
    setZoneError(null);
    setAddZoneOpen(true);
  }, [zones.length, t]);

  const handleDeleteGarden = useCallback(
    (id: string, name: string) => {
      confirmAction(
        t('gardens.screen.deleteGardenTitle'),
        t('gardens.screen.deleteGardenMsg', { name }),
        () => deleteGardenMutation.mutate(id),
      );
    },
    [deleteGardenMutation, t],
  );

  const prefetchZoneLayout = useCallback(
    (zoneId: string) => {
      void queryClient.prefetchQuery({
        queryKey: ['bed-layout', zoneId],
        queryFn: () => api.getBedLayout(zoneId),
        staleTime: 30_000,
      });
    },
    [queryClient],
  );

  const handleOpenEditor = useCallback(
    (zoneId: string) => {
      prefetchZoneLayout(zoneId);
      router.push(`/zones/${zoneId}/editor` as never);
    },
    [prefetchZoneLayout],
  );

  const handleDeleteZone = useCallback(
    (zoneId: string, zoneNameVal: string) => {
      confirmAction(
        t('gardens.screen.deleteZoneTitle'),
        t('gardens.screen.deleteZoneMsg', { name: zoneNameVal }),
        () => deleteZoneMutation.mutate(zoneId),
      );
    },
    [deleteZoneMutation, t],
  );

  const handleToggleHighlightPlant = useCallback((plantId: string) => {
    setHighlightedPlantId((prev) => (prev === plantId ? null : plantId));
  }, []);

  const handleCarePlant = useCallback((plant: { id: string; name: string }) => {
    setCarePlant(plant);
  }, []);

  const handleHarvestPlant = useCallback((plant: { id: string; name: string }) => {
    setHarvestPlant(plant);
  }, []);

  const handleRenamePlant = useCallback(
    (plant: { id: string; name: string; version: number }) => {
      setRenamePlant(plant);
      setRenameValue(plant.name);
    },
    [],
  );

  const handleDeletePlant = useCallback(
    (plantId: string, plantNameVal: string) => {
      confirmAction(
        t('gardens.screen.deletePlantTitle'),
        t('gardens.screen.deletePlantMsg', { name: plantNameVal }),
        () => deletePlantMutation.mutate(plantId),
      );
    },
    [deletePlantMutation, t],
  );

  const renderZoneItem = useCallback(
    ({ item }: { item: ZoneDto }) => {
      const zonePlants = plantsByZone[item.id] ?? [];
      const expanded = isZoneExpanded(item.id);

      return (
        <ZoneCard
          zone={item}
          plants={zonePlants}
          expanded={expanded}
          highlightedPlantId={highlightedPlantId}
          theme={theme}
          onToggleExpand={() => toggleZone(item.id)}
          onLongPress={() => {
            prefetchZoneLayout(item.id);
            setDetailZone(item);
          }}
          onAddPlant={() => setAddPlantZoneId(item.id)}
          onOpenEditor={() => handleOpenEditor(item.id)}
          onDeleteZone={() => handleDeleteZone(item.id, item.name)}
          onToggleHighlightPlant={handleToggleHighlightPlant}
          onCarePlant={handleCarePlant}
          onHarvestPlant={handleHarvestPlant}
          onRenamePlant={handleRenamePlant}
          onDeletePlant={handleDeletePlant}
          onQuickHarvestZone={() => router.push('/harvests' as never)}
        />
      );
    },
    [
      plantsByZone,
      isZoneExpanded,
      highlightedPlantId,
      theme,
      toggleZone,
      prefetchZoneLayout,
      handleOpenEditor,
      handleDeleteZone,
      handleToggleHighlightPlant,
      handleCarePlant,
      handleHarvestPlant,
      handleRenamePlant,
      handleDeletePlant,
    ],
  );

  const keyExtractor = useCallback((item: ZoneDto) => item.id, []);

  const listHeader = useMemo(
    () => (
      <View>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text
              style={[styles.title, { color: theme.tx, fontSize: isCompact ? 24 : 28 }]}
              maxFontSizeMultiplier={1.25}
            >
              {t('gardens.screen.titlePrefix')}
              <Text style={{ color: theme.glow }}>{t('gardens.screen.titleAccent')}</Text>
              {t('gardens.screen.titleSuffix')}
            </Text>
            <Text style={[styles.subtitle, { color: theme.mu }]}>
              {t('gardens.screen.subtitle')}
            </Text>
          </View>
          <CircleIconButton
            size={44}
            accessibilityLabel={t('tabs.more')}
            onPress={() => router.push('/more' as never)}
          >
            <Settings size={20} color={theme.tx} />
          </CircleIconButton>
        </View>

        {/* Step 1: Garden Selector & Creation */}
        <GlassCard
          variant="neutral"
          botanicalDecor="trees"
          borderRadius={22}
          style={[
            styles.stepCard,
            gardens.length === 0 ? { borderColor: theme.glow } : null,
          ]}
        >
          <View style={styles.stepTopRow}>
            <View style={styles.stepInfoRow}>
              <View
                style={[
                  styles.stepBadgeHalo,
                  {
                    borderColor: isDark ? 'rgba(78,232,138,0.34)' : 'rgba(47,143,87,0.28)',
                    backgroundColor: isDark ? 'rgba(56,217,120,0.12)' : 'rgba(47,143,87,0.08)',
                  },
                ]}
              >
                <LinearGradient
                  colors={isDark ? ['#48e686', '#218a4c'] : ['#3fae6d', '#247344']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.stepBadgeInner}
                >
                  {gardens.length > 0 ? (
                    <Check size={14} color="#fff" strokeWidth={3} />
                  ) : (
                    <Text style={styles.stepBadgeText}>1</Text>
                  )}
                </LinearGradient>
              </View>
              <View style={styles.stepTextWrap}>
                <Text style={[styles.stepTitle, { color: theme.tx }]} numberOfLines={1}>
                  {t('gardens.screen.step1Title')}
                </Text>
                <Text style={[styles.stepHint, { color: theme.mu }]}>
                  {t('gardens.screen.step1Hint')}
                </Text>
              </View>
            </View>
            <Pressable
              style={[
                styles.addGardenBtn,
                {
                  borderColor: isDark ? 'rgba(126,248,176,0.52)' : '#2f8f57',
                },
              ]}
              onPress={openAddGardenModal}
            >
              <LinearGradient
                colors={isDark ? ['#34a862', '#1d6f3d'] : ['#3fae6d', '#247344']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
              <Plus size={16} color="#fff" strokeWidth={2.5} />
              <Text style={styles.addGardenBtnText}>{t('gardens.screen.addGarden')}</Text>
            </Pressable>
          </View>

          {gardensWaiting ? (
            <View style={styles.stepChipsWrap}>
              <GardenChipsSkeleton />
            </View>
          ) : gardens.length > 0 ? (
            <View style={styles.stepChipsWrap}>
              <GardenChips
                gardens={gardens}
                activeGardenId={activeGardenId}
                horizontalPadding={0}
                theme={theme}
                onSelectGarden={setSelectedGardenId}
                onDeleteGarden={handleDeleteGarden}
              />
            </View>
          ) : null}
        </GlassCard>

        {/* Step 2: Zones Header (unlocked once a garden exists) */}
        {activeGarden ? (
          <View style={styles.zonesHeader}>
            <View style={styles.zonesTitleRow}>
              {zones.length > 0 ? (
                <View
                  style={[
                    styles.stepBadgeHalo,
                    {
                      borderColor: isDark ? 'rgba(78,232,138,0.34)' : 'rgba(47,143,87,0.28)',
                      backgroundColor: isDark ? 'rgba(56,217,120,0.12)' : 'rgba(47,143,87,0.08)',
                    },
                  ]}
                >
                  <LinearGradient
                    colors={isDark ? ['#48e686', '#218a4c'] : ['#3fae6d', '#247344']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.stepBadgeInner}
                  >
                    <Check size={14} color="#fff" strokeWidth={3} />
                  </LinearGradient>
                </View>
              ) : (
                <View
                  style={[
                    styles.stepBadge,
                    { backgroundColor: theme.ac3, borderWidth: 1, borderColor: theme.glow },
                  ]}
                >
                  <Text style={[styles.stepBadgeText, { color: theme.glow }]}>2</Text>
                </View>
              )}
              <Text style={[styles.zonesTitle, { color: theme.tx }]} numberOfLines={2}>
                {t('gardens.screen.step2Title', {
                  name: activeGarden.name,
                  count: zones.length,
                })}
              </Text>
            </View>
            <View style={styles.zonesActionsRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('gardens.screen.plannerA11y')}
                style={[
                  styles.addZoneBtn,
                  {
                    backgroundColor: isDark ? '#111b16' : '#ffffff',
                    borderColor: isDark ? '#263a2f' : '#d2e4d8',
                  },
                ]}
                onPress={() => router.push(`/gardens/${activeGarden.id}/planner` as never)}
              >
                <Map size={15} color={theme.glow} />
                <Text
                  style={[
                    styles.addZoneBtnText,
                    { color: isDark ? '#8af2b2' : theme.ac },
                  ]}
                >
                  {t('gardens.screen.plannerBtn')}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('gardens.screen.addZoneA11y')}
                style={[
                  styles.addZoneBtn,
                  {
                    backgroundColor: isDark ? '#111b16' : '#ffffff',
                    borderColor: isDark ? '#263a2f' : '#d2e4d8',
                  },
                ]}
                onPress={openAddZoneModal}
              >
                <Plus size={15} color={theme.glow} strokeWidth={2.5} />
                <Text
                  style={[
                    styles.addZoneBtnText,
                    { color: isDark ? '#8af2b2' : theme.ac },
                  ]}
                >
                  {t('gardens.screen.addZoneBtn')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    ),
    [
      theme,
      isCompact,
      isDark,
      t,
      gardens,
      gardensWaiting,
      activeGardenId,
      activeGarden,
      zones.length,
      openAddGardenModal,
      handleDeleteGarden,
      openAddZoneModal,
    ],
  );

  return (
    <BotanicalBackdrop style={{ paddingTop: insets.top + 10 }}>
      <View style={[contentContainerStyle, { flex: 1 }]}>
      {/* Zones and Plants List */}
      <FlatList
        data={zones}
        keyExtractor={keyExtractor}
        renderItem={renderZoneItem}
        ListHeaderComponent={listHeader}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.zonesContent,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(116, insets.bottom + 104),
          },
        ]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.ac}
            colors={[theme.ac]}
          />
        }
        ListEmptyComponent={
          gardensWaiting || zonesWaiting ? (
            <ZonesListSkeleton count={3} />
          ) : (gardensQuery.isError && !gardensQuery.data) || (zonesQuery.isError && !zonesQuery.data) ? (
            <QueryErrorCard
              error={zonesQuery.error ?? gardensQuery.error}
              fallbackMessage={t('gardens.screen.loadError')}
              onRetry={() => {
                void gardensQuery.refetch();
                if (activeGardenId) void zonesQuery.refetch();
                void plantsQuery.refetch();
              }}
            />
          ) : !activeGarden ? (
            <GlassCard
              variant="neutral"
              botanicalDecor="leaf"
              borderRadius={22}
              style={styles.emptyCard}
            >
              <Trees size={36} color={theme.glow} />
              <Text style={[styles.emptyTitle, { color: theme.tx, fontSize: theme.fontSize.lg }]}>
                {t('gardens.screen.emptyGardensTitle')}
              </Text>
              <Text style={[styles.muted, { color: theme.mu, fontSize: theme.fontSize.sm }]}>
                {t('gardens.screen.emptyGardensHint')}
              </Text>

              <View
                style={[
                  styles.guideList,
                  { backgroundColor: theme.bg, borderColor: theme.bd },
                ]}
              >
                <View style={styles.guideRow}>
                  <View style={[styles.stepBadge, { backgroundColor: theme.ac }]}>
                    <Text style={styles.stepBadgeText}>1</Text>
                  </View>
                  <View style={styles.guideTextWrap}>
                    <Text style={[styles.guideTitle, { color: theme.tx }]}>
                      {t('gardens.screen.step1GuideTitle')}
                    </Text>
                    <Text style={[styles.guideDesc, { color: theme.mu }]}>
                      {t('gardens.screen.step1GuideDesc')}
                    </Text>
                  </View>
                </View>

                <View style={[styles.guideConnector, { backgroundColor: theme.bd }]} />

                <View style={[styles.guideRow, styles.guideRowLocked]}>
                  <View
                    style={[
                      styles.stepBadge,
                      { backgroundColor: theme.mutedSurface, borderWidth: 1, borderColor: theme.bd },
                    ]}
                  >
                    <Lock size={12} color={theme.mu} />
                  </View>
                  <View style={styles.guideTextWrap}>
                    <Text style={[styles.guideTitle, { color: theme.mu }]}>
                      {t('gardens.screen.step2GuideTitle')}
                    </Text>
                    <Text style={[styles.guideDesc, { color: theme.mu }]}>
                      {t('gardens.screen.step2GuideDesc')}
                    </Text>
                  </View>
                </View>
              </View>

              <Pressable
                style={[
                  styles.createFirstBtn,
                  { borderColor: isDark ? 'rgba(126,248,176,0.45)' : '#2f8f57' },
                ]}
                onPress={openAddGardenModal}
              >
                <LinearGradient
                  colors={isDark ? ['#34a862', '#1d6f3d'] : ['#3fae6d', '#247344']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
                <Plus size={16} color="#fff" />
                <Text style={[styles.createFirstBtnText, { fontSize: theme.fontSize.md }]}>
                  {t('gardens.screen.createFirstGarden')}
                </Text>
              </Pressable>
            </GlassCard>
          ) : (
            <GlassCard
              variant="neutral"
              botanicalDecor="leaf"
              borderRadius={22}
              style={styles.emptyCard}
            >
              <View style={[styles.readyBadge, { backgroundColor: theme.ac3 }]}>
                <CheckCircle2 size={14} color={theme.glow} />
                <Text style={[styles.readyBadgeText, { color: theme.glow }]} numberOfLines={2}>
                  {t('gardens.screen.gardenReadyBadge', { name: activeGarden.name })}
                </Text>
              </View>
              <Map size={36} color={theme.mu} />
              <Text style={[styles.emptyTitle, { color: theme.tx, fontSize: theme.fontSize.lg }]}>
                {t('gardens.screen.emptyZonesTitle')}
              </Text>
              <Text style={[styles.muted, { color: theme.mu, fontSize: theme.fontSize.sm }]}>
                {t('gardens.screen.emptyZonesHint')}
              </Text>
              <Pressable
                style={[
                  styles.createFirstBtn,
                  { borderColor: isDark ? 'rgba(126,248,176,0.45)' : '#2f8f57' },
                ]}
                onPress={openAddZoneModal}
              >
                <LinearGradient
                  colors={isDark ? ['#34a862', '#1d6f3d'] : ['#3fae6d', '#247344']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
                <Plus size={16} color="#fff" />
                <Text style={[styles.createFirstBtnText, { fontSize: theme.fontSize.md }]}>
                  {t('gardens.screen.createFirstZone')}
                </Text>
              </Pressable>
            </GlassCard>
          )
        }
      />
      </View>

      {/* ================= Deferred / Lazy Mounted Modals ================= */}
      {addPlantZoneId ? (
        <AddPlantModal
          open={Boolean(addPlantZoneId)}
          plantTypeId={plantTypeId}
          plantName={plantName}
          plantVariety={plantVariety}
          plantQuantity={plantQuantity}
          plantStatus={plantStatus}
          plantTypes={plantTypes}
          loading={createPlantMutation.isPending}
          theme={theme}
          onChangePlantTypeId={(id, defaultName) => {
            setPlantTypeId(id);
            if (!plantName && defaultName) setPlantName(defaultName);
          }}
          onChangePlantName={setPlantName}
          onChangePlantVariety={setPlantVariety}
          onChangePlantQuantity={setPlantQuantity}
          onChangePlantStatus={setPlantStatus}
          onSubmit={() => createPlantMutation.mutate()}
          onClose={() => setAddPlantZoneId(null)}
        />
      ) : null}

      {detailZone ? (
        <ZoneDetailModal
          zone={detailZone}
          plants={detailPlants}
          theme={theme}
          onOpenEditor={(zid) => {
            setDetailZone(null);
            handleOpenEditor(zid);
          }}
          onAddPlant={(zid) => {
            setDetailZone(null);
            setAddPlantZoneId(zid);
          }}
          onCarePlant={(plant) => {
            setDetailZone(null);
            handleCarePlant(plant);
          }}
          onHarvestPlant={(plant) => {
            setDetailZone(null);
            handleHarvestPlant(plant);
          }}
          onDeletePlant={(pid, pname) => {
            setDetailZone(null);
            handleDeletePlant(pid, pname);
          }}
          onClose={() => setDetailZone(null)}
        />
      ) : null}

      {addGardenOpen ? (
        <AddGardenModal
          open={addGardenOpen}
          name={gardenName}
          location={gardenLocation}
          area={gardenArea}
          loading={createGardenMutation.isPending}
          theme={theme}
          onChangeName={setGardenName}
          onChangeLocation={setGardenLocation}
          onChangeArea={setGardenArea}
          onSubmit={() => createGardenMutation.mutate()}
          onClose={() => setAddGardenOpen(false)}
        />
      ) : null}

      {addZoneOpen ? (
        <AddZoneModal
          open={addZoneOpen}
          name={zoneName}
          type={zoneType}
          width={zoneWidth}
          height={zoneHeight}
          error={zoneError}
          loading={createZoneMutation.isPending}
          theme={theme}
          onChangeName={setZoneName}
          onChangeType={setZoneType}
          onChangeWidth={setZoneWidth}
          onChangeHeight={setZoneHeight}
          onSubmit={() => createZoneMutation.mutate()}
          onClose={() => setAddZoneOpen(false)}
        />
      ) : null}

      {harvestPlant ? (
        <HarvestModal
          plant={harvestPlant}
          qty={harvestQty}
          unit={harvestUnit}
          notes={harvestNotes}
          loading={createHarvestMutation.isPending}
          theme={theme}
          onChangeQty={setHarvestQty}
          onChangeUnit={setHarvestUnit}
          onChangeNotes={setHarvestNotes}
          onSubmit={() => createHarvestMutation.mutate()}
          onClose={() => setHarvestPlant(null)}
        />
      ) : null}

      {carePlant ? (
        <CareModal
          plant={carePlant}
          type={careType}
          notes={careNotes}
          loading={createCareMutation.isPending}
          theme={theme}
          onChangeType={setCareType}
          onChangeNotes={setCareNotes}
          onSubmit={() => createCareMutation.mutate()}
          onClose={() => setCarePlant(null)}
        />
      ) : null}

      {renamePlant ? (
        <RenamePlantModal
          plant={renamePlant}
          value={renameValue}
          loading={renamePlantMutation.isPending}
          theme={theme}
          onChangeValue={setRenameValue}
          onSubmit={() => renamePlantMutation.mutate()}
          onClose={() => setRenamePlant(null)}
        />
      ) : null}
    </BotanicalBackdrop>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 0,
    marginBottom: 10,
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.4 },
  subtitle: { fontSize: 13, marginTop: 4 },
  addGardenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  addGardenBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  stepCard: {
    padding: 14,
    marginBottom: 12,
    gap: 12,
  },
  stepTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepInfoRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepBadgeHalo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepBadgeInner: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  stepTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  stepHint: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  stepChipsWrap: {
    marginTop: 0,
  },
  zonesHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 0,
    marginBottom: 10,
  },
  zonesTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 140,
  },
  zonesActionsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, flexShrink: 0 },
  zonesTitle: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  addZoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
  },
  addZoneBtnText: { fontSize: 13, fontWeight: '700' },
  zonesContent: { paddingHorizontal: 18, paddingBottom: 50 },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  muted: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  guideList: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginTop: 6,
    marginBottom: 4,
  },
  guideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  guideRowLocked: {
    opacity: 0.65,
  },
  guideConnector: {
    width: 2,
    height: 12,
    marginLeft: 11,
    marginVertical: 4,
  },
  guideTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  guideTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  guideDesc: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 1,
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginBottom: 4,
    maxWidth: '100%',
  },
  readyBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  createFirstBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 20,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 8,
  },
  createFirstBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
