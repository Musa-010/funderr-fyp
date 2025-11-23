# Code Snippets - Sepolia Network Validation

This document contains all the code snippets for reference, testing, and future modifications.

---

## 1. Enhanced connectWallet() Function

**Location:** `src/screens/UserInterface.js` (lines 701-798)

```javascript
const connectWallet = async () => {
  // Web - injected provider (MetaMask)
  if (typeof window !== 'undefined' && window.ethereum) {
    try {
      console.log("🔐 Attempting wallet connection...");
      
      // Request accounts
      const accounts = await window.ethereum.request({ 
        method: 'eth_requestAccounts' 
      });
      
      if (accounts && accounts.length > 0) {
        console.log("✅ Accounts approved:", accounts);
        
        // Create provider and get signer
        const provider = new ethers.BrowserProvider(window.ethereum);
        console.log("✅ BrowserProvider created");
        
        // Get current network
        const network = await provider.getNetwork();
        console.log("ℹ️ Current network:", network.name, "chainId:", network.chainId);
        
        // Check if on Sepolia (chainId: 11155111)
        if (network.chainId !== 11155111n) {
          console.warn("⚠️ Not on Sepolia! Current chainId:", network.chainId);
          console.log("Attempting to switch to Sepolia...");
          
          try {
            // Try to switch to Sepolia
            await window.ethereum.request({
              method: 'wallet_switchEthereumChain',
              params: [{ chainId: '0xaa36a7' }], // 11155111 in hex
            });
            console.log("✅ Switched to Sepolia");
          } catch (switchError) {
            // If chain doesn't exist, add it
            if (switchError.code === 4902) {
              console.log("⚠️ Sepolia not found in MetaMask. Adding it...");
              try {
                await window.ethereum.request({
                  method: 'wallet_addEthereumChain',
                  params: [{
                    chainId: '0xaa36a7',
                    chainName: 'Sepolia',
                    rpcUrls: ['https://eth-sepolia.g.alchemy.com/v2/JKr_0zzfptD4Ie6et6JPg'],
                    nativeCurrency: {
                      name: 'Ethereum',
                      symbol: 'ETH',
                      decimals: 18,
                    },
                    blockExplorerUrls: ['https://sepolia.etherscan.io'],
                  }],
                });
                console.log("✅ Sepolia network added and switched");
              } catch (addError) {
                console.error("❌ Failed to add Sepolia:", addError);
                Alert.alert('Setup Failed', 'Could not add Sepolia network. Please add it manually in MetaMask settings.');
                return;
              }
            } else {
              console.error("❌ Failed to switch to Sepolia:", switchError);
              Alert.alert('Network Switch Failed', 'Please switch to Sepolia testnet manually in MetaMask. Error: ' + switchError.message);
              return;
            }
          }
        }
        
        // Get signer after network is confirmed
        const signer = await provider.getSigner();
        console.log("✅ Signer obtained:", signer.address);
        
        // Verify we're on Sepolia one more time
        const finalNetwork = await provider.getNetwork();
        console.log("✅ Final network verification:", finalNetwork.name, "chainId:", finalNetwork.chainId);
        
        if (finalNetwork.chainId !== 11155111n) {
          console.error("❌ Still not on Sepolia after switch attempt");
          Alert.alert('Wrong Network', 'Please make sure you are on Sepolia testnet. Current chainId: ' + finalNetwork.chainId);
          return;
        }
        
        setEthersProvider(provider);
        setEthersSigner(signer);
        setWalletConnected(true);
        setWalletAddress(accounts[0]);
        setWalletProviderType('injected');
        setWalletModalOpen(false);
        setMessage('✅ Wallet connected to Sepolia!');
        setMessageType('success');
        
        console.log("✅ Wallet connection complete");
        return;
      }
    } catch (e) {
      console.error('❌ Wallet connection error:', e);
      
      if (e.code === 4001) {
        Alert.alert('Connection Rejected', 'You rejected the connection request');
      } else {
        Alert.alert('Wallet Connection Failed', `Error: ${e.message}`);
      }
      return;
    }
  }

  // Mobile or no injected provider - show guidance
  Alert.alert('No Web3 Wallet Detected', 'Please install MetaMask (desktop) or connect using WalletConnect (mobile)');
};
```

---

## 2. Network Event Listeners (useEffect Hook)

**Location:** `src/screens/UserInterface.js` (lines 833-889)

