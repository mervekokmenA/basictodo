import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { GOAL_Y, newDrop, step } from '../domain/drop';
import { useGame } from '../state/game';

/** Hold to lower, slide to steer, dodge, land softly. */
export function DropView({ onDone }) {
  const { t } = useGame();
  const [state] = useState(() => newDrop());
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [, setFrame] = useState(0);
  const sent = useRef(false);

  useEffect(() => {
    let id;
    let last;
    const loop = (now) => {
      step(state, last === undefined ? 0 : (now - last) / 1000);
      last = now;
      setFrame((f) => f + 1);
      if (!state.done) id = requestAnimationFrame(loop);
      else if (!sent.current) {
        sent.current = true;
        onDone(state.care);
      }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const aim = (e) => {
    if (!size.w) return;
    state.holding = true;
    state.target = Math.max(0.1, Math.min(0.9, e.nativeEvent.locationX / size.w));
  };
  const release = () => (state.holding = false);
  const { w, h } = size;
  const x = (state.anchor + state.swing) * w;
  const y = state.depth * h;
  return (
    <View
      testID="drop"
      style={{ flex: 1, backgroundColor: '#f2d7b6' }}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      onStartShouldSetResponder={() => true}
      onResponderGrant={aim}
      onResponderMove={aim}
      onResponderRelease={release}
      onResponderTerminate={release}>
      {w > 0 && (
        <Svg width={w} height={h} pointerEvents="none">
          <Defs>
            <LinearGradient id="facade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#f7c99a" />
              <Stop offset="1" stopColor="#d9885f" />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h * 0.1} fill="#9ed8f5" />
          <Rect y={h * 0.1} width={w} height={h * 0.9} fill="url(#facade)" />
          {Array.from({ length: 22 }, (_, i) => <Line key={i} x1="0" x2={w} y1={h * 0.1 + i * h * 0.042} y2={h * 0.1 + i * h * 0.042} stroke="#fff" strokeOpacity="0.18" strokeWidth="2" />)}
          {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => {
            const x = w * (0.08 + c * 0.31);
            const y = h * (0.15 + r * 0.19);
            return (
              <G key={`${r}${c}`}>
                <Rect x={x - 5} y={y - 5} width={w * 0.22 + 10} height={h * 0.11 + 10} rx="10" fill="#fff6e6" />
                <Rect x={x} y={y} width={w * 0.22} height={h * 0.11} rx="6" fill={(r + c) % 3 ? '#6fa9c9' : '#ffdf8a'} />
                <Path d={`M${x} ${y} q${w * 0.07} ${h * 0.05} 0 ${h * 0.11} Z M${x + w * 0.22} ${y} q${-w * 0.07} ${h * 0.05} 0 ${h * 0.11} Z`} fill="#e8645a" />
                <Line x1={x + w * 0.11} y1={y} x2={x + w * 0.11} y2={y + h * 0.11} stroke="#fff6e6" strokeWidth="3" />
                <Rect x={x - 9} y={y + h * 0.11 + 4} width={w * 0.22 + 18} height="8" rx="4" fill="#a55a36" />
                {(r + c) % 2 === 0 && [0.2, 0.5, 0.8].map((k) => <Circle key={k} cx={x + w * 0.22 * k} cy={y + h * 0.11 + 2} r="6" fill={k === 0.5 ? '#ff5c99' : '#4d9a2a'} />)}
              </G>
            );
          }))}
          <Rect y={h * 0.055} width={w} height="12" fill="#6d4c41" />
          {Array.from({ length: 18 }, (_, i) => <Rect key={i} x={i * (w / 17)} y={h * 0.012} width="5" height={h * 0.045} rx="2" fill="#6d4c41" />)}
          <Rect y={h * 0.008} width={w} height="7" rx="3" fill="#8a6355" />
          {state.obstacles.map(({ x: ox, y: oy, kind }) => {
            const cx = ox * w;
            const cy = oy * h;
            if (kind === 'cat') {
              const hx = cx + w * 0.075;
              const hy = cy - h * 0.022;
              const r = w * 0.045;
              return (
                <G key={kind}>
                  <Ellipse cx={cx} cy={cy} rx={w * 0.085} ry={h * 0.022} fill="#ef8c3a" />
                  <Path fill="#ef8c3a" d={`M${hx - r} ${hy} L${hx - r * 0.8} ${hy - r * 1.6} L${hx} ${hy - r * 0.8} L${hx + r * 0.8} ${hy - r * 1.6} L${hx + r} ${hy} Z`} />
                  <Circle cx={hx} cy={hy} r={r} fill="#ef8c3a" />
                  <Circle cx={hx - r * 0.4} cy={hy - 2} r="3" fill="#222" />
                  <Circle cx={hx + r * 0.4} cy={hy - 2} r="3" fill="#222" />
                </G>
              );
            }
            if (kind === 'ac') return <Rect key={kind} x={cx - w * 0.1} y={cy - h * 0.03} width={w * 0.2} height={h * 0.06} rx="6" fill="#eceff1" stroke="#78909c" strokeWidth="3" />;
            return ['#e91e63', '#fff', '#3f51b5'].map((color, i) => <Rect key={color} x={cx + (i - 1) * w * 0.07 - w * 0.027} y={cy - h * 0.025} width={w * 0.055} height={h * 0.05} fill={color} />);
          })}
          <Rect x={state.goal * w - w * 0.14} y={GOAL_Y * h} width={w * 0.28} height={h * 0.1} rx="12" fill="#5d4037" />
          <Circle cx={state.goal * w} cy={(GOAL_Y + 0.06) * h} r={w * 0.055} fill="#e0a77c" />
          {[-1, 1].map((k) => <Circle key={k} cx={state.goal * w + k * w * 0.1} cy={(GOAL_Y + 0.015) * h} r={w * 0.025} fill="#e0a77c" />)}
          <Line x1={state.anchor * w} y1={h * 0.06} x2={x} y2={y - w * 0.07} stroke="#5d3b22" strokeWidth="3" />
          <Path d={`M${x - w * 0.07} ${y} Q${x} ${y - w * 0.14} ${x + w * 0.07} ${y}`} stroke="#8a5626" strokeWidth="5" fill="none" />
          <Ellipse cx={x} cy={y} rx={w * 0.08} ry={w * 0.022} fill="#e0392f" />
          <Path d={`M${x - w * 0.08} ${y} L${x + w * 0.08} ${y} L${x + w * 0.056} ${y + w * 0.09} L${x - w * 0.056} ${y + w * 0.09} Z`} fill={state.hurt > 0 ? '#e53935' : '#c98a4b'} stroke="#7d4a1e" strokeWidth="2.5" />
          {[0.3, 0.6].map((k) => <Line key={k} x1={x - w * 0.074 + k * 6} y1={y + w * 0.09 * k} x2={x + w * 0.074 - k * 6} y2={y + w * 0.09 * k} stroke="#7d4a1e" strokeWidth="2" />)}
        </Svg>
      )}
      <Text pointerEvents="none" style={{ position: 'absolute', left: 8, top: 4, fontSize: 20, color: '#c62828' }}>{'♥'.repeat(Math.ceil(state.care * 4))}</Text>
      <Text pointerEvents="none" style={{ position: 'absolute', bottom: 6, alignSelf: 'center', fontWeight: '700' }}>{t('Basılı tut: indir. Kaydır: yönlendir.', 'Hold to lower. Slide to steer.')}</Text>
    </View>
  );
}
