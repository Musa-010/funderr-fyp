# Sepolia Network Validation - Flow Diagrams

## 1. Connection Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│ User Clicks "Connect Wallet"                                    │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
            ┌────────────────────────────┐
            │ window.ethereum exists?    │
            │ (MetaMask installed?)      │
            └────────┬───────────┬───────┘
                YES  │           │ NO
                     ▼           │
            ┌────────────────────┐
            │ Request Accounts   │
            │ eth_requestAccounts│
            └────────┬───────────┘
                     │
                     ▼
        ┌─────────────────────────────┐
        │ User Approves in MetaMask   │
        │ (Confirm/Reject popup)      │
        └────────┬───────────┬────────┘
            OK  │           │ REJECT
                ▼           │
    ┌───────────────────┐   │
    │ Create Provider   │   │
    │ BrowserProvider   │   │
    └────────┬──────────┘   │
             │              │
             ▼              ▼
    ┌──────────────────────┐  ┌───────────────┐
    │ Get Network Info     │  │ Show Error:   │
    │ provider.getNetwork()│  │ Connection    │
    └────────┬─────────────┘  │ Rejected      │
             │                └───────────────┘
             ▼
  ┌─────────────────────────────┐
  │ Check Chain ID              │
  │ Is chainId === 11155111? ◄──┼─ SEPOLIA CHAINID
  └────────┬────────────┬───────┘
      YES  │            │ NO
           ▼            ▼
    ┌─────────┐  ┌────────────────────┐
    │ Continue│  │ Try Switch Network │
    └────┬────┘  │ wallet_switchChain │
         │       └────────┬───────────┘
         │                │
         │     ┌──────────┴──────────┐
         │     │                     │
         │    YES                    NO (Error 4902)
         │     │                     │
         │     │            ┌────────▼──────────┐
         │     │            │ Add Sepolia       │
         │     │            │ wallet_addChain  │
         │     │            └────────┬──────────┘
         │     │                     │
         │     └─────────┬───────────┘
         │               │
         ▼               ▼
    ┌─────────────────────────────┐
    │ Final Network Verification  │
    │ Is chainId === 11155111?    │
    └────────┬────────────┬───────┘
        YES  │            │ NO
             ▼            ▼
    ┌────────────┐  ┌─────────────────┐
    │ Get Signer │  │ Show Error:     │
    │ Create UI  │  │ Still Wrong Net │
    │ ✅ Success │  │ ❌ Failed       │
    └────────────┘  └─────────────────┘
```

---

## 2. Network Monitoring Flow

```
┌──────────────────────────────────────────┐
│ Wallet Connected to Sepolia              │
│ Event Listeners Attached                 │
└────────────────────┬─────────────────────┘
                     │
          ┌──────────┴──────────┐
          │                     │
          ▼                     ▼
    ┌──────────────┐    ┌──────────────┐
    │ Listening:   │    │ Listening:   │
    │ chainChanged │    │ accountsChanged
    └──────┬───────┘    └──────┬───────┘
           │                   │
    [User switches]    [User changes account]
    [network manually] [or disconnects]
           │                   │
           ▼                   ▼
    ┌──────────────────────┐ ┌────────────┐
    │ Parse Hex Chain ID   │ │ Check if   │
    │ Convert to Decimal   │ │ accounts[] │
    └────────┬─────────────┘ │ is empty   │
             │               └────┬───────┘
             ▼                    │
    ┌──────────────────────┐     │
    │ Is 11155111?         │     ▼
    └────┬──────────┬──────┘ ┌─────────────┐
        YES         NO       │ Disconnect  │
         │          │        │ Update UI   │
         │          │        │ Show warning│
         │          ▼        └─────────────┘
         │   ┌──────────────────┐
         │   │ Show Warning:    │
         │   │ ⚠️ Wrong Network │
         │   └────────┬─────────┘
         │            │
         │            ▼
         │   ┌──────────────────────┐
         │   │ Auto-Switch Attempt  │
         │   │ wallet_switchChain   │
         │   └────────┬─────────────┘
         │            │
         │    ┌───────┴────────┐
         │    │                │
         │   SUCCESS        FAILED
         │    │                │
         ▼    ▼                ▼
    ┌─────────────┐    ┌──────────────┐
    │ Update UI:  │    │ Log Error    │
    │ ✅ Back on  │    │ Keep warning │
    │ Sepolia     │    │ Try manual   │
    └─────────────┘    └──────────────┘
