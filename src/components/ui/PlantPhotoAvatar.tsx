import { memo, useEffect, useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { resolvePlantPhoto } from '@/src/lib/plant-photos';

export type PlantPhotoAvatarProps = {
  name?: string | null;
  scientificName?: string | null;
  category?: string | null;
  imageUrl?: string | null;
  size?: number;
  rounded?: 'circle' | 'square';
  borderColor?: string;
  borderWidth?: number;
  isDark?: boolean;
  style?: StyleProp<ViewStyle>;
};

function PlantPhotoAvatarInner({
  name,
  scientificName,
  category,
  imageUrl,
  size = 44,
  rounded = 'circle',
  borderColor,
  borderWidth = 1.5,
  isDark = true,
  style,
}: PlantPhotoAvatarProps) {
  const [remoteFailed, setRemoteFailed] = useState(false);

  useEffect(() => {
    setRemoteFailed(false);
  }, [imageUrl]);

  const fallbackSource = resolvePlantPhoto({ name, scientificName, category });
  const source =
    imageUrl && !remoteFailed ? { uri: imageUrl } : fallbackSource;
  const radius = rounded === 'circle' ? size / 2 : Math.max(8, Math.round(size * 0.28));
  const innerSize = Math.max(0, size - borderWidth * 2);
  const resolvedBorder =
    borderColor ?? (isDark ? 'rgba(78,232,138,0.42)' : 'rgba(47,143,87,0.32)');

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth,
          borderColor: resolvedBorder,
          backgroundColor: isDark ? '#0f1f16' : '#e7f4ec',
        },
        style,
      ]}
    >
      <Image
        source={source}
        resizeMode="cover"
        style={{ width: innerSize, height: innerSize }}
        onError={() => {
          if (imageUrl && !remoteFailed) {
            setRemoteFailed(true);
          }
        }}
      />
      <LinearGradient
        colors={['rgba(10,24,16,0.03)', 'rgba(6,16,10,0.22)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    flexShrink: 0,
  },
});

export const PlantPhotoAvatar = memo(PlantPhotoAvatarInner);

