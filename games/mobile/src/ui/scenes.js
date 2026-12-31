// Backgrounds and title art. All drawn in a fixed viewBox and cropped to fit.
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { theme } from './theme';

const fill = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' };

const Sky = ({ id, from, to, height }) => (
  <G>
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={from} />
        <Stop offset="1" stopColor={to} />
      </LinearGradient>
    </Defs>
    <Rect width="400" height={height} fill={`url(#${id})`} />
  </G>
);
const Cloud = ({ x, y, s = 1 }) => (
  <G opacity="0.9">
    <Ellipse cx={x} cy={y} rx={34 * s} ry={13 * s} fill="#fff" />
    <Circle cx={x - 8 * s} cy={y - 9 * s} r={14 * s} fill="#fff" />
    <Circle cx={x + 12 * s} cy={y - 6 * s} r={11 * s} fill="#fff" />
  </G>
);

/** Behind the customers: a tiled tea house with a Bosphorus window, or a street coffee cart. */
export function ShopWall({ coffee }) {
  return (
    <Svg style={fill} viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice">
      <Rect width="400" height="220" fill={theme.wall} />
      {coffee ? (
        <G>
          <Sky id="street" from="#8ed4f5" to="#ffe0b5" height="220" />
          <Cloud x={70} y={70} />
          <Cloud x={320} y={50} s={0.8} />
          {[[0, 80, '#d98c6a'], [70, 104, '#c4a0d0'], [150, 66, '#8fb6a0'], [235, 96, '#e3b45f'], [318, 74, '#c97c78']].map(([x, y, c]) => (
            <G key={x}>
              <Rect x={x} y={y} width="78" height={220 - y} fill={c} />
              {[0, 1, 2].map((r) => [0, 1].map((k) => <Rect key={`${r}${k}`} x={x + 14 + k * 32} y={y + 14 + r * 34} width="18" height="22" rx="3" fill="#fff3d0" opacity="0.85" />))}
            </G>
          ))}
          {Array.from({ length: 10 }, (_, i) => <Path key={i} d={`M${i * 40} 0 H${i * 40 + 40} V30 Q${i * 40 + 20} 48 ${i * 40} 30 Z`} fill={i % 2 ? '#fff6e6' : theme.main} />)}
        </G>
      ) : (
        <G>
          {Array.from({ length: 11 }, (_, i) => Array.from({ length: 6 }, (_, j) => (
            <G key={`${i}-${j}`}>
              <Rect x={i * 40 + 1} y={j * 40 + 1} width="38" height="38" rx="3" fill={(i + j) % 2 ? theme.wall : theme.wall2} />
              <Path d={`M${i * 40 + 20} ${j * 40 + 8} l12 12 -12 12 -12 -12 Z`} fill="#fff" opacity="0.13" />
            </G>
          )))}
          <G>
            <Path d="M110 190 V80 C110 20 290 20 290 80 V190 Z" fill="#ffd9a0" stroke="#8a5626" strokeWidth="9" />
            <Circle cx="245" cy="80" r="20" fill="#fff1b8" />
            <Path d="M115 140 H285 V188 H115 Z" fill="#4aa3c7" />
            <Path d="M115 142 L140 120 L150 128 L162 108 L168 128 L172 98 L176 128 L190 118 L205 140 Z" fill="#7d5a86" />
            <Path d="M200 140 L215 126 Q235 104 255 126 L262 120 V112 L266 108 L270 112 V128 L285 140 Z" fill="#6c4a78" />
            <Path d="M135 160 h30 M200 172 h40 M250 156 h24" stroke="#bfe6f5" strokeWidth="3" strokeLinecap="round" />
            <Path d="M200 36 V188 M112 112 H288" stroke="#8a5626" strokeWidth="5" />
          </G>
          {[55, 345].map((x) => (
            <G key={x}>
              <Path d={`M${x} 0 V34`} stroke="#5a3a1a" strokeWidth="2" />
              <Path d={`M${x - 18} 56 Q${x} 24 ${x + 18} 56 Z`} fill="#e2a50f" stroke="#8a5626" strokeWidth="2" />
              <Ellipse cx={x} cy="60" rx="9" ry="6" fill="#fff6b0" />
            </G>
          ))}
        </G>
      )}
    </Svg>
  );
}

/** Wooden counter and floorboards. */
export function Wood({ tone = theme.counter, line = theme.counterDark }) {
  return (
    <Svg style={fill} viewBox="0 0 400 300" preserveAspectRatio="none">
      <Rect width="400" height="300" fill={tone} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <G key={i}>
          <Rect y={i * 50} width="400" height="3" fill={line} opacity="0.55" />
          <Path d={`M${(i * 97) % 300} ${i * 50 + 3} v47`} stroke={line} strokeWidth="3" opacity="0.45" />
          <Path d={`M${(i * 131) % 260} ${i * 50 + 22} q40 8 90 0 M${(i * 61 + 180) % 300} ${i * 50 + 36} q30 -6 70 0`} stroke="#fff" strokeWidth="2" opacity="0.12" fill="none" />
        </G>
      ))}
      <Rect width="400" height="9" fill="#fff" opacity="0.22" />
    </Svg>
  );
}