```

---

## 3. Donation Transaction Flow

```
┌──────────────────────────────────────┐
│ User Clicks Donate Button            │
│ (Wallet Connected, Amount Entered)   │
└────────────┬──────────────────────────┘
             │
             ▼
    ┌─────────────────────┐
    │ Validate Amount     │
    │ Is positive number? │
    └────┬────────┬───────┘
        YES       NO
         │        │
         │        ▼
         │   ┌──────────────┐
         │   │ Show Error   │
         │   │ Invalid Amt  │
         │   └──────────────┘
         │
         ▼
    ┌──────────────────────┐
    │ Check Campaign Goal  │
    │ Enough raised yet?   │
    └────┬────────┬────────┘
        NO        YES
         │        │
         │        ▼
         │   ┌────────────────┐
         │   │ Show Error:    │
         │   │ Campaign Full  │
         │   └────────────────┘
         │
         ▼
    ┌──────────────────────┐
    │ Wallet Connected?    │
    └────┬────────┬────────┘
        YES       NO
         │        │
         ▼        ▼
    ┌──────────────────────┐  ┌─────────────┐
    │ ⚠️ CRITICAL CHECK:   │  │ Update DB   │
    │ Get Network          │  │ Backend only│
    │ chainId === ?        │  └─────────────┘
    └────┬────────┬────────┘
    YES (11155111)    NO
         │            │
         ▼            ▼
    ┌─────────┐  ┌────────────────┐
    │ Continue│  │ Show Error:    │
    │ to Tx   │  │ Wrong Network  │
    └────┬────┘  │ ❌ Blocked     │
         │       └────────────────┘
         ▼
    ┌──────────────────────┐
    │ Execute Donation Tx  │
    │ await donate()       │
    └────┬────────┬────────┘
       SUCCESS    FAILED
         │         │
         ▼         ▼
    ┌───────┐  ┌──────────┐
    │ ✅ TxHash
    │ Shown   │  │ Show Error
    │ Update  │  │ Try Again
    │ UI      │  └──────────┘
    └───────┘
```

---

## 4. Security Layers Visualization

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER ACTION                                   │
│              "Connect Wallet" or "Donate"                        │
└────────────────┬────────────────────────────────────────────────┘
                 │
    ╔════════════▼════════════╗
    ║  🔐 LAYER 1: CONNECT   ║
    ║     VALIDATION         ║
    ╠════════════════════════╣
    ║ ✅ Get current network ║
    ║ ✅ Check chain ID      ║
    ║ ✅ Auto-switch if wrong║
    ║ ✅ Add Sepolia if miss ║
    ║ ✅ Final verify        ║
    ║ → Wallet Connected     ║
    ╚════════════╦════════════╝
                 │
    ╔════════════▼════════════╗
    ║ 🔄 LAYER 2: RUNTIME    ║
    ║   MONITORING           ║
    ╠════════════════════════╣
    ║ 👁️ Watch chainChanged ║
    ║ 👁️ Watch accountsChanged
    ║ ✅ Detect manual switch║
    ║ ✅ Auto-correct        ║
    ║ ✅ Real-time status    ║
    ║ → Active Protection    ║
    ╚════════════╦════════════╝
                 │
    ╔════════════▼════════════╗
    ║ 💰 LAYER 3: TRANSACTION║
    ║   VALIDATION           ║
    ╠════════════════════════╣
    ║ ✅ Double-check network║
    ║ ✅ Verify chainId      ║
    ║ ✅ Block if wrong      ║
    ║ ✅ Clear error msg     ║
    ║ → Transaction Protected║
    ╚════════════╦════════════╝
                 │
    ┌────────────▼────────────┐
    │    SAFE ON SEPOLIA      │
    │  TESTNET ETH ONLY ✅    │
    │  REAL ETH PROTECTED ✅  │
    └─────────────────────────┘
```

---

## 5. Network State Machine

```
                    ┌──────────────────┐
                    │  DISCONNECTED    │
                    │  (Initial State) │
                    └────────┬─────────┘
                             │
                       User Connect
                             │
                             ▼
    ╔═══════════════════════════════════╗
    ║  CHECKING NETWORK                 ║
    ║  (Validating Chain ID)            ║
    ╚═════────┬──────────────────────────╝
              │
       ┌──────┴──────┐
       │             │
    Sepolia         Wrong
     Network        Network
       │             │
       ▼             ▼
    CONNECTED    AUTO-SWITCHING
       ▲            │
       │            ├─────→ Sepolia Found → CONNECTED
       │            │
       │            └─────→ Sepolia Not Found → ADDING
       │                                         │
       │                                         ▼
       │                                      CONNECTED
       │
       └─ [Network Monitoring Active] ◄─────┘


    WHILE IN CONNECTED STATE:
    ========================
    
    Manual Switch Detected
    │
    ▼
    ┌──────────────────┐
    │ WRONG_NETWORK    │
    │ (Warning shown)  │
    └────────┬─────────┘
             │
      AUTO-SWITCH ATTEMPT
             │
      ┌──────┴──────┐
      │             │
    SUCCESS      FAILED
      │             │
      ▼             ▼
    CONNECTED   WRONG_NETWORK
                 (retry needed)
```

