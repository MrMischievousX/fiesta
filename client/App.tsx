import React, { useEffect } from 'react';
import { Platform, StatusBar } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { novaToastConfig } from './src/chat/components/NovaToast';
import { AppNavigator } from './src/chat/navigation/AppNavigator';

const App = () => {
  useEffect(() => {
    if (Platform.OS === 'android') {
      StatusBar.setTranslucent(true);
      StatusBar.setBarStyle('dark-content');
      StatusBar.setBackgroundColor('transparent');
    }
  }, []);

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <StatusBar
          barStyle="dark-content"
          translucent
          backgroundColor="transparent"
        />
        <AppNavigator />
        <Toast config={novaToastConfig} />
      </KeyboardProvider>
    </SafeAreaProvider>
  );
};

export default App;
