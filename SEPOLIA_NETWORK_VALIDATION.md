# Sepolia Network Validation Implementation

## Overview

This document explains the Sepolia network validation and enforcement mechanisms implemented in the Funderr blockchain integration to prevent accidental use of mainnet ETH.

## Problem Statement

Previously, MetaMask would connect to the Ethereum mainnet by default, which could result in:
- **Real ETH loss**: Users would accidentally send real ETH instead of testnet ETH
- **Gas fees**: Transactions would incur real gas costs on mainnet
- **Wrong network**: Campaign creation and donations would occur on the wrong blockchain

## Solution: Automated Sepolia Enforcement

The solution implements **three layers** of Sepolia network validation:

### Layer 1: Connection-Time Validation

**File**: `src/screens/UserInterface.js` → `connectWallet()` function (lines 693-791)

When a user connects their MetaMask wallet:

1. **Get Current Network**
   ```javascript
   const network = await provider.getNetwork();
   ```
   - Queries the current chain ID from the provider
   - Compares against Sepolia's chain ID: `11155111n`

2. **Automatic Network Switching**
   - If **not on Sepolia**, attempts to switch:
   ```javascript
   await window.ethereum.request({
     method: 'wallet_switchEthereumChain',
     params: [{ chainId: '0xaa36a7' }], // 11155111 in hex
   });
   ```
   - This triggers a MetaMask popup asking the user to confirm the switch

3. **Network Addition Fallback**
   - If Sepolia isn't configured in MetaMask (error code 4902):
   ```javascript
   await window.ethereum.request({
     method: 'wallet_addEthereumChain',
     params: [{
       chainId: '0xaa36a7',
       chainName: 'Sepolia',
       rpcUrls: ['https://eth-sepolia.g.alchemy.com/v2/JKr_0zzfptD4Ie6et6JPg'],
       nativeCurrency: { name: 'Ethereum', symbol: 'ETH', decimals: 18 },
       blockExplorerUrls: ['https://sepolia.etherscan.io'],
     }],
   });
   ```
   - Automatically adds Sepolia to MetaMask and switches to it

4. **Final Verification**
   ```javascript
   const finalNetwork = await provider.getNetwork();
   if (finalNetwork.chainId !== 11155111n) {
     Alert.alert('Wrong Network', 'Please make sure you are on Sepolia testnet.');
     return;
   }
   ```
   - Ensures wallet is actually on Sepolia before confirming connection

**Console Output** (for debugging):
```
🔐 Attempting wallet connection...
✅ Accounts approved: [0x...]
✅ BrowserProvider created
ℹ️ Current network: sepolia chainId: 11155111n
✅ Signer obtained: 0x...
✅ Final network verification: sepolia chainId: 11155111n
✅ Wallet connection complete
✅ Wallet connected to Sepolia!
```

### Layer 2: Real-Time Network Monitoring

**File**: `src/screens/UserInterface.js` → Network Event Listeners (lines 825-880)

Once connected, a `useEffect` hook monitors network/account changes:

1. **Chain Change Listener**
   ```javascript
   window.ethereum.on('chainChanged', handleChainChanged);
   ```
   - Fires whenever user switches networks in MetaMask
   - If not on Sepolia:
     - Shows warning: `"⚠️ Wrong network! You are on chain X. Please switch to Sepolia (11155111)."`
     - Attempts auto-switch back to Sepolia
   - If back on Sepolia: Shows success message

2. **Account Change Listener**
   ```javascript
   window.ethereum.on('accountsChanged', handleAccountsChanged);
   ```
   - Fires when user switches MetaMask accounts or disconnects
   - Updates wallet address and shows appropriate message

**Console Output**:
```
✅ Network and account listeners attached
🔄 Chain changed to: 0xaa36a7
✅ Back on Sepolia network
👤 Accounts changed: [0x...]
✅ Switched to account: 0x...12ab
```

### Layer 3: Transaction-Time Validation

**File**: `src/screens/UserInterface.js` → `handleDonate()` function (lines 544-558)

Before executing a donation transaction:

```javascript
// Verify wallet is on Sepolia before attempting donation
const network = await ethersProvider?.getNetwork();
if (network && network.chainId !== 11155111n) {
  console.warn("⚠️ Not on Sepolia! Current chainId:", network.chainId);
  Alert.alert('Wrong Network', `Please switch to Sepolia testnet. You are on chain ${network.chainId}.`);
  setMessage(`❌ Wrong network! Please switch to Sepolia.`);
  setMessageType('error');
  return;
}
```

- Double-checks network before sending any ETH
- Prevents transactions even if somehow wallet is on wrong network
- Shows clear error message and user feedback

## Sepolia Network Details

| Property | Value |
|----------|-------|
| **Chain ID** | `11155111` (hex: `0xaa36a7`) |
| **Network Name** | Sepolia (testnet) |
| **Currency** | SepoliaETH (testnet ETH, worthless) |
| **RPC Endpoint** | `https://eth-sepolia.g.alchemy.com/v2/JKr_0zzfptD4Ie6et6JPg` |
| **Block Explorer** | `https://sepolia.etherscan.io` |
| **Faucet** | https://sepoliafaucet.com (get free testnet ETH) |

## Smart Contract Information

| Detail | Value |
|--------|-------|
| **Contract Address** | `0x13f57b9AD14Ec25bBc162F5Ff6ed688EEDB515b1` |
| **Network** | Sepolia |
| **Language** | Solidity ^0.8.20 |
| **File** | `src/blockchain/contracts/Funderr.sol` |

## Configuration

