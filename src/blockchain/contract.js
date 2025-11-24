import { ethers } from "ethers";

// Lazy load ABI to avoid bundler issues
let abiPromise = null;
const loadABI = () => {
  if (!abiPromise) {
    abiPromise = (async () => {
      try {
        // Try to import the ABI JSON
        const abiModule = await import("../blockchain/artifacts/contracts/Funderr.sol/Funderr.json", { assert: { type: "json" } });
        return (abiModule.default || abiModule.abi || abiModule);
      } catch (e1) {
        try {
          // Fallback: try without assert
          const abiModule = await import("../blockchain/artifacts/contracts/Funderr.sol/Funderr.json");
          return (abiModule.default || abiModule.abi || abiModule);
        } catch (e2) {
          console.warn("Failed to load ABI from file, using minimal ABI", e1, e2);
          // Minimal ABI for basic functionality
          return [
            "function createCampaign(string memory _title, uint256 _goal, uint256 _durationDays) external",
            "function donate(uint256 _id) external payable",
            "function withdraw(uint256 _id) external",
            "function refund(uint256 _id) external",
            "function getCampaign(uint256 _id) external view returns (address, string, uint256, uint256, uint256, bool)",
            "function campaignCount() external view returns (uint256)"
          ];
        }
      }
    })();
  }
  return abiPromise;
};

// Initialize provider and contract lazily to avoid errors during module load
let provider = null;
let contract = null;
const contractAddress = process.env.EXPO_PUBLIC_CONTRACT_ADDRESS || "0x13f57b9AD14Ec25bBc162F5Ff6ed688EEDB515b1";
const rpcUrl = process.env.EXPO_PUBLIC_RPC || "https://eth-sepolia.g.alchemy.com/v2/JKr_0zzfptD4Ie6et6JPg";

// Initialize provider on first use
const initializeProvider = () => {
  if (!provider) {
    try {
      provider = new ethers.JsonRpcProvider(rpcUrl);
    } catch (error) {
      console.error("Failed to initialize provider:", error);
      throw error;
    }
  }
  return provider;
};

// Get contract instance (read-only)
export const getContract = async () => {
  if (!contract) {
    const prov = initializeProvider();
    const abiData = await loadABI();
    try {
      const abiArray = Array.isArray(abiData) ? abiData : (abiData.abi || abiData);
      contract = new ethers.Contract(contractAddress, abiArray, prov);
    } catch (error) {
      console.error("Failed to initialize contract:", error);
      contract = null;
      throw error;
    }
  }
  return contract;
};

// Get contract instance with signer for write operations
export const getContractWithSigner = async (signer) => {
  const abiData = await loadABI();
  try {
    const abiArray = Array.isArray(abiData) ? abiData : (abiData.abi || abiData);
    return new ethers.Contract(contractAddress, abiArray, signer);
  } catch (error) {
    console.error("Failed to create contract with signer:", error);
    throw error;
  }
};

// Create a new fundraising campaign
export const createFund = async (signer, title, goal, durationDays) => {
  try {
    const contractWithSigner = await getContractWithSigner(signer);
    const goalInWei = ethers.parseEther(goal.toString());
    
    const tx = await contractWithSigner.createCampaign(title, goalInWei, durationDays);
    const receipt = await tx.wait();
    return receipt;
  } catch (error) {
    console.error("Error creating campaign:", error);
    throw error;
  }
};

// Donate to a campaign
export const donate = async (signer, campaignId, amount) => {
  try {
    console.log("🔗 contract.js - Creating donation transaction...");
    console.log("Campaign ID:", campaignId, "Amount:", amount);
    
    const contractWithSigner = await getContractWithSigner(signer);
    const amountInWei = ethers.parseEther(amount.toString());
    console.log("Amount in Wei:", amountInWei.toString());
    
    console.log("📤 Sending transaction to blockchain...");
    const tx = await contractWithSigner.donate(campaignId, { value: amountInWei });
    console.log("✅ Transaction sent! Hash:", tx.hash);
    console.log("⏳ Waiting for confirmation...");
    
    const receipt = await tx.wait();
    console.log("✅ Transaction confirmed! Block:", receipt.blockNumber);
    
    // Return receipt with hash attached for easy access
    return {
      ...receipt,
      hash: tx.hash,
      transactionHash: tx.hash
    };
  } catch (error) {
    console.error("❌ Error donating:", error);
    console.error("Error message:", error.message);
    console.error("Error code:", error.code);
    throw error;
  }
};

// Withdraw funds (only campaign creator)
export const withdraw = async (signer, campaignId) => {
  try {
    const contractWithSigner = await getContractWithSigner(signer);
    
    const tx = await contractWithSigner.withdraw(campaignId);
    const receipt = await tx.wait();
    return receipt;
  } catch (error) {
    console.error("Error withdrawing:", error);
    throw error;
  }
};

// Claim refund (if goal not reached)
export const refund = async (signer, campaignId) => {
  try {
    const contractWithSigner = await getContractWithSigner(signer);
    
    const tx = await contractWithSigner.refund(campaignId);
    const receipt = await tx.wait();
    return receipt;
  } catch (error) {
    console.error("Error claiming refund:", error);
    throw error;
  }
};

// Get campaign details
export const getCampaign = async (campaignId) => {
  try {
    const contractInstance = await getContract();
    const campaign = await contractInstance.getCampaign(campaignId);
    return {
      creator: campaign[0],
      title: campaign[1],
      goal: ethers.formatEther(campaign[2]),
      deadline: new Date(Number(campaign[3]) * 1000),
      raised: ethers.formatEther(campaign[4]),
      active: campaign[5],
    };
  } catch (error) {
    console.error("Error fetching campaign:", error);
    throw error;
  }
};

// Get total campaign count
export const getCampaignCount = async () => {
  try {
    const contractInstance = await getContract();
    const count = await contractInstance.campaignCount();
    return Number(count);
  } catch (error) {
    console.error("Error fetching campaign count:", error);
    throw error;
  }
};