---

## 6. Error Handling Tree

```
┌────────────────────────────────────────┐
│ Wallet Operation Initiated             │
└────────────────────┬───────────────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
        ▼                         ▼
    ┌─────────────┐      ┌──────────────────┐
    │ No MetaMask │      │ MetaMask Present │
    │ Installed?  │      │ Network Detected │
    └─────────────┘      └────────┬─────────┘
         │                        │
         ▼                   ┌────┴────┐
    ❌ ERROR:          Sepolia?    Other?
    "Install            │          │
    MetaMask"          YES         NO
                        │          │
                        ▼          ▼
                     ✅ OK    ┌──────────────┐
                             │ Can Switch?  │
                             └────┬─────┬───┘
                              YES │     │ NO
                                  ▼     ▼
                             ✅ SWITCH ❌ Cannot
                                       Switch
                                        │
                                   ┌────┴─────┐
                                   │           │
                                 Can Add?   Can't
                                   │         Add
                                  YES       │
                                   │        ▼
                                   ▼   ❌ ERROR:
                              ✅ ADD  "Manual
                                      Add
                                     Sepolia"
```

---

## 7. Timeline: User Journey

```
TIME   ACTION                          STATE                    CHAIN
───────────────────────────────────────────────────────────────────────
T=0    User Opens App                  Disconnected            Unknown

T=1    Clicks "Connect Wallet"         Connecting              Unknown
       MetaMask: Approve Connection    Waiting                 Unknown

T=2    User Approves Connection        Accounts Approved       Mainnet (1)
       App detects Mainnet            Checking Network        Mainnet (1)

T=3    Auto-switch triggered           Switching               Mainnet (1)
       MetaMask: Switch to Sepolia?    Waiting                 Mainnet (1)

T=4    User Approves Switch            Network Switching       Mainnet (1)
       → Sepolia                       In Progress             Sepolia (11155111)

T=5    Connected Successfully          Connected ✅            Sepolia (11155111)
       Message: "Wallet connected"     Active                  Sepolia (11155111)

T=6    User Enters Donation Amount     Ready to Donate         Sepolia (11155111)
       Clicks "Donate"                 Processing              Sepolia (11155111)

T=7    App Validates Network           Double-checking         Sepolia (11155111)
       ✅ On Sepolia                   OK to Proceed          Sepolia (11155111)

T=8    Execute Transaction             Sending to Chain        Sepolia (11155111)
       MetaMask: Confirm Transaction   Waiting                 Sepolia (11155111)

T=9    User Confirms Transaction       Transaction Sent        Sepolia (11155111)
       ✅ Donation Complete            Update UI               Sepolia (11155111)

        [Meanwhile, if user switches]
T=X    User Manually Switches Network  Network Changed         Mainnet (1)
       App Detects Change              Warning Shown           Mainnet (1)
       Auto-switches Back              Correcting              Mainnet (1)
       ✅ Back on Sepolia              Recovered               Sepolia (11155111)
```

---

## 8. Component Interaction Diagram

