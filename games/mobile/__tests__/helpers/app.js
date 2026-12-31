const rntl = require('@testing-library/react-native');
const { act, fireEvent } = rntl;
const { renderRouter } = require('expo-router/testing-library');

const run = async (ms) => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
};
const press = async (matcher) => {
  await fireEvent.press(matcher);
  await run(500);
};
const open = async () => {
  await renderRouter('./src/app');
  await run(500);
};
module.exports = {
  run,
  press,
  open,
  get screen() {
    return rntl.screen;
  },
};
