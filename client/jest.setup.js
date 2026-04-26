import 'react-native-gesture-handler/jestSetup';

jest.mock('react-native-gesture-handler', () => {
  const View = require('react-native/Libraries/Components/View/View').default;

  return {
    GestureHandlerRootView: View,
    PanGestureHandler: View,
    TapGestureHandler: View,
    State: {},
    Directions: {},
  };
});

jest.mock('react-native-keyboard-controller', () => {
  const View = require('react-native/Libraries/Components/View/View').default;

  return {
    KeyboardAwareScrollView: View,
    KeyboardToolbar: View,
    KeyboardProvider: View,
    useKeyboardController: () => ({
      setEnabled: jest.fn(),
    }),
  };
});

jest.mock('react-native-reanimated', () => {
  const Reanimated = {
    View: require('react-native/Libraries/Components/View/View').default,
    Text: require('react-native/Libraries/Text/Text').default,
    createAnimatedComponent: component => component,
    useSharedValue: value => ({ value }),
    useAnimatedStyle: updater => updater(),
    withTiming: value => value,
    withSpring: value => value,
    withRepeat: value => value,
    withSequence: (...values) => values[values.length - 1],
    runOnJS: fn => fn,
    runOnUI: fn => fn,
    interpolate: value => value,
    Extrapolation: {},
    Easing: {
      bezier: () => x => x,
      linear: x => x,
      ease: x => x,
      inOut: fn => fn,
    },
    default: {},
  };

  Reanimated.default = Reanimated;
  return Reanimated;
});