```
┌────────────────────────────────────────────────────────────┐
│                   UserInterface.js                          │
├────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────┐                   │
│  │ State Variables                     │                   │
│  ├─────────────────────────────────────┤                   │
│  │ • walletConnected                   │                   │
│  │ • walletAddress                     │                   │
│  │ • ethersProvider                    │                   │
│  │ • ethersSigner                      │                   │
│  │ • message (status)                  │                   │
│  │ • messageType (success/error/warning)
│  └──────┬──────────────────────────────┘                   │
│         │                                                   │
│  ┌──────▼────────────────────────────────┐                 │
│  │ connectWallet() Function              │                 │
│  ├──────────────────────────────────────┤                 │
│  │ 1. Request accounts                  │                 │
│  │ 2. Create BrowserProvider            │◄─────────┐      │
│  │ 3. Check network (chainId)           │          │      │
│  │ 4. Auto-switch if needed             │          │      │
│  │ 5. Get signer                        │          │      │
│  │ 6. Update state                      │          │      │
│  │ 7. Show success message              │          │      │
│  └──────┬──────────────────────────────┘          │      │
│         │                                          │      │
│         └─────────────────┬───────────────────────┘      │
│                           │                              │
│  ┌────────────────────────▼──────────────┐               │
│  │ Network Event Listeners (useEffect)   │               │
│  ├───────────────────────────────────────┤              │
│  │ • chainChanged listener               │              │
│  │   - Detects network switches          │              │
│  │   - Auto-switches back to Sepolia     │              │
│  │   - Updates message state             │              │
│  │                                       │              │
│  │ • accountsChanged listener            │              │
│  │   - Detects account changes           │              │
│  │   - Handles disconnects               │              │
│  │   - Updates wallet address            │              │
│  │                                       │              │
│  │ • Cleanup on unmount                  │              │
│  └───────────────────────────────────────┘              │
│                           │                              │
│         ┌─────────────────┼─────────────────┐            │
│         │                 │                 │            │
│  ┌──────▼──────────┐  ┌────▼──────────┐  ┌─▼────────┐   │
│  │handleDonate()   │  │disconnect()   │  │Message   │   │
│  │Function         │  │Function       │  │Display   │   │
│  ├─────────────────┤  ├───────────────┤  └──────────┘   │
│  │ 1. Validate amt │  │ Clear wallet  │                │
│  │ 2. Check network│  │ state         │                │
│  │ 3. Call donate()│  │               │                │
│  │ 4. Update UI    │  │               │                │
│  └─────────────────┘  └───────────────┘                │
│         │                                              │
│         └──────────┬──────────────────────────┐       │
│                    │                          │       │
│  ┌─────────────────▼──────────────┐          │       │
│  │ contract.js (Blockchain Module)│          │       │
│  ├────────────────────────────────┤          │       │
│  │ • donate(signer, campaignId)   │─────────┘       │
│  │ • createFund()                 │                 │
│  │ • withdraw()                   │                 │
│  │ • getContractWithSigner()      │                 │
│  └────────────────────────────────┘                 │
│                                                    │
└────────────────────────────────────────────────────┘
         │
         │ Uses
         │
    ┌────▼────────────────────────────┐
    │ ethers.js Library                │
    ├──────────────────────────────────┤
    │ • BrowserProvider                │
    │ • Contract                       │
    │ • Signer                         │
    │ • JsonRpcProvider                │
    └──────────────────────────────────┘
         │
         │ Connects to
         │
    ┌────▼────────────────────────────┐
    │ MetaMask Wallet                  │
    ├──────────────────────────────────┤
    │ • window.ethereum                │
    │ • Chain Switch RPC               │
    │ • Transaction Signing            │
    └──────────────────────────────────┘
         │
         │ On Network
         │
    ┌────▼──────────────────────────────┐
    │ Sepolia Testnet (Chain 11155111)   │
    ├───────────────────────────────────┤
    │ • Smart Contract Deployment       │
    │ • Transaction Execution           │
    │ • State Changes                   │
    └───────────────────────────────────┘
```

---

## 9. Security Guarantee Matrix

```
┌─────────────────────────────────────────────────────────────┐
│ SCENARIO vs PROTECTION LAYERS                               │
├─────────────────────────────────────────────────────────────┤
│                         Layer1  Layer2  Layer3  SAFE?       │
│                         (Conn) (Monitor)(Txn)               │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│ 1. User on Mainnet + Connect                                │
│    → Detected ✅  Auto-switch ✅         YES      ✅ SAFE  │
│                                                              │
│ 2. User on Mainnet + Tries to Donate                        │
│    → Blocked ✅                         YES      ✅ SAFE   │
│                                                              │
│ 3. Connected on Sepolia + Manually Switch                   │
│    → Detected ✅  Auto-corrected ✅      YES      ✅ SAFE  │
│                                                              │
│ 4. Connected + Switched + Tries Donate                      │
│    → Double-check ✅ Blocked ✅          YES      ✅ SAFE  │
│                                                              │
│ 5. User Rejects Network Switch popup                        │
│    → Connection blocked ✅               YES      ✅ SAFE  │
│                                                              │
│ 6. User on Sepolia + Valid Donation                         │
│    → Allowed ✅ Transaction sent ✅      YES      ✅ OK    │
│                                                              │
└─────────────────────────────────────────────────────────────┘

CONCLUSION: All paths either safe or explicitly blocked ✅
```

---

These diagrams show how the network validation works at every step to prevent accidental mainnet transactions!
