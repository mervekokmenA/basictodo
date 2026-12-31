import { createAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

const files = {
  tap: require('../../assets/sfx/tap.wav'),
  pour: require('../../assets/sfx/pour.wav'),
  coin: require('../../assets/sfx/coin.wav'),
  bad: require('../../assets/sfx/bad.wav'),
  win: require('../../assets/sfx/win.wav'),
};
const players = {};
let prefs = { sound: true, haptics: true };
export const setFeedback = (d) => (prefs = d);

export function play(name) {
  try {
    if (prefs.haptics) {
      (name === 'bad' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error) : Haptics.selectionAsync())?.catch(() => {});
    }
    if (!prefs.sound) return;
    const p = (players[name] ||= createAudioPlayer(files[name]));
    p.seekTo(0);
    p.play();
  } catch {
    // Feedback is optional: never break the game over it.
  }
}
