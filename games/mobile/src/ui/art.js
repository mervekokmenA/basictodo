// Original vector art, drawn in code.
import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { chainOf, tierOf } from '../domain/merge';

const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');
const INK = '#4a2c1a';

export function Coin({ size = 22 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx="20" cy="21" r="18" fill="#b7790a" />
      <Circle cx="20" cy="19" r="18" fill="#ffcf33" />
      <Circle cx="20" cy="19" r="12" fill="#ffe27a" stroke="#d99a0d" strokeWidth="2" />
      <Path d="M20 11 L22.4 16.4 L28 17 L23.8 21 L25 26.6 L20 23.6 L15 26.6 L16.2 21 L12 17 L17.6 16.4 Z" fill="#d99a0d" />
    </Svg>
  );
}
export function Bolt({ size = 22 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M23 2 L7 23 H18 L15 38 L33 15 H22 Z" fill="#ffd21f" stroke="#b7790a" strokeWidth="3" strokeLinejoin="round" />
    </Svg>
  );
}
export function Star({ size = 40, on }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M20 2 L25.5 13.6 L38 15 L28.7 23.6 L31.2 36 L20 29.8 L8.8 36 L11.3 23.6 L2 15 L14.5 13.6 Z" fill={on ? '#ffc61a' : '#d8cbbb'} stroke={on ? '#c07d00' : '#b3a391'} strokeWidth="2.5" strokeLinejoin="round" />
      {on && <Path d="M20 7 L23.6 15.2 L14 17 Z" fill="#fff1a8" />}
    </Svg>
  );
}

