import { memo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Trash2, Trees } from 'lucide-react-native';
import type { GardenDto } from '@smart-garden/types';

type Theme = {
  name?: string;
  glow?: string;
  ac: string;
  pn: string;
  bd: string;
  mu: string;
  tx: string;
};

type GardenChipsProps = {
  gardens: GardenDto[];
  activeGardenId?: string;
  horizontalPadding?: number;
  theme: Theme;
  onSelectGarden: (id: string) => void;
  onDeleteGarden: (id: string, name: string) => void;
};

function GardenChipsInner({
  gardens,
  activeGardenId,
  horizontalPadding = 18,
  theme,
  onSelectGarden,
  onDeleteGarden,
}: GardenChipsProps) {
  if (gardens.length === 0) return null;

  const isDark = theme.name === 'dark';
  const glowColor = theme.glow ?? theme.ac;

  return (
    <View style={styles.selectorWrap}>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={gardens}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.gardensList, { paddingHorizontal: horizontalPadding }]}
        renderItem={({ item }) => {
          const isSelected = item.id === activeGardenId;
          return (
            <Pressable
              style={[
                styles.gardenChip,
                isSelected
                  ? {
                      borderWidth: 1.5,
                      borderColor: isDark ? glowColor : theme.ac,
                      backgroundColor: isDark ? '#153c25' : '#237544',
                    }
                  : {
                      borderWidth: 1,
                      backgroundColor: isDark ? 'rgba(17, 27, 22, 0.88)' : '#ffffff',
                      borderColor: isDark ? '#2a3c32' : '#d2e4d8',
                    },
              ]}
              onPress={() => onSelectGarden(item.id)}
            >
              {isSelected ? (
                <LinearGradient
                  colors={isDark ? ['#2e8552', '#153c25'] : ['#3aa565', '#237544']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
              ) : null}
              <Trees
                size={16}
                color={isSelected ? '#ffffff' : isDark ? '#c6d9ce' : theme.mu}
              />
              <Text
                style={[
                  styles.gardenChipText,
                  {
                    color: isSelected ? '#ffffff' : isDark ? '#e8f2ec' : theme.tx,
                    fontWeight: isSelected ? '700' : '600',
                  },
                ]}
              >
                {item.name}
              </Text>
              {isSelected && gardens.length > 1 ? (
                <Pressable
                  hitSlop={8}
                  onPress={() => onDeleteGarden(item.id, item.name)}
                >
                  <Trash2
                    size={15}
                    color={isDark ? '#7cf5ad' : '#ffffff'}
                    style={{ marginLeft: 2, opacity: isDark ? 0.95 : 0.88 }}
                  />
                </Pressable>
              ) : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  selectorWrap: { marginBottom: 0 },
  gardensList: { paddingHorizontal: 18, gap: 10 },
  gardenChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    overflow: 'hidden',
  },
  gardenChipText: { fontSize: 14, fontWeight: '600' },
});

export const GardenChips = memo(GardenChipsInner);
