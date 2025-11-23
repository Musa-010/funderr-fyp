# Quick Test Guide - Sepolia Network Validation

## What Was Changed

Your `UserInterface.js` now has **3 security layers** that prevent accidental use of real ETH:

### 1️⃣ Connection Layer (connectWallet function)
- ✅ Auto-detects if you're on the wrong network
- ✅ Automatically switches to Sepolia
- ✅ Adds Sepolia to MetaMask if missing
- ✅ Verifies you're on Sepolia before connecting

### 2️⃣ Monitoring Layer (Event Listeners)
- ✅ Watches for manual network switches
- ✅ Auto-switches back to Sepolia if you manually change it
- ✅ Updates app UI with network status

### 3️⃣ Transaction Layer (handleDonate)
- ✅ Double-checks you're on Sepolia before sending ETH
- ✅ Blocks donation if wrong network

---

## How to Test

### Test 1: Connect on Mainnet → Auto-Switch to Sepolia

**Setup:**
- Open MetaMask
- Switch to "Ethereum Mainnet"
- Open Funderr app in browser

**Test Steps:**
1. Click "Connect Wallet" button
2. Approve connection in MetaMask popup

**Expected Result:**
- ✅ MetaMask shows popup: "Allow site to switch to Sepolia?"
- ✅ You confirm
- ✅ MetaMask automatically switches to "Sepolia"
- ✅ App shows: "✅ Wallet connected to Sepolia!"
- ✅ Console shows all the ✅ green checkmarks

**Console Output (open DevTools with F12):**
```
🔐 Attempting wallet connection...
✅ Accounts approved: [0x...]
✅ BrowserProvider created
ℹ️ Current network: mainnet chainId: 1n
⚠️ Not on Sepolia! Current chainId: 1n
Attempting to switch to Sepolia...
✅ Switched to Sepolia
✅ Signer obtained: 0x...
✅ Final network verification: sepolia chainId: 11155111n
✅ Wallet connection complete
✅ Wallet connected to Sepolia!
```

### Test 2: Connect Already on Sepolia

**Setup:**
- Open MetaMask
- Already on "Sepolia" (or manually switch to it)
- Refresh Funderr app if it was open

**Test Steps:**
1. Click "Connect Wallet"
2. Approve connection in MetaMask popup

**Expected Result:**
- ✅ No extra popups needed
- ✅ App immediately shows: "✅ Wallet connected to Sepolia!"
- ✅ Console shows it detected Sepolia right away

### Test 3: Manual Network Switch (Security Test)

**Setup:**
- Already connected to Funderr on Sepolia (from Test 1 or 2)
- Look at the message bar (should say "Wallet connected to Sepolia")

**Test Steps:**
1. Go to MetaMask
2. Click network selector at top (shows "Sepolia")
3. Select "Ethereum Mainnet"
4. Return to Funderr app tab

**Expected Result:**
- ✅ Message changes to: "⚠️ Wrong network! You are on chain 1. Please switch to Sepolia (11155111)."
- ✅ App attempts auto-switch
- ✅ MetaMask popup asks to switch back to Sepolia
- ✅ You confirm
- ✅ Message changes back to: "✅ Connected to Sepolia testnet"

**Console Output:**
```
🔄 Chain changed to: 0x1
⚠️ Network changed away from Sepolia! New chainId: 1
✅ Auto-switched back to Sepolia
✅ Back on Sepolia network
```

### Test 4: Try Donation on Mainnet (Security Test)

**Setup:**
- Wallet connected and on Sepolia
- Have a campaign to donate to
- Enter an amount (e.g., 0.1 ETH)