export function Drink({ drink, coffee, size = 56 }) {
  const id = useSvgId();
  const glass = coffee ? 'M17 14 L83 14 L73 104 Q72 110 66 110 L34 110 Q28 110 27 104 Z' : 'M20 8 C40 40 42 52 26 76 C16 92 28 108 50 108 C72 108 84 92 74 76 C58 52 60 40 80 8 Z';
  const colors = coffee ? [['#e8c9a0', '#cfa270'], ['#c18a5c', '#94603a'], ['#80502f', '#4a2a15']] : [['#ffc163', '#ef8b2c'], ['#e8742a', '#b8430f'], ['#a83512', '#5e1503']];
  const top = drink.water ? 26 : 108 - 20 * drink.strength;
  const c = colors[Math.max(0, drink.strength - 1)];
  return (
    <Svg width={size} height={size * 1.3} viewBox="0 0 100 130" accessibilityLabel={`drink ${drink.strength}`}>
      <Defs>
        <ClipPath id={`c${id}`}>
          <Path d={glass} />
        </ClipPath>
        <LinearGradient id={`l${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c[0]} />
          <Stop offset="1" stopColor={c[1]} />
        </LinearGradient>
      </Defs>
      {coffee ? (
        <Path d="M80 30 C102 30 100 74 74 76" stroke="#b9d8e8" strokeWidth="9" fill="none" />
      ) : (
        <G>
          <Ellipse cx="50" cy="114" rx="46" ry="12" fill="#8e1f14" />
          <Ellipse cx="50" cy="110" rx="46" ry="11" fill="#e0493a" />
          <Ellipse cx="50" cy="109" rx="30" ry="6" fill="#fff" opacity="0.85" />
        </G>
      )}
      <G clipPath={`url(#c${id})`}>
        <Rect width="100" height="120" fill="#e8f6fb" opacity="0.9" />
        {drink.strength > 0 && (
          <G>
            <Rect y={top} width="100" height={120 - top} fill={`url(#l${id})`} />
            <Ellipse cx="50" cy={top} rx="34" ry="5" fill={coffee && drink.water ? '#f4e3cc' : c[0]} />
          </G>
        )}
        {drink.ice && [[30, 36, 14], [50, 50, -12], [36, 70, 22]].map(([x, y, r]) => <Rect key={y} x={x} y={y} width="20" height="20" rx="4" fill="#fff" opacity="0.6" rotation={r} origin={`${x + 10}, ${y + 10}`} />)}
      </G>
      <Path d={glass} fill="none" stroke="#6b8b9c" strokeWidth="3" />
      <Path d={coffee ? 'M27 24 L34 94' : 'M29 18 C40 36 42 44 41 52'} stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.75" fill="none" />
      {!coffee && <Path d="M20 8 H80" stroke="#e2a50f" strokeWidth="4" strokeLinecap="round" />}
      {Array.from({ length: drink.extra }, (_, i) => (
        <G key={i}>
          <Rect x={60 + i * 16} y={108 - i * 4} width="17" height="15" rx="3" fill={coffee ? '#e89a12' : '#fff'} stroke={coffee ? '#9a6206' : '#a9b8c2'} strokeWidth="2" />
        </G>
      ))}
    </Svg>
  );
}

const PEOPLE = [
  { skin: '#f3c7a0', shade: '#dfa57c', hair: '#4a2b1c', shirt: '#3d7ecb', style: 'short', extra: 'moustache' },
  { skin: '#e8b084', shade: '#cf8e62', hair: '#22160f', shirt: '#d9476b', style: 'long' },
  { skin: '#f6d3b3', shade: '#e3b08c', hair: '#c9c9cf', shirt: '#5a8f4e', style: 'cap', extra: 'glasses' },
  { skin: '#c98a5e', shade: '#ab6e46', hair: '#2a1a12', shirt: '#f0a020', style: 'curly' },
  { skin: '#f1c29c', shade: '#da9f78', hair: '#a9521f', shirt: '#7b5cc4', style: 'bun', extra: 'glasses' },
  { skin: '#9a6340', shade: '#7e4c2e', hair: '#17100c', shirt: '#20998c', style: 'short', extra: 'beard' },
];

/** Head and shoulders, with a face that follows the customer's mood. */
export function Person({ kind, mood = 1, size = 80 }) {
  const p = PEOPLE[kind % PEOPLE.length];
  const curve = (mood - 0.45) * 22;
  const sad = mood < 0.3;
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      {p.style === 'long' && <Path d="M24 58 C20 8 100 8 96 58 L100 96 H20 Z" fill={p.hair} />}
      <Path d="M14 120 C16 92 36 84 60 84 C84 84 104 92 106 120 Z" fill={p.shirt} />
      <Path d="M46 86 L60 102 L74 86 Z" fill="#fff" opacity="0.9" />
      <Rect x="50" y="72" width="20" height="18" rx="8" fill={p.shade} />
      <Circle cx="29" cy="54" r="8" fill={p.shade} />
      <Circle cx="91" cy="54" r="8" fill={p.shade} />
      <Ellipse cx="60" cy="50" rx="31" ry="33" fill={p.skin} />
      {p.style === 'short' && <Path d="M28 48 C22 6 98 6 92 48 C86 30 74 30 62 28 C48 34 34 32 28 48 Z" fill={p.hair} />}
      {p.style === 'long' && <Path d="M28 46 C30 8 90 8 92 46 C78 40 66 30 62 22 C54 36 40 42 28 46 Z" fill={p.hair} />}
      {p.style === 'curly' && [[34, 30], [46, 19], [61, 15], [76, 20], [87, 31], [29, 43], [91, 44]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r="12" fill={p.hair} />)}
      {p.style === 'bun' && (
        <G>
          <Circle cx="60" cy="13" r="12" fill={p.hair} />
          <Path d="M28 48 C24 10 96 10 92 48 C80 28 40 28 28 48 Z" fill={p.hair} />
        </G>
      )}
      {p.style === 'cap' && (
        <G>
          <Path d="M28 38 C30 4 90 4 92 38 Z" fill="#8a5a3b" />
          <Path d="M24 38 Q60 28 104 40 Q60 46 24 38 Z" fill="#6c432a" />
          <Path d="M29 42 V56 M91 42 V56" stroke={p.hair} strokeWidth="7" strokeLinecap="round" />
        </G>
      )}
      {[47, 73].map((x) => (
        <G key={x}>
          <Ellipse cx={x} cy="52" rx="7" ry="8" fill="#fff" />
          <Circle cx={x} cy="53" r="4.5" fill="#2b1a12" />
          <Circle cx={x + 1.5} cy="51" r="1.6" fill="#fff" />
        </G>
      ))}
      <Path d={sad ? 'M39 38 L54 43 M81 38 L66 43' : 'M39 41 Q47 36 54 41 M66 41 Q73 36 81 41'} stroke={p.hair === '#c9c9cf' ? '#8d8d93' : p.hair} strokeWidth="4" strokeLinecap="round" fill="none" />
      <Path d="M60 55 Q56 63 62 64" stroke={p.shade} strokeWidth="3" fill="none" strokeLinecap="round" />
      {mood > 0.55 && [38, 82].map((x) => <Ellipse key={x} cx={x} cy="64" rx="6" ry="4" fill="#ff7a7a" opacity="0.45" />)}
      {p.extra === 'beard' && <Path d="M31 56 C32 94 88 94 89 56 C82 74 70 68 60 68 C50 68 38 74 31 56 Z" fill={p.hair} />}
      <Path d={`M49 ${73 - curve / 4} Q60 ${73 + curve} 71 ${73 - curve / 4}`} stroke={p.extra === 'beard' ? '#fff' : '#8c3b2e'} strokeWidth="3.5" fill={mood > 0.75 ? '#8c3b2e' : 'none'} strokeLinecap="round" />
      {p.extra === 'moustache' && <Path d="M60 67 C52 61 44 66 42 72 C50 72 56 72 60 68 C64 72 70 72 78 72 C76 66 68 61 60 67 Z" fill={p.hair} />}
      {p.extra === 'glasses' && (
        <G stroke="#3a2a22" strokeWidth="2.5" fill="none">
          <Circle cx="47" cy="52" r="11" />
          <Circle cx="73" cy="52" r="11" />
          <Path d="M58 52 H62" />
        </G>
      )}
    </Svg>
  );
}

const NAMES = {
  bread: [['Un', 'Flour'], ['Hamur', 'Dough'], ['Ekmek', 'Bread'], ['Simit', 'Bagel'], ['Börek', 'Pie']],
  veg: [['Domates', 'Tomato'], ['Salata', 'Salad'], ['Çorba', 'Soup'], ['Güveç', 'Stew'], ['Ziyafet', 'Feast']],
  sweet: [['Şeker', 'Sugar'], ['Krema', 'Cream'], ['Kurabiye', 'Cookie'], ['Sütlaç', 'Pudding'], ['Pasta', 'Cake']],
};
export const foodName = (id, t) => t(...NAMES[chainOf(id)][tierOf(id) - 1]);

const bowl = (color, dark, top) => (
  <G>
    <Path d="M12 48 H88 C86 74 70 84 50 84 C30 84 14 74 12 48 Z" fill={color} stroke={dark} strokeWidth="3" />
    <Ellipse cx="50" cy="48" rx="38" ry="11" fill={top} stroke={dark} strokeWidth="3" />
    <Path d="M22 60 Q30 72 42 76" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.6" fill="none" />
  </G>
);
const FOOD = {
  bread: [
    <G>
      <Path d="M28 30 L72 30 C90 52 88 86 70 86 L30 86 C12 86 10 52 28 30 Z" fill="#f3e2c2" stroke="#b98d55" strokeWidth="3" />
      <Path d="M28 30 L36 14 L50 24 L64 14 L72 30 Z" fill="#e6cd9f" stroke="#b98d55" strokeWidth="3" />
      <Path d="M50 74 V44 M50 52 L40 44 M50 52 L60 44 M50 64 L40 56 M50 64 L60 56" stroke="#d9992b" strokeWidth="5" strokeLinecap="round" />
    </G>,
    <G>
      <Path d="M16 66 C12 36 34 26 50 28 C74 24 90 44 86 64 C84 84 20 86 16 66 Z" fill="#fbe0ad" stroke="#c6924a" strokeWidth="3" />
      <Path d="M30 48 Q40 36 56 38" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
    </G>,
    <G>
      <Path d="M10 56 C10 26 90 26 90 56 C90 66 84 68 84 68 L80 84 H20 L16 68 C16 68 10 66 10 56 Z" fill="#d98a32" stroke="#8f5216" strokeWidth="3" />
      <Path d="M28 44 L38 56 M46 40 L56 54 M64 42 L72 54" stroke="#f8cd7e" strokeWidth="6" strokeLinecap="round" />
    </G>,
    <G>
      <Circle cx="50" cy="52" r="28" fill="none" stroke="#a75d18" strokeWidth="22" />
      <Circle cx="50" cy="52" r="28" fill="none" stroke="#d98a32" strokeWidth="16" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <Ellipse key={a} cx={50 + 28 * Math.cos((a * Math.PI) / 180)} cy={52 + 28 * Math.sin((a * Math.PI) / 180)} rx="4" ry="2.5" fill="#fff0c4" />)}
    </G>,
    <G>
      <Path d="M8 70 L50 18 L92 70 Z" fill="#e9a84a" stroke="#8f5216" strokeWidth="3" strokeLinejoin="round" />
      <Path d="M8 70 H92 L86 84 H14 Z" fill="#c9782a" stroke="#8f5216" strokeWidth="3" strokeLinejoin="round" />
      <Path d="M30 60 L50 36 L70 60" stroke="#f9d58e" strokeWidth="6" fill="none" strokeLinecap="round" />
    </G>,
  ],
  veg: [
    <G>
      <Circle cx="50" cy="56" r="32" fill="#e8412c" stroke="#9b2012" strokeWidth="3" />
      <Path d="M50 30 L38 20 L46 32 L32 34 L50 40 L68 34 L54 32 L62 20 Z" fill="#4d9a2a" />
      <Ellipse cx="38" cy="48" rx="7" ry="10" fill="#ff8b73" />
    </G>,
    <G>
      {[[30, 40, '#6cbb35'], [50, 30, '#8fd14f'], [70, 40, '#57a52a']].map(([x, y, c]) => <Circle key={x} cx={x} cy={y} r="18" fill={c} />)}
      {bowl('#f4f0ea', '#9c8f80', '#6cbb35')}
      <Circle cx="38" cy="46" r="7" fill="#e8412c" />
      <Circle cx="62" cy="47" r="7" fill="#ffd23f" />
    </G>,
    <G>
      <Path d="M36 28 Q30 18 38 10 M52 28 Q46 18 54 10 M68 28 Q62 18 70 10" stroke="#c9b8a6" strokeWidth="4" fill="none" strokeLinecap="round" />
      {bowl('#3f8fd2', '#1d5a8f', '#f08b2b')}
      <Circle cx="40" cy="47" r="4" fill="#fff2b0" />
      <Circle cx="60" cy="50" r="4" fill="#4d9a2a" />
    </G>,
    <G>
      {bowl('#c2603a', '#7d3418', '#9c4520')}
      <Circle cx="36" cy="44" r="9" fill="#e8412c" />
      <Circle cx="54" cy="46" r="9" fill="#f2b33d" />
      <Circle cx="68" cy="44" r="8" fill="#6cbb35" />
      <Path d="M12 56 H4 M88 56 H96" stroke="#7d3418" strokeWidth="7" strokeLinecap="round" />
    </G>,
    <G>
      <Ellipse cx="50" cy="72" rx="44" ry="16" fill="#e8b93a" stroke="#9a6c00" strokeWidth="3" />
      <Path d="M18 70 C18 20 82 20 82 70 Z" fill="#dfe8ee" stroke="#8a9aa6" strokeWidth="3" />
      <Circle cx="50" cy="28" r="7" fill="#e8b93a" stroke="#9a6c00" strokeWidth="2" />
      <Path d="M30 60 Q32 42 44 36" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
    </G>,
  ],
  sweet: [
    <G>
      <Path d="M26 42 L8 30 L12 52 L8 74 L26 62 Z M74 42 L92 30 L88 52 L92 74 L74 62 Z" fill="#ff8fb8" stroke="#b83266" strokeWidth="3" strokeLinejoin="round" />
      <Circle cx="50" cy="52" r="26" fill="#ff5c99" stroke="#b83266" strokeWidth="3" />
      <Path d="M38 34 Q64 48 40 72 M56 28 Q80 46 62 74" stroke="#ffd1e2" strokeWidth="5" fill="none" />
    </G>,
    <G>
      <Path d="M28 40 H72 L66 86 H34 Z" fill="#cfe8f7" stroke="#5b87a5" strokeWidth="3" />
      <Path d="M24 42 C20 24 38 22 40 26 C42 10 62 12 62 26 C74 20 82 34 76 42 Z" fill="#fffaf0" stroke="#c9b08a" strokeWidth="3" />
    </G>,
    <G>
      <Circle cx="50" cy="52" r="34" fill="#dc9a4a" stroke="#96601f" strokeWidth="3" />
      {[[36, 40], [60, 36], [52, 56], [34, 64], [66, 64]].map(([x, y]) => <Circle key={x + y} cx={x} cy={y} r="6" fill="#5a2f16" />)}
    </G>,
    <G>
      <Path d="M16 42 H84 L76 80 Q50 92 24 80 Z" fill="#c9653a" stroke="#86371a" strokeWidth="3" />
      <Ellipse cx="50" cy="42" rx="34" ry="12" fill="#fff0cf" stroke="#86371a" strokeWidth="3" />
      <Ellipse cx="50" cy="41" rx="20" ry="6" fill="#b4671f" />
    </G>,
    <G>
      <Path d="M14 50 H86 V82 Q50 92 14 82 Z" fill="#f6c58c" stroke="#9a5a2a" strokeWidth="3" />
      <Path d="M14 66 Q50 76 86 66" stroke="#ff5c99" strokeWidth="6" fill="none" />
      <Path d="M14 50 C14 34 86 34 86 50 C84 62 76 50 70 60 C64 68 58 52 50 60 C42 68 38 52 30 60 C22 66 16 58 14 50 Z" fill="#ff8fb8" stroke="#b83266" strokeWidth="3" />
      <Circle cx="50" cy="30" r="9" fill="#d8222f" />
      <Path d="M50 22 Q54 10 64 12" stroke="#4d9a2a" strokeWidth="3" fill="none" />
    </G>,
  ],
};