/** Home screen: the neighbourhood at golden hour. */
export function Skyline() {
  return (
    <Svg style={fill} viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
      <Sky id="home" from={theme.wall2} to="#ffe3b8" height="800" />
      <Circle cx="320" cy="120" r="44" fill="#fff3b0" />
      <Circle cx="320" cy="120" r="62" fill="#fff3b0" opacity="0.3" />
      <Cloud x={80} y={110} s={1.2} />
      <Cloud x={230} y={60} s={0.8} />
      <Path d="M0 640 L40 600 H56 V540 L62 525 L68 540 V600 H100 Q140 540 180 600 H214 V520 L222 500 L230 520 V600 H270 L300 560 L330 600 H400 V800 H0 Z" fill="#000" opacity="0.14" />
      {[[0, 660, '#e98b6b'], [78, 700, '#f4c15d'], [166, 645, '#7fbfa8'], [250, 690, '#b79ad0'], [326, 655, '#ef9a8a']].map(([x, y, c]) => (
        <G key={x}>
          <Rect x={x} y={y} width="86" height={800 - y} fill={c} />
          <Path d={`M${x - 4} ${y} L${x + 43} ${y - 32} L${x + 90} ${y} Z`} fill="#b4533a" />
          {[0, 1].map((r) => [0, 1].map((k) => <Rect key={`${r}${k}`} x={x + 14 + k * 36} y={y + 18 + r * 44} width="22" height="28" rx="4" fill="#fff3d0" />))}
        </G>
      ))}
    </Svg>
  );
}

const steam = (x, y) => <Path d={`M${x} ${y} q-8 -10 0 -20 q8 -10 0 -20 M${x + 14} ${y - 4} q-7 -9 0 -17`} stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.65" />;

/** Samovar on its stove, or the espresso machine. */
export function Machine({ coffee, size = 96 }) {
  return (
    <Svg width={size} height={size * 1.5} viewBox="0 0 100 150">
      <Ellipse cx="50" cy="144" rx="48" ry="6" fill="#000" opacity="0.25" />
      {coffee ? (
        <G>
          {steam(44, 46)}
          <Rect x="8" y="50" width="84" height="90" rx="12" fill="#d94a3a" stroke="#7d2116" strokeWidth="3" />
          <Rect x="14" y="56" width="72" height="24" rx="6" fill="#f4e6d2" />
          {[30, 50, 70].map((x) => <Circle key={x} cx={x} cy="68" r="6" fill="#7d2116" />)}
          <Rect x="22" y="86" width="56" height="42" rx="6" fill="#3b2a24" />
          <Path d="M38 86 h24 v10 h-24 Z M44 96 v7 M56 96 v7" fill="#cfd8de" stroke="#cfd8de" strokeWidth="3" />
          <Path d="M38 110 H62 L58 128 H42 Z" fill="#fff" />
          <Rect x="14" y="130" width="72" height="8" rx="3" fill="#cfd8de" />
        </G>
      ) : (
        <G>
          {steam(44, 30)}
          <Rect x="20" y="124" width="60" height="18" rx="5" fill="#4a4f55" />
          <Path d="M32 124 q4 -10 8 0 q4 -12 10 0 q6 -12 10 0 q4 -10 8 0 Z" fill="#ff8a1a" />
          <Path d="M24 62 C16 84 24 112 36 118 H64 C76 112 84 84 76 62 Z" fill="#e8b64a" stroke="#8a5a12" strokeWidth="3" />
          <Path d="M24 66 C2 62 2 94 24 92 M76 66 C98 62 98 94 76 92" stroke="#8a5a12" strokeWidth="5" fill="none" />
          <Rect x="28" y="52" width="44" height="12" rx="4" fill="#f4cd6c" stroke="#8a5a12" strokeWidth="3" />
          <Path d="M36 52 C30 30 70 30 64 52 Z" fill="#fff6e6" stroke="#8a5a12" strokeWidth="3" />
          <Circle cx="50" cy="33" r="5" fill="#d8452f" />
          <Path d="M50 90 v14 h14 M45 90 h10" stroke="#8a5a12" strokeWidth="5" fill="none" strokeLinecap="round" />
          <Path d="M33 72 Q30 90 37 104" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.7" />
        </G>
      )}
    </Svg>
  );
}

/** Sugar bowl or paper cups, for the other end of the counter. */
export function Props({ coffee, size = 84 }) {
  return (
    <Svg width={size} height={size * 1.5} viewBox="0 0 100 150">
      <Ellipse cx="50" cy="142" rx="44" ry="7" fill="#000" opacity="0.25" />
      {coffee ? (
        <G stroke="#8a5626" strokeWidth="2.5">
          {[0, 1, 2, 3].map((i) => <Path key={i} d={`M26 ${112 - i * 15} H74 L68 ${138 - i * 15} H32 Z`} fill="#fff6e6" />)}
          <Rect x="30" y="72" width="40" height="10" fill={theme.main} />
        </G>
      ) : (
        <G>
          <Path d="M16 108 H84 C82 130 68 142 50 142 C32 142 18 130 16 108 Z" fill="#fff6e6" stroke="#1f6f8a" strokeWidth="3" />
          <Path d="M22 122 Q50 134 78 122" stroke="#1f8a8a" strokeWidth="5" fill="none" />
          {[[24, 92], [44, 84], [60, 94], [40, 98]].map(([x, y]) => <Rect key={`${x}${y}`} x={x} y={y} width="18" height="16" rx="3" fill="#fff" stroke="#a9b8c2" strokeWidth="2" />)}
        </G>
      )}
    </Svg>
  );
}