```javascript
// Setup network and account change listeners
useEffect(() => {
  if (typeof window === 'undefined' || !window.ethereum) {
    return;
  }

  // Listen for network/chain changes
  const handleChainChanged = async (chainId) => {
    console.log("🔄 Chain changed to:", chainId);
    const chainIdDecimal = parseInt(chainId, 16);
    
    if (chainIdDecimal !== 11155111) {
      console.warn("⚠️ Network changed away from Sepolia! New chainId:", chainIdDecimal);
      setMessage(`⚠️ Wrong network! You are on chain ${chainIdDecimal}. Please switch to Sepolia (11155111).`);
      setMessageType('warning');
      
      // Try to auto-switch back to Sepolia
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xaa36a7' }], // Sepolia
        });
        console.log("✅ Auto-switched back to Sepolia");
      } catch (e) {
        console.error("❌ Failed to auto-switch to Sepolia:", e);
      }
    } else {
      console.log("✅ Back on Sepolia network");
      setMessage("✅ Connected to Sepolia testnet");
      setMessageType('success');
    }
  };

  // Listen for account changes
  const handleAccountsChanged = (accounts) => {
    console.log("👤 Accounts changed:", accounts);
    
    if (accounts.length === 0) {
      console.warn("⚠️ Wallet disconnected");
      setWalletConnected(false);
      setWalletAddress(null);
      setMessage("⚠️ Wallet disconnected");
      setMessageType('warning');
    } else if (accounts[0] !== walletAddress) {
      console.log("✅ Account switched to:", accounts[0]);
      setWalletAddress(accounts[0]);
      setMessage(`✅ Switched to account: ${accounts[0].substring(0, 6)}...${accounts[0].substring(38)}`);
      setMessageType('success');
    }
  };

  // Add listeners
  window.ethereum.on('chainChanged', handleChainChanged);
  window.ethereum.on('accountsChanged', handleAccountsChanged);

  console.log("✅ Network and account listeners attached");

  // Cleanup listeners on unmount
  return () => {
    if (window.ethereum) {
      window.ethereum.removeListener('chainChanged', handleChainChanged);
      window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      console.log("🧹 Network and account listeners removed");
    }
  };
}, [walletAddress]);
```

---

## 3. Enhanced handleDonate() Network Validation

**Location:** `src/screens/UserInterface.js` (lines 552-560)

```javascript
// Try blockchain donation first (if wallet connected)
let blockchainTxHash = null;
if (typeof window !== 'undefined' && window.ethereum && walletConnected && ethersSigner) {
  try {
    // Verify wallet is on Sepolia before attempting donation
    const network = await ethersProvider?.getNetwork();
    if (network && network.chainId !== 11155111n) {
      console.warn("⚠️ Not on Sepolia! Current chainId:", network.chainId);
      Alert.alert('Wrong Network', `Please switch to Sepolia testnet. You are on chain ${network.chainId}.`);
      setMessage(`❌ Wrong network! Please switch to Sepolia.`);
      setMessageType('error');
      return;
    }

    setMessage('Processing blockchain donation...');
    setMessageType('info');
    
    // Convert campaignId to number if it's a string
    const campaignNumber = typeof campaignId === 'string' ? parseInt(campaignId) : campaignId;
    const tx = await donate(ethersSigner, campaignNumber, amt);
    blockchainTxHash = tx?.transactionHash || 'pending';
    
    console.log('Blockchain donation completed:', blockchainTxHash);
    setMessage(`Donation sent! Tx: ${blockchainTxHash?.substring(0, 10)}...`);
    setMessageType('success');
```

---

## 4. Chain ID Constants

```javascript
// Sepolia Network Configuration
const SEPOLIA_CONFIG = {
  chainId: '0xaa36a7',           // Hex format for RPC calls
  chainIdDecimal: 11155111,       // Decimal format for comparisons
  chainName: 'Sepolia',
  rpc: 'https://eth-sepolia.g.alchemy.com/v2/JKr_0zzfptD4Ie6et6JPg',
  blockExplorer: 'https://sepolia.etherscan.io',
  nativeCurrency: {
    name: 'Ethereum',
    symbol: 'ETH',
    decimals: 18,
  },
};

// Common Network Chain IDs
const NETWORKS = {
  MAINNET: 1,           // 0x1
  SEPOLIA: 11155111,    // 0xaa36a7
  GOERLI: 5,            // 0x5
  POLYGON: 137,         // 0x89
  MUMBAI: 80001,        // 0x13881
};
```

---

## 5. Network Validation Helper Function

This can be added to a utilities file for reuse:

