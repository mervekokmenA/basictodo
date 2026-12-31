import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Coin } from './art';
import { useGame } from '../state/game';
import { CREAM, F, GOLD, INK, theme } from './theme';

/** Chunky button with a raised edge. */
export function Button({ label, onPress, disabled, tonal, small, gold, icon, style, testID }) {
  const { data } = useGame();
  const skin = data.owned.includes('theme_gold') ? GOLD : theme;
  const face = disabled ? '#cfc6b8' : tonal ? '#fff4df' : skin.main;
  const edge = disabled ? '#a89e90' : tonal ? '#d9b98a' : skin.dark;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={style}>
      {({ pressed }) => (
        <View style={[s.edge, small && s.smallEdge, { backgroundColor: edge, paddingBottom: pressed ? 1 : small ? 3 : 5, marginTop: pressed ? (small ? 2 : 4) : 0 }]}>
          <View style={[s.button, small && s.small, { backgroundColor: face }]}>
            <View style={s.shine} />
            {icon}
            <Text style={[s.label, small && { fontSize: 14 }, !tonal && !disabled ? s.onDark : { color: INK }]} numberOfLines={2} adjustsFontSizeToFit>
              {label}
            </Text>
            {gold}
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** HUD capsule: an icon that overlaps a dark pill. */
export function Pill({ icon, children, style }) {
  return (
    <View style={[s.pill, style]}>
      <View style={s.pillIcon}>{icon}</View>
      <Text style={s.pillText}>{children}</Text>
    </View>
  );
}

export function Screen({ title, children }) {
  const { data } = useGame();
  return (
    <SafeAreaView style={s.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView style={s.flex} contentContainerStyle={s.content}>
        {title ? (
          <Pill style={{ alignSelf: 'flex-end' }} icon={<Coin size={30} />}>
            {data.coins}
          </Pill>
        ) : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Overlay({ title, children }) {
  return (
    <View style={s.overlay}>
      <View style={s.card}>
        {title ? (
          <View style={s.ribbon}>
            <Text style={s.ribbonText}>{title}</Text>
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}

export const T = ({ style, ...props }) => <Text style={[s.text, style]} {...props} />;

export const s = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: CREAM },
  content: { padding: 16, gap: 12 },
  text: { fontFamily: F.regular, color: INK, fontSize: 15 },
  edge: { borderRadius: 20 },
  smallEdge: { borderRadius: 13 },
  button: { minHeight: 48, borderRadius: 19, paddingHorizontal: 14, paddingVertical: 4, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  small: { minHeight: 34, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 0 },
  shine: { position: 'absolute', top: 3, left: 10, right: 10, height: '32%', borderRadius: 12, backgroundColor: '#ffffff30' },
  label: { fontFamily: F.bold, fontSize: 18, textAlign: 'center', flexShrink: 1 },
  onDark: { color: '#fff', textShadowColor: '#0006', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1 },
  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#3b2414d9', borderRadius: 18, borderWidth: 2, borderColor: '#ffffff55', paddingRight: 12, minHeight: 34, marginLeft: 8 },
  pillIcon: { marginLeft: -8, marginRight: 4 },
  pillText: { fontFamily: F.bold, color: '#fff', fontSize: 16 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#24120ab0', alignItems: 'center', justifyContent: 'center', padding: 22 },
  card: { backgroundColor: CREAM, borderRadius: 26, borderWidth: 5, borderColor: '#c98a4b', padding: 20, paddingTop: 34, gap: 10, alignSelf: 'stretch', alignItems: 'center' },
  ribbon: { position: 'absolute', top: -24, backgroundColor: theme.main, borderRadius: 16, borderWidth: 3, borderColor: '#fff', paddingHorizontal: 24, paddingVertical: 2 },
  ribbonText: { fontFamily: F.bold, color: '#fff', fontSize: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: 18, borderWidth: 2, borderBottomWidth: 5, borderColor: '#ecd3ae', padding: 14, gap: 10 },
});