export function Food({ id, size = 44, badge = true }) {
  const gid = useSvgId();
  const tier = tierOf(id);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={gid} cx="50%" cy="55%" r="55%">
          <Stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx="50" cy="52" r="48" fill={`url(#${gid})`} />
      <Ellipse cx="50" cy="89" rx="30" ry="6" fill="#000" opacity="0.14" />
      {FOOD[chainOf(id)][tier - 1]}
      {badge && Array.from({ length: tier }, (_, i) => <Circle key={i} cx={50 + (i - (tier - 1) / 2) * 13} cy="95" r="4.5" fill="#ffc61a" stroke="#8a5a00" strokeWidth="1.5" />)}
    </Svg>
  );
}

/** Icons for the work counter. */
export function Icon({ name, size = 40 }) {
  const art = {
    teapot: (
      <G>
        <Path d="M22 34 H74 C84 62 74 84 48 84 C22 84 12 62 22 34 Z" fill="#cfd8de" stroke="#5f7380" strokeWidth="4" />
        <Path d="M74 46 C96 36 96 70 72 70 M22 46 L4 30 L18 60" stroke="#5f7380" strokeWidth="7" fill="none" strokeLinecap="round" />
        <Path d="M30 34 C30 18 66 18 66 34 Z" fill="#e9eef1" stroke="#5f7380" strokeWidth="4" />
        <Circle cx="48" cy="18" r="7" fill={INK} />
        <Path d="M30 46 Q28 66 40 76" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />
      </G>
    ),
    espresso: (
      <G>
        <Rect x="14" y="12" width="72" height="74" rx="10" fill="#d94a3a" stroke="#7d2116" strokeWidth="4" />
        <Rect x="26" y="44" width="48" height="34" rx="5" fill="#3b2a24" />
        <Rect x="38" y="44" width="24" height="9" fill="#cfd8de" />
        <Path d="M38 62 H62 L58 78 H42 Z" fill="#fff" />
        <Circle cx="32" cy="28" r="7" fill="#fff" />
        <Circle cx="56" cy="28" r="7" fill="#ffd23f" />
      </G>
    ),
    water: <Path d="M50 8 C50 8 20 44 20 62 C20 80 34 92 50 92 C66 92 80 80 80 62 C80 44 50 8 50 8 Z M34 62 Q34 76 46 80" fill="#4fb6ee" stroke="#1d6c9e" strokeWidth="4" />,
    milk: (
      <G>
        <Path d="M28 34 L40 16 H62 L74 34 V88 H28 Z" fill="#fff" stroke="#5b87a5" strokeWidth="4" strokeLinejoin="round" />
        <Rect x="28" y="50" width="46" height="22" fill="#4fb6ee" />
        <Rect x="40" y="6" width="22" height="12" rx="3" fill="#d94a3a" />
      </G>
    ),
    sugar: (
      <G stroke="#8b9aa4" strokeWidth="4">
        <Rect x="12" y="46" width="38" height="36" rx="7" fill="#fff" />
        <Rect x="48" y="52" width="38" height="32" rx="7" fill="#eef3f6" />
        <Rect x="30" y="18" width="38" height="34" rx="7" fill="#fff" />
      </G>
    ),
    syrup: (
      <G>
        <Path d="M36 30 H64 L70 46 V88 H30 V46 Z" fill="#e89a12" stroke="#8a5600" strokeWidth="4" />
        <Path d="M46 30 V16 H68 V24" stroke={INK} strokeWidth="6" fill="none" />
        <Rect x="34" y="54" width="32" height="20" rx="4" fill="#fff3d0" />
      </G>
    ),
    ice: (
      <G stroke="#3f93c4" strokeWidth="4" fill="#cdeeff">
        <Rect x="14" y="40" width="42" height="42" rx="8" />
        <Rect x="46" y="20" width="40" height="40" rx="8" />
      </G>
    ),
    flame: (
      <G>
        <Path d="M52 6 C62 28 84 38 80 62 C78 82 64 92 50 92 C32 92 20 78 20 62 C20 46 32 40 34 26 C44 34 44 42 44 46 C54 38 56 22 52 6 Z" fill="#ff7a1a" stroke="#b83c00" strokeWidth="4" />
        <Path d="M50 52 C62 64 66 72 62 80 C58 90 42 90 38 80 C36 72 44 68 50 52 Z" fill="#ffd23f" />
      </G>
    ),
    trash: (
      <G>
        <Path d="M24 30 H76 L70 90 H30 Z" fill="#a9b8c2" stroke="#53666f" strokeWidth="4" />
        <Rect x="16" y="18" width="68" height="12" rx="5" fill="#cfd8de" stroke="#53666f" strokeWidth="4" />
        <Path d="M40 42 V76 M60 42 V76" stroke="#53666f" strokeWidth="5" strokeLinecap="round" />
      </G>
    ),
    tray: (
      <G>
        <Ellipse cx="50" cy="70" rx="44" ry="18" fill="#cfd8de" stroke="#5f7380" strokeWidth="4" />
        <Path d="M50 8 L74 34 H60 V58 H40 V34 H26 Z" fill="#5fbf3a" stroke="#2f7312" strokeWidth="4" strokeLinejoin="round" />
      </G>
    ),
    pantry: null,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {art[name]}
    </Svg>
  );
}
