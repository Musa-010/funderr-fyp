/**
 * Wallet Context for Global Wallet State Management
 * Provides wallet state and functions across the app
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import walletService from '../services/WalletService';

// Create context
const WalletContext = createContext(null);

// Wallet Provider Component
export const WalletProvider = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [walletAddress, setWalletAddress] = useState(null);
  const [balance, setBalance] = useState('0');
  const [error, setError] = useState(null);

  // Initialize wallet on mount
  useEffect(() => {
    const initWallet = async () => {
      await walletService.initialize();
      const state = walletService.getState();
      setIsConnected(state.isConnected);
      setWalletAddress(state.address);
      setBalance(state.balance);
    };

    initWallet();

    // Subscribe to wallet state changes
    const unsubscribe = walletService.addListener((state) => {
      setIsConnected(state.isConnected);
      setWalletAddress(state.address);
      setBalance(state.balance);
    });

    return () => unsubscribe();
  }, []);

  // Connect wallet
  const connect = useCallback(async () => {
    setIsConnecting(true);
    setError(null);

    try {
      const result = await walletService.connect();
      setIsConnected(true);
      setWalletAddress(result.address);
      setBalance(result.balance);
      return result;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  // Disconnect wallet
  const disconnect = useCallback(async () => {
    try {
      await walletService.disconnect();
      setIsConnected(false);
      setWalletAddress(null);
      setBalance('0');
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }, []);

  // Refresh balance
  const refreshBalance = useCallback(async () => {
    try {
      const newBalance = await walletService.fetchBalance();
      setBalance(newBalance);
      return newBalance;
    } catch (err) {
      console.error('Error refreshing balance:', err);
    }
  }, []);

  // Send transaction
  const sendTransaction = useCallback(async (toAddress, amount) => {
    try {
      const result = await walletService.sendTransaction(toAddress, amount);
      // Refresh balance after transaction
      await refreshBalance();
      return result;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }, [refreshBalance]);

  // Sign message
  const signMessage = useCallback(async (message) => {
    try {
      return await walletService.signMessage(message);
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }, []);

  // Format address helper
  const formatAddress = useCallback((address) => {
    return walletService.formatAddress(address || walletAddress);
  }, [walletAddress]);

  // Context value
  const value = {
    // State
    isConnected,
    isConnecting,
    walletAddress,
    balance,
    error,

    // Actions
    connect,
    disconnect,
    refreshBalance,
    sendTransaction,
    signMessage,
    formatAddress,
  };

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  );
};

// Custom hook to use wallet context
export const useWallet = () => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
};

export default WalletContext;