**Environment Variables** (`.env` file):
```bash
EXPO_PUBLIC_RPC=https://eth-sepolia.g.alchemy.com/v2/JKr_0zzfptD4Ie6et6JPg
EXPO_PUBLIC_CONTRACT_ADDRESS=0x13f57b9AD14Ec25bBc162F5Ff6ed688EEDB515b1
```

## Testing Network Validation

### Test Case 1: Initial Connection (Not on Sepolia)

1. Start MetaMask on **Ethereum Mainnet**
2. Go to Funderr app
3. Click "Connect Wallet"
4. **Expected behavior**:
   - App detects mainnet (chain ID: 1)
   - MetaMask popup appears: "Allow Funderr to switch to Sepolia?"
   - User confirms
   - App connects and shows: "✅ Wallet connected to Sepolia!"

### Test Case 2: Initial Connection (Already on Sepolia)

1. Start MetaMask already on **Sepolia**
2. Go to Funderr app
3. Click "Connect Wallet"
4. **Expected behavior**:
   - App detects Sepolia immediately
   - No popup needed
   - App connects and shows: "✅ Wallet connected to Sepolia!"

### Test Case 3: User Switches Networks After Connection

1. Connect wallet to Sepolia (successful)
2. In MetaMask, manually switch to **Ethereum Mainnet**
3. **Expected behavior**:
   - Warning appears: "⚠️ Wrong network! You are on chain 1. Please switch to Sepolia (11155111)."
   - App attempts auto-switch
   - MetaMask popup appears
   - Network switches back to Sepolia

### Test Case 4: Donation Network Validation

1. Connect wallet to Sepolia
2. Somehow switch to mainnet (or simulate)
3. Try to donate
4. **Expected behavior**:
   - Error popup: "Wrong Network - Please switch to Sepolia testnet. You are on chain 1."
   - Message shows: "❌ Wrong network! Please switch to Sepolia."
   - Transaction **does not execute**

## Debugging

### Enable Verbose Logging

All network validation includes detailed console logs:

```javascript
console.log("🔐 Attempting wallet connection...");
console.log("✅ Accounts approved:", accounts);
console.log("ℹ️ Current network:", network.name, "chainId:", network.chainId);
console.warn("⚠️ Not on Sepolia! Current chainId:", network.chainId);
console.log("✅ Switched to Sepolia");
```

**To view logs**:
1. Open browser DevTools (F12)
2. Go to Console tab
3. Look for messages with emoji prefixes:
   - 🔐 = Security/wallet operations
   - ✅ = Success
   - ❌ = Error
   - ⚠️ = Warning
   - ℹ️ = Information
   - 👤 = Account changes
   - 🔄 = Network changes
   - 🧹 = Cleanup

### Common Issues

**Issue**: MetaMask shows "Sepolia" but console shows different chain ID
- **Cause**: MetaMask UI vs provider state mismatch
- **Fix**: Refresh page and reconnect wallet

**Issue**: Wallet connects but donation fails
- **Cause**: Network switched after connection
- **Fix**: Check Network Listeners are attached (see console)

**Issue**: "Sepolia not found" error on first connect
- **Cause**: MetaMask doesn't have Sepolia configured
- **Fix**: App automatically adds it - check MetaMask popup

## Code Changes Summary

### Files Modified

1. **`src/screens/UserInterface.js`**
   - Enhanced `connectWallet()` function (lines 693-791)
     - Added chain ID validation
     - Added automatic network switching
     - Added network addition fallback
     - Added final verification
   
   - Added network event listeners in `useEffect` (lines 825-880)
     - Chain change listener
     - Account change listener
     - Proper cleanup on unmount
   
   - Enhanced `handleDonate()` function (lines 544-558)
     - Added pre-transaction network validation
     - Clear error handling if wrong network

### Functions Added/Enhanced

| Function | Lines | Changes |
|----------|-------|---------|
| `connectWallet()` | 693-791 | Complete rewrite with network validation |
| `Network Event Listeners` (new) | 825-880 | New useEffect hook for monitoring |
| `handleDonate()` | 544-558 | Added network check before transaction |

## Security Implications

✅ **Protected Against**:
- Accidental mainnet transactions using real ETH
- Users losing money due to wrong network
- Gas fee surprises from expensive mainnet
- Incomplete campaigns on wrong blockchain

⚠️ **Still Requires User Awareness**:
- Users must confirm MetaMask popups
- Users must not manually switch networks after connection
- Users should check if they have SepoliaETH for gas (see faucet link)

## Future Enhancements

Potential improvements for future versions:

1. **Network Indicator UI**
   - Show persistent badge: "🟢 Sepolia Connected"
   - Color change if network changes

2. **Automatic Gas Estimation**
   - Show estimated gas in SepoliaETH
   - Warn if gas is high

3. **Faucet Integration**
   - Provide easy access to Sepolia faucet if balance is low
   - "Need testnet ETH?" button

4. **Transaction History**
   - Track all Sepolia transactions
   - Show in-app history of donations

5. **Network Status Dashboard**
   - Show Sepolia network health
   - Display current gas prices

## References

- [Sepolia Testnet Info](https://sepolia.dev/)
- [MetaMask ChainID Reference](https://chainid.network/chains.json)
- [Ethers.js Provider Documentation](https://docs.ethers.org/v6/api/providers/)
- [Sepolia Faucet](https://sepoliafaucet.com)
- [Sepolia Block Explorer](https://sepolia.etherscan.io)

## Summary

The three-layer Sepolia validation system ensures:

1. ✅ **At connection**: Wallet automatically switches to Sepolia
2. ✅ **During use**: Real-time monitoring prevents network switching
3. ✅ **At transaction**: Final check prevents wrong-network transactions

This provides **strong protection** against accidental mainnet ETH loss while maintaining good user experience through automation and clear error messages.
