/**
 * Funderr Mobile App
 * Main entry point for the Expo React Native app
 */

import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import { WalletProvider } from './src/context/WalletContext';

export default function App() {
  return (
    <SafeAreaProvider>
      <WalletProvider>
        <AppNavigator />
        <StatusBar style="auto" />
      </WalletProvider>
    </SafeAreaProvider>
  );
}