```javascript
// utils/networkValidation.js

/**
 * Validate if wallet is on Sepolia network
 * @param {ethers.BrowserProvider} provider - The ethers provider
 * @returns {Promise<boolean>} - True if on Sepolia, false otherwise
 */
export const isSepolia = async (provider) => {
  try {
    const network = await provider.getNetwork();
    return network.chainId === 11155111n;
  } catch (e) {
    console.error("Failed to check network:", e);
    return false;
  }
};

/**
 * Switch to Sepolia network
 * @param {Object} ethereum - window.ethereum object
 * @returns {Promise<boolean>} - True if successful, false otherwise
 */
export const switchToSepolia = async (ethereum) => {
  try {
    await ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: '0xaa36a7' }],
    });
    console.log("✅ Switched to Sepolia");
    return true;
  } catch (switchError) {
    if (switchError.code === 4902) {
      // Chain not found, try to add it
      try {
        await ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: '0xaa36a7',
            chainName: 'Sepolia',
            rpcUrls: ['https://eth-sepolia.g.alchemy.com/v2/JKr_0zzfptD4Ie6et6JPg'],
            nativeCurrency: {
              name: 'Ethereum',
              symbol: 'ETH',
              decimals: 18,
            },
            blockExplorerUrls: ['https://sepolia.etherscan.io'],
          }],
        });
        console.log("✅ Added and switched to Sepolia");
        return true;
      } catch (addError) {
        console.error("Failed to add Sepolia:", addError);
        return false;
      }
    } else {
      console.error("Failed to switch to Sepolia:", switchError);
      return false;
    }
  }
};

/**
 * Enforce Sepolia network - switches if needed
 * @param {ethers.BrowserProvider} provider - The ethers provider
 * @param {Object} ethereum - window.ethereum object
 * @returns {Promise<boolean>} - True if on Sepolia, false otherwise
 */
export const enforceSepolia = async (provider, ethereum) => {
  const onSepolia = await isSepolia(provider);
  if (!onSepolia) {
    return await switchToSepolia(ethereum);
  }
  return true;
};
```

Usage:
```javascript
// Check if on Sepolia
const onSepolia = await isSepolia(ethersProvider);

// Switch to Sepolia
const switched = await switchToSepolia(window.ethereum);

// Enforce Sepolia (check and switch if needed)
const result = await enforceSepolia(ethersProvider, window.ethereum);
```

---

## 6. Message Display Component

Add this to your UI to show network status:

```javascript
// In UserInterface.js render section

{message && (
  <View style={[
    styles.messageContainer,
    messageType === 'success' && styles.messageSuccess,
    messageType === 'error' && styles.messageError,
    messageType === 'warning' && styles.messageWarning,
    messageType === 'info' && styles.messageInfo,
  ]}>
    <Text style={styles.messageText}>{message}</Text>
  </View>
)}
```

Styles:
```javascript
// Add to StyleSheet.create({...})

messageContainer: {
  marginVertical: 10,
  paddingHorizontal: 16,
  paddingVertical: 12,
  borderRadius: 8,
  marginHorizontal: 10,
},
messageSuccess: {
  backgroundColor: '#d4edda',
  borderLeftColor: '#28a745',
  borderLeftWidth: 4,
},
messageError: {
  backgroundColor: '#f8d7da',
  borderLeftColor: '#dc3545',
  borderLeftWidth: 4,
},
messageWarning: {
  backgroundColor: '#fff3cd',
  borderLeftColor: '#ffc107',
  borderLeftWidth: 4,
},
messageInfo: {
  backgroundColor: '#d1ecf1',
  borderLeftColor: '#17a2b8',
  borderLeftWidth: 4,
},
messageText: {
  fontSize: 14,
  fontWeight: '500',
  color: '#333',
},
```

---

## 7. Testing Code Snippets

### Test: Check Current Network in Console

```javascript
// Run in browser console on localhost:19006

// Get provider
const provider = new ethers.BrowserProvider(window.ethereum);

// Get network info
const network = await provider.getNetwork();
console.log("Network:", network);
console.log("Chain ID:", network.chainId);
console.log("On Sepolia?", network.chainId === 11155111n);
```

### Test: Manual Network Switch

```javascript
// Force switch to Mainnet (for testing)
await window.ethereum.request({
  method: 'wallet_switchEthereumChain',
  params: [{ chainId: '0x1' }], // Mainnet
});

// Force switch back to Sepolia
await window.ethereum.request({
  method: 'wallet_switchEthereumChain',
  params: [{ chainId: '0xaa36a7' }],
});
```

### Test: Trigger Event Listeners

```javascript
// Manually trigger chainChanged event (for testing)
window.ethereum.emit('chainChanged', '0x1');

// Manually trigger accountsChanged event
window.ethereum.emit('accountsChanged', ['0x...']);
```

---

## 8. Error Codes Reference

