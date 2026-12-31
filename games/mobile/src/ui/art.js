// Original vector art.
import { Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { chainOf, tierOf } from '../logic/merge';

let ids = 0;
export function Drink({ drink, coffee, size = 56 }) {
  const id = `glass${++ids}`;
  const glass = coffee ? 'M18 8 L82 8 L72 100 L28 100 Z' : 'M20 6 C42 40 42 50 24 78 Q20 100 50 100 Q80 100 76 78 C58 50 58 40 80 6 Z';
  const colors = coffee ? ['#d7b48c', '#a8744c', '#5b341c'] : ['#f2a65a', '#cc5a1e', '#7e2108'];
  const top = drink.water ? 20 : 100 - 16 * drink.strength;
  return (
    <Svg width={size} height={size * 1.25} viewBox="0 0 100 125" accessibilityLabel={`drink ${drink.strength}`}>
      <Defs>
        <ClipPath id={id}>
          <Path d={glass} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        <Rect width="100" height="100" fill="#fff" />
        {drink.strength > 0 && <Rect y={top} width="100" height={100 - top} fill={colors[drink.strength - 1]} />}
        {drink.ice && [[35, 30], [52, 45], [40, 60]].map(([x, y]) => <Rect key={y} x={x} y={y} width="16" height="16" fill="#fff" opacity="0.65" />)}
      </G>
      <Path d={glass} fill="none" stroke="#455a64" strokeWidth="2" />
      {!coffee && <Ellipse cx="50" cy="104" rx="42" ry="7" fill="#c62828" />}
      {Array.from({ length: drink.extra }, (_, i) => (
        <Rect key={i} x={4 + i * 24} y="108" width="16" height="16" rx="3" fill={coffee ? '#ffb300' : '#90a4ae'} />
      ))}
    </Svg>
  );
}

const SKIN = ['#f1c9a5', '#d9a06b', '#a96f44', '#f4d5b8', '#8d5a38', '#e5b48a'];
const HAIR = ['#3e2723', '#212121', '#9e9e9e', '#b5651d', '#4e342e', '#e0c068'];
export function Face({ kind, mood, size = 46 }) {
  const curve = (mood - 0.45) * 35;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="50" r="50" fill={SKIN[kind % 6]} />
      <Path d="M6 27 A50 50 0 0 1 94 27 Z" fill={HAIR[kind % 6]} />
      <Circle cx="33" cy="56" r="5" fill="#222" />
      <Circle cx="67" cy="56" r="5" fill="#222" />
      <Path d={`M32 74 Q50 ${74 + curve} 68 74`} stroke="#222" strokeWidth="4" fill="none" />
      {kind % 2 === 1 && [33, 67].map((x) => <Circle key={x} cx={x} cy="56" r="11" stroke="#222" strokeWidth="3" fill="none" />)}
    </Svg>
  );
}

const NAMES = {
  bread: [['Un', 'Flour'], ['Hamur', 'Dough'], ['Ekmek', 'Bread'], ['Simit', 'Bagel'], ['Börek', 'Pie']],
  veg: [['Domates', 'Tomato'], ['Salata', 'Salad'], ['Çorba', 'Soup'], ['Güveç', 'Stew'], ['Ziyafet', 'Feast']],
  sweet: [['Şeker', 'Sugar'], ['Krema', 'Cream'], ['Kurabiye', 'Cookie'], ['Sütlaç', 'Pudding'], ['Pasta', 'Cake']],
};
const ICONS = { bread: ['🌾', '🥣', '🍞', '🥯', '🥧'], veg: ['🍅', '🥗', '🍲', '🥘', '🍱'], sweet: ['🍬', '🥛', '🍪', '🍮', '🎂'] };
const TINT = { bread: ['#ffecb3', '#ff8f00'], veg: ['#dcedc8', '#558b2f'], sweet: ['#f8bbd0', '#c2185b'] };
export const foodName = (id, t) => t(...NAMES[chainOf(id)][tierOf(id) - 1]);

export function Food({ id, size = 44 }) {
  const [fill, line] = TINT[chainOf(id)];
  const tier = tierOf(id);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: fill, borderColor: line, borderWidth: 1 + tier * 0.6, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.45 }} allowFontScaling={false}>{ICONS[chainOf(id)][tier - 1]}</Text>
      <Text style={{ position: 'absolute', right: 3, bottom: 0, fontSize: 10, fontWeight: '700' }} allowFontScaling={false}>{tier}</Text>
    </View>
  );
}
