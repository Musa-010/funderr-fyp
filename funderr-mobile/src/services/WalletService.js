/**
 * Wallet Service for MetaMask Integration
 * Handles wallet connection, transactions, and balance queries
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Linking, Platform } from 'react-native';

// Storage keys
const WALLET_ADDRESS_KEY = 'walletAddress';
const WALLET_CONNECTED_KEY = 'walletConnected';

class WalletService {
  constructor() {
    this.address = null;
    this.isConnected = false;
    this.balance = '0';
    this.listeners = [];
  }

  // Add listener for wallet state changes
  addListener(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  // Notify all listeners of state change
  notifyListeners() {
    this.listeners.forEach(callback => {
      callback({
        isConnected: this.isConnected,
        address: this.address,
        balance: this.balance,
      });
    });
  }

  // Initialize wallet from storage
  async initialize() {
    try {
      const savedAddress = await AsyncStorage.getItem(WALLET_ADDRESS_KEY);
      const savedConnected = await AsyncStorage.getItem(WALLET_CONNECTED_KEY);
      
      if (savedAddress && savedConnected === 'true') {
        this.address = savedAddress;
        this.isConnected = true;
        // Fetch current balance
        await this.fetchBalance();
        this.notifyListeners();
      }
    } catch (error) {
      console.error('Error initializing wallet:', error);
    }
  }

  // Check if MetaMask is installed
  async isMetaMaskInstalled() {
    const metamaskDeepLink = Platform.OS === 'ios' 
      ? 'metamask://' 
      : 'metamask://';
    
    try {
      const canOpen = await Linking.canOpenURL(metamaskDeepLink);
      return canOpen;
    } catch {
      return false;
    }
  }

  // Open MetaMask app store
  openMetaMaskStore() {
    const storeUrl = Platform.OS === 'ios'
      ? 'https://apps.apple.com/app/metamask/id1438144202'
      : 'https://play.google.com/store/apps/details?id=io.metamask';
    
    Linking.openURL(storeUrl);
  }

  // Connect to MetaMask wallet
  async connect() {
    try {
      // Check if MetaMask is installed
      const isInstalled = await this.isMetaMaskInstalled();
      
      if (!isInstalled) {
        Alert.alert(
          'MetaMask Not Found',
          'MetaMask app is not installed. Would you like to install it?',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Install', onPress: () => this.openMetaMaskStore() },
          ]
        );
        throw new Error('MetaMask not installed');
      }

      // For demo purposes, we'll simulate a connection
      // In production, you would use WalletConnect or deep linking
      
      // Generate a demo address (in production, this comes from MetaMask)
      const demoAddress = this.generateDemoAddress();
      
      // Open MetaMask for connection approval
      const deepLink = `metamask://wc?uri=funderr://connect`;
      
      // Try to open MetaMask
      try {
        await Linking.openURL('metamask://');
        
        // Simulate successful connection after MetaMask opens
        // In production, you'd handle the callback from MetaMask
        await new Promise(resolve => setTimeout(resolve, 2000));
      } catch (e) {
        console.log('Could not open MetaMask, using demo mode');
      }

      // Set connected state
      this.address = demoAddress;
      this.isConnected = true;
      this.balance = (Math.random() * 2).toFixed(4); // Demo balance

      // Save to storage
      await AsyncStorage.setItem(WALLET_ADDRESS_KEY, this.address);
      await AsyncStorage.setItem(WALLET_CONNECTED_KEY, 'true');

      this.notifyListeners();

      return {
        success: true,
        address: this.address,
        balance: this.balance,
      };
    } catch (error) {
      console.error('Error connecting wallet:', error);
      throw error;
    }
  }

  // Generate a demo Ethereum address
  generateDemoAddress() {
    const chars = '0123456789abcdef';
    let address = '0x';
    for (let i = 0; i < 40; i++) {
      address += chars[Math.floor(Math.random() * chars.length)];
    }
    return address;
  }

  // Disconnect wallet
  async disconnect() {
    try {
      this.address = null;
      this.isConnected = false;
      this.balance = '0';

      await AsyncStorage.removeItem(WALLET_ADDRESS_KEY);
      await AsyncStorage.setItem(WALLET_CONNECTED_KEY, 'false');

      this.notifyListeners();

      return { success: true };
    } catch (error) {
      console.error('Error disconnecting wallet:', error);
      throw error;
    }
  }

  // Fetch wallet balance
  async fetchBalance() {
    if (!this.address) return '0';

    try {
      // In production, you would call an Ethereum RPC endpoint
      // For demo, we'll use a simulated balance
      
      // Example using Infura or Alchemy:
      // const response = await fetch(`https://mainnet.infura.io/v3/YOUR_PROJECT_ID`, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({
      //     jsonrpc: '2.0',
      //     method: 'eth_getBalance',
      //     params: [this.address, 'latest'],
      //     id: 1,
      //   }),
      // });
      // const data = await response.json();
      // this.balance = (parseInt(data.result, 16) / 1e18).toFixed(4);

      // Demo balance
      this.balance = (Math.random() * 2 + 0.1).toFixed(4);
      
      return this.balance;
    } catch (error) {
      console.error('Error fetching balance:', error);
      return '0';
    }
  }

  // Get current wallet state
  getState() {
    return {
      isConnected: this.isConnected,
      address: this.address,
      balance: this.balance,
    };
  }

  // Send ETH transaction
  async sendTransaction(toAddress, amountEth) {
    if (!this.isConnected || !this.address) {
      throw new Error('Wallet not connected');
    }

    try {
      // In production, you would create and sign a transaction via MetaMask
      // Using WalletConnect or deep linking
      
      const txData = {
        from: this.address,
        to: toAddress,
        value: amountEth,
        timestamp: Date.now(),
      };

      // Open MetaMask with transaction request
      const metamaskUrl = `metamask://send?address=${toAddress}&value=${amountEth}`;
      
      const canOpen = await Linking.canOpenURL(metamaskUrl);
      if (canOpen) {
        await Linking.openURL(metamaskUrl);
      }

      // For demo, simulate transaction hash
      const txHash = '0x' + Array.from({ length: 64 }, () => 
        '0123456789abcdef'[Math.floor(Math.random() * 16)]
      ).join('');

      return {
        success: true,
        transactionHash: txHash,
        from: this.address,
        to: toAddress,
        amount: amountEth,
      };
    } catch (error) {
      console.error('Error sending transaction:', error);
      throw error;
    }
  }

  // Sign a message
  async signMessage(message) {
    if (!this.isConnected || !this.address) {
      throw new Error('Wallet not connected');
    }

    try {
      // In production, this would request a signature from MetaMask
      // For demo, we'll return a simulated signature
      
      const signature = '0x' + Array.from({ length: 130 }, () => 
        '0123456789abcdef'[Math.floor(Math.random() * 16)]
      ).join('');

      return {
        success: true,
        signature,
        message,
        address: this.address,
      };
    } catch (error) {
      console.error('Error signing message:', error);
      throw error;
    }
  }

  // Format address for display
  formatAddress(address) {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }
}

// Export singleton instance
export const walletService = new WalletService();
export default walletService;