```javascript
/**
 * MetaMask Error Codes
 * https://docs.metamask.io/guide/ethereum-provider.html#errors
 */

const ERROR_CODES = {
  // User Rejected Request
  USER_REJECTED_REQUEST: 4001,
  // RPC request limit exceeded
  RATE_LIMITED: 429,
  // Action not supported
  NOT_SUPPORTED: 4900,
  // Chain not added to MetaMask
  CHAIN_NOT_FOUND: 4902,
  // Method not found
  METHOD_NOT_FOUND: -32601,
  // Invalid params
  INVALID_PARAMS: -32602,
  // Parse error
  PARSE_ERROR: -32700,
  // Invalid request
  INVALID_REQUEST: -32600,
  // Internal error
  INTERNAL_ERROR: -32603,
  // Server error
  SERVER_ERROR: -32000,
};

// Usage in error handling
try {
  await window.ethereum.request({...});
} catch (error) {
  switch (error.code) {
    case ERROR_CODES.USER_REJECTED_REQUEST:
      console.log("User rejected the request");
      break;
    case ERROR_CODES.CHAIN_NOT_FOUND:
      console.log("Chain not found, will add it");
      break;
    default:
      console.error("Unknown error:", error);
  }
}
```

---

## 9. Logging Best Practices

```javascript
// Use emoji prefixes for easy identification in console

// Security/Wallet operations
console.log("🔐 Attempting wallet connection...");
console.log("🔐 Checking wallet permissions...");

// Success
console.log("✅ Wallet connected successfully");
console.log("✅ Network switched to Sepolia");
console.log("✅ Transaction confirmed");

// Errors
console.error("❌ Failed to connect wallet");
console.error("❌ Network switch rejected");
console.error("❌ Transaction failed");

// Warnings
console.warn("⚠️ Not on Sepolia testnet");
console.warn("⚠️ Low gas balance");
console.warn("⚠️ Network mismatch detected");

// Information
console.log("ℹ️ Current network: sepolia chainId: 11155111");
console.log("ℹ️ Wallet address: 0x...");
console.log("ℹ️ Transaction pending...");

// Network events
console.log("🔄 Chain changed to: 0xaa36a7");
console.log("👤 Accounts changed: [0x...]");

// Cleanup
console.log("🧹 Listeners removed");
console.log("🧹 Wallet disconnected");
```

---

## 10. Configuration Environment Variables

### `.env` File (Root)

```bash
# Blockchain Configuration
EXPO_PUBLIC_RPC=https://eth-sepolia.g.alchemy.com/v2/JKr_0zzfptD4Ie6et6JPg
EXPO_PUBLIC_CONTRACT_ADDRESS=0x13f57b9AD14Ec25bBc162F5Ff6ed688EEDB515b1
EXPO_PUBLIC_NETWORK_NAME=Sepolia
EXPO_PUBLIC_NETWORK_CHAIN_ID=11155111
```

### Usage in Code

```javascript
// Accessing environment variables
const rpcUrl = process.env.EXPO_PUBLIC_RPC;
const contractAddress = process.env.EXPO_PUBLIC_CONTRACT_ADDRESS;
const chainId = parseInt(process.env.EXPO_PUBLIC_NETWORK_CHAIN_ID);
```

---

## 11. Complete Connect + Validate Pattern

This is the recommended pattern for connecting and validating:

```javascript
const connectAndValidate = async () => {
  try {
    // Step 1: Check MetaMask
    if (!window.ethereum) {
      Alert.alert('MetaMask not found');
      return false;
    }

    // Step 2: Request accounts
    const accounts = await window.ethereum.request({
      method: 'eth_requestAccounts'
    });
    if (!accounts.length) return false;

    // Step 3: Create provider
    const provider = new ethers.BrowserProvider(window.ethereum);

    // Step 4: Validate network
    const network = await provider.getNetwork();
    if (network.chainId !== 11155111n) {
      // Step 5: Switch network if needed
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xaa36a7' }],
        });
      } catch (e) {
        if (e.code === 4902) {
          // Step 6: Add network if missing
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: '0xaa36a7',
              chainName: 'Sepolia',
              rpcUrls: [process.env.EXPO_PUBLIC_RPC],
              nativeCurrency: { name: 'Ethereum', symbol: 'ETH', decimals: 18 },
              blockExplorerUrls: ['https://sepolia.etherscan.io'],
            }],
          });
        } else {
          throw e;
        }
      }
    }

    // Step 7: Get signer and verify final state
    const signer = await provider.getSigner();
    const finalNetwork = await provider.getNetwork();
    
    if (finalNetwork.chainId !== 11155111n) {
      throw new Error('Failed to switch to Sepolia');
    }

    // Step 8: Update state and return success
    setEthersProvider(provider);
    setEthersSigner(signer);
    setWalletConnected(true);
    setWalletAddress(accounts[0]);
    return true;

  } catch (error) {
    console.error('Connection failed:', error);
    Alert.alert('Connection Failed', error.message);
    return false;
  }
};
```

---

These code snippets provide everything needed for implementation, testing, and future maintenance of the Sepolia network validation system!
