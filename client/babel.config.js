module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    'react-native-worklets/plugin',
    ...(process.env.NODE_ENV === 'production' ? [['transform-remove-console']] : []),
  ],
};