**Test Steps:**
1. Manually switch MetaMask to "Ethereum Mainnet" (don't let auto-switch happen)
2. Quickly click "Donate" button before auto-switch

**Expected Result:**
- ✅ Error popup: "Wrong Network - Please switch to Sepolia testnet. You are on chain 1."
- ✅ Message shows: "❌ Wrong network! Please switch to Sepolia."
- ✅ **Transaction DOES NOT go through**
- ✅ Your wallet is safe!

**Console Output:**
```
⚠️ Not on Sepolia! Current chainId: 1
```

### Test 5: Successful Donation on Sepolia

**Setup:**
- Wallet connected on Sepolia
- Have SepoliaETH in your wallet (get from https://sepoliafaucet.com if needed)
- Campaign to donate to
- Enter donation amount

**Test Steps:**
1. Click "Donate" button
2. Confirm transaction in MetaMask popup

**Expected Result:**
- ✅ Message shows: "Processing blockchain donation..."
- ✅ MetaMask popup shows transaction details with Sepolia
- ✅ After confirmation, message shows: "Donation sent! Tx: 0x..."
- ✅ Console shows transaction hash

**Console Output:**
```
Processing blockchain donation...
✅ Signer obtained: 0x...
Blockchain donation completed: 0x...
Donation sent! Tx: 0x...
```

---

## Important Symbols

These symbols appear in the console and messages:

| Symbol | Meaning |
|--------|---------|
| ✅ | Success - everything OK |
| ❌ | Error - something failed |
| ⚠️ | Warning - attention needed |
| ℹ️ | Information - status update |
| 🔐 | Security/wallet related |
| 👤 | Account/wallet address |
| 🔄 | Network changed |
| 🧹 | Cleanup |

---

## Troubleshooting

### Problem: "Sepolia not found" error

**What it means:** Your MetaMask doesn't have Sepolia configured yet

**Solution:** 
- ✅ The app will automatically add it for you
- Watch for MetaMask popup: "Allow Funderr to add Sepolia network?"
- Click "Approve"
- App will continue

### Problem: Connection succeeded but message says "Wrong network"

**What it means:** Network state didn't sync properly

**Solution:**
1. Refresh the page (Cmd+R or Ctrl+R)
2. Click "Connect Wallet" again
3. If still failing: Manually check MetaMask shows "Sepolia"

### Problem: Donation started but wallet rejected

**What it means:** You rejected the MetaMask popup, or network switched

**Solution:**
1. Make sure you're still on Sepolia in MetaMask
2. Click "Donate" again
3. Approve the MetaMask transaction popup this time

### Problem: No message appearing in app

**What it means:** Message state might not be updating in your UI

**Solution:**
1. Check browser console (F12) for error messages
2. Make sure the message display component is in UserInterface.js
3. Look for console logs to see if operations completed

---

## Console Viewing (for Developers)

To see all the detailed logs:

1. **On Desktop Web (localhost:19006):**
   - Press `F12` or `Ctrl+Shift+I`
   - Click "Console" tab
   - Look for messages with emoji

2. **To Find Messages:**
   - 🔐 = connectWallet operations
   - 🔄 = Network change events
   - 👤 = Account change events
   - 💰 = Donation operations

---

## When Everything Works ✅

You'll know it's working when:

1. ✅ You connect wallet → No errors, wallet address shows
2. ✅ Message shows: "✅ Wallet connected to Sepolia!"
3. ✅ You attempt network switch → Auto-switches back with warning
4. ✅ You donate → Transaction goes to Sepolia (testnet)
5. ✅ Console shows all green checkmarks ✅

---

## Important Notes

⚠️ **Remember:**
- You need **SepoliaETH** (testnet ETH) to pay gas fees
- Get free testnet ETH from: https://sepoliafaucet.com
- Your MetaMask must have enough balance for gas (usually 0.001 ETH)
- All transactions are on **Sepolia testnet only** - no real money is used

✅ **You're Protected:**
- If you try to switch to mainnet manually → auto-switch back
- If you try to donate on mainnet → transaction blocked
- Your real ETH is never at risk with this setup!

---

## Quick Reference

**Sepolia Chain Details:**
- Chain ID: `11155111`
- Hex: `0xaa36a7`
- Network: Ethereum Sepolia (testnet)
- RPC: `https://eth-sepolia.g.alchemy.com/v2/JKr_0zzfptD4Ie6et6JPg`
- Explorer: https://sepolia.etherscan.io
- Faucet: https://sepoliafaucet.com

**Contract Details:**
- Address: `0x13f57b9AD14Ec25bBc162F5Ff6ed688EEDB515b1`
- Network: Sepolia
- Language: Solidity 0.8.20

---

## Need Help?

If tests fail:

1. **Check MetaMask:**
   - Is it installed and unlocked?
   - Do you have some SepoliaETH? (get from faucet)
   - Is account connected to this website?

2. **Check Console (F12):**
   - Look for error messages
   - Copy any ❌ error logs
   - Note the exact error message

3. **Try Refresh:**
   - Page refresh (Cmd+R / Ctrl+R)
   - MetaMask refresh
   - Browser cache clear if stuck

4. **Verify Network:**
   - MetaMask should show "Sepolia" in network selector
   - Check explorer: https://sepolia.etherscan.io
   - Try checking your address on Sepolia explorer

---

Good luck testing! 🚀 Everything is now protected against mainnet ETH loss.
