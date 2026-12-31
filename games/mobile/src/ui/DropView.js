import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { GOAL_Y, newDrop, step } from '../logic/drop';
import { useGame } from './state';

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
          {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => <Rect key={`${r}${c}`} x={w * (0.08 + c * 0.31)} y={h * (0.15 + r * 0.19)} width={w * 0.22} height={h * 0.11} rx="8" fill="#8fb8cc" />))}
          <Rect y={h * 0.055} width={w} height="10" fill="#6d4c41" />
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
          <Line x1={state.anchor * w} y1={h * 0.06} x2={x} y2={y} stroke="#4e342e" strokeWidth="2" />
          <Path d={`M${x - w * 0.07} ${y} L${x + w * 0.07} ${y} L${x + w * 0.05} ${y + w * 0.08} L${x - w * 0.05} ${y + w * 0.08} Z`} fill={state.hurt > 0 ? '#e53935' : '#b9793f'} />
        </Svg>
      )}
      <Text pointerEvents="none" style={{ position: 'absolute', left: 8, top: 4, fontSize: 20, color: '#c62828' }}>{'♥'.repeat(Math.ceil(state.care * 4))}</Text>
      <Text pointerEvents="none" style={{ position: 'absolute', bottom: 6, alignSelf: 'center', fontWeight: '700' }}>{t('Basılı tut: indir. Kaydır: yönlendir.', 'Hold to lower. Slide to steer.')}</Text>
    </View>
  );
}
