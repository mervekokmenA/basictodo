import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGame } from './state';

export function Button({ label, onPress, disabled, tonal, small, style, testID }) {
  const { accent } = useGame();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        small && s.small,
        { backgroundColor: tonal ? `${accent}22` : accent, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
        style,
      ]}>
      <Text style={[s.label, { color: tonal ? '#222' : '#fff' }]} numberOfLines={2} adjustsFontSizeToFit>
        {label}
      </Text>
    </Pressable>
  );
}

export function Screen({ title, children, scroll = true }) {
  const { data } = useGame();
  const Body = scroll ? ScrollView : View;
  return (
    <SafeAreaView style={s.screen} edges={['bottom', 'left', 'right']}>
      <Body style={s.flex} contentContainerStyle={scroll ? s.content : undefined}>
        {title ? <Text style={s.coins}>🪙 {data.coins}</Text> : null}
        {children}
      </Body>
    </SafeAreaView>
  );
}

export function Overlay({ children }) {
  return (
    <View style={s.overlay}>
      <View style={s.card}>{children}</View>
    </View>
  );
}

export const s = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#fff9f4' },
  content: { padding: 16, gap: 10 },
  coins: { alignSelf: 'flex-end', fontSize: 18 },
  button: { minHeight: 48, borderRadius: 16, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: 34, borderRadius: 10, paddingHorizontal: 8 },
  label: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 20, gap: 10, alignSelf: 'stretch', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 10 },
  h1: { fontSize: 32, fontWeight: '700', textAlign: 'center' },
  h2: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
});
